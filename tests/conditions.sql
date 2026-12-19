-- Inside sources.sql, after MFA and before issuing any credits.
select jsonb_set(:'d','{formula}','["if_gte","x1",5,["*","x1","@1"],["*","x1","@2"]]') as conditional,
 gen_random_uuid() as conditional_id \gset
select ok((preview_action(:c,:'conditional','{"x1":5}')->>'joules')::numeric=10000000,'inclusive threshold and named coefficient');
select ok((preview_action(:c,:'conditional','{"x1":4}')->>'joules')::numeric=3200000,'alternative coefficient');
select ok((preview_action(:c,jsonb_set(:'conditional','{formula,0}','"if_gt"'),'{"x1":5}')->>'joules')::numeric=4000000,'strict threshold');
select ok((preview_action(:c,jsonb_set(:'conditional','{formula,0}','"if_eq"'),'{"x1":5}')->>'joules')::numeric=10000000,'exact threshold');
select fails(format('select preview_action(%L,%L,%L)',:c,jsonb_set(:'conditional','{formula}',v),:'sample'))
 from (values ('["if_gt",1,0,5,["/",2,0]]'::jsonb),('["if_gt",1,0,5,"@9"]'),
 ('["if_gt",1,0,5,"untrusted"]'),('["if_gt",1,0]'),('["eval",1,0,3,4]'),('["if_gt",1,0,3,1e20]')) bad(v);
select save_action(:c,:'conditional_id',0,:'conditional',:'sample',true);
select save_action(:c,:'conditional_id',1,jsonb_set(:'conditional','{formula,2}','7'),:'sample',true);
select ok((select definition=:'conditional'::jsonb from action_versions where action_id=:'conditional_id' and version=1),'conditional history frozen');
