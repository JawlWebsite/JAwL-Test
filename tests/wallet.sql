begin;
\set c '''00000000-0000-0000-0000-000000000001'''
\set a '''00000000-0000-0000-0000-000000000003'''
select gen_random_uuid() as request \gset
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select ok((my_wallet(:c)#>>'{assets,0,balance}')::numeric=10,'personal balance');
select ok(not exists(select 1 from find_recipient(:c,'user2')),'recipient excludes sender');
select ok(not exists(select 1 from find_recipient(:c,'other9')),'recipient excludes other community');
select ok(not exists(select 1 from find_recipient(:c,'user3')),'recipient excludes pending');
reset role;
update memberships set status='active' where profile_id=(select id from profiles where username='user3');
set role authenticated;
select profile_id as recipient from find_recipient(:c,' USER3 ') \gset
select transfer(:c,:a,:'recipient',1.001,:'request') as receipt \gset
select ok(transfer(:c,:a,:'recipient',1.001,:'request')=:receipt,'transfer returns original receipt');
select fails(format('select transfer(%L,%L,%L,1,%L)',:c,:a,:'recipient',:'request'));
select ok((my_wallet(:c)#>>'{assets,0,balance}')='8.999','exact decimal debit');
select ok(my_wallet(:c)#>>'{activity,0,incoming}'='false','sender history');
select ok(my_wallet(:c,:receipt)#>>'{activity,0,type}'='reward','history cursor');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000003"}';
select ok(my_wallet(:c)#>>'{assets,0,balance}'='1.001','recipient balance');
select ok(my_wallet(:c)#>>'{assets,0,earned}'='0' and my_wallet(:c)->'savings'='{}','transfers do not count as earnings or energy');
set request.jwt.claims='{}';
select fails(format('select my_wallet(%L)',:c));
rollback;
