-- Independent review tests (Claude). Self-contained fixtures. Synthetic data only.
\set c '''00000000-0000-0000-0000-000000000001'''
\set a '''00000000-0000-0000-0000-000000000003'''
\set act '''71000000-0000-0000-0000-000000000001'''
create function u(n int) returns uuid language sql immutable as $$select ('10000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid$$;
create function pid(n int) returns uuid language sql security definer set search_path=public as $$select id from profiles where auth_user_id=u(n)$$;
create function ok(b boolean,n text) returns void language plpgsql as $$ begin if b is not true then raise exception 'FAIL %',n; end if; raise notice 'PASS %',n; end $$;
create function fails(q text,n text) returns void language plpgsql as $$ begin
 begin execute q; exception when others then raise notice 'PASS denied: %',n; return; end; raise exception 'FAIL allowed: %',n; end $$;
create function as_user(n int,aal text default 'aal2') returns void language sql as $$select set_config('request.jwt.claims',json_build_object('sub',u(n),'aal',aal)::text,false)$$;
create function fund(n int,amt numeric) returns void language sql as $$
 insert into ledger(community_id,asset_id,type,to_profile,amount,event_key) values('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000003','reward',pid(n),amt,'fund:'||n||':'||gen_random_uuid())$$;
create function mkuser(n int,name text,st text default 'active') returns void language plpgsql as $$ declare p uuid; begin
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values(u(n),name||'@users.jawl.invalid',now(),'{"jawl_community":"00000000-0000-0000-0000-000000000001"}');
 insert into profiles(auth_user_id,username,display_name) values(u(n),name,name) returning id into p;
 insert into memberships(community_id,profile_id,status) values('00000000-0000-0000-0000-000000000001',p,st); end $$;
select mkuser(1,'rev_founder'); select bootstrap_founder(:c,u(1));
select mkuser(2,'rev_member2'); select mkuser(3,'rev_member3'); select mkuser(5,'rev_whale'); select mkuser(6,'rev_zero'); select mkuser(7,'rev_susp','suspended'); select mkuser(8,'rev_out','rejected');
select fund(2,300); select fund(3,100); select fund(5,600);

-- ===== calculation math (action_quote is internal; called as owner)
create function def(rate numeric,cap numeric,formula jsonb,integ boolean default false) returns jsonb language sql as $$
 select jsonb_build_object('name',jsonb_build_object('en','T','he','ט'),'boundary','electricity','active',true,'assumptions','test','rate',rate,'cap',cap,
 'fields',jsonb_build_array(jsonb_build_object('key','x1','label',jsonb_build_object('en','x','he','x'),'unit','count','integer',integ,'min',0.01,'max',1000)),'formula',formula)$$;
select ok((action_quote(def(1000,100000,'["*","x1",5040000]'),'{"x1":1}')->>'points')::numeric=5040,'spec: 1.4 kWh dryer cycle = 5,040 JAwL');
select ok((action_quote(def(1000,100000,'["*","x1",["-",2000000,800000]]'),'{"x1":10}')->>'joules')::numeric=12000000,'spec: bus 10 km saves 12 MJ');
select ok((action_quote(def(1000,100000,'["*","x1",["-",2000000,0]]'),'{"x1":10}')->>'points')::numeric=20000,'spec: walking 10 km, car 2 MJ/km');
select ok((action_quote(def(1000,100000,'["*","x1",1]'),'{"x1":1000}')->>'points')::numeric=1,'1,000 J = 1 JAwL');
select ok((action_quote(def(1000,10,'["*","x1",5040000]'),'{"x1":1}')->>'points')::numeric=10,'cap limits points');
select ok((action_quote(def(500,100000,'["*","x1",1000]'),'{"x1":1}')->>'points')::numeric=2,'rate change scales points');
select fails($$select action_quote(def(1000,1e5,'["*","x1",5040000]',true),'{"x1":1.5}')$$,'integer field rejects 1.5');
select fails($$select action_quote(def(1000,1e5,'["-",1,"x1"]'),'{"x1":5}')$$,'negative savings');
select fails($$select action_quote(def(1000,1e5,'["/",1,["-","x1","x1"]]'),'{"x1":5}')$$,'division by zero');
select fails($$select action_quote(def(1000,1e5,'["pow","x1",2]'),'{"x1":5}')$$,'unknown operator');
select fails($$select action_quote(def(1000,1e5,'["*",["*","x1",1e12],["*","x1",1e12]]'),'{"x1":900}')$$,'overflow guard');
select fails($$select action_quote(def(1000,1e5,'"y"'),'{"x1":5}')$$,'unknown variable');
select fails($$select action_quote(def(1000,1e5,'["*","x1",1]'),'{"x1":5,"z":1}')$$,'unexpected input');
select fails($$select action_quote(def(1000,1e5,'["*","x1",1]'),'{"x1":"5"}')$$,'string input rejected');
select ok((action_quote(def(1000,1e5,'["*","x1",1234.5678]'),'{"x1":1}')->>'points')::numeric=1.235,
 'legacy versions retain rounding to nearest thousandth');

do $$ declare v numeric; begin
 foreach v in array array['NaN'::numeric,'Infinity','-Infinity'] loop
  begin
   perform fund(6,v);
   raise exception 'nonfinite ledger amount accepted';
  exception when check_violation then raise notice 'PASS denied ledger %',v; end;
  begin
   update balances set balance=v where profile_id=pid(2);
   raise exception 'nonfinite balance accepted or fixture missing';
  exception when check_violation then raise notice 'PASS denied balance %',v; end;
 end loop;
end $$;

-- ===== voting: pure tally math on synthetic snapshots
create function mkvote(w numeric[],yes boolean[],q numeric,th numeric) returns uuid language plpgsql as $$
declare p uuid:=gen_random_uuid(); pv int; pr uuid; i int; begin
 select max(version)+1 into pv from voting_policies where community_id='00000000-0000-0000-0000-000000000001';
 insert into voting_policies values('00000000-0000-0000-0000-000000000001',pv,'linear',7,q,th,true);
 insert into proposals(id,community_id,author,title,category,description,rationale,policy,state,asset_id,opened_at,deadline)
  values(p,'00000000-0000-0000-0000-000000000001',pid(6),'t','c','d','r',pv,'voting','00000000-0000-0000-0000-000000000003',now(),now()+interval '1 day');
 for i in 1..array_length(w,1) loop
  insert into profiles(username,display_name) values('syn'||gen_random_uuid(),'s') returning id into pr;
  insert into vote_weights values(p,pr,w[i]);
  if yes[i] is not null then insert into ballots values(p,pr,yes[i]); end if;
 end loop; return p; end $$;
create temp table vp as select * from (values
 ('q20',mkvote('{200,800}','{t,null}',20,50)),('q19',mkvote('{199.99,800.01}','{t,null}',20,50)),
 ('s50',mkvote('{100,100}','{t,f}',20,50)),('s50p',mkvote('{100.001,100}','{t,f}',20,50)),
 ('zero',mkvote('{0,0}','{null,null}',0,50)),('nobal',mkvote('{100}','{null}',0,0)),
 ('part',mkvote('{300,100,600}','{t,f,null}',20,50))) t(k,p);
grant select on vp to authenticated;
select as_user(2); set role authenticated;
select ok((tally((select p from vp where k='q20'))->>'passed')::boolean,'quorum exactly 20% passes');
select ok(not (tally((select p from vp where k='q19'))->>'passed')::boolean,'quorum 19.99% fails');
select ok(not (tally((select p from vp where k='s50'))->>'passed')::boolean,'support exactly 50% fails (needs more than 50%)');
select ok((tally((select p from vp where k='s50p'))->>'passed')::boolean,'support just over 50% passes');
select ok(not (tally((select p from vp where k='zero'))->>'passed')::boolean,'zero total weight never passes');
select ok(not (tally((select p from vp where k='nobal'))->>'passed')::boolean,'no ballots never passes even with zero quorum');
select ok((tally((select p from vp where k='part'))->>'participation')::numeric=40,'participation percentage');
reset role;

-- ===== voting: snapshot, models, deadline, founder independence
select as_user(6); set role authenticated;
select propose(:c,gen_random_uuid(),'T','C','D','R',true) as p \gset
select ok((select author=pid(6) from proposals where id=:'p'),'zero-balance member can propose');
select as_user(5); select fails(format('select review_proposal(%L,''voting'',null)',:'p'),'whale cannot publish proposals (balance is not authority)');
select fails(format('select set_voting_policy(%L,1,''equal'',7,20,50,true)',:c),'whale cannot change voting rules');
select as_user(1,'aal1'); select fails(format('select review_proposal(%L,''voting'',null)',:'p'),'founder without MFA cannot publish');
select as_user(1); select review_proposal(:'p','voting',null);
reset role;
select ok((select sum(weight)=1000 and count(*)=(select count(*) from memberships where status='active' and community_id=:c) from vote_weights where proposal=:'p'),'snapshot covers every active member, total 1,000');
select ok((select weight=0 from vote_weights where proposal=:'p' and profile_id=pid(1)),'founder role adds no voting weight');
select ok(not exists(select 1 from vote_weights where proposal=:'p' and profile_id in(pid(7),pid(8))),'suspended and rejected members have no weight');
select as_user(5); set role authenticated; select transfer(:c,:a,pid(2),500,gen_random_uuid(),'Thanks'); reset role;
select fund(6,50); select mkuser(9,'rev_late'); select fund(9,77);
select ok((select weight=600 from vote_weights where proposal=:'p' and profile_id=pid(5)) and (select weight=300 from vote_weights where proposal=:'p' and profile_id=pid(2)),'later transfer does not change snapshot');
select ok(not exists(select 1 from vote_weights where proposal=:'p' and profile_id=pid(9)),'member admitted after opening has no weight');
select as_user(9); set role authenticated; select fails(format('select vote(%L,true)',:'p'),'late member cannot vote'); reset role;
select as_user(6); set role authenticated; select fails(format('select vote(%L,true)',:'p'),'zero-weight proposer cannot vote'); reset role;
select as_user(5); set role authenticated; select vote(:'p',true); select vote(:'p',false); select vote(:'p',true); reset role;
select ok((select count(*)=1 from ballots where proposal=:'p'),'one ballot per member however many changes');
select policy as pol0 from proposals where id=:'p' \gset
select as_user(1); set role authenticated; select set_voting_policy(:c,(select max(version) from voting_policies where community_id=:c),'equal',1,90,90,false); reset role;
select as_user(2); set role authenticated; select (tally(:'p')->>'total')::numeric as tot \gset
reset role;
select ok((select policy=:pol0 from proposals where id=:'p') and :tot=1000,'policy change leaves the open vote untouched');
select as_user(2); set role authenticated; select fails(format('select close_vote(%L)',:'p'),'cannot close before deadline'); reset role;
update proposals set deadline=now()-interval '1 second' where id=:'p';
select as_user(2); set role authenticated; select fails(format('select vote(%L,false)',:'p'),'no votes after deadline'); select close_vote(:'p'); reset role;
select ok((select state='closed' and passed from proposals where id=:'p'),'closed with result: whale 600 of 1000 voted yes');
select as_user(2); set role authenticated; select fails(format('select close_vote(%L)',:'p'),'second close refused'); reset role;
select as_user(8); set role authenticated; select fails(format('select close_vote(%L)',:'p'),'non-member cannot close votes'); reset role;
-- sqrt / equal / earned models and the admission guard
select as_user(1); set role authenticated;
select set_voting_policy(:c,(select max(version) from voting_policies where community_id=:c),'sqrt',7,20,50,true);
select as_user(6); select propose(:c,gen_random_uuid(),'T','C','D','R',true) as p2 \gset
select as_user(1); select review_proposal(:'p2','voting',null); reset role;
select ok((select weight=round(sqrt(pid_bal),9) from vote_weights w join (select profile_id,balance pid_bal from balances) b using(profile_id) where proposal=:'p2' and profile_id=pid(3)),'sqrt model weight = sqrt(balance)');
select as_user(1); set role authenticated;
select set_voting_policy(:c,(select max(version) from voting_policies where community_id=:c),'earned',7,20,50,true);
select as_user(6); select propose(:c,gen_random_uuid(),'T','C','D','R',true) as p3 \gset
select as_user(1); select review_proposal(:'p3','voting',null); reset role;
select ok((select weight=300+0 from vote_weights where proposal=:'p3' and profile_id=pid(2)),'earned model ignores transferred balance (u2 earned 300, received 500)');
-- equal model refused while admissions are automatic
select as_user(1); set role authenticated;
select publish_config(:c,'{"registration_mode":"open"}',coalesce((select max(version) from config_versions where community_id=:c),0),'test');
select set_voting_policy(:c,(select max(version) from voting_policies where community_id=:c),'equal',7,20,50,true);
select as_user(6); select propose(:c,gen_random_uuid(),'T','C','D','R',true) as p4 \gset
select as_user(1); select fails(format('select review_proposal(%L,''voting'',null)',:'p4'),'equal-weight vote refused while open registration creates accounts freely');
select publish_config(:c,'{"registration_mode":"approval"}',(select max(version) from config_versions where community_id=:c),'test');
select review_proposal(:'p4','voting',null); reset role;
select ok((select count(*)=(select count(*) from memberships where community_id=:c and status='active') and min(weight)=1 and max(weight)=1 from vote_weights where proposal=:'p4'),'equal model: weight 1 per active member');
-- governance gaps
do $$ declare ok1 boolean:=false; begin
 begin insert into communities(id,slug,name) values('00000000-0000-0000-0000-0000000000d9','second','Second');
  insert into memberships(community_id,profile_id,status) values('00000000-0000-0000-0000-0000000000d9',pid(2),'active');
  perform set_config('request.jwt.claims',json_build_object('sub',u(2))::text,true);
  execute 'set local role authenticated';
  perform propose('00000000-0000-0000-0000-0000000000d9',gen_random_uuid(),'T','C','D','R',false); ok1:=true; raise exception 'undo';
 exception when others then execute 'reset role'; end;
 perform ok(ok1,'a newly created community can accept proposals'); end $$;

-- ===== issuance, wallet and transfers (u2, u3 members; founder = u1)
insert into action_versions(community_id,action_id,version,published,definition,sample)
 values(:c,:act,1,true,def(1000,100000,'["*","x1",5040000]',true),'{"x1":1}');
create function mkreport(n int,x numeric,rid uuid) returns void language plpgsql as $$ begin
 insert into storage.objects values('jawl-proof','00000000-0000-0000-0000-000000000001/'||rid||'.jpg',u(n)::text,'{"mimetype":"image/jpeg","size":32}');
 perform set_config('request.jwt.claims',json_build_object('sub',u(n),'aal','aal2')::text,true);
 execute 'set local role authenticated';
 perform submit_report('00000000-0000-0000-0000-000000000001','71000000-0000-0000-0000-000000000001',1,jsonb_build_object('x1',x),'d',rid,false,false);
 execute 'reset role'; end $$;
select gen_random_uuid() as r1, gen_random_uuid() as r2, gen_random_uuid() as r3, gen_random_uuid() as r4, gen_random_uuid() as r5 \gset
select mkreport(2,2,:'r1'); select mkreport(2,1,:'r2'); select mkreport(1,2,:'r3'); select mkreport(3,1,:'r4'); select mkreport(2,1,:'r5');
select as_user(1); set role authenticated;
select fails(format('select review_report(%L,''approved'',null,null,1,false)',:'r1'),'approval needs the exact reward confirmed');
select fails(format('select review_report(%L,''approved'',null,3,15120,false)',:'r1'),'changed energy needs a reason');
select ok(review_report(:'r1','approved',null,null,10080,false)=10080,'2 dryer cycles = 10,080 JAwL');
select ok(review_report(:'r1','approved',null,null,10080,false)=10080,'repeat approval is idempotent');
select review_report(:'r2','rejected','no proof',null,null,false);
select fails(format('select review_report(%L,''approved'',null,null,5040,false)',:'r2'),'rejected report cannot be approved later');
select ok(review_report(:'r3','approved',null,null,0,false)=0,'founder own action earns nothing');
reset role;
update memberships set status='suspended' where profile_id=pid(3);
select as_user(1); set role authenticated;
select fails(format('select review_report(%L,''approved'',null,null,5040,false)',:'r4'),'reward to a suspended member is refused');
select review_report(:'r4','rejected','member suspended',null,null,false);
reset role; update memberships set status='active' where profile_id=pid(3);
select ok((select count(*)=1 from ledger where event_key='report:'||:'r1') and not exists(select 1 from ledger where event_key in('report:'||:'r2','report:'||:'r3','report:'||:'r4')),'ledger holds exactly the approved reward');
select as_user(2); set role authenticated;
select ok((my_wallet(:c)->'savings'->>'electricity')::numeric=10080000,'wallet shows savings per boundary from approved joules');
-- transfers
select fails(format('select transfer(%L,%L,%L,1,gen_random_uuid(),''Thanks'')',:c,:a,pid(2)),'cannot transfer to self');
select fails(format('select transfer(%L,%L,%L,1,gen_random_uuid(),''Thanks'')',:c,:a,pid(7)),'cannot transfer to suspended member');
select fails(format('select transfer(%L,%L,%L,1,gen_random_uuid(),''Thanks'')',:c,:a,pid(8)),'cannot transfer to rejected member');
select fails(format('select transfer(%L,%L,%L,1e12,gen_random_uuid(),''Thanks'')',:c,:a,pid(3)),'cannot overspend');
select fails(format('select transfer(%L,%L,%L,0.0001,gen_random_uuid(),''Thanks'')',:c,:a,pid(3)),'precision beyond 3 decimals refused, not rounded');
select fails(format('select transfer(%L,%L,%L,''NaN'',gen_random_uuid(),''Thanks'')',:c,:a,pid(3)),'NaN transfer refused');
select fails(format('select transfer(%L,%L,%L,''Infinity'',gen_random_uuid(),''Thanks'')',:c,:a,pid(3)),'Infinity transfer refused');
select fails(format('select transfer(%L,%L,%L,0,gen_random_uuid(),''Thanks'')',:c,:a,pid(3)),'zero transfer refused');
select fails(format('select transfer(%L,%L,%L,-5,gen_random_uuid(),''Thanks'')',:c,:a,pid(3)),'negative transfer refused');
select gen_random_uuid() as rq \gset
select transfer(:c,:a,pid(3),1.5,:'rq','Thanks') as t1 \gset
select ok(transfer(:c,:a,pid(3),1.5,:'rq','Thanks')=:t1::bigint,'replayed request returns the same receipt');
select fails(format('select transfer(%L,%L,%L,2,%L,''Thanks'')',:c,:a,pid(3),:'rq'),'same request id with another amount refused');
reset role;
select ok((select count(*)=1 from ledger where from_profile=pid(2) and amount=1.5),'replay debited once');
select ok(not exists(select 1 from balances b where balance<>coalesce((select sum(amount) from ledger where to_profile=b.profile_id and asset_id=b.asset_id),0)-coalesce((select sum(amount) from ledger where from_profile=b.profile_id and asset_id=b.asset_id),0)),'every balance equals its ledger history');
