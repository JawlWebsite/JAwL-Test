-- Synthetic. Members 2 and 3, the Founder is 7. A catalog action recorded for a member.
begin;
\set c '''00000000-0000-0000-0000-000000000001'''
\set boss '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}'''
\set boss1 '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal1"}'''
\set two '''{"sub":"10000000-0000-0000-0000-000000000002","aal":"aal2"}'''
\set three '''{"sub":"10000000-0000-0000-0000-000000000003","aal":"aal2"}'''
\set a '''e2000000-0000-4000-8000-000000000001'''
update memberships set status='active' where community_id=:c and profile_id in
 (select id from profiles where auth_user_id::text in ('10000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000003'));
select id as p2 from profiles where auth_user_id::text='10000000-0000-0000-0000-000000000002' \gset
select id as p3 from profiles where auth_user_id::text='10000000-0000-0000-0000-000000000003' \gset
select id as p7 from profiles where auth_user_id::text='10000000-0000-0000-0000-000000000007' \gset
select '{"name":{"en":"Ride","he":"רכיבה"},"assumptions":"test","active":true,"boundary":"electricity","rate":1000,"cap":100,"dailyCap":100,"weeklyCap":200,
 "photoChecks":["photoActivity"],
 "fields":[{"key":"x1","label":{"en":"Trips","he":"נסיעות"},"unit":"count","min":0,"max":1000,"integer":true}],
 "formula":["*","x1",1000]}'::jsonb as d \gset
