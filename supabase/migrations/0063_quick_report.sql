-- A member reports an action with a photo and no quantity. Founder decision 2026-12-29.
-- The saving stays without an estimate until the Founder enters the quantity, and
-- nothing is approved or rewarded before that. Formulas, rates and limits are unchanged.
begin;
alter table public.reports alter column estimate drop not null,
 add evaluated_by uuid references public.profiles(id),
 add constraint report_estimate check(case when estimate is null
  then status<>'approved' and coalesce(points,0)=0 and evaluated_by is null and recorded_by is null else true end);

-- The confirmations and the automatic decision belong to a report with an estimate.
drop trigger report_photo_checks on public.reports;
create trigger report_photo_checks before insert on public.reports for each row
 when (new.recorded_by is null and new.estimate is not null) execute function public.require_photo_checks();
drop trigger trusted_report on public.reports;
create trigger trusted_report after insert on public.reports for each row
 when (new.recorded_by is null and new.estimate is not null) execute function public.decide_trusted_report();

-- Without inputs the report is kept without an estimate.
create or replace function public.submit_report(c uuid, a uuid, v int, inputs jsonb, description text, request_id uuid, share_members boolean, share_guests boolean)
returns uuid language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare p uuid:=me(); path text:=c::text||'/'||request_id::text||'.jpg'; q jsonb; latest action_versions;
begin
 if not is_active(c) then raise exception 'active member required'; end if;
 if exists(select 1 from reports r where r.id=request_id and r.community_id=c and r.contributor=p and r.recorded_by is null
  and r.action_id=a and r.version=v and r.description=submit_report.description
  and (r.inputs=submit_report.inputs or (submit_report.inputs is null and (r.estimate is null or r.evaluated_by is not null)))
  and r.share_members=submit_report.share_members and r.share_guests=submit_report.share_guests)
 then return request_id; end if;
 if not exists(select 1 from storage.objects where bucket_id='jawl-proof' and name=path
  and owner_id=auth.uid()::text and metadata->>'mimetype'='image/jpeg'
  and (metadata->>'size')::bigint between 1 and 5242880) then raise exception 'private proof required'; end if;
 if submit_report.inputs is null then
  select * into latest from action_versions where community_id=c and action_id=a and published order by version desc limit 1;
  if latest.version is distinct from v or latest.definition->'active' is distinct from 'true' then raise exception 'definition changed'; end if;
 else q:=estimate_action(c,a,v,submit_report.inputs); end if;
 insert into reports(id,community_id,contributor,action_id,version,inputs,estimate,description,proof,share_members,share_guests)
 values(request_id,c,p,a,v,coalesce(submit_report.inputs,'{}'),q,description,path,share_members,share_guests);
 return request_id;
end $$;

-- The Founder enters the quantity and the answers. It can be repeated until the decision.
create function public.evaluate_report(report_id uuid, inputs jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r reports; d jsonb; q jsonb;
begin
 select * into r from reports where id=report_id and founder_mfa(community_id) for update;
 if not found then raise exception 'unavailable'; end if;
 perform need_founder(r.community_id);
 if r.status<>'pending' or not (r.estimate is null or r.evaluated_by is not null) or evaluate_report.inputs is null
 then raise exception 'cannot evaluate'; end if;
 select definition into strict d from action_versions
  where community_id=r.community_id and action_id=r.action_id and version=r.version;
 -- The rate of the day the report was sent, as for any other report.
 q:=currency_quote(r.community_id,d,evaluate_report.inputs,r.currency_version);
 update reports set inputs=evaluate_report.inputs,estimate=q,evaluated_by=me() where id=r.id;
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value)
 values(r.community_id,me(),'evaluate_report',r.id::text,jsonb_build_object('inputs',r.inputs,'estimate',r.estimate),
  jsonb_build_object('inputs',evaluate_report.inputs,'estimate',q));
 return q;
end $$;

-- No decision that pays before there is an estimate, also with corrected joules.
create function public.require_estimate() returns trigger language plpgsql set search_path=pg_catalog,public,pg_temp as $$
begin raise exception 'not evaluated'; end $$;
create trigger estimate_first before update of status on public.reports for each row
 when (new.status='approved' and new.estimate is null) execute function public.require_estimate();

-- A report that waits for its quantity may be about the same action.
create or replace function public.similar_reports(report uuid) returns bigint language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select count(*) from reports r join reports other
  on other.community_id=r.community_id and other.contributor=r.contributor
  and other.action_id=r.action_id and other.version=r.version and other.id<>r.id
  and other.status<>'rejected'
  and other.submitted_at between r.submitted_at-interval '24 hours' and r.submitted_at+interval '24 hours'
 where r.id=report and r.estimate is not null
 and ((r.recorded_by is not null and other.estimate is null)
  or (other.estimate is not null and not exists(select from jsonb_each(r.inputs) i where jsonb_typeof(i.value)='number'
    and other.inputs->i.key is distinct from i.value)))
$$;
revoke execute on function public.evaluate_report(uuid,jsonb),public.require_estimate(),public.similar_reports(uuid)
 from public,anon,authenticated,service_role;
grant execute on function public.evaluate_report(uuid,jsonb) to authenticated;
insert into public.schema_migrations(version) values(63);
commit;
