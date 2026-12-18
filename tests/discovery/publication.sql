\set c '''00000000-0000-0000-0000-000000000001'''
\set r '''42000000-0000-0000-0000-000000000001'''
\set g '''42000000-0000-0000-0000-000000000002'''
\set j '''42000000-0000-0000-0000-000000000003'''
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal2"}';
select set_discovery_policy(:c,1,true,8);
select denied(format('select review_discovery_photo(%L,true,''no'')','41000000-0000-0000-0000-000000000001'),'missing photo consent');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
insert into storage.objects select 'jawl-proof',:c||'/42000000-0000-0000-0000-00000000000'||n||'.jpg',
 auth.uid()::text,'{"mimetype":"image/jpeg","size":32}'::jsonb from generate_series(1,3) n;
select submit_discovery(:c,:r,'Private narrative',true,false,'{"quantity":2,"unit":"kg","joules":99}');
select submit_discovery(:c,:g,'Anonymous',true,true);
select submit_discovery(:c,:j,'Reject',true,true);
select photo_key as k from discoveries where id=:r \gset
select photo_key as guest from discoveries where id=:g \gset
select photo_key as rejected from discoveries where id=:j \gset
select ok(not visible_photo(:'k'),'consent alone not publication');
select denied(format('select review_discovery_photo(%L,true,''no'')',:r),'unavailable');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal1"}';
select denied(format('select review_discovery_photo(%L,true,''no'')',:r),'unavailable');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal2"}';
select review_discovery_photo(:r,true,'safe');
select review_discovery_photo(:r,true,'safe');
select review_discovery_photo(:g,true,'safe');
select review_discovery_photo(:j,false,'identifying details');
select denied(format('select review_discovery_photo(%L,true,''changed'')',:j),'photo already reviewed');
select ok(not visible_photo(:'rejected'),'rejected proof stays private');
set role anon; set request.jwt.claims='{}';
select ok(not visible_photo(:'k') and visible_photo(:'guest') and spiral(:c)->'photos'=jsonb_build_array(jsonb_build_object('key',:'guest'::uuid)),'guest key only with separate consent');
reset role;
select ok(photo_path(:'k') is not null and photo_path(:'rejected') is null,'service path follows publication');
select ok((select count(*)=3 from audit_log where operation='review_discovery_photo'),'one audit per decision');
select ok((select count(*)=1 from ledger) and spiral(:c)->'energy'='{}' and spiral(:c)->>'actions'='0','no credit or measurements from publication');
update memberships set status='active' where profile_id=(select id from profiles where username='user3');
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000003"}';
select ok(not exists(select from discoveries) and not exists(select from discovery_publications)
 and not exists(select from storage.objects),'member sees no original or review');
select ok((select count(*)=2 and bool_and(item->>'assessment'='pending' and item->>'joules' is null and item->>'points' is null and not item ?| array['description','details','proof'])
 from jsonb_array_elements(spiral(:c)->'photos') item),'member pending projections exclude estimates and private content');
select ask_review(:c,'photo',:'k','safety');
select id as req from safety_requests where target=:'k' \gset
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal2"}';
select resolve_request(:'req',true,'hidden');
select ok(not visible_photo(:'k'),'moderation overrides publication');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select withdraw_discovery(:g);
select ok(not visible_photo(:'guest') and spiral(:c)->'photos'='[]','withdrawal blocks future reads');
reset role;
select ok(photo_path(:'k') is null and photo_path(:'guest') is null,'both service paths denied');
select denied('delete from discovery_publications','discovery_publications is append-only');
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
insert into storage.objects select 'jawl-proof',:c||'/42000000-0000-0000-0000-00000000000'||n||'.jpg',
 auth.uid()::text,'{"mimetype":"image/jpeg","size":32}'::jsonb from generate_series(4,5) n;
select submit_discovery(:c,'42000000-0000-0000-0000-000000000004','race',true,true);
select submit_discovery(:c,'42000000-0000-0000-0000-000000000005','retry',true,false);
reset role;
