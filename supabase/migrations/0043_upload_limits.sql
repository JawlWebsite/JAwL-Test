begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,42))
 then raise exception 'Migration order error before 0043'; end if;
end $$;

-- Count accepted Storage inserts, including uploads never attached to a report.
create table public.upload_limits(
 community_id uuid references public.communities, version int not null,
 daily int not null check(daily between 1 and 1000),
 primary key(community_id,version)
);
create table public.upload_usage(
 community_id uuid references public.communities, account uuid, day_utc date, used int not null,
 primary key(community_id,account,day_utc)
);
alter table public.upload_limits enable row level security;
alter table public.upload_usage enable row level security;
revoke all on public.upload_usage,public.upload_limits from public,anon,authenticated,service_role;
grant select on public.upload_limits to authenticated;
create policy active_limits on public.upload_limits for select to authenticated using(is_active(community_id));
create trigger fixed_limits before update or delete or truncate on public.upload_limits
 for each statement execute function public.forbid_change();

create function public.set_upload_limit(c uuid,expected int,daily int)
returns int language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare v int;
begin
 perform need_founder(c);
 perform 1 from communities where id=c for update;
 select coalesce(max(version),0) into v from upload_limits where community_id=c;
 if expected is distinct from v then raise exception 'stale policy'; end if;
 insert into upload_limits values(c,v+1,daily);
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value)
 values(c,me(),'upload_limit',c::text,to_jsonb(v),to_jsonb(v+1));
 return v+1;
end $$;

-- A policy-only helper, outside the exposed public API. The counter and
-- Storage insert share a transaction, including rollback on failed uploads.
create schema jawl_proof_private;
revoke all on schema jawl_proof_private from public,anon,authenticated,service_role;
create function jawl_proof_private.admit(path text,owner_key text)
returns boolean language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare c uuid; ceiling int;
begin
 if auth.uid() is null or owner_key is distinct from auth.uid()::text then return false; end if;
 c:=split_part(path,'/',1)::uuid;
 if is_active(c) is not true then return false; end if;
 select daily into ceiling from upload_limits where community_id=c order by version desc limit 1;
 insert into upload_usage as u values(c,auth.uid(),(statement_timestamp() at time zone 'UTC')::date,1)
 on conflict(community_id,account,day_utc) do update set used=u.used+1
 where u.used<coalesce(ceiling,50);
 return found;
end $$;
revoke all on function jawl_proof_private.admit(text,text) from public,anon,authenticated,service_role;
grant execute on function jawl_proof_private.admit(text,text) to authenticated;
create policy proof_quota on storage.objects as restrictive for insert to authenticated
 with check(case when bucket_id='jawl-proof' then jawl_proof_private.admit(name,owner_id) else true end);

revoke all on function public.set_upload_limit(uuid,int,int) from public,anon,authenticated,service_role;
grant execute on function public.set_upload_limit(uuid,int,int) to authenticated;
insert into public.schema_migrations(version) values(43);
commit;
