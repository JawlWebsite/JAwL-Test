begin;
-- Do not expose report IDs, storage paths or contributor references to guests.
alter table public.reports add column photo_key uuid not null default gen_random_uuid() unique;
create function public.visible_photo(k uuid) returns boolean language sql stable
security definer set search_path=pg_catalog,public,pg_temp as $$
 select exists(select 1 from reports r join memberships m on m.profile_id=r.contributor and m.community_id=r.community_id
 where r.photo_key=k and r.status='approved' and r.photo_approved and r.share_members and m.status='active'
 and (r.share_guests or is_active(r.community_id)))
$$;

create function public.photo_path(k uuid) returns text language sql stable
security definer set search_path=pg_catalog,public,pg_temp as $$
 select proof from reports where photo_key=k and status='approved' and photo_approved and share_members
$$;

create function public.spiral(c uuid,after_key uuid default null) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare member boolean:=is_active(c); photos jsonb; totals jsonb;
begin
 select jsonb_agg(item order by photo_key) into photos from (
   select r.photo_key,jsonb_build_object('key',r.photo_key) ||
   case when member then jsonb_build_object('name',p.display_name,'action',a.definition->'name',
    'submitted',r.submitted_at,'joules',r.approved_j::text,'points',r.points::text,
    'quantities',r.inputs,'fields',a.definition->'fields')
   else '{}'::jsonb end item
   from reports r join profiles p on p.id=r.contributor
   join action_versions a on a.community_id=c and a.action_id=r.action_id and a.version=r.version
   where r.community_id=c and (after_key is null or r.photo_key>after_key)
   and visible_photo(r.photo_key)
   order by r.photo_key limit 24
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
revoke execute on function public.spiral(uuid,uuid),public.visible_photo(uuid),public.photo_path(uuid)
 from public,anon,authenticated,service_role;
grant execute on function public.spiral(uuid,uuid),public.visible_photo(uuid) to anon,authenticated;
grant execute on function public.photo_path(uuid) to service_role;
insert into public.schema_migrations(version) values(16);
commit;
