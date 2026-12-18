begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,30))
 then raise exception 'Migration order error before 0031'; end if;
end $$;

-- Resolve only constant leaves. Never extend the caller-controlled input map.
create function public.bind_coefficients(node jsonb, constants jsonb, depth int)
returns jsonb language plpgsql immutable set search_path=pg_catalog,public,pg_temp as $$
declare k text;
begin
 if depth>10 or node is null then raise exception 'invalid expression'; end if;
 if jsonb_typeof(node)='array' then
  if jsonb_array_length(node)<>3 then raise exception 'invalid expression'; end if;
  return jsonb_build_array(node->0,bind_coefficients(node->1,constants,depth+1),
    bind_coefficients(node->2,constants,depth+1));
 end if;
 if jsonb_typeof(node)='string' then
  k:=node#>>'{}';
  if left(k,1)='@' then
   if not constants?k then raise exception 'missing coefficient'; end if;
   return constants->k;
  end if;
 end if;
 return node;
end $$;
revoke all on function public.bind_coefficients(jsonb,jsonb,int) from public,anon,authenticated,service_role;

alter function public.action_quote(jsonb,jsonb) rename to unit_action_quote;
create function public.action_quote(d jsonb, inputs jsonb) returns jsonb
language plpgsql immutable set search_path=pg_catalog,public,pg_temp as $$
declare item jsonb; constants jsonb:='{}'; coefficients jsonb:=coalesce(d->'coefficients','[]');
 k text; names_en text[]:='{}'; names_he text[]:='{}'; en text; he text;
begin
 if not (d ?| array['references','coefficients']) then return unit_action_quote(d,inputs); end if;
 if length(d::text)>60000 or jsonb_typeof(coefficients)<>'array'
 then raise exception 'invalid calculation sources'; end if;
 if jsonb_array_length(coefficients)>12 then raise exception 'invalid calculation sources'; end if;
 if d?'references' and (jsonb_typeof(d->'references')<>'string'
    or length(d->>'references')>2000 or d->>'references' !~ '[^[:space:]]'
    or valid_public_copy(jsonb_build_object('en',d->'references','he',d->'references')) is not true)
 then raise exception 'invalid references'; end if;
 for item in select value from jsonb_array_elements(coefficients) loop
  k:=item->>'key';
  en:=lower(btrim(item#>>'{label,en}')); he:=btrim(item#>>'{label,he}');
  if jsonb_typeof(item)<>'object' or item-array['key','label','unit','value','source']<>'{}'
    or coalesce(k,'') !~ '^@([1-9]|1[0-2])$' or constants?k
    or valid_public_copy(item->'label') is not true or length(en)>80 or length(he)>80
    or en=any(names_en) or he=any(names_he)
    or valid_public_copy(jsonb_build_object('en',item->'unit','he',item->'source')) is not true
    or length(item->>'unit')>60 or length(item->>'source')>500
    or jsonb_typeof(item->'value') is distinct from 'number'
  then raise exception 'invalid coefficient'; end if;
  if abs((item->>'value')::numeric)>1e18 or scale((item->>'value')::numeric)>18
  then raise exception 'invalid coefficient'; end if;
  constants:=constants||jsonb_build_object(k,item->'value');
  names_en:=array_append(names_en,en); names_he:=array_append(names_he,he);
 end loop;
 return unit_action_quote(jsonb_set(d-array['references','coefficients'],'{formula}',
   bind_coefficients(d->'formula',constants,0)),inputs);
end $$;
revoke all on function public.action_quote(jsonb,jsonb) from public,anon,authenticated,service_role;
insert into public.schema_migrations(version) values(31);
commit;
