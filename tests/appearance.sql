begin;
\set c '''00000000-0000-0000-0000-000000000001'''
\ir navigation_fixture.sql
select jsonb_set(:'d','{public,appearance}',
 '{"palette":"ocean","logo":"leaf","accent":"plum","scheme":"dark","typeface":"serif","textSize":"extraLarge"}') as styled \gset
select ok(valid_settings(:'styled'),'appearance presets coexist with navigation');
select ok(not valid_settings(jsonb_set(:'styled','{public,appearance,accent}','"transparent"')),'no arbitrary color');
select ok(not valid_settings(jsonb_set(:'styled','{public,appearance,typeface}','"url(remote)"')),'no remote fonts');
select ok(not valid_settings(jsonb_set(:'styled','{public,appearance,scheme}','null')),'no null scheme');
select ok(not valid_settings(jsonb_set(:'styled','{public,appearance,textSize}','0')),'no zero text');
select ok(not valid_settings(jsonb_set(:'styled','{public,appearance,css}','"display:none"')),'no CSS');
select ok(not valid_settings(jsonb_set(:'styled','{public,appearance,palette}','"unknown"')),'retain palette checks');
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select max(version) as v from config_versions where community_id=:c \gset
select publish_config(:c,:'styled',:v) as published \gset
set role anon;
select ok(read_config(:c)->'public'=:'styled'::jsonb->'public','public appearance persisted');
set role authenticated;
select rollback_config(:c,:v,:published);
select ok(read_config(:c)#>'{public,appearance,scheme}' is null,'old config still follows the device');
rollback;
