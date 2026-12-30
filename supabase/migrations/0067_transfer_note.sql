begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,66))
 then raise exception 'Migration order error before 0067'; end if;
end $$;

-- What the sender asked for, with a reason, a photo or both. The ledger alone moves balances.
-- open: promised on condition, nothing has moved yet. Earlier transfers have no row here.
create table public.transfers(
 id uuid primary key,
 community_id uuid not null,
 asset_id uuid not null,
 sender uuid not null,
 recipient uuid not null,
 amount numeric not null check(amount>0 and amount<=1000000000),
 reason text check(length(reason)<=200 and reason ~ '[^[:space:]]'),
 photo text unique references public.proof_claims deferrable initially deferred,
 photo_key uuid unique,
 share_members boolean not null,
 shown boolean,
 removed_at timestamptz,
 state text not null check(state in ('open','paid','cancelled')),
 payer uuid references public.profiles,
 ledger bigint unique references public.ledger,
 submitted_at timestamptz not null default clock_timestamp(),
 closed_at timestamptz,
 check(sender<>recipient),
 check(reason is not null or photo is not null),
 check((photo is null)=(photo_key is null)),
 check(photo is not null or (not share_members and removed_at is null)),
 check(share_members or shown is null),
 check((state='paid')=(payer is not null) and (state='open')=(closed_at is null)),
 foreign key(community_id,sender) references public.memberships,
 foreign key(community_id,recipient) references public.memberships,
 foreign key(asset_id,community_id) references public.assets(id,community_id)
);
create index transfers_open on public.transfers(asset_id,sender,submitted_at,id) where state='open';
create index transfers_recipient on public.transfers(recipient,community_id) where state='open';
create index transfers_photos on public.transfers(community_id,submitted_at,id) where share_members and shown is null;
alter table public.transfers enable row level security;
revoke all on public.transfers from public,anon,authenticated,service_role;
grant select on public.transfers to authenticated;
-- Members read their own through my_wallet and shared photos through spiral, without names.
create policy transfers_founder on public.transfers for select to authenticated using(founder_mfa(community_id));

