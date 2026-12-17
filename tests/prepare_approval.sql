\set c '''00000000-0000-0000-0000-000000000001'''
\set a '''70000000-0000-0000-0000-000000000001'''
\set r '''40000000-0000-0000-0000-000000000001'''
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
set role authenticated;
select save_action(:c,:a,1,definition,sample,true) from action_versions where action_id=:a and version=1;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
insert into storage.objects values('jawl-proof',:c||'/'||:r||'.jpg',auth.uid()::text,'{"mimetype":"image/jpeg","size":32}');
select submit_report(:c,:a,2,'{"x1":1}','test',:r,true,true);
reset role;
