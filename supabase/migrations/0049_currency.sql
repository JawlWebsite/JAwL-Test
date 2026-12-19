begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,48))
 then raise exception 'Migration order error before 0049'; end if;
end $$;

create table public.currency_rates(
 community_id uuid references public.communities,
 version int check(version>0),
 rate numeric not null check(rate between 0.001 and 1e12 and rate=round(rate,3)),
 created_at timestamptz not null default clock_timestamp(),
 legacy_discovery numeric,
 primary key(community_id,version)
);
alter table public.currency_rates enable row level security;
revoke all on public.currency_rates from public,anon,authenticated,service_role;
grant select on public.currency_rates to authenticated;
create policy currency_founder on public.currency_rates for select to authenticated using(founder_mfa(community_id));
create trigger currency_fixed before update or delete or truncate on public.currency_rates
 for each statement execute function public.forbid_change();

create function public.seed_currency() returns trigger
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 insert into currency_rates(community_id,version,rate) values(new.id,1,1000);
 return new;
end $$;
create trigger seed_currency after insert on public.communities for each row execute function public.seed_currency();
-- Freeze the only available pre-upgrade Discovery terms. No historical rows are updated.
lock table public.discovery_rewards in share mode;
insert into public.currency_rates(community_id,version,rate,legacy_discovery)
 select c.id,1,1000,coalesce((select rate from public.discovery_rewards where community_id=c.id
 order by version desc limit 1),1000) from public.communities c;

create function public.publish_currency(c uuid,expected int,new_rate numeric,confirmed boolean)
returns int language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare prev currency_rates;
begin
 perform need_founder(c);
 perform 1 from communities where id=c for update;
 select * into strict prev from currency_rates where community_id=c order by version desc limit 1;
 if confirmed is not true or expected is distinct from prev.version or new_rate is not distinct from prev.rate
 then raise exception 'confirm changed currency rate against current version'; end if;
 insert into currency_rates(community_id,version,rate) values(c,expected+1,new_rate);
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value)
 values(c,me(),'publish_currency',c::text,to_jsonb(prev.version),jsonb_build_object('version',expected+1,'rate',new_rate));
 return expected+1;
end $$;

alter table public.reports add column currency_version int,
 add foreign key(community_id,currency_version) references public.currency_rates;
alter table public.discoveries add column currency_version int,
 add foreign key(community_id,currency_version) references public.currency_rates;

create function public.current_currency(c uuid) returns public.currency_rates
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare cfg currency_rates;
begin
 perform 1 from communities where id=c for share;
 select * into strict cfg from currency_rates where community_id=c order by version desc limit 1;
 return cfg;
end $$;

create function public.pin_currency() returns trigger
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 if tg_op='INSERT' then
  new.currency_version:=(current_currency(new.community_id)).version;
 elsif new.currency_version is distinct from old.currency_version or new.community_id is distinct from old.community_id then
  raise exception 'immutable currency snapshot';
 end if;
 return new;
end $$;
create trigger report_currency before insert or update on public.reports for each row execute function public.pin_currency();
create trigger discovery_currency before insert or update on public.discoveries for each row execute function public.pin_currency();
revoke execute on function public.current_currency(uuid),public.pin_currency(),public.seed_currency(),
 public.publish_currency(uuid,int,numeric,boolean) from public,anon,authenticated,service_role;
grant execute on function public.publish_currency(uuid,int,numeric,boolean) to authenticated;

-- Keep legacy JSON intact for validation and historical references. Override only conversion.
create function public.currency_quote(c uuid,d jsonb,inputs jsonb,pinned int default null) returns jsonb
language plpgsql set search_path=pg_catalog,public,pg_temp as $$
declare cfg currency_rates;
begin
 if pinned is null then cfg:=current_currency(c);
 else select * into strict cfg from currency_rates where community_id=c and version=pinned;
 end if;
 return action_quote(d||jsonb_build_object('rate',cfg.rate),inputs)
   ||jsonb_build_object('currencyRate',cfg.rate,'currencyVersion',cfg.version);
