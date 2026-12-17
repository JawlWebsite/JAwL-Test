begin;
-- Descriptive extension points only. No financial operations or role grants.
alter table public.branches
 add column name text, add column description text,
 add column configuration_version int,
 add column permission_policy text, add column governance_policy text,
 add constraint branch_config foreign key(community_id,configuration_version)
 references public.config_versions(community_id,version);
alter table public.assets
 add column name text, add column description text,
 add column version int not null default 1 check(version>0),
 add column reward_policy text;
-- Only fill missing labels for the original seed IDs.
update public.branches set name='JAwL Energy',description='Approved environmental actions'
 where id='00000000-0000-0000-0000-000000000002' and key='energy' and name is null;
update public.assets set name='JAwL Energy',description='Non-redeemable environmental points'
 where id='00000000-0000-0000-0000-000000000003' and symbol='JAwL' and name is null;
insert into public.schema_migrations(version) values(11);
commit;
