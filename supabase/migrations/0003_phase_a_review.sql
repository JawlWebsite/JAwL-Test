begin;
alter table ledger alter column amount type numeric; -- no typmod: excess decimals are rejected, not rounded
alter table balances alter column balance type numeric;
alter table assets add status text not null default 'active' check(status in ('active','disabled'));
create function guard_active() returns trigger language plpgsql security definer set search_path=public as $$ begin
 perform 1 from assets a join branches b on b.id=a.branch_id where a.id=new.asset_id and a.status='active' and b.status='active' for share;
 if not found then raise exception 'asset or branch disabled'; end if; return new; end $$;
create trigger ledger_active before insert on ledger for each row execute function guard_active();

create table invites(hash bytea primary key, community_id uuid not null references communities, expires_at timestamptz, uses_left int not null check(uses_left>=0));
create table recovery_codes(hash bytea primary key, profile_id uuid not null references profiles, used_at timestamptz);
create table rate_hits(key text, bucket bigint, n int not null, primary key(key,bucket));
create function h(t text) returns bytea language sql immutable as $$select sha256(convert_to(t,'UTF8'))$$;

create function create_invite(c uuid, n int default 1, expires timestamptz default null) returns text language plpgsql security definer set search_path=public as $$
declare code text := replace(gen_random_uuid()::text,'-',''); begin
 perform need_founder(c); insert into invites values(h(code),c,expires,n);
 insert into audit_log(community_id,actor,operation,entity) values(c,me(),'create_invite',n::text); return code; end $$;

drop function register_profile(uuid,uuid,text,text);
create function register_profile(c uuid, auth_id uuid, uname text, dname text, invite text default null, method text default 'username') returns text language plpgsql security definer set search_path=public as $$
declare d jsonb; mode text; p uuid; s text := 'pending'; begin
 select data into d from config_versions where community_id=c and state='published';
 mode := coalesce(d->>'registration_mode','approval');
 if mode='closed' then raise exception 'registration closed'; end if;
 if not coalesce((d->'methods'->>method)::boolean, method='username') then raise exception 'method disabled'; end if;
 if mode='invite' then
  update invites set uses_left=uses_left-1 where hash=h(invite) and community_id=c and uses_left>0 and (expires_at is null or expires_at>now());
  if not found then raise exception 'invalid invitation'; end if; end if;
 if mode='open' then s:='active'; end if;
 if uname !~ '^[A-Za-z0-9_]{3,30}$' then raise exception 'invalid username'; end if;
 insert into profiles(auth_user_id,username,display_name) values(auth_id,lower(uname),dname) returning id into p;
 insert into memberships(community_id,profile_id,status) values(c,p,s); return s; end $$;
-- email and Google users finish here, under the same policy
create function complete_registration(c uuid, uname text, dname text, invite text default null) returns text language plpgsql security definer set search_path=public as $$
declare u auth.users; prov text := auth.jwt()->'app_metadata'->>'provider'; begin
 select * into strict u from auth.users where id=auth.uid();
 if u.email_confirmed_at is null or u.email like '%@users.jawl.invalid' or prov not in ('email','google') or prov is null then raise exception 'not eligible'; end if;
 return register_profile(c,u.id,uname,dname,invite,prov); end $$;

create or replace function publish_config(c uuid, new_data jsonb, expected_version int, why text default null) returns int language plpgsql security definer set search_path=public as $$
declare v int; cur int; begin
 perform need_founder(c); perform 1 from communities where id=c for update;
 select coalesce(max(version),0) into cur from config_versions where community_id=c;
 if cur<>expected_version then raise exception 'configuration changed, reload'; end if;
 if jsonb_typeof(new_data) is distinct from 'object' or coalesce(new_data->>'registration_mode','approval') not in ('approval','open','invite','closed') then raise exception 'invalid configuration'; end if;
 update config_versions set state='retired' where community_id=c and state='published';
 v:=cur+1;
 insert into config_versions(community_id,version,state,data,effective_at,created_by) values(c,v,'published',new_data,now(),me());
 insert into audit_log(community_id,actor,operation,entity,new_value,reason) values(c,me(),'publish_config',v::text,new_data,why);
 return v; end $$;
-- only data.public (everyone) and data.members (active members) ever leave
create function read_config(c uuid) returns jsonb language sql stable security definer set search_path=public as $$
 select jsonb_build_object('version',version,'registration_mode',coalesce(data->>'registration_mode','approval'),
  'methods',coalesce(data->'methods','{"username":true}'),'public',coalesce(data->'public','{}'),
  'members',case when is_active(c) then data->'members' end)
 from config_versions where community_id=c and state='published'$$;

create function new_recovery_codes() returns setof text language plpgsql security definer set search_path=public as $$
declare code text; begin
 if me() is null then raise exception 'not allowed'; end if;
 delete from recovery_codes where profile_id=me();
 for i in 1..8 loop code:=replace(gen_random_uuid()::text,'-','');
  insert into recovery_codes values(h(code),me()); return next code; end loop; end $$;
create function use_recovery_code(uname text, code text) returns uuid language plpgsql security definer set search_path=public as $$
declare a uuid; begin
 update recovery_codes r set used_at=now() from profiles p where r.profile_id=p.id and p.username=lower(uname) and r.hash=h(code) and r.used_at is null returning p.auth_user_id into a;
 if a is not null then delete from auth.sessions where user_id=a; end if;
 return a; end $$;
create function rate_ok(k text, max int, secs int) returns boolean language sql security definer set search_path=public as $$
 insert into rate_hits values(k,floor(extract(epoch from now())/secs),1)
 on conflict(key,bucket) do update set n=rate_hits.n+1 returning n<=max$$;
create function orphan_auth_users() returns setof uuid language sql security definer set search_path=public as $$
 select id from auth.users u where email like '%@users.jawl.invalid' and created_at<now()-interval '1 hour' and not exists(select 1 from profiles where auth_user_id=u.id)$$;
-- owner only (SQL editor): move the founder identity, with its wallet and history, to a new login
create function recover_founder(c uuid, new_auth uuid, why text) returns void language plpgsql security definer set search_path=public as $$
declare p uuid; old uuid; begin
 select pr.id,pr.auth_user_id into strict p,old from memberships m join profiles pr on pr.id=m.profile_id where m.community_id=c and m.role='founder';
 update profiles set auth_user_id=new_auth where id=p;
 delete from auth.sessions where user_id=old; delete from recovery_codes where profile_id=p;
 insert into audit_log(community_id,actor,operation,entity,reason) values(c,p,'recover_founder',new_auth::text,why); end $$;

alter table invites enable row level security; alter table recovery_codes enable row level security; alter table rate_hits enable row level security;
revoke all on invites,recovery_codes,rate_hits from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function read_config(uuid) to anon, authenticated;
grant execute on function me(),is_active(uuid),is_founder(uuid),need_founder(uuid),transfer(uuid,uuid,uuid,numeric,uuid),set_membership(uuid,uuid,text,text),publish_config(uuid,jsonb,int,text),rollback_config(uuid,int,int),create_invite(uuid,int,timestamptz),complete_registration(uuid,text,text,text),new_recovery_codes() to authenticated;
grant execute on function register_profile(uuid,uuid,text,text,text,text),use_recovery_code(text,text),rate_ok(text,int,int),orphan_auth_users() to service_role;
insert into schema_migrations values(3);
commit;
