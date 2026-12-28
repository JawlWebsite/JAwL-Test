begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,60))
 then raise exception 'Migration order error before 0061'; end if;
end $$;

-- Three independent permissions per member, all off until the Founder grants them. They let
-- the server take a decision the Founder would take, and give no access to anything else.
-- Every change is a new row, and the latest row applies. Another permission is one more value here.
create table public.trust_grants(
 community_id uuid not null, profile_id uuid not null, version int not null check(version>0),
 permissions text[] not null check(cardinality(permissions)<=3 and array_position(permissions,null) is null
  and permissions <@ array['approve','issue','photo']),
 granted_by uuid references public.profiles, created_at timestamptz not null default now(),
 primary key(community_id,profile_id,version),
 foreign key(community_id,profile_id) references public.memberships
);
alter table public.trust_grants enable row level security;
revoke all on public.trust_grants from public,anon,authenticated,service_role;
grant select on public.trust_grants to authenticated;
create policy own_or_founder on public.trust_grants for select to authenticated
 using((profile_id=public.me() and public.is_active(community_id)) or public.founder_mfa(community_id));
create trigger fixed_trust before update or delete or truncate on public.trust_grants
 for each statement execute function public.forbid_change();

create function public.record_trust(c uuid,p uuid,allowed text[]) returns int
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare old trust_grants;
begin
 select * into old from trust_grants where community_id=c and profile_id=p order by version desc limit 1;
 if coalesce(old.permissions,'{}')=allowed then return coalesce(old.version,0); end if;
 insert into trust_grants(community_id,profile_id,version,permissions,granted_by)
 values(c,p,coalesce(old.version,0)+1,allowed,me());
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value)
 values(c,me(),'set_trust',p::text,to_jsonb(coalesce(old.permissions,'{}')),to_jsonb(allowed));
 return coalesce(old.version,0)+1;
end $$;

-- The membership lock orders a revocation against a report that is being sent.
create function public.set_trust(c uuid,p uuid,expected int,allowed text[]) returns int
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare latest trust_grants;
begin
 perform need_founder(c);
 if allowed is null or cardinality(allowed)>3 or array_position(allowed,null) is not null
    or not allowed <@ array['approve','issue','photo'] then raise exception 'invalid permissions'; end if;
 select coalesce(array_agg(distinct k order by k),'{}') into allowed from unnest(allowed) k;
 perform 1 from memberships where community_id=c and profile_id=p and status='active' and role<>'founder' for update;
 if not found then raise exception 'active member required'; end if;
 select * into latest from trust_grants where community_id=c and profile_id=p order by version desc limit 1;
 if coalesce(latest.permissions,'{}')<>allowed and expected is distinct from coalesce(latest.version,0)
 then raise exception 'permissions changed, reload'; end if;
 return record_trust(c,p,allowed);
end $$;

-- A member who is suspended or becomes the Founder starts again without permissions.
create function public.end_trust() returns trigger
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 perform record_trust(new.community_id,new.profile_id,'{}');
 return new;
end $$;
create trigger end_trust after update on public.memberships for each row
 when ((old.status='active' and new.status<>'active') or (old.role<>'founder' and new.role='founder'))
 execute function public.end_trust();

-- The permissions that apply now. Never for the Founder, so nobody rewards themselves.
create function public.current_trust(c uuid,p uuid) returns public.trust_grants
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare g trust_grants;
begin
 perform 1 from memberships where community_id=c and profile_id=p and status='active' and role<>'founder' for share;
 if found then
  select * into g from trust_grants where community_id=c and profile_id=p order by version desc limit 1;
 end if;
 return g;
end $$;

-- trust_version marks a report the server approved, with the permissions it relied on.
-- awaiting lists what the Founder still decides about it.
alter table public.reports add trust_version int,
 add awaiting text[] not null default '{}' check(cardinality(awaiting)<=2 and array_position(awaiting,null) is null
  and awaiting <@ array['issue','photo']),
 add constraint report_trust foreign key(community_id,contributor,trust_version) references public.trust_grants,
 add constraint awaiting_approved check(awaiting='{}' or (status='approved' and trust_version is not null
  and (points is null)=('issue'=any(awaiting))));
create index report_awaiting on public.reports(community_id,submitted_at) where awaiting<>'{}';

