begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,35))
 then raise exception 'Migration order error before 0036'; end if;
end $$;

-- Serialize code changes and identity replacement on the profile.
create function public.invalidate_codes(rotating boolean) returns uuid language plpgsql
security definer set search_path=pg_catalog,public,pg_temp as $$
declare p uuid:=me();
begin
 perform 1 from profiles where id=p and auth_user_id=auth.uid() for update;
 if not found or me() is distinct from p or (exists(select 1 from memberships where profile_id=p and role='founder')
    and coalesce(auth.jwt()->>'aal','')<>'aal2') then raise exception 'not allowed'; end if;
 -- Retained history must not become a growth path: bound rotations, never revocations.
 if rotating and (select count(*) from recovery_codes where profile_id=p and used_at>now()-interval '1 hour')>=40
 then raise exception 'try later'; end if;
 update recovery_codes set used_at=now() where profile_id=p and used_at is null;
 if found or rotating then
   insert into notifications(community_id,recipient,kind)
   select community_id,p,case when rotating then 'codesRotated' else 'codesRevoked' end
   from memberships where profile_id=p;
 end if;
 return p;
end $$;
revoke execute on function public.invalidate_codes(boolean) from public,anon,authenticated,service_role;

create or replace function public.revoke_recovery_codes() returns void language plpgsql
security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 perform invalidate_codes(false);
end $$;

create or replace function public.new_recovery_codes() returns setof text language plpgsql
security definer set search_path=pg_catalog,public,pg_temp as $$
declare code text; p uuid:=invalidate_codes(true);
begin
 for i in 1..8 loop
   code:=replace(gen_random_uuid()::text,'-','');
   insert into recovery_codes(hash,profile_id) values(h(code),p);
   return next code;
 end loop;
end $$;

create or replace function public.use_recovery_code(uname text, code text) returns uuid language plpgsql
security definer set search_path=pg_catalog,public,pg_temp as $$
declare a uuid; p uuid;
begin
 select id,auth_user_id into p,a from profiles where username=lower(uname) for update;
 if a is null then return null; end if;
 update recovery_codes set used_at=now() where profile_id=p and hash=h(code) and used_at is null;
 if not found then return null; end if;
 perform revoke_sessions(a);
 insert into notifications(community_id,recipient,kind)
 select community_id,p,'codeRedeemed' from memberships where profile_id=p;
 return a;
end $$;

create or replace function public.recover_founder(c uuid, new_auth uuid, why text) returns void language plpgsql
security definer set search_path=pg_catalog,public,pg_temp as $$
declare p uuid; old uuid;
begin
 if why is null or why !~ '[^[:space:]]' or length(why)>1000 then raise exception 'reason required'; end if;
 select pr.id,pr.auth_user_id into strict p,old from memberships m join profiles pr on pr.id=m.profile_id
 where m.community_id=c and m.role='founder' for update of pr;
 perform 1 from auth.users where id=new_auth and coalesce(lower(email),'') not like '%@users.jawl.invalid' for update;
 if not found or exists(select 1 from profiles where auth_user_id=new_auth) then raise exception 'unavailable login'; end if;
 update profiles set auth_user_id=new_auth where id=p;
 perform revoke_sessions(old);
 perform revoke_sessions(new_auth);
 update recovery_codes set used_at=now() where profile_id=p and used_at is null;
 insert into notifications(community_id,recipient,kind)
 select community_id,p,'loginReplaced' from memberships where profile_id=p;
 insert into audit_log(community_id,actor,operation,entity,reason) values(c,p,'recover_founder',new_auth::text,why);
end $$;
revoke execute on function public.recover_founder(uuid,uuid,text) from public,anon,authenticated,service_role;
insert into public.schema_migrations(version) values(36);
commit;
