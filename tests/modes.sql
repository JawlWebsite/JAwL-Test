\set c '''00000000-0000-0000-0000-000000000001'''
create function reg(u text, code text default null) returns text language plpgsql as $$ declare i uuid := gen_random_uuid(); begin
 insert into auth.users(id) values(i); return register_profile('00000000-0000-0000-0000-000000000001',i,u,'N',code); end $$;
create function mode(m text) returns void language sql as $$ select publish_config('00000000-0000-0000-0000-000000000001',jsonb_build_object('registration_mode',m),(select max(version) from config_versions where community_id='00000000-0000-0000-0000-000000000001')) $$;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal1"}';
set role authenticated;
select ok((select count(*)=1 from profiles) and (select count(*)=0 from audit_log),'founder without MFA reads nothing extra');
select fails(format('select * from list_invites(%L)',:c));
select fails('select new_recovery_codes()');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
-- 0006 permits onboarding while keeping the founder membership protected.
select mark_welcomed(:c);
select ok((select welcomed_at is not null from memberships where community_id=:c and profile_id=me()),'founder welcome recorded');
select fails(format('select set_membership(%L,%L,''suspended'')',:c,me()));
select mode('open'); reset role; select ok(reg('m_open')='active','open mode');
set role authenticated; select mode('closed'); reset role; select fails($$select reg('m_closed')$$);
set role authenticated; select mode('invite_open');
select create_invite(:c) as auto \gset
select create_invite(:c,1,null,true) as manual \gset
select create_invite(:c,1,now()-interval '1 day') as old \gset
select create_invite(:c,5) as gone \gset
select revoke_invite(:c,id) from list_invites(:c) where uses_left=5;
select fails($$select mode('bogus')$$);
reset role;
select ok(reg('m_auto',:'auto')='active','invite auto');
select ok(reg('m_manual',:'manual')='pending','per-code approval');
select fails(format('select reg(''m_used'',%L)',:'auto'));
select fails(format('select reg(''m_old'',%L)',:'old'));
select fails(format('select reg(''m_gone'',%L)',:'gone'));
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
set role authenticated; select ok(me() is null,'revoked session has no access'); reset role;
insert into auth.sessions values('10000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002');
set role authenticated;
select fails('select join_community(''00000000-0000-0000-0000-0000000000d1'')') where false;
select ok(join_community('00000000-0000-0000-0000-0000000000d1')='pending','same identity joins second community');
reset role;
