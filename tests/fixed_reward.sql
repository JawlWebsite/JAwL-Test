-- Synthetic. Member 2 reports, the Founder is 7. One jAwL for each approved report (0066).
begin;
\set c '''00000000-0000-0000-0000-000000000001'''
\set boss '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}'''
\set boss1 '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal1"}'''
\set two '''{"sub":"10000000-0000-0000-0000-000000000002","aal":"aal2"}'''
\set three '''{"sub":"10000000-0000-0000-0000-000000000003","aal":"aal2"}'''
\set a '''e6600000-0000-4000-8000-000000000001'''
\set b '''e6600000-0000-4000-8000-000000000002'''
update memberships set status='active' where community_id=:c and profile_id in
 (select id from profiles where auth_user_id::text in ('10000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000003'));
select id as p2 from profiles where auth_user_id::text='10000000-0000-0000-0000-000000000002' \gset
select id as p3 from profiles where auth_user_id::text='10000000-0000-0000-0000-000000000003' \gset
select max(version) as v, max(rate) filter(where version=(select max(version) from currency_rates where community_id=:c)) as rate from currency_rates where community_id=:c \gset
select '{"name":{"en":"Ride","he":"רכיבה"},"assumptions":"test","active":true,"boundary":"electricity","rate":1000,"cap":100,"dailyCap":100,"weeklyCap":200,
 "fields":[{"key":"x1","label":{"en":"Trips","he":"נסיעות"},"unit":"count","min":0,"max":100,"integer":true}],
 "formula":["*","x1",1000]}'::jsonb as d \gset
create function pg_temp.send(a uuid,n int) returns uuid language plpgsql as $$
declare r uuid:=gen_random_uuid(); begin
 insert into storage.objects values('jawl-proof','00000000-0000-0000-0000-000000000001/'||r||'.jpg',auth.uid()::text,'{"mimetype":"image/jpeg","size":32}');
 return submit_report('00000000-0000-0000-0000-000000000001',a,1,case when n is not null then jsonb_build_object('x1',n) end,'test',r,false,false);
end $$;
select ok(not exists(select from currency_rates where fixed is not null or per_day is not null),'nothing changes until the Founder publishes');
set role authenticated;
set request.jwt.claims=:boss;
select save_action(:c,x,0,:'d','{"x1":1}',true) from (values (:a::uuid),(:b::uuid)) v(x);
set request.jwt.claims=:two;
select pg_temp.send(:a,5) as old \gset
select pg_temp.send(:a,7) as old2 \gset

-- Only the Founder with MFA, with a confirmation, against the current version.
select fails(format('select set_reward_rule(%L,%s,1000,1,3,true)',:c,:v));
set request.jwt.claims=:boss1;
select fails(format('select set_reward_rule(%L,%s,1000,1,3,true)',:c,:v));
set request.jwt.claims=:boss;
select denied(format('select set_reward_rule(%L,%s,%s,%s,%s,%s)',:c,ver,:rate,f,n,y),'confirm changed currency rate against current version')
 from (values (:v,'1','3','false'),(:v,'1','3','null'),(:v+1,'1','3','true'),(:v,'null','null','true')) x(ver,f,n,y);
select fails(format('select set_reward_rule(%L,%s,1000,%s,%s,true)',:c,:v,f,n))
 from (values ('0','3'),('-1','3'),('0.0001','3'),('1000001','3'),('''NaN''','3'),('1','0'),('1','1001')) x(f,n);
select ok(set_reward_rule(:c,:v,:rate,1,3,true)=:v+1,'the fixed reward is published');
select ok((select (new_value->>'fixed')::numeric=1 and (new_value->>'per_day')::int=3 and old_value->'fixed'='null' from audit_log
 where operation='publish_currency' order by id desc limit 1),'the change is audited');

-- Earlier reports keep the rule of the day they were sent.
select ok(review_report(:'old','approved',null,null,5,false)=5,'an earlier report is paid by its energy');
select evaluate_report(:'old2','{"x1":8}');
select ok(review_quote(:'old2',null)=8,'also after a corrected quantity');

