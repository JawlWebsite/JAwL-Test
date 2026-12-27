-- Synthetic member 3. Member 2 also belongs to the other community. The Founder is 7 and 9 belongs to another community.
begin;
\set c '''00000000-0000-0000-0000-000000000001'''
\set three '''{"sub":"10000000-0000-0000-0000-000000000003"}'''
\set boss '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}'''
\set boss1 '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal1"}'''
\set other '''{"sub":"10000000-0000-0000-0000-000000000009","aal":"aal2"}'''
\set k1 '''1111111111111111111111111111111111111111111111111111111111111111'''
\set k2 '''2222222222222222222222222222222222222222222222222222222222222222'''
\set k3 '''3333333333333333333333333333333333333333333333333333333333333333'''
\set k4 '''4444444444444444444444444444444444444444444444444444444444444444'''
\set k5 '''5555555555555555555555555555555555555555555555555555555555555555'''
\set k6 '''6666666666666666666666666666666666666666666666666666666666666666'''
update memberships set status='active' where profile_id in (select id from profiles where username in ('user2','user3'));
select id as p2,auth_user_id as a2 from profiles where username='user3' \gset
select p.username as boss_name from profiles p join memberships m on m.profile_id=p.id where m.community_id=:c and m.role='founder' \gset
set role authenticated;
set request.jwt.claims=:three;
select new_recovery_codes as old from new_recovery_codes() limit 1 \gset
select ok(has_recovery_codes(),'codes found');
select revoke_recovery_codes();
select ok(not has_recovery_codes(),'no codes left asks for a reminder');
select new_recovery_codes as old from new_recovery_codes() limit 1 \gset
select fails(format('select start_recovery(%L,%L)','user3',:k1));
select fails(format('select finish_recovery(%L)',:k1));
select fails('select 1 from recovery_requests');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-0000000000ff"}';
select ok(has_recovery_codes() is null,'no reminder without a profile');
reset role;

set role service_role;
select start_recovery('USER3',:k1) as r1 \gset
select start_recovery('user3',:k2) as r2 \gset
select start_recovery('nobody_here',:k3) as r3 \gset
select start_recovery(:'boss_name',:k4) as r4 \gset
select fails('select start_recovery(''user3'',''short'')');
reset role;
select ok(:'r1'~'^[A-HJ-NP-Z2-9]{8}$' and :'r3'~'^[A-HJ-NP-Z2-9]{8}$' and :'r4'~'^[A-HJ-NP-Z2-9]{8}$','known, unknown and Founder names look the same');
select ok((select count(*)=2 from recovery_requests),'only an eligible member gets a request');
select ok(not exists(select 1 from recovery_requests r where to_jsonb(r)::text like '%1111111111%'),'the key itself is not stored');
select ok(finish_recovery(:k1) is null,'nothing before approval');

set role authenticated;
set request.jwt.claims=:three;
select ok(read_recovery(:c,:'r1') is null,'member cannot read a request');
select fails(format('select approve_recovery(%L,%L,%L)',:c,:'r1','x'));
set request.jwt.claims=:boss1;
select ok(read_recovery(:c,:'r1') is null,'password-only Founder cannot read a request');
select denied(format('select approve_recovery(%L,%L,%L)',:c,:'r1','x'),'founder with MFA required');
set request.jwt.claims=:other;
select ok(read_recovery(:c,:'r1') is null,'another community cannot read a request');
select fails(format('select approve_recovery(%L,%L,%L)',:c,:'r1','x'));
set request.jwt.claims=:boss;
select ok(read_recovery(:c,lower(substr(:'r1',1,4))||'-'||substr(:'r1',5))->>'username'='user3','typed code finds the member');
select ok(not read_recovery(:c,:'r1')::text ~ '(1111111|secret|login)','the Founder sees no key');
select ok(read_recovery(:c,:'r3') is null and read_recovery(:c,:'r4') is null,'no request behind the other codes');
select denied(format('select approve_recovery(%L,%L,%L)',:c,:'r1',' '),'reason required');
select denied(format('select approve_recovery(%L,%L,%L)',:c,:'r3','x'),'unavailable');
select approve_recovery(:c,:'r1','Phone call');
select ok((read_recovery(:c,:'r1')->>'approved')::boolean,'approval is shown');
select denied(format('select approve_recovery(%L,%L,%L)',:c,:'r1','again'),'unavailable');
reset role;
select ok((select expires_at<=now()+interval '2 hours' from recovery_requests where code=:'r1'),'two hours after approval');
select ok(exists(select 1 from notifications where recipient=:'p2' and kind='recoveryApproved'),'member is told of the approval');
select ok(exists(select 1 from audit_log where operation='recovery_approved' and entity=:'p2' and reason='Phone call' and actor is not null),'approval logged');
select ok(finish_recovery(:k2) is null,'another request stays closed');
select ok(finish_recovery(:'r1') is null,'the code opens nothing');

-- A change after the approval closes it.
savepoint s;
update memberships set status='suspended' where profile_id=:'p2';
select ok(finish_recovery(:k1) is null,'suspended after approval');
rollback to s;
update recovery_requests set expires_at=now()-interval '1 second' where code=:'r1';
select ok(finish_recovery(:k1) is null,'expired after approval');
rollback to s;
update recovery_requests set login=gen_random_uuid() where code=:'r1';
select ok(finish_recovery(:k1) is null,'login replaced after approval');
rollback to s;

select ok(finish_recovery(:k1)=:'a2','approved request opens once');
select ok(finish_recovery(:k1) is null,'and never again');
select ok(use_recovery_code('user3',:'old') is null,'old codes retired');
select ok(not exists(select 1 from auth.sessions where user_id=:'a2'),'old sessions closed');
select ok(exists(select 1 from notifications where recipient=:'p2' and kind='recoveryUsed') and exists(select 1 from audit_log where operation='recovery_used' and entity=:'p2'),'use is told and logged');
set role authenticated; set request.jwt.claims=:boss;
select denied(format('select approve_recovery(%L,%L,%L)',:c,:'r2','x'),'unavailable');
reset role;

-- One community's Founder never opens a login that another community shares.
select start_recovery('user2',:k5);
select ok(not exists(select 1 from recovery_requests where secret=h(:k5)),'member of two communities gets no request');
select start_recovery('user3',repeat('7',64)) as r5 \gset
insert into memberships(community_id,profile_id,role,status) select m.community_id,:'p2','member','pending' from memberships m where m.community_id<>:c limit 1;
set role authenticated; set request.jwt.claims=:boss;
select denied(format('select approve_recovery(%L,%L,%L)',:c,:'r5','x'),'unavailable');
reset role;
select start_recovery('user3',:k6);
select ok(not exists(select 1 from recovery_requests where secret=h(:k6)),'shared login gets no request');
rollback;
