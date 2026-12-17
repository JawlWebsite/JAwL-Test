begin;
create function founder_mfa(c uuid) returns boolean language sql stable security definer set search_path=public as $$select is_founder(c) and coalesce(auth.jwt()->>'aal','')='aal2'$$;
-- founder-wide reads now need MFA, also over the direct API
alter policy r on profiles using(id=me() or exists(select 1 from memberships m where m.profile_id=profiles.id and founder_mfa(m.community_id)));
alter policy r on memberships using(profile_id=me() or founder_mfa(community_id));
alter policy r on balances using((profile_id=me() and is_active(community_id)) or founder_mfa(community_id));
alter policy r on ledger using((me() in (from_profile,to_profile) and is_active(community_id)) or founder_mfa(community_id));
alter policy r on config_versions using(founder_mfa(community_id));
alter policy r on audit_log using(founder_mfa(community_id));
alter policy r on community_roles using(founder_mfa(community_id));
alter table invites add id uuid not null default gen_random_uuid() unique, add requires_approval boolean, add revoked_at timestamptz;

create function admit(c uuid, p uuid, invite text) returns text language plpgsql security definer set search_path=public as $$
declare mode text; need boolean; s text := 'pending'; begin
 select coalesce((select data->>'registration_mode' from config_versions where community_id=c and state='published'),'approval') into mode;
 if mode='closed' then raise exception 'registration closed'; end if;
 if mode in ('invite','invite_open') then
  update invites set uses_left=uses_left-1 where hash=h(invite) and community_id=c and uses_left>0 and revoked_at is null and (expires_at is null or expires_at>now()) returning requires_approval into need;
  if not found then raise exception 'invalid invitation'; end if;
  if not coalesce(need,mode='invite') then s:='active'; end if;
 elsif mode='open' then s:='active'; end if;
 insert into memberships(community_id,profile_id,status) values(c,p,s); return s; end $$;
create or replace function register_profile(c uuid, auth_id uuid, uname text, dname text, invite text default null, method text default 'username') returns text language plpgsql security definer set search_path=public as $$
declare d jsonb; p uuid; begin
 select data into d from config_versions where community_id=c and state='published';
 if not coalesce((d->'methods'->>method)::boolean, method='username') then raise exception 'method disabled'; end if;
 if uname !~ '^[A-Za-z0-9_]{3,30}$' then raise exception 'invalid username'; end if;
 insert into profiles(auth_user_id,username,display_name) values(auth_id,lower(uname),dname) returning id into p;
 return admit(c,p,invite); end $$;
-- one global identity joins further communities
create function join_community(c uuid, invite text default null) returns text language plpgsql security definer set search_path=public as $$ begin
 if me() is null then raise exception 'not allowed'; end if; return admit(c,me(),invite); end $$;

drop function create_invite(uuid,int,timestamptz);
create function create_invite(c uuid, n int default 1, expires timestamptz default null, needs_approval boolean default null) returns text language plpgsql security definer set search_path=public as $$
declare code text := replace(gen_random_uuid()::text,'-',''); begin
 perform need_founder(c); if n<1 then raise exception 'uses must be positive'; end if;
 insert into invites(hash,community_id,expires_at,uses_left,requires_approval) values(h(code),c,expires,n,needs_approval);
 insert into audit_log(community_id,actor,operation,entity) values(c,me(),'create_invite',n::text); return code; end $$;
create function list_invites(c uuid) returns table(id uuid, uses_left int, expires_at timestamptz, requires_approval boolean, revoked_at timestamptz) language plpgsql security definer set search_path=public as $$ begin
 perform need_founder(c); return query select i.id,i.uses_left,i.expires_at,i.requires_approval,i.revoked_at from invites i where i.community_id=c; end $$;
create function revoke_invite(c uuid, invite_id uuid) returns void language plpgsql security definer set search_path=public as $$ begin
 perform need_founder(c); update invites i set revoked_at=now() where i.id=invite_id and i.community_id=c;
 insert into audit_log(community_id,actor,operation,entity) values(c,me(),'revoke_invite',invite_id::text); end $$;

create function check_config() returns trigger language plpgsql as $$ declare d jsonb := new.data; begin
 if coalesce(d->>'registration_mode','approval') not in ('approval','open','invite','invite_open','closed')
  or jsonb_typeof(coalesce(d->'public','{}'))<>'object' or jsonb_typeof(coalesce(d->'members','{}'))<>'object'
  or jsonb_typeof(coalesce(d->'methods','{}'))<>'object'
  or exists(select 1 from jsonb_each(coalesce(d->'methods','{}')) e where e.key not in ('username','email','google') or jsonb_typeof(e.value)<>'boolean')
 then raise exception 'invalid configuration'; end if; return new; end $$;
create trigger config_check before insert on config_versions for each row execute function check_config();
do $$ begin execute replace(pg_get_functiondef('publish_config(uuid,jsonb,int,text)'::regprocedure), '''open'',''invite'',', '''open'',''invite'',''invite_open'','); end $$;
create or replace function new_recovery_codes() returns setof text language plpgsql security definer set search_path=public as $$
declare code text; begin
 if me() is null or (exists(select 1 from memberships where profile_id=me() and role='founder') and coalesce(auth.jwt()->>'aal','')<>'aal2') then raise exception 'not allowed'; end if;
 delete from recovery_codes where profile_id=me();
 for i in 1..8 loop code:=replace(gen_random_uuid()::text,'-',''); insert into recovery_codes values(h(code),me()); return next code; end loop; end $$;
revoke execute on function founder_mfa(uuid),admit(uuid,uuid,text),join_community(uuid,text),create_invite(uuid,int,timestamptz,boolean),list_invites(uuid),revoke_invite(uuid,uuid),check_config() from public, anon, authenticated;
grant execute on function founder_mfa(uuid),join_community(uuid,text),create_invite(uuid,int,timestamptz,boolean),list_invites(uuid),revoke_invite(uuid,uuid) to authenticated;
insert into schema_migrations values(4);
commit;
