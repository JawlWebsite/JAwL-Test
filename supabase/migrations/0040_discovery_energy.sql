begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,39))
 then raise exception 'Migration order error before 0040'; end if;
end $$;

-- No policy is assumed. The MFA Founder publishes the terms before confirming a measurement.
create table public.discovery_rewards(
 community_id uuid references public.communities, version int check(version>0),
 rate numeric not null check(rate between 0.001 and 1e12 and scale(rate)<=12),
 cap numeric not null check(cap between 0.001 and 1e12 and cap=round(cap,3)),
 rounding text not null check(rounding in ('nearest','down')),
 daily numeric not null check(daily between 0.001 and 1e12 and daily=round(daily,3)),
 weekly numeric not null check(weekly between daily and 1e12 and weekly=round(weekly,3)),
 primary key(community_id,version)
);
create table public.discovery_energy(
 discovery uuid primary key references public.discoveries,
 community_id uuid not null, reviewer uuid not null references public.profiles,
 outcome text not null check(outcome in ('approved','rejected','undetermined')),
 reviewed_at timestamptz not null default now(),
 why text not null check(length(why)<=1000 and why ~ '[^[:space:]]'),
 sources uuid[] not null, calculation jsonb, boundary text, joules numeric, points numeric, policy int,
 foreign key(community_id,policy) references public.discovery_rewards,
 check((outcome='approved' and calculation is not null and boundary is not null and policy is not null
  and joules is not null and joules between 0 and 1e18 and scale(joules)<=12
  and points is not null and points between 0 and 1e12 and points=round(points,3))
  or (outcome<>'approved' and joules is null and points is null and boundary is null and calculation is null and policy is null))
);
create index discovery_reviewed on public.discovery_energy(community_id,reviewed_at);
alter table public.discovery_rewards enable row level security;
alter table public.discovery_energy enable row level security;
revoke all on public.discovery_rewards,public.discovery_energy from public,anon,authenticated,service_role;
grant select on public.discovery_rewards,public.discovery_energy to authenticated;
create policy discovery_rates on public.discovery_rewards for select to authenticated using(is_active(community_id));
create policy discovery_decisions on public.discovery_energy for select to authenticated using(
 exists(select from public.discoveries d where d.id=discovery and d.community_id=discovery_energy.community_id));
create trigger fixed_discovery_rewards before update or delete or truncate on public.discovery_rewards
 for each statement execute function public.forbid_change();
create trigger fixed_discovery_energy before update or delete or truncate on public.discovery_energy
 for each statement execute function public.forbid_change();

create function public.set_discovery_rewards(c uuid,expected int,rate numeric,cap numeric,rounding text,daily numeric,weekly numeric)
returns int language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare v int;
begin
 perform need_founder(c);
 perform 1 from communities where id=c for update;
 select coalesce(max(version),0) into v from discovery_rewards where community_id=c;
 if expected is distinct from v then raise exception 'stale policy'; end if;
 insert into discovery_rewards values(c,v+1,rate,cap,rounding,daily,weekly);
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value)
 values(c,me(),'discovery_rewards',c::text,to_jsonb(v),to_jsonb(v+1));
 return v+1;
end $$;

create function public.discovery_quote(event_id uuid,energy numeric,expected int)
returns text language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare d discoveries; cfg discovery_rewards;
begin
 select * into d from discoveries where id=event_id and founder_mfa(community_id);
 if not found then raise exception 'unavailable'; end if;
 select * into cfg from discovery_rewards where community_id=d.community_id order by version desc limit 1;
 if not found or expected is distinct from cfg.version then raise exception 'stale policy'; end if;
 if energy is null or energy not between 0 and 1e18 or scale(energy)>12 then raise exception 'invalid energy'; end if;
 if d.contributor=me() then return '0'; end if;
 return action_points(to_jsonb(cfg),energy)::text;
end $$;

create function public.decide_energy(event_id uuid,decision text,why text,sources uuid[],
 calculation jsonb,boundary text,energy numeric,expected int,expected_points numeric)
