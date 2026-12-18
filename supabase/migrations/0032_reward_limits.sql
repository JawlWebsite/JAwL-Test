begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,31))
 then raise exception 'Migration order error before 0032'; end if;
end $$;

alter function public.action_quote(jsonb,jsonb) rename to sourced_action_quote;
create function public.action_quote(d jsonb, inputs jsonb) returns jsonb
language plpgsql immutable set search_path=pg_catalog,public,pg_temp as $$
declare k text; v numeric;
begin
 foreach k in array array['dailyCap','weeklyCap'] loop
  if d?k then
   if jsonb_typeof(d->k)<>'number' then raise exception 'invalid reward limit'; end if;
   v:=(d->>k)::numeric;
   if v not between 0.001 and 1e12 or v<>round(v,3) then raise exception 'invalid reward limit'; end if;
  end if;
 end loop;
 return sourced_action_quote(d-array['dailyCap','weeklyCap'],inputs);
end $$;
revoke all on function public.action_quote(jsonb,jsonb) from public,anon,authenticated,service_role;

create index report_limit_window on public.reports(community_id,contributor,action_id,reviewed_at)
 where status='approved';
-- The approval RPC writes the ledger first. Any exception here rolls back
-- that write, balance, notices and report together. Count all versions.
create function public.check_reward_window() returns trigger
language plpgsql set search_path=pg_catalog,public,pg_temp as $$
declare daily numeric; weekly numeric; today numeric; this_week numeric;
 day_start timestamptz:=date_trunc('day',new.reviewed_at,'UTC');
 week_start timestamptz:=date_trunc('week',new.reviewed_at,'UTC');
begin
 perform pg_advisory_xact_lock(hashtextextended(new.community_id::text||new.contributor::text||new.action_id::text,32));
 select (definition->>'dailyCap')::numeric,(definition->>'weeklyCap')::numeric into strict daily,weekly
 from public.action_versions where community_id=new.community_id and action_id=new.action_id and version=new.version;
 if daily is null and weekly is null then return new; end if;
 if current_setting('transaction_isolation')<>'read committed' or new.reviewed_at is null
 then raise exception 'reward window cannot be verified'; end if;
 select coalesce(sum(points) filter(where reviewed_at>=day_start and reviewed_at<day_start+interval '24 hours'),0),
        coalesce(sum(points),0) into today,this_week
 from public.reports where community_id=new.community_id and contributor=new.contributor
 and action_id=new.action_id and status='approved'
 and reviewed_at>=week_start and reviewed_at<week_start+interval '168 hours';
 if today+new.points>daily then raise exception 'daily reward limit'; end if;
 if this_week+new.points>weekly then raise exception 'weekly reward limit'; end if;
 return new;
end $$;
revoke all on function public.check_reward_window() from public,anon,authenticated,service_role;
create trigger reward_window before update of status on public.reports
 for each row when (new.status='approved' and old.status<>'approved' and new.points>0)
 execute function public.check_reward_window();
insert into public.schema_migrations(version) values(32);
commit;
