begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,53))
 then raise exception 'Migration order error before 0054'; end if;
end $$;

-- A Founder session without the second factor must not move the Founder's
-- balance. Members are unaffected. Signature, grants and receipts are unchanged.
create or replace function public.transfer(c uuid,a uuid,recipient uuid,amt numeric,request_id uuid)
returns bigint language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare k text := 'transfer:'||me()||':'||request_id; r bigint; begin
 if not coalesce(is_active(c),false) then raise exception 'not allowed'; end if;
 if is_founder(c) then perform need_founder(c); end if;
 insert into ledger(community_id,asset_id,type,from_profile,to_profile,amount,event_key,authorized_by)
 values(c,a,'transfer',me(),recipient,amt,k,me()) on conflict(event_key) do nothing returning id into r;
 if r is null then select id into strict r from ledger where event_key=k and community_id=c and asset_id=a and to_profile=recipient and amount=amt; end if;
 return r; end $$;

insert into public.schema_migrations(version) values(54);
commit;
