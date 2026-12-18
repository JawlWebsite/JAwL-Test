begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,37))
 then raise exception 'Migration order error before 0038'; end if;
end $$;


-- A photo decision is never a measurement, approval of energy or a credit.
create table public.discovery_publications(
 discovery uuid primary key references public.discoveries, reviewer uuid not null references public.profiles,
 approved boolean not null, reason text not null check(length(reason) between 1 and 1000 and reason ~ '[^[:space:]]'),
 decided_at timestamptz not null default now()
);
alter table public.discovery_publications enable row level security;
revoke all on public.discovery_publications from public,anon,authenticated,service_role;
grant select on public.discovery_publications to authenticated;
create policy own_publications on public.discovery_publications for select to authenticated
 using(exists(select 1 from public.discoveries d where d.id=discovery));
create trigger fixed_publication before update or delete or truncate on public.discovery_publications
 for each statement execute function public.forbid_change();

create function public.review_discovery_photo(event_id uuid,approve boolean,why text)
returns void language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare d discoveries; prior discovery_publications;
begin
 select * into d from discoveries where id=event_id and founder_mfa(community_id) for update;
 if not found then raise exception 'unavailable'; end if;
 select * into prior from discovery_publications where discovery=d.id;
 if found then
   if prior.approved=approve and prior.reason=why then return; end if;
   raise exception 'photo already reviewed';
 end if;
 if not d.share_members or exists(select from discovery_withdrawals where discovery=d.id)
 then raise exception 'missing photo consent'; end if;
 insert into discovery_publications(discovery,reviewer,approved,reason) values(d.id,me(),approve,why);
 insert into notifications(community_id,recipient,kind)
 values(d.community_id,d.contributor,case when approve then 'discoveryShared' else 'discoveryDeclined' end);
 insert into audit_log(community_id,actor,operation,entity,new_value,reason)
 values(d.community_id,me(),'review_discovery_photo',d.id::text,to_jsonb(approve),why);
end $$;
revoke all on function public.review_discovery_photo(uuid,boolean,text) from public,anon,authenticated,service_role;
grant execute on function public.review_discovery_photo(uuid,boolean,text) to authenticated;

-- Retain the target FK throughout the change. Every prior key was copied in 0037.
alter table public.safety_requests add constraint safety_photo_claim foreign key(target)
 references public.proof_claims(photo_key);
alter table public.safety_requests drop constraint safety_requests_target_fkey;
create index hidden_photos on public.safety_requests(target) where decision='hidden';

create function public.discovery_shared(k uuid) returns boolean language sql stable security definer
set search_path=pg_catalog,public,pg_temp as $$
 select exists(select from discoveries d join discovery_publications x on x.discovery=d.id
 join memberships m on m.profile_id=d.contributor and m.community_id=d.community_id
 where d.photo_key=k and x.approved and d.share_members and m.status='active'
 and not exists(select from discovery_withdrawals where discovery=d.id)
 and not exists(select from safety_requests where target=k and decision='hidden'))
$$;
revoke all on function public.discovery_shared(uuid) from public,anon,authenticated,service_role;
create or replace function public.visible_photo(k uuid) returns boolean language sql stable
security definer set search_path=pg_catalog,public,pg_temp as $$
 select exists(select 1 from reports r join memberships m on m.profile_id=r.contributor and m.community_id=r.community_id
 where r.photo_key=k and r.status='approved' and r.photo_approved and r.share_members and m.status='active'
 and (r.share_guests or is_active(r.community_id)))
 or exists(select from discoveries where photo_key=k and discovery_shared(k)
    and (share_guests or is_active(community_id)))
$$;

create or replace function public.photo_path(k uuid) returns text language sql stable
security definer set search_path=pg_catalog,public,pg_temp as $$
 select proof from reports where photo_key=k and status='approved' and photo_approved and share_members
 union all select proof from discoveries where photo_key=k and discovery_shared(k)
$$;

create or replace function public.ask_review(c uuid,category text,photo uuid,explanation text)
returns void language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 if not exists(select 1 from memberships where community_id=c and profile_id=me())
 or (category<>'deletion' and not is_active(c))
 or (category='photo')<>(photo is not null)
 or (photo is not null and (not visible_photo(photo) or not exists(
     select 1 from reports where photo_key=photo and community_id=c union all select 1 from discoveries where photo_key=photo and community_id=c)))
 then raise exception 'invalid request'; end if;
 if (select count(*) from safety_requests where requester=me() and created_at>now()-interval '1 hour')>=10
 then raise exception 'too many requests'; end if;
 insert into safety_requests(community_id,requester,kind,target,details) values(c,me(),category,photo,explanation);
 insert into notifications(community_id,recipient,kind)
 select c,profile_id,'newConcern' from memberships where community_id=c and role='founder';
end $$;
create or replace function public.spiral(c uuid,after_key uuid default null) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare member boolean:=is_active(c); photos jsonb; totals jsonb;
begin
 select jsonb_agg(item order by photo_key) into photos from (
   select r.photo_key,jsonb_build_object('key',r.photo_key) ||
   case when member then jsonb_build_object('name',p.display_name,'action',a.definition->'name',
    'submitted',r.submitted_at,'joules',r.approved_j::text,'points',r.points::text,
    'quantities',(select jsonb_object_agg(f->>'key',r.inputs->(f->>'key'))
       from jsonb_array_elements(a.definition->'fields') f),'fields',a.definition->'fields')
   else '{}'::jsonb end item
   from reports r join profiles p on p.id=r.contributor
   join action_versions a on a.community_id=c and a.action_id=r.action_id and a.version=r.version
   where r.community_id=c and (after_key is null or r.photo_key>after_key)
   and visible_photo(r.photo_key)
   union all
   select d.photo_key,jsonb_build_object('key',d.photo_key) ||
    case when member then jsonb_build_object('name',p.display_name,'submitted',d.submitted_at,
      'assessment','pending') else '{}'::jsonb end
   from discoveries d join profiles p on p.id=d.contributor
   where d.community_id=c and (after_key is null or d.photo_key>after_key)
     and visible_photo(d.photo_key)
   order by photo_key limit 24
 ) page;
 select jsonb_object_agg(boundary,saved::text) into totals from
 (select estimate->>'boundary' boundary,sum(approved_j) saved from reports
 where community_id=c and status='approved' group by 1) by_boundary;
 return jsonb_build_object('photos',coalesce(photos,'[]'),'energy',coalesce(totals,'{}'),
  'members',(select count(*) from memberships where community_id=c and status='active'),
  'actions',(select count(*) from reports where community_id=c and status='approved'),
  'issued',(select coalesce(sum(l.amount),0)::text from ledger l join assets a on a.id=l.asset_id
    where l.community_id=c and l.type='reward' and a.symbol='JAwL'));
end $$;
insert into public.schema_migrations(version) values(38);
commit;
