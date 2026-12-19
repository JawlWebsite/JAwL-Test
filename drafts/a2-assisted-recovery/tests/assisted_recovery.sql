\set c '''00000000-0000-0000-0000-000000000001'''
\set cx '''00000000-0000-0000-0000-0000000000ee'''
create function u(n int) returns uuid language sql immutable as $$select ('10000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid$$;
create function pid(n int) returns uuid language sql security definer set search_path=public as $$select id from profiles where auth_user_id=u(n)$$;
create function ok(b boolean,n text) returns void language plpgsql as $$ begin if b is not true then raise exception 'FAIL %',n; end if; raise notice 'PASS %',n; end $$;
create function fails(q text,n text) returns void language plpgsql as $$ begin
 begin execute q; exception when others then raise notice 'PASS denied: %',n; return; end; raise exception 'FAIL allowed: %',n; end $$;
create function as_user(n int,aal text default 'aal2') returns void language sql as $$select set_config('request.jwt.claims',json_build_object('sub',u(n),'aal',aal)::text,false)$$;
create function mkuser(n int,name text,st text default 'active') returns void language plpgsql as $$ declare p uuid; begin
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values(u(n),name||'@users.jawl.invalid',now(),'{"jawl_community":"00000000-0000-0000-0000-000000000001"}');
 insert into profiles(auth_user_id,username,display_name) values(u(n),name,name) returning id into p;
 insert into memberships(community_id,profile_id,status) values('00000000-0000-0000-0000-000000000001',p,st); end $$;
create function snap() returns text language sql as $$select md5(concat((select string_agg(t::text,'|' order by t::text) from ledger t),(select string_agg(t::text,'|' order by t::text) from balances t),
 (select string_agg(t::text,'|' order by t::text) from memberships t),(select string_agg(t::text,'|' order by t::text) from profiles t),(select string_agg(t::text,'|' order by t::text) from reports t)))$$;
select mkuser(1,'as_founder'); select bootstrap_founder(:c,u(1));
select mkuser(2,'as_one'); select mkuser(3,'as_two'); select mkuser(4,'as_susp','suspended'); select mkuser(5,'as_three');
insert into ledger(community_id,asset_id,type,to_profile,amount,event_key) values(:c,'00000000-0000-0000-0000-000000000003','reward',pid(2),250,'fund:1');
select snap() as before \gset
-- verifier
select as_user(2); set role authenticated;
select fails($$select set_recovery_verifier('short')$$,'verifier phrase too short');
select set_recovery_verifier('correct horse battery','phone ending 12');
select fails($$select set_recovery_verifier('another long phrase here')$$,'verifier change rate limited');
select as_user(1); select fails($$select set_recovery_verifier('founder phrase long enough')$$,'founder cannot set a verifier');
reset role;
-- requests through the service role
set role service_role;
select request_recovery(:c,'nobody_here','x') as r1 \gset
select request_recovery(:c,'as_susp','x') as r2 \gset
select request_recovery(:c,'as_founder','x') as r3 \gset
select request_recovery(:c,'as_one','lost phone','correct horse battery') as r4 \gset
select request_recovery(:c,'as_one','again') as r5 \gset
select request_recovery(:c,'as_two','new phone') as r6 \gset
reset role;
select ok(:'r1'=:'r2' and :'r2'=:'r3' and :'r3'=:'r4' and :'r4'=:'r5' and :'r5'='received','same answer for unknown, suspended, founder, new and repeated requests');
select ok((select count(*) from recovery_requests)=2 and not exists(select 1 from recovery_requests where member in(pid(1),pid(4))),'only eligible members get a request; duplicates add nothing');
select ok((select phrase_match from recovery_requests where member=pid(2)) is false,'fresh verifier does not count (7 day cooling-off)');
select ok((select phrase_match from recovery_requests where member=pid(3)) is null,'no phrase given: no match claim');
-- founder side
select as_user(3); set role authenticated; select fails(format('select * from list_recovery_requests(%L)',:c),'member cannot list requests'); reset role;
select as_user(1,'aal1'); set role authenticated; select fails(format('select * from list_recovery_requests(%L)',:c),'founder without MFA cannot list'); reset role;
select as_user(1); set role authenticated;
select ok((select count(*)=2 from list_recovery_requests(:c)),'founder with MFA lists requests');
reset role;
select id as q1 from recovery_requests where member=pid(2) \gset
select id as q2 from recovery_requests where member=pid(3) \gset
select as_user(1); set role authenticated;
select fails(format('select decide_recovery(%L,%L,true,''prior_phrase'',''phrase ok'')',:c,:'q1'),'phrase method refused when no trusted match');
select fails(format('select decide_recovery(%L,%L,true,''trusted_channel'','''')',:c,:'q2'),'reason required');
select fails(format('select decide_recovery(%L,%L,true,''magic'',''x y z'')',:c,:'q2'),'unknown method refused');
select fails(format('select decide_recovery(%L,%L,true,''trusted_channel'',''spoke on the phone'')',:cx,:'q2'),'wrong community refused');
select decide_recovery(:c,:'q2',true,'trusted_channel','confirmed through the known channel') as tok \gset
reset role;
select ok(:'tok' ~ '^[0-9a-f]{32}$','single-use token returned once');
select as_user(1); set role authenticated; select fails(format('select decide_recovery(%L,%L,false,null,''changed my mind'')',:c,:'q2'),'a decided request cannot be decided again'); reset role;
select ok(not exists(select 1 from audit_log where reason like '%'||:'tok'||'%' or new_value::text like '%'||:'tok'||'%') and (select count(*)=1 from audit_log where operation='recovery_approved'),'audit has the decision, never the token');
-- cooling-off over, second request matches
select as_user(1); set role authenticated; select decide_recovery(:c,:'q1',false,null,'wait for the cooling-off'); reset role;
update recovery_verifiers set updated_at=now()-interval '8 days';
set role service_role; select request_recovery(:c,'as_one','phone lost','correct horse battery') as _; reset role;
select ok((select phrase_match from recovery_requests where member=pid(2) and state='open'),'old verifier plus right phrase matches');
set role service_role; select request_recovery(:c,'as_three','x','wrong phrase wrong') as _; reset role;
select ok((select phrase_match from recovery_requests where member=pid(5))is false,'wrong phrase never matches');
select id as q3 from recovery_requests where member=pid(2) and state='open' \gset
select as_user(1); set role authenticated; select decide_recovery(:c,:'q3',true,'prior_phrase','phrase matched after cooling-off') as tok2 \gset
reset role;
-- redeem
insert into recovery_codes select h('oldcode'),pid(3) on conflict do nothing;
select ok(exists(select 1 from auth.sessions where user_id=u(3)),'session exists before redemption');
set role service_role;
select redeem_recovery(:c,'as_two',repeat('a',32)) is null as bad1 \gset
select redeem_recovery(:c,'as_one',:'tok') is null as bad2 \gset
select redeem_recovery(:c,'as_two',:'tok') as okid \gset
select redeem_recovery(:c,'as_two',:'tok') is null as again \gset
reset role;
select ok(:'bad1'='t' and :'bad2'='t' and :'again'='t' and :'okid'=u(3)::text,'wrong token, wrong member and reuse fail; right token returns the identity once');
select ok(not exists(select 1 from auth.sessions where user_id=u(3)) and not exists(select 1 from recovery_codes where profile_id=pid(3) and used_at is null),'sessions revoked, old recovery codes retired');
select ok(exists(select 1 from notifications where kind='recoveryRedeemed' and recipient=pid(3)) and not exists(select 1 from notifications where kind='recoveryRedeemed' and recipient<>pid(3)),'redemption notice only to that member');
update recovery_requests set token_expires=now()-interval '1 minute' where id=:'q3';
set role service_role; select redeem_recovery(:c,'as_one',:'tok2') is null as exp \gset
reset role;
select ok(:'exp'='t' and (select state='expired' from recovery_requests where id=:'q3'),'expired approval cannot be redeemed');
select fails('delete from recovery_requests','history cannot be deleted'); select fails('truncate recovery_requests','history cannot be truncated');
select fails(format('update recovery_requests set state=''open'' where id=%L',:'q2'),'closed request cannot reopen');
select ok(snap()=:'before','balances, ledger, memberships, profiles, reports unchanged by the whole recovery flow');
-- direct access
set role authenticated; select fails('select * from recovery_requests','members cannot read requests'); select fails('select * from recovery_verifiers','members cannot read verifiers');
select fails(format('select redeem_recovery(%L,''as_one'',repeat(''a'',32))',:c),'members cannot call redeem'); select fails(format('select request_recovery(%L,''as_one'',''x'')',:c),'members cannot call request'); reset role;
set role anon; select fails('select * from recovery_requests','anon cannot read requests'); select fails(format('select request_recovery(%L,''as_one'',''x'')',:c),'anon cannot call request'); reset role;
-- orphan report
insert into auth.users(id,created_at,raw_app_meta_data) values (gen_random_uuid(),now()-interval '40 days','{"jawl_community":"00000000-0000-0000-0000-000000000001"}'),
 (gen_random_uuid(),now()-interval '8 days','{"jawl_community":"00000000-0000-0000-0000-000000000001"}'),(gen_random_uuid(),now()-interval '2 days','{"jawl_community":"00000000-0000-0000-0000-000000000001"}'),
 (gen_random_uuid(),now(),'{"jawl_community":"00000000-0000-0000-0000-000000000001"}');
select count(*) as nusers from auth.users \gset
select as_user(3); set role authenticated; select fails(format('select orphan_report(%L)',:c),'member cannot read the orphan report'); reset role;
select as_user(1,'aal1'); set role authenticated; select fails(format('select orphan_report(%L)',:c),'orphan report needs MFA'); reset role;
select as_user(1); set role authenticated; select orphan_report(:c) as rep \gset
reset role;
select ok((:'rep'::jsonb->>'unfinished_logins')::int=3 and (:'rep'::jsonb->>'older_than_7_days')::int=2 and (:'rep'::jsonb->>'older_than_30_days')::int=1 and (:'rep'::jsonb->>'oldest_days')::int>=40,'orphan report counts by age, ignoring the last hour');
select ok(:'rep' !~ '[0-9a-f]{8}-[0-9a-f]{4}','orphan report contains no identifiers');
select ok((select count(*) from auth.users)=:nusers,'nothing was deleted');
