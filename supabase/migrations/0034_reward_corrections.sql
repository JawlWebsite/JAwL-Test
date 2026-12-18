begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,33))
 then raise exception 'Migration order error before 0034'; end if;
end $$;

-- A single, reasoned downward correction of an existing report reward.
-- The caller cannot choose the member, asset or direction of the movement.
create function public.correct_reward(report_id uuid, expected_points numeric, corrected_points numeric, why text)
returns text language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r reports; credit ledger; prior ledger; receipt bigint; delta numeric;
begin
 select * into r from reports where id=report_id and founder_mfa(community_id) for update;
 if not found then raise exception 'unavailable'; end if;
 perform need_founder(r.community_id);
 if r.status<>'approved' or r.contributor=me() or r.points is null or r.points<=0
    or expected_points is distinct from r.points or corrected_points is null
    or corrected_points not between 0 and r.points or corrected_points=r.points
    or corrected_points<>round(corrected_points,3)
    or why is null or length(why)>500 or why !~ '[^[:space:]]'
 then raise exception 'invalid reward correction'; end if;
 select l.* into strict credit from ledger l join assets a on a.id=l.asset_id
 join branches b on b.id=a.branch_id
 where l.event_key='report:'||r.id and l.type='reward' and l.community_id=r.community_id
 and l.to_profile=r.contributor and l.from_profile is null and l.amount=r.points
 and l.policy_version=r.version and a.symbol='JAwL' and b.key='energy';
 delta:=credit.amount-corrected_points;
 select * into prior from ledger where event_key='reward-correction:'||r.id;
 if found then
  if prior.amount=delta and prior.authorized_by=me() and exists(select from audit_log a
    where a.community_id=r.community_id and a.operation='correct_reward' and a.entity=r.id::text
    and a.reason=btrim(why) and a.new_value->>'receipt'=prior.id::text)
  then return prior.id::text; end if;
  raise exception 'reward already corrected';
 end if;
 insert into ledger(community_id,asset_id,type,from_profile,amount,event_key,policy_version,authorized_by)
 values(r.community_id,credit.asset_id,'correction',r.contributor,delta,'reward-correction:'||r.id,r.version,me())
 returning id into receipt;
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value,reason)
 values(r.community_id,me(),'correct_reward',r.id::text,
 jsonb_build_object('points',credit.amount::text,'receipt',credit.id::text),
 jsonb_build_object('points',corrected_points::text,'receipt',receipt::text),btrim(why));
 insert into notifications(community_id,recipient,kind) values(r.community_id,r.contributor,'rewardCorrected');
 return receipt::text;
end $$;
revoke all on function public.correct_reward(uuid,numeric,numeric,text) from public,anon,authenticated,service_role;
grant execute on function public.correct_reward(uuid,numeric,numeric,text) to authenticated;

-- Return exact decimal strings, with keyset paging on the original ledger id.
create function public.reward_history(c uuid, before_id bigint default null)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 perform need_founder(c);
 return coalesce((select jsonb_agg(item order by seq desc) from (
  select l.id seq,jsonb_build_object('receipt',l.id::text,'report',r.id,'member',p.display_name,
    'username',p.username,'action',v.definition->'name','version',r.version,'approved',r.reviewed_at,
    'points',l.amount::text,'corrected',case when x.id is not null then (l.amount-x.amount)::text end) item
  from ledger l join reports r on l.event_key='report:'||r.id and r.community_id=c and r.status='approved'
  join profiles p on p.id=r.contributor
  join action_versions v on v.community_id=c and v.action_id=r.action_id and v.version=r.version
  left join ledger x on x.event_key='reward-correction:'||r.id and x.community_id=c
  where l.community_id=c and l.type='reward' and l.to_profile=r.contributor
    and (before_id is null or l.id<before_id) order by l.id desc limit 25
 ) page),'[]'::jsonb);
end $$;
revoke all on function public.reward_history(uuid,bigint) from public,anon,authenticated,service_role;
grant execute on function public.reward_history(uuid,bigint) to authenticated;

-- Only reward-linked debits reduce earned points. Transfers remain independent.
create function public.net_earned(asset uuid, member uuid) returns numeric
language sql stable set search_path=pg_catalog,public,pg_temp as $$
 select coalesce(sum(case when l.type='reward' then l.amount else -l.amount end),0)
 from public.ledger l where l.asset_id=asset and
 ((l.type='reward' and l.to_profile=member) or
 (l.type='correction' and l.from_profile=member and l.event_key like 'reward-correction:%'))
