begin;
-- Internal aliases must be issued by the privileged registration service.
-- Auth metadata from user-editable raw_user_meta_data is never trusted.
create function public.guard_internal_login() returns trigger language plpgsql
security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 if tg_op='UPDATE' then
   if new.email is not distinct from old.email then return new; end if;
   if lower(old.email) like '%@users.jawl.invalid' or lower(new.email) like '%@users.jawl.invalid'
   then raise exception 'reserved login'; end if;
 elsif lower(new.email) like '%@users.jawl.invalid' then
   if new.email !~ '^[a-z0-9_]{3,30}@users[.]jawl[.]invalid$'
      or not exists(select 1 from communities where id::text=new.raw_app_meta_data->>'jawl_community')
      or exists(select 1 from profiles where lower(username)=split_part(new.email,'@',1))
   then raise exception 'reserved login'; end if;
 end if;
 return new;
end $$;
revoke execute on function public.guard_internal_login() from public,anon,authenticated,service_role;
create trigger jawl_internal_login before insert or update of email on auth.users
for each row execute function public.guard_internal_login();

-- Prevent a separate OAuth application taking a reserved name while its
-- username registration is waiting for a valid invite or a retry.
create function public.guard_reserved_name() returns trigger language plpgsql
security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 if exists(select 1 from auth.users where lower(email)=lower(new.username)||'@users.jawl.invalid'
    and id is distinct from new.auth_user_id) then raise exception 'name unavailable'; end if;
 return new;
end $$;
revoke execute on function public.guard_reserved_name() from public,anon,authenticated,service_role;
create trigger reserved_name before insert on public.profiles for each row execute function public.guard_reserved_name();
insert into public.schema_migrations(version) values(10);
commit;
