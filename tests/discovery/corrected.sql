\set c '''00000000-0000-0000-0000-000000000001'''
\set rid '''42000000-0000-0000-0000-000000000005'''
select ok((select count(*)=1 and min(amount)=1.25 and min(policy_version)=1 from ledger
 where event_key='reward-correction:'||:rid and type='correction' and from_profile=(select contributor from discoveries where id=:rid)),'one debit at original policy');
select ok((select count(*)=1 from audit_log where operation='correct_reward' and entity=:rid and reason='fixture'),'one reasoned discovery debit audit');
select ok((select points=2.5 and joules=2500 from discovery_energy where discovery=:rid),'original determination frozen');
select ok((select net_earned(l.asset_id,to_profile)=prior.earned-1.25 and b.balance=prior.balance-1.25 from ledger l join balances b on b.asset_id=l.asset_id and b.profile_id=l.to_profile cross join before_debit prior where event_key='discovery:'||:rid),'net earned and balance reflect only the debit');
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal2"}';
select denied(format('select correct_reward(%L,2.5,1,''fixture'')',:rid),'reward already corrected');
select denied(format('select correct_reward(%L,2.5,1.25,''changed'')',:rid),'reward already corrected');
select ok(exists(select from jsonb_array_elements(reward_history(:c)) row_item where row_item->>'report'=:rid
 and (row_item->>'corrected')::numeric=1.25 and (row_item->>'points')::numeric=2.5),'history shows both amounts');
reset role;
