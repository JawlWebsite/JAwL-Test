begin;
-- These identity sequences belong to the two append-only tables. The owner
-- generates IDs inside trusted writers. No API role needs raw sequence access.
do $$
declare seq regclass; relation text;
begin
 foreach relation in array array['public.ledger','public.audit_log'] loop
   seq:=pg_get_serial_sequence(relation,'id')::regclass;
   if seq is null then raise exception 'missing identity on %',relation; end if;
   execute format('revoke all on sequence %s from public,anon,authenticated,service_role',seq);
 end loop;
end $$;

-- Only lock a proposal visible to an active member. tally also checks access.
create or replace function public.close_vote(p uuid) returns void language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
declare r proposals; result boolean;
begin
 select * into r from proposals where id=p and is_active(community_id) and state in ('voting','closed') for update;
 if not found then raise exception 'unavailable'; end if;
 if r.state<>'voting' or clock_timestamp()<r.deadline then raise exception 'not ready'; end if;
 result:=(tally(p)->>'passed')::boolean;
 update proposals set state='closed',passed=result,implementation=case when result then 'awaiting' end where id=p;
 insert into notifications(community_id,recipient,kind) select r.community_id,profile_id,'voteClosed' from vote_weights where proposal=p;
end $$;
-- Aggregate only. An interrupted registration can still be resumed.
create function public.registration_backlog(c uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 perform need_founder(c);
 return (select jsonb_build_object('overHour',count(*),
   'overMonth',count(*) filter(where u.created_at<now()-interval '30 days'))
   from auth.users u where u.raw_app_meta_data->>'jawl_community'=c::text
   and u.email ~ '^[a-z0-9_]{3,30}@users[.]jawl[.]invalid$'
   and u.created_at<now()-interval '1 hour'
   and not exists(select 1 from profiles p where p.auth_user_id=u.id));
end $$;
revoke execute on function public.registration_backlog(uuid) from public,anon,authenticated,service_role;
grant execute on function public.registration_backlog(uuid) to authenticated;
insert into public.schema_migrations(version) values(23);
commit;
