begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,49))
 then raise exception 'Migration order error before 0050'; end if;
end $$;

-- Only Studio config snapshots can be referenced. No generic payload or command.
create table public.config_schedule(
 id uuid primary key default gen_random_uuid(),
 community_id uuid not null,
 draft int not null,
 due_at timestamptz not null check(isfinite(due_at)),
 actor uuid not null references public.profiles,
 state text not null default 'pending' check(state in ('pending','cancelled','superseded','blocked','published')),
 created_at timestamptz not null default clock_timestamp(),
 foreign key(community_id,draft) references public.config_versions(community_id,version)
);
create unique index config_pending on public.config_schedule(community_id) where state='pending';
alter table public.config_schedule enable row level security;
revoke all on public.config_schedule from public,anon,authenticated,service_role;
grant select on public.config_schedule to authenticated;
create policy schedule_history on public.config_schedule for select to authenticated using(founder_mfa(community_id));

create function public.log_schedule() returns trigger
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 insert into audit_log(community_id,actor,operation,entity,new_value)
 values(new.community_id,case when new.state in ('cancelled','superseded') then me() else new.actor end,
 'config_schedule_'||new.state,new.id::text,jsonb_build_object('draft',new.draft,'due_at',new.due_at));
 return new;
end $$;
create trigger schedule_audit after insert or update on public.config_schedule
 for each row execute function public.log_schedule();

create function public.protect_schedule() returns trigger
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 if tg_op='INSERT' then
  update config_schedule set state='superseded' where community_id=new.community_id and state='pending';
 elsif old.state='draft' and exists(select from config_schedule where community_id=old.community_id and draft=old.version)
 then raise exception 'scheduled draft is immutable'; end if;
 return null;
end $$;
create trigger protect_schedule after insert or update or delete on public.config_versions
 for each row execute function public.protect_schedule();

create function public.schedule_config(c uuid,expected int,due_at timestamptz) returns uuid
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare v config_versions; job uuid; ready boolean;
begin
 perform need_founder(c);
 perform 1 from communities where id=c for update;
 select * into v from config_versions where community_id=c order by version desc limit 1;
 if not found or v.version is distinct from expected or v.state<>'draft'
 then raise exception 'configuration changed, reload'; end if;
 if due_at is null or not isfinite(due_at) or due_at<=clock_timestamp() then raise exception 'invalid publication time'; end if;
 perform check_settings(c,v.data);
 if to_regclass('cron.job') is not null then
  execute $q$select exists(select from cron.job where jobname='jawl-studio' and active
    and database=current_database() and username=current_user and schedule='* * * * *'
    and command='select public.publish_due_configs()')$q$ into ready;
 end if;
 if ready is not true then raise exception 'publication timer unavailable'; end if;
 insert into config_schedule(community_id,draft,due_at,actor) values(c,expected,due_at,me()) returning id into job;
 return job;
end $$;

create function public.cancel_config(c uuid,job uuid) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 perform need_founder(c);
 perform 1 from communities where id=c for update;
 update config_schedule set state='cancelled' where community_id=c and id=job and state='pending';
 if not found then raise exception 'configuration changed, reload'; end if;
end $$;

-- Owner-only minute job. Serialize with immediate publication, draft saves and cancellation.
create function public.publish_due_configs() returns void
language plpgsql set search_path=pg_catalog,public,pg_temp as $$
declare j config_schedule; v config_versions; prior int;
begin
 for j in select * from config_schedule where state='pending' and due_at<=statement_timestamp() order by community_id loop
  perform 1 from communities where id=j.community_id for update;
  perform 1 from config_schedule where id=j.id and state='pending' for update;
  if not found then continue; end if;
  select * into strict v from config_versions where community_id=j.community_id order by version desc limit 1;
  if v.version<>j.draft or v.state<>'draft' then
   update config_schedule set state='superseded' where id=j.id;
   continue;
  end if;
  perform 1 from memberships where community_id=j.community_id and profile_id=j.actor and role='founder' and status='active' for share;
  if not found then
   update config_schedule set state='blocked' where id=j.id;
   continue;
  end if;
  begin
   perform check_settings(j.community_id,v.data);
  exception when raise_exception then
   update config_schedule set state='blocked' where id=j.id;
   continue;
  end;
  update config_schedule set state='published' where id=j.id;
  update config_versions set state='retired' where community_id=j.community_id and state='published' returning version into prior;
  insert into config_versions(community_id,version,state,data,effective_at,created_by)
  values(j.community_id,j.draft+1,'published',v.data,clock_timestamp(),j.actor);
  insert into audit_log(community_id,actor,operation,entity,old_value,new_value,reason)
  values(j.community_id,j.actor,'publish_config',(j.draft+1)::text,jsonb_build_object('version',prior),
    jsonb_build_object('version',j.draft+1,'schedule',j.id),'Scheduled Studio publication');
 end loop;
end $$;
revoke execute on function public.log_schedule(),public.protect_schedule(),public.publish_due_configs(),
 public.schedule_config(uuid,int,timestamptz),public.cancel_config(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.schedule_config(uuid,int,timestamptz),public.cancel_config(uuid,uuid) to authenticated;
insert into public.schema_migrations(version) values(50);
commit;
