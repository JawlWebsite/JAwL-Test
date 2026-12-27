-- Synthetic members 2 and 3, the Founder is 7 and 9 belongs to another community.
begin;
\set c '''00000000-0000-0000-0000-000000000001'''
\set two '''{"sub":"10000000-0000-0000-0000-000000000002"}'''
\set three '''{"sub":"10000000-0000-0000-0000-000000000003"}'''
\set boss '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}'''
\set boss1 '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal1"}'''
\set other '''{"sub":"10000000-0000-0000-0000-000000000009","aal":"aal2"}'''
\set o1 '''c0000000-0000-4000-8000-000000000001'''
\set o2 '''c0000000-0000-4000-8000-000000000002'''
\set r1 '''c0000000-0000-4000-8000-0000000000a1'''
\set r2 '''c0000000-0000-4000-8000-0000000000a2'''
\set r3 '''c0000000-0000-4000-8000-0000000000a3'''
\set r4 '''c0000000-0000-4000-8000-0000000000a4'''
\set r5 '''c0000000-0000-4000-8000-0000000000a5'''
\set entry '''{"title":"Speaker","category":{"he":"אלקטרוניקה","en":"Electronics"},"condition":{"he":"תקין","en":"Works"},"body":"Small and loud"}'''
update memberships set status='active' where profile_id in (select id from profiles where username in ('user2','user3'));
create function pg_temp.photo(id text) returns void language sql as $$
 insert into storage.objects(bucket_id,name,owner_id,metadata)
 values('jawl-proof','00000000-0000-0000-0000-000000000001/'||id||'.jpg',auth.uid()::text,'{"mimetype":"image/jpeg","size":32}')
$$;
set role authenticated;

