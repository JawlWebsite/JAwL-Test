-- The photo the Founder adds to a credit is shown to members in the Spiral at once,
-- without a name. The member's name appears only after the member agrees.
-- Founder decision 2026-12-29. Guests never see such a photo.
begin;
alter table public.reports add named boolean not null default true,
 drop constraint report_source,
 add constraint report_source check(case when recorded_by is null then proof is not null and named
  else recorded_by<>contributor and not share_guests and (proof is not null or not share_members) end);
-- Credits recorded before this migration keep their private photo and no name.
update public.reports set named=false where recorded_by is not null and proof is not null;

create or replace function public.credit_action(c uuid, p uuid, a uuid, v int, inputs jsonb, description text,
 request_id uuid, asked boolean, with_photo boolean, expected_points numeric)
returns numeric language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r reports; path text:=case when with_photo then c::text||'/'||request_id::text||'.jpg' end; q jsonb;
begin
 perform need_founder(c);
 if request_id is null or with_photo is null or coalesce(btrim(description),'')='' or length(description)>1000
 then raise exception 'invalid credit'; end if;
 if asked is not true then raise exception 'ask the member first'; end if;
 if p=me() then raise exception 'no self-reward'; end if;
 perform 1 from memberships where community_id=c and profile_id=p and status='active' for share;
 if not found then raise exception 'not an active member of this community'; end if;
 -- One request at a time for a member and an action, as in check_reward_window.
 perform pg_advisory_xact_lock(hashtextextended(c::text||p::text||a::text,32));
 select * into r from reports where id=request_id;
 if found then
  if (r.community_id,r.contributor,r.action_id,r.version,r.inputs,r.description,r.recorded_by,r.points) is not distinct from
     (c,p,a,v,inputs,credit_action.description,me(),expected_points) and r.proof is not distinct from path then return r.points; end if;
  raise exception 'invalid credit';
 end if;
 if with_photo and not exists(select from storage.objects where bucket_id='jawl-proof' and name=path
  and owner_id=auth.uid()::text and metadata->>'mimetype'='image/jpeg'
  and (metadata->>'size')::bigint between 1 and 5242880) then raise exception 'private proof required'; end if;
 q:=estimate_action(c,a,v,inputs);
 if coalesce((q->>'points')::numeric,0)<=0 then raise exception 'nothing to credit'; end if;
 insert into reports(id,community_id,contributor,action_id,version,inputs,estimate,description,proof,share_members,share_guests,recorded_by,named)
 values(request_id,c,p,a,v,inputs,q,description,path,with_photo,false,me(),not with_photo);
 -- The same action, waiting or approved, within 24 hours.
 if similar_reports(request_id)>0 then raise exception 'similar report exists'; end if;
 -- The reward, the limits, the audit row and the notices of any other approval.
 perform review_report(request_id,'approved',null,null,expected_points,with_photo);
 insert into audit_log(community_id,actor,operation,entity,new_value)
 values(c,me(),'credit_action',request_id::text,jsonb_build_object('member',p,'asked',asked,'photo',with_photo,'points',expected_points));
 return expected_points;
end $$;

create function public.name_photo(report_id uuid) returns void language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r reports;
begin
 select * into r from reports where id=report_id and contributor=me() and is_active(community_id) for update;
 if not found or not (r.share_members and r.photo_approved) then raise exception 'unavailable'; end if;
 if r.named then return; end if;
 update reports set named=true where id=r.id;
 insert into audit_log(community_id,actor,operation,entity) values(r.community_id,me(),'name_photo',r.id::text);
end $$;

CREATE OR REPLACE FUNCTION public.spiral(c uuid, after_key uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare member boolean:=is_active(c); photos jsonb; totals jsonb;
begin
 select jsonb_agg(item order by photo_key) into photos from (
   select r.photo_key,jsonb_build_object('key',r.photo_key) ||
   case when member then jsonb_build_object('name',case when r.named then p.display_name end,'action',a.definition->'name',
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
      'assessment',coalesce(e.outcome,'pending'),'joules',e.joules::text,'points',e.points::text) else '{}'::jsonb end
   from discoveries d join profiles p on p.id=d.contributor left join discovery_energy e on e.discovery=d.id
   where d.community_id=c and (after_key is null or d.photo_key>after_key)
     and visible_photo(d.photo_key)
   order by photo_key limit 24
 ) page;
 select jsonb_object_agg(boundary,saved::text) into totals from
 (select boundary,sum(joules) saved from verified_energy where community_id=c group by 1) by_boundary;
 return jsonb_build_object('photos',coalesce(photos,'[]'),'energy',coalesce(totals,'{}'),
  'members',(select count(*) from memberships where community_id=c and status='active'),
  'actions',(select count(*) from verified_energy where community_id=c),
  'issued',(select coalesce(sum(l.amount),0)::text from ledger l join assets a on a.id=l.asset_id
    where l.community_id=c and l.type='reward' and a.symbol='JAwL'));
end $function$;
revoke execute on function public.name_photo(uuid) from public,anon,authenticated,service_role;
grant execute on function public.name_photo(uuid) to authenticated;
insert into public.schema_migrations(version) values(64);
commit;
