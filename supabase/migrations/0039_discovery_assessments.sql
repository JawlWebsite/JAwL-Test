begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,38))
 then raise exception 'Migration order error before 0039'; end if;
end $$;

create table public.assessment_policies(
 community_id uuid references public.communities, version int check(version>0),
 estimates boolean not null, questions boolean not null, notices boolean not null,
 daily_limit int not null check(daily_limit between 1 and 1000),
 primary key(community_id,version)
);
create table public.energy_assessments(
 id uuid primary key, community_id uuid not null, photo_key uuid not null references public.discoveries(photo_key),
 assessor uuid not null, policy int not null, created_at timestamptz not null default now(),
 kind text not null check(kind in ('estimate','question')), joules numeric,
 evidence jsonb not null check(jsonb_typeof(evidence)='object' and length(evidence::text)<=12000),
 foreign key(community_id,assessor) references public.memberships,
 foreign key(community_id,policy) references public.assessment_policies,
 check((kind='question' and joules is null) or
 (kind='estimate' and joules is not null and joules between 0 and 1e18 and scale(joules)<=12))
);
create index assessments_daily on public.energy_assessments(community_id,assessor,created_at);
create index assessments_photo on public.energy_assessments(photo_key,created_at);
alter table public.assessment_policies enable row level security;
alter table public.energy_assessments enable row level security;
revoke all on public.assessment_policies,public.energy_assessments from public,anon,authenticated,service_role;
grant select on public.assessment_policies,public.energy_assessments to authenticated;
create policy assessment_settings on public.assessment_policies for select to authenticated using(is_active(community_id));
-- Discovery RLS grants the contributor and MFA Founder access to submissions.
create policy assessment_parties on public.energy_assessments for select to authenticated using(
 is_active(community_id) and ((assessor=me() and visible_photo(photo_key)) or exists(
 select from public.discoveries d where d.photo_key=energy_assessments.photo_key and d.community_id=energy_assessments.community_id)));
create trigger fixed_assessments before update or delete or truncate on public.energy_assessments
 for each statement execute function public.forbid_change();
create trigger fixed_participation before update or delete or truncate on public.assessment_policies
 for each statement execute function public.forbid_change();

create function public.set_assessment_policy(c uuid,expected int,estimates boolean,questions boolean,notices boolean,daily_limit int)
returns int language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare v int;
begin
 perform need_founder(c);
 perform 1 from communities where id=c for update;
 select coalesce(max(version),0) into v from assessment_policies where community_id=c;
 if expected is distinct from v then raise exception 'stale policy'; end if;
 insert into assessment_policies values(c,v+1,estimates,questions,notices,daily_limit);
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value)
 values(c,me(),'assessment_policy',c::text,to_jsonb(v),to_jsonb(v+1));
 return v+1;
end $$;

create function public.submit_assessment(c uuid,photo uuid,request_id uuid,kind text,joules numeric,evidence jsonb)
returns uuid language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare p uuid:=me(); d discoveries; cfg assessment_policies; prior energy_assessments; k text;
 start_day timestamptz:=date_trunc('day',now(),'UTC');
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'unsupported isolation'; end if;
 perform 1 from memberships where community_id=c and profile_id=p and status='active' for update;
 if not found or me() is distinct from p then raise exception 'active membership required'; end if;
 select * into d from discoveries where community_id=c and photo_key=photo for update;
 if not found or not visible_photo(photo) then raise exception 'unavailable'; end if;
 select * into prior from energy_assessments where id=request_id;
 if found then
  if prior.assessor=p and prior.photo_key=photo and prior.kind=kind and prior.evidence=evidence
     and prior.joules is not distinct from joules then return request_id; end if;
  raise exception 'conflicting request';
 end if;
 select * into cfg from assessment_policies where community_id=c order by version desc limit 1;
 if not found or kind is null or not ((kind='estimate' and cfg.estimates) or (kind='question' and cfg.questions))
 then raise exception 'participation disabled'; end if;
 if evidence is null or jsonb_typeof(evidence)<>'object' then raise exception 'invalid evidence'; end if;
 if kind='question' then
  if joules is not null or evidence-'question'<>'{}' or not evidence?'question' then raise exception 'invalid question'; end if;
 elsif joules is null or not evidence ?& array['formula','measurements','assumptions','references']
   or evidence-array['formula','measurements','assumptions','references','comments']<>'{}'
 then raise exception 'incomplete assessment'; end if;
 for k in select jsonb_object_keys(evidence) loop
   if jsonb_typeof(evidence->k)<>'string' or length(evidence->>k)>2000 or evidence->>k !~ '[^[:space:]]'
   then raise exception 'invalid evidence'; end if;
 end loop;
 if (select count(*) from energy_assessments where community_id=c and assessor=p
     and created_at>=start_day and created_at<start_day+interval '24 hours')>=cfg.daily_limit
 then raise exception 'daily assessment limit'; end if;
 insert into energy_assessments(id,community_id,photo_key,assessor,policy,kind,joules,evidence)
 values(request_id,c,photo,p,cfg.version,kind,joules,evidence);
 if cfg.notices then
  insert into notifications(community_id,recipient,kind)
   select c,m.profile_id,case when kind='question' then 'newQuestion' else 'newAssessment' end
   from memberships m where m.community_id=c and m.status='active' and m.profile_id<>p
     and (m.role='founder' or m.profile_id=d.contributor);
 end if;
 return request_id;
end $$;
revoke all on function public.set_assessment_policy(uuid,int,boolean,boolean,boolean,int),
 public.submit_assessment(uuid,uuid,uuid,text,numeric,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.set_assessment_policy(uuid,int,boolean,boolean,boolean,int),
 public.submit_assessment(uuid,uuid,uuid,text,numeric,jsonb) to authenticated;
insert into public.schema_migrations(version) values(39);
commit;