end $$;
revoke execute on function public.currency_quote(uuid,jsonb,jsonb,int) from public,anon,authenticated,service_role;
create or replace function public.estimate_action(c uuid,a uuid,v int,inputs jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare current_action action_versions;
begin
 if not is_active(c) then raise exception 'active membership required'; end if;
 select * into strict current_action from action_versions where community_id=c and action_id=a and published
 order by version desc limit 1;
 if current_action.version is distinct from v or current_action.definition->'active'<>'true'
 then raise exception 'definition changed'; end if;
 return currency_quote(c,current_action.definition,inputs);
end $$;
create or replace function public.preview_action(c uuid,d jsonb,inputs jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare q jsonb;
begin
 perform need_founder(c);
 perform check_catalog_reward(c,d);
 q:=currency_quote(c,d,inputs);
 perform check_formula_units(d);
 return q;
end $$;
create or replace function public.preview_catalog_reward(c uuid,terms jsonb,joules numeric)
returns text language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare k text; n numeric;
begin
 perform need_founder(c);
 if jsonb_typeof(terms) is distinct from 'object' or length(terms::text)>512
    or terms-array['rate','cap','dailyCap','weeklyCap','rounding']<>'{}'
    or (terms->>'rounding' in ('nearest','down')) is not true
    or joules is null or joules not between 0 and 1e18 or scale(joules)>12
 then raise exception 'invalid catalog reward'; end if;
 foreach k in array array['rate','cap','dailyCap','weeklyCap'] loop
  if jsonb_typeof(terms->k) is distinct from 'number' then raise exception 'invalid catalog reward'; end if;
  n:=(terms->>k)::numeric;
  if n not between 0.001 and 1e12 or n<>round(n,3) then raise exception 'invalid catalog reward'; end if;
 end loop;
 if (terms->>'dailyCap')::numeric<(terms->>'cap')::numeric
 or (terms->>'weeklyCap')::numeric<(terms->>'dailyCap')::numeric then raise exception 'invalid catalog reward'; end if;
 return action_points(terms||jsonb_build_object('rate',(current_currency(c)).rate),joules)::text;
end $$;
create or replace function public.review_quote(report_id uuid,joules numeric) returns numeric
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r reports; d jsonb; approved numeric;
begin
 select * into strict r from reports where id=report_id;
 perform need_founder(r.community_id);
 select definition into strict d from action_versions where community_id=r.community_id and action_id=r.action_id and version=r.version;
 approved:=coalesce(joules,(r.estimate->>'joules')::numeric);
 if approved not between 0 and 1e18 or scale(approved)>100 then raise exception 'invalid energy'; end if;
 if r.contributor=me() then return 0; end if;
 if r.currency_version is not null then
  select d||jsonb_build_object('rate',p.rate) into strict d from currency_rates p
   where p.community_id=r.community_id and p.version=r.currency_version;
 end if;
 return action_points(d,approved);
end $$;
create or replace function public.discovery_quote(event_id uuid,energy numeric,expected int)
returns text language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare d discoveries; cfg discovery_rewards;
begin
 select * into d from discoveries where id=event_id and founder_mfa(community_id);
 if not found then raise exception 'unavailable'; end if;
 select * into cfg from discovery_rewards where community_id=d.community_id order by version desc limit 1;
 if not found or expected is distinct from cfg.version then raise exception 'stale policy'; end if;
 if energy is null or energy not between 0 and 1e18 or scale(energy)>12 then raise exception 'invalid energy'; end if;
 if d.contributor=me() then return '0'; end if;
 select case when d.currency_version is null then coalesce(p.legacy_discovery,p.rate) else p.rate end
 into strict cfg.rate from currency_rates p where p.community_id=d.community_id and p.version=coalesce(d.currency_version,1);
 return action_points(to_jsonb(cfg),energy)::text;
end $$;
create or replace function public.review_report(report_id uuid,decision text,reason text,
 joules numeric,expected_points numeric,allow_photo boolean)
returns numeric language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r reports; d jsonb; amount numeric:=0; asset uuid; approved numeric;
begin
 select * into strict r from reports where id=report_id for update;
 perform need_founder(r.community_id);
 if r.status='approved' and decision='approved' then return r.points; end if;
 if r.status<>'pending' or decision not in ('approved','rejected','clarify') then raise exception 'invalid review'; end if;
 if decision='approved' then
  select definition into strict d from action_versions where community_id=r.community_id and action_id=r.action_id and version=r.version;
  if (case when r.currency_version is null then action_quote(d,r.inputs)
           else currency_quote(r.community_id,d,r.inputs,r.currency_version) end)<>r.estimate then raise exception 'snapshot mismatch'; end if;
  approved:=coalesce(joules,(r.estimate->>'joules')::numeric);
  if approved not between 0 and 1e18 or scale(approved)>100 then raise exception 'invalid energy'; end if;
  amount:=review_quote(report_id,approved);
  if amount is distinct from expected_points then raise exception 'confirm exact reward'; end if;
  if allow_photo and not r.share_members then raise exception 'missing photo consent'; end if;
  if amount>0 then
   select x.id into strict asset from assets x join branches b on b.id=x.branch_id
     where x.community_id=r.community_id and x.symbol='JAwL' and b.key='energy';
   insert into ledger(community_id,asset_id,type,to_profile,amount,event_key,policy_version,authorized_by)
   values(r.community_id,asset,'reward',r.contributor,amount,'report:'||r.id,r.version,me());
  end if;
 end if;
 if (decision<>'approved' or approved<>(r.estimate->>'joules')::numeric)
   and coalesce(length(btrim(reason)),0)=0 then raise exception 'reason required'; end if;
 update reports set status=decision,note=reason,approved_j=approved,points=amount,
 reviewer=me(),reviewed_at=now(),photo_approved=(decision='approved' and allow_photo)
 where id=r.id;
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value,reason)
 values(r.community_id,me(),'review_report',r.id::text,jsonb_build_object('status',r.status),
 jsonb_build_object('status',decision,'joules',approved,'points',amount,'version',r.version,'photo',allow_photo),reason);
 return amount;
end $$;
create or replace function public.save_catalog_reward(c uuid,expected int,terms jsonb,joules numeric,confirmed numeric)
returns int language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare v int;
begin
 perform need_founder(c);
 perform 1 from communities where id=c for update;
 if preview_catalog_reward(c,terms,joules)::numeric is distinct from confirmed
 then raise exception 'confirm catalog reward'; end if;
 select coalesce(max(version),0) into v from catalog_rewards where community_id=c;
 if expected is distinct from v then raise exception 'stale catalog reward'; end if;
 insert into catalog_rewards(community_id,version,terms,created_by) values(c,v+1,terms,me());
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value)
 values(c,me(),'save_catalog_reward',c::text,to_jsonb(v),jsonb_build_object('version',v+1,'terms',terms));
 return v+1;
end $$;
insert into public.schema_migrations(version) values(49);
commit;