-- New reports earn one, whatever they saved, and the energy is kept.
set request.jwt.claims=:two;
select ok((estimate_action(:c,:a,1,jsonb_build_object('x1',n))->>'points')::numeric=1,'one for '||n) from unnest(array[1,90]) n;
select pg_temp.send(:b,90) as r1 \gset
select ok((select (estimate->>'points')::numeric=1 and (estimate->>'joules')::numeric=90000 and (estimate->>'fixedReward')::numeric=1 from reports where id=:'r1'),'the report shows both');
set request.jwt.claims=:boss;
select ok((evaluate_report(:'r1','{"x1":40}')->>'points')::numeric=1,'a corrected quantity keeps the reward');
select denied(format('select review_report(%L,''approved'',null,null,40,false)',:'r1'),'confirm exact reward');
select ok(review_report(:'r1','approved',null,null,1,false)=1,'one is paid');
select ok(review_report(:'r1','approved',null,null,1,false)=1,'a repeated approval is harmless');
select ok((select count(*)=1 and sum(amount)=1 from ledger where event_key='report:'||:'r1'),'paid once');
select ok((select approved_j=40000 and points=1 from reports where id=:'r1'),'the energy is recorded in full');

-- The limit counts reports in all actions. The two earlier ones were sent today too.
set request.jwt.claims=:two;
select denied(format('select pg_temp.send(%L,2)',:b),'daily report limit');
select denied(format('select pg_temp.send(%L,null)',:a),'daily report limit');
set request.jwt.claims=:three;
select pg_temp.send(:b,3) as other \gset
select ok((select status='pending' from reports where id=:'other'),'another member has their own limit');
set request.jwt.claims=:boss;
select review_report(:'old2','rejected','Not visible',null,null,false);
set request.jwt.claims=:two;
select pg_temp.send(:b,2) as r2 \gset
select ok(:'r2' is not null,'a refused report frees its place');
set request.jwt.claims=:boss;
select ok(credit_action(:c,:'p2',:a,1,'{"x1":60}','Seen',gen_random_uuid(),true,false,1)=1,'the Founder may record an action beyond the limit, also for one');

-- Without a quantity, and a corrected saving at the decision.
select ok(set_reward_rule(:c,:v+1,:rate,1,null,true)=:v+2,'the limit can be cleared');
set request.jwt.claims=:two;
select pg_temp.send(:b,null) as r3 \gset
set request.jwt.claims=:boss;
select fails(format('select review_report(%L,''approved'',null,null,1,false)',:'r3'));
select evaluate_report(:'r3','{"x1":4}');
select ok(review_report(:'r3','approved','Shorter',3000,1,false)=1,'a corrected saving keeps the reward');
select ok((select approved_j=3000 and points=1 from reports where id=:'r3'),'and is recorded');

-- A trusted member is paid one at once. A report that saved nothing waits for a person.
select set_trust(:c,:'p3',0,'{approve,issue}');
set request.jwt.claims=:three;
select pg_temp.send(:a,30) as t1 \gset
select pg_temp.send(:a,0) as t2 \gset
select ok((select status='approved' and points=1 and approved_j=30000 from reports where id=:'t1'),'approved at once for one');
select ok((select status='pending' from reports where id=:'t2'),'nothing saved is not approved at once');

-- An older website changes only the rate. Then back to the energy.
set request.jwt.claims=:boss;
select ok(publish_currency(:c,:v+2,:rate+1,true)=:v+3,'the old function still works');
select ok((select fixed=1 and per_day is null from currency_rates where community_id=:c and version=:v+3),'and keeps the fixed reward');
select ok(set_reward_rule(:c,:v+3,1000,null,null,true)=:v+4,'back to the energy');
select ok((estimate_action(:c,:a,1,'{"x1":9}')->>'points')::numeric=9,'new reports follow the energy again');
select fails('update currency_rates set fixed=2');
reset role;
select fails('update currency_rates set fixed=2');
select fails('delete from currency_rates');
rollback;
