-- Rules that must hold whatever the snapshot says.
do $$ declare bad text; begin
 -- 1. every public table has row level security
 select string_agg(c.relname,', ') into bad from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relkind in ('r','p') and not c.relrowsecurity;
 if bad is not null then raise exception 'FAIL no RLS: %',bad; end if;
 -- 2. anon has no table access at all
 select string_agg(c.relname,', ') into bad from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relkind in ('r','p') and (has_table_privilege('anon',c.oid,'select') or has_table_privilege('anon',c.oid,'insert') or has_table_privilege('anon',c.oid,'update') or has_table_privilege('anon',c.oid,'delete'));
 if bad is not null then raise exception 'FAIL anon table access: %',bad; end if;
 -- 3. signed-in users never write tables directly: every write goes through a checked function
 select string_agg(c.relname,', ') into bad from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relkind in ('r','p') and (has_table_privilege('authenticated',c.oid,'insert') or has_table_privilege('authenticated',c.oid,'update') or has_table_privilege('authenticated',c.oid,'delete') or has_table_privilege('authenticated',c.oid,'truncate'));
 if bad is not null then raise exception 'FAIL authenticated direct writes: %',bad; end if;
 -- 4. anon may execute only the deliberately public functions
 select string_agg(p.proname,', ') into bad from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and has_function_privilege('anon',p.oid,'execute') and p.proname not in ('read_config','read_logo','spiral','visible_photo');
 if bad is not null then raise exception 'FAIL anon can execute: %',bad; end if;
 -- 5. every security-definer function pins its search_path
 select string_agg(p.proname,', ') into bad from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.prosecdef and not exists(select 1 from unnest(coalesce(p.proconfig,'{}')) x where x like 'search_path=%');
 if bad is not null then raise exception 'FAIL definer without search_path: %',bad; end if;
 -- 6. service-only helpers are not open to signed-in users
 select string_agg(p.proname,', ') into bad from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and has_function_privilege('authenticated',p.oid,'execute')
  and p.proname in ('rate_ok','revoke_sessions','use_recovery_code','register_profile','register_username','apply_registration','photo_path','bootstrap_founder','recover_founder','orphan_auth_users');
 if bad is not null then raise exception 'FAIL internal function open to members: %',bad; end if;
 -- Cover column-only grants, ancillary table permissions and identity sequences.
 select string_agg(c.relname||'/'||r.rolname,', ') into bad
 from pg_class c join pg_namespace n on n.oid=c.relnamespace cross join pg_roles r
 where n.nspname='public' and c.relkind in ('r','p','v','m','f') and r.rolname in ('anon','authenticated')
 and (has_table_privilege(r.rolname,c.oid,'insert,update,delete,truncate,references,trigger')
   or has_any_column_privilege(r.rolname,c.oid,'insert,update,references')
   or (r.rolname='anon' and has_any_column_privilege(r.rolname,c.oid,'select')));
 if bad is not null then raise exception 'FAIL direct access: %',bad; end if;
 select string_agg(c.relname||'/'||r.rolname,', ') into bad
 from pg_class c join pg_namespace n on n.oid=c.relnamespace cross join pg_roles r
 where n.nspname='public' and c.relkind='S' and r.rolname in ('anon','authenticated','service_role')
 and has_sequence_privilege(r.rolname,c.oid,'select,usage,update');
 if bad is not null then raise exception 'FAIL direct sequence access: %',bad; end if;
 raise notice 'PASS structural privilege rules';
end $$;
