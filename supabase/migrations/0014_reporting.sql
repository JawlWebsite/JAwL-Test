begin;
-- New private bucket only. A pre-existing bucket with this name needs review.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('jawl-proof','jawl-proof',false,5242880,array['image/jpeg']);

create table public.reports(
 id uuid primary key, community_id uuid not null, contributor uuid not null references public.profiles,
 action_id uuid not null, version int not null, inputs jsonb not null, estimate jsonb not null,
 description text not null check(length(description)<=1000),
 proof text unique not null, share_members boolean not null, share_guests boolean not null,
 status text not null default 'pending' check(status in ('pending','approved','rejected','clarify')),
 note text check(length(note)<=1000), reply text check(length(reply)<=1000),
 approved_j numeric, points numeric, reviewer uuid references public.profiles, reviewed_at timestamptz,
 photo_approved boolean not null default false, submitted_at timestamptz not null default now(),
 foreign key(community_id,action_id,version) references public.action_versions,
 foreign key(community_id,contributor) references public.memberships,
 check(not share_guests or share_members)
);
alter table public.reports enable row level security;
revoke all on public.reports from public,anon,authenticated,service_role;
grant select on public.reports to authenticated;
create policy review_access on public.reports for select using(
 (contributor=public.me() and public.is_active(community_id)) or public.founder_mfa(community_id));
create index review_queue on public.reports(community_id,status,submitted_at);
create index report_owner on public.reports(contributor,community_id);

-- Random object name, no user identifier. PostgREST report access alone
-- never grants an anonymous viewer access to the evidence.
create policy proof_upload on storage.objects for insert to authenticated with check(
 bucket_id='jawl-proof' and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.]jpg$'
 and owner_id=auth.uid()::text and public.is_active(split_part(name,'/',1)::uuid));
create policy proof_read on storage.objects for select to authenticated using(
 bucket_id='jawl-proof' and exists(select 1 from public.reports r where r.proof=storage.objects.name));

create function public.submit_report(c uuid,a uuid,v int,inputs jsonb,description text,
 request_id uuid,share_members boolean,share_guests boolean)
returns uuid language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare p uuid:=me(); path text:=c::text||'/'||request_id::text||'.jpg'; q jsonb;
begin
 if not is_active(c) then raise exception 'active member required'; end if;
 if exists(select 1 from reports r where r.id=request_id and r.community_id=c and r.contributor=p
  and r.action_id=a and r.version=v and r.inputs=submit_report.inputs and r.description=submit_report.description
  and r.share_members=submit_report.share_members and r.share_guests=submit_report.share_guests)
 then return request_id; end if;
 if not exists(select 1 from storage.objects where bucket_id='jawl-proof' and name=path
  and owner_id=auth.uid()::text and metadata->>'mimetype'='image/jpeg'
  and (metadata->>'size')::bigint between 1 and 5242880) then raise exception 'private proof required'; end if;
 q:=estimate_action(c,a,v,inputs);
 insert into reports(id,community_id,contributor,action_id,version,inputs,estimate,description,proof,share_members,share_guests)
 values(request_id,c,p,a,v,inputs,q,description,path,share_members,share_guests);
 return request_id;
end $$;

create function public.reply_report(report_id uuid,answer text) returns void language plpgsql
security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 update reports set reply=answer,status='pending' where id=report_id and contributor=me()
 and is_active(community_id) and status='clarify' and length(btrim(answer))>0;
 if not found then raise exception 'cannot reply'; end if;
end $$;

create function public.review_quote(report_id uuid,joules numeric) returns numeric
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r reports; d jsonb; approved numeric;
begin
 select * into strict r from reports where id=report_id;
 perform need_founder(r.community_id);
 select definition into strict d from action_versions where community_id=r.community_id and action_id=r.action_id and version=r.version;
 approved:=coalesce(joules,(r.estimate->>'joules')::numeric);
 if approved not between 0 and 1e18 or scale(approved)>100 then raise exception 'invalid energy'; end if;
 if r.contributor=me() then return 0; end if;
 return least(round(approved/(d->>'rate')::numeric,3),(d->>'cap')::numeric);
end $$;
revoke execute on function public.review_quote(uuid,numeric) from public,anon,authenticated,service_role;
grant execute on function public.review_quote(uuid,numeric) to authenticated;

create function public.review_report(report_id uuid,decision text,reason text,
 joules numeric,expected_points numeric,allow_photo boolean)
returns numeric language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r reports; d jsonb; amount numeric:=0; asset uuid; approved numeric;
begin
 select * into strict r from reports where id=report_id for update;
 perform need_founder(r.community_id);
 if r.status='approved' and decision='approved' then return r.points; end if;
 if r.status<>'pending' or decision not in ('approved','rejected','clarify') then raise exception 'invalid review'; end if;
 if decision='approved' then
  select definition into strict d from action_versions where community_id=r.community_id and action_id=r.action_id and version=r.version;
  if action_quote(d,r.inputs)<>r.estimate then raise exception 'snapshot mismatch'; end if;
  approved:=coalesce(joules,(r.estimate->>'joules')::numeric);
  if approved not between 0 and 1e18 or scale(approved)>100 then raise exception 'invalid energy'; end if;
  amount:=review_quote(report_id,approved);
  if amount is distinct from expected_points then raise exception 'confirm exact reward'; end if;
  if allow_photo and not r.share_members then raise exception 'missing photo consent'; end if;
  if amount>0 then
   select x.id into strict asset from assets x join branches b on b.id=x.branch_id
     where x.community_id=r.community_id and x.symbol='JAwL' and b.key='energy';
   insert into ledger(community_id,asset_id,type,to_profile,amount,event_key,policy_version,authorized_by)
   values(r.community_id,asset,'reward',r.contributor,amount,'report:'||r.id,r.version,me());
  end if;
 end if;
 if (decision<>'approved' or approved<>(r.estimate->>'joules')::numeric)
   and coalesce(length(btrim(reason)),0)=0 then raise exception 'reason required'; end if;
 update reports set status=decision,note=reason,approved_j=approved,points=amount,
 reviewer=me(),reviewed_at=now(),photo_approved=(decision='approved' and allow_photo)
 where id=r.id;
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value,reason)
 values(r.community_id,me(),'review_report',r.id::text,jsonb_build_object('status',r.status),
 jsonb_build_object('status',decision,'joules',approved,'points',amount,'version',r.version,'photo',allow_photo),reason);
 return amount;
end $$;

create function public.withdraw_photo(report_id uuid) returns void language plpgsql
security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 update reports set share_members=false,share_guests=false,photo_approved=false where id=report_id and contributor=me();
 if not found then raise exception 'cannot withdraw'; end if;
end $$;
revoke execute on function public.submit_report(uuid,uuid,int,jsonb,text,uuid,boolean,boolean),
 public.reply_report(uuid,text),public.review_report(uuid,text,text,numeric,numeric,boolean),
 public.withdraw_photo(uuid) from public,anon,authenticated,service_role;
grant execute on function public.submit_report(uuid,uuid,int,jsonb,text,uuid,boolean,boolean),
 public.reply_report(uuid,text),public.review_report(uuid,text,text,numeric,numeric,boolean),
 public.withdraw_photo(uuid) to authenticated;
insert into public.schema_migrations(version) values(14);
commit;
