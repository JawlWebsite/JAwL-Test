\set c '''00000000-0000-0000-0000-000000000001'''
select photo_key as k from discoveries where id='42000000-0000-0000-0000-000000000005' \gset
select gen_random_uuid() as id, '{"formula":"2 x 5","measurements":"2 seconds","assumptions":"5 W","references":"fixture","comments":"<strong>text</strong>"}' as payload \gset
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000003"}';
select denied(format('select submit_assessment(%L,%L,gen_random_uuid(),''question'',null,''{}'')',:c,:'k'),'participation disabled');
select denied(format('select set_assessment_policy(%L,0,true,true,true,3)',:c),'founder with MFA required');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal2"}';
select set_assessment_policy(:c,0,false,true,true,3);
select denied(format('select submit_assessment(%L,%L,gen_random_uuid(),''estimate'',10,%L)',:c,:'k',:'payload'),'participation disabled');
select set_assessment_policy(:c,1,true,true,true,3);
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000003","session_id":null}';
select denied(format('select submit_assessment(%L,%L,gen_random_uuid(),''estimate'',10,%L)',:c,:'k',:'payload'),'active membership required');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000003"}';
select denied(format('select submit_assessment(%L,gen_random_uuid(),gen_random_uuid(),''estimate'',10,%L)',:c,:'payload'),'unavailable');
select denied(format('select submit_assessment(%L,%L,gen_random_uuid(),''question'',0,''{"question":"why"}'')',:c,:'k'),'invalid question');
select denied(format('select submit_assessment(%L,%L,gen_random_uuid(),''estimate'',10,%L)',:c,:'k',:'payload'::jsonb||'{"reward":100}'),'incomplete assessment');
select fails(format('select submit_assessment(%L,%L,gen_random_uuid(),''estimate'',-1,%L)',:c,:'k',:'payload'));
select submit_assessment(:c,:'k',:'id','estimate',10,:'payload');
select ok(submit_assessment(:c,:'k',:'id','estimate',10,:'payload')=:'id','retry assessment');
select denied(format('select submit_assessment(%L,%L,%L,''estimate'',20,%L)',:c,:'k',:'id',:'payload'),'conflicting request');
select submit_assessment(:c,:'k',gen_random_uuid(),'question',null,'{"question":"Meter reading?"}');
select fails('update energy_assessments set joules=0');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select ok((select count(*)=2 from notifications where kind in ('newAssessment','newQuestion')),'one notice per contributor event');
select ok((select count(*)=2 and count(joules)=1 from energy_assessments),'contributor sees request with unknown energy');
select submit_assessment(:c,:'k',gen_random_uuid(),'estimate',11,:'payload');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000003"}';
select ok((select count(*)=2 from energy_assessments),'no other member submissions exposed');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal1"}';
select ok(not exists(select from energy_assessments),'no general review without MFA');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal2"}';
select ok((select count(*)=3 from energy_assessments),'MFA reviewer can compare estimates');
reset role;
select ok((select count(*)=1 from ledger),'no assessment credits');
select denied('delete from energy_assessments','energy_assessments is append-only');
