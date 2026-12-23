-- DRAFT v2, UNNUMBERED, NOT APPROVED. Not in supabase/migrations. Baseline 780c904 (migrations through 0050).
-- Replaces the rejected v1 design (Founder-visible token). Codex adds the exact predecessor guard and number after the Founder approves policy.
-- Model: the Founder only AUTHORIZES a request. Ownership is proven by the member signing a server challenge with a private key the
-- member alone holds (verified in the Edge function). Three separate steps: authorization -> proof consumption -> confirmed reset.
-- No member free text is stored (no note column): nothing sensitive is retained. The Founder's reason is the only text kept, in the audit trail.
-- Disabled by default. No credential is ever returned to, shown to, or chosen by the Founder. No deletion, merge or transfer.
begin;
create table public.recovery_settings(community_id uuid not null references public.communities, version int not null,
 enabled boolean not null, cooling_days int not null check(cooling_days between 1 and 30),
 authorization_hours int not null check(authorization_hours between 1 and 24), expiry_days int not null check(expiry_days between 3 and 60),
 set_by uuid references public.profiles, why text, created_at timestamptz not null default now(), primary key(community_id,version));
create trigger recovery_settings_fixed before update or delete or truncate on public.recovery_settings for each statement execute function public.forbid_change();
create table public.recovery_keys(profile_id uuid primary key references public.profiles, public_key text not null check(public_key ~ '^[A-Za-z0-9+/=]{80,200}$'),
 fingerprint text not null, version int not null default 1, created_at timestamptz not null default now());
create table public.recovery_requests(id uuid primary key default gen_random_uuid(), community_id uuid not null references public.communities,
 member uuid not null references public.profiles, auth_user_id uuid not null, key_version int not null, key_set_at timestamptz not null,
 state text not null default 'open' check(state in ('open','authorized','consumed','revocation_pending','completed','denied','expired','invalidated','failed','uncertain')),
 decided_by uuid references public.profiles, decided_at timestamptz, decision_note text,
 authorization_expires timestamptz, consumed_at timestamptz, attempts int not null default 0, completed_at timestamptz, created_at timestamptz not null default now());
create unique index one_active_recovery on public.recovery_requests(member) where state in ('open','authorized','consumed','revocation_pending');
create table public.recovery_challenges(id uuid primary key default gen_random_uuid(), request_id uuid not null references public.recovery_requests,
 nonce text not null, expires_at timestamptz not null, used_at timestamptz, created_at timestamptz not null default now());
create function public.recovery_guard() returns trigger language plpgsql set search_path=pg_catalog,public,pg_temp as $$ begin
 if tg_op in ('DELETE','TRUNCATE') then raise exception 'recovery history is append-only'; end if;
 if (new.member,new.community_id,new.auth_user_id,new.key_version,new.key_set_at,new.created_at) is distinct from
    (old.member,old.community_id,old.auth_user_id,old.key_version,old.key_set_at,old.created_at) then raise exception 'request facts are fixed'; end if;
 if new.state<>old.state and not (
  (old.state='open' and new.state in ('authorized','denied','expired','invalidated')) or
  (old.state='authorized' and new.state in ('consumed','expired','invalidated')) or
  (old.state='consumed' and new.state in ('authorized','failed','revocation_pending','completed','uncertain')) or
  (old.state='revocation_pending' and new.state in ('completed','uncertain'))) then raise exception 'invalid transition % to %',old.state,new.state; end if;
 if new.state=old.state and old.state in ('denied','expired','invalidated','failed','uncertain','completed') then raise exception 'closed request'; end if;
 return new; end $$;
create trigger recovery_row before update or delete on public.recovery_requests for each row execute function public.recovery_guard();
create trigger recovery_trunc before truncate on public.recovery_requests for each statement execute function public.recovery_guard();
alter table public.recovery_settings enable row level security; alter table public.recovery_keys enable row level security;
alter table public.recovery_requests enable row level security; alter table public.recovery_challenges enable row level security;
revoke all on public.recovery_settings,public.recovery_keys,public.recovery_requests,public.recovery_challenges from public,anon,authenticated,service_role;

create function public.recovery_setting(c uuid,k text) returns int language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select case k when 'cooling' then coalesce((select cooling_days from public.recovery_settings where community_id=c order by version desc limit 1),7)
  when 'hours' then coalesce((select authorization_hours from public.recovery_settings where community_id=c order by version desc limit 1),4)
  when 'enabled' then coalesce((select enabled::int from public.recovery_settings where community_id=c order by version desc limit 1),0)
  else coalesce((select expiry_days from public.recovery_settings where community_id=c order by version desc limit 1),14) end $$;
