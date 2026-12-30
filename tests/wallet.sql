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
update profiles set display_name='יעל רימון' where username='user3';
set role authenticated;
select ok((select count(*)=1 from find_recipient(:c,'רימון')),'partial display name finds active peer');
select ok(not exists(select 1 from find_recipient(:c,'us')),'short fragment reveals no peers');
select profile_id as recipient from find_recipient(:c,' USER3 ') \gset
select transfer(:c,:a,:'recipient',1.001,:'request','Thanks') as receipt \gset
select ok(transfer(:c,:a,:'recipient',1.001,:'request','Thanks')=:receipt,'transfer returns original receipt');
select fails(format('select transfer(%L,%L,%L,1,%L,''Thanks'')',:c,:a,:'recipient',:'request'));
select ok((my_wallet(:c)#>>'{assets,0,balance}')='8.999','exact decimal debit');
select ok(my_wallet(:c)#>>'{activity,0,incoming}'='false','sender history');
select ok(my_wallet(:c,:receipt)#>>'{activity,0,type}'='reward','history cursor');
reset role;
insert into profiles(username,display_name)
 select 'garden'||i,'גן קהילתי '||i from generate_series(1,6) i;
insert into memberships(community_id,profile_id,status)
 select :c,id,'active' from profiles where username like 'garden%';
set role authenticated;
select ok((select count(*)=5 from find_recipient(:c,'garden')),'recipient search returns at most five active peers');
select ok(not exists(select 1 from find_recipient(:c,'garden%')),'search metacharacters are literal');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000003"}';
select ok(my_wallet(:c)#>>'{assets,0,balance}'='1.001','recipient balance');
select ok(my_wallet(:c)#>>'{assets,0,earned}'='0' and my_wallet(:c)->'savings'='{}','transfers do not count as earnings or energy');
do $$ begin
 for i in 1..20 loop
  perform 1 from find_recipient('00000000-0000-0000-0000-000000000001','user');
 end loop;
end $$;
select denied(format('select * from find_recipient(%L,%L)',:c,'user'),'recipient search limit');
select fails('select * from recipient_search_windows');
set request.jwt.claims='{}';
select denied(format('select * from find_recipient(%L,%L)',:c,'user'),'membership required');
select fails(format('select my_wallet(%L)',:c));
reset role;
select ok((select queries=20 from recipient_search_windows where window_kind='minute'
 and searcher=:'p3'),'search quota is atomic and private');
update recipient_search_windows set queries=100
 where community_id=:c and searcher=:'p2' and window_kind='day';
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select denied(format('select * from find_recipient(%L,%L)',:c,'user3'),'recipient search limit');
rollback;
