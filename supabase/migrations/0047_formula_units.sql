begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,46))
 then raise exception 'Migration order error before 0047'; end if;
end $$;

-- Called only after action_quote has validated the tree, inputs and depth.
-- Keep distinct scales until an explicit conversion. A bare literal is
-- contextual (including legacy implicit coefficients). Never reprice history.
create function public.expression_unit(node jsonb, units jsonb)
returns text language plpgsql immutable set search_path=pg_catalog,public,pg_temp as $$
declare op text; a text; b text; factor jsonb; swap text;
begin
 if jsonb_typeof(node)='number' then return 'literal'; end if;
 if jsonb_typeof(node)='string' then return units->>(node#>>'{}'); end if;
 op:=node->>0;
 a:=expression_unit(node->1,units);
 b:=expression_unit(node->2,units);
 if op in ('if_gt','if_gte','if_eq') then
  if a<>b and a<>'literal' and b<>'literal' then raise exception 'incompatible formula units'; end if;
  a:=expression_unit(node->3,units);
  b:=expression_unit(node->4,units);
  op:='min'; -- require compatible result units regardless of the sample
 end if;
 if op in ('+','-','min','max') then
  if a='literal' then return b; end if;
  if b='literal' or a=b then return a; end if;
  raise exception 'incompatible formula units';
 end if;
 if op='/' then
  if b='literal' or b='1' then return a; end if;
  if a=b then return '1'; end if;
  if a='J' and b='s' then return 'W'; end if;
  if a='J' and b='W' then return 's'; end if;
  if a='literal' then return '1/'||b; end if;
  return a||'/'||b;
 end if;
 if op<>'*' then raise exception 'unsupported operator'; end if;
 factor:=node->2;
 if a='literal' then swap:=a; a:=b; b:=swap; factor:=node->1; end if;
 if b='literal' then
  if (a='kWh' and factor='3600000'::jsonb) or (a='Wh' and factor='3600'::jsonb)
     or (a='Wmin' and factor='60'::jsonb) then return 'J'; end if;
  if (a='h' and factor='3600'::jsonb) or (a='min' and factor='60'::jsonb) then return 's'; end if;
  if a in ('count','bulb_h','device_h','km') then return 'implicit:'||a; end if;
  return a;
 end if;
 if a='J/'||b or b='J/'||a then return 'J'; end if;
 if a in ('1','count') then return b; end if;
 if b in ('1','count') then return a; end if;
 if b='W' then swap:=a; a:=b; b:=swap; end if;
 if a='W' and b='s' then return 'J'; end if;
 if a='W' and b='h' then return 'Wh'; end if;
 if a='W' and b='min' then return 'Wmin'; end if;
 return a||'*'||b;
end $$;

create function public.check_formula_units(d jsonb)
returns void language plpgsql immutable set search_path=pg_catalog,public,pg_temp as $$
declare item jsonb; units jsonb:='{}'; u text;
begin
 for item in select value from jsonb_array_elements((d->'fields')||coalesce(d->'coefficients','[]')) loop
  u:=btrim(item->>'unit');
  if u='literal' or u like 'implicit:%' then raise exception 'incompatible formula units'; end if;
  if u='J/item' then u:='J/count'; end if;
  units:=units||jsonb_build_object(item->>'key',u);
 end loop;
 if expression_unit(d->'formula',units) not in ('J','literal','implicit:count','implicit:km','implicit:bulb_h','implicit:device_h') then raise exception 'formula must yield joules'; end if;
end $$;
revoke all on function public.expression_unit(jsonb,jsonb),public.check_formula_units(jsonb)
 from public,anon,authenticated,service_role;

-- Admission only. Existing estimates and historical approval still use
-- action_quote with their original definitions and inputs.
create or replace function public.preview_action(c uuid,d jsonb,inputs jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare q jsonb;
begin
 perform need_founder(c);
 q:=action_quote(d,inputs);
 perform check_formula_units(d);
 return q;
end $$;

create or replace function public.save_action(c uuid,a uuid,expected_version int,d jsonb,inputs jsonb,publish boolean)
returns int language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare cur int;
begin
 perform need_founder(c);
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

insert into public.schema_migrations(version) values(47);
commit;
