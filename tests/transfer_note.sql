-- Synthetic members 2 and 3, the Founder is 7. A transfer carries a reason, a photo or both (0067).
begin;
\set c '''00000000-0000-0000-0000-000000000001'''
\set a '''00000000-0000-0000-0000-000000000003'''
\set two '''{"sub":"10000000-0000-0000-0000-000000000002"}'''
\set three '''{"sub":"10000000-0000-0000-0000-000000000003"}'''
\set four '''{"sub":"10000000-0000-0000-0000-000000000004"}'''
\set boss '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}'''
\set boss1 '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal1"}'''
\set t1 '''d0000000-0000-4000-8000-000000000001'''
\set t2 '''d0000000-0000-4000-8000-000000000002'''
\set t3 '''d0000000-0000-4000-8000-000000000003'''
update memberships set status='active' where profile_id in (select id from profiles where username in ('user2','user3','user4'));
select id as r from profiles where username='user3' \gset
create function pg_temp.photo(id text) returns void language sql as $$
 insert into storage.objects(bucket_id,name,owner_id,metadata)
 values('jawl-proof','00000000-0000-0000-0000-000000000001/'||id||'.jpg',auth.uid()::text,'{"mimetype":"image/jpeg","size":32}')
$$;
create function pg_temp.sees(request text) returns boolean language sql as $$
 select exists(select from storage.objects where name='00000000-0000-0000-0000-000000000001/'||request||'.jpg')
$$;
select count(*) as before from ledger \gset
set role authenticated;
set request.jwt.claims=:two;

-- At least one of the two.
select denied(format('select transfer(%L,%L,%L,1,%L)',:c,:a,:'r',:t1),'reason or photo required');
select denied(format('select transfer(%L,%L,%L,1,%L,%L)',:c,:a,:'r',:t1,E' \n '),'reason or photo required');
select denied(format('select transfer(%L,%L,%L,1,%L,%L)',:c,:a,:'r',:t1,repeat('x',201)),'reason too long');
select denied(format('select transfer(%L,%L,%L,1,%L,null,true)',:c,:a,:'r',:t1),'proof unavailable');
reset role;
select ok((select count(*)=:before from ledger),'a refused transfer moves nothing');
set role authenticated;

-- A reason alone.
select transfer(:c,:a,:'r',1,:t1,'  Help with the shelf ') as one \gset
select ok(transfer(:c,:a,:'r',1,:t1,'Help with the shelf')=:one,'the same request keeps one receipt');
select fails(format('select transfer(%L,%L,%L,1,%L,%L)',:c,:a,:'r',:t1,'Another reason'));
select ok(my_wallet(:c)#>'{activity,0}' @> '{"reason":"Help with the shelf","incoming":false}'
 and my_wallet(:c)#>>'{activity,0,counterparty,en}'=(select display_name from find_recipient(:c,'user3')) and not my_wallet(:c)#>'{activity,0}'?'photo','sender sees the reason and the other side');
select ok(not my_wallet(:c)#>'{activity,1}'?'reason' and not my_wallet(:c)#>'{activity,1}'?'counterparty','a reward has neither');

-- A photo alone.
select pg_temp.photo(:t2);
select ok(not pg_temp.sees(:t2),'an upload that was not sent is not shown');
select transfer(:c,:a,:'r',1,:t2,null,true) as two_id \gset
select ok(transfer(:c,:a,:'r',1,:t2,null,true)=:two_id,'a photo transfer is repeated safely');
select fails(format('select transfer(%L,%L,%L,1,%L,%L,false)',:c,:a,:'r',:t2,'Words instead'));
select ok(pg_temp.sees(:t2) and my_wallet(:c)#>'{activity,0}'?'photo','sender sees the photo');
set request.jwt.claims=:three;
select ok(pg_temp.sees(:t2) and my_wallet(:c)#>'{activity,0}'?'photo' and my_wallet(:c)#>>'{activity,1,reason}'='Help with the shelf','recipient sees both');
select denied(format('select remove_transfer_photo(%s)',:two_id),'unavailable');
set request.jwt.claims=:four;
select ok(not pg_temp.sees(:t2),'another member does not');
select denied(format('select remove_transfer_photo(%s)',:two_id),'unavailable');
set request.jwt.claims=:boss1;
select ok(not pg_temp.sees(:t2),'nor the Founder without the second factor');
set request.jwt.claims=:boss;
select ok(pg_temp.sees(:t2),'the Founder does');
set request.jwt.claims='{}';
select ok(not pg_temp.sees(:t2),'a guest does not');
select fails('select * from transfer_notes');

-- Removal hides the photo and leaves the transfer.
set request.jwt.claims=:two;
select denied(format('select remove_transfer_photo(%s)',:one),'unavailable');
select remove_transfer_photo(:two_id);
select remove_transfer_photo(:two_id);
select ok(not pg_temp.sees(:t2) and not my_wallet(:c)#>'{activity,0}'?'photo','a removed photo is gone for the sender');
select ok(transfer(:c,:a,:'r',1,:t2,null,true)=:two_id,'a late repeat still finds its receipt');
set request.jwt.claims=:three;
select ok(not pg_temp.sees(:t2) and my_wallet(:c)#>>'{activity,0,id}'=:'two_id','and for the recipient, who keeps the transfer');
set request.jwt.claims=:boss;
select ok(not pg_temp.sees(:t2),'and for the Founder');

-- A photo is used once.
set request.jwt.claims=:two;
select pg_temp.photo(:t3);
select transfer(:c,:a,:'r',1,:t3,'With both',true);
select fails(format('insert into proof_claims(proof,photo_key,event_id) values(%L,gen_random_uuid(),gen_random_uuid())','x'));
reset role;
select ok((select count(*)=:before+3 from ledger) and (select count(*)=3 from transfer_notes),'three transfers, three notes');
rollback;
