begin;
\set c '''00000000-0000-0000-0000-000000000001'''
select gen_random_uuid() as id,gen_random_uuid() as proof,
 '{"name":{"en":"Example","he":"דוגמה"},"assumptions":"fixture","active":true,"boundary":"transport","rate":1000,"cap":20000,
 "fields":[{"key":"x1","label":{"en":"Distance","he":"מרחק"},"unit":"km","min":1,"max":10,"integer":true}],
 "references":"Synthetic study 2025, table 2",
 "coefficients":[{"key":"@1","label":{"en":"Car","he":"רכב"},"unit":"J/km","value":2000000,"source":"Fixture A"},
 {"key":"@2","label":{"en":"Bus","he":"אוטובוס"},"unit":"J/km","value":800000,"source":"Fixture B"}],
 "formula":["*","x1",["-","@1","@2"]]}'::jsonb as d, '{"x1":10}'::jsonb as sample \gset
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select ok((preview_action(:c,:'d',:'sample')->>'joules')::numeric=12000000,'named car and bus coefficients');
\ir conditions.sql
select denied(format('select preview_action(%L,%L,%L)',:c,jsonb_set(:'d','{coefficients,1,unit}','"J/h"'),:'sample'),'incompatible formula units');
select denied(format('select preview_action(%L,%L,%L)',:c,jsonb_set(:'d','{fields,0,unit}','"min"'),:'sample'),'formula must yield joules');
select denied(format('select preview_action(%L,%L,%L)',:c,v,:'sample'),reason) from (values
 (:'d'::jsonb#-'{coefficients,1}','missing coefficient'),
 (:'d'::jsonb#-'{coefficients,0,source}','invalid coefficient'),
 (jsonb_set(:'d','{coefficients,1,key}','"@1"'),'invalid coefficient'),
 (jsonb_set(:'d','{coefficients,1,label,en}','" Car "'),'invalid coefficient'),
 (jsonb_set(:'d','{coefficients,0,value}','"1"'),'invalid coefficient'),
 (jsonb_set(:'d','{coefficients,0,value}','1e19'),'invalid coefficient'),
 (jsonb_set(:'d','{coefficients,0,unit}','" "'),'invalid coefficient'),
 (jsonb_set(:'d','{references}','null'),'invalid references'),
 (jsonb_set(:'d','{coefficients}','{}'),'invalid calculation sources')
) x(v,reason);
select save_action(:c,:'id',0,:'d',:'sample',true);
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select denied(format('select estimate_action(%L,%L,1,%L)',:c,:'id','{"x1":10,"@1":9000000}'),'unexpected input');
insert into storage.objects values('jawl-proof',:c||'/'||:'proof'||'.jpg',auth.uid()::text,'{"mimetype":"image/jpeg","size":32}');
select submit_report(:c,:'id',1,:'sample','fixture',:'proof',false,false);
select gen_random_uuid() as again,gen_random_uuid() as different \gset
insert into storage.objects select 'jawl-proof',:c||'/'||id||'.jpg',auth.uid()::text,'{"mimetype":"image/jpeg","size":32}' from (values (:'again'),(:'different')) t(id);
select submit_report(:c,:'id',1,:'sample','second',:'again',false,false);
select submit_report(:c,:'id',1,'{"x1":8}','third',:'different',false,false);
select denied(format('select report_matches(%L,array[%L]::uuid[])',:c,:'proof'),'founder with MFA required');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal1"}';
select denied(format('select report_matches(%L,array[%L]::uuid[])',:c,:'proof'),'founder with MFA required');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select ok(report_matches(:c,array[:'proof',:'different']::uuid[])=jsonb_build_object(:'proof',1),'duplicate count ignores different measurements');
select review_report(:'again','rejected','duplicate',null,null,false);
select ok(report_matches(:c,array[:'proof']::uuid[])='{}','rejected reports no longer warn');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select save_action(:c,:'id',1,jsonb_set(jsonb_set(:'d','{coefficients,1,value}','900000'),'{coefficients,1,source}','"Revised"'),:'sample',true);
select ok((estimate_action(:c,:'id',2,:'sample')->>'points')::numeric=11000,'updated coefficient only affects new version');
select ok(review_report(:'proof','approved',null,null,12000,false)=12000,'approval uses pinned coefficient');
select ok((select definition#>>'{coefficients,1,source}'='Fixture B' and definition->>'references'='Synthetic study 2025, table 2'
 from reports join action_versions using(community_id,action_id,version) where id=:'proof'),'pinned citation retained');
\i tests/corrections.sql
rollback;
