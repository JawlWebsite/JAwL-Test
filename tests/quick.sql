-- Synthetic. Member 2 reports without a quantity, the Founder 7 enters it.
begin;
\set c '''00000000-0000-0000-0000-000000000001'''
\set boss '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}'''
\set boss1 '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal1"}'''
\set two '''{"sub":"10000000-0000-0000-0000-000000000002","aal":"aal2"}'''
\set a '''e3000000-0000-4000-8000-000000000001'''
update memberships set status='active' where community_id=:c and profile_id in
 (select id from profiles where auth_user_id::text='10000000-0000-0000-0000-000000000002');
select id as p2 from profiles where auth_user_id::text='10000000-0000-0000-0000-000000000002' \gset
select '{"name":{"en":"Ride","he":"רכיבה"},"assumptions":"test","active":true,"boundary":"electricity","rate":1000,"cap":100,"dailyCap":100,"weeklyCap":200,
 "photoChecks":["photoActivity"],
 "questions":[{"key":"q1","kind":"checkbox","required":true,"label":{"en":"Instead of driving","he":"במקום נסיעה"}}],
 "fields":[{"key":"x1","label":{"en":"Trips","he":"נסיעות"},"unit":"count","min":0,"max":1000,"integer":true}],
 "formula":["*","x1",1000]}'::jsonb as d \gset
create function pg_temp.quick(r uuid,v int default 1) returns uuid language sql as $$
 insert into storage.objects values('jawl-proof','00000000-0000-0000-0000-000000000001/'||r||'.jpg',auth.uid()::text,'{"mimetype":"image/jpeg","size":32}') on conflict do nothing;
 select submit_report('00000000-0000-0000-0000-000000000001','e3000000-0000-4000-8000-000000000001',v,null,'',r,true,false)$$;
\set r1 '''e3000000-0000-4000-8000-000000000011'''
\set r2 '''e3000000-0000-4000-8000-000000000012'''
\set r3 '''e3000000-0000-4000-8000-000000000013'''
set role authenticated;
set request.jwt.claims=:boss;
select save_action(:c,:a,0,:'d','{"x1":1,"q1":true}',true);
select set_trust(:c,:'p2',0,'{approve,issue,photo}');

-- Kept without an estimate, also for a member whose reports are decided at once.
set request.jwt.claims=:two;
select my_wallet(:c)->>'pending' as waiting \gset
select denied(format('select submit_report(%L,%L,1,null,'''',%L,true,false)',:c,:a,gen_random_uuid()),'private proof required');
select fails(format('select pg_temp.quick(%L,2)',gen_random_uuid()));
select pg_temp.quick(:r1);
select ok(pg_temp.quick(:r1)=:r1,'a repeated request returns the same report');
select ok((select status='pending' and estimate is null and points is null and approved_j is null and inputs='{}' and trust_version is null from reports where id=:r1),
 'no saving and no points are made up');
select ok((my_wallet(:c)->>'pending')=:'waiting','no waiting points are shown');
select fails(format('select evaluate_report(%L,''{"x1":5,"q1":true}'')',:r1));

-- Nothing is approved before the quantity, not even with corrected joules.
set request.jwt.claims=:boss;
select ok((founder_dashboard(:c)#>>'{counts,reviewQueue}')::int>=1,'the overview reads');
select fails(format('select review_report(%L,''approved'',null,null,%s,false)',:r1,x)) from (values ('null'),('0'),('5')) v(x);
select fails(format('select review_report(%L,''approved'',''x'',5000,5,false)',:r1));
select ok(not exists(select from ledger where event_key='report:'||:r1),'nothing was paid');
select denied(format('select credit_action(%L,%L,%L,1,''{"x1":5,"q1":true}'',''Seen'',%L,true,false,5)',:c,:'p2',:a,gen_random_uuid()),'similar report exists');
set request.jwt.claims=:boss1;
select denied(format('select evaluate_report(%L,''{"x1":5,"q1":true}'')',:r1),'unavailable');
set request.jwt.claims=:boss;
select fails(format('select evaluate_report(%L,%L)',:r1,x)) from (values ('{"q1":true}'),('{"x1":5}'),('{"x1":-1,"q1":true}'),(null)) v(x);

-- The Founder enters it, may correct it, and then decides as always.
select ok((evaluate_report(:r1,'{"x1":6,"q1":true}')->>'points')::numeric=6,'the same formula');
select ok((evaluate_report(:r1,'{"x1":5,"q1":true}')->>'points')::numeric=5,'corrected before the decision');
select ok((select count(*)=2 from audit_log where operation='evaluate_report' and entity=:r1),'every entry is audited');
select denied(format('select review_report(%L,''approved'',null,null,6,true)',:r1),'confirm exact reward');
select ok(review_report(:r1,'approved',null,null,5,true)=5,'approved with the exact sum');
select denied(format('select evaluate_report(%L,''{"x1":9,"q1":true}'')',:r1),'cannot evaluate');
select ok((select count(*)=1 and sum(amount)=5 from ledger where event_key='report:'||:r1),'paid once');

-- The limits still hold, a report may be refused without a quantity, and a member's
-- own quantity is not replaced.
set request.jwt.claims=:two;
select ok(pg_temp.quick(:r1)=:r1,'a late repeat after the decision is harmless');
select pg_temp.quick(:r2);
select pg_temp.quick(:r3);
set request.jwt.claims=:boss;
select evaluate_report(:r2,'{"x1":96,"q1":true}');
select denied(format('select review_report(%L,''approved'',null,null,96,false)',:r2),'daily reward limit');
select review_report(:r3,'rejected','Not visible',null,null,false);
select ok((select status='rejected' and estimate is null from reports where id=:r3),'refused without an estimate');
set request.jwt.claims=:two;
select gen_random_uuid() as own \gset
insert into storage.objects values('jawl-proof',:c||'/'||:'own'||'.jpg',auth.uid()::text,'{"mimetype":"image/jpeg","size":32}');
select submit_report(:c,:a,1,'{"x1":96,"q1":true,"_photoActivity":true}','',:'own',false,false);
set request.jwt.claims=:boss;
select denied(format('select evaluate_report(%L,''{"x1":1,"q1":true}'')',:'own'),'cannot evaluate');
rollback;