-- The Founder's warning about similar reports and the automatic check use one rule.
create function public.similar_reports(report uuid) returns bigint
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select count(*) from reports r join reports other
  on other.community_id=r.community_id and other.contributor=r.contributor
  and other.action_id=r.action_id and other.version=r.version and other.id<>r.id
  and other.status<>'rejected'
  and other.submitted_at between r.submitted_at-interval '24 hours' and r.submitted_at+interval '24 hours'
 where r.id=report
 and not exists(select from jsonb_each(r.inputs) i where jsonb_typeof(i.value)='number'
    and other.inputs->i.key is distinct from i.value)
$$;
create or replace function public.report_matches(c uuid, ids uuid[]) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 perform need_founder(c);
 if cardinality(ids)>1000 then raise exception 'too many reports'; end if;
 return coalesce((select jsonb_object_agg(id,matches) from (
  select r.id,similar_reports(r.id) matches from reports r
  where r.community_id=c and r.status='pending' and r.id=any(ids)
 ) counts where matches>0),'{}'::jsonb);
end $$;

-- Points that wait for the Founder keep their place in the daily and weekly limits.
create or replace function public.check_reward_window() returns trigger
language plpgsql set search_path=pg_catalog,public,pg_temp as $$
declare daily numeric; weekly numeric; today numeric; this_week numeric;
 amount numeric:=case when 'issue'=any(new.awaiting) then (new.estimate->>'points')::numeric else new.points end;
 day_start timestamptz:=date_trunc('day',new.reviewed_at,'UTC');
 week_start timestamptz:=date_trunc('week',new.reviewed_at,'UTC');
begin
 if amount is null or amount<=0 then return new; end if;
 perform pg_advisory_xact_lock(hashtextextended(new.community_id::text||new.contributor::text||new.action_id::text,32));
 select (definition->>'dailyCap')::numeric,(definition->>'weeklyCap')::numeric into strict daily,weekly
 from public.action_versions where community_id=new.community_id and action_id=new.action_id and version=new.version;
 if daily is null and weekly is null then return new; end if;
 if current_setting('transaction_isolation')<>'read committed' or new.reviewed_at is null
 then raise exception 'reward window cannot be verified'; end if;
 select coalesce(sum(p) filter(where reviewed_at>=day_start and reviewed_at<day_start+interval '24 hours'),0),
        coalesce(sum(p),0) into today,this_week
 from (select reviewed_at,case when 'issue'=any(awaiting) then (estimate->>'points')::numeric else points end p
  from public.reports where community_id=new.community_id and contributor=new.contributor
  and action_id=new.action_id and status='approved'
  and reviewed_at>=week_start and reviewed_at<week_start+interval '168 hours') counted;
 if today+amount>daily then raise exception 'daily reward limit'; end if;
 if this_week+amount>weekly then raise exception 'weekly reward limit'; end if;
 return new;
end $$;
drop trigger reward_window on public.reports;
create trigger reward_window before update of status on public.reports
 for each row when (new.status='approved' and old.status<>'approved') execute function public.check_reward_window();

create function public.issue_reward(r public.reports,amount numeric,authority uuid) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare asset uuid;
begin
 select x.id into strict asset from assets x join branches b on b.id=x.branch_id
  where x.community_id=r.community_id and x.symbol='JAwL' and b.key='energy';
 insert into ledger(community_id,asset_id,type,to_profile,amount,event_key,policy_version,authorized_by)
 values(r.community_id,asset,'reward',r.contributor,amount,'report:'||r.id,r.version,authority);
end $$;

