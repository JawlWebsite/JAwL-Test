begin;
-- Exact username lookup only. No email, login ID or recipient balance.
create function public.find_recipient(c uuid,username_query text)
returns table(profile_id uuid,username text,display_name text)
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select p.id,p.username,p.display_name from profiles p join memberships m on m.profile_id=p.id
 where is_active(c) and m.community_id=c and m.status='active' and p.id<>me()
 and lower(p.username)=lower(btrim(username_query))
$$;

-- Preserve exact numeric representations over JSON. Page history by ledger ID.
create function public.my_wallet(c uuid,before_id bigint default null)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare p uuid:=me(); holdings jsonb; activity jsonb; savings jsonb; waiting numeric;
begin
 if not is_active(c) then raise exception 'membership required'; end if;
 select jsonb_agg(jsonb_build_object('id',a.id,'symbol',a.symbol,'precision',a.precision,
  'transferable',a.transferable and a.status='active' and b.status='active',
  'balance',coalesce(x.balance,0)::text,'earned',coalesce((
     select sum(l.amount) from ledger l where l.asset_id=a.id and l.type='reward' and l.to_profile=p),0)::text,
  'eligible',a.governance_eligible and a.status='active' and b.status='active') order by a.symbol)
 into holdings from assets a join branches b on a.branch_id=b.id
 left join balances x on x.asset_id=a.id and x.profile_id=p where a.community_id=c;
 select jsonb_agg(row_data order by seq desc) into activity from (
  select l.id seq,jsonb_build_object('id',l.id::text,'symbol',a.symbol,'type',l.type,
    'incoming',l.to_profile=p,'amount',l.amount::text,'created_at',l.created_at) row_data
  from ledger l join assets a on a.id=l.asset_id where l.community_id=c and p in (l.from_profile,l.to_profile)
    and (before_id is null or l.id<before_id) order by l.id desc limit 25) page;
 select jsonb_object_agg(boundary,total::text) into savings from (
  select estimate->>'boundary' boundary,sum(approved_j) total from reports
  where contributor=p and community_id=c and status='approved' group by 1) totals;
 select sum((estimate->>'points')::numeric) into waiting from reports
 where contributor=p and community_id=c and status='pending' and not is_founder(c);
 return jsonb_build_object('assets',coalesce(holdings,'[]'),'activity',coalesce(activity,'[]'),
  'savings',coalesce(savings,'{}'),'pending',coalesce(waiting,0)::text);
end $$;
revoke execute on function public.my_wallet(uuid,bigint),public.find_recipient(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.my_wallet(uuid,bigint),public.find_recipient(uuid,text) to authenticated;
insert into public.schema_migrations(version) values(15);
commit;