create function pg_temp.credit(p uuid,n int,expected numeric,r uuid default gen_random_uuid(),asked boolean default true,photo boolean default false,story text default 'Seen')
returns numeric language sql as $$select credit_action('00000000-0000-0000-0000-000000000001',p,'e2000000-0000-4000-8000-000000000001',1,jsonb_build_object('x1',n),story,r,asked,photo,expected)$$;
create function pg_temp.wallet() returns numeric language sql as
 $$select (my_wallet('00000000-0000-0000-0000-000000000001')#>>'{assets,0,balance}')::numeric$$;
create function pg_temp.photo(r uuid) returns void language sql as $$
 insert into storage.objects values('jawl-proof','00000000-0000-0000-0000-000000000001/'||r||'.jpg',auth.uid()::text,'{"mimetype":"image/jpeg","size":32}')$$;
\set r1 '''e2000000-0000-4000-8000-000000000011'''
\set r2 '''e2000000-0000-4000-8000-000000000012'''
\set r3 '''e2000000-0000-4000-8000-000000000013'''
set role authenticated;
set request.jwt.claims=:two;
select pg_temp.wallet() as w0 \gset
set request.jwt.claims=:boss;
select save_action(:c,:a,0,:'d','{"x1":1}',true);

-- Only the Founder with MFA, for an active member who is someone else.
set request.jwt.claims=:two;
select denied(format('select pg_temp.credit(%L,10,10)',:'p3'),'founder with MFA required');
set request.jwt.claims=:boss1;
select denied(format('select pg_temp.credit(%L,10,10)',:'p2'),'founder with MFA required');
set request.jwt.claims=:boss;
select denied(format('select pg_temp.credit(%L,10,10)',:'p7'),'no self-reward');
select denied(format('select pg_temp.credit(%L,10,10)',gen_random_uuid()),'not an active member of this community');
select denied('select pg_temp.credit(null,10,10)','not an active member of this community');
select set_membership(:c,:'p3','suspended');
select denied(format('select pg_temp.credit(%L,10,10)',:'p3'),'not an active member of this community');
select set_membership(:c,:'p3','active');

-- The member was asked, the story is told and the sum is the calculated one.
select denied(format('select pg_temp.credit(%L,10,10,asked=>%L)',:'p2',x),'ask the member first') from (values ('f'),(null)) v(x);
select denied(format('select pg_temp.credit(%L,10,10,story=>%L)',:'p2',x),'invalid credit') from (values (' '),(null),(repeat('x',1001))) v(x);
select denied(format('select pg_temp.credit(%L,10,10,photo=>null)',:'p2'),'invalid credit');
select denied(format('select pg_temp.credit(%L,10,%s)',:'p2',x),'confirm exact reward') from (values ('11'),('0'),('null')) v(x);
select denied(format('select pg_temp.credit(%L,0,0)',:'p2'),'nothing to credit');
select denied(format('select pg_temp.credit(%L,10,10,photo=>true)',:'p2'),'private proof required');
select denied(format('select credit_action(%L,%L,%L,2,''{"x1":10}'',''Seen'',%L,true,false,10)',:c,:'p2',:a,gen_random_uuid()),'definition changed');
select ok(not exists(select from reports where recorded_by is not null),'a refusal leaves nothing');

-- One credit without a photo, once.
select ok(pg_temp.credit(:'p2',10,10,:r1)=10,'credited');
select ok(pg_temp.credit(:'p2',10,10,:r1)=10,'a repeated request returns the same credit');
select denied(format('select pg_temp.credit(%L,20,20,%L)',:'p2',:r1),'invalid credit');
select denied(format('select pg_temp.credit(%L,10,10,%L)',:'p3',:r1),'invalid credit');
select denied(format('select pg_temp.credit(%L,10,10)',:'p2'),'similar report exists');
select ok((select status='approved' and proof is null and recorded_by=:'p7' and reviewer=:'p7' and trust_version is null and points=10
 and approved_j=10000 and not photo_approved and not share_members and named from reports where id=:r1),'the report names who recorded it');
select ok((select count(*)=1 and bool_and(amount=10 and to_profile=:'p2' and authorized_by=:'p7' and policy_version=1) from ledger where event_key='report:'||:r1),'one ledger entry');
select ok((select count(*)=1 from audit_log where operation='credit_action' and entity=:r1 and actor=:'p7' and new_value->>'asked'='true' and new_value->>'member'=:'p2'),'one audit row of the confirmation');
select ok((select count(*)=1 from audit_log where operation='review_report' and entity=:r1),'and the ordinary approval row');

-- With a photo. Members see it at once without a name, guests never.
select pg_temp.photo(:r2);
select ok(pg_temp.credit(:'p2',20,20,:r2,photo=>true)=20,'credited with a photo');
select ok((select proof like '%'||:r2||'.jpg' and share_members and not share_guests and photo_approved and not named from reports where id=:r2),'the photo is shared without a name');
select photo_key as k2 from reports where id=:r2 \gset

-- The limits of the action count every way of reporting.
select denied(format('select pg_temp.credit(%L,71,71)',:'p2'),'daily reward limit');

-- The member sees it, is told, and gains the points. A similar own report waits.
select set_trust(:c,:'p2',0,'{approve,issue}');
set request.jwt.claims=:two;
select ok((select recorded_by=:'p7' from reports where id=:r1),'the member sees that the Founder reported');
select ok((select count(*)=2 from notifications where kind='credited') and (select count(*)=2 from notifications where kind='reward' and created_at=now()),'and is told about both');
select ok(pg_temp.wallet()=:w0+30,'wallet credited');
select ok((select count(*)=1 from storage.objects where name like '%'||:r2||'.jpg'),'the member may open the photo');
create function pg_temp.shown(k uuid) returns jsonb language sql as $$select x from jsonb_array_elements(spiral('00000000-0000-0000-0000-000000000001')->'photos') x where x->>'key'=k::text$$;
set request.jwt.claims=:three;
select ok(pg_temp.shown(:'k2')->'name'='null' and pg_temp.shown(:'k2')->>'joules'='20000','members see the photo without a name');
select denied(format('select name_photo(%L)',:r2),'unavailable');
set request.jwt.claims=:boss;
select denied(format('select name_photo(%L)',:r2),'unavailable');
set request.jwt.claims='{}';
set role anon;
select ok(not visible_photo(:'k2') and pg_temp.shown(:'k2') is null,'guests do not see it');
select fails(format('select name_photo(%L)',:r2));
set role authenticated;
set request.jwt.claims=:two;
select denied(format('select name_photo(%L)',:r1),'unavailable');
select name_photo(:r2);
select name_photo(:r2);
select ok(pg_temp.shown(:'k2')->>'name' is not null,'the name appears after the member agrees');
select withdraw_photo(:r2);
select ok(not visible_photo(:'k2') and (select points=20 from reports where id=:r2),'the member may remove it and keeps the points');
select denied(format('select name_photo(%L)',:r2),'unavailable');
select fails(format('update reports set share_members=true where id=%L',:r2));
select pg_temp.photo(:r3);
select fails(format('select submit_report(%L,%L,1,''{"x1":10}'',''mine'',%L,true,false)',:c,:a,:r3));
select submit_report(:c,:a,1,'{"x1":10,"_photoActivity":true}','mine',:r3,true,false);
select ok((select status='pending' from reports where id=:r3),'the same action again waits for the Founder');
set request.jwt.claims=:three;
select ok(not exists(select from reports where id in (:r1,:r2)),'other members see nothing');
set request.jwt.claims=:boss;
select review_report(:r3,'rejected','Already credited',null,null,false);

-- An error is corrected like any other reward, and history stays.
select correct_reward(:r1,10,0,'wrong member');
select ok(pg_temp.credit(:'p2',10,10,:r1)=10,'a repeat after a correction credits nothing');
set request.jwt.claims=:two;
select ok(pg_temp.wallet()=:w0+20,'balance after the correction');
reset role;
select ok((select sum(points)=30 from verified_energy where contributor=:'p2' and action_id=:a),'counted as verified energy');
select fails(format('update reports set recorded_by=null where id=%L',:r1));
select fails(format('update reports set share_members=true where id=%L',:r1));
select fails(format('update reports set share_members=true,share_guests=true where id=%L',:r2));
select fails(format('update reports set recorded_by=contributor where id=%L',:r1));
rollback;
