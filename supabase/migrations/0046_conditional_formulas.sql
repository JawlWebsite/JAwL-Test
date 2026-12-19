begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,45))
 then raise exception 'Migration order error before 0046'; end if;
end $$;

create or replace function public.bind_coefficients(node jsonb, constants jsonb, depth int)
returns jsonb language plpgsql immutable set search_path=pg_catalog,public,pg_temp as $$
declare k text;
begin
 if depth>10 or node is null then raise exception 'invalid expression'; end if;
 if jsonb_typeof(node)='array' then
  if jsonb_array_length(node)=5 and node->>0 in ('if_gt','if_gte','if_eq') then
   return jsonb_build_array(node->0,bind_coefficients(node->1,constants,depth+1),
    bind_coefficients(node->2,constants,depth+1),bind_coefficients(node->3,constants,depth+1),
    bind_coefficients(node->4,constants,depth+1));
  end if;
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

create or replace function public.formula_value(node jsonb, inputs jsonb, depth int)
returns numeric language plpgsql immutable set search_path=pg_catalog,public,pg_temp as $$
declare a numeric; b numeric; result numeric; yes_value numeric; no_value numeric;
begin
 if depth>10 or node is null then raise exception 'invalid expression'; end if;
 if jsonb_typeof(node)='number' then result:=node::numeric;
 elsif jsonb_typeof(node)='string' then
   if jsonb_typeof(inputs->(node#>>'{}')) is distinct from 'number' then raise exception 'unknown variable'; end if;
   result:=(inputs->>(node#>>'{}'))::numeric;
 elsif jsonb_typeof(node)='array' and jsonb_array_length(node)=5 then
   -- Evaluate both results. Never let a passing example conceal unsafe
   -- arithmetic, unknown variables or an invalid subtree in the other arm.
   a:=formula_value(node->1,inputs,depth+1);
   b:=formula_value(node->2,inputs,depth+1);
   yes_value:=formula_value(node->3,inputs,depth+1);
   no_value:=formula_value(node->4,inputs,depth+1);
   case node->>0
     when 'if_gt' then result:=case when a>b then yes_value else no_value end;
     when 'if_gte' then result:=case when a>=b then yes_value else no_value end;
     when 'if_eq' then result:=case when a=b then yes_value else no_value end;
     else raise exception 'unsupported operator';
   end case;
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

insert into public.schema_migrations(version) values(46);
commit;
