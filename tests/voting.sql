begin;
\set c '''00000000-0000-0000-0000-000000000001'''
\set a '''00000000-0000-0000-0000-000000000003'''
update memberships set status='active' where profile_id=(select id from profiles where username='user3');
select id as recipient from profiles where username='user3' \gset
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000003"}';
select propose(:c,gen_random_uuid(),'Garden','Local','Plant','Shade',false) as p \gset
select propose(:c,:'p','Garden','Local','Plant','Shade',true);
select ok((select state='submitted' from proposals where id=:'p'),'zero balance member proposes');
select fails(format('select review_proposal(%L,''voting'',null)',:'p'));
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select review_proposal(:'p','voting',null);
select set_voting_policy(:c,1,'earned',5,90,90,false);
select ok((tally(:'p')->>'mine')::numeric=0,'no weight from founder role');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select transfer(:c,:a,:'recipient',10,gen_random_uuid());
select ok((tally(:'p')->>'mine')::numeric=10,'snapshot survives transfer');
select vote(:'p',false);
select vote(:'p',true);
select ok((tally(:'p')->>'participants')::int=1 and (tally(:'p')->>'yes')::numeric=10,'vote change replaces prior ballot');
select fails(format('select close_vote(%L)',:'p'));
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000003"}';
select fails(format('select vote(%L,true)',:'p'));
select fails('select * from ballots');
reset role;
select fails('update vote_weights set weight=99');
update proposals set deadline=now()-interval '1 minute' where id=:'p';
set role authenticated;
select close_vote(:'p');
select ok((select passed and policy=1 from proposals where id=:'p'),'closed under frozen policy');
select fails(format('select track_decision(%L,''planned'',null)',:'p'));
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select fails(format('select track_decision(%L,''infeasible'',null)',:'p'));
select track_decision(:'p','planned','reviewed');
rollback;
