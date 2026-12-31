begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,67))
 then raise exception 'Migration order error before 0068'; end if;
end $$;
lock table public.ledger in share row exclusive mode;

-- Where the jAwLs of a member came from. The ledger and the balances stay the only account:
-- a part never decides who may pay and never refuses a transfer.
-- entry: the ledger row that brought the part to its holder. origin: the credit it began with.
create table public.ledger_parts(
 id bigint generated always as identity primary key,
 asset_id uuid not null references public.assets,
 holder uuid not null references public.profiles,
 entry bigint not null references public.ledger,
 origin bigint references public.ledger,
 amount numeric not null check(amount>0),
 remaining numeric not null check(remaining>=0 and remaining<=amount)
);
create index ledger_parts_held on public.ledger_parts(asset_id,holder,id) where remaining>0;
create index ledger_parts_entry on public.ledger_parts(entry);
alter table public.ledger_parts enable row level security;
revoke all on public.ledger_parts from public,anon,authenticated,service_role;
revoke all on sequence public.ledger_parts_id_seq from public,anon,authenticated,service_role;

-- What reached a member first leaves first, and keeps its origin with the next holder.
create function public.track_parts(l public.ledger) returns void
language plpgsql set search_path=pg_catalog,public,pg_temp as $$
declare x ledger_parts; rest numeric:=l.amount; used numeric; own bigint;
begin
 if l.from_profile is null then
  insert into ledger_parts(asset_id,holder,entry,origin,amount,remaining) values(l.asset_id,l.to_profile,l.id,l.id,l.amount,l.amount);
  return;
 end if;
 -- A correction takes back the credit it corrects, as far as its holder still has it.
 if l.type='correction' then
  select c.id into own from ledger c where c.type='reward'
   and c.event_key in ('report:'||substr(l.event_key,19),'discovery:'||substr(l.event_key,19));
 end if;
 while rest>0 loop
  select * into x from ledger_parts where asset_id=l.asset_id and holder=l.from_profile and remaining>0
   order by coalesce(origin=own,false) desc,id limit 1 for update;
  exit when not found;
  used:=least(rest,x.remaining);
  update ledger_parts set remaining=remaining-used where id=x.id;
  if l.to_profile is not null then
   insert into ledger_parts(asset_id,holder,entry,origin,amount,remaining) values(l.asset_id,l.to_profile,l.id,x.origin,used,used);
  end if;
  rest:=rest-used;
 end loop;
 if rest>0 and l.to_profile is not null then
  insert into ledger_parts(asset_id,holder,entry,origin,amount,remaining) values(l.asset_id,l.to_profile,l.id,null,rest,rest);
 end if;
end $$;
create function public.record_parts() returns trigger
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 perform track_parts(new);
 return new;
end $$;
-- Existing rows in their order.
do $$ declare l public.ledger; begin
 for l in select * from public.ledger order by id loop perform public.track_parts(l); end loop;
end $$;
-- After ledger_apply, which locks both balances, and before ledger_settle, which may pay on.
create trigger ledger_record after insert on public.ledger for each row execute function public.record_parts();

-- The actions behind one transfer, by name. Never the report, its photo or its contributor.
create function public.transfer_sources(l bigint) returns jsonb
language sql stable set search_path=pg_catalog,public,pg_temp as $$
 select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('name',name,'discovery',case when free then true end,'amount',trim_scale(total)::text)) order by first)
 from (
  select a.definition->'name' name,coalesce(o.event_key like 'discovery:%',false) free,sum(p.amount) total,min(p.id) first
  from ledger_parts p left join ledger o on o.id=p.origin
  left join reports r on 'report:'||r.id=o.event_key
  left join action_versions a on a.community_id=r.community_id and a.action_id=r.action_id and a.version=r.version
  where p.entry=l group by 1,2) parts
 where name is not null or free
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
    ||case when l.type='transfer' then transfer_view(n,p)||jsonb_strip_nulls(jsonb_build_object('sources',transfer_sources(l.id))) else '{}' end||jsonb_strip_nulls(jsonb_build_object(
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

revoke execute on function public.track_parts(public.ledger),public.record_parts(),public.transfer_sources(bigint)
 from public,anon,authenticated,service_role;
insert into public.schema_migrations(version) values(68);
commit;
