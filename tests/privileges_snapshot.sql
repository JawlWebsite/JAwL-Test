-- one line per API-role privilege on public tables and functions
select 'T|'||c.relname||'|'||r.rolname||'|'||concat_ws(',',
  case when has_table_privilege(r.rolname,c.oid,'select') then 'select' end,
  case when has_table_privilege(r.rolname,c.oid,'insert') then 'insert' end,
  case when has_table_privilege(r.rolname,c.oid,'update') then 'update' end,
  case when has_table_privilege(r.rolname,c.oid,'delete') then 'delete' end,
  case when has_table_privilege(r.rolname,c.oid,'truncate') then 'truncate' end)
from pg_class c join pg_namespace n on n.oid=c.relnamespace cross join pg_roles r
where n.nspname='public' and c.relkind in ('r','p') and r.rolname in ('anon','authenticated','service_role')
 and (has_table_privilege(r.rolname,c.oid,'select') or has_table_privilege(r.rolname,c.oid,'insert') or has_table_privilege(r.rolname,c.oid,'update') or has_table_privilege(r.rolname,c.oid,'delete') or has_table_privilege(r.rolname,c.oid,'truncate'))
union all
select 'F|'||p.proname||'('||pg_get_function_identity_arguments(p.oid)||')|'||concat_ws(',',
  case when has_function_privilege('anon',p.oid,'execute') then 'anon' end,
  case when has_function_privilege('authenticated',p.oid,'execute') then 'authenticated' end,
  case when has_function_privilege('service_role',p.oid,'execute') then 'service_role' end)
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and (has_function_privilege('anon',p.oid,'execute') or has_function_privilege('authenticated',p.oid,'execute') or has_function_privilege('service_role',p.oid,'execute'))
union all
select 'S|'||c.relname||'|'||r.rolname||'|'||concat_ws(',',
 case when has_sequence_privilege(r.rolname,c.oid,'select') then 'select' end,
 case when has_sequence_privilege(r.rolname,c.oid,'usage') then 'usage' end,
 case when has_sequence_privilege(r.rolname,c.oid,'update') then 'update' end)
from pg_class c join pg_namespace n on n.oid=c.relnamespace cross join pg_roles r
where n.nspname='public' and c.relkind='S' and r.rolname in ('anon','authenticated','service_role')
 and has_sequence_privilege(r.rolname,c.oid,'select,usage,update')
order by 1;