-- Members only. The Founder checks the photo and the reason first.
create function public.transfer_shared(k uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select exists(select from transfers n join memberships m on m.profile_id=n.sender and m.community_id=n.community_id
  where n.photo_key=k and n.share_members and n.shown and n.removed_at is null and n.state<>'cancelled' and m.status='active'
   and not exists(select from safety_requests where target=k and decision='hidden'))
$$;
-- The private file: the sender, the recipient and the Founder, until the sender removes the photo.
create function public.transfer_photo(path text) returns boolean
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select exists(select from transfers n where n.photo=path and n.removed_at is null
  and ((me() in (n.sender,n.recipient) and is_active(n.community_id)) or founder_mfa(n.community_id)))
$$;
create policy transfer_photo on storage.objects for select to authenticated using(
 bucket_id='jawl-proof' and public.transfer_photo(name));

-- The only place that turns a request into a ledger row. The key allows one payment.
create function public.pay_transfer(p uuid,by uuid) returns bigint
language plpgsql set search_path=pg_catalog,public,pg_temp as $$
declare n transfers; r bigint;
begin
 update transfers set state='paid',payer=by,closed_at=now() where id=p and state='open' returning * into n;
 if not found then raise exception 'transfer closed'; end if;
 insert into ledger(community_id,asset_id,type,from_profile,to_profile,amount,event_key,authorized_by)
 values(n.community_id,n.asset_id,'transfer',by,n.recipient,n.amount,'transfer:'||n.sender||':'||n.id,by) returning id into r;
 update transfers set ledger=r where id=p;
 return r;
end $$;

-- The older form had no place for a reason, so it goes.
drop function public.transfer(uuid,uuid,uuid,numeric,uuid);
-- Returns the receipt, or null when the transfer waits for a balance.
create function public.transfer(c uuid,a uuid,recipient uuid,amt numeric,request_id uuid,
 reason text default null,with_photo boolean default false,share boolean default false,conditional boolean default false)
returns bigint language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare n transfers; holds numeric; most constant int:=3;
 words text:=nullif(btrim(reason,E' \t\r\n'),'');
 path text:=case when with_photo then c::text||'/'||request_id::text||'.jpg' end;
begin
 if not coalesce(is_active(c),false) then raise exception 'not allowed'; end if;
 if is_founder(c) then perform need_founder(c); end if;
 if words is null and path is null then raise exception 'reason or photo required'; end if;
 if length(words)>200 then raise exception 'reason too long'; end if;
 insert into transfers(id,community_id,asset_id,sender,recipient,amount,reason,photo,photo_key,share_members,shown,state)
 values(request_id,c,a,me(),transfer.recipient,amt,words,path,case when path is not null then gen_random_uuid() end,
  path is not null and share is true,case when path is not null and share and is_founder(c) then true end,'open')
 on conflict(id) do nothing returning * into n;
 if not found then
  -- The same request again, after a lost answer.
  select * into n from transfers x where x.id=request_id;
  if (n.community_id,n.asset_id,n.sender,n.recipient,n.amount,n.reason,n.photo) is distinct from (c,a,me(),transfer.recipient,amt,words,path)
  then raise exception 'request already used'; end if;
  return n.ledger;
 end if;
 -- The same check and the same single use as evidence. A refused photo cancels the transfer.
 if path is not null then insert into proof_claims(proof,photo_key,event_id) values(path,n.photo_key,request_id); end if;
 if conditional then
  insert into balances values(c,a,me(),0) on conflict do nothing;
  select balance into holds from balances where asset_id=a and profile_id=me() for update;
  if holds<amt then
   perform 1 from assets x join branches b on b.id=x.branch_id where x.id=a and x.community_id=c and x.transferable
    and x.status='active' and b.status='active' and amt=round(amt,x.precision);
   if not found then raise exception 'invalid entry'; end if;
   perform 1 from memberships where community_id=c and profile_id=transfer.recipient and status='active';
   if not found then raise exception 'not an active member of this community'; end if;
   if (select count(*) from transfers x where x.community_id=c and x.sender=me() and x.state='open')>most
   then raise exception 'open transfer limit'; end if;
   return null;
  end if;
 end if;
 return pay_transfer(request_id,me());
end $$;

-- A promise is kept as soon as its sender holds enough, the oldest first and each one whole.
-- A promise that cannot be paid now stays open and never stops the credit that arrived.
create function public.settle_transfers() returns trigger
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare n transfers;
begin
 loop
  select * into n from transfers where asset_id=new.asset_id and sender=new.to_profile and state='open'
   order by submitted_at,id limit 1 for update skip locked;
  exit when not found or n.amount>(select balance from balances where asset_id=new.asset_id and profile_id=new.to_profile);
  begin
   perform pay_transfer(n.id,n.sender);
   insert into notifications(community_id,recipient,kind) values(n.community_id,n.sender,'pledgePaid');
  exception when others then exit;
  end;
 end loop;
 return new;
end $$;
-- After ledger_apply, which moves the balance. Triggers run by name.
create trigger ledger_settle after insert on public.ledger for each row when (new.to_profile is not null)
 execute function public.settle_transfers();

-- The sender, or any other member who sees the photo in the Spiral, pays an open transfer.
create function public.pay_pledge(p uuid) returns bigint
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare n transfers; r bigint;
begin
 select * into n from transfers where (id=p and sender=me()) or (photo_key=p and visible_photo(photo_key)) for update;
 if not found or is_active(n.community_id) is not true or n.recipient=me() then raise exception 'unavailable'; end if;
 if n.state='paid' and n.payer=me() then return n.ledger; end if;
 if n.state<>'open' then raise exception 'transfer closed'; end if;
 if is_founder(n.community_id) then perform need_founder(n.community_id); end if;
 r:=pay_transfer(n.id,me());
 if n.sender<>me() then insert into notifications(community_id,recipient,kind) values(n.community_id,n.sender,'pledgePaid'); end if;
 return r;
end $$;
create function public.cancel_pledge(p uuid) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 update transfers set state='cancelled',closed_at=now() where id=p and sender=me() and state='open' and is_active(community_id);
 if not found then raise exception 'transfer closed'; end if;
end $$;
create function public.remove_transfer_photo(p uuid) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 update transfers set removed_at=coalesce(removed_at,now()) where id=p and photo is not null and sender=me() and is_active(community_id);
 if not found then raise exception 'unavailable'; end if;
end $$;
create function public.review_transfer_photo(p uuid,approve boolean) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare n transfers;
begin
 select * into n from transfers where id=p for update;
 perform need_founder(n.community_id);
 if approve is null or not n.share_members or n.shown is not null or n.removed_at is not null or n.state='cancelled'
 then raise exception 'invalid review'; end if;
 update transfers set shown=approve where id=p;
 insert into audit_log(community_id,actor,operation,entity,new_value)
 values(n.community_id,me(),'review_transfer_photo',p::text,jsonb_build_object('shown',approve));
end $$;

create function public.member_name(p uuid) returns jsonb
language sql stable set search_path=pg_catalog,public,pg_temp as $$
 select jsonb_build_object('he',display_name,'en',display_name) from profiles where id=p
$$;
-- What one side sees. A member who paid for someone else learns neither name.
create function public.transfer_view(n public.transfers,p uuid) returns jsonb
language sql stable set search_path=pg_catalog,public,pg_temp as $$
 select case when n.id is null then '{}'::jsonb else jsonb_strip_nulls(jsonb_build_object('transfer',n.id,'reason',n.reason,
  'photo',case when n.removed_at is null and p in (n.sender,n.recipient) then n.photo end,
  'counterparty',case p when n.sender then member_name(n.recipient) when n.recipient then member_name(n.sender) end,
  'paidFor',case when n.payer=p and n.sender<>p then true end,
  'spiral',case when p=n.sender and n.share_members and n.removed_at is null and n.state<>'cancelled'
   then case n.shown when true then 'shown' when false then 'declined' else 'waiting' end end)) end
$$;
create or replace function public.my_wallet(c uuid,before_id bigint default null)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare p uuid:=me(); promises jsonb; holdings jsonb; activity jsonb; savings jsonb; waiting numeric;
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
    ||case when l.type='transfer' then transfer_view(n,p) else '{}' end||jsonb_strip_nulls(jsonb_build_object(
     'counterparty',case when l.type='transfer' and n.id is null then member_name(case when l.to_profile=p then l.from_profile else l.to_profile end) end)) row_data
  from ledger l join assets a on a.id=l.asset_id left join transfers n on n.ledger=l.id where l.community_id=c and p in (l.from_profile,l.to_profile)
    and (before_id is null or l.id<before_id) order by l.id desc limit 25) page;
 -- Open promises of both sides, and those another member paid for the caller.
 select jsonb_agg(row_data order by at desc) into promises from (
  select n.submitted_at at,jsonb_build_object('id',n.id,'symbol',a.symbol,'incoming',n.recipient=p,'amount',n.amount::text,
    'created_at',n.submitted_at,'state',n.state)||transfer_view(n,p) row_data
  from transfers n join assets a on a.id=n.asset_id where n.community_id=c
   and ((n.state='open' and p in (n.sender,n.recipient)) or (n.state='paid' and n.sender=p and n.payer<>p))
  order by n.submitted_at desc limit 25) list;
 select jsonb_object_agg(boundary,total::text) into savings from (
  select boundary,sum(joules) total from verified_energy where contributor=p and community_id=c group by 1) totals;
 select sum((estimate->>'points')::numeric) into waiting from reports
 where contributor=p and community_id=c and (status='pending' or 'issue'=any(awaiting)) and not is_founder(c);
 return jsonb_build_object('assets',coalesce(holdings,'[]'),'activity',coalesce(activity,'[]'),'promises',coalesce(promises,'[]'),
  'savings',coalesce(savings,'{}'),'pending',coalesce(waiting,0)::text);
