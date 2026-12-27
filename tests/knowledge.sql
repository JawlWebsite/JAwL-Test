-- Synthetic members 2 and 3, the Founder is 7 and 9 belongs to another community.
begin;
\set c '''00000000-0000-0000-0000-000000000001'''
\set two '''{"sub":"10000000-0000-0000-0000-000000000002"}'''
\set three '''{"sub":"10000000-0000-0000-0000-000000000003"}'''
\set boss '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}'''
\set boss1 '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal1"}'''
\set other '''{"sub":"10000000-0000-0000-0000-000000000009","aal":"aal2"}'''
\set p1 '''b0000000-0000-4000-8000-000000000001'''
\set w1 '''b0000000-0000-4000-8000-0000000000a1'''
update memberships set status='active' where profile_id in (select id from profiles where username in ('user2','user3'));
select '{"title":"Fix a speaker","category":{"he":"כללי","en":"General"},"type":{"he":"מדריך","en":"Guide"},"body":"Open the case","link":"https://example.org/a","workshop":false}' as page \gset
select jsonb_build_object('title','Repair evening','category','{"he":"אנרגיה","en":"Energy"}'::jsonb,'body','Bring a lamp','workshop',true,
 'starts_at',now()+interval '3 days','ends_at',now()+interval '3 days 2 hours','place','Garden room','seats',1,'minimum',0,'meeting','https://example.org/room') as event \gset
set role authenticated;

-- The rules come from one definition.
set request.jwt.claims=:three;
select ok((select count(*)=(select count(*) from rule_areas) and bool_and(jsonb_typeof(f->'label')='object') from rule_areas,jsonb_array_elements(fields) f where f->>'key'='enabled'),'members read the definitions');
select fails('update rule_areas set defaults=''{}''');
select ok(read_library(:c)->'can'='{"host":true,"suggest":true}' and read_library(:c)->'pages'='[]','approved defaults');

-- Suggest, approve, search.
select ok(save_item(:c,:p1,0,:'page')='pending','suggestion waits for the Founder');
select ok(save_item(:c,:p1,0,:'page')='pending','same request is repeated safely');
select denied(format('select save_item(%L,gen_random_uuid(),0,%L)',:c,:'page'::jsonb||'{"type":{"he":"x","en":"y"}}'),'unknown category');
select denied(format('select save_item(%L,gen_random_uuid(),0,%L)',:c,:'page'::jsonb||'{"state":"visible"}'),'invalid item');
select fails(format('select save_item(%L,gen_random_uuid(),0,%L)',:c,:'page'::jsonb||j)) from (values
 ('{"link":"javascript:alert(1)"}'::jsonb),('{"link":"http://example.org"}'),('{"title":" "}'),('{"body":""}'),('{"seats":3}'),('{"meeting":"x"}')) x(j);
