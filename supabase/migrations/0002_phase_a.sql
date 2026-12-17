begin;
drop index one_founder;
create unique index one_founder_per_community on memberships(community_id) where role='founder';
create function guard_founder() returns trigger language plpgsql as $$ begin
 if old.role='founder' then raise exception 'founder membership is protected'; end if;
 if tg_op='DELETE' then return old; end if; return new; end $$;
create trigger founder_guard before update or delete on memberships for each row execute function guard_founder();
-- future roles (Master): data only, nothing reads permissions yet
create table community_roles(community_id uuid references communities, key text, permissions jsonb not null default '[]',
 criteria jsonb not null default '{}', active boolean not null default false, primary key(community_id,key));
alter table ledger alter column amount type numeric(38,6);
create table balances(community_id uuid, asset_id uuid, profile_id uuid references profiles, balance numeric(38,6) not null default 0 check(balance>=0),
 primary key(asset_id,profile_id), foreign key(asset_id,community_id) references assets(id,community_id));
create function guard_precision() returns trigger language plpgsql as $$ begin
 if new.precision<>old.precision and exists(select 1 from ledger where asset_id=old.id) then raise exception 'precision is fixed once used'; end if;
 return new; end $$;
create trigger asset_precision before update on assets for each row execute function guard_precision();
create function apply_ledger() returns trigger language plpgsql security definer set search_path=public as $$
declare a assets; p uuid; begin
 select * into strict a from assets where id=new.asset_id and community_id=new.community_id for share;
 if new.amount<>round(new.amount,a.precision) then raise exception 'too many decimals'; end if;
 if (new.type='reward' and (new.from_profile is not null or new.to_profile is null)) or
    (new.type='transfer' and (new.from_profile is null or new.to_profile is null or not a.transferable)) then raise exception 'invalid entry'; end if;
 foreach p in array array_remove(array[new.from_profile,new.to_profile],null) loop
  perform 1 from memberships where community_id=new.community_id and profile_id=p and status='active' for share;
  if not found then raise exception 'not an active member of this community'; end if;
  insert into balances values(new.community_id,new.asset_id,p,0) on conflict do nothing;
 end loop;
 perform 1 from balances where asset_id=new.asset_id and profile_id in (new.from_profile,new.to_profile) order by profile_id for update;
 if new.from_profile is not null then
  update balances set balance=balance-new.amount where asset_id=new.asset_id and profile_id=new.from_profile and balance>=new.amount;
  if not found then raise exception 'insufficient balance'; end if; end if;
 update balances set balance=balance+new.amount where asset_id=new.asset_id and profile_id=new.to_profile;
 return new; end $$;
create trigger ledger_apply after insert on ledger for each row execute function apply_ledger();

create function me() returns uuid language sql stable security definer set search_path=public as $$select id from profiles where auth_user_id=auth.uid()$$;
create function is_active(c uuid) returns boolean language sql stable security definer set search_path=public as
 $$select exists(select 1 from memberships where community_id=c and profile_id=me() and status='active')$$;
create function is_founder(c uuid) returns boolean language sql stable security definer set search_path=public as
 $$select exists(select 1 from memberships where community_id=c and profile_id=me() and status='active' and role='founder')$$;
create function need_founder(c uuid) returns void language plpgsql set search_path=public as $$ begin
 if not is_founder(c) or coalesce(auth.jwt()->>'aal','')<>'aal2' then raise exception 'founder with MFA required'; end if; end $$;

create function transfer(c uuid, a uuid, recipient uuid, amt numeric, request_id uuid) returns bigint language plpgsql security definer set search_path=public as $$
declare k text := 'transfer:'||me()||':'||request_id; r bigint; begin
 if not coalesce(is_active(c),false) then raise exception 'not allowed'; end if;
 insert into ledger(community_id,asset_id,type,from_profile,to_profile,amount,event_key,authorized_by)
 values(c,a,'transfer',me(),recipient,amt,k,me()) on conflict(event_key) do nothing returning id into r;
 if r is null then select id into strict r from ledger where event_key=k and community_id=c and asset_id=a and to_profile=recipient and amount=amt; end if;
 return r; end $$;

create function set_membership(c uuid, p uuid, s text, why text default null) returns void language plpgsql security definer set search_path=public as $$
declare was text; begin
 perform need_founder(c);
 select status into strict was from memberships where community_id=c and profile_id=p for update;
 update memberships set status=s where community_id=c and profile_id=p;
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value,reason) values(c,me(),'membership',p::text,to_jsonb(was),to_jsonb(s),why); end $$;

