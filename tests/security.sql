\set c '''00000000-0000-0000-0000-000000000001'''
\set a '''00000000-0000-0000-0000-000000000003'''
create function fails(q text) returns void language plpgsql as $$ begin
 begin execute q; exception when others then raise notice 'PASS denied: %', sqlerrm; return; end;
 raise exception 'FAIL allowed: %', q; end $$;
-- Assert the intended rejection, so a broken function cannot count as a denial.
create function denied(q text, expected text) returns void language plpgsql as $$ begin
 begin execute q; exception when raise_exception then
   if sqlerrm <> expected then raise; end if;
   raise notice 'PASS denied as expected: %',sqlerrm; return;
 end;
 raise exception 'FAIL operation was allowed'; end $$;
create function ok(b boolean, n text) returns void language plpgsql as $$ begin if b is not true then raise exception 'FAIL %',n; end if; raise notice 'PASS %',n; end $$;
insert into auth.users select ('10000000-0000-0000-0000-00000000000'||i)::uuid from generate_series(1,3) i;
select register_profile(:c,id,'user'||right(id::text,1),'U') from auth.users;
select bootstrap_founder(:c,'10000000-0000-0000-0000-000000000001');
select fails($$select bootstrap_founder('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002')$$);
select id as p2 from profiles where username='user2' \gset
select id as p3 from profiles where username='user3' \gset
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002","aal":"aal2"}';
select fails(format('select set_membership(%L,%L,''active'')',:c,:'p2'));
select fails($$update memberships set role='founder'$$);
select fails($$select publish_config('00000000-0000-0000-0000-000000000001','{}',0)$$);
select ok((select count(*)=1 from profiles),'member sees only own profile');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal1"}';
select fails(format('select set_membership(%L,%L,''active'')',:c,:'p2'));
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal2"}';
select set_membership(:c,:'p2','active');
reset role;
select fails(format('insert into ledger(community_id,asset_id,type,to_profile,amount,event_key) values(%L,%L,''reward'',%L,5,''x'')',:c,:a,:'p3'));
insert into ledger(community_id,asset_id,type,to_profile,amount,event_key) values(:c,:a,'reward',:'p2',10,'action:1');
select fails(format('insert into ledger(community_id,asset_id,type,to_profile,amount,event_key) values(%L,%L,''reward'',%L,10,''action:1'')',:c,:a,:'p2'));
select fails(format('insert into ledger(community_id,asset_id,type,to_profile,amount,event_key) values(%L,%L,''reward'',%L,0.0001,''y'')',:c,:a,:'p2'));
select fails('delete from ledger');
set role authenticated;
select publish_config(:c,'{"name":"A"}',0);
select publish_config(:c,'{"name":"B"}',1);
select rollback_config(:c,1,2);
reset role;
select ok((select data->>'name'='A' and version=3 from config_versions where state='published'),'rollback makes a new version');
select ok((select balance=10 from balances where profile_id=:'p2'),'rollback keeps balances');
select fails($$update config_versions set data='{}' where version=1$$);
select fails($$delete from config_versions where version=3$$);
set role anon;
select fails('select * from profiles');
reset role;
