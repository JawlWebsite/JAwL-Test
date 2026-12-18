begin;
\set c '''00000000-0000-0000-0000-000000000001'''
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select mode('approval');
select max(version) as v from config_versions where community_id=:c \gset
insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,created_at)
 values('20000000-0000-0000-0000-000000000001','fresh@users.jawl.invalid',now(),jsonb_build_object('jawl_community',:c::text),now()-interval '2 hours');
insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,created_at)
 values(gen_random_uuid(),'stalled@users.jawl.invalid',now(),jsonb_build_object('jawl_community',:c::text),now()-interval '31 days'),
 (gen_random_uuid(),'recent@users.jawl.invalid',now(),jsonb_build_object('jawl_community',:c::text),now()),
 (gen_random_uuid(),'otherold@users.jawl.invalid',now(),'{"jawl_community":"00000000-0000-0000-0000-0000000000d1"}',now()-interval '40 days');
set role authenticated;
select ok(registration_backlog(:c)='{"overHour":2,"overMonth":1}'::jsonb,'only scoped counts for MFA founder');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal1"}';
select denied(format('select registration_backlog(%L)',:c),'founder with MFA required');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002","aal":"aal2"}';
select denied(format('select registration_backlog(%L)',:c),'founder with MFA required');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select ok(incomplete_registrations(:c)=2,'MFA protected incomplete count');
set request.jwt.claims='{"sub":"20000000-0000-0000-0000-000000000001","session_id":"10000000-0000-0000-0000-000000000007"}';
select fails(format('select complete_registration(%L,''fresh'',''D'',null,true,%s,null)',:c,:v));
select ok(live_login() is null,'mismatched session denied');
set request.jwt.claims='{"sub":"20000000-0000-0000-0000-000000000001"}';
select fails(format('select incomplete_registrations(%L)',:c));
select fails(format('select complete_registration(%L,''fresh'',''D'',null,false,%s,null)',:c,:v));
select fails(format('select complete_registration(%L,''fresh'',''D'',null,true,0,null)',:c));
select fails(format('select complete_registration(%L,''fresh'',repeat(''d'',61),null,true,%s,null)',:c,:v));
select fails(format('select complete_registration(%L,''wrong'',''D'',null,true,%s,null)',:c,:v));
select ok(complete_registration(:c,'fresh','D',null,true,:v,'reason')='pending','authenticated resume');
select ok((select accepted_version=:v and joining_reason='reason' from memberships where profile_id=me()),'consent and application stored');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select ok(registration_backlog(:c)='{"overHour":1,"overMonth":1}'::jsonb,'resumed member leaves backlog');
set role service_role;
select ok(register_username(:c,'20000000-0000-0000-0000-000000000001','fresh','D',null,true,:v,null)='pending','same UID retry');
reset role;
select ok((select count(*)=1 from profiles where username='fresh'),'single profile after retry');
select ok(not has_function_privilege('authenticated','complete_registration(uuid,text,text,text)','execute')
 and not has_function_privilege('service_role','register_profile(uuid,uuid,text,text,text,text)','execute'),'legacy client paths closed');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
insert into provider_readiness values(:c,true,true);
select publish_config(:c,'{"methods":{"email":true,"google":true}}',:v) as v \gset
insert into auth.users(id,email,email_confirmed_at) values
 ('20000000-0000-0000-0000-000000000002','mail@example.org',now()),
 ('20000000-0000-0000-0000-000000000003','oauth@example.org',now());
set role authenticated;
set request.jwt.claims='{"sub":"20000000-0000-0000-0000-000000000002","app_metadata":{"provider":"email"}}';
select fails(format('select complete_registration(%L,''mail'',''Mail'',null,null,%s,null)',:c,:v));
select ok(complete_registration(:c,'mail','Mail',null,true,:v,null)='pending','email registration');
reset role;
select revoke_sessions('20000000-0000-0000-0000-000000000003');
set role authenticated;
set request.jwt.claims='{"sub":"20000000-0000-0000-0000-000000000003","app_metadata":{"provider":"google"}}';
select ok(live_login() is null,'revoked session not live');
select denied(format('select complete_registration(%L,''oauth'',''Oauth'',null,true,%s,null)',:c,:v),'verified session required');
reset role;
insert into auth.sessions values('20000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000003');
set role authenticated;
set request.jwt.claims='{"sub":"20000000-0000-0000-0000-000000000003","session_id":null,"app_metadata":{"provider":"google"}}';
select ok(live_login() is null,'missing session claim rejected even when user has a live session');
select denied(format('select complete_registration(%L,''oauth'',''Oauth'',null,true,%s,null)',:c,:v),'verified session required');
set request.jwt.claims='{"sub":"20000000-0000-0000-0000-000000000003","app_metadata":{"provider":"google"}}';
select ok(complete_registration(:c,'oauth','Oauth',null,true,:v,null)='pending','Google after fresh session');
rollback;
