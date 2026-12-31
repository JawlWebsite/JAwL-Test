-- Which action a transferred jAwL was earned by (0068). Synthetic members 2, 3 and 4, the Founder is 7.
begin;
\set c '''00000000-0000-0000-0000-000000000001'''
\set a '''00000000-0000-0000-0000-000000000003'''
insert into auth.users(id) values('10000000-0000-0000-0000-000000000004') on conflict do nothing;
insert into profiles(username,display_name,auth_user_id) select 'user4','Four','10000000-0000-0000-0000-000000000004'
 where not exists(select from profiles where auth_user_id='10000000-0000-0000-0000-000000000004');
insert into memberships(community_id,profile_id,status) select :c,id,'active' from profiles where username='user4' on conflict do nothing;
update memberships set status='active' where profile_id in (select id from profiles where username in ('user2','user3','user4'));
select id as p2 from profiles where username='user2' \gset
select id as p3 from profiles where username='user3' \gset
select id as p4 from profiles where username='user4' \gset
create function pg_temp.equal() returns boolean language sql security definer as $$
 select not exists(select from public.balances b full join (select asset_id,holder,sum(remaining) held from public.ledger_parts group by 1,2) p
  on (p.asset_id,p.holder)=(b.asset_id,b.profile_id) where coalesce(b.balance,0)<>coalesce(p.held,0)) $$;
select ok(pg_temp.equal(),'parts follow every balance of the whole suite');
-- Empty both sides, so the order below is known.
insert into ledger(community_id,asset_id,type,from_profile,amount,event_key) select :c,:a,'correction',profile_id,balance,'empty:'||profile_id
 from balances where asset_id=:a and profile_id in (:'p2',:'p3',:'p4') and balance>0;
select ok(not exists(select from ledger_parts where asset_id=:a and holder in (:'p2',:'p3',:'p4') and remaining>0),'nothing left');

-- Three credits: two actions and one that names nothing.
create temp table made(k int,id uuid default gen_random_uuid());
insert into made select generate_series(1,3);
-- Copies of existing rows. Their own checks belong to other suites.
set local session_replication_role=replica;
insert into action_versions select (jsonb_populate_record(x,jsonb_build_object('community_id',:c,'action_id',m.id,'version',1,'definition',
  x.definition||jsonb_build_object('name',jsonb_build_object('en','Action '||m.k,'he','פעולה '||m.k))))).*
 from action_versions x, made m where m.k<3 and x.ctid=(select ctid from action_versions limit 1);
insert into reports(id,community_id,contributor,action_id,version,inputs,description,proof,share_members,share_guests)
 select id,:c,:'p2',id,1,'{}','','source/'||k,false,false from made where k<3;
set local session_replication_role=origin;
insert into ledger(community_id,asset_id,type,to_profile,amount,event_key)
 select :c,:a,'reward',:'p2',k,case when k<3 then 'report:' else 'other:' end||id from made order by k;
create function pg_temp.src(give uuid,reach uuid,amt numeric,k text) returns text language plpgsql security definer as $$
 declare r bigint; begin
 insert into public.ledger(community_id,asset_id,type,from_profile,to_profile,amount,event_key)
 values('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000003','transfer',give,reach,amt,'src:'||k) returning id into r;
 return (select string_agg((x->'name'->>'en')||'='||(x->>'amount'),',' order by n) from jsonb_array_elements(public.transfer_sources(r)) with ordinality y(x,n)); end $$;
select ok(pg_temp.src(:'p2',:'p3',0.5,'1')='Action 1=0.5','the oldest leaves first');
select ok(pg_temp.src(:'p2',:'p3',1.5,'2')='Action 1=0.5,Action 2=1','one transfer may have two sources');
select ok(pg_temp.src(:'p3',:'p4',1.25,'3')='Action 1=1,Action 2=0.25','the source stays when it is passed on');
select ok(pg_temp.src(:'p4',:'p2',1.25,'4')='Action 1=1,Action 2=0.25','and when it comes back');
select ok(pg_temp.src(:'p2',:'p3',1,'5')='Action 2=1','what came back stands last');
select ok(pg_temp.src(:'p2',:'p3',3,'6') is null,'a credit without an action names none');
-- A correction takes its own credit before older ones.
insert into ledger(community_id,asset_id,type,from_profile,amount,event_key) select :c,:a,'correction',:'p2',0.25,'reward-correction:'||id from made where k=2;
select ok(pg_temp.src(:'p2',:'p3',1,'7')='Action 1=1','a correction leaves the others');
select ok(pg_temp.equal(),'parts still equal the balances');

-- Through the site: only the two sides, in the wallet.
insert into ledger(community_id,asset_id,type,to_profile,amount,event_key) select :c,:a,'reward',:'p2',1,'report:'||gen_random_uuid();
create temp table shown as select id from made where k=1;
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000003"}';
select ok(my_wallet(:c)#>>'{activity,0,sources,0,name,en}'='Action 1' and my_wallet(:c)#>'{activity,0}' ? 'counterparty' ,'recipient sees the action');
select transfer(:c,:a,:'p4',0.5,'d1000000-0000-4000-8000-000000000001','Onwards');
select ok(jsonb_array_length(my_wallet(:c)#>'{activity,0,sources}')>0 and my_wallet(:c)::text !~ 'photo_key|proof','sender sees it too');
select fails('select * from ledger_parts');
select fails('select transfer_sources(1)');
select fails('select track_parts(null)');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000004"}';
select ok(my_wallet(:c)#>'{activity,0,sources}' is not null,'and the next recipient');
reset role;
select ok(pg_temp.equal(),'equal after the site moved them');
rollback;
