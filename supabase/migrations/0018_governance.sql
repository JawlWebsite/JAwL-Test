begin;
create table public.voting_policies(
 community_id uuid references public.communities, version int not null,
 model text not null check(model in ('linear','sqrt','earned','equal')),
 days int not null check(days between 1 and 365),
 quorum numeric not null check(quorum between 0 and 100),
 threshold numeric not null check(threshold>=0 and threshold<100),
 changes boolean not null, primary key(community_id,version)
);
create trigger immutable_voting before update or delete or truncate on public.voting_policies
 for each statement execute function public.forbid_change();
insert into public.voting_policies select id,1,'linear',7,20,50,true from public.communities;

create table public.proposals(
 id uuid primary key default gen_random_uuid(),community_id uuid not null,author uuid not null,
 title text not null check(length(btrim(title)) between 1 and 120),
 category text not null check(length(btrim(category)) between 1 and 60),
 description text not null check(length(btrim(description)) between 1 and 4000),
 rationale text not null check(length(btrim(rationale)) between 1 and 2000),
 policy int not null,submitted_at timestamptz not null default now(),reason text check(length(reason)<=1000),
 state text not null check(state in ('draft','submitted','clarify','rejected','voting','closed')),
 asset_id uuid,opened_at timestamptz,deadline timestamptz,passed boolean,
 implementation text check(implementation in ('awaiting','planned','progress','implemented','infeasible')),
 implementation_note text check(length(implementation_note)<=1000),
 foreign key(community_id,author) references public.memberships,
 foreign key(community_id,policy) references public.voting_policies,
 foreign key(asset_id,community_id) references public.assets(id,community_id)
);
create table public.vote_weights(
 proposal uuid references public.proposals,profile_id uuid references public.profiles,
 weight numeric not null check(weight>=0),primary key(proposal,profile_id)
);
create trigger immutable_weights before update or delete or truncate on public.vote_weights
 for each statement execute function public.forbid_change();
create table public.ballots(
 proposal uuid,profile_id uuid,support boolean not null,cast_at timestamptz not null default now(),
 primary key(proposal,profile_id),foreign key(proposal,profile_id) references public.vote_weights
);
alter table public.voting_policies enable row level security;
alter table public.proposals enable row level security;
alter table public.vote_weights enable row level security;
alter table public.ballots enable row level security;
revoke all on public.voting_policies,public.proposals,public.vote_weights,public.ballots from public,anon,authenticated,service_role;
grant select on public.voting_policies,public.proposals to authenticated;
create policy policies_member on public.voting_policies for select using(public.is_active(community_id));
create policy proposals_member on public.proposals for select using(
 public.is_active(community_id) and (author=public.me() or state in ('voting','closed')
 or (state<>'draft' and public.founder_mfa(community_id))));

create function public.set_voting_policy(c uuid,expected int,model text,days int,quorum numeric,threshold numeric,changes boolean)
returns int language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare cur int;
begin
 perform need_founder(c);
 perform 1 from communities where id=c for update;
 select coalesce(max(version),0) into cur from voting_policies where community_id=c;
 if expected is distinct from cur then raise exception 'stale policy'; end if;
 insert into voting_policies values(c,cur+1,model,days,quorum,threshold,changes);
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value)
 values(c,me(),'voting_policy',c::text,to_jsonb(cur),to_jsonb(cur+1));
 return cur+1;
end $$;

create function public.propose(c uuid,proposal_id uuid,title text,category text,description text,rationale text,submit boolean)
returns uuid language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare rule int; next_state text:=case when submit then 'submitted' else 'draft' end;
begin
 if not is_active(c) then raise exception 'membership required'; end if;
 select max(version) into rule from voting_policies where community_id=c;
 insert into proposals as p(id,community_id,author,title,category,description,rationale,policy,state)
 values(proposal_id,c,me(),title,category,description,rationale,rule,next_state)
 on conflict(id) do update set title=excluded.title,category=excluded.category,description=excluded.description,
 rationale=excluded.rationale,state=excluded.state,submitted_at=now()
 where p.author=me() and p.community_id=c and p.state in ('draft','clarify');
 if not found then raise exception 'proposal locked'; end if;
 if submit then
  insert into notifications(community_id,recipient,kind) select c,profile_id,'submitted' from memberships where community_id=c and role='founder';
 end if;
 return proposal_id;
end $$;