returns text language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare d discoveries; prior discovery_energy; cfg discovery_rewards; k text; amount numeric; asset uuid;
 day_start timestamptz:=date_trunc('day',now(),'UTC'); week_start timestamptz:=date_trunc('week',now(),'UTC');
 day_total numeric; week_total numeric;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'unsupported isolation'; end if;
 select * into d from discoveries where id=event_id and founder_mfa(community_id);
 if not found then raise exception 'unavailable'; end if;
 -- Serialize all rewards for the same contributor, including across policy versions.
 perform 1 from memberships where community_id=d.community_id and profile_id=d.contributor and status='active' for update;
 if not found then raise exception 'inactive contributor'; end if;
 perform 1 from discoveries where id=event_id for update;
 perform need_founder(d.community_id);
 select * into prior from discovery_energy where discovery=event_id;
 if found then
  if prior.outcome=decision and prior.why=why and prior.sources=sources
    and prior.calculation is not distinct from calculation and prior.boundary is not distinct from boundary
    and prior.joules is not distinct from energy and prior.policy is not distinct from expected
    and prior.points is not distinct from expected_points then return prior.points::text; end if;
  raise exception 'energy already reviewed';
 end if;
 if sources is null or cardinality(sources)>100 or cardinality(sources)<>(select count(*) from energy_assessments a
   where a.photo_key=d.photo_key and a.id=any(sources) and a.kind='estimate')
 then raise exception 'invalid sources'; end if;
 if decision='approved' then
  if boundary is null or boundary not in ('electricity','transport','thermal') or calculation is null
    or jsonb_typeof(calculation)<>'object' or calculation-array['formula','measurements','assumptions','references']<>'{}'
  then raise exception 'invalid calculation'; end if;
  foreach k in array array['formula','measurements','assumptions','references'] loop
   if jsonb_typeof(calculation->k) is distinct from 'string' or length(calculation->>k)>2000
     or calculation->>k !~ '[^[:space:]]' then raise exception 'invalid calculation'; end if;
  end loop;
  perform 1 from communities where id=d.community_id for share;
  amount:=discovery_quote(event_id,energy,expected)::numeric;
  if amount is distinct from expected_points then raise exception 'confirm exact reward'; end if;
  select * into strict cfg from discovery_rewards where community_id=d.community_id and version=expected;
  select coalesce(sum(e.points) filter(where e.reviewed_at>=day_start and e.reviewed_at<day_start+interval '24 hours'),0),
   coalesce(sum(e.points),0) into day_total,week_total
   from discovery_energy e join discoveries x on x.id=e.discovery
   where e.community_id=d.community_id and x.contributor=d.contributor
   and e.reviewed_at>=week_start and e.reviewed_at<week_start+interval '168 hours';
  if day_total+amount>cfg.daily or week_total+amount>cfg.weekly then raise exception 'discovery reward limit'; end if;
  if amount>0 then
   select a.id into strict asset from assets a join branches b on b.id=a.branch_id
    where a.community_id=d.community_id and a.symbol='JAwL' and b.key='energy';
   insert into ledger(community_id,asset_id,type,to_profile,amount,event_key,policy_version,authorized_by)
    values(d.community_id,asset,'reward',d.contributor,amount,'discovery:'||event_id,expected,me());
  end if;
 elsif expected_points is not null then raise exception 'unexpected reward'; end if;
 insert into discovery_energy(discovery,community_id,reviewer,outcome,why,sources,calculation,boundary,joules,points,policy)
 values(d.id,d.community_id,me(),decision,why,sources,calculation,boundary,energy,amount,expected);
 insert into audit_log(community_id,actor,operation,entity,new_value,reason)
 values(d.community_id,me(),'decide_energy',event_id::text,jsonb_build_object('decision',decision,'joules',energy,'points',amount,'version',expected),why);
 insert into notifications(community_id,recipient,kind) values(d.community_id,d.contributor,'energyDecision');
 return amount::text;