-- run once by the owner in the SQL editor; no client role may call it
create function bootstrap_founder(c uuid, auth_id uuid) returns void language plpgsql security definer set search_path=public as $$
declare p uuid; begin
 if exists(select 1 from memberships where community_id=c and role='founder') then raise exception 'founder already exists'; end if;
 select id into strict p from profiles where auth_user_id=auth_id;
 insert into memberships values(c,p,'active','founder') on conflict(community_id,profile_id) do update set status='active', role='founder';
 insert into audit_log(community_id,actor,operation,entity) values(c,p,'bootstrap_founder',p::text); end $$;

create function guard_config() returns trigger language plpgsql as $$ begin
 if tg_op='UPDATE' then
  if old.state='draft' then return new; end if;
  if old.state='published' and new.state='retired' and to_jsonb(new)-'state'=to_jsonb(old)-'state' then return new; end if;
 elsif old.state='draft' then return old; end if;
 raise exception 'published history is immutable'; end $$;
create trigger config_guard before update or delete on config_versions for each row execute function guard_config();

create function publish_config(c uuid, new_data jsonb, expected_version int, why text default null) returns int language plpgsql security definer set search_path=public as $$
declare v int; cur int; begin
 perform need_founder(c);
 perform 1 from communities where id=c for update;
 select coalesce(max(version),0) into cur from config_versions where community_id=c;
 if cur<>expected_version then raise exception 'configuration changed, reload'; end if;
 if jsonb_typeof(new_data) is distinct from 'object' or coalesce(new_data->>'registration_mode','approval') not in ('approval','closed') then raise exception 'invalid configuration'; end if;
 update config_versions set state='retired' where community_id=c and state='published';
 v:=cur+1;
 insert into config_versions(community_id,version,state,data,effective_at,created_by) values(c,v,'published',new_data,now(),me());
 insert into audit_log(community_id,actor,operation,entity,new_value,reason) values(c,me(),'publish_config',v::text,new_data,why);
 return v; end $$;
create function rollback_config(c uuid, to_version int, expected_version int) returns int language plpgsql security definer set search_path=public as $$
declare d jsonb; begin
 perform need_founder(c);
 select data into strict d from config_versions where community_id=c and version=to_version and state<>'draft';
 return publish_config(c,d,expected_version,'rollback to '||to_version); end $$;

create function register_profile(c uuid, auth_id uuid, uname text, dname text) returns void language plpgsql security definer set search_path=public as $$
declare p uuid; begin
 if exists(select 1 from config_versions where community_id=c and state='published' and data->>'registration_mode'='closed') then raise exception 'registration closed'; end if;
 insert into profiles(auth_user_id,username,display_name) values(auth_id,lower(uname),dname) returning id into p;
 insert into memberships(community_id,profile_id) values(c,p); end $$;

alter table community_roles enable row level security;
alter table balances enable row level security;
revoke all on all tables in schema public from anon, authenticated;
grant select on communities,branches,profiles,memberships,assets,config_versions,ledger,balances,audit_log,community_roles to authenticated;
create policy r on communities for select using(is_active(id));
create policy r on branches for select using(is_active(community_id));
create policy r on assets for select using(is_active(community_id));
create policy r on profiles for select using(id=me() or exists(select 1 from memberships m where m.profile_id=profiles.id and is_founder(m.community_id)));
create policy r on memberships for select using(profile_id=me() or is_founder(community_id));
create policy r on balances for select using((profile_id=me() and is_active(community_id)) or is_founder(community_id));
create policy r on ledger for select using((me() in (from_profile,to_profile) and is_active(community_id)) or is_founder(community_id));
create policy r on config_versions for select using(is_founder(community_id));
create policy r on audit_log for select using(is_founder(community_id));
create policy r on community_roles for select using(is_founder(community_id));
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function me(),is_active(uuid),is_founder(uuid),need_founder(uuid),transfer(uuid,uuid,uuid,numeric,uuid),set_membership(uuid,uuid,text,text),publish_config(uuid,jsonb,int,text),rollback_config(uuid,int,int) to authenticated;
grant execute on function register_profile(uuid,uuid,text,text) to service_role;
insert into communities(id,slug,name) values('00000000-0000-0000-0000-000000000001','jawl','JAwL');
insert into branches(id,community_id,key,type,status) values('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','energy','energy','active');
insert into assets(id,community_id,branch_id,symbol,transferable,governance_eligible) values('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','JAwL',true,true);
insert into community_roles(community_id,key) values('00000000-0000-0000-0000-000000000001','master');
insert into schema_migrations values(2);
commit;