-- Runs inside the submission. Anything unusual leaves the report for the Founder:
-- no permission, an action without a daily or weekly limit, a similar report, a reached limit or no points.
create function public.decide_trusted_report() returns trigger
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r reports; g trust_grants; d jsonb; amount numeric; waits text[]:='{}';
begin
 g:=current_trust(new.community_id,new.contributor);
 if g.permissions is null or not 'approve'=any(g.permissions) then return new; end if;
 perform pg_advisory_xact_lock(hashtextextended(new.community_id::text||new.contributor::text||new.action_id::text,32));
 select * into strict r from reports where id=new.id for update;
 select definition into strict d from action_versions
  where community_id=r.community_id and action_id=r.action_id and version=r.version;
 amount:=action_points(d||jsonb_build_object('rate',r.estimate->'currencyRate'),(r.estimate->>'joules')::numeric);
 if r.status<>'pending' or (d->>'dailyCap' is null and d->>'weeklyCap' is null)
    or amount is null or amount<=0 or amount is distinct from (r.estimate->>'points')::numeric
    or similar_reports(r.id)>0 then return new; end if;
 if not 'issue'=any(g.permissions) then waits:=waits||'issue'::text; end if;
 if r.share_members and not 'photo'=any(g.permissions) then waits:=waits||'photo'::text; end if;
 begin
  if 'issue'=any(g.permissions) then perform issue_reward(r,amount,g.granted_by); end if;
  update reports set status='approved',approved_j=(r.estimate->>'joules')::numeric,
   points=case when 'issue'=any(g.permissions) then amount end,reviewed_at=now(),
   photo_approved=(r.share_members and 'photo'=any(g.permissions)),awaiting=waits,trust_version=g.version
  where id=r.id;
 exception when raise_exception then
  if sqlerrm not in ('daily reward limit','weekly reward limit','reward window cannot be verified') then raise; end if;
  return new;
 end;
 -- No person took this decision, so the actor is empty and the grant is named.
 insert into audit_log(community_id,operation,entity,old_value,new_value)
 values(r.community_id,'trusted_report',r.id::text,jsonb_build_object('status','pending'),
  jsonb_build_object('status','approved','joules',r.estimate->'joules','points',amount,'version',r.version,
   'member',r.contributor,'trust',g.version,'granted_by',g.granted_by,'permissions',g.permissions,'awaiting',waits));
 return new;
end $$;
create trigger trusted_report after insert on public.reports
 for each row execute function public.decide_trusted_report();

-- What an automatic approval left to the Founder. Declined points and photos need a reason.
create function public.finish_report(report_id uuid,part text,accept boolean,expected_points numeric default null,reason text default null)
returns numeric language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r reports; amount numeric; why text:=nullif(btrim(reason),'');
begin
 select * into r from reports where id=report_id and founder_mfa(community_id) for update;
 if not found then raise exception 'unavailable'; end if;
 perform need_founder(r.community_id);
 if accept is null or coalesce(part,'') not in ('issue','photo') or length(why)>1000 then raise exception 'invalid decision'; end if;
 if not part=any(r.awaiting) then
  -- A repeated request returns the decision that was made.
  if r.trust_version is not null and accept=(case part when 'issue' then r.points>0 else r.photo_approved end)
  then return r.points; end if;
  raise exception 'already decided';
 end if;
 if not accept and why is null then raise exception 'reason required'; end if;
 if part='issue' then
  if accept and r.contributor=me() then raise exception 'no self-reward'; end if;
  amount:=case when accept then (r.estimate->>'points')::numeric else 0 end;
  if accept and expected_points is distinct from amount then raise exception 'confirm exact reward'; end if;
  if accept then perform issue_reward(r,amount,me()); end if;
  update reports set points=amount,note=coalesce(why,note),awaiting=array_remove(awaiting,part) where id=r.id;
 else
  if accept and not r.share_members then raise exception 'missing photo consent'; end if;
  amount:=r.points;
  update reports set photo_approved=accept,note=coalesce(why,note),awaiting=array_remove(awaiting,part) where id=r.id;
 end if;
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value,reason)
 values(r.community_id,me(),'finish_report',r.id::text,to_jsonb(r.awaiting),
  jsonb_build_object('part',part,'accept',accept,'points',amount),why);
 return amount;
end $$;
create or replace function public.withdraw_photo(report_id uuid) returns void language plpgsql
security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 update reports set share_members=false,share_guests=false,photo_approved=false,awaiting=array_remove(awaiting,'photo')
 where id=report_id and contributor=me();
 if not found then raise exception 'cannot withdraw'; end if;
end $$;

-- A discovery photo with consent. Its energy still needs a decision by the Founder.
alter table public.discovery_publications alter reviewer drop not null, add trust_version int,
 add constraint reviewed_or_trusted check((reviewer is null)=(trust_version is not null));
