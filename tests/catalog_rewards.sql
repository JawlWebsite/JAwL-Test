-- After the independent review and concurrent reward fixtures.
\set c '''00000000-0000-0000-0000-000000000001'''
\set a '''71000000-0000-0000-0000-000000000009'''
\set r '''83000000-0000-0000-0000-000000000001'''
select '{"rate":1000,"rounding":"down","cap":2,"dailyCap":3,"weeklyCap":5}'::jsonb as p,
 '{"x1":1}' as sample, def(1000,2,'["*","x1",1234.9]') as d \gset
select as_user(2); set role authenticated;
select fails(format('select save_catalog_reward(%L,0,%L,1000,1)',:c,:'p'),'member cannot set policy');
select as_user(1,'aal1');
select fails(format('select preview_catalog_reward(%L,%L,1000)',:c,:'p'),'preview requires MFA');
select as_user(1);
select fails(format('select preview_catalog_reward(%L,%L,1000)',:c,:'p'::jsonb||bad),'invalid terms '||bad::text)
from (values ('{"rate":0}'::jsonb),('{"cap":1.1111}'),('{"weeklyCap":2}'),('{"dailyCap":null}'),
 ('{"rounding":"up"}'),('{"multiplier":2}'),('{"cap":4}'),('{"rate":"1000"}')) x(bad);
select ok(preview_catalog_reward(:c,:'p',1234.9)::numeric=1.234 and
 preview_catalog_reward(:c,:'p',9000)::numeric=2,'truncate then cap');
select fails(format('select save_catalog_reward(%L,0,%L,1000,2)',:c,:'p'),'incorrect confirmation');
select ok(save_catalog_reward(:c,0,:'p',1000,1)=1,'first independent policy');
select fails(format('select save_catalog_reward(%L,0,%L,1000,1)',:c,:'p'),'stale version denied');
select :'d'::jsonb||:'p'::jsonb||'{"rewardPolicy":1}' as linked \gset
select fails(format('select save_action(%L,%L,2,%L,%L,true)',:c,:a,:'linked'::jsonb||bad,:'sample'),'policy terms must match')
 from (values ('{"rewardPolicy":2}'::jsonb),('{"rate":1}'),('{"weeklyCap":9}')) x(bad);
select save_action(:c,:a,2,:'linked',:'sample',true);
reset role;
select limited_report(6,3,:r);
create temporary table before_policy as
 select (select jsonb_agg(l order by id) from ledger l) credits,
 (select jsonb_agg(b order by profile_id,asset_id) from balances b) funds,
 (select jsonb_agg(w order by profile_id,proposal) from vote_weights w) votes,
 (select jsonb_agg(r order by id) from reports r) history;
select as_user(1); set role authenticated;
select as_user(2);
select fails(format('select publish_currency(%L,1,2000,true)',:c),'member blocked');
select ok(not exists(select from currency_rates),'private currency history');
select as_user(1,'aal1');
select fails(format('select publish_currency(%L,1,2000,true)',:c),'MFA required');
select as_user(1);
select fails(format('select publish_currency(%L,1,%L,true)',:c,n),'invalid conversion')
 from unnest(array[null,'NaN','Infinity','0','-1','1000','0.0001','1000000000001']) n;
select fails(format('select publish_currency(%L,1,2000,false)',:c),'confirmation required');
select ok(publish_currency(:c,1,1000000,true)=2,'publish million');
select ok((estimate_action(:c,:a,3,:'sample')->>'points')::numeric=0.001
 and preview_catalog_reward(:c,:'p',1000000)::numeric=1,'global overrides existing policy without editing action');
select fails(format('select publish_currency(%L,1,2000,true)',:c),'stale publish');
select ok(publish_currency(:c,2,2000,true)=3,'change rate');
select save_catalog_reward(:c,1,:'p'::jsonb||'{"rate":2000,"rounding":"nearest"}',1000,0.5);
select save_action(:c,:a,3,:'linked'::jsonb||'{"rewardPolicy":2,"rate":2000,"rounding":"nearest"}',:'sample',true);
reset role;
select ok(credits=(select jsonb_agg(l order by id) from ledger l)
 and funds=(select jsonb_agg(b order by profile_id,asset_id) from balances b)
 and votes=(select jsonb_agg(w order by profile_id,proposal) from vote_weights w)
 and history=(select jsonb_agg(r order by id) from reports r),'no financial, voting or report rewrites') from before_policy;
select fails('delete from currency_rates','immutable rates');
select fails('update reports set currency_version=2','immutable snapshot');
select fails('delete from catalog_rewards','immutable policies');
select as_user(6); set role authenticated;
select ok(not exists(select from catalog_rewards),'private policy history');
select ok((estimate_action(:c,:a,4,:'sample')->>'points')::numeric=0.617,'new version reprices future reports');
select as_user(1);
select ok(review_quote(:r,null)=1.234,'pending report keeps original policy');
select ok(review_report(:r,'approved',null,null,1.234,false)=1.234,'approval uses original points');
select publish_currency(:c,3,1000,true);
reset role;
select ok((select approved_j=1234.9 and points=1.234 from reports where id=:r),'physical joules remain separate');
