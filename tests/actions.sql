begin;
\set c '''00000000-0000-0000-0000-000000000001'''
select gen_random_uuid() as id \gset
select '{"name":{"en":"Laundry","he":"כביסה"},"assumptions":"test","active":true,"boundary":"electricity","rate":1000,"cap":20000,
 "fields":[{"key":"cycles","label":{"en":"Cycles","he":"מחזורים"},"unit":"count","min":1,"max":10,"integer":true},
 {"key":"power","label":{"en":"Power","he":"הספק"},"unit":"kWh","min":0,"max":5,"integer":false}],
 "formula":["*","cycles",["*","power",3600000]]}'::jsonb as d, '{"cycles":2,"power":1.4}'::jsonb as i \gset
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
set role authenticated;
select preview_action(:c,:'d',:'i') as quote \gset
select ok((:'quote'::jsonb->>'joules')::numeric=10080000 and (:'quote'::jsonb->>'points')::numeric=10080,'multivariable preview');
select fails(format('select preview_action(%L,%L,%L)',:c,jsonb_set(:'d','{formula}',node::jsonb),:'i')) from
 (values ('["/",1,0]'),('["-",0,1]'),('["eval",1,2]'),('"missing"'),('1e20'),('null')) f(node);
select fails(format('select preview_action(%L,%L,%L)',:c,:'d',args)) from (values
 ('{}'),('{"cycles":1.1,"power":1}'),('{"cycles":11,"power":1}'),('{"cycles":1,"power":"1"}'),('{"cycles":1,"power":1,"extra":2}')) x(args);
select save_action(:c,:'id',0,:'d',:'i',false);
select fails(format('select save_action(%L,%L,0,%L,%L,true)',:c,:'id',:'d',:'i'));
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select ok(not exists(select 1 from action_versions),'private action draft');
select fails(format('select save_action(%L,%L,1,%L,%L,true)',:c,:'id',:'d',:'i'));
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select save_action(:c,:'id',1,:'d',:'i',true);
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select ok(estimate_action(:c,:'id',2,:'i')=:'quote'::jsonb,'published estimate matches preview');
select ok((estimate_action(:c,:'id',2,'{"cycles":10,"power":5}')->>'points')::numeric=20000,'reward cap');
reset role;
select fails('update action_versions set version=99');
\i tests/reports.sql
rollback;
