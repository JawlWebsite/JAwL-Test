-- Synthetic members 2 and 3, the Founder is 7 and 9 belongs to another community.
begin;
\set c '''00000000-0000-0000-0000-000000000001'''
\set two '''{"sub":"10000000-0000-0000-0000-000000000002"}'''
\set three '''{"sub":"10000000-0000-0000-0000-000000000003"}'''
\set boss '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}'''
\set boss1 '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal1"}'''
\set other '''{"sub":"10000000-0000-0000-0000-000000000009","aal":"aal2"}'''
\set cat '''{"he":"כללי","en":"General"}'''
\set t1 '''f0000000-0000-4000-8000-000000000001'''
\set r1 '''f0000000-0000-4000-8000-000000000011'''
update memberships set status='active' where profile_id in (select id from profiles where username in ('user2','user3'));
set role authenticated;

-- Defaults: open to every active member.
set request.jwt.claims=:three;
select ok(read_forum(:c) @> '{"version":0,"can":{"start":true,"reply":true},"topics":[]}','forum opens with the approved defaults');
select ok(submit_post(:c,:t1,null,'Shared rack',:cat,'Where should it stand?')='visible','zero balance member starts a topic');
select ok(submit_post(:c,:t1,null,'Shared rack',:cat,'Where should it stand?')='visible','same request is repeated safely');
select denied(format('select submit_post(%L,%L,null,%L,%L,%L)',:c,:t1,'Other',:cat,'x'),'conflicting request');
select denied(format('select submit_post(%L,gen_random_uuid(),null,%L,%L,%L)',:c,'T','{"he":"x","en":"y"}','x'),'unknown category');
select fails(format('select submit_post(%L,gen_random_uuid(),null,%L,%L,%L)',:c,'  ',:cat,'x'));
select fails(format('select submit_post(%L,gen_random_uuid(),null,%L,%L,%L)',:c,'T',:cat,E' \n '));
select fails(format('select submit_post(%L,gen_random_uuid(),null,%L,%L,%L)',:c,'T',:cat,repeat('x',4001)));
set request.jwt.claims=:two;
select ok(submit_post(:c,:r1,:t1,null,null,'By the gate')='visible','another member replies');
select denied(format('select submit_post(%L,gen_random_uuid(),%L,null,null,%L)',:c,:r1,'nested'),'topic closed');
select ok(read_topic(:t1)->>'mine'='false' and read_topic(:t1)#>>'{posts,0,mine}'='true' and jsonb_array_length(read_topic(:t1)->'posts')=1,'members read the discussion');
select ok(read_forum(:c)#>>'{topics,0,replies}'='1','reply count');
select ok(read_forum(:c,'{"he":"אנרגיה","en":"Energy"}')->'topics'='[]','category filter');
select ok(jsonb_array_length(read_forum(:c,null,'infinity','ffffffff-ffff-ffff-ffff-ffffffffffff')->'topics')=1
 and read_forum(:c,null,(read_forum(:c)#>>'{topics,0,active_at}')::timestamptz,:t1)->'topics'='[]','stable page boundary');
set request.jwt.claims=:three;
select ok((select count(*) from notifications where kind='forumReply')=1
 and forum_events(:c)->0->>'topic'=:t1 and (forum_events(:c)->0->>'at')::timestamptz=(select created_at from notifications where kind='forumReply'),'one exact reply notice');

-- Nobody outside the community, no direct reads, no writes.
select fails('select * from forum_posts'); select fails('select * from forum_reports'); select fails('select * from forum_links');
select fails('insert into community_rules values(''00000000-0000-0000-0000-000000000001'',''forum'',9,''{}'')');
set request.jwt.claims=:other;
select denied(format('select read_forum(%L)',:c),'membership required');
select denied(format('select read_topic(%L)',:t1),'unavailable');
select denied(format('select submit_post(%L,gen_random_uuid(),%L,null,null,%L)',:c,:t1,'x'),'membership required');
select denied(format('select moderate_post(%L,%L,%L)',:t1,'hide','x'),'unavailable');
select denied(format('select report_post(%L,%L)',:t1,'x'),'unavailable');
select ok(forum_events(:c)='[]' and proposal_topics(:c)='{}','other community sees no events');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002","session_id":null}';
select denied(format('select read_forum(%L)',:c),'membership required');
reset role; set role anon;
select fails(format('select read_forum(%L)',:c));
reset role; set role authenticated;

-- Authors change only their own words.
set request.jwt.claims=:two;
select denied(format('select edit_post(%L,%L,%L,%L)',:t1,'Mine',:cat,'x'),'unavailable');
select denied(format('select remove_post(%L)',:t1),'unavailable');
select ok(edit_post(:r1,null,null,'By the east gate')='visible','author edits a reply');
select ok(read_topic(:t1)#>>'{posts,0,edited_at}' is not null,'edit is marked');

-- Reports and moderation.
select report_post(:t1,'Wrong place');
select fails(format('select report_post(%L,%L)',:t1,'again'));
select denied(format('select report_post(%L,%L)',:r1,'own'),'unavailable');
select denied(format('select moderate_post(%L,%L,%L)',:t1,'hide','x'),'unavailable');
select denied(format('select forum_queue(%L)',:c),'founder with MFA required');
set request.jwt.claims=:three;
select edit_post(:t1,'Shared rack',:cat,'Edited after the report');
set request.jwt.claims=:boss1;
select denied(format('select moderate_post(%L,%L,%L)',:t1,'hide','x'),'unavailable');
select denied(format('select submit_post(%L,gen_random_uuid(),%L,null,null,%L)',:c,:t1,'x'),'founder with MFA required');
set request.jwt.claims=:boss;
select ok(forum_queue(:c)#>>'{0,reports,0,seen}' like '%Where should it stand?%','report keeps the reported text');
select denied(format('select moderate_post(%L,%L,null)',:t1,'hide'),'reason required');
select denied(format('select moderate_post(%L,%L,null)',:t1,'approve'),'invalid decision');
select moderate_post(:t1,'hide','Off topic');
select ok(forum_queue(:c)='[]','hiding settles the report');
select ok(exists(select from audit_log where operation='moderate_post' and entity=:t1 and reason='Off topic'
 and new_value::text not like '%rack%'),'moderation is audited without the text');
set request.jwt.claims=:two;
select ok(read_forum(:c)->'topics'='[]','hidden topic leaves the list');
select denied(format('select read_topic(%L)',:t1),'unavailable');
select ok(exists(select from notifications where kind='forumReviewed'),'reporter is told');
set request.jwt.claims=:three;
select ok(read_topic(:t1)->>'reason'='Off topic' and read_topic(:t1)->>'state'='hidden','author sees the reason');
select denied(format('select edit_post(%L,%L,%L,%L)',:t1,'T',:cat,'x'),'post locked');
select denied(format('select remove_post(%L)',:t1),'unavailable');
set request.jwt.claims=:boss;
select moderate_post(:t1,'restore','Reviewed again');
select moderate_post(:r1,'hide','Private detail');
set request.jwt.claims=:three;
select ok(read_topic(:t1)#>>'{posts,0,state}'='hidden' and not (read_topic(:t1)#>'{posts,0}')?'body' and not (read_topic(:t1)#>'{posts,0}')?'author','hidden reply leaves only a marker');
set request.jwt.claims=:boss;
select moderate_post(:t1,'close','Settled');
set request.jwt.claims=:three;
select denied(format('select submit_post(%L,gen_random_uuid(),%L,null,null,%L)',:c,:t1,'x'),'topic closed');
select denied(format('select edit_post(%L,%L,%L,%L)',:t1,'T',:cat,'x'),'post locked');
set request.jwt.claims=:boss;
select moderate_post(:t1,'reopen',null);

-- From a discussion to a proposal and back.
set request.jwt.claims=:two;
select propose_from_topic(:c,:t1,'f0000000-0000-4000-8000-0000000000a1','Buy a rack','General','One rack','Less drying',false);
select ok(jsonb_array_length(read_topic(:t1)->'proposals')=1,'author sees the linked draft');
select ok(proposal_topics(:c)->>'f0000000-0000-4000-8000-0000000000a1'=:t1,'proposal leads back to the topic');
set request.jwt.claims=:three;
select ok(read_topic(:t1)->'proposals'='[]' and proposal_topics(:c)='{}','others do not see a draft');
select fails(format('select propose_from_topic(%L,%L,%L,%L,%L,%L,%L,true)',:c,:t1,'f0000000-0000-4000-8000-0000000000a1','Steal','x','x','x'));
set request.jwt.claims=:two;
select propose(:c,'f0000000-0000-4000-8000-0000000000a1','Buy a rack','General','One rack','Less drying',true);
select propose(:c,'f0000000-0000-4000-8000-0000000000a2','Second','General','x','y',true);
select denied(format('select submit_post(%L,gen_random_uuid(),null,%L,%L,%L,%L)',:c,'T',:cat,'x','f0000000-0000-4000-8000-0000000000a2'),'proposal unavailable');
set request.jwt.claims=:boss;
select review_proposal('f0000000-0000-4000-8000-0000000000a1','published',null);
select review_proposal('f0000000-0000-4000-8000-0000000000a2','published',null);
set request.jwt.claims=:three;
select ok(read_topic(:t1)#>>'{proposals,0,state}'='published','published proposal appears in the topic');
select submit_post(:c,'f0000000-0000-4000-8000-000000000002',null,'About it',:cat,'x','f0000000-0000-4000-8000-0000000000a2');
select denied(format('select submit_post(%L,gen_random_uuid(),null,%L,%L,%L,%L)',:c,'T',:cat,'x','f0000000-0000-4000-8000-0000000000a2'),'discussion exists');
select remove_post('f0000000-0000-4000-8000-000000000002');
select submit_post(:c,'f0000000-0000-4000-8000-000000000003',null,'Again',:cat,'x','f0000000-0000-4000-8000-0000000000a2');
select ok(proposal_topics(:c)->>'f0000000-0000-4000-8000-0000000000a2'='f0000000-0000-4000-8000-000000000003','withdrawn discussion can be replaced');
set request.jwt.claims=:two;
select denied('select read_topic(''f0000000-0000-4000-8000-000000000002'')','unavailable');

-- The Founder changes the rules without code. Existing topics stay.
select denied(format('select set_rules(%L,%L,0,%L)',:c,'forum',(read_forum(:c)->'rules')::text),'founder with MFA required');
set request.jwt.claims=:boss;
select read_forum(:c)->'rules' as d \gset
select denied(format('select set_rules(%L,%L,3,%L)',:c,'forum',:'d'),'stale rules');
select denied(format('select set_rules(%L,%L,0,%L)',:c,'forum',jsonb_set(:'d',array[k],v::jsonb)),'invalid rules')
 from (values('start','"guests"'),('minimum','-1'),('topics','0'),('topics','"5"'),('replies','1.5'),('review','null'),
  ('categories','[]'),('categories','[{"he":"א","en":""}]'),('enabled','1'),('extra','1'),('guide','{"he":"x"}')) x(k,v);
select denied(format('select set_rules(%L,%L,0,%L)',:c,'market',:'d'),'invalid rules');
select ok(set_rules(:c,'forum',0,:'d'::jsonb||'{"start":"threshold","minimum":0.001,"review":"all","topics":2,"replies":1}')=1,'rules published');
set request.jwt.claims=:three;
select ok(read_forum(:c)->'can'='{"start":false,"reply":true}' and jsonb_array_length(read_forum(:c)->'topics')=2,'balance condition blocks new topics only');
select denied(format('select submit_post(%L,gen_random_uuid(),null,%L,%L,%L)',:c,'T',:cat,'x'),'not allowed');
select ok(submit_post(:c,'f0000000-0000-4000-8000-000000000012',:t1,null,null,'Waiting')='pending','reply waits for approval');
select denied(format('select submit_post(%L,gen_random_uuid(),%L,null,null,%L)',:c,:t1,'x'),'daily forum limit');
set request.jwt.claims=:two;
select ok(jsonb_array_length(read_topic(:t1)->'posts')=1,'pending reply is private');
set request.jwt.claims=:boss;
select ok(jsonb_array_length(forum_queue(:c))=1 and forum_queue(:c)#>>'{0,heading}'='Shared rack','queue shows the waiting reply');
select moderate_post('f0000000-0000-4000-8000-000000000012','approve',null);
set request.jwt.claims=:three;
select ok(edit_post('f0000000-0000-4000-8000-000000000012',null,null,'Changed')='pending','edited text is approved again');
set request.jwt.claims=:boss;
select moderate_post('f0000000-0000-4000-8000-000000000012','decline','No');
select ok(set_rules(:c,'forum',1,:'d'::jsonb||'{"start":"founder"}')=2 and set_rules(:c,'forum',2,:'d')=3,'an earlier version is published again');
select denied(format('select set_rules(%L,%L,3,%L,%L)',:c,'forum',:'d','f0000000-0000-4000-8000-0000000000a1'),'approved decision required');
reset role;
update proposals set state='closed',passed=true,implementation='awaiting' where id='f0000000-0000-4000-8000-0000000000a1';
select fails('update community_rules set version=9');
set role authenticated;
select ok(set_rules(:c,'forum',3,:'d'::jsonb||'{"enabled":false}','f0000000-0000-4000-8000-0000000000a1')=4,'rule cites the decision it carries out');
set request.jwt.claims=:three;
select ok((select count(*) from community_rules where decision is not null)=1,'members see which decision was carried out');
select ok(read_forum(:c)->'can'='{"start":false,"reply":false}' and read_forum(:c)->'topics'='[]','closed forum');
select denied(format('select read_topic(%L)',:t1),'unavailable');
set request.jwt.claims=:other;
select ok(not exists(select from community_rules where community_id=:c),'rules stay inside the community');
reset role;
update memberships set status='suspended' where profile_id=(select id from profiles where username='user3');
set role authenticated;
set request.jwt.claims=:three;
select denied(format('select read_forum(%L)',:c),'membership required');
select denied('select remove_post(''f0000000-0000-4000-8000-000000000003'')','unavailable');
reset role;

-- The optional tab.
\ir navigation_fixture.sql
select ok(valid_settings(:'d'),'five saved tabs stay valid');
select jsonb_set(:'d','{public,navigation,tabs,5}','{"id":"community","icon":"✿","label":{"he":"קהילה","en":"Community"},"visible":true}') as six \gset
select ok(valid_settings(:'six'),'community tab accepted');
select ok(not valid_settings(:'six'::jsonb #- '{public,navigation,tabs,1}'),'original tabs required');
rollback;
