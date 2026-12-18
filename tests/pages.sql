begin;
\set c '''00000000-0000-0000-0000-000000000001'''
\ir navigation_fixture.sql
select jsonb_set(jsonb_set(:'d','{public,pages}',
 '{"about":{"en":"About our garden","he":"על הגינה"},"signin":{"he":"כניסה","en":"Sign in"}}'),
 '{public,blocks}','[
 {"type":"divider"},
 {"type":"faqEntry","text":{"en":"Where?","he":"איפה?"},"answer":{"en":"Here","he":"כאן"}},
 {"type":"internalLink","target":"about","text":{"en":"Learn","he":"ללמוד"}},
 {"type":"pageButton","target":"about","text":{"en":"Read","he":"לקרוא"}}]') as pages \gset
select ok(valid_settings(:'pages'),'content and navigation coexist');
select ok(not valid_settings(:'pages'::jsonb #- '{public,pages,about}'),'links require actual pages');
select ok(not valid_settings(:'pages'::jsonb #- '{public,blocks,1,answer}'),'FAQ requires answer');
select ok(not valid_settings(:'pages'::jsonb #- '{public,blocks,1,answer,he}'),'FAQ requires both languages');
select ok(not valid_settings(jsonb_set(:'pages','{public,blocks,0,html}','"<script>"')),'no markup fields');
select ok(not valid_settings(jsonb_set(:'pages','{public,blocks,2,target}','"javascript:alert()"')),'no script targets');
select ok(not valid_settings(jsonb_set(:'pages','{public,blocks,3,target}','"signin"')),'only public information targets');
select ok(not valid_settings(jsonb_set(:'pages','{public,blocks,1,answer,en}','"sb_secret_example"')),'secret detection in answers');
select ok(not valid_settings(jsonb_set(:'pages','{public,pages,signin,he}','"  "')),'instructions require both languages');
select ok(not valid_settings(jsonb_set(:'pages','{public,pages,admin}','{}')),'no unrecognized pages');
select ok(not valid_settings(jsonb_set(:'pages','{public,navigation,home}','"wallet"')),'page additions preserve navigation protections');
select ok(not valid_settings(jsonb_set(:'pages','{public,blocks}',(select jsonb_agg('{"type":"divider"}'::jsonb) from generate_series(1,31)))),'block limit');
select ok(valid_settings('{"public":{"blocks":[{"type":"paragraph","text":{"en":"Hi","he":"היי"}}]}}'),'existing blocks unchanged');
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select max(version) as v from config_versions where community_id=:c \gset
select save_config_draft(:c,:'pages',:v) as draft \gset
select publish_config(:c,:'pages',:draft) as published \gset
set role anon;
select ok(read_config(:c)->'public'=:'pages'::jsonb->'public','published pages accessible to guests');
set role authenticated;
select rollback_config(:c,:v,:published);
select ok(read_config(:c)#>'{public,pages}' is null,'older version restores original public content');
rollback;
