begin;
\set c '''00000000-0000-0000-0000-000000000001'''
\set founder '''{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}'''
set request.jwt.claims=:founder;
set role authenticated;
select max(version) as v from config_versions where community_id=:c \gset
select save_config_draft(:c,'{"public":{"title":"Future","appearance":{"palette":"earth"}}}',:v) as d \gset
select denied(format('select schedule_config(%L,%s,now()+interval ''1 day'')',:c,:d),'publication timer unavailable');
reset role;
-- Simulate the timer registry. Invoke the real owner job directly on this isolated cluster.
create schema cron;
create table cron.job(jobname text, schedule text, command text, username name, database name, active boolean);
create function cron.schedule(text,text,text) returns void language sql as $$
 insert into cron.job values($1,$2,$3,current_user,current_database(),true)
$$;
\i supabase/optional/studio_timer.sql
set role authenticated;
select denied(format('select schedule_config(%L,%s,now())',:c,:d),'invalid publication time');
select denied(format('select schedule_config(%L,%s,''infinity'')',:c,:d),'invalid publication time');
select denied(format('select schedule_config(%L,%s,now()+interval ''1 day'')',:c,:v),'configuration changed, reload');
select fails('select publish_due_configs()');
select schedule_config(:c,:d,now()+interval '1 day') as j \gset
select fails(format('select schedule_config(%L,%s,now()+interval ''2 days'')',:c,:d));
select fails('update config_schedule set state=''cancelled''');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal1"}';
select denied(format('select cancel_config(%L,%L)',:c,:'j'),'founder with MFA required');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002","aal":"aal2"}';
select ok(not exists(table config_schedule),'private timer history');
select denied(format('select schedule_config(%L,%s,now()+interval ''1 day'')',:c,:d),'founder with MFA required');
reset role;
select publish_due_configs();
select ok((read_config(:c)->>'version')::int=:v,'not published early');
select fails(format('update config_versions set data=''{}'' where community_id=%L and version=%s',:c,:d));
set request.jwt.claims=:founder;
set role authenticated;
select cancel_config(:c,:'j');
select schedule_config(:c,:d,now()+interval '1 day') as old \gset
select save_config_draft(:c,'{"public":{"title":"Updated","appearance":{"palette":"ocean"}}}',:d) as fresh \gset
select ok((select state='superseded' from config_schedule where id=:'old'),'later save supersedes schedule');
select schedule_config(:c,:fresh,clock_timestamp()+interval '0.3 seconds') as due \gset
select denied(format('select cancel_config(%L,%L)',:c,:'j'),'configuration changed, reload');
reset role;
select pg_sleep(0.35);
select publish_due_configs();
select publish_due_configs();
select ok((read_config(:c)->>'version')::int=:fresh+1 and read_config(:c)#>>'{public,title}'='Updated'
 and read_config(:c)#>>'{public,appearance,palette}'='ocean','published exactly once');
select ok((select state='draft' and data#>>'{public,title}'='Future' from config_versions where community_id=:c and version=:d),'preserved draft');
select ok((select count(*)=1 from audit_log where operation='config_schedule_cancelled' and entity=:'j')
 and (select count(*)=1 from audit_log where operation='publish_config' and new_value->>'schedule'=:'due'),'cancellation and publication audited');
insert into provider_readiness values(:c,true,false) on conflict(community_id) do update set email=true;
set role authenticated;
select save_config_draft(:c,'{"methods":{"email":true}}',:fresh+1) as email_draft \gset
select schedule_config(:c,:email_draft,clock_timestamp()+interval '0.3 seconds') as email_job \gset
reset role;
update provider_readiness set email=false where community_id=:c;
select pg_sleep(0.35);
select publish_due_configs();
select ok((select state='blocked' from config_schedule where id=:'email_job') and
 (read_config(:c)->>'version')::int=:fresh+1,'revalidate before publication and retain live settings');
rollback;
