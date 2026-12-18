\set c '''00000000-0000-0000-0000-000000000001'''
\set a '''70000000-0000-0000-0000-000000000001'''
\set r '''40000000-0000-0000-0000-000000000001'''
select ok((select count(*)=1 from ledger where event_key='report:'||:r),'parallel approval issues exactly once');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
set role authenticated;
select propose(:c,gen_random_uuid(),'Local','Tree','Proposal','Garden',true) as p \gset
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select review_proposal(:'p','voting',null);
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select vote(:'p',true);
reset role;
create temporary table snapshots as select
 (select jsonb_agg(to_jsonb(t) order by id) from auth.users t) users,
 (select jsonb_agg(to_jsonb(t) order by id) from profiles t) profiles,
 (select jsonb_agg(to_jsonb(t) order by id) from reports t) reports,
 (select jsonb_agg(to_jsonb(t) order by id) from ledger t) ledger,
 (select jsonb_agg(to_jsonb(t) order by id) from audit_log t) audit,
 (select jsonb_agg(to_jsonb(t) order by profile_id) from balances t) balances,
 (select jsonb_agg(to_jsonb(t) order by profile_id) from ballots t) ballots,
 (select jsonb_agg(to_jsonb(t) order by profile_id) from vote_weights t) weights;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
set role authenticated;
select save_action(:c,:a,2,definition||'{"name":{"en":"Renamed","he":"חדש"},"active":false,"rate":3000,"formula":1}',sample,true)
 from action_versions where action_id=:a and version=2;
select set_voting_policy(:c,1,'earned',2,30,60,false);
select max(version) as v from config_versions where community_id=:c \gset
\ir navigation_fixture.sql
select publish_config(:c,jsonb_set(:'d'::jsonb || '{"registration_mode":"closed"}',
 '{public,title}','"Changed"'),:v) as v2 \gset
select ok(read_config(:c)#>>'{public,navigation,tabs,0,id}'='account','published reordered navigation before rollback');
select rollback_config(:c,:v,:v2);
reset role;
-- Synthetic additive migration in the isolated cluster.
alter table public.reports add column fixture_extension text;
select ok(users=(select jsonb_agg(to_jsonb(t) order by id) from auth.users t) and
 profiles=(select jsonb_agg(to_jsonb(t) order by id) from profiles t),'preserved accounts and profiles') from snapshots;
select ok(reports=(select jsonb_agg(to_jsonb(t)-'fixture_extension' order by id) from reports t),'original report, calculation and photo retained') from snapshots;
select ok(ledger=(select jsonb_agg(to_jsonb(t) order by id) from ledger t) and
 balances=(select jsonb_agg(to_jsonb(t) order by profile_id) from balances t),'ledger and balances retained') from snapshots;
select ok(ballots=(select jsonb_agg(to_jsonb(t) order by profile_id) from ballots t) and
 weights=(select jsonb_agg(to_jsonb(t) order by profile_id) from vote_weights t),'open snapshot and ballot retained') from snapshots;
select ok((select jsonb_agg(to_jsonb(t) order by id) from audit_log t) @> audit,'old audit entries retained') from snapshots;
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select ok((tally(:'p')->>'mine')::numeric=5040 and (select count(*)=1 from storage.objects),'voting weight and authorized proof access retained');
select fails(format('select estimate_action(%L,%L,2,''{"x1":1}'')',:c,:a));
reset role;
