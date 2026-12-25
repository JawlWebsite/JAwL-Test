-- PROPOSAL ONLY for migration 0053. Not in supabase/migrations and not applied anywhere hosted.
-- Problem: Auth inserts the account first and stores app metadata later in the same transaction,
-- so the 0010 guard refuses every username registration. Fix: run the same checks at commit.
-- Before use: add the version guard, SQL tests, and updated status, postflight and additions checks.
begin;
create or replace function public.guard_internal_login() returns trigger language plpgsql
security definer set search_path=pg_catalog,public,pg_temp as $$
declare u auth.users;
begin
 -- Runs at commit, after Auth has stored app metadata in the same transaction.
 select * into u from auth.users where id=new.id;
 if not found then return null; end if;
 if tg_op='UPDATE' and u.email is not distinct from old.email then return null; end if;
 if tg_op='UPDATE' then
  if lower(old.email) like '%@users.jawl.invalid' or lower(u.email) like '%@users.jawl.invalid'
  then raise exception 'reserved login'; end if;
 elsif lower(u.email) like '%@users.jawl.invalid' then
  if u.email !~ '^[a-z0-9_]{3,30}@users[.]jawl[.]invalid$'
   or not exists(select 1 from communities where id::text=u.raw_app_meta_data->>'jawl_community')
   or exists(select 1 from profiles where lower(username)=split_part(u.email,'@',1))
  then raise exception 'reserved login'; end if;
 end if;
 return null;
end $$;
drop trigger jawl_internal_login on auth.users;
create constraint trigger jawl_internal_login after insert or update of email on auth.users
 deferrable initially deferred for each row execute function public.guard_internal_login();
commit;
