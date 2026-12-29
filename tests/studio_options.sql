-- Synthetic. Member 2, the Founder is 7 and 9 is the Founder of another community or none.
begin;
\set c '''00000000-0000-0000-0000-000000000001'''
\set boss '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}'''
\set boss1 '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal1"}'''
\set two '''{"sub":"10000000-0000-0000-0000-000000000002","aal":"aal2"}'''
\set l1 '''d1000000-0000-4000-8000-000000000001'''
\set l2 '''d1000000-0000-4000-8000-000000000002'''
\set png '''iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='''
select ok(valid_settings(d::jsonb),'accepted '||d) from (values
 ('{"public":{"points":"עלים"}}'),('{"public":{"points":"Green leaves"}}'),
 ('{"public":{"appearance":{"menu":"menuTop"}}}'),('{"public":{"appearance":{"menu":"menuByRole"}}}'),('{"public":{"appearance":{"menu":"menuSide","scheme":"dark","logo":"sun"}}}'),
 ('{"public":{"appearance":{"logo":"leaf","logoImage":"d1000000-0000-4000-8000-000000000001"}}}'),
 ('{"public":{"title":"Garden"}}'),('{}')) x(d);
select ok(not valid_settings(d::jsonb),'refused '||d) from (values
 ('{"public":{"points":""}}'),('{"public":{"points":" x"}}'),('{"public":{"points":5}}'),('{"public":{"points":null}}'),
 ('{"public":{"points":"10 leaves"}}'),('{"public":{"points":"a\nb"}}'),('{"public":{"points":"a'||E'\xE2\x80\xAE'||'b"}}'),
 ('{"public":{"points":"123456789012345678901"}}'),('{"public":{"points":"abcdefghijklmnopqrstu"}}'),
 ('{"members":{"points":"x"}}'),
 ('{"public":{"appearance":{"menu":"left"}}}'),('{"public":{"appearance":{"menu":null}}}'),('{"public":{"appearance":{"menu":["menuTop"]}}}'),
 ('{"public":{"appearance":{"logo":"own"}}}'),('{"public":{"appearance":{"logo":"own","logoImage":"javascript:"}}}'),
 ('{"public":{"appearance":{"logoImage":7}}}'),('{"public":{"appearance":{"logo":"https://x.test/a.png"}}}')) x(d);

set role authenticated;
set request.jwt.claims=:boss1;
select fails(format('select save_logo(%L,%L,%L)',:c,:l1,:png));
set request.jwt.claims=:two;
select fails(format('select save_logo(%L,%L,%L)',:c,:l1,:png));
set request.jwt.claims=:boss;
select ok(save_logo(:c,:l1,:png)=:l1,'Founder saves a logo');
select ok(save_logo(:c,:l1,:png)=:l1,'a repeated save is harmless');
select denied(format('select save_logo(%L,%L,%L)',:c,:l1,translate(:png,'9','8')),'invalid logo');
select denied(format('select save_logo(%L,%L,%L)',:c,:l2,p),'invalid logo') from (values
 (null),(''),('data:image/png;base64,AAAA'),('AAAA'),
 (translate(encode(convert_to('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>','UTF8'),'base64'),E'\n','')),
 -- 512 pixels wide
 (translate(encode(overlay(decode(:png,'base64') placing '\x0200'::bytea from 19 for 2),'base64'),E'\n','')),
 -- zero height
 (translate(encode(overlay(decode(:png,'base64') placing '\x0000'::bytea from 23 for 2),'base64'),E'\n','')),
 (repeat('A',174768))) x(p);
select fails(format('select save_logo(%L,%L,%L)',gen_random_uuid(),:l2,:png));
select fails('select * from logos');
select ok(read_logo(:c,:l1)=:png,'Founder previews the picture');
select ok(read_logo(gen_random_uuid(),:l1) is null,'a logo belongs to one community');
set request.jwt.claims=:two;
select ok(read_logo(:c,:l1) is null,'members do not see an unpublished logo');
reset role;
select ok(not has_function_privilege('anon','save_logo(uuid,uuid,text)','execute'),'guests cannot save');
set role anon;
set request.jwt.claims='{}';
select ok(read_logo(:c,:l1) is null,'guests do not see an unpublished logo');

set role authenticated;
set request.jwt.claims=:boss;
select max(version) as v from config_versions where community_id=:c \gset
select denied(format('select validate_config(%L,%L)',:c,'{"public":{"appearance":{"logo":"own","logoImage":"d1000000-0000-4000-8000-000000000009"}}}'),'logo unavailable');
\set d '''{"public":{"points":"עלים","appearance":{"logo":"own","menu":"menuTop","logoImage":"d1000000-0000-4000-8000-000000000001"}}}'''
select save_config_draft(:c,:d,:v) as v2 \gset
set role anon;
set request.jwt.claims='{}';
select ok(read_logo(:c,:l1) is null,'a draft shows nothing to guests');
set role authenticated;
set request.jwt.claims=:boss;
select publish_config(:c,:d,:v2) as v3 \gset
set role anon;
set request.jwt.claims='{}';
select ok(read_config(:c)#>>'{public,points}'='עלים' and read_config(:c)#>>'{public,appearance,menu}'='menuTop','guests read the published settings');
select ok(read_logo(:c,:l1)=:png,'guests see the published logo');
set role authenticated;
set request.jwt.claims=:boss;
select publish_config(:c,'{"public":{"appearance":{"logo":"spiral","logoImage":"d1000000-0000-4000-8000-000000000001"}}}',:v3) as v4 \gset
set role anon;
set request.jwt.claims='{}';
select ok(read_logo(:c,:l1) is null,'a logo no longer shown is private again');
set role authenticated;
set request.jwt.claims=:boss;
select rollback_config(:c,:v3,:v4);
set role anon;
set request.jwt.claims='{}';
select ok(read_logo(:c,:l1)=:png,'an older configuration returns with its logo');
reset role;
set request.jwt.claims='';
select fails('delete from logos');
select ok((select count(*) from audit_log where operation='save_logo')=1,'one audit entry per picture');
select ok(not exists(select 1 from assets where symbol='עלים') and exists(select 1 from assets where symbol='JAwL'),'the saved currency is unchanged');
insert into logos(id,community_id,image,created_by) select gen_random_uuid(),community_id,image,created_by from logos,generate_series(1,19);
set role authenticated;
set request.jwt.claims=:boss;
select denied(format('select save_logo(%L,%L,%L)',:c,:l2,:png),'daily logo limit');
rollback;
