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
select ok(not rate_ok(repeat('a',129),1,60),'reject unbounded key');
select ok(not has_table_privilege('authenticated','rate_slots','select'),'private rate counters');
rollback;
