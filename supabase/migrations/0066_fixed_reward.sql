-- Founder decision of 2026-12-29. One jAwL for each approved report, whatever it saved.
-- The rule belongs to the currency version that every report already keeps, so earlier
-- reports, balances and history do not change. The energy is calculated as before.
-- Installing this changes nothing until the Founder publishes the new rule.
begin;
alter table public.currency_rates
 add column fixed numeric check(fixed between 0.001 and 1e6 and fixed=round(fixed,3)),
 add column per_day int check(per_day between 1 and 1000);
comment on column public.currency_rates.fixed is 'Points for each approved report. Empty: the points follow the energy and the rate.';
comment on column public.currency_rates.per_day is 'Reports one member may send in a UTC day. Empty: no such limit.';

-- The only place that chooses between the two rules.
create function public.currency_points(rule public.currency_rates, d jsonb, joules numeric) returns numeric
language sql immutable set search_path=pg_catalog,public,pg_temp as $$
 select coalesce(round(rule.fixed,3),action_points(d||jsonb_build_object('rate',rule.rate),joules))
$$;

create function public.set_reward_rule(c uuid, expected int, new_rate numeric, new_fixed numeric, new_per_day int, confirmed boolean)
returns int language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare prev currency_rates;
begin
 perform need_founder(c);
 perform 1 from communities where id=c for update;
 select * into strict prev from currency_rates where community_id=c order by version desc limit 1;
 if confirmed is not true or expected is distinct from prev.version
    or (new_rate,new_fixed,new_per_day) is not distinct from (prev.rate,prev.fixed,prev.per_day)
 then raise exception 'confirm changed currency rate against current version'; end if;
 insert into currency_rates(community_id,version,rate,fixed,per_day) values(c,expected+1,new_rate,new_fixed,new_per_day);
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value)
 values(c,me(),'publish_currency',c::text,
  jsonb_build_object('version',prev.version,'rate',prev.rate,'fixed',prev.fixed,'per_day',prev.per_day),
  jsonb_build_object('version',expected+1,'rate',new_rate,'fixed',new_fixed,'per_day',new_per_day));
 return expected+1;
end $$;

-- An older website changes only the rate and keeps the rest.
create or replace function public.publish_currency(c uuid, expected integer, new_rate numeric, confirmed boolean)
returns integer language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare prev currency_rates;
begin
 perform need_founder(c);
 select * into strict prev from currency_rates where community_id=c order by version desc limit 1;
 return set_reward_rule(c,expected,new_rate,prev.fixed,prev.per_day,confirmed);
end $$;

