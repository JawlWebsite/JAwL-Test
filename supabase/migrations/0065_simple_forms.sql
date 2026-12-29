-- Founder decisions of 2026-12-29. A proposal needs one text. The explanation is optional,
-- and a field nobody filled in stays empty. The vote, its rules and weights are unchanged.
begin;
alter table public.proposals
 drop constraint proposals_category_check, add constraint proposals_category_check check(length(category)<=60),
 drop constraint proposals_description_check, add constraint proposals_description_check check(length(description)<=4000),
 drop constraint proposals_rationale_check, add constraint proposals_rationale_check check(length(rationale)<=2000);

-- The Founder can correct the quantity of any report that waits for a decision, for
-- example the kilometres of a bicycle ride counted as one. The audit row keeps both.
create or replace function public.evaluate_report(report_id uuid, inputs jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r reports; d jsonb; q jsonb; saved jsonb;
begin
 select * into r from reports where id=report_id and founder_mfa(community_id) for update;
 if not found then raise exception 'unavailable'; end if;
 perform need_founder(r.community_id);
 if r.status<>'pending' or r.recorded_by is not null or evaluate_report.inputs is null
 then raise exception 'cannot evaluate'; end if;
 select definition into strict d from action_versions
  where community_id=r.community_id and action_id=r.action_id and version=r.version;
 -- The rate of the day the report was sent, as for any other report.
 q:=currency_quote(r.community_id,d,evaluate_report.inputs,r.currency_version);
 -- What the member confirmed about the photo stays with the report.
 saved:=evaluate_report.inputs||coalesce((select jsonb_object_agg(key,value) from jsonb_each(r.inputs) where left(key,1)='_'),'{}');
 update reports set inputs=saved,estimate=q,evaluated_by=me() where id=r.id;
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value)
 values(r.community_id,me(),'evaluate_report',r.id::text,jsonb_build_object('inputs',r.inputs,'estimate',r.estimate),
  jsonb_build_object('inputs',saved,'estimate',q));
 return q;
end $$;
insert into public.schema_migrations(version) values(65);
commit;
