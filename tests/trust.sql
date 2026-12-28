-- Synthetic. Members 2 and 3, the Founder is 7. Permissions for automatic decisions.
begin;
\set c '''00000000-0000-0000-0000-000000000001'''
\set boss '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}'''
\set boss1 '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal1"}'''
\set two '''{"sub":"10000000-0000-0000-0000-000000000002","aal":"aal2"}'''
\set three '''{"sub":"10000000-0000-0000-0000-000000000003","aal":"aal2"}'''
\set a '''e1000000-0000-4000-8000-000000000001'''
\set b '''e1000000-0000-4000-8000-000000000002'''
update memberships set status='active' where community_id=:c and profile_id in
 (select id from profiles where auth_user_id::text in ('10000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000003'));
select id as p2 from profiles where auth_user_id::text='10000000-0000-0000-0000-000000000002' \gset
select id as p3 from profiles where auth_user_id::text='10000000-0000-0000-0000-000000000003' \gset
select id as p7 from profiles where auth_user_id::text='10000000-0000-0000-0000-000000000007' \gset
select '{"name":{"en":"Ride","he":"רכיבה"},"assumptions":"test","active":true,"boundary":"electricity","rate":1000,"cap":100,"dailyCap":100,"weeklyCap":200,
 "fields":[{"key":"x1","label":{"en":"Trips","he":"נסיעות"},"unit":"count","min":0,"max":100,"integer":true}],
 "formula":["*","x1",1000]}'::jsonb as d \gset
create function pg_temp.send(a uuid,n int,shared boolean default false) returns uuid language plpgsql as $$
declare r uuid:=gen_random_uuid(); begin
 insert into storage.objects values('jawl-proof','00000000-0000-0000-0000-000000000001/'||r||'.jpg',auth.uid()::text,'{"mimetype":"image/jpeg","size":32}');
 return submit_report('00000000-0000-0000-0000-000000000001',a,1,jsonb_build_object('x1',n),'test',r,shared,false);