-- one place decides whether this identity may be recovered NOW (used at request, authorization, challenge and consumption)
create function public.recovery_eligible(c uuid,p uuid,a uuid,kv int) returns boolean language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select public.recovery_setting(c,'enabled')=1
  and exists(select 1 from public.profiles pr where pr.id=p and pr.auth_user_id=a)
  and exists(select 1 from public.memberships m where m.community_id=c and m.profile_id=p and m.status='active' and m.role<>'founder')
  and not exists(select 1 from public.memberships m where m.profile_id=p and m.role='founder')
  and exists(select 1 from public.recovery_keys k where k.profile_id=p and k.version=kv and k.created_at<now()-make_interval(days=>public.recovery_setting(c,'cooling'))) $$;
create function public.recovery_sweep() returns void language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$ begin
 update recovery_requests set state='expired' where (state='open' and created_at<now()-make_interval(days=>recovery_setting(community_id,'expiry'))) or (state='authorized' and authorization_expires<now());
 update recovery_requests set state='uncertain' where state='consumed' and consumed_at<now()-interval '10 minutes'; end $$;
create function public.recovery_invalidate(p uuid) returns void language sql security definer set search_path=pg_catalog,public,pg_temp as $$
 update public.recovery_requests set state='invalidated' where member=p and state in ('open','authorized') $$;
create function public.recovery_watch_membership() returns trigger language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$ begin
 if tg_op='DELETE' then perform recovery_invalidate(old.profile_id); return old; end if;
 if new.status is distinct from old.status or new.role is distinct from old.role then perform recovery_invalidate(new.profile_id); end if; return new; end $$;
create trigger recovery_membership_watch after update or delete on public.memberships for each row execute function public.recovery_watch_membership();
create function public.recovery_watch_profile() returns trigger language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$ begin
 if new.auth_user_id is distinct from old.auth_user_id then perform recovery_invalidate(new.id); end if; return new; end $$;
create trigger recovery_profile_watch after update on public.profiles for each row execute function public.recovery_watch_profile();

