-- Synthetic members 2 and 3, the Founder is 7 and 9 belongs to another community.
begin;
\set c '''00000000-0000-0000-0000-000000000001'''
\set two '''{"sub":"10000000-0000-0000-0000-000000000002"}'''
\set three '''{"sub":"10000000-0000-0000-0000-000000000003"}'''
\set boss '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}'''
\set boss1 '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal1"}'''
\set other '''{"sub":"10000000-0000-0000-0000-000000000009","aal":"aal2"}'''
\set cat '''{"he":"כללי","en":"General"}'''
\set t1 '''a1000000-0000-4000-8000-000000000001'''
\set r1 '''a1000000-0000-4000-8000-000000000002'''
\set p1 '''a1000000-0000-4000-8000-000000000003'''
\set n1 '''a1000000-0000-4000-8000-0000000000a1'''
\set n2 '''a1000000-0000-4000-8000-0000000000a2'''
update memberships set status='active' where profile_id in (select id from profiles where username in ('user2','user3'));
set role authenticated;
set request.jwt.claims=:three;
select submit_post(:c,:t1,null,'Shared rack',:cat,'Where?');
select save_item(:c,:p1,0,'{"title":"Fix a speaker","category":{"he":"כללי","en":"General"},"type":{"he":"מדריך","en":"Guide"},"body":"Open it","workshop":false}');
select denied(format('select send_note(%L,%L,%L,%L)',:n1,'forum',:t1,'x'),'unavailable');
set request.jwt.claims=:two;
select submit_post(:c,:r1,:t1,null,null,'By the gate');
select denied(format('select send_note(%L,%L,%L,%L)',:n1,'forum',:t1,'x'),'unavailable');
set request.jwt.claims=:other;
select denied(format('select send_note(%L,%L,%L,%L)',:n1,'forum',:t1,'x'),'unavailable');
set request.jwt.claims=:boss1;
select denied(format('select send_note(%L,%L,%L,%L)',:n1,'forum',:t1,'x'),'unavailable');

set request.jwt.claims=:boss;
select denied(format('select send_note(%L,%L,%L,%L)',:n1,'forum',:r1,'x'),'unavailable');
select denied(format('select send_note(%L,%L,%L,%L)',:n1,'reuse',:t1,'x'),'unavailable');
select fails(format('select send_note(%L,%L,%L,%L)',:n1,'forum',:t1,E' \n'));
select fails(format('select send_note(%L,%L,%L,%L)',:n1,'forum',:t1,repeat('x',1001)));
select fails(format('select send_note(%L,%L,%L,%L,true)',:n2,'knowledge',:p1,' '));
select ok(read_item(:p1)->>'state'='pending','an invalid note leaves the item waiting');
select send_note(:n1,'forum',:t1,'Add a picture');
select send_note(:n1,'forum',:t1,'Add a picture');
select denied(format('select send_note(%L,%L,%L,%L)',:n1,'forum',:t1,'Other'),'conflicting request');
select denied(format('select send_note(%L,%L,%L,%L,true)',:n2,'forum',:t1,'x'),'invalid decision');
select send_note(:n2,'knowledge',:p1,'Thank you',true);
select send_note(:n2,'knowledge',:p1,'Thank you',true);
select ok(read_item(:p1)->>'state'='visible' and jsonb_array_length(read_notes('knowledge',:p1))=1 and jsonb_array_length(read_notes('forum',:t1))=1,'approval and note together, a repeated request is safe');
select ok((select count(*)=2 and bool_and(new_value-'area'='{}' and reason is null) from audit_log where operation='author_note'),'the log records the act without the text');
select submit_post(:c,'a1000000-0000-4000-8000-000000000004',null,'Own',:cat,'x');
select denied(format('select send_note(gen_random_uuid(),%L,%L,%L)','forum','a1000000-0000-4000-8000-000000000004','x'),'unavailable');

set request.jwt.claims=:three;
select ok(read_notes('forum',:t1)#>>'{0,body}'='Add a picture' and read_notes('knowledge',:p1)#>>'{0,body}'='Thank you','author reads both');
select ok((select count(*) from notifications where kind='authorNote')=2
 and (select bool_and((e->>'at')::timestamptz in (select created_at from notifications where kind='authorNote')) and count(*)=2
  from jsonb_array_elements(note_events(:c)) e),'exact notices');
select ok(read_topic(:t1)::text not like '%Add a picture%','the note is not part of the topic');
select fails('select * from author_notes');
set request.jwt.claims=:two;
select ok(read_notes('forum',:t1)='[]' and read_notes('knowledge',:p1)='[]' and note_events(:c)='[]','other members see nothing');
set request.jwt.claims=:other;
select ok(read_notes('forum',:t1)='[]' and note_events(:c)='[]','another community sees nothing');
set request.jwt.claims=:boss1;
select ok(read_notes('forum',:t1)='[]','the Founder needs the second factor');
set request.jwt.claims=:three;
select remove_post(:t1);
set request.jwt.claims=:boss;
select denied(format('select send_note(gen_random_uuid(),%L,%L,%L)','forum',:t1,'x'),'unavailable');
reset role;
update memberships set status='suspended' where profile_id=(select id from profiles where username='user3');
set role authenticated;
set request.jwt.claims=:three;
select ok(read_notes('knowledge',:p1)='[]' and note_events(:c)='[]','a suspended author cannot read');
reset role; set role anon;
select fails(format('select read_notes(%L,%L)','forum',:t1)); select fails('select * from author_notes');
rollback;
