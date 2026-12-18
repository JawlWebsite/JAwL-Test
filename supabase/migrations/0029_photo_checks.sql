begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,28))
 then raise exception 'Migration order error before 0029'; end if;
end $$;

-- Optional confirmations are private and never available to the formula.
alter function public.action_quote(jsonb,jsonb) rename to rounded_action_quote;
create function public.action_quote(d jsonb, inputs jsonb) returns jsonb
language plpgsql immutable set search_path=pg_catalog,public,pg_temp as $$
declare checks jsonb:=d->'photoChecks'; item jsonb; k text; keys text[]:='{}';
begin
 if checks is null then return rounded_action_quote(d,inputs); end if;
 if jsonb_typeof(checks)<>'array' or jsonb_array_length(checks)>3 then raise exception 'invalid proof rules'; end if;
 if jsonb_typeof(inputs) is distinct from 'object' then raise exception 'invalid proof answers'; end if;
 for item in select value from jsonb_array_elements(checks) loop
  k:='_'||(item#>>'{}');
  if item not in ('"photoActivity"','"photoQuantity"','"photoReading"') or k=any(keys)
  then raise exception 'invalid proof rules'; end if;
  if inputs?k and inputs->k<>'true' then raise exception 'invalid proof answers'; end if;
  keys:=array_append(keys,k);
 end loop;
 return rounded_action_quote(d-'photoChecks',inputs-keys);
end $$;
revoke all on function public.action_quote(jsonb,jsonb) from public,anon,authenticated,service_role;

-- Preview and estimate need no photo. At submission bind attestations to the
-- exact saved definition. submit_report also verifies the private object.
create function public.require_photo_checks() returns trigger
language plpgsql set search_path=pg_catalog,public,pg_temp as $$
declare checks jsonb; k text;
begin
 select definition->'photoChecks' into strict checks from public.action_versions
 where community_id=new.community_id and action_id=new.action_id and version=new.version;
 for k in select jsonb_array_elements_text(checks) loop
  if new.inputs->('_'||k) is distinct from 'true'::jsonb then
   raise exception 'missing photo confirmation';
  end if;
 end loop;
 return new;
end $$;
revoke all on function public.require_photo_checks() from public,anon,authenticated,service_role;
create trigger report_photo_checks before insert on public.reports
 for each row execute function public.require_photo_checks();
insert into public.schema_migrations(version) values(29);
commit;
