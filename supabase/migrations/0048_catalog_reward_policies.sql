begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,47))
 then raise exception 'Migration order error before 0048'; end if;
end $$;

-- Independent reusable versions. No default assignment or retroactive update.
create table public.catalog_rewards(
 community_id uuid references public.communities,
 version integer check(version>0),
 terms jsonb not null,
 created_by uuid not null references public.profiles,
 created_at timestamptz not null default now(),
 primary key(community_id,version)
);
alter table public.catalog_rewards enable row level security;
revoke all on public.catalog_rewards from public,anon,authenticated,service_role;
grant select on public.catalog_rewards to authenticated;
create policy catalog_rewards_founder on public.catalog_rewards for select to authenticated
 using(founder_mfa(community_id));
create trigger catalog_rewards_fixed before update or delete or truncate on public.catalog_rewards
 for each statement execute function public.forbid_change();

create function public.preview_catalog_reward(c uuid,terms jsonb,joules numeric)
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
 return action_points(terms,joules)::text;
end $$;

create function public.save_catalog_reward(c uuid,expected int,terms jsonb,joules numeric,confirmed numeric)
returns int language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare v int;
begin
 if preview_catalog_reward(c,terms,joules)::numeric is distinct from confirmed
 then raise exception 'confirm catalog reward'; end if;
 perform 1 from communities where id=c for update;
 select coalesce(max(version),0) into v from catalog_rewards where community_id=c;
 if expected is distinct from v then raise exception 'stale catalog reward'; end if;
 insert into catalog_rewards(community_id,version,terms,created_by) values(c,v+1,terms,me());
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value)
 values(c,me(),'save_catalog_reward',c::text,to_jsonb(v),jsonb_build_object('version',v+1,'terms',terms));
 return v+1;
end $$;
revoke all on function public.preview_catalog_reward(uuid,jsonb,numeric),
 public.save_catalog_reward(uuid,int,jsonb,numeric,numeric) from public,anon,authenticated,service_role;
grant execute on function public.preview_catalog_reward(uuid,jsonb,numeric),
 public.save_catalog_reward(uuid,int,jsonb,numeric,numeric) to authenticated;

-- Bind the exact snapshot on admission. Existing versions and later reviews
-- read only their own frozen rate, rounding and caps, never the latest policy.
create function public.check_catalog_reward(c uuid,d jsonb)
returns void language plpgsql stable set search_path=pg_catalog,public,pg_temp as $$
begin
 if d?'rewardPolicy' and not exists(
   select from catalog_rewards p where p.community_id=c and to_jsonb(p.version)=d->'rewardPolicy'
    and d @> p.terms
 ) then raise exception 'catalog reward mismatch'; end if;
end $$;
revoke all on function public.check_catalog_reward(uuid,jsonb) from public,anon,authenticated,service_role;

alter function public.action_quote(jsonb,jsonb) rename to limited_action_quote;
create function public.action_quote(d jsonb, inputs jsonb) returns jsonb
language sql immutable set search_path=pg_catalog,public,pg_temp as $$
 select limited_action_quote(d-'rewardPolicy',inputs)
$$;
revoke all on function public.action_quote(jsonb,jsonb) from public,anon,authenticated,service_role;
create or replace function public.preview_action(c uuid,d jsonb,inputs jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare q jsonb;
begin
 perform need_founder(c);
 perform check_catalog_reward(c,d);
 q:=action_quote(d,inputs);
 perform check_formula_units(d);
 return q;
end $$;

create or replace function public.save_action(c uuid,a uuid,expected_version int,d jsonb,inputs jsonb,publish boolean)
returns int language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare cur int;
begin
 perform need_founder(c);
 perform check_catalog_reward(c,d);
 perform 1 from communities where id=c for update;
 select coalesce(max(version),0) into cur from action_versions where community_id=c and action_id=a;
 if cur is distinct from expected_version then raise exception 'reload definition'; end if;
 perform action_quote(d,inputs);
 perform check_formula_units(d);
 insert into action_versions(community_id,action_id,version,published,definition,sample,created_by)
 values(c,a,cur+1,publish,d,inputs,me());
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value)
 values(c,me(),case when publish then 'publish_action' else 'draft_action' end,a::text,
 jsonb_build_object('version',cur),jsonb_build_object('version',cur+1));
 return cur+1;
end $$;

insert into public.schema_migrations(version) values(48);
commit;
