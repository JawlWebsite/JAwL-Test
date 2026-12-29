-- Read only. Check the project name separately. Never repair history manually.
with history as (
 select array_agg(version order by version) versions, max(version) last_recorded
 from public.schema_migrations
)
select last_recorded, case
 when versions is distinct from array(select generate_series(1,last_recorded))
 then 'STOP - unexpected history'
 when last_recorded in (5,6) then 'Check ops/preflight_0006.sql first. Only if successful use UPGRADE_FROM_0006.sql'
 when last_recorded=64 then 'Check ops/postflight.sql. Do not repeat the upgrade'
 when last_recorded in (52,53,54,55,56,57,58,59,60,61,62,63) then 'Apply only the missing files from supabase/migrations, in order. Do not use UPGRADE_FROM_0006.sql'
 else 'STOP - no upgrade in this package for this version'
 end as next_step from history;