create function public.review_proposal(p uuid,decision text,why text) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare row_data proposals; rule voting_policies; asset uuid; mode text;
begin
 select * into strict row_data from proposals where id=p for update;
 perform need_founder(row_data.community_id);
 if row_data.state<>'submitted' or decision not in ('voting','rejected','clarify') then raise exception 'invalid decision'; end if;
 if decision='voting' then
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
    when 'earned' then coalesce((select sum(l.amount) from ledger l where l.asset_id=asset
       and l.to_profile=m.profile_id and l.type='reward'),0) end
  from memberships m left join balances b on b.asset_id=asset and b.profile_id=m.profile_id
  where m.community_id=row_data.community_id and m.status='active';
  update proposals set state=decision,reason=why,asset_id=asset,opened_at=now(),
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

create function public.vote(p uuid,choice boolean) returns void language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
declare r proposals; can_change boolean;
begin
 select * into strict r from proposals where id=p for share;
 if r.state<>'voting' or clock_timestamp()>=r.deadline or not is_active(r.community_id)
 or not exists(select 1 from vote_weights where proposal=p and profile_id=me() and weight>0)
 then raise exception 'not eligible'; end if;
 select changes into strict can_change from voting_policies where community_id=r.community_id and version=r.policy;
 insert into ballots values(p,me(),choice,clock_timestamp())
 on conflict(proposal,profile_id) do update set support=excluded.support,cast_at=excluded.cast_at where can_change;
 if not found then raise exception 'changes disabled'; end if;
end $$;

create function public.tally(p uuid) returns jsonb language plpgsql stable security definer
set search_path=pg_catalog,public,pg_temp as $$
declare r proposals; rule voting_policies; total numeric; yes numeric; no numeric; n int; mine numeric; choice boolean;
begin
 select * into strict r from proposals where id=p;
 if r.state not in ('voting','closed') or not is_active(r.community_id) then raise exception 'unavailable'; end if;
 select * into strict rule from voting_policies where community_id=r.community_id and version=r.policy;
 select coalesce(sum(weight),0),coalesce(sum(weight) filter(where support),0),
 coalesce(sum(weight) filter(where not support),0),count(support),
 coalesce(max(weight) filter(where profile_id=me()),0),bool_or(support) filter(where profile_id=me())
 into total,yes,no,n,mine,choice from vote_weights left join ballots using(proposal,profile_id) where proposal=p;
 return jsonb_build_object('total',total,'yes',yes,'no',no,'participants',n,'mine',mine,'choice',choice,
 'participation',coalesce(round(100*(yes+no)/nullif(total,0),2),0),
 'support',coalesce(round(100*yes/nullif(yes+no,0),2),0),
 'passed',total>0 and (yes+no)*100>=total*rule.quorum and yes*100>(yes+no)*rule.threshold);
end $$;

create function public.close_vote(p uuid) returns void language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
declare r proposals; result boolean;
begin
 select * into strict r from proposals where id=p for update;
 if r.state<>'voting' or clock_timestamp()<r.deadline then raise exception 'not ready'; end if;
 result:=(tally(p)->>'passed')::boolean;
 update proposals set state='closed',passed=result,implementation=case when result then 'awaiting' end where id=p;
 insert into notifications(community_id,recipient,kind) select r.community_id,profile_id,'voteClosed' from vote_weights where proposal=p;
end $$;
create function public.track_decision(p uuid,stage text,why text) returns void language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
declare r proposals;
begin
 select * into strict r from proposals where id=p for update;
 perform need_founder(r.community_id);
 if r.passed is not true or stage is null or (stage='infeasible' and coalesce(length(btrim(why)),0)=0)
 then raise exception 'invalid update'; end if;
 update proposals set implementation=stage,implementation_note=why where id=p;
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value,reason)
 values(r.community_id,me(),'implementation',p::text,to_jsonb(r.implementation),to_jsonb(stage),why);
end $$;
revoke execute on function public.set_voting_policy(uuid,int,text,int,numeric,numeric,boolean),
 public.propose(uuid,uuid,text,text,text,text,boolean),public.review_proposal(uuid,text,text),
 public.vote(uuid,boolean),public.tally(uuid),public.close_vote(uuid),public.track_decision(uuid,text,text)
 from public,anon,authenticated,service_role;
grant execute on function public.set_voting_policy(uuid,int,text,int,numeric,numeric,boolean),
 public.propose(uuid,uuid,text,text,text,text,boolean),public.review_proposal(uuid,text,text),
 public.vote(uuid,boolean),public.tally(uuid),public.close_vote(uuid),public.track_decision(uuid,text,text)
 to authenticated;
insert into public.schema_migrations(version) values(18);
commit;
