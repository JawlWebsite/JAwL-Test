-- The Founder's own transfer needs the second factor. Members need only a session.
begin;
\set c '''00000000-0000-0000-0000-000000000001'''
\set a '''00000000-0000-0000-0000-000000000003'''
select gen_random_uuid() as rq \gset
select p.id as f, p.auth_user_id as fu from memberships m join profiles p on p.id=m.profile_id
 where m.community_id=:c and m.role='founder' and m.status='active' limit 1 \gset
select p.id as r from memberships m join profiles p on p.id=m.profile_id
 where m.community_id=:c and m.role='member' and m.status='active' limit 1 \gset
insert into ledger(community_id,asset_id,type,to_profile,amount,event_key) values(:c,:a,'reward',:'f',5,'founder-transfer-test');
select coalesce(sum(balance),0) as before from balances where profile_id=:'f' and asset_id=:a \gset
set role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',:'fu','aal','aal1')::text,true) \g /dev/null
select denied(format('select transfer(%L,%L,%L,1,%L,''Thanks'')',:c,:a,:'r',:'rq'),'founder with MFA required');
select set_config('request.jwt.claims',jsonb_build_object('sub',:'fu')::text,true) \g /dev/null
select denied(format('select transfer(%L,%L,%L,1,%L,''Thanks'')',:c,:a,:'r',:'rq'),'founder with MFA required');
reset role;
select ok((select balance=:before from balances where profile_id=:'f' and asset_id=:a),'refused transfer leaves the balance unchanged');
set role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',:'fu','aal','aal2')::text,true) \g /dev/null
select transfer(:c,:a,:'r',1,:'rq','Thanks') as receipt \gset
select ok(transfer(:c,:a,:'r',1,:'rq','Thanks')=:receipt,'Founder transfer with the second factor keeps one receipt');
select set_config('request.jwt.claims',jsonb_build_object('sub',:'fu','aal','aal1')::text,true) \g /dev/null
select denied(format('select transfer(%L,%L,%L,1,%L,''Thanks'')',:c,:a,:'r',:'rq'),'founder with MFA required');
reset role;
select ok((select balance=:before-1 from balances where profile_id=:'f' and asset_id=:a),'one debit');
rollback;