select denied(format('select decide_item(%L,%L,null)',:p1,'approve'),'unavailable');
select denied(format('select library_queue(%L)',:c),'founder with MFA required');
select ok(read_item(:p1)->>'state'='pending','author reads the suggestion');
set request.jwt.claims=:two;
select denied(format('select read_item(%L)',:p1),'unavailable');
select denied(format('select save_item(%L,%L,1,%L)',:c,:p1,:'page'),'unavailable');
select ok(read_library(:c)->'pages'='[]','others do not see it');
set request.jwt.claims=:boss1;
select denied(format('select decide_item(%L,%L,null)',:p1,'approve'),'unavailable');
set request.jwt.claims=:boss;
select ok(jsonb_array_length(library_queue(:c))=1,'Founder queue');
select denied(format('select decide_item(%L,%L,null)',:p1,'decline'),'reason required');
select decide_item(:p1,'approve',null);
set request.jwt.claims=:two;
select ok(jsonb_array_length(read_library(:c,null,'SPEAKER')->'pages')=1 and read_library(:c,null,'zebra')->'pages'='[]'
 and read_library(:c,'{"he":"אנרגיה","en":"Energy"}')->'pages'='[]' and not (read_library(:c)#>'{pages,0}')?'body','search, topic filter and short list');
select ok(read_item(:p1)->>'link'='https://example.org/a','published page');
set request.jwt.claims=:three;
select denied(format('select save_item(%L,%L,1,%L)',:c,:p1,:'page'),'item locked');
select ok(library_events(:c)#>>'{0,kind}'='libraryDecision'
 and (library_events(:c)#>>'{0,at}')::timestamptz=(select created_at from notifications where kind='libraryDecision'),'exact decision notice');
set request.jwt.claims=:boss;
select save_item(:c,:p1,1,:'page'::jsonb||'{"title":"Fix any speaker"}');
select denied(format('select save_item(%L,%L,1,%L)',:c,:p1,:'page'),'stale item');
select ok(read_item(:p1)->>'title'='Fix any speaker' and exists(select from audit_log where operation='edit_library_item'),'Founder edit is audited');

-- Workshops: seats, waiting line, private meeting details.
select denied(format('select save_item(%L,gen_random_uuid(),0,%L)',:c,:'event'::jsonb||'{"starts_at":"2020-01-01T00:00:00Z","ends_at":null}'),'future date required');
select fails(format('select save_item(%L,gen_random_uuid(),0,%L)',:c,:'event'::jsonb||j)) from (values
 ('{"starts_at":null}'::jsonb),('{"starts_at":"infinity","ends_at":null}'),('{"ends_at":"2020-01-01T00:00:00Z"}'),('{"seats":0}'),('{"minimum":-1}')) x(j);
select ok(save_item(:c,:w1,0,:'event')='visible','Founder publishes a workshop');
set request.jwt.claims=:two;
select ok(read_item(:w1)->>'has_meeting'='true' and not read_item(:w1)?'meeting' and not read_item(:w1)?'people' and not (read_library(:c)#>'{workshops,0}')?'meeting','meeting details are private');
select ok(join_workshop(:w1,true)='registered' and join_workshop(:w1,true)='registered','one seat for each member');
select ok(read_item(:w1)->>'meeting'='https://example.org/room','registered member sees the meeting');
set request.jwt.claims=:three;
select ok(join_workshop(:w1,true)='waiting','full workshop has a line');
select ok(read_item(:w1)->>'place_in_line'='1' and not read_item(:w1)?'meeting','place in line without meeting details');
set request.jwt.claims=:other;
select denied(format('select join_workshop(%L,true)',:w1),'unavailable');
select denied(format('select read_item(%L)',:w1),'unavailable');
select denied(format('select read_library(%L)',:c),'membership required');
select ok(library_events(:c)='[]','no events outside the community');
set request.jwt.claims=:boss;
select ok(jsonb_array_length(read_item(:w1)->'people')=2,'Founder sees who takes part');
set request.jwt.claims=:two;
select ok(join_workshop(:w1,false)='cancelled','member cancels');
select ok(not read_item(:w1)?'meeting','cancelling ends access to the meeting');
set request.jwt.claims=:three;
select ok(read_item(:w1)->>'status'='registered' and read_item(:w1)?'meeting' and exists(select from notifications where kind='workshopSeat'),'first in line gets the seat and a notice');
set request.jwt.claims=:two;
select ok(join_workshop(:w1,true)='waiting','returning member joins the end of the line');
set request.jwt.claims=:boss;
select save_item(:c,:w1,1,:'event'::jsonb||'{"seats":2,"place":"Library"}');
set request.jwt.claims=:two;
select ok(read_item(:w1)->>'status'='registered' and exists(select from notifications where kind='workshopChanged'),'added seat goes to the line and a change is announced');
select join_workshop(:w1,false);
set request.jwt.claims=:boss;
select save_item(:c,:w1,2,:'event'::jsonb||'{"seats":5,"place":"Library","minimum":100000000}');
set request.jwt.claims=:two;
select balance as held from balances where profile_id=me() \gset
select denied(format('select join_workshop(%L,true)',:w1),'balance required');
select ok((select balance from balances where profile_id=me())=:held,'nothing is charged');

-- Discussion of an item.
select ok(discuss_record(:c,'knowledge',:p1,'b0000000-0000-4000-8000-0000000000f1','On speakers','{"he":"כללי","en":"General"}','Which glue?')='visible','item opens a discussion');
select ok(read_item(:p1)->>'topic'='b0000000-0000-4000-8000-0000000000f1' and topic_source('b0000000-0000-4000-8000-0000000000f1')#>>'{0,title}'='Fix any speaker','linked both ways');
select denied(format('select discuss_record(%L,%L,%L,gen_random_uuid(),%L,%L,%L)',:c,'knowledge',:p1,'T','{"he":"כללי","en":"General"}','x'),'discussion exists');
select denied(format('select discuss_record(%L,%L,%L,gen_random_uuid(),%L,%L,%L)',:c,'forum',:p1,'T','{"he":"כללי","en":"General"}','x'),'unavailable');

-- Cancelling, hiding, closing.
set request.jwt.claims=:boss;
select decide_item(:w1,'cancel','Rain');
select decide_item(:p1,'hide','Outdated');
set request.jwt.claims=:three;
select ok(read_item(:w1)->>'state'='cancelled' and read_item(:w1)->>'reason'='Rain' and not read_item(:w1)?'meeting'
 and exists(select from notifications where kind='workshopCancelled'),'participants learn of a cancellation');
select denied(format('select join_workshop(%L,true)',:w1),'unavailable');
set request.jwt.claims=:two;
select denied(format('select read_item(%L)',:p1),'unavailable');
select ok(topic_source('b0000000-0000-4000-8000-0000000000f1')='[]','hidden item leaves the discussion');
set request.jwt.claims=:boss;
select read_library(:c)->'rules' as d \gset
select denied(format('select set_rules(%L,%L,0,%L)',:c,'knowledge',jsonb_set(:'d',array[k],v::jsonb)),'invalid rules')
 from (values('host','"guests"'),('review','"yes"'),('daily','101'),('types','[]'),('topics','5')) x(k,v);
select ok(set_rules(:c,'knowledge',0,:'d'::jsonb||'{"review":false,"daily":2,"host":"founder","waitlist":false}')=1,'rules published without code');
set request.jwt.claims=:two;
select ok(save_item(:c,'b0000000-0000-4000-8000-000000000002',0,:'page')='visible' and save_item(:c,'b0000000-0000-4000-8000-000000000002',1,:'page')='visible','author edits freely without review');
select denied(format('select save_item(%L,gen_random_uuid(),0,%L)',:c,:'event'),'not allowed');
select save_item(:c,'b0000000-0000-4000-8000-000000000003',0,:'page'::jsonb||'{"title":"Next"}');
select denied(format('select save_item(%L,gen_random_uuid(),0,%L)',:c,:'page'),'daily library limit');
select withdraw_item('b0000000-0000-4000-8000-000000000003');
select denied('select read_item(''b0000000-0000-4000-8000-000000000003'')','unavailable');
select fails('select * from library_items'); select fails('select * from workshop_signups'); select fails('select * from topic_records');
set request.jwt.claims=:boss;
select set_rules(:c,'knowledge',1,:'d'::jsonb||'{"enabled":false}');
set request.jwt.claims=:two;
select ok(read_library(:c)->'pages'='[]' and read_library(:c)->'workshops'='[]','closed library');
reset role; set role anon;
select fails(format('select read_library(%L)',:c)); select fails('select * from rule_areas');
rollback;
