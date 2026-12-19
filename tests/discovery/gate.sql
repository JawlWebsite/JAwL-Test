alter table storage.objects disable trigger fixture_decode;
\set c '''00000000-0000-0000-0000-000000000001'''
\set r '''46000000-0000-0000-0000-000000000001'''
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal2"}';
select set_discovery_policy(:c,(select max(version) from discovery_policies where community_id=:c),true,100);
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
insert into storage.objects select 'jawl-proof',:c||'/46000000-0000-0000-0000-00000000000'||n||'.jpg',
 auth.uid()::text,'{"mimetype":"image/jpeg","size":32}'::jsonb from generate_series(1,2) n;
select denied(format('select submit_discovery(%L,%L,''unchecked'')',:c,:r),'proof unavailable');
select ok(proof_ticket(:c,:r)?'object_id','active uploader can verify');
select fails('select record_proof(null,null,null,null)');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal2"}';
select ok(proof_ticket(:c,:r) is null,'Founder cannot claim member upload');
reset role;
select name,id,version from storage.objects where name=:c||'/'||:r||'.jpg' \gset
set role service_role;
select ok(not record_proof(:'name',:'id','other',repeat('a',64)),'wrong storage revision rejected');
reset role;
select ok(record_proof(name,id,version,repeat('a',64)),'record trusted identity')
 from storage.objects where name like '%/46000000-%';
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select ok(proof_ticket(:c,:r)='{"checked":true}'::jsonb,'retry reveals no fingerprint');
reset role;
