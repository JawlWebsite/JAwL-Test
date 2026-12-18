set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002","aal":"aal2"}';
select denied(format('select correct_reward(%L,2.5,1,''fixture'')',:rid),'unavailable');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal1"}';
select denied(format('select correct_reward(%L,2.5,1,''fixture'')',:rid),'unavailable');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal2"}';
select ok(exists(select from jsonb_array_elements(reward_history(:c)) row_item where row_item->>'report'=:rid
 and row_item->'action'->>'en'='Open discovery' and row_item->>'version'='1' and row_item->>'corrected' is null),'discovery listed under historical terms');
select denied(format('select correct_reward(%L,2.5,%L,''fixture'')',:rid,v),'invalid reward correction')
 from unnest(array[-1,0.0001,2.5,10]) v;
select denied(format('select correct_reward(%L,3,1,''fixture'')',:rid),'invalid reward correction');
select denied(format('select correct_reward(%L,2.5,1,'' '')',:rid),'invalid reward correction');
reset role;
create table before_debit as select net_earned(l.asset_id,to_profile) earned, b.balance
 from ledger l join balances b on b.asset_id=l.asset_id and b.profile_id=l.to_profile where event_key='discovery:'||:rid;
