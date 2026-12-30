-- Synthetic members 2, 3 and 4, the Founder is 7. A reason, a photo, the Spiral and a promise (0067).
begin;
\set c '''00000000-0000-0000-0000-000000000001'''
\set a '''00000000-0000-0000-0000-000000000003'''
\set two '''{"sub":"10000000-0000-0000-0000-000000000002"}'''
\set three '''{"sub":"10000000-0000-0000-0000-000000000003"}'''
\set four '''{"sub":"10000000-0000-0000-0000-000000000004"}'''
\set boss '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}'''
\set boss1 '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal1"}'''
\set other '''{"sub":"10000000-0000-0000-0000-000000000009","aal":"aal2"}'''
insert into auth.users(id) values('10000000-0000-0000-0000-000000000004') on conflict do nothing;
insert into profiles(username,display_name,auth_user_id) select 'user4','Four','10000000-0000-0000-0000-000000000004'
 where not exists(select from profiles where auth_user_id='10000000-0000-0000-0000-000000000004');
insert into memberships(community_id,profile_id,status) select :c,id,'active' from profiles where username='user4' on conflict do nothing;
update memberships set status='active' where profile_id in (select id from profiles where username in ('user2','user3','user4'));
update profiles set display_name=case username when 'user2' then 'Two' when 'user3' then 'Three' else 'Four' end where username in ('user2','user3','user4');
select id as p2 from profiles where username='user2' \gset
select id as p3 from profiles where username='user3' \gset
select id as p4 from profiles where username='user4' \gset
create function pg_temp.n(i int) returns uuid language sql immutable as $$ select ('d0000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid $$;
create function pg_temp.photo(i int) returns void language sql as $$
 insert into storage.objects(bucket_id,name,owner_id,metadata)
 values('jawl-proof','00000000-0000-0000-0000-000000000001/'||pg_temp.n(i)||'.jpg',auth.uid()::text,'{"mimetype":"image/jpeg","size":32}')
$$;
create function pg_temp.sees(i int) returns boolean language sql as $$
 select exists(select from storage.objects where name='00000000-0000-0000-0000-000000000001/'||pg_temp.n(i)||'.jpg')
$$;
create function pg_temp.key(i int) returns uuid language sql security definer as $$ select photo_key from public.transfers where id=pg_temp.n(i) $$;
create function pg_temp.balance(p uuid) returns numeric language sql security definer as $$ select coalesce((select balance from public.balances where profile_id=p and asset_id='00000000-0000-0000-0000-000000000003'),0) $$;
-- One transfer of any kind.
create function pg_temp.give(i int,p uuid,amt numeric,why text default null,photo boolean default false,share boolean default false,cond boolean default false)
returns bigint language sql as $$ select transfer('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000003',p,amt,pg_temp.n(i),why,photo,share,cond) $$;
create function pg_temp.item(i int) returns jsonb language sql as $$
 select x from jsonb_array_elements(spiral('00000000-0000-0000-0000-000000000001')->'photos') x where x->>'key'=pg_temp.key(i)::text
$$;
create function pg_temp.mine() returns jsonb language sql as $$ select my_wallet('00000000-0000-0000-0000-000000000001') $$;
select count(*) as before from ledger \gset
set role authenticated;
set request.jwt.claims=:two;

-- At least one of the two.
select denied(format('select pg_temp.give(1,%L,1)',:'p3'),'reason or photo required');
select denied(format('select pg_temp.give(1,%L,1,%L)',:'p3',E' \n '),'reason or photo required');
select denied(format('select pg_temp.give(1,%L,1,%L)',:'p3',repeat('x',201)),'reason too long');
select denied(format('select pg_temp.give(1,%L,1,null,true)',:'p3'),'proof unavailable');
select denied(format('select pg_temp.give(1,%L,1000,%L)',:'p3','Too much'),'insufficient balance');
reset role;
select ok((select count(*)=:before from ledger) and not exists(select from transfers where id=pg_temp.n(1)),'a refused transfer leaves nothing');
set role authenticated;

-- A reason alone.
select pg_temp.give(1,:'p3',1,'  Help with the shelf ') as one \gset
select ok(pg_temp.give(1,:'p3',1,'Help with the shelf')=:one,'the same request keeps one receipt');
select denied(format('select pg_temp.give(1,%L,1,%L)',:'p3','Another reason'),'request already used');
select ok(pg_temp.mine()#>'{activity,0}' @> '{"reason":"Help with the shelf","incoming":false,"counterparty":{"en":"Three"}}'
 and not pg_temp.mine()#>'{activity,0}' ?| array['photo','spiral','paidFor'],'sender sees the reason and the recipient');
select ok(not pg_temp.mine()#>'{activity,1}' ?| array['reason','counterparty','transfer'],'a reward has none of these');
set request.jwt.claims=:three;
select denied(format('select pg_temp.give(1,%L,1,%L)',:'p4','Help with the shelf'),'request already used');

-- A photo that is not shared stays between the two sides.
set request.jwt.claims=:two;
select pg_temp.photo(2);
select ok(not pg_temp.sees(2),'an upload that was not sent is not shown');
select pg_temp.give(2,:'p3',1,null,true) as t2 \gset
select ok(pg_temp.give(2,:'p3',1,null,true)=:t2 and pg_temp.sees(2) and pg_temp.mine()#>'{activity,0}'?'photo','a photo alone is enough');
set request.jwt.claims=:three;
select ok(pg_temp.sees(2) and pg_temp.mine()#>'{activity,0}' @> '{"counterparty":{"en":"Two"}}' and pg_temp.mine()#>'{activity,0}'?'photo'
 and pg_temp.mine()#>>'{activity,1,reason}'='Help with the shelf','recipient sees both');
select denied('select remove_transfer_photo(pg_temp.n(2))','unavailable');
set request.jwt.claims=:four;
select ok(not pg_temp.sees(2) and pg_temp.item(2) is null,'another member sees nothing');
set request.jwt.claims=:boss1;
select ok(not pg_temp.sees(2) and not exists(select from transfers),'nor the Founder without the second factor');
set request.jwt.claims=:boss;
select ok(pg_temp.sees(2),'the Founder does');
select denied('select review_transfer_photo(pg_temp.n(2),true)','invalid review');
set request.jwt.claims=:two;
select remove_transfer_photo(pg_temp.n(2)); select remove_transfer_photo(pg_temp.n(2));
select ok(not pg_temp.sees(2) and not pg_temp.mine()#>'{activity,0}'?'photo' and pg_temp.give(2,:'p3',1,null,true)=:t2,'removal hides the photo and leaves the transfer');
set request.jwt.claims=:boss;
select ok(not pg_temp.sees(2),'and hides it from the Founder');

-- The Spiral: with consent, after the Founder looked, for members only, without names.
set request.jwt.claims=:two;
select pg_temp.photo(3);
select pg_temp.give(3,:'p3',1,'A shared meal',true,true);
select ok(pg_temp.item(3) is null and pg_temp.mine()#>>'{activity,0,spiral}'='waiting','a shared photo waits for the Founder');
select denied('select review_transfer_photo(pg_temp.n(3),true)','founder with MFA required');
set request.jwt.claims=:boss1;
select denied('select review_transfer_photo(pg_temp.n(3),true)','founder with MFA required');
set request.jwt.claims=:boss;
select ok((select count(*)=1 from transfers where share_members and shown is null),'it is in the queue');
select review_transfer_photo(pg_temp.n(3),true);
select denied('select review_transfer_photo(pg_temp.n(3),false)','invalid review');
set request.jwt.claims=:four;
select ok(pg_temp.item(3) @> '{"transfer":true,"reason":"A shared meal","conditional":false,"mine":false}' and pg_temp.item(3)->'amount'='null'
 and pg_temp.item(3)::text !~ 'Two|Three' and visible_photo(pg_temp.key(3)),'members see the photo and the reason, no names');
select ok(not pg_temp.sees(3),'and not the original file');
select denied('select pay_pledge(pg_temp.key(3))','transfer closed');
set request.jwt.claims=:other;
select ok(not visible_photo(pg_temp.key(3)),'another community does not');
set request.jwt.claims='{}';
select ok(not visible_photo(pg_temp.key(3)) and pg_temp.item(3) is null and not exists(select from transfers),'nor a guest');
-- Hidden after a complaint.
set request.jwt.claims=:four;
select ask_review(:c,'photo',pg_temp.key(3),'Please check');
set request.jwt.claims=:boss;
select resolve_request((select id from safety_requests where target=pg_temp.key(3)),true,'Shows an address');
select ok(pg_temp.item(3) is null,'the Founder can hide it later');
-- Declined, and taken back.
set request.jwt.claims=:two;
select pg_temp.photo(4); select pg_temp.photo(5);
select pg_temp.give(4,:'p3',1,null,true,true); select pg_temp.give(5,:'p3',1,null,true,true);
set request.jwt.claims=:boss;
select review_transfer_photo(pg_temp.n(4),false); select review_transfer_photo(pg_temp.n(5),true);
select ok(pg_temp.item(4) is null and pg_temp.item(5) is not null,'declined stays out');
set request.jwt.claims=:two;
select remove_transfer_photo(pg_temp.n(5));
select ok(pg_temp.item(5) is null,'the sender takes a photo out of the Spiral');

-- A promise. Member 4 holds nothing.
set request.jwt.claims=:four;
select ok(pg_temp.balance(:'p4')=0,'member 4 starts empty');
select denied(format('select pg_temp.give(10,%L,1,%L)',:'p3','Later'),'insufficient balance');
select denied(format('select pg_temp.give(10,%L,1.0001,%L,false,false,true)',:'p3','Later'),'invalid entry');
select fails(format('select pg_temp.give(10,%L,-1,%L,false,false,true)',:'p3','Later'));
select fails(format('select pg_temp.give(10,%L,1,%L,false,false,true)',:'p4','To myself'));
select pg_temp.photo(10);
select ok(pg_temp.give(10,:'p3',2,'Dinner',true,true,true) is null and pg_temp.give(10,:'p3',2,'Dinner',true,true,true) is null,'a promise moves nothing');
select ok(pg_temp.give(11,:'p3',1,'Second',false,false,true) is null and pg_temp.give(12,:'p2',5,'Third',false,false,true) is null,'three may wait');
select denied(format('select pg_temp.give(13,%L,1,%L,false,false,true)',:'p3','Fourth'),'open transfer limit');
select ok(jsonb_array_length(pg_temp.mine()->'promises')=3 and pg_temp.mine()#>>'{promises,2,spiral}'='waiting' and pg_temp.balance(:'p4')=0,'sender sees them');
set request.jwt.claims=:three;
select ok(jsonb_array_length(pg_temp.mine()->'promises')=2 and pg_temp.mine()#>'{promises,1}' @> '{"incoming":true,"state":"open","counterparty":{"en":"Four"}}','and so does the recipient');
select denied('select pay_pledge(pg_temp.n(10))','unavailable');
select denied('select cancel_pledge(pg_temp.n(10))','transfer closed');
set request.jwt.claims=:two;
select denied('select pay_pledge(pg_temp.key(10))','unavailable');
set request.jwt.claims=:boss;
select review_transfer_photo(pg_temp.n(10),true);
set request.jwt.claims=:three;
select ok(pg_temp.item(10) @> '{"conditional":true,"amount":"2","mine":true}','it shows as a promise');
select denied('select pay_pledge(pg_temp.key(10))','unavailable');

-- One jAwL arrives. The oldest promise is for two, so nothing is paid out of turn.
set request.jwt.claims=:two;
select pg_temp.give(20,:'p4',1,'Thanks');
select ok(pg_temp.balance(:'p4')=1,'less than the oldest promise pays nothing');
select pg_temp.balance(:'p3') as three_before \gset
select pg_temp.give(21,:'p4',2,'More');
select ok(pg_temp.balance(:'p4')=0 and pg_temp.balance(:'p3')=:three_before+3,'enough pays the two oldest, whole');
select ok(pg_temp.item(10) @> '{"conditional":false}' and pg_temp.item(10)->'amount'='null','the photo is no longer conditional');
set request.jwt.claims=:four;
select ok(jsonb_array_length(pg_temp.mine()->'promises')=1 and pg_temp.mine()#>>'{promises,0,reason}'='Third'
 and pg_temp.mine()#>>'{activity,0,reason}'='Second' and pg_temp.give(10,:'p3',2,'Dinner',true,true,true) is not null,'the rest waits, and a late repeat finds its receipt');
select ok((select count(*)=2 from notifications where kind='pledgePaid'),'sender is told');
select denied('select pay_pledge(pg_temp.n(12))','insufficient balance');
select cancel_pledge(pg_temp.n(12));
select denied('select pay_pledge(pg_temp.n(12))','transfer closed');
select denied('select cancel_pledge(pg_temp.n(10))','transfer closed');

-- Someone else pays. Neither name reaches the one who pays.
select pg_temp.photo(14);
select pg_temp.give(14,:'p3',1,'A ride',true,true,true);
set request.jwt.claims=:boss;
select review_transfer_photo(pg_temp.n(14),true);
set request.jwt.claims=:two;
select pg_temp.balance(:'p2') as two_before \gset
select pay_pledge(pg_temp.key(14)) as paid \gset
select ok(pay_pledge(pg_temp.key(14))=:paid and pg_temp.balance(:'p2')=:two_before-1,'paid once by another member');
select ok(pg_temp.mine()#>'{activity,0}' @> '{"paidFor":true,"reason":"A ride","incoming":false}' and not pg_temp.mine()#>'{activity,0}' ?| array['counterparty','photo'],'who learns no names');
set request.jwt.claims=:three;
select ok(pg_temp.mine()#>'{activity,0}' @> '{"counterparty":{"en":"Four"},"amount":"1"}','recipient sees who promised');
select denied('select pay_pledge(pg_temp.key(14))','unavailable');
set request.jwt.claims=:four;
select ok(pg_temp.mine()#>'{promises,0}' @> '{"state":"paid","reason":"A ride"}','sender sees that it was paid');
select denied('select cancel_pledge(pg_temp.n(14))','transfer closed');

-- Two empty members who promise each other. One credit pays both and ends.
select pg_temp.give(30,:'p2',1,'Around',false,false,true);
reset role;
update balances set balance=0 where profile_id=:'p2' and asset_id=:a;
set role authenticated;
set request.jwt.claims=:two;
select pg_temp.give(31,:'p4',1,'And back',false,false,true);
set request.jwt.claims=:three;
select pg_temp.give(32,:'p4',1,'Starts it');
select ok(pg_temp.balance(:'p4')=1 and pg_temp.balance(:'p2')=0,'a circle settles once');
reset role;
select ok(not exists(select from transfers where state='open'),'and leaves nothing open');

-- A promise that cannot be paid never stops the credit.
set role authenticated;
set request.jwt.claims=:two;
select pg_temp.give(33,:'p4',1,'Blocked',false,false,true);
reset role;
update memberships set status='suspended' where profile_id=:'p4';
set role authenticated;
set request.jwt.claims=:three;
select pg_temp.give(34,:'p2',1,'Still arrives');
select ok(pg_temp.balance(:'p2')=1,'credit arrives while the promise waits');
select fails('insert into transfers select * from transfers');
reset role;
select ok(not exists(select from transfers n left join ledger l on l.id=n.ledger where n.state='paid' and l.id is null),'every paid transfer has its row');
rollback;