create function public.publish_trusted_photo() returns trigger
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare g trust_grants;
begin
 if not new.share_members then return new; end if;
 g:=current_trust(new.community_id,new.contributor);
 if g.permissions is null or not 'photo'=any(g.permissions) then return new; end if;
 insert into discovery_publications(discovery,approved,reason,trust_version) values(new.id,true,'automatic',g.version);
 insert into notifications(community_id,recipient,kind) values(new.community_id,new.contributor,'discoveryShared');
 insert into audit_log(community_id,operation,entity,new_value)
 values(new.community_id,'trusted_photo',new.id::text,
  jsonb_build_object('member',new.contributor,'trust',g.version,'granted_by',g.granted_by));
 return new;
end $$;
create trigger trusted_photo after insert on public.discoveries
 for each row execute function public.publish_trusted_photo();

-- Points that were not issued yet count as zero, and stay visible to the member as waiting.
create or replace view public.verified_energy as
 select community_id,contributor,action_id,version,reviewed_at,estimate->>'boundary' boundary,approved_j joules,coalesce(points,0) points
 from public.reports where status='approved'
 union all
 select e.community_id,d.contributor,e.discovery,e.policy,e.reviewed_at,e.boundary,e.joules,e.points
 from public.discovery_energy e join public.discoveries d on d.id=e.discovery where e.outcome='approved';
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
  select boundary,sum(joules) total from verified_energy where contributor=p and community_id=c group by 1) totals;
 select sum((estimate->>'points')::numeric) into waiting from reports
 where contributor=p and community_id=c and (status='pending' or 'issue'=any(awaiting)) and not is_founder(c);
 return jsonb_build_object('assets',coalesce(holdings,'[]'),'activity',coalesce(activity,'[]'),
  'savings',coalesce(savings,'{}'),'pending',coalesce(waiting,0)::text);
end $$;
create or replace function public.founder_dashboard(c uuid) returns jsonb language plpgsql stable
security definer set search_path=pg_catalog,public,pg_temp as $$
declare monthly jsonb; counts jsonb;
begin
 perform need_founder(c);
 select jsonb_build_object(
  'members',(select count(*) from memberships where community_id=c and status='active'),
  'applications',(select count(*) from memberships where community_id=c and status='pending'),
  'reviewQueue',(select count(*) from reports where community_id=c and (status='pending' or awaiting<>'{}')),
  'photos',(select count(*) from reports where community_id=c and share_members and (status='pending' or 'photo'=any(awaiting))),
  'approvedActions',(select count(*) from verified_energy where community_id=c),
  'proposals',(select count(*) from proposals where community_id=c and state='submitted'),
  'voting',(select count(*) from proposals where community_id=c and state='voting' and deadline>now()),
  'safety',(select count(*) from safety_requests where community_id=c and decision is null),
  'issued',(select coalesce(sum(l.amount),0)::text from ledger l join assets a on a.id=l.asset_id
            where l.community_id=c and a.symbol='JAwL' and l.type='reward'),
  'transfers',(select count(*) from ledger where community_id=c and type='transfer'),
  'schemaVersion',(select max(version) from schema_migrations),
  'published',coalesce((select version from config_versions where community_id=c and state='published'),0)
 ) into counts;
 select jsonb_agg(to_jsonb(rows) order by period desc,action_id) into monthly from (
  select to_char(reviewed_at at time zone 'UTC','YYYY-MM') period,action_id,version,
    boundary,count(*) actions,sum(joules)::text joules,sum(points)::text issued
  from verified_energy where community_id=c group by 1,2,3,4
 ) rows;
 return jsonb_build_object('counts',counts,'monthly',coalesce(monthly,'[]'),
  'branches',coalesce((select jsonb_agg(jsonb_build_object('name',coalesce(name,key),'status',status,'version',version))
    from branches where community_id=c),'[]'));
end $$;
revoke execute on function public.record_trust(uuid,uuid,text[]),public.set_trust(uuid,uuid,int,text[]),public.end_trust(),
 public.current_trust(uuid,uuid),public.similar_reports(uuid),public.check_reward_window(),
 public.issue_reward(public.reports,numeric,uuid),public.decide_trusted_report(),
 public.finish_report(uuid,text,boolean,numeric,text),public.publish_trusted_photo()
 from public,anon,authenticated,service_role;
grant execute on function public.set_trust(uuid,uuid,int,text[]),
 public.finish_report(uuid,text,boolean,numeric,text) to authenticated;
insert into public.schema_migrations(version) values(61);
commit;
