begin;
alter function public.action_quote(jsonb,jsonb) rename to guided_action_quote;
-- Defaults are presentation hints only. Never supply a missing answer on the server.
create function public.action_quote(d jsonb, inputs jsonb) returns jsonb
language plpgsql immutable set search_path=pg_catalog,public,pg_temp as $$
declare defaults jsonb:=d->'defaults'; f jsonb; k text; v numeric; result jsonb;
begin
 if defaults is null then return guided_action_quote(d,inputs); end if;
 if jsonb_typeof(defaults)<>'object' or length(defaults::text)>1024 then
  raise exception 'invalid default';
 end if;
 result:=guided_action_quote(d-'defaults',inputs);
 for f in select * from jsonb_array_elements(d->'fields') loop
  k:=f->>'key';
  if defaults?k then
   if jsonb_typeof(defaults->k)<>'number' then raise exception 'invalid default'; end if;
   v:=(defaults->>k)::numeric;
   if v not between (f->>'min')::numeric and (f->>'max')::numeric
      or ((f->>'integer')::boolean and trunc(v)<>v)
   then raise exception 'invalid default'; end if;
   defaults:=defaults-k;
  end if;
 end loop;
 if defaults<>'{}' then raise exception 'invalid default'; end if;
 return result;
end $$;
revoke execute on function public.action_quote(jsonb,jsonb) from public,anon,authenticated,service_role;
insert into public.schema_migrations(version) values(27);
commit;
