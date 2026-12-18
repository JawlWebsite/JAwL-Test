begin;
\set c '''00000000-0000-0000-0000-000000000001'''
select gen_random_uuid() as id,gen_random_uuid() as proof,
 '{"name":{"en":"Example","he":"דוגמה"},"assumptions":"fixture","active":true,"boundary":"electricity","rate":1000,"cap":20000,
 "guide":{"category":{"en":"Home","he":"בית"},"evidence":{"en":"Rack","he":"מתקן"},"position":4,"icon":"🌱"},
 "fields":[{"key":"x1","label":{"en":"Cycles","he":"מחזורים"},"unit":"count","min":1,"max":10,"integer":true}],
 "formula":["*","x1",1000],"questions":[
 {"key":"q1","kind":"text","required":false,"label":{"en":"Private detail","he":"פרט"}},
 {"key":"q2","kind":"checkbox","required":true,"label":{"en":"Verified","he":"אושר"}},
 {"key":"q3","kind":"dropdown","required":true,"label":{"en":"Site","he":"אתר"},
 "options":[{"en":"Home","he":"בית"},{"en":"Work","he":"עבודה"}]}]}'::jsonb as d,
 '{"x1":2,"q2":true,"q3":"0"}'::jsonb as sample,
 '{"x1":2,"q1":"private fixture","q2":true,"q3":"1"}'::jsonb as answers \gset
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select '{"label":{"en":"Pair","he":"זוג"},"factor":2}'::jsonb as pair \gset
select ok(preview_action(:c,jsonb_set(:'d','{fields,0,entryUnit}',:'pair'),:'answers')=preview_action(:c,:'d',:'answers'),'entry unit metadata never multiplies canonical inputs twice');
select denied(format('select preview_action(%L,%L,%L)',:c,jsonb_set(:'d','{fields,0,entryUnit}',v),:'answers'),'invalid entry unit')
 from (values ('null'::jsonb),(:'pair'::jsonb-'factor'),(:'pair'::jsonb||'{"factor":0}'),(:'pair'::jsonb||'{"factor":"2"}'),
 (:'pair'::jsonb||'{"factor":1e12}'),(:'pair'::jsonb||'{"other":1}'),(:'pair'::jsonb#-'{label,he}'),
 (jsonb_set(:'pair','{label,en}','" kWh "'))) x(v);
select (:'d'::jsonb || '{"defaults":{"x1":3}}') as prefilled \gset
select ok(preview_action(:c,:'prefilled',:'answers')=preview_action(:c,:'d',:'answers'),'entered value overrides default');
select denied(format('select preview_action(%L,%L,%L)',:c,:'prefilled',:'answers'::jsonb-'x1'),'invalid field or input');
select denied(format('select preview_action(%L,%L,%L)',:c,jsonb_set(:'d','{defaults}',v),:'answers'),'invalid default')
from (values ('null'::jsonb),('[]'),('{"q1":1}'),('{"x1":0}'),('{"x1":11}'),('{"x1":1.5}'),('{"x1":"2"}'),('{"x1":null}')) x(v);
select ok(preview_action(:c,:'d',:'sample')=preview_action(:c,:'d',:'answers'),'questions never change reward');
select denied(format('select preview_action(%L,%L,%L)',:c,:'d',input),reason) from (values
 (:'answers'::jsonb-'q2','missing answer'),
 (jsonb_set(:'answers','{q2}','false'),'invalid checkbox'),
 (jsonb_set(:'answers','{q1}','null'),'invalid text'),
 (jsonb_set(:'answers','{q1}',to_jsonb(repeat('a',501))),'invalid text'),
 (jsonb_set(:'answers','{q3}','1'),'invalid choice'),
 (jsonb_set(:'answers','{q3}','"2"'),'invalid choice'),
 (:'answers'::jsonb||'{"extra":"x"}','unexpected input')
) x(input,reason);
select denied(format('select preview_action(%L,%L,%L)',:c,definition,:'answers'),reason) from (values
 (jsonb_set(:'d','{guide,icon}','"url(hidden)"'),'invalid guide'),
 (jsonb_set(:'d','{guide,position}','-1'),'invalid guide'),
 (jsonb_set(:'d','{guide,disableProof}','true'),'invalid guide'),
 (:'d'::jsonb#-'{guide,evidence,he}','invalid guide text'),
 (jsonb_set(:'d','{formula}','"q1"'),'unknown variable'),
 (jsonb_set(:'d','{questions,1,key}','"q1"'),'invalid question'),
 (jsonb_set(:'d','{questions,0,kind}','"script"'),'invalid question'),
 (jsonb_set(:'d','{questions,0,key}','"x1"'),'invalid question'),
 (jsonb_set(:'d','{questions,2,options,1,en}','"HOME"'),'invalid options'),
 (:'d'::jsonb#-'{questions,2,options,1,he}','invalid options')
) x(definition,reason);
select denied(format('select preview_action(%L,%L,%L)',:c,jsonb_set(:'d','{photoChecks}',rules),:'answers'),'invalid proof rules')
from (values ('["photoQuantity","photoQuantity"]'::jsonb),('["disableProof"]'),('null'),('[null]')) x(rules);
select (jsonb_set(:'d','{fields,0,entryUnit}',:'pair')||'{"photoChecks":["photoActivity","photoQuantity"]}') as checked_d,
 (:'answers'::jsonb||'{"_photoActivity":true,"_photoQuantity":true}') as checked_inputs \gset
select ok(preview_action(:c,:'checked_d',:'checked_inputs')=preview_action(:c,:'d',:'answers'),'photo confirmations cannot affect calculations');
select save_action(:c,:'id',0,:'checked_d',:'sample',true);
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
insert into storage.objects values('jawl-proof',:c||'/'||:'proof'||'.jpg',auth.uid()::text,'{"mimetype":"image/jpeg","size":32}');
select denied(format('select submit_report(%L,%L,1,%L,%L,%L,true,true)',:c,:'id',v,'fixture',:'proof'),reason) from (values
 (:'answers'::jsonb,'missing photo confirmation'),
 (:'checked_inputs'::jsonb-'_photoActivity','missing photo confirmation'),
 (:'checked_inputs'::jsonb||'{"_photoActivity":"true"}','invalid proof answers'),
 (:'checked_inputs'::jsonb||'{"_photoQuantity":false}','invalid proof answers'),
 (:'checked_inputs'::jsonb||'{"_photoReading":true}','unexpected input')) x(v,reason);
select submit_report(:c,:'id',1,:'checked_inputs','fixture',:'proof',true,true);
select ok((select inputs=:'checked_inputs'::jsonb from reports where id=:'proof'),'reporter sees own answers');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select save_action(:c,:'id',1,jsonb_set(jsonb_set(:'d','{questions,2,options,1,en}','"Garden"'),'{guide,evidence,en}','"Replacement"'),:'sample',true);
select ok((select inputs=:'checked_inputs'::jsonb and definition#>>'{fields,0,entryUnit,factor}'='2' and definition#>>'{questions,2,options,1,en}'='Work' and definition#>>'{guide,evidence,en}'='Rack'
 from reports join action_versions using(community_id,action_id,version) where id=:'proof'),'review keeps original choice labels and answers');
select review_report(:'proof','clarify','confirm count',null,null,false);
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select reply_report(:'proof','confirmed');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select ok((select inputs=:'checked_inputs'::jsonb from reports where id=:'proof'),'clarification retains private confirmations');
select ok(review_report(:'proof','approved',null,null,2,true)=2,'approval uses original numeric estimate');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000003"}';
select ok(not exists(select 1 from reports where id=:'proof'),'other member cannot read answers');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select ok(spiral(:c)#>'{photos,0,quantities}'='{"x1":2}' and spiral(:c)::text not like '%private fixture%','member gallery projects numeric fields only');
-- A v2 change must not affect a v1 decision or its actual joules.
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select gen_random_uuid() as rid,gen_random_uuid() as aid,
 (:'prefilled'::jsonb || '{"rounding":"down","formula":["*","x1",617.4]}') as floor_d \gset
select denied(format('select preview_action(%L,%L,%L)',:c,:'floor_d'::jsonb||'{"rounding":null}',:'answers'),'invalid rounding');
select denied(format('select preview_action(%L,%L,%L)',:c,:'floor_d'::jsonb||'{"rounding":"up"}',:'answers'),'invalid rounding');
select ok((preview_action(:c,:'floor_d',:'answers')->>'points')::numeric=1.234,'round down estimate');
select ok((preview_action(:c,:'floor_d'::jsonb||'{"cap":1}',:'answers')->>'points')::numeric=1,'round down respects cap');
select ok((preview_action(:c,:'floor_d'::jsonb||'{"rounding":"nearest"}',:'answers')->>'points')::numeric=1.235,'nearest estimate');
select save_action(:c,:'aid',0,:'floor_d',:'sample',true);
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
insert into storage.objects values('jawl-proof',:c||'/'||:'rid'||'.jpg',auth.uid()::text,'{"mimetype":"image/jpeg","size":32}');
select submit_report(:c,:'aid',1,:'answers','fixture',:'rid',false,false);
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select save_action(:c,:'aid',1,:'floor_d'::jsonb||'{"rounding":"nearest"}',:'sample',true);
select ok(review_quote(:'rid',1999.999999999999999999)=1.999,'override rounds down exactly');
select ok(review_quote(:'rid',null)=1.234,'pinned rounding survives edit');
select ok(review_report(:'rid','approved',null,null,1.234,false)=1.234,'confirm pinned issuance');
reset role;
select ok((select approved_j=1234.8 and amount=1.234 and policy_version=1 from reports r join ledger l on l.event_key='report:'||r.id where r.id=:'rid'),'physical joules and ledger amount are distinct');
set role anon;
set request.jwt.claims='{}';
select ok((spiral(:c)#>'{photos,0}')-'key'='{}','guest gallery only shows key');
rollback;
