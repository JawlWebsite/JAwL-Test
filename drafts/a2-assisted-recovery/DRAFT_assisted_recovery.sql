-- DRAFT, UNNUMBERED. Not in supabase/migrations. Codex assigns the number when integrating.
-- Needs pgcrypto (hosted Supabase: schema "extensions"). Baseline c5b2e00 (migrations 0001-0042).
-- Never deletes or merges accounts. Changes no balance, membership, photo or vote.
begin;
do $$ begin
 if coalesce((select max(version) from public.schema_migrations),0)<42 then raise exception 'Expected migrations through 0042'; end if;
end $$;

create table public.recovery_verifiers(profile_id uuid primary key references public.profiles,
 phrase_hash text not null, channel_note text check(length(channel_note)<=200), updated_at timestamptz not null default now());
create table public.recovery_requests(
 id uuid primary key default gen_random_uuid(), community_id uuid not null references public.communities,
 member uuid not null references public.profiles,
 state text not null default 'open' check(state in ('open','approved','denied','redeemed','expired')),
 note text not null default '' check(length(note)<=500), phrase_match boolean,
 method text check(method in ('prior_phrase','trusted_channel','personal_recognition')),
 decided_by uuid references public.profiles, decided_at timestamptz, decision_note text,
 token_hash bytea, token_expires timestamptz, redeemed_at timestamptz, created_at timestamptz not null default now());
create unique index one_active_recovery on public.recovery_requests(member) where state in ('open','approved');
create index recovery_queue on public.recovery_requests(community_id,state,created_at);

create function public.recovery_guard() returns trigger language plpgsql set search_path=pg_catalog,public,pg_temp as $$ begin
 if tg_op in ('DELETE','TRUNCATE') then raise exception 'recovery history is append-only'; end if;
 if old.state in ('denied','redeemed','expired') then raise exception 'closed request'; end if;
 if (new.member,new.community_id,new.note,new.created_at,new.phrase_match) is distinct from (old.member,old.community_id,old.note,old.created_at,old.phrase_match)
  then raise exception 'request facts are fixed'; end if;
 if new.state<>old.state and not ((old.state='open' and new.state in ('approved','denied','expired')) or (old.state='approved' and new.state in ('redeemed','expired')))
  then raise exception 'invalid transition'; end if;
 return new; end $$;
create trigger recovery_row before update or delete on public.recovery_requests for each row execute function public.recovery_guard();
create trigger recovery_trunc before truncate on public.recovery_requests for each statement execute function public.recovery_guard();
alter table public.recovery_verifiers enable row level security;
alter table public.recovery_requests enable row level security;
revoke all on public.recovery_verifiers, public.recovery_requests from public, anon, authenticated, service_role;

create function public.recovery_expire() returns void language sql security definer set search_path=pg_catalog,public,pg_temp as $$
 update public.recovery_requests set state='expired'
 where (state='open' and created_at<now()-interval '14 days') or (state='approved' and token_expires<now()) $$;

create function public.set_recovery_verifier(phrase text, channel text default null) returns void language plpgsql
security definer set search_path=pg_catalog,public,extensions,pg_temp as $$
declare p uuid:=me(); begin
 if p is null or exists(select 1 from memberships where profile_id=p and role='founder') then raise exception 'not allowed'; end if;
 if length(coalesce(phrase,'')) not between 12 and 128 or length(coalesce(channel,''))>200 then raise exception 'invalid input'; end if;
 if exists(select 1 from recovery_verifiers where profile_id=p and updated_at>now()-interval '1 minute') then raise exception 'try later'; end if;
 insert into recovery_verifiers(profile_id,phrase_hash,channel_note) values(p,crypt(phrase,gen_salt('bf',10)),nullif(btrim(channel),''))
 on conflict(profile_id) do update set phrase_hash=excluded.phrase_hash,channel_note=excluded.channel_note,updated_at=now();
 insert into notifications(community_id,recipient,kind) select community_id,p,'verifierSet' from memberships where profile_id=p;
end $$;

-- service role only (Edge function with CAPTCHA and rate limits). Same answer for every input.
create function public.request_recovery(c uuid, uname text, note text, phrase text default null) returns text language plpgsql
security definer set search_path=pg_catalog,public,extensions,pg_temp as $$
declare p uuid; v text; vat timestamptz; m boolean; begin
 perform recovery_expire();
 select pr.id,rv.phrase_hash,rv.updated_at into p,v,vat from profiles pr join memberships ms on ms.profile_id=pr.id and ms.community_id=c
  left join recovery_verifiers rv on rv.profile_id=pr.id
  where pr.username=lower(coalesce(uname,'')) and ms.status='active' and ms.role<>'founder' and pr.auth_user_id is not null;
 if coalesce(phrase,'')<>'' then
  -- same work whether or not a verifier exists; a phrase set in the last 7 days never counts (stolen-session defence)
  m:=crypt(phrase,coalesce(v,'$2a$10$0123456789abcdefghijkl'))=coalesce(v,'x') and v is not null and vat<now()-interval '7 days';
 end if;
 if p is not null then
  insert into recovery_requests(community_id,member,note,phrase_match) values(c,p,left(coalesce(note,''),500),case when coalesce(phrase,'')='' then null else m end)
  on conflict(member) where state in ('open','approved') do nothing;
 end if;
 return 'received'; end $$;