end $$;
create function pg_temp.wallet() returns numeric language sql as
 $$select (my_wallet('00000000-0000-0000-0000-000000000001')#>>'{assets,0,balance}')::numeric$$;
set role authenticated;
set request.jwt.claims=:boss;
select save_action(:c,:a,0,:'d','{"x1":1}',true);
select save_action(:c,:b,0,:'d'::jsonb-'{dailyCap,weeklyCap}'::text[],'{"x1":1}',true);

-- Only the Founder with MFA grants, and only to an active ordinary member.
set request.jwt.claims=:boss1;
select fails(format('select set_trust(%L,%L,0,%L)',:c,:'p2','{approve}'));
set request.jwt.claims=:two;
select fails(format('select set_trust(%L,%L,0,%L)',:c,:'p2','{approve}'));
set request.jwt.claims=:boss;
select denied(format('select set_trust(%L,%L,0,%L)',:c,:'p7','{approve}'),'active member required');
select denied(format('select set_trust(%L,%L,0,%L)',:c,gen_random_uuid(),'{approve}'),'active member required');
select denied(format('select set_trust(%L,%L,0,%L)',:c,:'p2',x),'invalid permissions') from (values ('{admin}'),('{approve,NULL}'),(null),('{approve,approve,issue,photo}')) v(x);
select ok(set_trust(:c,:'p2',0,'{}')=0,'nothing to change writes nothing');

-- All permissions start off.
set request.jwt.claims=:two;
select pg_temp.wallet() as w0 \gset
select pg_temp.send(:a,1,true) as plain \gset
select ok((select status='pending' and trust_version is null from reports where id=:'plain'),'without a permission a report waits');

set request.jwt.claims=:boss;
select ok(set_trust(:c,:'p2',0,'{issue,approve,approve}')=1,'first permissions');
select ok(set_trust(:c,:'p2',0,'{approve,issue}')=1,'a repeated request changes nothing');
select denied(format('select set_trust(%L,%L,0,%L)',:c,:'p2','{photo}'),'permissions changed, reload');
select ok((select permissions='{approve,issue}' and granted_by=:'p7' from trust_grants),'grant names the Founder');
select ok((select count(*)=1 from audit_log where operation='set_trust' and entity=:'p2'),'one audit row for one change');

-- Prospective, atomic and once. The photo decision stays with the Founder.
set request.jwt.claims=:two;
select ok((select status='pending' from reports where id=:'plain'),'a grant does not reach earlier reports');
select ok((select count(*)=1 from trust_grants),'a member reads their own permissions');
select pg_temp.send(:a,10,true) as paid \gset
select ok((select status='approved' and approved_j=10000 and points=10 and reviewer is null and trust_version=1
 and awaiting='{photo}' and not photo_approved from reports where id=:'paid'),'approved and issued in the submission');
select ok(pg_temp.wallet()=:w0+10,'wallet credited');
select ok(submit_report(:c,:a,1,'{"x1":10}','test',:'paid',true,false)=:'paid','retry returns the same report');
select ok(pg_temp.wallet()=:w0+10,'retry credits nothing');
select ok(not visible_photo((select photo_key from reports where id=:'paid')),'photo waits for its own decision');
select fails(format('select finish_report(%L,''photo'',true)',:'paid'));
select fails(format('select set_trust(%L,%L,1,%L)',:c,:'p2','{approve,issue,photo}'));
select ok((select count(*)=0 from audit_log),'a permission opens no audit log');
-- Similar report, unlimited action, reached limit, no points and missing proof.
select pg_temp.send(:a,10) as again \gset
select pg_temp.send(:b,5) as free \gset
select pg_temp.send(:a,95) as over \gset
select pg_temp.send(:a,0) as zero \gset
select ok((select count(*)=4 from reports where id in (:'again',:'free',:'over',:'zero') and status='pending' and points is null and awaiting='{}'),
 'similar, unlimited, over the limit and zero reports wait');
select ok(pg_temp.wallet()=:w0+10,'waiting reports credit nothing');
select fails(format('select submit_report(%L,%L,1,''{"x1":3}'',''test'',%L,false,false)',:c,:a,gen_random_uuid()));
set request.jwt.claims=:three;
select ok((select count(*)=0 from trust_grants),'other members see no permissions');
select pg_temp.send(:a,10) as other \gset
select ok((select status='pending' from reports where id=:'other'),'a permission covers one member');
set request.jwt.claims=:boss;
select ok((select count(*)=1 from audit_log where operation='trusted_report' and actor is null and entity=:'paid'
 and new_value->>'granted_by'=:'p7' and new_value->>'trust'='1'),'automatic decision is audited');
select ok((select authorized_by=:'p7' and policy_version=1 and amount=10 from ledger where event_key='report:'||:'paid'),'credit names its authority and version');
select ok(report_matches(:c,array[:'again',:'over']::uuid[])=jsonb_build_object(:'again',1),'the Founder sees the same similar report');
select fails(format('select finish_report(%L,''photo'',false)',:'paid'));
select finish_report(:'paid','photo',true);
select ok(visible_photo((select photo_key from reports where id=:'paid')),'the Founder shares the photo');
select finish_report(:'paid','photo',true);
select denied(format('select finish_report(%L,''photo'',false,null,''no'')',:'paid'),'already decided');
select denied(format('select finish_report(%L,''issue'',false,null,''no'')',:'paid'),'already decided');
select denied(format('select finish_report(%L,''photo'',true)',:'again'),'already decided');

-- Approval without issuance. The points wait and keep their place in the limits.
select set_trust(:c,:'p2',1,'{approve,photo}');
set request.jwt.claims=:two;
select pg_temp.send(:a,60,true) as held \gset
select ok((select status='approved' and points is null and awaiting='{issue}' and photo_approved from reports where id=:'held'),'approved, shared and not issued');
select ok(pg_temp.wallet()=:w0+10,'approval alone credits nothing');
select ok((my_wallet(:c)->>'pending')::numeric>=60,'waiting points are shown');
select pg_temp.send(:a,40) as crowded \gset
select ok((select status='pending' from reports where id=:'crowded'),'waiting points count in the daily limit');
set request.jwt.claims=:boss;
select ok((founder_dashboard(:c)#>>'{counts,reviewQueue}')::int>=1,'overview reads with waiting points');
select denied(format('select review_report(%L,''approved'',null,null,40,false)',:'crowded'),'daily reward limit');
select denied(format('select finish_report(%L,''issue'',true,59)',:'held'),'confirm exact reward');
select ok(finish_report(:'held','issue',true,60)=60,'the Founder issues the points');
select ok(finish_report(:'held','issue',true,60)=60,'issued once');
select ok((select count(*)=1 from ledger where event_key='report:'||:'held' and amount=60),'one credit');
set request.jwt.claims=:two;
select ok(pg_temp.wallet()=:w0+70,'wallet credited after the decision');
select pg_temp.send(:a,20,true) as refused \gset
select withdraw_photo(:'refused');
select ok(not visible_photo((select photo_key from reports where id=:'refused')),'a member withdraws an automatic photo');
set request.jwt.claims=:boss;
select denied(format('select finish_report(%L,''issue'',false,null,'' '')',:'refused'),'reason required');
select ok(finish_report(:'refused','issue',false,null,'Already counted')=0,'points declined with a reason');
select ok((select status='approved' and points=0 and awaiting='{}' and note='Already counted' from reports where id=:'refused'),'the energy stays approved');

-- Issuance alone changes nothing before the Founder approves, and then pays at once.
select set_trust(:c,:'p2',2,'{issue}');
set request.jwt.claims=:two;
select pg_temp.send(:a,7) as manual \gset
select ok((select status='pending' and points is null from reports where id=:'manual'),'issuance alone does not approve');
set request.jwt.claims=:boss;
select review_report(:'manual','approved',null,null,7,false);
set request.jwt.claims=:two;
select ok(pg_temp.wallet()=:w0+77,'manual approval issues at once');

-- A photo of a discovery, never its energy.
set request.jwt.claims=:boss;
select set_discovery_policy(:c,(select coalesce(max(version),0) from discovery_policies where community_id=:c),true,20);
select set_trust(:c,:'p2',3,'{approve,issue,photo}');
set request.jwt.claims=:two;
select gen_random_uuid() as open \gset
select gen_random_uuid() as closed \gset
insert into storage.objects select 'jawl-proof',:c||'/'||x||'.jpg',auth.uid()::text,'{"mimetype":"image/jpeg","size":32}' from unnest(array[:'open',:'closed']) x;
select submit_discovery(:c,:'open','Shade',true,false);
select submit_discovery(:c,:'closed','Private shade',false,false);
select ok((select approved and reviewer is null and trust_version=4 from discovery_publications where discovery=:'open'),'a discovery photo with consent is shared');
select ok(not exists(select from discovery_publications where discovery=:'closed'),'no consent, no publication');
select ok(not exists(select from discovery_energy where discovery=:'open') and pg_temp.wallet()=:w0+77,'its energy still waits for the Founder');

-- Revocation applies to later reports. Suspension ends every permission.
set request.jwt.claims=:boss;
select set_trust(:c,:'p2',4,'{}');
set request.jwt.claims=:two;
select pg_temp.send(:a,2) as later \gset
select ok((select status='pending' from reports where id=:'later'),'revocation applies at once');
select ok((select status='approved' and points=60 from reports where id=:'held'),'earlier decisions stay');
set request.jwt.claims=:boss;
select set_trust(:c,:'p2',5,'{approve,issue}');
select set_membership(:c,:'p2','suspended');
select set_membership(:c,:'p2','active');
select ok((select permissions='{}' from trust_grants where profile_id=:'p2' order by version desc limit 1),'a returning member starts without permissions');
reset role;
select fails('update trust_grants set permissions=''{}''');
select fails('delete from trust_grants');
select ok(not exists(select from (select profile_id,sum(n) n from (
  select to_profile profile_id,amount n from ledger where to_profile=:'p2' union all
  select from_profile,-amount from ledger where from_profile=:'p2') m group by 1) x join balances b using(profile_id) where b.balance<>x.n),'balance equals the ledger');
rollback;
