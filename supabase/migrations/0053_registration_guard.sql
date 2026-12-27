begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,52))
 then raise exception 'Migration order error before 0053'; end if;
end $$;

-- Auth inserts an account first and stores its app metadata later in the same
-- transaction. The 0010 guard checked at insert, so it refused every username
-- registration. The same checks now run at commit, on the final account.
create or replace function public.guard_internal_login() returns trigger language plpgsql
security definer set search_path=pg_catalog,public,pg_temp as $$
declare u auth.users;
begin
 select * into u from auth.users where id=new.id;
 if not found then return null; end if;
 if tg_op='UPDATE' then
   if u.email is not distinct from old.email then return null; end if;
   if lower(old.email) like '%@users.jawl.invalid' or lower(u.email) like '%@users.jawl.invalid'
   then raise exception 'reserved login'; end if;
 elsif lower(u.email) like '%@users.jawl.invalid' then
   if u.email !~ '^[a-z0-9_]{3,30}@users[.]jawl[.]invalid$'
      or not exists(select 1 from communities where id::text=u.raw_app_meta_data->>'jawl_community')
      or exists(select 1 from profiles where lower(username)=split_part(u.email,'@',1) and auth_user_id is distinct from u.id)
   then raise exception 'reserved login'; end if;
 end if;
 return null;
end $$;
drop trigger jawl_internal_login on auth.users;
create constraint trigger jawl_internal_login after insert or update of email on auth.users
deferrable initially deferred for each row execute function public.guard_internal_login();

insert into public.schema_migrations(version) values(53);
commit;
