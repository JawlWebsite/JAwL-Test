begin;
\set c '''00000000-0000-0000-0000-000000000001'''
-- Load the exact definitions bundled into the action editor.
\set templates `cat src/energy/templates.json`
create temporary table examples as
 select key, value->'sample' as sample,
 (value-'sample')||'{"active":true,"rate":1000,"cap":10000,"assumptions":"Local fixture"}' as d,
 gen_random_uuid() as id
 from jsonb_each(:'templates'::jsonb);
grant select on examples to authenticated;
select ok(count(*)=7,'seven visual templates') from examples;
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select ok((preview_action(:c,d,sample)->>'joules')::numeric=expected, 'template preview '||key)
 from examples left join (values
 ('quantityCoeff',5040000),('energyDifference',1800000),('travelDifference',3000000),
 ('powerHours',360000),('powerMinutes',90000),('kilowattHours',5040000),('multiPower',216000)
 ) q(key,expected) using(key);
select fails(format('select preview_action(%L,%L,%L)',:c,d,'{"x1":1,"x2":2}'))
 from examples where key='energyDifference';
create temporary table previews as select id,preview_action(:c,d,sample) as quote from examples;
select save_action(:c,id,0,d,sample,true) from examples;
\ir dimensions.sql
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select ok(estimate_action(:c,id,1,sample)=quote,'member template quote '||key) from examples join previews using(id);
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select save_action(:c,id,1,jsonb_set(jsonb_set(d,'{formula,2}','4000000'),'{rate}','2000'),sample,true)
 from examples where key='quantityCoeff';
select ok((select count(*)=2 from action_versions where action_id=id)
 and (select definition=d from action_versions where action_id=id and version=1),'original coefficient and conversion policy preserved')
 from examples where key='quantityCoeff';
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select ok(estimate_action(:c,id,2,sample) @> '{"joules":"4000000","boundary":"electricity"}'
 and (estimate_action(:c,id,2,sample)->>'points')::numeric=4000,'new coefficient uses global rate despite inline rate')
 from examples where key='quantityCoeff';
rollback;