end $$;
revoke all on function public.set_discovery_rewards(uuid,int,numeric,numeric,text,numeric,numeric),
 public.discovery_quote(uuid,numeric,int),public.decide_energy(uuid,text,text,uuid[],jsonb,text,numeric,int,numeric)
 from public,anon,authenticated,service_role;
grant execute on function public.set_discovery_rewards(uuid,int,numeric,numeric,text,numeric,numeric),
 public.discovery_quote(uuid,numeric,int),public.decide_energy(uuid,text,text,uuid[],jsonb,text,numeric,int,numeric)
 to authenticated;

-- submit_assessment holds the discovery lock. A decision closes new submissions.
create function public.require_open_assessment() returns trigger language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
begin
 if exists(select from discovery_energy e join discoveries d on d.id=e.discovery where d.photo_key=new.photo_key)
 then raise exception 'energy already reviewed'; end if;
 return new;
end $$;
revoke all on function public.require_open_assessment() from public,anon,authenticated,service_role;
create trigger assessment_open before insert on public.energy_assessments
 for each row execute function public.require_open_assessment();

-- Server-only union. Each approved action appears exactly once. A discovery's
-- stable ID is its own reporting dimension until it becomes a reusable template.
create view public.verified_energy as
 select community_id,contributor,action_id,version,reviewed_at,estimate->>'boundary' boundary,approved_j joules,points
 from public.reports where status='approved'
 union all
 select e.community_id,d.contributor,e.discovery,e.policy,e.reviewed_at,e.boundary,e.joules,e.points
 from public.discovery_energy e join public.discoveries d on d.id=e.discovery where e.outcome='approved';
revoke all on public.verified_energy from public,anon,authenticated,service_role;
create or replace function public.spiral(c uuid,after_key uuid default null) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare member boolean:=is_active(c); photos jsonb; totals jsonb;
begin
 select jsonb_agg(item order by photo_key) into photos from (
   select r.photo_key,jsonb_build_object('key',r.photo_key) ||
   case when member then jsonb_build_object('name',p.display_name,'action',a.definition->'name',
    'submitted',r.submitted_at,'joules',r.approved_j::text,'points',r.points::text,
    'quantities',(select jsonb_object_agg(f->>'key',r.inputs->(f->>'key'))
       from jsonb_array_elements(a.definition->'fields') f),'fields',a.definition->'fields')
   else '{}'::jsonb end item
   from reports r join profiles p on p.id=r.contributor
   join action_versions a on a.community_id=c and a.action_id=r.action_id and a.version=r.version
   where r.community_id=c and (after_key is null or r.photo_key>after_key)
   and visible_photo(r.photo_key)
   union all
   select d.photo_key,jsonb_build_object('key',d.photo_key) ||
    case when member then jsonb_build_object('name',p.display_name,'submitted',d.submitted_at,
      'assessment',coalesce(e.outcome,'pending'),'joules',e.joules::text,'points',e.points::text) else '{}'::jsonb end
   from discoveries d join profiles p on p.id=d.contributor left join discovery_energy e on e.discovery=d.id
   where d.community_id=c and (after_key is null or d.photo_key>after_key)
     and visible_photo(d.photo_key)
   order by photo_key limit 24
 ) page;
 select jsonb_object_agg(boundary,saved::text) into totals from
 (select boundary,sum(joules) saved from verified_energy where community_id=c group by 1) by_boundary;
 return jsonb_build_object('photos',coalesce(photos,'[]'),'energy',coalesce(totals,'{}'),
  'members',(select count(*) from memberships where community_id=c and status='active'),
  'actions',(select count(*) from verified_energy where community_id=c),
  'issued',(select coalesce(sum(l.amount),0)::text from ledger l join assets a on a.id=l.asset_id
    where l.community_id=c and l.type='reward' and a.symbol='JAwL'));
end $$;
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
 where contributor=p and community_id=c and status='pending' and not is_founder(c);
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
  'reviewQueue',(select count(*) from reports where community_id=c and status='pending'),
  'photos',(select count(*) from reports where community_id=c and status='pending' and share_members),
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
insert into public.schema_migrations(version) values(40);
commit;
