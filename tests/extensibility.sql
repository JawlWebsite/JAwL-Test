begin;
\set c '''00000000-0000-0000-0000-000000000001'''
insert into branches(community_id,key,type,status) values(:c,'synthetic','fixture','active') returning id as b \gset
insert into assets(community_id,branch_id,symbol,transferable,governance_eligible)
 values(:c,:'b','TEST',false,false) returning id as a \gset
select id as member from profiles where username='user2' \gset
insert into ledger(community_id,asset_id,type,to_profile,amount,event_key)
 values(:c,:'a','reward',:'member',7,'test:1');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
set role authenticated;
select ok((select count(*)=2 from balances where profile_id=me()),'separate mock balances');
select ok((select branch_id=:'b' from assets where id=:'a'),'mock provenance');
select ok(spiral(:c)->>'issued'='10' and spiral(:c)->'energy'='{}','mock points never count as energy or JAwL');
select fails(format('select transfer(%L,%L,%L,1,gen_random_uuid(),''Thanks'')',:c,:'a',
 (select profile_id from find_recipient(:c,'user1'))));
select ok((select balance=7 from balances where asset_id=:'a'),'mock transfer disabled');
rollback;
