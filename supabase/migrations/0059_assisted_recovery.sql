begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,58))
 then raise exception 'Migration order error before 0059'; end if;
end $$;

-- Password recovery for a member without codes. The member's browser makes a secret and
-- keeps it. The Founder receives only the request code, from the member, and it opens nothing.
create table public.recovery_requests(
 id uuid primary key default gen_random_uuid(),
 profile_id uuid not null references public.profiles,
 login uuid not null,
 code text not null unique,
 secret bytea not null unique,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '24 hours',
 approved_at timestamptz,
 approved_in uuid references public.communities,
 used_at timestamptz
);
create index recovery_request_profile on public.recovery_requests(profile_id);
alter table public.recovery_requests enable row level security;
revoke all on public.recovery_requests from public,anon,authenticated,service_role;

-- An active member of one community who is not its Founder. A login shared with another
-- community, or a Founder's login, is never opened by one community's Founder.
create function public.assistable(p uuid) returns uuid
language sql stable set search_path=pg_catalog,public,pg_temp as $$
 select min(community_id::text)::uuid from memberships where profile_id=p
 having count(*)=1 and bool_and(status='active' and role<>'founder')
$$;

-- An unknown or ineligible username receives a code too, so the answer reveals nothing.
create function public.start_recovery(uname text,key text) returns text language plpgsql
security definer set search_path=pg_catalog,public,pg_temp as $$
declare p uuid; a uuid; made text:=''; b bytea:=decode(replace(gen_random_uuid()::text,'-',''),'hex');
begin
 if key is null or key!~'^[a-f0-9]{64}$' then raise exception 'invalid key'; end if;
 for i in 0..7 loop
  -- Bytes 6 and 8 of a random UUID carry fixed bits.
  made:=made||substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789',get_byte(b,(array[0,1,2,3,4,5,10,11])[i+1])%32+1,1);
 end loop;
 select id,auth_user_id into p,a from profiles where username=lower(uname) for update;
 if a is null or assistable(p) is null then return made; end if;
 delete from recovery_requests where profile_id=p and approved_at is null and expires_at<now();
 insert into recovery_requests(profile_id,login,code,secret) values(p,a,made,h(key));
 return made;
end $$;

create function public.read_recovery(c uuid,request_code text) returns jsonb
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select jsonb_build_object('username',p.username,'display_name',p.display_name,
  'created_at',r.created_at,'expires_at',r.expires_at,'approved',r.approved_at is not null)
 from recovery_requests r join profiles p on p.id=r.profile_id
 where founder_mfa(c) and r.code=upper(regexp_replace(request_code,'[^[:alnum:]]','','g'))
  and r.used_at is null and r.expires_at>now() and r.login=p.auth_user_id and assistable(p.id)=c
$$;

create function public.approve_recovery(c uuid,request_code text,why text) returns void language plpgsql
security definer set search_path=pg_catalog,public,pg_temp as $$
declare q recovery_requests; p uuid;
begin
 perform need_founder(c);
 if why is null or why!~'[^[:space:]]' or length(why)>500 then raise exception 'reason required'; end if;
 select profile_id into p from recovery_requests where code=upper(regexp_replace(request_code,'[^[:alnum:]]','','g'));
 perform 1 from profiles where id=p for update;
 select r.* into q from recovery_requests r join profiles o on o.id=r.profile_id
 where r.profile_id=p and r.code=upper(regexp_replace(request_code,'[^[:alnum:]]','','g'))
  and r.used_at is null and r.approved_at is null and r.expires_at>now() and r.login=o.auth_user_id;
 if q.id is null or assistable(p) is distinct from c then raise exception 'unavailable'; end if;
 update recovery_requests set approved_at=now(),approved_in=c,expires_at=now()+interval '2 hours' where id=q.id;
 insert into notifications(community_id,recipient,kind) values(c,p,'recoveryApproved');
 insert into audit_log(community_id,actor,operation,entity,reason) values(c,me(),'recovery_approved',p::text,why);
end $$;

-- Spends an approved request. Null covers every other case, waiting included.
create function public.finish_recovery(key text) returns uuid language plpgsql
security definer set search_path=pg_catalog,public,pg_temp as $$
declare q recovery_requests; p uuid; a uuid;
begin
 select profile_id into p from recovery_requests where secret=h(key);
 select auth_user_id into a from profiles where id=p for update;
 select * into q from recovery_requests where secret=h(key) and used_at is null
  and approved_at is not null and expires_at>now();
 if q.id is null or a is distinct from q.login or assistable(p) is distinct from q.approved_in then return null; end if;
 update recovery_requests set used_at=now() where id=q.id;
 -- Every other open request and code belonged to the lost login.
 update recovery_requests set expires_at=now() where profile_id=p and used_at is null and expires_at>now();
 update recovery_codes set used_at=now() where profile_id=p and used_at is null;
 perform revoke_sessions(a);
 insert into notifications(community_id,recipient,kind) values(q.approved_in,p,'recoveryUsed');
 insert into audit_log(community_id,actor,operation,entity) values(q.approved_in,p,'recovery_used',p::text);
 return a;
end $$;

-- For the reminder. Null without a profile.
create function public.has_recovery_codes() returns boolean
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select exists(select 1 from recovery_codes where profile_id=me() and used_at is null) where me() is not null
$$;

revoke execute on function public.assistable(uuid),public.start_recovery(text,text),public.read_recovery(uuid,text),
 public.approve_recovery(uuid,text,text),public.finish_recovery(text),public.has_recovery_codes()
 from public,anon,authenticated,service_role;
grant execute on function public.read_recovery(uuid,text),public.approve_recovery(uuid,text,text),
 public.has_recovery_codes() to authenticated;
grant execute on function public.start_recovery(text,text),public.finish_recovery(text) to service_role;
insert into public.schema_migrations(version) values(59);
commit;
