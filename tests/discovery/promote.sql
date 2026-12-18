-- Run after outcomes.sql, with the approved 2500 J discovery.
select gen_random_uuid() as a,
 '{"name":{"en":"Example","he":"דוגמה"},"assumptions":"fixture","active":false,"boundary":"electricity","rate":1000,"cap":5,
 "fields":[{"key":"x1","label":{"en":"Distance","he":"מרחק"},"unit":"km","min":1,"max":10,"integer":true}],
 "references":"Synthetic study 2025, table 2",
 "coefficients":[{"key":"@1","label":{"en":"Example","he":"דוגמה"},"unit":"J/km","value":1250,"source":"Fixture A"}],
 "formula":["*","x1","@1"],"photoChecks":["photoActivity"]}'::jsonb as d, '{"x1":2}'::jsonb as sample \gset
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002","aal":"aal2"}';
select format('select promote_discovery(%L,%L,%L,%L,%L)',:c,:rid,:'a',:'d',:'sample') as call_sql \gset
select denied(:'call_sql','founder with MFA required');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001"}';
select denied(:'call_sql','founder with MFA required');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal2"}';
select denied(format('select promote_discovery(%L,%L,%L,%L,%L)',:c,gen_random_uuid(),:'a',:'d',:'sample'),'approved discovery required');
select denied(format('select promote_discovery(%L,%L,%L,%L,%L)',:c,:rid,:'a',v,:'sample'),'inactive referenced draft required')
 from (values (:'d'::jsonb-'references'),(:'d'::jsonb||'{"active":true}'),(:'d'::jsonb||'{"boundary":"transport"}')) as cases(v);
select denied(format('select promote_discovery(%L,%L,%L,%L,%L)',:c,:rid,:'a',:'d','{"x1":3}'),'sample does not reproduce approval');
select ok(promote_discovery(:c,:rid,:'a',:'d',:'sample')=1,'approved source creates draft');
select ok(promote_discovery(:c,:rid,:'a',:'d',:'sample')=1,'safe retry');
select denied(format('select promote_discovery(%L,%L,%L,%L,%L)',:c,:rid,gen_random_uuid(),:'d',:'sample'),'already promoted');
select ok((select count(*)=1 from discovery_promotions where action_id=:'a'),'Founder provenance');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select ok(not exists(select from discovery_promotions),'private origin');
select ok(not exists(select from action_versions where action_id=:'a'),'invisible draft');
reset role;
select denied('delete from discovery_promotions','discovery_promotions is append-only');
select ok((select count(*)=1 from audit_log where operation='promote_discovery'),'one promotion audit');
select ok((select count(*)=2 from ledger),'promotion does not award');
