begin;
select fails($$insert into auth.users(id,email) values(gen_random_uuid(),'taken@users.jawl.invalid')$$);
select fails($$update auth.users set email='taken@users.jawl.invalid'$$);
insert into auth.users(id,email,raw_app_meta_data)
 values('30000000-0000-0000-0000-000000000001','reserved@users.jawl.invalid',
 '{"jawl_community":"00000000-0000-0000-0000-000000000001"}');
select fails($$update auth.users set email='changed@example.org' where email='reserved@users.jawl.invalid'$$);
select fails($$insert into profiles(username,display_name) values('Reserved','D')$$);
select ok((select count(*)=1 from auth.users where email='reserved@users.jawl.invalid'),'original login preserved');
rollback;
