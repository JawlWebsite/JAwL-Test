-- Runs after independent_review_concurrency, in its disposable fixture.
\set c '''00000000-0000-0000-0000-000000000001'''
\set a '''71000000-0000-0000-0000-000000000009'''
select def(1000,100000,'["*","x1",1000]',true) as d \gset
select as_user(1); set role authenticated;
select fails(format('select preview_action(%L,%L,%L)',:c,:'d'::jsonb||v,'{"x1":1}'),'bad limit '||v::text)
 from (values ('{"dailyCap":0}'::jsonb),('{"dailyCap":null}'),('{"weeklyCap":"2"}'),('{"weeklyCap":1.0001}')) x(v);
select save_action(:c,:a,0,:'d'::jsonb||'{"dailyCap":1,"weeklyCap":2}','{"x1":1}',true);
reset role;
create function limited_report(n int,v int,rid uuid) returns void language plpgsql as $$ begin
 insert into storage.objects values('jawl-proof','00000000-0000-0000-0000-000000000001/'||rid||'.jpg',u(n)::text,'{"mimetype":"image/jpeg","size":32}');
 perform as_user(n);
 execute 'set local role authenticated';
 perform submit_report('00000000-0000-0000-0000-000000000001','71000000-0000-0000-0000-000000000009',v,'{"x1":1}','test',rid,false,false);
 execute 'reset role';
end $$;
select limited_report(2,1,'81000000-0000-0000-0000-000000000001');
select limited_report(2,1,'81000000-0000-0000-0000-000000000002');
select limited_report(3,1,'81000000-0000-0000-0000-000000000003');
select as_user(1); set role authenticated;
select review_report('81000000-0000-0000-0000-000000000003','approved',null,null,1,false);
select save_action(:c,:a,1,:'d'::jsonb||'{"weeklyCap":1}','{"x1":1}',true);
reset role;
select limited_report(3,2,'81000000-0000-0000-0000-000000000004');
select as_user(1); set role authenticated;
do $$ begin
 begin
  perform review_report('81000000-0000-0000-0000-000000000004','approved',null,null,1,false);
  raise exception 'limit bypassed';
 exception when raise_exception then if sqlerrm<>'weekly reward limit' then raise; end if;
 end;
 raise notice 'PASS weekly cap spans versions';
end $$;
reset role;
