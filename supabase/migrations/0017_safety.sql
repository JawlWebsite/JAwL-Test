begin;
create table public.notifications(
 id uuid primary key default gen_random_uuid(),community_id uuid not null,recipient uuid not null,
 kind text not null,created_at timestamptz not null default now(),read_at timestamptz,
 foreign key(community_id,recipient) references public.memberships);
create index notifications_owner on public.notifications(community_id,recipient,created_at);
create table public.safety_requests(
 id uuid primary key default gen_random_uuid(),community_id uuid not null,requester uuid not null,
 kind text not null check(kind in ('photo','deletion','concern')),target uuid references public.reports(photo_key),
 details text not null check(length(btrim(details)) between 1 and 1000),
 created_at timestamptz not null default now(),decision text,reason text,decided_at timestamptz,
 foreign key(community_id,requester) references public.memberships);
create unique index pending_requests on public.safety_requests(community_id,requester,kind,coalesce(target,requester)) where decision is null;
alter table public.notifications enable row level security;
alter table public.safety_requests enable row level security;
revoke all on public.notifications,public.safety_requests from public,anon,authenticated,service_role;
grant select on public.notifications,public.safety_requests to authenticated;
create policy own_notifications on public.notifications for select using(recipient=public.me());
create policy own_requests on public.safety_requests for select using(requester=public.me() or public.founder_mfa(community_id));

create function public.notify_activity() returns trigger language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
begin
 if tg_table_name='ledger' then
   if new.to_profile is not null and new.type in ('transfer','reward') then
    insert into notifications(community_id,recipient,kind) values(new.community_id,new.to_profile,new.type);
   end if;
 elsif tg_table_name='memberships' then
   if old.status<>new.status then
    insert into notifications(community_id,recipient,kind) values(new.community_id,new.profile_id,new.status);
   end if;
 elsif tg_table_name='reports' then
   if old.status<>new.status and new.status<>'pending' then
    insert into notifications(community_id,recipient,kind) values(new.community_id,new.contributor,new.status);
   end if;
 end if;
 return new;
end $$;
create trigger notice_ledger after insert on public.ledger for each row execute function public.notify_activity();
create trigger notice_membership after update of status on public.memberships for each row execute function public.notify_activity();
create trigger notice_review after update of status on public.reports for each row execute function public.notify_activity();

create function public.read_notice(n uuid) returns void language sql security definer
set search_path=pg_catalog,public,pg_temp as $$
 update notifications set read_at=now() where id=n and recipient=me() and read_at is null
$$;
create function public.ask_review(c uuid,category text,photo uuid,explanation text)
returns void language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 if not exists(select 1 from memberships where community_id=c and profile_id=me())
 or (category<>'deletion' and not is_active(c))
 or (category='photo')<>(photo is not null)
 or (photo is not null and (not visible_photo(photo) or not exists(
     select 1 from reports where photo_key=photo and community_id=c)))
 then raise exception 'invalid request'; end if;
 if (select count(*) from safety_requests where requester=me() and created_at>now()-interval '1 hour')>=10
 then raise exception 'too many requests'; end if;
 insert into safety_requests(community_id,requester,kind,target,details) values(c,me(),category,photo,explanation);
 insert into notifications(community_id,recipient,kind)
 select c,profile_id,'newConcern' from memberships where community_id=c and role='founder';
end $$;
create function public.resolve_request(request_id uuid,hide boolean,why text)
returns void language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r safety_requests;
begin
 select * into strict r from safety_requests where id=request_id for update;
 perform need_founder(r.community_id);
 if r.decision is not null or coalesce(length(btrim(why)),0) not between 1 and 1000 or hide is null
 then raise exception 'decision and reason required'; end if;
 if hide then
   if r.kind<>'photo' then raise exception 'photo required'; end if;
   update reports set photo_approved=false where community_id=r.community_id and photo_key=r.target;
 end if;
 update safety_requests set decision=case when hide then 'hidden' else 'reviewed' end,
 reason=why,decided_at=now() where id=r.id;
 insert into notifications(community_id,recipient,kind) values(r.community_id,r.requester,'reviewed');
 insert into audit_log(community_id,actor,entity,operation,new_value,reason)
 values(r.community_id,me(),r.id::text,'resolve_request',jsonb_build_object('hidden',hide),why);
end $$;
revoke execute on function public.notify_activity(),public.read_notice(uuid),public.ask_review(uuid,text,uuid,text),
 public.resolve_request(uuid,boolean,text) from public,anon,authenticated,service_role;
grant execute on function public.read_notice(uuid),public.ask_review(uuid,text,uuid,text),
 public.resolve_request(uuid,boolean,text) to authenticated;
insert into public.schema_migrations(version) values(17);
commit;