end $$;

CREATE OR REPLACE FUNCTION public.visible_photo(k uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
 select exists(select 1 from reports r join memberships m on m.profile_id=r.contributor and m.community_id=r.community_id
 where r.photo_key=k and r.status='approved' and r.photo_approved and r.share_members and m.status='active'
 and (r.share_guests or is_active(r.community_id)))
 or exists(select from discoveries where photo_key=k and discovery_shared(k)
    and (share_guests or is_active(community_id)))
 or exists(select from transfers where photo_key=k and transfer_shared(k) and is_active(community_id))
$function$;

CREATE OR REPLACE FUNCTION public.photo_path(k uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
 select proof from reports where photo_key=k and status='approved' and photo_approved and share_members
 union all select proof from discoveries where photo_key=k and discovery_shared(k)
 union all select photo from transfers where photo_key=k and transfer_shared(k)
$function$;

CREATE OR REPLACE FUNCTION public.spiral(c uuid, after_key uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare member boolean:=is_active(c); photos jsonb; totals jsonb;
begin
 select jsonb_agg(item order by photo_key) into photos from (
   select r.photo_key,jsonb_build_object('key',r.photo_key) ||
   case when member then jsonb_build_object('name',case when r.named then p.display_name end,'action',a.definition->'name',
    'submitted',r.submitted_at,'joules',r.approved_j::text,'points',r.points::text,
    'quantities',(select jsonb_object_agg(f->>'key',r.inputs->(f->>'key'))
       from jsonb_array_elements(a.definition->'fields') f),'fields',a.definition->'fields')
   else '{}'::jsonb end item
   from reports r join profiles p on p.id=r.contributor
   join action_versions a on a.community_id=c and a.action_id=r.action_id and a.version=r.version
   where r.community_id=c and (after_key is null or r.photo_key>after_key)
   and visible_photo(r.photo_key)
   union all
   select d.photo_key,jsonb_build_object('key',d.photo_key) ||
    case when member then jsonb_build_object('name',p.display_name,'submitted',d.submitted_at,
      'assessment',coalesce(e.outcome,'pending'),'joules',e.joules::text,'points',e.points::text) else '{}'::jsonb end
   from discoveries d join profiles p on p.id=d.contributor left join discovery_energy e on e.discovery=d.id
   where d.community_id=c and (after_key is null or d.photo_key>after_key)
     and visible_photo(d.photo_key)
   union all
   select n.photo_key,jsonb_build_object('key',n.photo_key,'transfer',true,'submitted',n.submitted_at,'reason',n.reason,
     'conditional',n.state='open','amount',case when n.state='open' then n.amount::text end,'mine',me() in (n.sender,n.recipient))
   from transfers n where member and n.community_id=c and (after_key is null or n.photo_key>after_key)
     and visible_photo(n.photo_key)
   order by photo_key limit 24
 ) page;
 select jsonb_object_agg(boundary,saved::text) into totals from
 (select boundary,sum(joules) saved from verified_energy where community_id=c group by 1) by_boundary;
 return jsonb_build_object('photos',coalesce(photos,'[]'),'energy',coalesce(totals,'{}'),
  'members',(select count(*) from memberships where community_id=c and status='active'),
  'actions',(select count(*) from verified_energy where community_id=c),
  'issued',(select coalesce(sum(l.amount),0)::text from ledger l join assets a on a.id=l.asset_id
    where l.community_id=c and l.type='reward' and a.symbol='JAwL'));
end $function$;

-- A member can report a photo of a transfer too.
CREATE OR REPLACE FUNCTION public.ask_review(c uuid, category text, photo uuid, explanation text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
begin
 if not exists(select 1 from memberships where community_id=c and profile_id=me())
 or (category<>'deletion' and not is_active(c))
 or (category='photo')<>(photo is not null)
 or (photo is not null and (not visible_photo(photo) or not exists(
     select 1 from reports where photo_key=photo and community_id=c union all select 1 from discoveries where photo_key=photo and community_id=c
     union all select 1 from transfers n where n.photo_key=ask_review.photo and n.community_id=c)))
 then raise exception 'invalid request'; end if;
 if (select count(*) from safety_requests where requester=me() and created_at>now()-interval '1 hour')>=10
 then raise exception 'too many requests'; end if;
 insert into safety_requests(community_id,requester,kind,target,details) values(c,me(),category,photo,explanation);
 insert into notifications(community_id,recipient,kind)
 select c,profile_id,'newConcern' from memberships where community_id=c and role='founder';
end $function$;

revoke execute on function public.transfer_shared(uuid),public.transfer_photo(text),public.pay_transfer(uuid,uuid),
 public.settle_transfers(),public.member_name(uuid),public.transfer_view(public.transfers,uuid),
 public.transfer(uuid,uuid,uuid,numeric,uuid,text,boolean,boolean,boolean),public.pay_pledge(uuid),public.cancel_pledge(uuid),
 public.remove_transfer_photo(uuid),public.review_transfer_photo(uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.transfer_photo(text),
 public.transfer(uuid,uuid,uuid,numeric,uuid,text,boolean,boolean,boolean),public.pay_pledge(uuid),public.cancel_pledge(uuid),
 public.remove_transfer_photo(uuid),public.review_transfer_photo(uuid,boolean) to authenticated;
insert into public.schema_migrations(version) values(67);
commit;
