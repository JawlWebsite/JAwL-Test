-- Use only on the verified source of a planned 0006 upgrade. Owner read access.
begin transaction isolation level repeatable read read only;
do $$
begin
 -- The SQL file omits version 6. The founder recorded it separately in JAwL-Test.
 if coalesce((select array_agg(version order by version) from public.schema_migrations),'{}')
   not in (array[1,2,3,4,5],array[1,2,3,4,5,6])
 then raise exception 'Unexpected version history. Check the actual installation before selecting a migration.'; end if;
 if not exists(select 1 from pg_trigger t join pg_proc p on p.oid=t.tgfoid
   where t.tgrelid='public.memberships'::regclass and t.tgname='founder_guard'
   and t.tgenabled='O' and p.oid='public.guard_founder()'::regprocedure
   and md5(replace(p.prosrc,chr(13),''))='935d8ae4cc67df502514130cbef781cc')
 then raise exception 'Missing or changed 0006 founder protection'; end if;
 if to_regclass('public.action_versions') is not null or to_regclass('public.rate_slots') is not null
    or to_regprocedure('public.live_login()') is not null
    or exists(select 1 from pg_trigger where tgrelid='auth.users'::regclass and tgname='jawl_internal_login')
    or exists(select 1 from storage.buckets where id='jawl-proof')
 then raise exception 'Partial installation or bucket collision. Investigate before upgrading.'; end if;
 if not exists(select 1 from public.memberships
   where community_id='00000000-0000-0000-0000-000000000001' and role='founder' and status='active')
 then raise exception 'Expected active founder is missing'; end if;
end $$;
select current_database() as database_name, current_setting('server_version') as postgres_version,
 (select max(version) from public.schema_migrations) as last_recorded,
 (select count(*) from public.config_versions where state='published') as publications;
commit;
