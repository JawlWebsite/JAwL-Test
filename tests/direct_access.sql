-- Direct API reads as every existing user: nobody sees other members' private rows.
-- Runs after the main suite so fixtures hold real data. Founder is tested WITHOUT MFA (aal1).
begin;
set local role authenticated;
set local request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select ask_review('00000000-0000-0000-0000-000000000001','concern',null,'Private fixture');
select propose('00000000-0000-0000-0000-000000000001',gen_random_uuid(),'Private draft','Local','Draft','Example',false);
reset role;
create temp table probe(tbl text, foreign_rows text, tested boolean default false);
insert into probe(tbl,foreign_rows) values
 ('reports','contributor is distinct from me()'),
 ('notifications','recipient is distinct from me()'),
 ('safety_requests','requester is distinct from me()'),
 ('balances','profile_id is distinct from me()'),
 ('ledger','me() is distinct from from_profile and me() is distinct from to_profile'),
 ('memberships','profile_id is distinct from me()'),
 ('profiles','id is distinct from me()'),
 ('proposals','author is distinct from me() and state not in (''voting'',''closed'')'),
 ('config_versions','true'),('audit_log','true'),('community_roles','true'),
 ('action_versions','not published');

do $$ declare u record; pr record; n bigint; real_rows bigint; users int := 0; founders int := 0; covered text := ''; begin
 for u in select p.auth_user_id uid, (m.role='founder') is_f from profiles p join memberships m on m.profile_id=p.id
          where p.auth_user_id is not null and m.status='active' loop
  users := users+1;
  if u.is_f then founders:=founders+1; end if;
  for pr in select * from probe loop
   perform set_config('request.jwt.claims', json_build_object('sub',u.uid,'aal',case when u.is_f then 'aal1' else 'aal2' end)::text, true);
   if public.me() is null then raise exception 'FAIL missing live fixture session %',u.uid; end if;
   execute format('select count(*) from public.%I where %s',pr.tbl,pr.foreign_rows) into real_rows;
   if real_rows>0 then update probe set tested=true where tbl=pr.tbl; end if;
   execute 'set local role authenticated';
   execute format('select count(*) from public.%I where %s', pr.tbl, replace(pr.foreign_rows,'me()','public.me()')) into n;
   execute 'reset role';
   if n>0 then raise exception 'FAIL % sees % foreign rows in % (founder=%)',u.uid,n,pr.tbl,u.is_f; end if;
  end loop;
 end loop;
 for pr in select * from probe loop   -- non-vacuous: foreign rows really exist for someone
  if not pr.tested then raise exception 'FAIL no protected fixture for %',pr.tbl; end if;
  covered := covered||pr.tbl||' ';
 end loop;
 if users<2 or founders=0 or founders=users then raise exception 'FAIL fixtures: need at least 2 active users'; end if;
 raise notice 'PASS direct reads isolated for % users; tables with data: %',users,covered;
end $$;
-- a non-founder with aal2 still cannot use founder functions; direct writes fail
do $$ declare u uuid; begin
 select p.auth_user_id into u from profiles p join memberships m on m.profile_id=p.id where m.role='member' and m.status='active' and p.auth_user_id is not null limit 1;
 perform set_config('request.jwt.claims', json_build_object('sub',u,'aal','aal2')::text, true);
 if u is null or me() is null then raise exception 'missing member fixture'; end if;
 execute 'set local role authenticated';
 begin
   perform public.founder_dashboard('00000000-0000-0000-0000-000000000001');
   raise exception 'FAIL member opened founder dashboard';
 exception when raise_exception then
   if sqlerrm <> 'founder with MFA required' then raise; end if;
 end;
 begin
   update public.memberships set role='founder' where false;
   raise exception 'FAIL direct update allowed';
 exception when insufficient_privilege then null; end;
 execute 'reset role';
 raise notice 'PASS member cannot call founder functions or write directly';
end $$;
rollback;
