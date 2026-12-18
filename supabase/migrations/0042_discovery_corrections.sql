begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,41))
 then raise exception 'Migration order error before 0042'; end if;
end $$;

-- A single, reasoned downward correction of an catalog or discovery reward.
-- The caller cannot choose the member, asset or direction of the movement.
create or replace function public.correct_reward(report_id uuid, expected_points numeric, corrected_points numeric, why text)
returns text language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r record; credit ledger; prior ledger; receipt bigint; delta numeric;
begin
 -- proof_claims guarantees that these event IDs cannot overlap.
 select id,community_id,contributor,status,points,version,'report:'||id as credit_key
 into r from reports where id=report_id and founder_mfa(community_id) for update;
 if not found then
  select d.id,d.community_id,d.contributor,e.outcome as status,e.points,e.policy as version,'discovery:'||d.id as credit_key
  into r from discoveries d join discovery_energy e on e.discovery=d.id and e.community_id=d.community_id
  where d.id=report_id and founder_mfa(d.community_id) for update of d;
 end if;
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
 where l.event_key=r.credit_key and l.type='reward' and l.community_id=r.community_id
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
create or replace function public.reward_history(c uuid, before_id bigint default null)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 perform need_founder(c);
 return coalesce((select jsonb_agg(item order by seq desc) from (
  select l.id seq,jsonb_build_object('receipt',l.id::text,'report',r.id,'member',p.display_name,
    'username',p.username,'action',r.title,'version',r.version,'approved',r.reviewed_at,
    'points',l.amount::text,'corrected',case when x.id is not null then (l.amount-x.amount)::text end) item
  from ledger l join (
   select r.id,r.contributor,r.version,r.reviewed_at,v.definition->'name' as title,'report:'||r.id as credit_key
   from reports r join action_versions v on v.community_id=c and v.action_id=r.action_id and v.version=r.version
   where r.community_id=c and r.status='approved'
   union all
   select d.id,d.contributor,e.policy,e.reviewed_at,
    '{"en":"Open discovery","he":"פעולה חופשית"}'::jsonb,'discovery:'||d.id
   from discoveries d join discovery_energy e on e.discovery=d.id and e.community_id=c
   where d.community_id=c and e.outcome='approved'
  ) r on l.event_key=r.credit_key
  join profiles p on p.id=r.contributor
  left join ledger x on x.event_key='reward-correction:'||r.id and x.community_id=c
  where l.community_id=c and l.type='reward' and l.to_profile=r.contributor
    and (before_id is null or l.id<before_id) order by l.id desc limit 25
 ) page),'[]'::jsonb);
end $$;
revoke all on function public.reward_history(uuid,bigint) from public,anon,authenticated,service_role;
grant execute on function public.reward_history(uuid,bigint) to authenticated;

insert into public.schema_migrations(version) values(42);
commit;
