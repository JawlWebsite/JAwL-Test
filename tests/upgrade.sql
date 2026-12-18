-- Capture all old columns, allowing future migrations to add new ones.
create temporary table before_upgrade(relation regclass, rows jsonb);
do $$
declare r regclass;
begin
 foreach r in array array['auth.users','auth.sessions','profiles','memberships','assets','balances',
  'ledger','audit_log','config_versions','branches','communities']::regclass[] loop
  execute format('insert into before_upgrade select $1,jsonb_agg(to_jsonb(t)) from %s t',r) using r;
 end loop;
end $$;
\i :upgrade_script
\o :after_counts
\pset format unaligned
\pset tuples_only on
\i ops/reconcile.sql
\o
\i ops/postflight.sql
do $$
declare old record; current_rows jsonb;
begin
 for old in select * from before_upgrade loop
  execute format('select jsonb_agg(to_jsonb(t)) from %s t',old.relation) into current_rows;
  if old.rows is null or current_rows is null or not current_rows @> old.rows
    or jsonb_array_length(current_rows)<>jsonb_array_length(old.rows)
  then raise exception 'preservation failed for %',old.relation; end if;
  raise notice 'PASS populated upgrade %',old.relation;
 end loop;
end $$;
select ok((select min(version)=1 and max(version)=count(*) and count(*)=:migration_count from schema_migrations),'sequential schema history');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal2"}';
set role authenticated;
select rollback_config('00000000-0000-0000-0000-000000000001',2,3);
select ok((select data->>'name'='B' and version=4 from config_versions where state='published'),'restore after upgrade');
reset role;
select ok((select jsonb_agg(to_jsonb(t)) from balances t)=(select rows from before_upgrade where relation='balances'::regclass),'rollback preserves every balance');
select ok((select jsonb_agg(to_jsonb(t)) from ledger t)=(select rows from before_upgrade where relation='ledger'::regclass),'rollback preserves ledger');
