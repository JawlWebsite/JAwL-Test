-- The Founder records a catalog action for a member. Founder decision 2026-12-29.
-- It is an ordinary report with the same calculation, rate and limits, approved in
-- the same request. It names who recorded it, may have no photo and is never shared.
begin;
alter table public.reports add recorded_by uuid references public.profiles(id),
 alter column proof drop not null,
 add constraint report_source check(case when recorded_by is null then proof is not null
  else recorded_by<>contributor and not share_members end);

-- The confirmations about a photo and the automatic decisions belong to members' reports.
drop trigger report_photo_checks on public.reports;
create trigger report_photo_checks before insert on public.reports for each row
 when (new.recorded_by is null) execute function public.require_photo_checks();
drop trigger catalog_claim on public.reports;
create trigger catalog_claim after insert on public.reports for each row
 when (new.proof is not null) execute function public.claim_proof();
drop trigger trusted_report on public.reports;
create trigger trusted_report after insert on public.reports for each row
 when (new.recorded_by is null) execute function public.decide_trusted_report();

create or replace function public.notify_activity() returns trigger language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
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
    insert into notifications(community_id,recipient,kind)
    values(new.community_id,new.contributor,case when new.recorded_by is null then new.status else 'credited' end);
   end if;
 end if;
 return new;
end $$;

create function public.credit_action(c uuid, p uuid, a uuid, v int, inputs jsonb, description text,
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
 insert into reports(id,community_id,contributor,action_id,version,inputs,estimate,description,proof,share_members,share_guests,recorded_by)
 values(request_id,c,p,a,v,inputs,q,description,path,false,false,me());
 -- The same action, waiting or approved, within 24 hours.
 if similar_reports(request_id)>0 then raise exception 'similar report exists'; end if;
 -- The reward, the limits, the audit row and the notices of any other approval.
 perform review_report(request_id,'approved',null,null,expected_points,false);
 insert into audit_log(community_id,actor,operation,entity,new_value)
 values(c,me(),'credit_action',request_id::text,jsonb_build_object('member',p,'asked',asked,'photo',with_photo,'points',expected_points));
 return expected_points;
end $$;
revoke execute on function public.credit_action(uuid,uuid,uuid,int,jsonb,text,uuid,boolean,boolean,numeric) from public,anon,authenticated,service_role;
grant execute on function public.credit_action(uuid,uuid,uuid,int,jsonb,text,uuid,boolean,boolean,numeric) to authenticated;
insert into public.schema_migrations(version) values(62);
commit;