$$;
revoke all on function public.net_earned(uuid,uuid) from public,anon,authenticated,service_role;

create or replace function public.my_wallet(c uuid,before_id bigint default null)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare p uuid:=me(); holdings jsonb; activity jsonb; savings jsonb; waiting numeric;
begin
 if not is_active(c) then raise exception 'membership required'; end if;
 select jsonb_agg(jsonb_build_object('id',a.id,'symbol',a.symbol,'precision',a.precision,
  'transferable',a.transferable and a.status='active' and b.status='active',
  'balance',coalesce(x.balance,0)::text,'earned',net_earned(a.id,p)::text,
  'eligible',a.governance_eligible and a.status='active' and b.status='active') order by a.symbol)
 into holdings from assets a join branches b on a.branch_id=b.id
 left join balances x on x.asset_id=a.id and x.profile_id=p where a.community_id=c;
 select jsonb_agg(row_data order by seq desc) into activity from (
  select l.id seq,jsonb_build_object('id',l.id::text,'symbol',a.symbol,'type',l.type,
    'incoming',l.to_profile=p,'amount',l.amount::text,'created_at',l.created_at) row_data
  from ledger l join assets a on a.id=l.asset_id where l.community_id=c and p in (l.from_profile,l.to_profile)
    and (before_id is null or l.id<before_id) order by l.id desc limit 25) page;
 select jsonb_object_agg(boundary,total::text) into savings from (
  select estimate->>'boundary' boundary,sum(approved_j) total from reports
  where contributor=p and community_id=c and status='approved' group by 1) totals;
 select sum((estimate->>'points')::numeric) into waiting from reports
 where contributor=p and community_id=c and status='pending' and not is_founder(c);
 return jsonb_build_object('assets',coalesce(holdings,'[]'),'activity',coalesce(activity,'[]'),
  'savings',coalesce(savings,'{}'),'pending',coalesce(waiting,0)::text);
end $$;

create or replace function public.review_proposal(p uuid,decision text,why text) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare row_data proposals; rule voting_policies; asset uuid; mode text;
begin
 select * into strict row_data from proposals where id=p for update;
 perform need_founder(row_data.community_id);
 if row_data.state<>'submitted' or decision not in ('voting','rejected','clarify') then raise exception 'invalid decision'; end if;
 if decision='voting' then
  select * into strict rule from voting_policies where community_id=row_data.community_id and version=row_data.policy;
  select coalesce(read_config(row_data.community_id)->>'registration_mode','approval') into mode;
  if rule.model in ('equal','sqrt') and (mode not in ('approval','invite') or
   (mode='invite' and exists(select 1 from invites where community_id=row_data.community_id and requires_approval=false
    and revoked_at is null and uses_left>0 and (expires_at is null or expires_at>now()))))
  then raise exception 'manual admissions required'; end if;
  select a.id into strict asset from assets a join branches b on b.id=a.branch_id
   where a.community_id=row_data.community_id and b.key='energy' and a.symbol='JAwL' and a.governance_eligible
   and a.status='active' and b.status='active';
  -- One statement reads all eligible members and balances at one MVCC snapshot.
  insert into vote_weights(proposal,profile_id,weight)
  select p,m.profile_id,case rule.model
    when 'linear' then coalesce(b.balance,0)
    when 'sqrt' then round(sqrt(coalesce(b.balance,0)),9)
    when 'equal' then 1
    when 'earned' then net_earned(asset,m.profile_id) end
  from memberships m left join balances b on b.asset_id=asset and b.profile_id=m.profile_id
  where m.community_id=row_data.community_id and m.status='active';
  update proposals set state=decision,reason=why,asset_id=asset,opened_at=now(),
   deadline=now()+make_interval(days=>rule.days) where id=p;
  insert into notifications(community_id,recipient,kind) select row_data.community_id,profile_id,'voting' from vote_weights where proposal=p;
 else
  if coalesce(length(btrim(why)),0)=0 then raise exception 'reason required'; end if;
  update proposals set state=decision,reason=why where id=p;
  insert into notifications(community_id,recipient,kind) values(row_data.community_id,row_data.author,decision);
 end if;
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value,reason)
 values(row_data.community_id,me(),'review_proposal',p::text,to_jsonb(row_data.state),to_jsonb(decision),why);
end $$;
insert into public.schema_migrations(version) values(34);
commit;
