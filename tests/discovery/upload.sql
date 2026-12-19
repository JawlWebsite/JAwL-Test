\set c '''00000000-0000-0000-0000-000000000001'''
select coalesce(max(used),0)+1 as cap from upload_usage where account='10000000-0000-0000-0000-000000000002' and community_id=:c \gset
select ok(not has_schema_privilege('authenticated','jawl_proof_private','usage'),'policy helper inaccessible');
select ok(not has_table_privilege('authenticated','upload_usage','select'),'private counters');
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002","aal":"aal2"}';
select denied(format('select set_upload_limit(%L,0,100)',:c),'founder with MFA required');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal2"}';
select ok(set_upload_limit(:c,0,:cap)=1,'Founder changes shared upload quota');
select denied(format('select set_upload_limit(%L,0,100)',:c),'stale policy');
reset role;
