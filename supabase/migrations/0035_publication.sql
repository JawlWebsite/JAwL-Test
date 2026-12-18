begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,34))
 then raise exception 'Migration order error before 0035'; end if;
end $$;

-- Replace only the state constraint. No timestamps are inferred for old rows.
alter table public.proposals add column published_at timestamptz;
alter table public.proposals add constraint proposal_lifecycle
 check (state in ('draft','submitted','clarify','rejected','published','voting','closed'));
alter table public.proposals drop constraint proposals_state_check;
alter policy proposals_member on public.proposals using(
 public.is_active(community_id) and (author=public.me() or state in ('published','voting','closed')
 or (state<>'draft' and public.founder_mfa(community_id))));

create or replace function public.review_proposal(p uuid,decision text,why text) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare row_data proposals; rule voting_policies; asset uuid; mode text;
begin
 select * into strict row_data from proposals where id=p and founder_mfa(community_id) for update;
 perform need_founder(row_data.community_id);
 if decision is null or not (
  (row_data.state='submitted' and decision in ('published','voting','rejected','clarify'))
  or (row_data.state='published' and decision='voting')
 ) then raise exception 'invalid decision'; end if;
 -- Retain the existing Founder publish-and-open RPC. Studio uses two steps.
 if decision='published' then
  update proposals set state='published',published_at=now(),reason=why where id=p;
  insert into notifications(community_id,recipient,kind) values(row_data.community_id,row_data.author,'published');
 elsif decision='voting' then
  select * into strict rule from voting_policies where community_id=row_data.community_id and version=row_data.policy;
  select coalesce(read_config(row_data.community_id)->>'registration_mode','approval') into mode;
  if rule.model in ('equal','sqrt') and (mode not in ('approval','invite') or
   (mode='invite' and exists(select 1 from invites where community_id=row_data.community_id and requires_approval=false
    and revoked_at is null and uses_left>0 and (expires_at is null or expires_at>now()))))
  then raise exception 'manual admissions required'; end if;
  select a.id into strict asset from assets a join branches b on b.id=a.branch_id
   where a.community_id=row_data.community_id and b.key='energy' and a.symbol='JAwL' and a.governance_eligible
   and a.status='active' and b.status='active';
  -- One statement reads all eligible members and balances at one MVCC snapshot.
  insert into vote_weights(proposal,profile_id,weight)
  select p,m.profile_id,case rule.model
    when 'linear' then coalesce(b.balance,0)
    when 'sqrt' then round(sqrt(coalesce(b.balance,0)),9)
    when 'equal' then 1
    when 'earned' then net_earned(asset,m.profile_id) end
  from memberships m left join balances b on b.asset_id=asset and b.profile_id=m.profile_id
  where m.community_id=row_data.community_id and m.status='active';
  update proposals set state=decision,reason=coalesce(why,row_data.reason),
   published_at=coalesce(published_at,now()),asset_id=asset,opened_at=now(),
   deadline=now()+make_interval(days=>rule.days) where id=p;
  insert into notifications(community_id,recipient,kind) select row_data.community_id,profile_id,'voting' from vote_weights where proposal=p;
 else
  if coalesce(length(btrim(why)),0)=0 then raise exception 'reason required'; end if;
  update proposals set state=decision,reason=why where id=p;
  insert into notifications(community_id,recipient,kind) values(row_data.community_id,row_data.author,decision);
 end if;
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value,reason)
 values(row_data.community_id,me(),'review_proposal',p::text,to_jsonb(row_data.state),to_jsonb(decision),why);
end $$;

create or replace function public.close_vote(p uuid) returns void language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
declare r proposals; result boolean;
begin
 select * into r from proposals where id=p and is_active(community_id) and state in ('voting','closed') for update;
 if not found then raise exception 'unavailable'; end if;
 if r.state<>'voting' or clock_timestamp()<r.deadline then raise exception 'not ready'; end if;
 result:=(tally(p)->>'passed')::boolean;
 update proposals set state='closed',passed=result,implementation=case when result then 'awaiting' end where id=p;
 insert into notifications(community_id,recipient,kind) select r.community_id,profile_id,'voteClosed' from vote_weights where proposal=p;
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value)
 values(r.community_id,me(),'close_vote',p::text,to_jsonb(r.state),
 jsonb_build_object('state','closed','passed',result,'policy',r.policy));
end $$;

insert into public.schema_migrations(version) values(35);
commit;
