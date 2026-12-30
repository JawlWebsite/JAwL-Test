-- Uses the original 12,000 credit in the sources.sql transaction.
select me() as founder \gset
select ok(reward_history(:c)#>>'{0,report}'=:'proof','founder sees the original receipt');
select set_voting_policy(:c,1,'earned',5,20,50,true);
select propose(:c,gen_random_uuid(),'Before','Local','Plant','Shade',true) as first_vote \gset
select review_proposal(:'first_vote','voting',null);
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002","aal":"aal2"}';
select me() as member,(my_wallet(:c)#>>'{assets,0,earned}')::numeric as gross \gset
select denied(format('select correct_reward(%L,12000,0,''x'')',:'proof'),'unavailable');
select denied(format('select reward_history(%L)',:c),'founder with MFA required');
select transfer(:c,'00000000-0000-0000-0000-000000000003',:'founder',20,gen_random_uuid(),'Thanks');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal1"}';
select denied(format('select correct_reward(%L,12000,0,''x'')',:'proof'),'unavailable');
select denied(format('select reward_history(%L)',:c),'founder with MFA required');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select denied(format('select correct_reward(%L,12000,0,''x'')',:'proof'),'insufficient balance');
select denied(format('select correct_reward(%L,12000,%L,''x'')',:'proof',v),'invalid reward correction')
 from (values ('-1'),('12001'),('12000'),('NaN'),('Infinity'),('1.0001')) x(v);
select denied(format('select correct_reward(%L,12000,1,'' '')',:'proof'),'invalid reward correction');
select denied(format('select correct_reward(%L,11999,1,''x'')',:'proof'),'invalid reward correction');
select correct_reward(:'proof',12000,11000.125,'mistaken reward') as receipt \gset
select ok(correct_reward(:'proof',12000,11000.125,'mistaken reward')=:'receipt','replayed correction returns same receipt');
select denied(format('select correct_reward(%L,12000,1,''x'')',:'proof'),'reward already corrected');
select ok(reward_history(:c)#>>'{0,corrected}'='11000.125','corrected receipt exact decimal');
select ok((select count(*)=1 from audit_log where operation='correct_reward' and entity=:'proof' and reason='mistaken reward'),'one reasoned audit record');
select ok((select points=12000 and approved_j=12000000 from reports where id=:'proof'),'correction never rewrites approved history');
select propose(:c,gen_random_uuid(),'After','Local','Plant','Shade',true) as next_vote \gset
select review_proposal(:'next_vote','voting',null);
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002","aal":"aal2"}';
select ok((my_wallet(:c)#>>'{assets,0,earned}')::numeric=:gross-999.875,'net earned excludes corrected points and ignores transfers');
select ok((tally(:'first_vote')->>'mine')::numeric=:gross and (tally(:'next_vote')->>'mine')::numeric=:gross-999.875,'only new earned votes reflect correction');
select ok((select count(*)=1 from notifications where kind='rewardCorrected'),'member notified of correction');