-- Offer with a checked photo, then receipt.
set request.jwt.claims=:three;
select ok(read_store(:c) @> '{"version":0,"can":{"offer":true,"request":true},"objects":[],"own":[]}','approved defaults');
select denied(format('select save_object(%L,%L,0,%L)',:c,:o1,:entry),'proof unavailable');
select pg_temp.photo(:o1);
select denied(format('select save_object(%L,%L,0,%L)',:c,:o1,:entry::jsonb||'{"price":5}'),'invalid item');
select denied(format('select save_object(%L,%L,0,%L)',:c,:o1,:entry::jsonb||'{"condition":{"he":"x","en":"y"}}'),'unknown category');
select fails(format('select save_object(%L,%L,0,%L)',:c,:o1,:entry::jsonb||'{"title":" "}'));
select ok(save_object(:c,:o1,0,:entry)='offered','offer waits for receipt');
select ok(save_object(:c,:o1,0,:entry)='offered','same request is repeated safely');
select save_object(:c,:o1,1,:entry::jsonb||'{"title":"Red speaker"}');
select denied(format('select save_object(%L,%L,1,%L)',:c,:o1,:entry),'stale item');
select ok((select count(*)=1 from storage.objects where name like '%'||:o1||'%') and jsonb_array_length(read_store(:c)->'own')=1 and read_store(:c)->'objects'='[]','donor sees the offer and its photo');
set request.jwt.claims=:two;
select denied(format('select read_object(%L)',:o1),'unavailable');
select ok(not exists(select from storage.objects where name like '%'||:o1||'%'),'others see no photo before receipt');
select denied(format('select request_object(%L,%L,%L,3,null)',:o1,:r1,'borrow'),'unavailable');
select denied(format('select decide_object(%L,%L,null)',:o1,'receive'),'unavailable');
set request.jwt.claims=:boss1;
select denied(format('select decide_object(%L,%L,null)',:o1,'receive'),'unavailable');
select denied(format('select store_queue(%L)',:c),'founder with MFA required');
set request.jwt.claims=:boss;
select ok(jsonb_array_length(store_queue(:c)->'offers')=1,'Founder sees the offer');
select denied(format('select decide_object(%L,%L,null)',:o1,'decline'),'reason required');
select decide_object(:o1,'receive',null);
set request.jwt.claims=:three;
select denied(format('select save_object(%L,%L,2,%L)',:c,:o1,:entry),'item locked');
select denied(format('select withdraw_object(%L)',:o1),'unavailable');
select ok((store_events(:c)#>>'{0,at}')::timestamptz=(select created_at from notifications where kind='storeDecision'),'exact receipt notice');
set request.jwt.claims=:other;
select denied(format('select read_store(%L)',:c),'membership required');
select denied(format('select read_object(%L)',:o1),'unavailable');
select ok(not exists(select from storage.objects where name like '%'||:o1||'%') and not store_photo('00000000-0000-0000-0000-000000000001/'||:o1||'.jpg'),'photo stays inside the community');

-- Borrow with approval. Only the Founder learns who holds the object.
set request.jwt.claims=:two;
select ok((select count(*)=1 from storage.objects where name like '%'||:o1||'%') and jsonb_array_length(read_store(:c,null,'SPEAKER')->'objects')=1,'members see the object and its photo');
select denied(format('select request_object(%L,%L,%L,15,null)',:o1,:r1,'borrow'),'invalid days');
select denied(format('select request_object(%L,%L,%L,null,null)',:o1,:r1,'borrow'),'invalid days');
select denied(format('select request_object(%L,%L,%L,3,null)',:o1,:r1,'buy'),'not allowed');
select ok(request_object(:o1,:r1,'borrow',3,'For a party')='waiting','request waits for approval');
select ok(request_object(:o1,:r1,'borrow',3,'For a party')='waiting','request is repeated safely');
select denied(format('select request_object(%L,%L,%L,3,null)',:o1,:r2,'borrow'),'already requested');
set request.jwt.claims=:three;
select ok(request_object(:o1,:r2,'keep',null,null)='waiting','a second member joins the line');
select ok(read_object(:o1)#>>'{request,line}'='2' and not read_object(:o1)?'history','own place in line, no names');
select denied(format('select decide_request(%L,%L,null)',:r2,'approve'),'unavailable');
set request.jwt.claims=:boss;
select ok(jsonb_array_length(store_queue(:c)->'requests')=1 and read_object(:o1)#>>'{history,0,note}'='For a party','Founder sees who asks');
select decide_request(:r1,'approve',null);
select denied(format('select decide_request(%L,%L,null)',:r2,'approve'),'invalid decision');
select ok(store_queue(:c)#>>'{loans,0,late}'='false' and store_queue(:c)#>'{loans,0}'?'holder','Founder sees the loan');
set request.jwt.claims=:two;
select ok((read_object(:o1)#>>'{request,due_at}')::timestamptz=now()+interval '3 days','due date counts from the handover');
select ok((store_events(:c)#>>'{0,at}')::timestamptz=(select created_at from notifications where kind='storeApproved'),'exact handover notice');
select denied(format('select cancel_request(%L)',:r1),'unavailable');
set request.jwt.claims=:three;
select ok(read_object(:o1)?'back_at' and read_object(:o1)->>'state'='out' and read_object(:o1)::text not like '%For a party%'
 and read_store(:c)::text not like '%holder%','members see only that it is out');
reset role;
update store_requests set due_at=now()-interval '1 day' where id=:r1;
set role authenticated;
set request.jwt.claims=:two;
select ok(read_object(:o1)#>>'{request,late}'='true' and read_object(:o1)?'back_at','borrower sees a late return');
set request.jwt.claims=:three;
select ok(read_object(:o1)->>'state'='out' and not read_object(:o1)?'back_at','other members do not learn that it is late');
set request.jwt.claims=:boss;
select ok(store_queue(:c)#>>'{loans,0,late}'='true','Founder sees a late return');
select decide_request(:r1,'return',null);
select ok(read_object(:o1)->>'state'='available' and read_object(:o1)#>>'{history,0,state}'='returned','with approval the next in line waits for the Founder');
select denied(format('select decide_request(%L,%L,null)',:r2,'decline'),'reason required');
select decide_request(:r2,'decline','Needed for loans');
set request.jwt.claims=:three;
select ok(read_object(:o1)#>>'{request,reason}'='Needed for loans','requester reads the reason');

-- Automatic approval, the line, and keeping.
set request.jwt.claims=:boss;
select read_store(:c)->'rules' as d \gset
select denied(format('select set_rules(%L,%L,0,%L)',:c,'reuse',jsonb_set(:'d',array[k],v::jsonb)),'invalid rules')
 from (values('uses','"sell"'),('days','0'),('approval','1'),('conditions','[]')) x(k,v);
select ok(set_rules(:c,'reuse',0,:'d'::jsonb||'{"approval":false,"held":1}')=1,'rules published without code');
set request.jwt.claims=:two;
select ok(request_object(:o1,:r3,'borrow',2,null)='out','automatic handover');
set request.jwt.claims=:three;
select ok(request_object(:o1,:r4,'keep',null,null)='waiting','line behind a loan');
select pg_temp.photo(:o2);
select save_object(:c,:o2,0,:entry::jsonb||'{"title":"Charger"}');
set request.jwt.claims=:boss;
select decide_object(:o2,'receive',null);
set request.jwt.claims=:two;
select denied(format('select request_object(%L,%L,%L,2,null)',:o2,:r5,'borrow'),'store limit');
set request.jwt.claims=:boss;
select decide_request(:r3,'return',null);
set request.jwt.claims=:three;
select ok(read_object(:o1)->>'state'='kept' and read_object(:o1)#>>'{request,state}'='kept' and read_store(:c)->'own' @> '[{"title":"Red speaker"}]','next in line keeps it');
set request.jwt.claims=:two;
select denied(format('select read_object(%L)',:o1),'unavailable');
select ok(not exists(select from storage.objects where name like '%'||:o1||'%'),'a kept object leaves the store with its photo');

-- Discussion, loss, retirement, closing.
select ok(discuss_record(:c,'reuse',:o2,'c0000000-0000-4000-8000-0000000000f1','On chargers','{"he":"כללי","en":"General"}','Which plug?')='visible','object opens a discussion');
select ok(read_object(:o2)->>'topic'='c0000000-0000-4000-8000-0000000000f1' and topic_source('c0000000-0000-4000-8000-0000000000f1') @> '[{"area":"reuse","title":"Charger"}]','linked both ways');
select ok(request_object(:o2,:r5,'borrow',2,null)='out','borrowed');
set request.jwt.claims=:boss;
select denied(format('select decide_object(%L,%L,%L)',:o2,'retire','x'),'invalid decision');
select denied(format('select decide_request(%L,%L,null)',:r5,'lost'),'reason required');
select decide_request(:r5,'lost','Broken');
select ok(read_store(:c,null,null,true)->'objects' @> '[{"title":"Charger","state":"retired"},{"title":"Red speaker","state":"kept"}]','Founder keeps the history');
select decide_object(:o2,'restore','Repaired');
select set_rules(:c,'reuse',1,:'d'::jsonb||'{"uses":"keep","line":false}');
set request.jwt.claims=:two;
select denied(format('select request_object(%L,gen_random_uuid(),%L,2,null)',:o2,'borrow'),'not allowed');
select ok(request_object(:o2,gen_random_uuid(),'keep',null,null)='waiting','request to keep');
set request.jwt.claims=:three;
select denied(format('select request_object(%L,gen_random_uuid(),%L,null,null)',:o2,'keep'),'object taken');
select ok(read_store(:c,null,null,true)->'objects'='[]','history is for the Founder');
select fails('select * from store_objects'); select fails('select * from store_requests');
set request.jwt.claims=:boss;
select set_rules(:c,'reuse',2,:'d'::jsonb||'{"enabled":false}');
set request.jwt.claims=:two;
select ok(read_store(:c)->'objects'='[]','closed store');
select denied(format('select read_object(%L)',:o2),'unavailable');
select ok((select count(*)=0 from storage.objects where name like '%'||:o2||'%'),'closed store hides its photos');
reset role; set role anon;
select fails(format('select read_store(%L)',:c)); select fails('select store_photo(''x'')');
rollback;
