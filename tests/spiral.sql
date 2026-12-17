select photo_key as k from reports where id=:'proof' \gset
select ok(visible_photo(:'k'),'active member allowed');
select ok(spiral(:c)#>>'{photos,0,name}' is not null,'member attribution');
set role anon;
set request.jwt.claims='{}';
select ok(not visible_photo(:'k') and spiral(:c)->'photos'='[]','no guest consent');
select fails(format('select photo_path(%L)',:'k'));
reset role;
-- Simulate the additional guest opt-in on a synthetic report.
update reports set share_guests=true where id=:'proof';
set role anon;
select ok(spiral(:c)->'photos'=jsonb_build_array(jsonb_build_object('key',:'k'::uuid)),'anonymous key only');
select ok((spiral(:c)->>'issued')::numeric=10090,'community reward total');
set role service_role;
select ok(photo_path(:'k') is not null,'server can resolve approved photo');
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
savepoint moderation;
\i tests/safety.sql
rollback to moderation;