create function public.get_recovery_settings(c uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$ begin perform need_founder(c);
 return jsonb_build_object('version',coalesce((select max(version) from recovery_settings where community_id=c),0),'enabled',recovery_setting(c,'enabled')=1,
  'cooling_days',recovery_setting(c,'cooling'),'authorization_hours',recovery_setting(c,'hours'),'expiry_days',recovery_setting(c,'expiry')); end $$;
create function public.set_recovery_settings(c uuid,expected int,on_ boolean,cooling int,hours int,expiry int,why text) returns int language plpgsql
security definer set search_path=pg_catalog,public,pg_temp as $$ declare v int; begin perform need_founder(c); perform 1 from communities where id=c for update;
 if on_ is null or why is null or length(btrim(why)) not between 3 and 300 then raise exception 'invalid input'; end if;
 select coalesce(max(version),0) into v from recovery_settings where community_id=c; if v<>expected then raise exception 'settings changed, reload'; end if;
 insert into recovery_settings(community_id,version,enabled,cooling_days,authorization_hours,expiry_days,set_by,why) values(c,v+1,on_,cooling,hours,expiry,me(),btrim(why));
 if not on_ then update recovery_requests set state='invalidated' where community_id=c and state in ('open','authorized'); end if;
 insert into audit_log(community_id,actor,operation,entity,reason) values(c,me(),'recovery_settings',(v+1)::text,btrim(why)); return v+1; end $$;

create function public.set_recovery_key(pub text) returns text language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare p uuid:=me(); fp text; begin
 if p is null or exists(select 1 from memberships where profile_id=p and role='founder') then raise exception 'not allowed'; end if;
 if pub is null or pub !~ '^[A-Za-z0-9+/=]{80,200}$' then raise exception 'invalid input'; end if;
 if exists(select 1 from recovery_keys where profile_id=p and created_at>now()-interval '1 minute') then raise exception 'try later'; end if;
 fp:=left(encode(sha256(convert_to(pub,'UTF8')),'hex'),16);
 insert into recovery_keys(profile_id,public_key,fingerprint) values(p,pub,fp) on conflict(profile_id) do update set public_key=excluded.public_key,fingerprint=excluded.fingerprint,version=recovery_keys.version+1,created_at=now();
 perform recovery_invalidate(p);
 insert into notifications(community_id,recipient,kind) select community_id,p,'recoveryKeySet' from memberships where profile_id=p;
 insert into audit_log(community_id,actor,operation,entity,reason) select community_id,p,'recovery_key_set',p::text,'fingerprint '||fp from memberships where profile_id=p; return fp; end $$;

-- service role (Edge: CAPTCHA, quotas). Identical answer whatever the input; no row unless eligible.
create function public.request_recovery(c uuid,uname text) returns text language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare p uuid; a uuid; kv int; ks timestamptz; begin perform recovery_sweep();
 select pr.id,pr.auth_user_id,k.version,k.created_at into p,a,kv,ks from profiles pr join memberships m on m.profile_id=pr.id and m.community_id=c and m.status='active' and m.role<>'founder'
  join recovery_keys k on k.profile_id=pr.id where pr.username=lower(coalesce(uname,'')) and pr.auth_user_id is not null and recovery_setting(c,'enabled')=1
  and not exists(select 1 from memberships f where f.profile_id=pr.id and f.role='founder');
 if p is not null then insert into recovery_requests(community_id,member,auth_user_id,key_version,key_set_at) values(c,p,a,kv,ks) on conflict(member) where state in ('open','authorized','consumed','revocation_pending') do nothing; end if;
 return 'received'; end $$;

create function public.list_recovery_requests(c uuid) returns table(id uuid,username text,display_name text,state text,created_at timestamptz,key_current boolean,key_age_days int,cooled boolean,membership text,authorization_expires timestamptz,decision_note text,attempts int)
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$ begin perform need_founder(c); perform recovery_sweep();
 return query select r.id,p.username,p.display_name,r.state,r.created_at,(k.version=r.key_version),floor(extract(epoch from now()-k.created_at)/86400)::int,
  (k.version=r.key_version and k.created_at<now()-make_interval(days=>recovery_setting(c,'cooling'))),m.status,r.authorization_expires,r.decision_note,r.attempts
  from recovery_requests r join profiles p on p.id=r.member left join recovery_keys k on k.profile_id=r.member left join memberships m on m.profile_id=r.member and m.community_id=r.community_id
  where r.community_id=c order by r.created_at desc limit 200; end $$;

create function public.authorize_recovery(c uuid,req uuid,approve boolean,why text) returns text language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r recovery_requests; begin perform need_founder(c);
 if approve is null or why is null or length(btrim(why)) not between 3 and 300 then raise exception 'invalid input'; end if;
 perform recovery_sweep(); select * into r from recovery_requests where id=req and community_id=c for update;
 if not found or r.state<>'open' or r.member=me() then raise exception 'unavailable'; end if;
 if not approve then update recovery_requests set state='denied',decided_by=me(),decided_at=now(),decision_note=btrim(why) where id=req;
  insert into audit_log(community_id,actor,operation,entity,reason) values(c,me(),'recovery_denied',req::text,btrim(why)); return 'denied'; end if;
 if not recovery_eligible(c,r.member,r.auth_user_id,r.key_version) then raise exception 'not eligible'; end if;
 update recovery_requests set state='authorized',decided_by=me(),decided_at=now(),decision_note=btrim(why),authorization_expires=now()+make_interval(hours=>recovery_setting(c,'hours')) where id=req;
 insert into audit_log(community_id,actor,operation,entity,reason) values(c,me(),'recovery_authorized',req::text,btrim(why)); return 'authorized'; end $$;

create function public.issue_recovery_challenge(c uuid,uname text) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r recovery_requests; k recovery_keys; ch uuid; n text; begin perform recovery_sweep();
 select q.* into r from recovery_requests q join profiles p on p.id=q.member where q.community_id=c and p.username=lower(coalesce(uname,'')) and q.state='authorized' for update of q;
 if not found or not recovery_eligible(c,r.member,r.auth_user_id,r.key_version) or (select count(*) from recovery_challenges where request_id=r.id)>=5 then return null; end if;
 select * into k from recovery_keys where profile_id=r.member;
 n:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 insert into recovery_challenges(request_id,nonce,expires_at) values(r.id,n,now()+interval '5 minutes') returning id into ch;
 return jsonb_build_object('challenge_id',ch,'request_id',r.id,'nonce',n,'public_key',k.public_key); end $$;
create function public.get_recovery_challenge(ch uuid) returns jsonb language sql security definer set search_path=pg_catalog,public,pg_temp as $$
 select jsonb_build_object('challenge_id',h.id,'request_id',h.request_id,'nonce',h.nonce,'public_key',k.public_key)
 from recovery_challenges h join recovery_requests r on r.id=h.request_id join recovery_keys k on k.profile_id=r.member
 where h.id=ch and h.used_at is null and h.expires_at>now() and r.state='authorized' $$;

-- step 2: the signature was verified by the Edge function. This consumes the proof once and re-checks everything under lock.
create function public.consume_recovery(c uuid,ch uuid) returns uuid language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare h recovery_challenges; r recovery_requests; begin perform recovery_sweep();
 select * into h from recovery_challenges where id=ch for update; if not found or h.used_at is not null or h.expires_at<=now() then return null; end if;
 select * into r from recovery_requests where id=h.request_id and community_id=c for update; if not found or r.state<>'authorized' or r.authorization_expires<=now() then return null; end if;
 update recovery_challenges set used_at=now() where id=ch;
 if not recovery_eligible(c,r.member,r.auth_user_id,r.key_version) then return null; end if;
 update recovery_requests set state='consumed',consumed_at=now(),attempts=attempts+1 where id=r.id;
 insert into audit_log(community_id,actor,operation,entity,reason) values(c,r.member,'recovery_proof_consumed',r.id::text,'proof accepted, password not yet confirmed'); return r.auth_user_id; end $$;

-- step 3: only the confirmed outcome completes. Edge reports what actually happened.
create function public.finish_recovery(req uuid,password_ok boolean,sessions_ok boolean) returns text language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r recovery_requests; begin
 if password_ok is null or sessions_ok is null then raise exception 'invalid input'; end if;
 select * into r from recovery_requests where id=req for update; if not found or r.state not in ('consumed','revocation_pending') then raise exception 'unavailable'; end if;
 if r.state='consumed' and not password_ok then
  if r.attempts<3 and r.authorization_expires>now() then update recovery_requests set state='authorized' where id=req; return 'authorized';
  else update recovery_requests set state='failed' where id=req; return 'failed'; end if; end if;
 if r.state='revocation_pending' and not password_ok then raise exception 'unavailable'; end if;
 if not sessions_ok then update recovery_requests set state='revocation_pending' where id=req; return 'revocation_pending'; end if;
 update recovery_codes set used_at=now() where profile_id=r.member and used_at is null;
 update recovery_requests set state='completed',completed_at=now() where id=req;
 insert into notifications(community_id,recipient,kind) select community_id,r.member,'recoveryCompleted' from memberships where profile_id=r.member;
 insert into audit_log(community_id,actor,operation,entity,reason) values(r.community_id,r.member,'recovery_completed',req::text,'password change and session revocation confirmed'); return 'completed'; end $$;

create function public.recovery_pending_revocations() returns table(request_id uuid,auth_user_id uuid) language sql security definer set search_path=pg_catalog,public,pg_temp as $$
 select r.id,r.auth_user_id from public.recovery_requests r where r.state='revocation_pending' $$;
create function public.orphan_report(c uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$ declare j jsonb; begin perform need_founder(c);
 select jsonb_build_object('unfinished_logins',count(*),'older_than_1_day',count(*) filter(where u.created_at<now()-interval '1 day'),'older_than_7_days',count(*) filter(where u.created_at<now()-interval '7 days'),
  'older_than_30_days',count(*) filter(where u.created_at<now()-interval '30 days'),'oldest_days',coalesce(floor(extract(epoch from now()-min(u.created_at))/86400),0))
 into j from auth.users u where u.raw_app_meta_data->>'jawl_community'=c::text and u.created_at<now()-interval '1 hour' and not exists(select 1 from profiles where auth_user_id=u.id);
 return j||jsonb_build_object('profiles_without_membership',(select count(*) from profiles p where p.auth_user_id is not null and not exists(select 1 from memberships m where m.profile_id=p.id and m.community_id=c))); end $$;

revoke execute on function public.recovery_guard(),public.recovery_setting(uuid,text),public.recovery_eligible(uuid,uuid,uuid,int),public.recovery_sweep(),public.recovery_invalidate(uuid),public.recovery_watch_membership(),public.recovery_watch_profile(),
 public.get_recovery_settings(uuid),public.set_recovery_settings(uuid,int,boolean,int,int,int,text),public.set_recovery_key(text),public.request_recovery(uuid,text),public.list_recovery_requests(uuid),public.authorize_recovery(uuid,uuid,boolean,text),
 public.issue_recovery_challenge(uuid,text),public.get_recovery_challenge(uuid),public.consume_recovery(uuid,uuid),public.finish_recovery(uuid,boolean,boolean),public.recovery_pending_revocations(),public.orphan_report(uuid) from public,anon,authenticated,service_role;
grant execute on function public.get_recovery_settings(uuid),public.set_recovery_settings(uuid,int,boolean,int,int,int,text),public.set_recovery_key(text),public.list_recovery_requests(uuid),public.authorize_recovery(uuid,uuid,boolean,text),public.orphan_report(uuid) to authenticated;
grant execute on function public.request_recovery(uuid,text),public.issue_recovery_challenge(uuid,text),public.get_recovery_challenge(uuid),public.consume_recovery(uuid,uuid),public.finish_recovery(uuid,boolean,boolean),public.recovery_pending_revocations() to service_role;
commit;
