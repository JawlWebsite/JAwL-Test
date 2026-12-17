-- Included inside the isolated actions.sql fixture transaction.
select gen_random_uuid() as proof,gen_random_uuid() as self \gset
set role authenticated;
select fails(format('select submit_report(%L,%L,2,%L,''test'',%L,false,false)',:c,:'id',:'i',:'proof'));
insert into storage.objects values('jawl-proof',:c||'/'||:'proof'||'.jpg',auth.uid()::text,'{"mimetype":"image/jpeg","size":32}');
select submit_report(:c,:'id',2,:'i','test',:'proof',true,false);
select ok(submit_report(:c,:'id',2,:'i','test',:'proof',true,false)=:'proof','retry returns same submission');
select fails(format('select review_report(%L,''approved'',null,null,10080,false)',:'proof'));
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal1"}';
select ok(not exists(select 1 from storage.objects),'no founder proof read without MFA');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select ok((select count(*)=1 from storage.objects),'reviewer can read proof');
select review_report(:'proof','clarify','cycles?',null,null,false);
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select reply_report(:'proof','two');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select fails(format('select review_report(%L,''approved'',null,1000,1,false)',:'proof'));
select fails(format('select review_report(%L,''approved'',null,null,1,false)',:'proof'));
select review_report(:'proof','approved',null,null,10080,true);
select review_report(:'proof','approved',null,null,10080,true);
select ok((select count(*)=1 from ledger where event_key='report:'||:'proof'),'one reward for repeated approval');
insert into storage.objects values('jawl-proof',:c||'/'||:'self'||'.jpg',auth.uid()::text,'{"mimetype":"image/jpeg","size":32}');
select submit_report(:c,:'id',2,:'i','test',:'self',false,false);
select fails(format('select review_report(%L,''approved'',null,null,0,true)',:'self'));
select ok(review_report(:'self','approved',null,null,0,false)=0,'founder earns nothing');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
\i tests/spiral.sql
select withdraw_photo(:'proof');
select ok(not visible_photo(:'k'),'withdrawal blocks subsequent requests');
select ok((select not photo_approved and points=10080 from reports where id=:'proof'),'withdrawal preserves reward');
select ok((select balance=10090 from balances where profile_id=me()),'wallet credited once');
reset role;
