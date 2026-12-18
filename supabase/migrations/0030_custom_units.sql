begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,29))
 then raise exception 'Migration order error before 0030'; end if;
end $$;

-- Like the built-in selectors, inputs are always recorded in formula units.
-- Strip display metadata only for validation, never from the saved version.
alter function public.action_quote(jsonb,jsonb) rename to proof_action_quote;
create function public.action_quote(d jsonb, inputs jsonb) returns jsonb
language plpgsql immutable set search_path=pg_catalog,public,pg_temp as $$
declare f jsonb; u jsonb; l text; fields jsonb:='[]';
begin
 if jsonb_typeof(d->'fields') is distinct from 'array' then raise exception 'invalid action definition'; end if;
 if jsonb_array_length(d->'fields')>12 then raise exception 'invalid action definition'; end if;
 for f in select value from jsonb_array_elements(d->'fields') loop
  if f?'entryUnit' then
   u:=f->'entryUnit';
   if jsonb_typeof(u)<>'object' or u-array['label','factor']<>'{}'
    or jsonb_typeof(u->'factor') is distinct from 'number'
    or (u->>'factor')::numeric not between 0.000000001 and 1000000000
    or valid_public_copy(u->'label') is not true
   then raise exception 'invalid entry unit'; end if;
   foreach l in array array['en','he'] loop
    if length(u->'label'->>l)>40 or lower(btrim(u->'label'->>l)) in
       ('count','km','m','min','h','s','kwh','wh','w','kw','j','bulb_h','device_h')
    then raise exception 'invalid entry unit'; end if;
   end loop;
   f:=f-'entryUnit';
  end if;
  fields:=fields||jsonb_build_array(f);
 end loop;
 return proof_action_quote(jsonb_set(d,'{fields}',fields),inputs);
end $$;
revoke all on function public.action_quote(jsonb,jsonb) from public,anon,authenticated,service_role;
insert into public.schema_migrations(version) values(30);
commit;
