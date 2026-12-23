-- Clean install only (tests/privileges.sh). Fixture helpers would fail the general rule.
do $$ declare bad text; begin
 select string_agg(p.oid::regprocedure::text,', ') into bad
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname in ('public','jawl_proof_private','jawl_assessment_private') and p.prokind in ('f','p')
 and not coalesce(p.proconfig @> array['search_path=pg_catalog, public, pg_temp'],false);
 if bad is not null then raise exception 'FAIL nonstandard search_path: %',bad; end if;
 raise notice 'PASS every application function pins pg_catalog, public, pg_temp';
end $$;
-- A temporary table must not hide the real ledger from the precision guard.
begin;
insert into auth.users(id,email) values('10000000-0000-0000-0000-000000000052','path@example.invalid');
insert into public.profiles(auth_user_id,username,display_name) values('10000000-0000-0000-0000-000000000052','path_test','Path test');
insert into public.memberships(community_id,profile_id,status)
 select '00000000-0000-0000-0000-000000000001',id,'active' from public.profiles where username='path_test';
insert into public.ledger(community_id,asset_id,type,to_profile,amount,event_key)
 select '00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000003','reward',id,1,'path-test'
 from public.profiles where username='path_test';
create temp table ledger(asset_id uuid);
do $$ declare message text; begin
 begin
  update public.assets set precision=2 where id='00000000-0000-0000-0000-000000000003';
 exception when others then message:=sqlerrm;
 end;
 if message is distinct from 'precision is fixed once used' then
  raise exception 'FAIL shadowed ledger, got %',coalesce(message,'no error'); end if;
 raise notice 'PASS temporary table cannot hide the ledger from guard_precision';
end $$;
rollback;