create function public.list_recovery_requests(c uuid) returns table(id uuid, username text, display_name text, state text, created_at timestamptz,
 note text, has_verifier boolean, phrase_match boolean, verifier_set_at timestamptz, channel_note text, method text, decision_note text, decided_at timestamptz, token_expires timestamptz)
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$ begin
 perform need_founder(c); perform recovery_expire();
 return query select r.id,p.username,p.display_name,r.state,r.created_at,r.note,(rv.profile_id is not null),r.phrase_match,rv.updated_at,rv.channel_note,r.method,r.decision_note,r.decided_at,r.token_expires
  from recovery_requests r join profiles p on p.id=r.member left join recovery_verifiers rv on rv.profile_id=r.member
  where r.community_id=c order by r.created_at desc limit 200; end $$;

create function public.decide_recovery(c uuid, req uuid, approve boolean, how text, why text) returns text language plpgsql
security definer set search_path=pg_catalog,public,pg_temp as $$
declare r recovery_requests; tok text; begin
 perform need_founder(c);
 if why is null or length(btrim(why)) not between 3 and 500 then raise exception 'reason required'; end if;
 perform recovery_expire();
 select * into r from recovery_requests where id=req and community_id=c for update;
 if not found or r.state<>'open' or r.member=me() then raise exception 'unavailable'; end if;
 if not approve then
  update recovery_requests set state='denied',decided_by=me(),decided_at=now(),decision_note=btrim(why) where id=req;
  insert into audit_log(community_id,actor,operation,entity,reason) values(c,me(),'recovery_denied',req::text,btrim(why)); return null; end if;
 if how is null or how not in ('prior_phrase','trusted_channel','personal_recognition') or (how='prior_phrase' and r.phrase_match is not true)
  then raise exception 'method not established'; end if;
 if not exists(select 1 from memberships where community_id=c and profile_id=r.member and status='active' and role<>'founder') then raise exception 'unavailable'; end if;
 tok:=replace(gen_random_uuid()::text,'-','');
 update recovery_requests set state='approved',method=how,decided_by=me(),decided_at=now(),decision_note=btrim(why),token_hash=h(tok),token_expires=now()+interval '4 hours' where id=req;
 insert into audit_log(community_id,actor,operation,entity,reason) values(c,me(),'recovery_approved',req::text,how||': '||btrim(why));
 return tok; end $$;

-- service role only. Marks the request redeemed, ends every session, retires recovery codes. The Edge function then sets the password.
create function public.redeem_recovery(c uuid, uname text, token text) returns uuid language plpgsql
security definer set search_path=pg_catalog,public,pg_temp as $$
declare r recovery_requests; a uuid; p uuid; begin
 perform recovery_expire();
 select pr.id,pr.auth_user_id into p,a from profiles pr where pr.username=lower(coalesce(uname,'')) for update;
 if p is null or a is null then return null; end if;
 select * into r from recovery_requests where community_id=c and member=p and state='approved' and token_expires>now() and token_hash=h(coalesce(token,'')) for update;
 if not found then return null; end if;
 update recovery_requests set state='redeemed',redeemed_at=now() where id=r.id;
 update recovery_codes set used_at=now() where profile_id=p and used_at is null;
 perform revoke_sessions(a);
 insert into notifications(community_id,recipient,kind) select community_id,p,'recoveryRedeemed' from memberships where profile_id=p;
 insert into audit_log(community_id,actor,operation,entity,reason) values(c,p,'recovery_redeemed',r.id::text,'password reset by approved request');
 return a; end $$;

-- counts only: no ids, no addresses. Nothing is deleted.
create function public.orphan_report(c uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare j jsonb; begin
 perform need_founder(c);
 select jsonb_build_object('unfinished_logins',count(*),'older_than_1_day',count(*) filter(where u.created_at<now()-interval '1 day'),
  'older_than_7_days',count(*) filter(where u.created_at<now()-interval '7 days'),'older_than_30_days',count(*) filter(where u.created_at<now()-interval '30 days'),
  'oldest_days',coalesce(floor(extract(epoch from now()-min(u.created_at))/86400),0))
 into j from auth.users u where u.raw_app_meta_data->>'jawl_community'=c::text and u.created_at<now()-interval '1 hour'
  and not exists(select 1 from profiles where auth_user_id=u.id);
 return j||jsonb_build_object('profiles_without_membership',(select count(*) from profiles p where p.auth_user_id is not null and not exists(select 1 from memberships m where m.profile_id=p.id and m.community_id=c))); end $$;

revoke execute on function public.recovery_guard(),public.recovery_expire(),public.set_recovery_verifier(text,text),public.request_recovery(uuid,text,text,text),
 public.list_recovery_requests(uuid),public.decide_recovery(uuid,uuid,boolean,text,text),public.redeem_recovery(uuid,text,text),public.orphan_report(uuid) from public,anon,authenticated,service_role;
grant execute on function public.set_recovery_verifier(text,text),public.list_recovery_requests(uuid),public.decide_recovery(uuid,uuid,boolean,text,text),public.orphan_report(uuid) to authenticated;
grant execute on function public.request_recovery(uuid,text,text,text),public.redeem_recovery(uuid,text,text) to service_role;
commit;
