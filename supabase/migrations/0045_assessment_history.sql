begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,44))
 then raise exception 'Migration order error before 0045'; end if;
end $$;

create table public.assessment_moderation(
 assessment uuid references public.energy_assessments, version int check(version>0),
 community_id uuid not null references public.communities, hidden boolean not null,
 reason text not null check(length(reason)<=500 and reason ~ '[^[:space:]]'),
 actor uuid not null references public.profiles, created_at timestamptz not null default now(),
 primary key(assessment,version)
);
create table public.assessment_answers(
 assessment uuid primary key references public.energy_assessments,
 answer text not null check(length(answer)<=2000 and answer ~ '[^[:space:]]'),
 created_at timestamptz not null default now()
);
create table public.assessment_revisions(
 previous uuid primary key references public.energy_assessments,
 successor uuid not null unique references public.energy_assessments,
 check(previous<>successor)
);
alter table public.assessment_moderation enable row level security;
alter table public.assessment_answers enable row level security;
alter table public.assessment_revisions enable row level security;
revoke all on public.assessment_moderation,public.assessment_answers,public.assessment_revisions from public,anon,authenticated,service_role;
grant select on public.assessment_moderation,public.assessment_answers,public.assessment_revisions to authenticated;
create trigger fixed_moderation before update or delete or truncate on public.assessment_moderation for each statement execute function public.forbid_change();
create trigger fixed_answers before update or delete or truncate on public.assessment_answers for each statement execute function public.forbid_change();
create trigger fixed_revisions before update or delete or truncate on public.assessment_revisions for each statement execute function public.forbid_change();
create policy moderation_staff on public.assessment_moderation for select to authenticated using(founder_mfa(community_id));
create schema jawl_assessment_private;
revoke all on schema jawl_assessment_private from public,anon,authenticated,service_role;
create function jawl_assessment_private.hidden(a uuid)
returns boolean language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select coalesce((select hidden from assessment_moderation where assessment=a order by version desc limit 1),false)
$$;
revoke all on function jawl_assessment_private.hidden(uuid) from public,anon,authenticated,service_role;
grant execute on function jawl_assessment_private.hidden(uuid) to authenticated;
create policy moderated on public.energy_assessments as restrictive for select to authenticated
 using(founder_mfa(community_id) or not jawl_assessment_private.hidden(id));
create policy answer_parties on public.assessment_answers for select to authenticated
 using(exists(select from energy_assessments where id=assessment));
create policy revision_parties on public.assessment_revisions for select to authenticated
 using(exists(select from energy_assessments where id=previous) and exists(select from energy_assessments where id=successor));

create function public.moderate_assessment(a uuid,expected int,hide boolean,why text)
returns int language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare c uuid; prior assessment_moderation;
begin
 select d.community_id into c from discoveries d join energy_assessments e on e.photo_key=d.photo_key
 where e.id=a and founder_mfa(d.community_id) for update of d;
 if not found then raise exception 'unavailable'; end if;
 perform need_founder(c);
 select * into prior from assessment_moderation where assessment=a order by version desc limit 1;
 if prior.version=expected+1 and prior.hidden=hide and prior.reason=why and prior.actor=me() then return prior.version; end if;
 if expected is distinct from coalesce(prior.version,0) or hide is not distinct from coalesce(prior.hidden,false)
 then raise exception 'stale moderation'; end if;
 insert into assessment_moderation(assessment,version,community_id,hidden,reason,actor) values(a,expected+1,c,hide,why,me());
 insert into audit_log(community_id,actor,operation,entity,new_value,reason)
 values(c,me(),'moderate_assessment',a::text,jsonb_build_object('version',expected+1,'hidden',hide),why);
 return expected+1;
end $$;

create function public.answer_assessment(a uuid,body text)
returns void language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare d discoveries; recipient_id uuid; cfg assessment_policies;
begin
 select x.* into d from discoveries x join energy_assessments e on e.photo_key=x.photo_key
 where e.id=a and e.kind='question' and x.contributor=me() and is_active(x.community_id) for update of x;
 if not found or not visible_photo(d.photo_key) or jawl_assessment_private.hidden(a) then raise exception 'unavailable'; end if;
 if exists(select from assessment_answers where assessment=a and answer=body) then return; end if;
 select * into cfg from assessment_policies where community_id=d.community_id order by version desc limit 1;
 if cfg.questions is not true or exists(select from discovery_energy where discovery=d.id)
 or exists(select from assessment_answers where assessment=a) then raise exception 'question closed'; end if;
 insert into assessment_answers(assessment,answer) values(a,body);
 select assessor into recipient_id from energy_assessments where id=a;
 if cfg.notices and recipient_id<>me() then
  insert into notifications(community_id,recipient,kind) values(d.community_id,recipient_id,'assessmentAnswered');
 end if;
end $$;

create function public.revise_assessment(a uuid,request_id uuid,joules numeric,evidence jsonb)
returns uuid language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare prior energy_assessments; linked uuid;
begin
 select * into prior from energy_assessments where id=a and assessor=me() and kind='estimate';
 if not found then raise exception 'unavailable'; end if;
 -- Follow submit_assessment lock order. Never retrofit a link to an existing estimate.
 perform 1 from memberships where community_id=prior.community_id and profile_id=me() and status='active' for update;
 if not found then raise exception 'unavailable'; end if;
 perform 1 from discoveries where photo_key=prior.photo_key for update;
 if jawl_assessment_private.hidden(a) or jawl_assessment_private.hidden(request_id) then raise exception 'unavailable'; end if;
 select successor into linked from assessment_revisions where previous=a;
 if linked is not null and linked<>request_id then raise exception 'already revised'; end if;
 if linked is null and exists(select from energy_assessments where id=request_id) then raise exception 'conflicting request'; end if;
 perform submit_assessment(prior.community_id,prior.photo_key,request_id,'estimate',joules,evidence);
 if linked is null then insert into assessment_revisions values(a,request_id); end if;
 return request_id;
end $$;

-- decide_energy already locks the discovery. A concurrent moderation is serialized with it.
create function jawl_assessment_private.validate_sources() returns trigger language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
begin
 if exists(select from unnest(new.sources) source where jawl_assessment_private.hidden(source))
 then raise exception 'source unavailable'; end if;
 return new;
end $$;
create trigger current_sources before insert on public.discovery_energy for each row execute function jawl_assessment_private.validate_sources();
revoke all on function jawl_assessment_private.validate_sources(),public.moderate_assessment(uuid,int,boolean,text),
 public.answer_assessment(uuid,text),public.revise_assessment(uuid,uuid,numeric,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.moderate_assessment(uuid,int,boolean,text),
 public.answer_assessment(uuid,text),public.revise_assessment(uuid,uuid,numeric,jsonb) to authenticated;
insert into public.schema_migrations(version) values(45);
commit;
