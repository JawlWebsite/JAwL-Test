\set c '''00000000-0000-0000-0000-000000000001'''
\set cx '''00000000-0000-0000-0000-0000000000ee'''
create function u(n int) returns uuid language sql immutable as $$select ('10000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid$$;
create function pid(n int) returns uuid language sql security definer set search_path=public as $$select id from profiles where auth_user_id=u(n)$$;
create function ok(b boolean,n text) returns void language plpgsql as $$ begin if b is not true then raise exception 'FAIL %',n; end if; raise notice 'PASS %',n; end $$;
create function fails(q text,n text) returns void language plpgsql as $$ begin begin execute q; exception when others then raise notice 'PASS denied: %',n; return; end; raise exception 'FAIL allowed: %',n; end $$;
create function as_user(n int,aal text default 'aal2') returns void language sql as $$select set_config('request.jwt.claims',json_build_object('sub',u(n),'aal',aal)::text,false)$$;
create function mkuser(n int,name text,st text default 'active') returns void language plpgsql as $$ declare p uuid; begin
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values(u(n),name||'@users.jawl.invalid',now(),'{"jawl_community":"00000000-0000-0000-0000-000000000001"}');
 insert into profiles(auth_user_id,username,display_name) values(u(n),name,name) returning id into p;
 insert into memberships(community_id,profile_id,status) values('00000000-0000-0000-0000-000000000001',p,st); end $$;
create function pub(n int) returns text language sql immutable as $$select 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE'||repeat(chr(65+n),60)||'=='$$;
create function ready(n int,name text) returns void language plpgsql as $$ begin  -- member with a cooled-down key and an authorized-eligible state
 perform mkuser(n,name); perform set_config('request.jwt.claims',json_build_object('sub',u(n))::text,false); set local role authenticated;
 perform set_recovery_key(pub(n)); reset role; update recovery_keys set created_at=now()-interval '3 days' where profile_id=pid(n); end $$;
create function snap() returns text language sql as $$select md5(concat((select string_agg(t::text,'|' order by t::text) from ledger t),(select string_agg(t::text,'|' order by t::text) from balances t),
 (select string_agg(t::text,'|' order by t::text) from memberships t),(select string_agg(t::text,'|' order by t::text) from profiles t),(select string_agg(t::text,'|' order by t::text) from proposals t),
 (select string_agg(t::text,'|' order by t::text) from vote_weights t),(select string_agg(t::text,'|' order by t::text) from ballots t)))$$;
create function authz(n int) returns uuid language plpgsql as $$ declare q uuid; begin
 select id into q from recovery_requests where member=pid(n) and state='open';
 perform set_config('request.jwt.claims',json_build_object('sub',u(1),'aal','aal2')::text,false); set local role authenticated;
 perform authorize_recovery('00000000-0000-0000-0000-000000000001',q,true,'checked the request'); reset role; return q; end $$;
select mkuser(1,'as_founder'); select bootstrap_founder(:c,u(1)); select mkuser(2,'as_two'); select mkuser(3,'as_nokey'); select mkuser(4,'as_susp','suspended');
insert into ledger(community_id,asset_id,type,to_profile,amount,event_key) values(:c,'00000000-0000-0000-0000-000000000003','reward',pid(2),250,'fund:1');
insert into proposals(id,community_id,author,title,category,description,rationale,policy,state,asset_id,opened_at,deadline) values('90000000-0000-0000-0000-000000000009',:c,pid(2),'t','c','d','r',(select max(version) from voting_policies where community_id=:c),'voting','00000000-0000-0000-0000-000000000003',now(),now()+interval '1 day');
insert into vote_weights values('90000000-0000-0000-0000-000000000009',pid(2),250); insert into ballots values('90000000-0000-0000-0000-000000000009',pid(2),true);
select snap() as before \gset
-- disabled by default
set role service_role; select request_recovery(:c,'as_two') as r0 \gset
reset role;
select ok(:'r0'='received' and (select count(*)=0 from recovery_requests),'disabled by default: request is accepted silently and nothing is stored');
select as_user(1); set role authenticated; select ok((get_recovery_settings(:c)->>'enabled')::boolean is false and (get_recovery_settings(:c)->>'cooling_days')::int=7 and (get_recovery_settings(:c)->>'authorization_hours')::int=4 and (get_recovery_settings(:c)->>'expiry_days')::int=14,'provisional defaults, recovery off'); reset role;
select as_user(1,'aal1'); set role authenticated; select fails(format('select set_recovery_settings(%L,0,true,2,4,14,''pilot'')',:c),'settings need MFA'); reset role;
select as_user(2); set role authenticated; select fails(format('select set_recovery_settings(%L,0,true,2,4,14,''pilot'')',:c),'member cannot change settings'); reset role;
select as_user(1); set role authenticated;
select fails(format('select set_recovery_settings(%L,0,null,2,4,14,''pilot'')',:c),'null enabled flag refused');
select fails(format('select set_recovery_settings(%L,0,true,0,4,14,''x y z'')',:c),'cooling below 1 refused'); select fails(format('select set_recovery_settings(%L,0,true,2,25,14,''x y z'')',:c),'window above 24 hours refused'); select fails(format('select set_recovery_settings(%L,0,true,2,4,2,''x y z'')',:c),'expiry below 3 days refused');
select fails(format('select set_recovery_settings(%L,3,true,2,4,14,''stale'')',:c),'stale version refused');
select ok(set_recovery_settings(:c,0,true,2,4,14,'pilot test')=1,'Founder enables recovery with a reason (cooling 2 days for the test)'); reset role;
-- member key
select as_user(2); set role authenticated;
select fails($$select set_recovery_key('short')$$,'malformed key refused'); select ok(length(set_recovery_key(pub(2)))=16,'member registers a verification key');
select fails(format('select set_recovery_key(%L)',pub(3)),'key change rate limited'); reset role;
select as_user(1); set role authenticated; select fails(format('select set_recovery_key(%L)',pub(1)),'Founder cannot register a recovery key'); reset role;
select ok(not exists(select 1 from information_schema.columns where table_name in('recovery_requests','recovery_challenges') and (column_name='note' or column_name ilike '%token%' or column_name ilike '%secret%' or column_name ilike '%password%')),'no credential column exists to expose');
-- requests
set role service_role;
select request_recovery(:c,'nobody_here') as a1 \gset
select request_recovery(:c,'as_nokey') as a2 \gset
select request_recovery(:c,'as_susp') as a3 \gset
select request_recovery(:c,'as_founder') as a4 \gset
select request_recovery(:c,'as_two') as a5 \gset
select request_recovery(:c,'as_two') as a6 \gset
reset role;
select ok(:'a1'=:'a2' and :'a2'=:'a3' and :'a3'=:'a4' and :'a4'=:'a5' and :'a5'=:'a6' and :'a6'='received','same answer for unknown, keyless, suspended, Founder, eligible and repeated requests');
select ok((select count(*)=1 and min(member::text)=pid(2)::text from recovery_requests),'one request, only for the eligible member');
select id as q1 from recovery_requests where member=pid(2) \gset
select as_user(1); set role authenticated;
select fails(format('select authorize_recovery(%L,%L,null,''why not'')',:c,:'q1'),'null approval flag refused'); select fails(format('select authorize_recovery(%L,%L,true,''x'')',:c,:'q1'),'reason required');
select fails(format('select authorize_recovery(%L,%L,true,''too early'')',:c,:'q1'),'fresh key not yet eligible (cooling-off)'); reset role;
update recovery_keys set created_at=now()-interval '3 days' where profile_id=pid(2);
select as_user(1,'aal1'); set role authenticated; select fails(format('select authorize_recovery(%L,%L,true,''no mfa'')',:c,:'q1'),'authorization needs MFA'); select fails(format('select * from list_recovery_requests(%L)',:c),'listing needs MFA'); reset role;
select as_user(2); set role authenticated; select fails(format('select authorize_recovery(%L,%L,true,''self'')',:c,:'q1'),'member cannot authorize'); reset role;
select as_user(1); set role authenticated; select fails(format('select authorize_recovery(%L,%L,true,''wrong place'')',:cx,:'q1'),'wrong community refused');
select ok((select count(*)=1 and bool_and(key_current and cooled) from list_recovery_requests(:c)),'Founder queue shows request, key currency and cooling');
select ok(authorize_recovery(:c,:'q1',true,'known member, checking proof next')='authorized','Founder authorizes only; the answer is a status, never a credential'); reset role;
-- challenge, consume, finish
set role service_role;
select issue_recovery_challenge(:c,'nobody_here') is null as c0 \gset
select issue_recovery_challenge(:c,'as_two') as ch1 \gset
reset role;
select ok(:'c0'='t' and (:'ch1'::jsonb->>'nonce') ~ '^[0-9a-f]{64}$','challenge only for an authorized member; 256-bit nonce');
select (:'ch1'::jsonb->>'challenge_id') as cid \gset
set role service_role;
select consume_recovery(:c,gen_random_uuid()) is null as k0 \gset
select consume_recovery(:c,:'cid') as uid1 \gset
select consume_recovery(:c,:'cid') is null as k2 \gset
reset role;
select ok(:'k0'='t' and :'uid1'=u(2)::text and :'k2'='t','unknown challenge fails; proof consumed once; replay fails');
select ok((select state='consumed' and attempts=1 from recovery_requests where id=:'q1'),'consumed is not completed');
select ok(not exists(select 1 from audit_log where operation='recovery_completed'),'no completion recorded before the password is confirmed');
insert into recovery_codes select h('oldcode'),pid(2) on conflict do nothing;
set role service_role; select finish_recovery(:'q1',false,false) as f1 \gset
select issue_recovery_challenge(:c,'as_two')->>'challenge_id' as cid2 \gset
select consume_recovery(:c,:'cid2') as _; select finish_recovery(:'q1',true,false) as f2 \gset
select fails(format('select finish_recovery(%L,false,true)',:'q1'),'cannot claim failure after the password was confirmed');
select fails(format('select finish_recovery(%L,null,true)',:'q1'),'null outcome refused');
reset role;
select ok(:'f1'='authorized' and :'f2'='revocation_pending','failed password update allows a retry; failed revocation is not completion');
select ok(exists(select 1 from recovery_codes where profile_id=pid(2) and used_at is null) and not exists(select 1 from audit_log where operation='recovery_completed'),'codes untouched and nothing completed while revocation is pending');
set role service_role; select count(*)=1 as pend from recovery_pending_revocations() \gset
select finish_recovery(:'q1',true,true) as f3 \gset
reset role;
select ok(:'pend'='t' and :'f3'='completed','pending revocation is listed; once confirmed the request completes');
select ok(not exists(select 1 from recovery_codes where profile_id=pid(2) and used_at is null) and exists(select 1 from notifications where kind='recoveryCompleted' and recipient=pid(2)) and not exists(select 1 from notifications where kind='recoveryCompleted' and recipient<>pid(2)),'codes retired, notice only to that member');
select ok(not exists(select 1 from audit_log where reason ilike '%'||:'cid'||'%' or reason ilike '%nonce%') and (select count(*) from audit_log where operation in('recovery_authorized','recovery_proof_consumed','recovery_completed'))>=3,'audit separates authorization, consumption and completion; no secrets');
select ok(snap()=:'before','ledger, balances, memberships, profiles, proposals, weights and ballots unchanged by a full recovery');
select fails('delete from recovery_requests','history cannot be deleted'); select fails('truncate recovery_requests','history cannot be truncated');
select fails(format('update recovery_requests set state=''open'' where id=%L',:'q1'),'closed request cannot reopen'); select fails(format('update recovery_requests set member=%L where id=%L',pid(3),:'q1'),'request facts are fixed');
-- three failed attempts close the request
select ready(5,'as_five'); set role service_role; select request_recovery(:c,'as_five') as _; reset role; select authz(5) as q5 \gset
do $$ declare i int; ch text; r text; begin for i in 1..3 loop
 select (issue_recovery_challenge('00000000-0000-0000-0000-000000000001','as_five')->>'challenge_id') into ch; perform consume_recovery('00000000-0000-0000-0000-000000000001',ch::uuid);
 r:=finish_recovery((select id from recovery_requests where member=pid(5) order by created_at desc limit 1),false,false); end loop; raise notice '%',case when r='failed' then 'PASS third failed attempt closes the request' else 'FAIL attempts '||r end; end $$;
-- identity revalidation
select ready(6,'as_six'); select ready(7,'as_seven'); select ready(8,'as_eight'); select ready(9,'as_nine');
set role service_role; select request_recovery(:c,'as_six') as _; select request_recovery(:c,'as_seven') as _; select request_recovery(:c,'as_eight') as _; select request_recovery(:c,'as_nine') as _; reset role;
select authz(6) as q6 \gset
select authz(7) as q7 \gset
select authz(8) as q8 \gset
select authz(9) as q9 \gset
set role service_role; select issue_recovery_challenge(:c,'as_six')->>'challenge_id' as c6 \gset
select issue_recovery_challenge(:c,'as_nine')->>'challenge_id' as c9 \gset
reset role;
update memberships set status='suspended' where profile_id=pid(6);
set role service_role; select consume_recovery(:c,:'c6'::uuid) is null as n6 \gset
reset role;
select ok(:'n6'='t' and (select state='invalidated' from recovery_requests where id=:'q6'),'suspension after authorization invalidates the request; redemption refused');
insert into auth.users(id,email) values('10000000-0000-0000-0000-0000000000f7','other@example.org'); update profiles set auth_user_id='10000000-0000-0000-0000-0000000000f7' where id=pid(7);
set role service_role; select issue_recovery_challenge(:c,'as_seven') is null as n7 \gset
reset role;
select ok(:'n7'='t' and (select state='invalidated' from recovery_requests where id=:'q7'),'identity binding change invalidates the request');
insert into communities(id,slug,name) values(:cx,'other','Other'); insert into memberships(community_id,profile_id,status,role) values(:cx,pid(8),'active','founder');
set role service_role; select issue_recovery_challenge(:c,'as_eight') is null as n8 \gset
reset role;
select ok(:'n8'='t','a Founder of any community is never recoverable here (role checked across communities)');
update recovery_keys set created_at=now()-interval '3 days' where profile_id=pid(9); select as_user(9); set role authenticated; select set_recovery_key(pub(10)) as _ \gset
reset role;
set role service_role; select consume_recovery(:c,:'c9'::uuid) is null as n9 \gset
reset role;
select ok(:'n9'='t' and (select state='invalidated' from recovery_requests where id=:'q9'),'changing the verification key invalidates outstanding requests and their challenges');
-- uncertain and expiry
select ready(10,'as_ten'); set role service_role; select request_recovery(:c,'as_ten') as _; reset role; select authz(10) as q10 \gset
set role service_role; select issue_recovery_challenge(:c,'as_ten')->>'challenge_id' as c10 \gset
select consume_recovery(:c,:'c10'::uuid) as _; reset role;
update recovery_requests set consumed_at=now()-interval '11 minutes' where id=:'q10';
select as_user(1); set role authenticated; select ok((select state from list_recovery_requests(:c) where id=:'q10')='uncertain','consumed without confirmation becomes uncertain, never success'); reset role;
select ready(11,'as_eleven'); set role service_role; select request_recovery(:c,'as_eleven') as _; reset role; select authz(11) as q11 \gset
update recovery_requests set authorization_expires=now()-interval '1 minute' where id=:'q11';
set role service_role; select issue_recovery_challenge(:c,'as_eleven') is null as n11 \gset
reset role;
select ok(:'n11'='t' and (select state='expired' from recovery_requests where id=:'q11'),'expired authorization yields no challenge');
-- turning recovery off invalidates open work
select ready(12,'as_twelve'); set role service_role; select request_recovery(:c,'as_twelve') as _; reset role;
select as_user(1); set role authenticated; select set_recovery_settings(:c,1,false,2,4,14,'pause recovery') as _; reset role;
select ok((select state='invalidated' from recovery_requests where member=pid(12)),'disabling recovery invalidates open requests');
select as_user(1); set role authenticated; select set_recovery_settings(:c,2,true,2,4,14,'resume') as _; reset role;
-- direct access
set role authenticated; select fails('select * from recovery_requests','members cannot read requests'); select fails('select * from recovery_keys','members cannot read keys'); select fails('select * from recovery_challenges','members cannot read challenges'); select fails('select * from recovery_settings','members cannot read settings table');
select fails(format('select consume_recovery(%L,gen_random_uuid())',:c),'members cannot consume'); select fails(format('select issue_recovery_challenge(%L,''as_two'')',:c),'members cannot issue challenges'); select fails(format('select request_recovery(%L,''as_two'')',:c),'members cannot call request'); select fails('select finish_recovery(gen_random_uuid(),true,true)','members cannot finish'); reset role;
set role anon; select fails('select * from recovery_keys','anon cannot read keys'); select fails(format('select request_recovery(%L,''as_two'')',:c),'anon cannot call request'); reset role;
set role service_role; select fails('select * from recovery_requests','service role reaches data only through functions'); reset role;
-- orphan report (aggregate, non-destructive)
insert into auth.users(id,created_at,raw_app_meta_data) values (gen_random_uuid(),now()-interval '40 days','{"jawl_community":"00000000-0000-0000-0000-000000000001"}'),(gen_random_uuid(),now()-interval '8 days','{"jawl_community":"00000000-0000-0000-0000-000000000001"}'),(gen_random_uuid(),now()-interval '2 days','{"jawl_community":"00000000-0000-0000-0000-000000000001"}');
select count(*) as nusers from auth.users \gset
select as_user(2); set role authenticated; select fails(format('select orphan_report(%L)',:c),'member cannot read the orphan report'); reset role;
select as_user(1,'aal1'); set role authenticated; select fails(format('select orphan_report(%L)',:c),'orphan report needs MFA'); reset role;
select as_user(1); set role authenticated; select orphan_report(:c) as rep \gset
reset role;
select ok((:'rep'::jsonb->>'unfinished_logins')::int=3 and (:'rep'::jsonb->>'older_than_7_days')::int=2 and (:'rep'::jsonb->>'older_than_30_days')::int=1 and :'rep' !~ '[0-9a-f]{8}-[0-9a-f]{4}' and (select count(*) from auth.users)=:nusers,'orphan report: counts only, no identifiers, nothing deleted');
