begin;
\set c '''00000000-0000-0000-0000-000000000001'''
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
set role authenticated;
select max(version) as v from config_versions where community_id=:c \gset
select fails(format('select publish_config(%L,''{}'',null)',:c));
select fails(format('select publish_config(%L,''{}'',0)',:c));
select fails(format('select publish_config(%L,%L,%s)',:c,d,:v)) from (values
 ('{"secret":"no"}'),('{"public":{"token":"no"}}'),('{"members":{"title":"sb_secret_example"}}'),
 ('{"public":{"rules":{"en":"missing Hebrew"}}}'),('{"registration_mode":null}'),
 ('{"methods":{"email":true}}'),('{"methods":{"username":"false"}}')
) x(d);
select fails(format('update provider_readiness set email=true where community_id=%L',:c));
select publish_config(:c,'{"public":{"rules":{"en":"Yes","he":"כן"}}}',:v,'rules') as new_v \gset
select ok((select old_value->>'version'=(:v)::text and new_value->>'version'=(:new_v)::text
 and reason='rules' from audit_log where operation='publish_config' order by id desc limit 1),'version audit');
reset role;
insert into provider_readiness values(:c,true,true);
select publish_config(:c,'{"methods":{"email":true,"google":true}}',:new_v) as with_email \gset
select ok(read_config(:c)#>>'{methods,google}'='true','verified provider available');
update provider_readiness set email=false,google=false;
select ok(read_config(:c)->'methods'='{"username":true,"email":false,"google":false}'::jsonb,
 'old provider preferences cannot activate unconfigured methods or Google linking');
select ok(read_config(:c)#>>'{methods,email}'='false','provider withdrawn');
select fails(format('select rollback_config(%L,%s,%s)',:c,:with_email,:with_email));
rollback;
