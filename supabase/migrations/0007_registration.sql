begin;
-- 0006 did not record its version. Verify the actual trigger before recording it.
do $$ begin
 if (select count(*) from public.schema_migrations where version between 1 and 5) <> 5
 or not exists (
   select 1 from pg_trigger t join pg_proc p on p.oid=t.tgfoid
   where t.tgrelid='public.memberships'::regclass and t.tgname='founder_guard'
     and t.tgenabled='O' and p.oid='public.guard_founder()'::regprocedure
     and md5(replace(p.prosrc,chr(13),''))='935d8ae4cc67df502514130cbef781cc'
 ) then raise exception 'verify migrations 0001-0006 before upgrading'; end if;
end $$;
insert into public.schema_migrations(version) values(6) on conflict do nothing;

-- Unknown historical consent stays unknown. Never backfill a claim of acceptance.
alter table public.memberships
 add column applied_at timestamptz,
 add column application_method text,
 add column joining_reason text check(char_length(joining_reason)<=500),
 add column accepted_version int;

create function public.live_login() returns uuid language sql stable security definer
set search_path=pg_catalog,public,pg_temp as $$
 select user_id from auth.sessions
 where id=(auth.jwt()->>'session_id')::uuid and user_id=auth.uid()
$$;

-- Existing registration policy remains the sole writer for new profiles.
revoke execute on function public.register_profile(uuid,uuid,text,text,text,text),
 public.complete_registration(uuid,text,text,text) from public,anon,authenticated,service_role;

create function public.apply_registration(c uuid, auth_id uuid, uname text, dname text, invite text,
 method text, accepted boolean, accepted_version int, reason text)
returns text language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare result text; current_version int;
begin
 perform 1 from communities where id=c for share;
 if not found then raise exception 'unknown community'; end if;
 -- Serialize retries before checking prior membership and consuming an invite.
 perform 1 from auth.users where id=auth_id for update;
 if not found then raise exception 'unknown account'; end if;
 select m.status into result from profiles p join memberships m on p.id=m.profile_id
 where p.auth_user_id=auth_id and p.username=lower(uname) and m.community_id=c;
 if found then return result; end if;
 select coalesce((select version from config_versions where community_id=c and state='published'),0)
 into current_version;
 if accepted is not true or accepted_version is distinct from current_version
 then raise exception 'accept current rules and privacy policy'; end if;
 if dname is null or char_length(btrim(dname)) not between 1 and 60
    or dname ~ '[[:cntrl:]]' or length(reason)>500 then raise exception 'invalid application'; end if;
 result:=register_profile(c,auth_id,uname,btrim(dname),invite,method);
 update memberships set applied_at=now(),application_method=method,
   accepted_version=current_version, joining_reason=nullif(btrim(reason),'')
 where community_id=c and profile_id=(select id from profiles where auth_user_id=auth_id);
 return result;
end $$;

create function public.register_username(c uuid, auth_id uuid, uname text, dname text, invite text,
 accepted boolean, accepted_version int, reason text)
returns text language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 if not exists(select 1 from auth.users where id=auth_id and email=lower(uname)||'@users.jawl.invalid'
   and raw_app_meta_data->>'jawl_community'=c::text and email_confirmed_at is not null)
 then raise exception 'invalid account'; end if;
 return apply_registration(c,auth_id,uname,dname,invite,'username',accepted,accepted_version,reason);
end $$;

create function public.complete_registration(c uuid, uname text, dname text, invite text,
 accepted boolean, accepted_version int, reason text)
returns text language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare u auth.users; provider text:=auth.jwt()->'app_metadata'->>'provider';
begin
 select * into u from auth.users where id=live_login();
 if not found or u.email_confirmed_at is null or u.email is null then raise exception 'verified session required'; end if;
 if lower(u.email) like '%@users.jawl.invalid' then
   return register_username(c,u.id,uname,dname,invite,accepted,accepted_version,reason);
 end if;
 if provider is null or provider not in ('email','google') then raise exception 'unsupported provider'; end if;
 return apply_registration(c,u.id,uname,dname,invite,provider,accepted,accepted_version,reason);
end $$;

create function public.incomplete_registrations(c uuid) returns bigint language plpgsql
security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 perform need_founder(c);
 return (select count(*) from auth.users u where u.raw_app_meta_data->>'jawl_community'=c::text
  and u.created_at < now()-interval '1 hour' and not exists
  (select 1 from profiles where auth_user_id=u.id));
end $$;

revoke execute on function public.live_login(),public.apply_registration(uuid,uuid,text,text,text,text,boolean,int,text),
 public.register_username(uuid,uuid,text,text,text,boolean,int,text),
 public.complete_registration(uuid,text,text,text,boolean,int,text),public.incomplete_registrations(uuid)
 from public,anon,authenticated,service_role;
grant execute on function public.register_username(uuid,uuid,text,text,text,boolean,int,text) to service_role;
grant execute on function public.live_login(),public.complete_registration(uuid,text,text,text,boolean,int,text),
 public.incomplete_registrations(uuid) to authenticated;
insert into public.schema_migrations(version) values(7);
commit;
