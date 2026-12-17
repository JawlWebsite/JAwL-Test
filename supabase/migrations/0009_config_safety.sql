begin;
-- Provider setup is an infrastructure prerequisite, separate from the
-- founder's switches. Readiness flags never contain credentials.
create table public.provider_readiness(
 community_id uuid primary key references public.communities,
 email boolean not null default false, google boolean not null default false
);
alter table public.provider_readiness enable row level security;
revoke all on public.provider_readiness from public,anon,authenticated,service_role;
grant select on public.provider_readiness to authenticated;
create policy founder_readiness on public.provider_readiness for select using(public.founder_mfa(community_id));

create function public.valid_settings(d jsonb) returns boolean
language plpgsql immutable set search_path=pg_catalog,public,pg_temp as $$
declare section text; item record; lang record;
begin
 if jsonb_typeof(d) is distinct from 'object' or length(d::text)>50000
    or d - array['name','methods','registration_mode','public','members'] <> '{}'
    or d::text ~* '(sb_secret_|-----BEGIN [A-Z ]*PRIVATE KEY|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.)'
    or (d?'name' and (jsonb_typeof(d->'name')<>'string' or length(btrim(d->>'name')) not between 1 and 80))
    or (d?'registration_mode' and (jsonb_typeof(d->'registration_mode')<>'string'
        or d->>'registration_mode' not in ('approval','open','closed','invite','invite_open')))
    or jsonb_typeof(coalesce(d->'methods','{}'))<>'object' then return false; end if;
 for item in select * from jsonb_each(d->'methods') loop
   if item.key not in ('username','email','google') or jsonb_typeof(item.value)<>'boolean' then return false; end if;
 end loop;
 foreach section in array array['public','members'] loop
  if jsonb_typeof(coalesce(d->section,'{}'))<>'object' then return false; end if;
  for item in select * from jsonb_each(d->section) loop
   if item.key='title' then
    if jsonb_typeof(item.value)<>'string' or length(item.value#>>'{}')>100 then return false; end if;
   elsif (section='public' and item.key in ('rules','privacy','intro','welcome','slogan','faq'))
      or (section='members' and item.key='announcement') then
    if jsonb_typeof(item.value)<>'object' or not (item.value ?& array['he','en'])
      or item.value-array['he','en']<>'{}' then return false; end if;
    for lang in select * from jsonb_each(item.value) loop
     if jsonb_typeof(lang.value)<>'string' or length(btrim(lang.value#>>'{}')) not between 1 and 4000 then return false; end if;
    end loop;
   else return false;
   end if;
  end loop;
 end loop;
 return true;
end $$;

create function public.check_settings(c uuid,d jsonb) returns void language plpgsql
set search_path=pg_catalog,public,pg_temp as $$
begin
 if not valid_settings(d) then raise exception 'invalid configuration'; end if;
 if (d#>>'{methods,email}'='true' and not exists(select 1 from provider_readiness where community_id=c and email))
 or (d#>>'{methods,google}'='true' and not exists(select 1 from provider_readiness where community_id=c and google))
 then raise exception 'provider not configured'; end if;
end $$;

create or replace function public.publish_config(c uuid,new_data jsonb,expected_version int,why text default null)
returns int language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare cur int; prior int;
begin
 perform need_founder(c);
 perform 1 from communities where id=c for update;
 select coalesce(max(version),0),max(version) filter(where state='published')
 into cur,prior from config_versions where community_id=c;
 if cur is distinct from expected_version then raise exception 'configuration changed, reload'; end if;
 perform check_settings(c,new_data);
 if why is not null and (length(why)>250 or why ~* '(sb_secret_|private key|eyJ[A-Za-z0-9_-]+\.)')
 then raise exception 'invalid reason'; end if;
 update config_versions set state='retired' where community_id=c and state='published';
 insert into config_versions(community_id,version,state,data,effective_at,created_by)
 values(c,cur+1,'published',new_data,now(),me());
 -- Audit references immutable snapshots. Never copy settings into the log.
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value,reason)
 values(c,me(),'publish_config',(cur+1)::text,jsonb_build_object('version',prior),
 jsonb_build_object('version',cur+1),coalesce(nullif(btrim(why),''),'Founder publication'));
 return cur+1;
end $$;

create or replace function public.read_config(c uuid) returns jsonb language sql stable
security definer set search_path=pg_catalog,public,pg_temp as $$
 select jsonb_build_object('version',version,
 'registration_mode',coalesce(data->>'registration_mode','approval'),
 'methods',jsonb_build_object('username',coalesce((data#>>'{methods,username}')::boolean,true),
 'email',coalesce(p.email and (data#>>'{methods,email}')::boolean,false),
 'google',coalesce(p.google and (data#>>'{methods,google}')::boolean,false)),
 'public',case when valid_settings(data) then coalesce(data->'public','{}') else '{}'::jsonb end,
 'members',case when is_active(c) and valid_settings(data) then data->'members' end)
 from config_versions v left join provider_readiness p using(community_id)
 where community_id=c and state='published'
$$;

-- Recheck readiness on profile creation even if the provider was disabled
-- after the user opened the form. Legacy memberships remain untouched.
create function public.guard_provider() returns trigger language plpgsql
set search_path=pg_catalog,public,pg_temp as $$
begin
 if new.application_method in ('email','google') and not exists(
   select 1 from provider_readiness where community_id=new.community_id
    and case new.application_method when 'email' then email else google end)
 then raise exception 'provider not configured'; end if;
 return new;
end $$;
create trigger provider_required before update of application_method on public.memberships
for each row execute function public.guard_provider();

revoke execute on function public.valid_settings(jsonb),public.check_settings(uuid,jsonb),
 public.guard_provider() from public,anon,authenticated,service_role;
-- Keep owner-only operations private even with platform default grants.
revoke execute on function public.bootstrap_founder(uuid,uuid),public.recover_founder(uuid,uuid,text),
 public.admit(uuid,uuid,text),public.orphan_auth_users() from public,anon,authenticated,service_role;
-- Only the database owner should be able to add objects on definer lookup paths.
revoke create on schema public from public,anon,authenticated;

insert into public.schema_migrations(version) values(9);
commit;
