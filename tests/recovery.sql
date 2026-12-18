begin;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal1"}';
set role authenticated;
select fails('select revoke_recovery_codes()');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select new_recovery_codes as rc from new_recovery_codes() limit 1 \gset
select revoke_recovery_codes();
select ok(exists(select 1 from notifications where kind='codesRotated') and exists(select 1 from notifications where kind='codesRevoked') and not exists(select 1 from notifications where kind='loginReplaced'),'private code notices');
reset role;
select ok(use_recovery_code('user2',:'rc') is null,'manual revocation blocks recovery');
set role authenticated; set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
do $$ declare n int:=0; begin
 loop n:=n+1;
  begin perform count(*) from new_recovery_codes();
  exception when others then if sqlerrm='try later' then exit; else raise; end if; end;
  if n>20 then raise exception 'FAIL no rotation limit'; end if;
 end loop;
 raise notice 'PASS code rotation limited after % rotations, exact reason',n; end $$;
select revoke_recovery_codes();
select ok(true,'revocation is still allowed at the rotation limit');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000003"}';
select ok(not exists(select 1 from notifications where kind in('codesRotated','codesRevoked','codeRedeemed','loginReplaced')),'other members never see recovery notices');
reset role;
select ok(not rate_ok(repeat('a',129),1,60),'reject unbounded key');
select ok(not has_table_privilege('authenticated','rate_slots','select'),'private rate counters');
rollback;
