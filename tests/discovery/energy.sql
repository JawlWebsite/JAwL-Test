\set c '''00000000-0000-0000-0000-000000000001'''
\set rid '''42000000-0000-0000-0000-000000000005'''
\set own '''43000000-0000-0000-0000-000000000001'''
\set calc '''{"formula":"25 x 100","assumptions":"25 W","measurements":"100 s","references":"fixture"}'''
select photo_key as k from discoveries where id=:rid \gset
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select denied(format('select discovery_quote(%L,2500,1)',:rid),'unavailable');
select denied(format('select decide_energy(%L,''rejected'',''no'',''{}'',null,null,null,null,null)',:rid),'unavailable');
select fails('select * from verified_energy');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal1"}';
select denied(format('select set_discovery_rewards(%L,0,1000,5,''down'',3,10)',:c),'founder with MFA required');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal2"}';
select denied(format('select discovery_quote(%L,2500,1)',:rid),'stale policy');
select set_discovery_rewards(:c,0,1000,5,'down',3,10);
select publish_currency(:c,1,1000000,true);
select ok(discovery_quote(:rid,2500.9,1)::numeric=2.5 and discovery_quote(:rid,99999,1)::numeric=5,'server rounding and cap');
select publish_currency(:c,2,1000,true);
select denied(format('select decide_energy(%L,''approved'',''test'',''{}'',%L,''electricity'',2500,1,2.6)',:rid,:calc),'confirm exact reward');
select denied(format('select decide_energy(%L,''approved'',''test'',array[gen_random_uuid()],%L,''electricity'',2500,1,2.5)',:rid,:calc),'invalid sources');
select denied(format('select decide_energy(%L,''approved'',''test'',''{}'',''{}'',''electricity'',2500,1,2.5)',:rid),'invalid calculation');
insert into storage.objects values('jawl-proof',:c||'/'||:own||'.jpg',auth.uid()::text,'{"mimetype":"image/jpeg","size":32}');
select submit_discovery(:c,:own,'Founder activity',true,false);
select review_discovery_photo(:own,true,'safe');
select ok(discovery_quote(:own,2500,1)::numeric=0,'Founder earns nothing');
select denied(format('select decide_energy(%L,''approved'',''test'',''{}'',%L,''electricity'',2500,1,2.5)',:own,:calc),'confirm exact reward');
select decide_energy(:own,'undetermined','insufficient documentation','{}',null,null,null,null,null);
select ok(exists(select from jsonb_array_elements(spiral(:c)->'photos') item where item->>'assessment'='undetermined'
 and item->>'joules' is null),'unmeasured photo remains');
reset role;
create function test_approve() returns text language sql as $$
 select decide_energy('42000000-0000-0000-0000-000000000005','approved','combined evidence',
 array(select id from energy_assessments where kind='estimate' order by id),
 '{"formula":"25 x 100","assumptions":"25 W","measurements":"100 s","references":"fixture"}',
 'electricity',2500,1,2.5)
$$;
