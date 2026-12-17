begin;
\set c '''00000000-0000-0000-0000-000000000001'''
\set other '''00000000-0000-0000-0000-0000000000d1'''
insert into branches(community_id,key,type) values(:other,'mock','fixture') returning id as branch \gset
select fails(format('update branches set configuration_version=1 where id=%L',:'branch'));
select fails(format('insert into assets(community_id,branch_id,symbol,transferable,governance_eligible) values(%L,%L,''TEST'',false,false)',:c,:'branch'));
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
set role authenticated;
select ok(not exists(select 1 from branches where id=:'branch'),'branch metadata isolated');
select ok((select not active from community_roles where key='master' and community_id=:c),'master inactive');
select ok((select name='JAwL Energy' and not redeemable from assets where community_id=:c),'energy points only');
select fails('update community_roles set active=true');
rollback;
