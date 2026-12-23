-- Run in an EMPTY recovery target before restoring schema.sql. Never on the source.
-- New Supabase projects grant every new public table and function to anon and
-- authenticated. The export does not undo that, so without this file a restored
-- copy lets guests call internal functions. The export restores the defaults at the end.
do $$ begin
 if to_regclass('public.schema_migrations') is not null then raise exception 'Not an empty recovery target'; end if;
end $$;
alter default privileges in schema public revoke all on tables from anon,authenticated,service_role;
alter default privileges in schema public revoke all on sequences from anon,authenticated,service_role;
alter default privileges in schema public revoke all on functions from anon,authenticated,service_role;
