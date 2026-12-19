begin;
select id as q from energy_assessments where kind='question' and evidence->>'question'='Meter reading?' \gset
select id as a,evidence as e,gen_random_uuid() as fresh from energy_assessments where kind='estimate' and joules=10 \gset
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000003"}';
select denied(format('select answer_assessment(%L,''x'')',:'q'),'unavailable');
select denied(format('select moderate_assessment(%L,0,true,''x'')',:'q'),'unavailable');
select ok((select count(*)=1 from notifications where kind='assessmentAnswered'),'one notice after parallel replies');
select ok((select answer='2 kWh' from assessment_answers where assessment=:'q'),'asker reads reply');
select denied(format('select revise_assessment(%L,%L,20,%L)',:'a',:'fresh',:'e'),'daily assessment limit');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select denied(format('select revise_assessment(%L,%L,20,%L)',:'a',:'fresh',:'e'),'unavailable');
select denied(format('select answer_assessment(%L,''different'')',:'q'),'question closed');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal1"}';
select denied(format('select moderate_assessment(%L,0,true,''x'')',:'q'),'unavailable');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal2"}';
select set_assessment_policy('00000000-0000-0000-0000-000000000001',2,true,true,true,10);
select moderate_assessment(:'q',0,true,'safety');
select moderate_assessment(:'a',0,true,'review');
select ok(moderate_assessment(:'a',0,true,'review')=1,'moderation retry');
select denied('select test_approve()','source unavailable');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000003"}';
select ok(not exists(select from assessment_answers) and not exists(select from assessment_moderation)
 and not exists(select from energy_assessments where id=:'a'),'moderation removes access to content and staff reasons');
select denied(format('select revise_assessment(%L,%L,20,%L)',:'a',:'fresh',:'e'),'unavailable');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal2"}';
select moderate_assessment(:'a',1,false,'restored');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000003"}';
select revise_assessment(:'a',:'fresh',20,:'e');
select ok(revise_assessment(:'a',:'fresh',20,:'e')=:'fresh','replay keeps one revision');
select denied(format('select revise_assessment(%L,gen_random_uuid(),30,%L)',:'a',:'e'),'already revised');
select ok((select count(*)=1 from assessment_revisions) and (select joules=10 from energy_assessments where id=:'a'),'original preserved');
reset role;
select denied('delete from assessment_revisions','assessment_revisions is append-only');
select denied('delete from assessment_answers','assessment_answers is append-only');
select denied('delete from assessment_moderation','assessment_moderation is append-only');
rollback;
