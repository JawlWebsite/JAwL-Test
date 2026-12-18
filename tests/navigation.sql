begin;
\ir navigation_fixture.sql
select ok(valid_settings(:'d'),'hide wallet and select new home');
select ok(not valid_settings(jsonb_set(:'d','{public,navigation,home}','"wallet"')),'cannot default to hidden tab');
select ok(not valid_settings(jsonb_set(:'d','{public,navigation,tabs,0,visible}','false')),'account always reachable');
select ok(not valid_settings(jsonb_set(:'d','{public,navigation,tabs,1,id}','"account"')),'no duplicate tabs');
select ok(not valid_settings(jsonb_set(:'d','{public,navigation,scale}','5')),'bounded zoom');
select ok(valid_settings('{"public":{"title":"Legacy"}}'),'legacy config needs no navigation backfill');
select ok(not valid_settings(jsonb_set(:'d','{public,navigation,spacing}','0')),'bounded spacing');
select ok(not valid_settings(jsonb_set(:'d','{public,navigation,thumbnail}','"55"')),'typed thumbnail');
select ok(not valid_settings(jsonb_set(:'d','{public,navigation,background}','"url(unsafe)"')),'no external backgrounds');
select ok(not valid_settings(jsonb_set(:'d','{public,navigation,tabs,2,label,en}','"  "')),'both labels required');
select ok(not valid_settings(jsonb_set(:'d','{public,navigation,tabs,3,icon}','"<svg>"')),'only configured icons');
select ok(not valid_settings(jsonb_set(:'d','{public,navigation,tabs,3,visible}','"false"')),'visibility requires boolean');
select ok(not valid_settings(jsonb_set(:'d','{public,navigation,tabs,1,id}','"admin"')),'unknown module rejected');

\set c '''00000000-0000-0000-0000-000000000001'''
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select max(version) as v from config_versions where community_id=:c \gset
select validate_config(:c,:'d') as checked \gset
select save_config_draft(:c,:'checked',:v) as draft \gset
select ok((read_config(:c)#>'{public,navigation}') is null,'draft does not change public layout');
select publish_config(:c,:'checked',:draft) as published \gset
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select ok(read_config(:c)->'public'=:'d'::jsonb->'public','member receives ordered navigation');
select fails(format('select publish_config(%L,%L,%s)',:c,:'checked',:published));
set role anon;
select ok(read_config(:c)#>>'{public,navigation,layout}'='grid','guest gallery layout');
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select fails(format('select rollback_config(%L,%s,%s)',:c,:draft,:published));
select fails(format('select rollback_config(%L,%s,%s)',:c,:v,:draft));
select rollback_config(:c,:v,:published) as restored \gset
select ok(exists(select 1 from audit_log where community_id=:c and operation='publish_config'
 and reason='rollback to '||:v and old_value->>'version'=(:published)::text
 and new_value->>'version'=(:restored)::text),'restore links source and both publication versions');
select ok((read_config(:c)#>'{public,navigation}') is null,'legacy rollback restores defaults');
select rollback_config(:c,:published,:restored);
select ok(read_config(:c)->'public'=:'d'::jsonb->'public','restore same tab identities and layout');
rollback;
