\set c '''00000000-0000-0000-0000-000000000001'''
\set rid '''42000000-0000-0000-0000-000000000005'''
select photo_key as k from discoveries where id=:rid \gset
select ok((select count(*)=1 from ledger where event_key='discovery:'||:rid and amount=2.5
 and to_profile=(select contributor from discoveries where id=:rid)),'one discovery credit to original contributor');
select ok((select cardinality(sources)=2 from discovery_energy where discovery=:rid),'combined estimate identifiers preserved');
select ok((select count(*)=1 from audit_log where entity=:rid and operation='decide_energy'),'one decision audit');
select denied('update discovery_energy set points=0','discovery_energy is append-only');
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select ok((my_wallet(:c)->'savings'->>'electricity')::numeric=2500,'wallet savings counted once');
select ok((select count(*)=1 from jsonb_array_elements(spiral(:c)->'photos') i where i->>'key'=:'k'
 and i->>'assessment'='approved' and (i->>'joules')::numeric=2500 and (i->>'points')::numeric=2.5),'same photo now approved');
select denied(format('select submit_assessment(%L,%L,gen_random_uuid(),''question'',null,''{"question":"again"}'')',:c,:'k'),'energy already reviewed');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal2"}';
select ok((founder_dashboard(:c)->'counts'->>'approvedActions')::int=1,'dashboard counts once');
select denied(format('select decide_energy(%L,''rejected'',''changed'',''{}'',null,null,null,null,null)',:rid),'energy already reviewed');
select denied($$select decide_energy('41000000-0000-0000-0000-000000000001','approved','more','{}',
 '{"formula":"2 x 500","assumptions":"500 W","measurements":"2 s","references":"fixture"}',
 'electricity',1000,1,1)$$,'discovery reward limit');
select set_discovery_rewards(:c,1,500,10,'nearest',15,20);
select ok(test_approve()::numeric=2.5,'later policy does not reprice prior decision');
reset role;
select ok((select count(*)=2 from ledger),'failed approval leaves ledger intact');
