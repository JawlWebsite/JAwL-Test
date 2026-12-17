begin;
\set c '''00000000-0000-0000-0000-000000000001'''
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
set role authenticated;
select max(version) as v from config_versions where community_id=:c \gset
select validate_config(:c,'{"public":{"title":"pilot","appearance":{"palette":"earth"},"blocks":[{"type":"heading","text":{"en":"Hi","he":"שלום"}}]}}') as content \gset
select save_config_draft(:c,:'content',:v) as draft \gset
select fails(format('select save_config_draft(%L,''{}'',%s)',:c,:v));
select fails(format('select validate_config(%L,%L)',:c,d)) from (values
 ('{"public":{"appearance":{"logo":"javascript:"}}}'),
 ('{"public":{"blocks":[{"type":"script","text":{"he":"x","en":"x"}}]}}'),
 ('{"public":{"blocks":[{"type":"card","text":{"he":"x"}}]}}')
) x(d);
set role anon;
select ok((read_config(:c)->>'version')::int=:v,'draft invisible to guests');
set role authenticated;
select publish_config(:c,:'content',:draft) as published \gset
set role anon;
select ok(read_config(:c)#>>'{public,blocks,0,text,en}'='Hi','published bilingual block visible');
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select fails(format('select save_config_draft(%L,''{}'',%s)',:c,:published));
select fails(format('select validate_config(%L,''{}'')',:c));
select ok(not exists(select 1 from config_versions),'member cannot read drafts');
rollback;
