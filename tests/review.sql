\set c '''00000000-0000-0000-0000-000000000001'''
\set a '''00000000-0000-0000-0000-000000000003'''
\set d '''00000000-0000-0000-0000-0000000000d1'''
select id as p2 from profiles where username='user2' \gset
insert into communities(id,slug,name) values(:d,'other','Other');
insert into auth.users(id) values('10000000-0000-0000-0000-000000000009'),('10000000-0000-0000-0000-000000000008');
select register_profile(:d,'10000000-0000-0000-0000-000000000009','other9','O');
select bootstrap_founder(:d,'10000000-0000-0000-0000-000000000009');
select id as p9 from profiles where username='other9' \gset
select fails(format('insert into ledger(community_id,asset_id,type,to_profile,amount,event_key) values(%L,%L,''reward'',%L,1.0000001,''r'')',:c,:a,:'p2'));
update assets set status='disabled';
select fails(format('insert into ledger(community_id,asset_id,type,to_profile,amount,event_key) values(%L,%L,''reward'',%L,1,''s'')',:c,:a,:'p2'));
update assets set status='active'; update branches set status='disabled';
select fails(format('insert into ledger(community_id,asset_id,type,to_profile,amount,event_key) values(%L,%L,''reward'',%L,1,''t'')',:c,:a,:'p2'));
update branches set status='active';
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002","aal":"aal2"}';
select fails(format('select transfer(%L,%L,%L,1,gen_random_uuid(),''Thanks'')',:c,:a,:'p9'));
select fails(format('select publish_config(%L,''{}'',3)',:c));
select ok((select count(*)=0 from config_versions),'balance holder sees no config');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal2"}';
select fails(format('select publish_config(%L,''{}'',0)',:d));
select fails(format('select set_membership(%L,%L,''suspended'')',:d,:'p9'));
select publish_config(:c,'{"registration_mode":"invite","public":{"title":"Hi"},"members":{"title":"secret"}}',3);
select create_invite(:c) as code \gset
set role anon; set request.jwt.claims='';
select ok((select read_config(:c)->'public'->>'title'='Hi' and read_config(:c)::text not like '%secret%'),'guest sees public config only');
reset role;
select fails(format('select register_profile(%L,%L,''newbie'',''N'',''bad'')',:c,'10000000-0000-0000-0000-000000000008'));
select ok(register_profile(:c,'10000000-0000-0000-0000-000000000008','newbie','N',:'code')='pending','invite gives pending');
select fails(format('select register_profile(%L,gen_random_uuid(),''again'',''N'',%L)',:c,:'code'));
set role authenticated; set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select new_recovery_codes() limit 1 \gset
select new_recovery_codes as rc from new_recovery_codes() limit 1 \gset
reset role;
select ok(use_recovery_code('user2',:'rc') is not null,'recovery code works');
select ok(use_recovery_code('user2',:'rc') is null,'code is single use');
select ok(rate_ok('k',1,3600) and not rate_ok('k',1,3600),'rate limit');
insert into auth.users(id) values('10000000-0000-0000-0000-000000000007');
select ok((select count(*)=1 from notifications where kind='codeRedeemed' and recipient=:'p2'),'one notice per consumed code');
insert into recovery_codes(hash,profile_id) select h('prior-code'),profile_id from memberships where community_id=:c and role='founder';
select fails(format('select recover_founder(%L,%L,%L)',:c,'10000000-0000-0000-0000-000000000007',' '));
select fails(format('select recover_founder(%L,%L,%L)',:c,'10000000-0000-0000-0000-000000000002','occupied'));
select recover_founder(:c,'10000000-0000-0000-0000-000000000007','test');
select ok(exists(select 1 from recovery_codes where hash=h('prior-code') and used_at is not null),'invalidated history retained');
select ok(not exists(select 1 from auth.sessions where user_id in ('10000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000007')),'both sessions revoked');
insert into auth.sessions values('10000000-0000-0000-0000-000000000007','10000000-0000-0000-0000-000000000007');
set role authenticated; set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select ok(is_founder(:c),'founder recovered');
select fails(format('select recover_founder(%L,gen_random_uuid(),''x'')',:c));
reset role;
