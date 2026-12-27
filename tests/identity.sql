begin;
-- The guard runs at commit. These run it after each statement.
set constraints auth.jawl_internal_login immediate;
select fails($$insert into auth.users(id,email) values(gen_random_uuid(),'taken@users.jawl.invalid')$$);
select fails($$update auth.users set email='taken@users.jawl.invalid'$$);
insert into auth.users(id,email,raw_app_meta_data)
 values('30000000-0000-0000-0000-000000000001','reserved@users.jawl.invalid',
 '{"jawl_community":"00000000-0000-0000-0000-000000000001"}');
select fails($$update auth.users set email='changed@example.org' where email='reserved@users.jawl.invalid'$$);
select fails($$insert into profiles(username,display_name) values('Reserved','D')$$);
select ok((select count(*)=1 from auth.users where email='reserved@users.jawl.invalid'),'original login preserved');
-- Auth stores app metadata after the insert, in the same transaction.
set constraints auth.jawl_internal_login deferred;
insert into auth.users(id,email) values('30000000-0000-0000-0000-000000000002','later@users.jawl.invalid');
update auth.users set raw_app_meta_data='{"jawl_community":"00000000-0000-0000-0000-000000000001"}'
 where id='30000000-0000-0000-0000-000000000002';
set constraints auth.jawl_internal_login immediate;
select ok((select count(*)=1 from auth.users where email='later@users.jawl.invalid'),'metadata stored later in the transaction is accepted');
-- Without trusted metadata, or with only user-editable metadata, the commit fails.
select fails($q$do $d$ begin
 set constraints auth.jawl_internal_login deferred;
 insert into auth.users(id,email) values(gen_random_uuid(),'never@users.jawl.invalid');
 set constraints auth.jawl_internal_login immediate;
end $d$$q$);
select fails($q$do $d$ begin
 set constraints auth.jawl_internal_login deferred;
 insert into auth.users(id,email) values('30000000-0000-0000-0000-000000000003','plain@example.org');
 update auth.users set email='swapped@users.jawl.invalid' where id='30000000-0000-0000-0000-000000000003';
 set constraints auth.jawl_internal_login immediate;
end $d$$q$);
select fails($$insert into auth.users(id,email,raw_app_meta_data) values(gen_random_uuid(),'Upper-Case@users.jawl.invalid',
 '{"jawl_community":"00000000-0000-0000-0000-000000000001"}')$$);
select fails($$insert into auth.users(id,email,raw_app_meta_data) values(gen_random_uuid(),'unknown@users.jawl.invalid',
 '{"jawl_community":"00000000-0000-0000-0000-0000000000ff"}')$$);
insert into profiles(username,display_name) values('Occupied','D');
select fails($$insert into auth.users(id,email,raw_app_meta_data) values(gen_random_uuid(),'occupied@users.jawl.invalid',
 '{"jawl_community":"00000000-0000-0000-0000-000000000001"}')$$);
select ok((select tgdeferrable and tginitdeferred and tgenabled='O' from pg_trigger where tgname='jawl_internal_login'),'login guard runs at commit');
rollback;
