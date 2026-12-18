\set c '''00000000-0000-0000-0000-000000000001'''
\set rid '''41000000-0000-0000-0000-000000000001'''
\set a '''70000000-0000-0000-0000-000000000001'''
select count(*) as credits from ledger \gset
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
insert into storage.objects select 'jawl-proof',:c||'/41000000-0000-0000-0000-00000000000'||n||'.jpg',
 auth.uid()::text,'{"mimetype":"image/jpeg","size":32}'::jsonb from generate_series(1,5) n;
select denied(format('select submit_discovery(%L,%L,''first'')',:c,:rid),'discovery disabled');
select denied(format('select set_discovery_policy(%L,0,true,3)',:c),'founder with MFA required');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal1"}';
select denied(format('select set_discovery_policy(%L,0,true,3)',:c),'founder with MFA required');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal2"}';
select ok(set_discovery_policy(:c,0,true,3)=1,'Founder activates discovery');
select denied(format('select set_discovery_policy(%L,0,true,3)',:c),'stale policy');
select denied(format('select submit_discovery(%L,%L,''forged'')',:c,:rid),'private proof required');
select save_action(:c,:a,1,definition,sample,true) from action_versions where action_id=:a and version=1;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000003"}';
select denied(format('select submit_discovery(%L,%L,''test'')',:c,:rid),'active membership required');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002","session_id":null}';
select denied(format('select submit_discovery(%L,%L,''test'')',:c,:rid),'active membership required');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select denied(format('select submit_discovery(gen_random_uuid(),%L,''test'')',:rid),'active membership required');
select fails(format('select submit_discovery(%L,%L,''  '')',:c,:rid));
select fails(format('select submit_discovery(%L,%L,''test'',false,true)',:c,:rid));
select fails(format('select submit_discovery(%L,%L,''test'',false,false,%L)',:c,:rid,bad))
 from (values ('{"joules":-1}'),('{"joules":null}'),('{"quantity":2}'),('{"points":1}'),('{"approved":true}')) x(bad);
select ok(submit_discovery(:c,:rid,'תיאור')=:rid,'description and proof suffice');
select ok(submit_discovery(:c,:rid,'תיאור')=:rid,'exact retry');
select denied(format('select submit_discovery(%L,%L,''changed'')',:c,:rid),'conflicting request');
select ok((select not share_guests and not share_members and policy=1 from discoveries where id=:rid),'private immutable original');
select ok((select count(*)=1 from storage.objects),'only attached private proof readable');
select withdraw_discovery(:rid);
select withdraw_discovery(:rid);
select ok((select count(*)=1 from discovery_withdrawals),'idempotent withdrawal');
select fails('update discoveries set share_guests=true');
select fails('select * from proof_claims');
select fails(format('select submit_report(%L,%L,2,''{"x1":1}'',''test'',%L,false,false)',:c,:a,:rid));
select submit_report(:c,:a,2,'{"x1":1}','catalog','41000000-0000-0000-0000-000000000005',false,false);
select fails(format('select submit_discovery(%L,''41000000-0000-0000-0000-000000000005'',''duplicate'')',:c));
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal1"}';
select denied(format('select withdraw_discovery(%L)',:rid),'unavailable');
select ok(not exists(select from discovery_withdrawals),'withdrawal not leaked');
select ok(not exists(select from discoveries) and not exists(select from storage.objects),'no Founder reads before MFA');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal2"}';
select ok((select count(*)=1 from discoveries),'Founder MFA sees original');
reset role;
select denied('update discoveries set description=''changed''','discoveries is append-only');
select ok((select count(*)=:credits from ledger),'no discovery or catalog submission credit');
set role anon;
select fails('select * from discoveries');
select ok(spiral(:c)->'photos'='[]','pending proof remains private');
reset role;
