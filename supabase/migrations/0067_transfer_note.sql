begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,66))
 then raise exception 'Migration order error before 0067'; end if;
end $$;

-- What the sender wrote or showed with a transfer. The ledger row itself never changes.
-- Transfers made before this migration have no row here.
create table public.transfer_notes(
 transfer bigint primary key references public.ledger,
 reason text check(length(reason)<=200 and reason ~ '[^[:space:]]'),
 photo text unique references public.proof_claims,
 removed_at timestamptz,
 check(reason is not null or photo is not null),
 check(removed_at is null or photo is not null)
);
alter table public.transfer_notes enable row level security;
revoke all on public.transfer_notes from public,anon,authenticated,service_role;

-- The sender, the recipient and the Founder, until the sender removes the photo.
create function public.transfer_photo(path text) returns boolean
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select exists(select from transfer_notes n join ledger l on l.id=n.transfer
  where n.photo=path and n.removed_at is null
   and ((me() in (l.from_profile,l.to_profile) and is_active(l.community_id)) or founder_mfa(l.community_id)))
$$;
create policy transfer_photo on storage.objects for select to authenticated using(
 bucket_id='jawl-proof' and public.transfer_photo(name));

-- The older form had no place for a reason, so it goes.
drop function public.transfer(uuid,uuid,uuid,numeric,uuid);
create function public.transfer(c uuid,a uuid,recipient uuid,amt numeric,request_id uuid,
 reason text default null,with_photo boolean default false)
returns bigint language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare k text:='transfer:'||me()||':'||request_id; r bigint;
 words text:=nullif(btrim(reason,E' \t\r\n'),'');
 path text:=case when with_photo then c::text||'/'||request_id::text||'.jpg' end;
begin
 if not coalesce(is_active(c),false) then raise exception 'not allowed'; end if;
 if is_founder(c) then perform need_founder(c); end if;
 if words is null and path is null then raise exception 'reason or photo required'; end if;
 if length(words)>200 then raise exception 'reason too long'; end if;
 insert into ledger(community_id,asset_id,type,from_profile,to_profile,amount,event_key,authorized_by)
 values(c,a,'transfer',me(),recipient,amt,k,me()) on conflict(event_key) do nothing returning id into r;
 if r is null then
  -- The same request again, after a lost answer.
  select l.id into strict r from ledger l join transfer_notes n on n.transfer=l.id
   where l.event_key=k and l.community_id=c and l.asset_id=a and l.to_profile=recipient and l.amount=amt
    and n.reason is not distinct from words and n.photo is not distinct from path;
  return r;
 end if;
 -- The same check and the same single use as evidence. A refused photo cancels the transfer.
 if path is not null then insert into proof_claims(proof,photo_key,event_id) values(path,gen_random_uuid(),request_id); end if;
 insert into transfer_notes(transfer,reason,photo) values(r,words,path);
 return r;
end $$;

create function public.remove_transfer_photo(p bigint) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 update transfer_notes n set removed_at=coalesce(n.removed_at,now()) from ledger l
  where n.transfer=p and l.id=p and n.photo is not null and l.from_profile=me() and is_active(l.community_id);
 if not found then raise exception 'unavailable'; end if;
end $$;

create or replace function public.my_wallet(c uuid,before_id bigint default null)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare p uuid:=me(); holdings jsonb; activity jsonb; savings jsonb; waiting numeric;
begin
 if not is_active(c) then raise exception 'membership required'; end if;
 select jsonb_agg(jsonb_build_object('id',a.id,'symbol',a.symbol,'precision',a.precision,
  'transferable',a.transferable and a.status='active' and b.status='active',
  'balance',coalesce(x.balance,0)::text,'earned',net_earned(a.id,p)::text,
  'eligible',a.governance_eligible and a.status='active' and b.status='active') order by a.symbol)
 into holdings from assets a join branches b on a.branch_id=b.id
 left join balances x on x.asset_id=a.id and x.profile_id=p where a.community_id=c;
 select jsonb_agg(row_data order by seq desc) into activity from (
  select l.id seq,jsonb_build_object('id',l.id::text,'symbol',a.symbol,'type',l.type,
    'incoming',l.to_profile=p,'amount',l.amount::text,'created_at',l.created_at)
    ||jsonb_strip_nulls(jsonb_build_object('reason',n.reason,'photo',case when n.removed_at is null then n.photo end,
     'counterparty',case when l.type='transfer' then (select jsonb_build_object('he',q.display_name,'en',q.display_name)
      from profiles q where q.id=case when l.to_profile=p then l.from_profile else l.to_profile end) end)) row_data
  from ledger l join assets a on a.id=l.asset_id left join transfer_notes n on n.transfer=l.id where l.community_id=c and p in (l.from_profile,l.to_profile)
    and (before_id is null or l.id<before_id) order by l.id desc limit 25) page;
 select jsonb_object_agg(boundary,total::text) into savings from (
  select boundary,sum(joules) total from verified_energy where contributor=p and community_id=c group by 1) totals;
 select sum((estimate->>'points')::numeric) into waiting from reports
 where contributor=p and community_id=c and (status='pending' or 'issue'=any(awaiting)) and not is_founder(c);
 return jsonb_build_object('assets',coalesce(holdings,'[]'),'activity',coalesce(activity,'[]'),
  'savings',coalesce(savings,'{}'),'pending',coalesce(waiting,0)::text);
end $$;

revoke execute on function public.transfer_photo(text),public.remove_transfer_photo(bigint),
 public.transfer(uuid,uuid,uuid,numeric,uuid,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.transfer_photo(text),public.remove_transfer_photo(bigint),
 public.transfer(uuid,uuid,uuid,numeric,uuid,text,boolean) to authenticated;
insert into public.schema_migrations(version) values(67);
commit;
