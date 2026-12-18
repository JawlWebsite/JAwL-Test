begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,36))
 then raise exception 'Migration order error before 0037'; end if;
end $$;

-- One proof and routing key across both paths. Backfill without editing reports.
create table public.proof_claims(
 proof text primary key, photo_key uuid not null unique, event_id uuid not null unique
);
alter table public.proof_claims enable row level security;
revoke all on public.proof_claims from public,anon,authenticated,service_role;
lock table public.reports in share row exclusive mode;
insert into public.proof_claims select proof,photo_key,id from public.reports;

create table public.discovery_policies(
 community_id uuid references public.communities, version int not null check(version>0),
 enabled boolean not null, daily_limit int not null check(daily_limit between 1 and 1000),
 primary key(community_id,version)
);
create table public.discoveries(
 id uuid primary key, community_id uuid not null, contributor uuid not null,
 policy int not null, submitted_at timestamptz not null default now(),
 photo_key uuid not null unique default gen_random_uuid(), proof text not null unique,
 description text not null check(length(description) between 1 and 2000 and description ~ '[^[:space:]]'),
 details jsonb not null default '{}' check (
   jsonb_typeof(details)='object' and details-array['title','quantity','unit','joules','explanation']='{}'
   and (not details?'title' or (jsonb_typeof(details->'title')='string' and length(details->>'title') between 1 and 120))
   and (not details?'explanation' or (jsonb_typeof(details->'explanation')='string' and length(details->>'explanation') between 1 and 2000))
   and (details?'quantity')=(details?'unit')
   and (not details?'quantity' or (jsonb_typeof(details->'quantity')='number'
     and (details->>'quantity')::numeric between 0 and 1e18
     and jsonb_typeof(details->'unit')='string' and length(btrim(details->>'unit')) between 1 and 60))
   and (not details?'joules' or (jsonb_typeof(details->'joules')='number' and (details->>'joules')::numeric between 0 and 1e18))
   and length(details::text)<=10000
 ),
 share_members boolean not null default false, share_guests boolean not null default false,
 check(not share_guests or share_members),
 foreign key(community_id,contributor) references public.memberships,
 foreign key(community_id,policy) references public.discovery_policies
);
create index discovery_daily on public.discoveries(community_id,contributor,submitted_at);
alter table public.discovery_policies enable row level security;
alter table public.discoveries enable row level security;
revoke all on public.discovery_policies,public.discoveries from public,anon,authenticated,service_role;
grant select on public.discovery_policies,public.discoveries to authenticated;
create policy discovery_config on public.discovery_policies for select to authenticated using(is_active(community_id));
create policy discovery_private on public.discoveries for select to authenticated using(
 (contributor=me() and is_active(community_id)) or founder_mfa(community_id));
create policy discovery_proof on storage.objects for select to authenticated using(
 bucket_id='jawl-proof' and exists(select 1 from public.discoveries d where d.proof=storage.objects.name));

create function public.claim_proof() returns trigger language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
begin
 insert into proof_claims values(new.proof,new.photo_key,new.id);
 return new;
end $$;
revoke execute on function public.claim_proof() from public,anon,authenticated,service_role;
create trigger catalog_claim after insert on public.reports for each row execute function public.claim_proof();
create trigger discovery_claim after insert on public.discoveries for each row execute function public.claim_proof();
create trigger fixed_proofs before update or delete or truncate on public.proof_claims
 for each statement execute function public.forbid_change();
create trigger fixed_discovery before update or delete or truncate on public.discoveries
 for each statement execute function public.forbid_change();
create trigger fixed_policy before update or delete or truncate on public.discovery_policies
 for each statement execute function public.forbid_change();

create function public.set_discovery_policy(c uuid,expected int,enabled boolean,daily_limit int)
returns int language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare v int;
begin
 perform need_founder(c);
 perform 1 from communities where id=c for update;
 select coalesce(max(version),0) into v from discovery_policies where community_id=c;
 if expected is distinct from v then raise exception 'stale policy'; end if;
 insert into discovery_policies values(c,v+1,enabled,daily_limit);
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value)
 values(c,me(),'discovery_policy',c::text,to_jsonb(v),to_jsonb(v+1));
 return v+1;
end $$;

create function public.submit_discovery(c uuid,request_id uuid,description text,
 share_members boolean default false,share_guests boolean default false, details jsonb default '{}')
returns uuid language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare p uuid:=me(); prior discoveries; cfg discovery_policies;
 path text:=c::text||'/'||request_id::text||'.jpg';
 start_day timestamptz:=date_trunc('day',now(),'UTC');
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'unsupported isolation'; end if;
 perform 1 from memberships where community_id=c and profile_id=p and status='active' for update;
 if not found or me() is distinct from p then raise exception 'active membership required'; end if;
 select * into prior from discoveries where id=request_id;
 if found then
  if prior.community_id=c and prior.contributor=p and prior.description=description and prior.details=details
    and prior.share_members=share_members and prior.share_guests=share_guests then return request_id; end if;
  raise exception 'conflicting request';
 end if;
 select * into cfg from discovery_policies where community_id=c order by version desc limit 1;
 if not found or not cfg.enabled then raise exception 'discovery disabled'; end if;
 if (select count(*) from discoveries where community_id=c and contributor=p
     and submitted_at>=start_day and submitted_at<start_day+interval '24 hours')>=cfg.daily_limit
 then raise exception 'daily discovery limit'; end if;
 if not exists(select 1 from storage.objects where bucket_id='jawl-proof' and name=path
   and owner_id=auth.uid()::text and metadata->>'mimetype'='image/jpeg'
   and (metadata->>'size')::bigint between 1 and 5242880) then raise exception 'private proof required'; end if;
 insert into discoveries(id,community_id,contributor,policy,proof,description,details,share_members,share_guests)
 values(request_id,c,p,cfg.version,path,description,details,share_members,share_guests);
 return request_id;
end $$;
revoke all on function public.set_discovery_policy(uuid,int,boolean,int),
 public.submit_discovery(uuid,uuid,text,boolean,boolean,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.set_discovery_policy(uuid,int,boolean,int),
 public.submit_discovery(uuid,uuid,text,boolean,boolean,jsonb) to authenticated;

-- Original consent is immutable. Withdrawal always overrides both audiences.
create table public.discovery_withdrawals(
 discovery uuid primary key references public.discoveries, withdrawn_at timestamptz not null default now()
);
alter table public.discovery_withdrawals enable row level security;
revoke all on public.discovery_withdrawals from public,anon,authenticated,service_role;
grant select on public.discovery_withdrawals to authenticated;
create policy discovery_withdrawn on public.discovery_withdrawals for select to authenticated
 using(exists(select 1 from public.discoveries d where d.id=discovery));
create trigger fixed_withdrawal before update or delete or truncate on public.discovery_withdrawals
 for each statement execute function public.forbid_change();
create function public.withdraw_discovery(event_id uuid) returns void language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
begin
 perform 1 from discoveries where id=event_id and contributor=me() for update;
 if not found then raise exception 'unavailable'; end if;
 insert into discovery_withdrawals(discovery) values(event_id) on conflict do nothing;
end $$;
revoke all on function public.withdraw_discovery(uuid) from public,anon,authenticated,service_role;
grant execute on function public.withdraw_discovery(uuid) to authenticated;
insert into public.schema_migrations(version) values(37);
commit;