CREATE OR REPLACE FUNCTION public.currency_quote(c uuid, d jsonb, inputs jsonb, pinned integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare cfg currency_rates; q jsonb;
begin
 if pinned is null then cfg:=current_currency(c);
 else select * into strict cfg from currency_rates where community_id=c and version=pinned;
 end if;
 q:=action_quote(d||jsonb_build_object('rate',cfg.rate),inputs)
   ||jsonb_build_object('currencyRate',cfg.rate,'currencyVersion',cfg.version);
 if cfg.fixed is null then return q; end if;
 return q||jsonb_build_object('fixedReward',cfg.fixed,'points',currency_points(cfg,d,(q->>'joules')::numeric)::text);
end $function$;

CREATE OR REPLACE FUNCTION public.review_quote(report_id uuid, joules numeric)
 RETURNS numeric
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare r reports; d jsonb; approved numeric; cfg currency_rates;
begin
 select * into strict r from reports where id=report_id;
 perform need_founder(r.community_id);
 select definition into strict d from action_versions where community_id=r.community_id and action_id=r.action_id and version=r.version;
 approved:=coalesce(joules,(r.estimate->>'joules')::numeric);
 if approved not between 0 and 1e18 or scale(approved)>100 then raise exception 'invalid energy'; end if;
 if r.contributor=me() then return 0; end if;
 if r.currency_version is not null then
  select * into strict cfg from currency_rates p
   where p.community_id=r.community_id and p.version=r.currency_version;
  return currency_points(cfg,d,approved);
 end if;
 return action_points(d,approved);
end $function$;

CREATE OR REPLACE FUNCTION public.discovery_quote(event_id uuid, energy numeric, expected integer)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare d discoveries; cfg discovery_rewards; rule currency_rates;
begin
 select * into d from discoveries where id=event_id and founder_mfa(community_id);
 if not found then raise exception 'unavailable'; end if;
 select * into cfg from discovery_rewards where community_id=d.community_id order by version desc limit 1;
 if not found or expected is distinct from cfg.version then raise exception 'stale policy'; end if;
 if energy is null or energy not between 0 and 1e18 or scale(energy)>12 then raise exception 'invalid energy'; end if;
 if d.contributor=me() then return '0'; end if;
 select * into strict rule from currency_rates p where p.community_id=d.community_id and p.version=coalesce(d.currency_version,1);
 if d.currency_version is null then rule.rate:=coalesce(rule.legacy_discovery,rule.rate); end if;
 return currency_points(rule,to_jsonb(cfg),energy)::text;
end $function$;

CREATE OR REPLACE FUNCTION public.preview_catalog_reward(c uuid, terms jsonb, joules numeric)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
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
 return currency_points(current_currency(c),terms,joules)::text;
end $function$;

CREATE OR REPLACE FUNCTION public.decide_trusted_report()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare r reports; g trust_grants; d jsonb; amount numeric; waits text[]:='{}'; cfg currency_rates;
begin
 g:=current_trust(new.community_id,new.contributor);
 if g.permissions is null or not 'approve'=any(g.permissions) then return new; end if;
 perform pg_advisory_xact_lock(hashtextextended(new.community_id::text||new.contributor::text||new.action_id::text,32));
 select * into strict r from reports where id=new.id for update;
 select definition into strict d from action_versions
  where community_id=r.community_id and action_id=r.action_id and version=r.version;
 select * into strict cfg from currency_rates where community_id=r.community_id and version=r.currency_version;
 amount:=currency_points(cfg,d,(r.estimate->>'joules')::numeric);
 if r.status<>'pending' or (d->>'dailyCap' is null and d->>'weeklyCap' is null)
    -- A person looks at a report that saved nothing, also when the reward is fixed.
    or (r.estimate->>'joules')::numeric<=0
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
end $function$;

-- Counted when a report is sent, so that nothing waits that could never be approved.
-- Rejected reports and actions the Founder recorded for the member do not count.
create function public.limit_daily_reports() returns trigger
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare most int; day_start timestamptz:=date_trunc('day',new.submitted_at,'UTC');
begin
 select per_day into strict most from currency_rates where community_id=new.community_id and version=new.currency_version;
 if most is null then return new; end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'reward window cannot be verified'; end if;
 perform pg_advisory_xact_lock(hashtextextended(new.community_id::text||new.contributor::text,66));
 if (select count(*) from reports where community_id=new.community_id and contributor=new.contributor
   and recorded_by is null and status<>'rejected'
   and submitted_at>=day_start and submitted_at<day_start+interval '24 hours')>=most
 then raise exception 'daily report limit'; end if;
 return new;
end $$;
-- After report_currency, which fills in the version. Triggers run by name.
create trigger report_daily before insert on public.reports for each row when (new.recorded_by is null)
 execute function public.limit_daily_reports();

revoke execute on function public.currency_points(public.currency_rates,jsonb,numeric),public.limit_daily_reports(),
 public.set_reward_rule(uuid,int,numeric,numeric,int,boolean) from public,anon,authenticated,service_role;
grant execute on function public.set_reward_rule(uuid,int,numeric,numeric,int,boolean) to authenticated;
insert into public.schema_migrations(version) values(66);
commit;
