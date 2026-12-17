begin;
create table public.action_versions(
 community_id uuid references public.communities, action_id uuid not null, version int check(version>0),
 published boolean not null, definition jsonb not null, sample jsonb not null,
 created_by uuid references public.profiles, created_at timestamptz not null default now(),
 primary key(community_id,action_id,version)
);
create trigger immutable_actions before update or delete or truncate on public.action_versions
 for each statement execute function public.forbid_change();
alter table public.action_versions enable row level security;
revoke all on public.action_versions from public,anon,authenticated,service_role;
grant select on public.action_versions to authenticated;
create policy read_actions on public.action_versions for select using(
 public.founder_mfa(community_id) or (published and public.is_active(community_id)));

-- Expressions are bounded trees of numbers, field references and allowlisted
-- binary operators. Never interpret a string as a program or SQL.
create function public.formula_value(node jsonb, inputs jsonb, depth int)
returns numeric language plpgsql immutable set search_path=pg_catalog,public,pg_temp as $$
declare a numeric; b numeric; result numeric;
begin
 if depth>10 or node is null then raise exception 'invalid expression'; end if;
 if jsonb_typeof(node)='number' then result:=node::numeric;
 elsif jsonb_typeof(node)='string' then
   if jsonb_typeof(inputs->(node#>>'{}')) is distinct from 'number' then raise exception 'unknown variable'; end if;
   result:=(inputs->>(node#>>'{}'))::numeric;
 elsif jsonb_typeof(node)='array' and jsonb_array_length(node)=3 then
   a:=formula_value(node->1,inputs,depth+1);
   b:=formula_value(node->2,inputs,depth+1);
   case node->>0
     when '+' then result:=a+b;
     when '-' then result:=a-b;
     when '*' then result:=a*b;
     when '/' then result:=a/b;
     when 'min' then result:=least(a,b);
     when 'max' then result:=greatest(a,b);
     else raise exception 'unsupported operator';
   end case;
 else raise exception 'invalid expression'; end if;
 if abs(result)>1e18 or scale(result)>100 then raise exception 'numeric limit'; end if;
 return result;
end $$;

create function public.action_quote(d jsonb, inputs jsonb) returns jsonb
language plpgsql immutable set search_path=pg_catalog,public,pg_temp as $$
declare f jsonb; k text; seen text[]:='{}'; joules numeric; points numeric; field_unit text;
begin
 if jsonb_typeof(d) is distinct from 'object' or length(d::text)>16000
 or d-array['name','fields','formula','boundary','active','rate','cap','assumptions'] <> '{}'
 or not valid_base_settings(jsonb_build_object('public',jsonb_build_object('intro',d->'name')))
 or jsonb_typeof(d->'active') is distinct from 'boolean'
 or coalesce(d->>'boundary','') not in ('electricity','transport','thermal')
 or jsonb_typeof(d->'assumptions') is distinct from 'string' or length(btrim(d->>'assumptions')) not between 1 and 1000
 or jsonb_typeof(d->'rate') is distinct from 'number' or (d->>'rate')::numeric not between 0.001 and 1e12
 or jsonb_typeof(d->'cap') is distinct from 'number' or (d->>'cap')::numeric not between 0.001 and 1e12
 or round((d->>'cap')::numeric,3)<>(d->>'cap')::numeric
 or jsonb_typeof(d->'fields') is distinct from 'array' or jsonb_array_length(d->'fields') not between 1 and 12
 or jsonb_typeof(inputs) is distinct from 'object' or length(inputs::text)>4000
 then raise exception 'invalid action definition'; end if;
 for f in select * from jsonb_array_elements(d->'fields') loop
   k:=f->>'key'; field_unit:=f->>'unit';
   if jsonb_typeof(f)<>'object' or f-array['key','label','unit','min','max','integer']<>'{}'
   or k is null or k !~ '^[a-z][a-z0-9_]{0,23}$' or k=any(seen)
   or not valid_base_settings(jsonb_build_object('public',jsonb_build_object('intro',f->'label')))
   or field_unit is null or field_unit not in ('count','km','min','h','kWh','W','J','bulb_h','device_h')
   or jsonb_typeof(f->'integer') is distinct from 'boolean'
   or jsonb_typeof(f->'min') is distinct from 'number' or jsonb_typeof(f->'max') is distinct from 'number'
   or (f->>'min')::numeric<0 or (f->>'max')::numeric>1e12
   or jsonb_typeof(inputs->k) is distinct from 'number'
   or (inputs->>k)::numeric not between (f->>'min')::numeric and (f->>'max')::numeric
   or ((f->>'integer')::boolean and trunc((inputs->>k)::numeric)<>(inputs->>k)::numeric)
   then raise exception 'invalid field or input'; end if;
   seen:=array_append(seen,k);
 end loop;
 if inputs-seen<>'{}' then raise exception 'unexpected input'; end if;
 joules:=formula_value(d->'formula',inputs,0);
 if joules<0 then raise exception 'negative savings'; end if;
 points:=least(round(joules/(d->>'rate')::numeric,3),(d->>'cap')::numeric);
 return jsonb_build_object('joules',joules::text,'points',points::text,'boundary',d->>'boundary');
end $$;

create function public.preview_action(c uuid,d jsonb,inputs jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 perform need_founder(c);
 return action_quote(d,inputs);
end $$;

create function public.save_action(c uuid,a uuid,expected_version int,d jsonb,inputs jsonb,publish boolean)
returns int language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare cur int;
begin
 perform need_founder(c);
 perform 1 from communities where id=c for update;
 select coalesce(max(version),0) into cur from action_versions where community_id=c and action_id=a;
 if cur is distinct from expected_version then raise exception 'reload definition'; end if;
 perform action_quote(d,inputs);
 insert into action_versions(community_id,action_id,version,published,definition,sample,created_by)
 values(c,a,cur+1,publish,d,inputs,me());
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value)
 values(c,me(),case when publish then 'publish_action' else 'draft_action' end,a::text,
 jsonb_build_object('version',cur),jsonb_build_object('version',cur+1));
 return cur+1;
end $$;

create function public.estimate_action(c uuid,a uuid,v int,inputs jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare current_action action_versions;
begin
 if not is_active(c) then raise exception 'active membership required'; end if;
 select * into strict current_action from action_versions where community_id=c and action_id=a and published
 order by version desc limit 1;
 if current_action.version is distinct from v or current_action.definition->'active'<>'true'
 then raise exception 'definition changed'; end if;
 return action_quote(current_action.definition,inputs);
end $$;
revoke execute on function public.formula_value(jsonb,jsonb,int),public.action_quote(jsonb,jsonb),
 public.preview_action(uuid,jsonb,jsonb),public.save_action(uuid,uuid,int,jsonb,jsonb,boolean),
 public.estimate_action(uuid,uuid,int,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.preview_action(uuid,jsonb,jsonb),public.save_action(uuid,uuid,int,jsonb,jsonb,boolean),
 public.estimate_action(uuid,uuid,int,jsonb) to authenticated;
insert into public.schema_migrations(version) values(13);
commit;
