-- Run once after postflight and before anything is reopened. New tables fill up in use,
-- so later runs are expected to stop. Read only.
begin transaction isolation level repeatable read read only;
do $$
declare unexpected text; relation text; found boolean;
begin
 if (select array_agg(version order by version) from public.schema_migrations where version>6)
   is distinct from array(select generate_series(7,68)) then raise exception 'Expected new versions 7 through 68'; end if;
 with expected(name) as (select unnest(array[
   'assets','audit_log','balances','branches','communities','community_roles','config_versions','invites',
   'ledger','memberships','profiles','rate_hits','recovery_codes','schema_migrations',
   'action_versions','assessment_answers','assessment_moderation','assessment_policies',
   'assessment_revisions','ballots','catalog_rewards','config_schedule','currency_rates','discoveries',
   'discovery_energy','discovery_policies','discovery_promotions','discovery_publications',
   'discovery_rewards','discovery_withdrawals','energy_assessments','notifications','proof_claims',
   'proposals','provider_readiness','rate_slots','recipient_search_windows','reports','safety_requests',
   'upload_limits','upload_usage','verified_energy','vote_weights','voting_policies',
   'community_rules','forum_links','forum_posts','forum_reports',
   'author_notes','ledger_parts','library_items','logos','recovery_requests','rule_areas','store_objects','store_requests','topic_records','transfers','trust_grants','workshop_signups'
  ])), actual(name) as (select relname::text from pg_class
   where relnamespace='public'::regnamespace and relkind in ('r','p','v','m','f'))
 select string_agg(coalesce(e.name||' missing',a.name||' unexpected'),', ') into unexpected
 from expected e full join actual a using(name) where e.name is null or a.name is null;
 if unexpected is not null then raise exception 'Public tables differ: %',unexpected; end if;
 select string_agg(coalesce(e.name||' missing',a.name||' unexpected'),', ') into unexpected
 from unnest(array['jawl_proof_private.checked','jawl_proof_private.used']) e(name)
 full join (select n.nspname||'.'||c.relname as name from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname like 'jawl%' and c.relkind in ('r','p','v','m','f')) a using(name) where e.name is null or a.name is null;
 if unexpected is not null then raise exception 'Private tables differ: %',unexpected; end if;
 if to_regnamespace('jawl_assessment_private') is null then raise exception 'Private assessment schema missing'; end if;
 foreach relation in array array[
  'public.action_versions','public.assessment_answers','public.assessment_moderation',
  'public.assessment_policies','public.assessment_revisions','public.ballots','public.catalog_rewards',
  'public.config_schedule','public.discoveries','public.discovery_energy','public.discovery_policies',
  'public.discovery_promotions','public.discovery_publications','public.discovery_rewards',
  'public.discovery_withdrawals','public.energy_assessments','public.notifications','public.proof_claims',
  'public.proposals','public.provider_readiness','public.rate_slots','public.recipient_search_windows',
  'public.reports','public.safety_requests','public.upload_limits','public.upload_usage',
  'public.vote_weights','public.community_rules','public.forum_links','public.forum_posts',
  'public.forum_reports','public.author_notes','public.library_items','public.logos','public.recovery_requests','public.store_objects','public.store_requests','public.topic_records','public.transfers','public.trust_grants','public.workshop_signups','jawl_proof_private.checked','jawl_proof_private.used'
 ] loop
  execute format('select exists(select from %s)',relation::regclass) into found;
  if found then raise exception 'Unexpected rows in %',relation; end if;
 end loop;
 -- One seeded row per community and nothing else.
 if exists(select from public.communities c full join public.currency_rates r on r.community_id=c.id
    where c.id is null or r.version is distinct from 1 or r.rate is distinct from 1000)
  or (select count(*) from public.currency_rates)<>(select count(*) from public.communities)
 then raise exception 'Unexpected currency seed'; end if;
 if exists(select from public.communities c full join public.voting_policies v on v.community_id=c.id where c.id is null or v.community_id is null)
  or (select count(*) from public.voting_policies)<>(select count(*) from public.communities)
 then raise exception 'Unexpected voting policy seed'; end if;
 -- The same list that ops/snapshot_0006.sql leaves out of its digests.
 select string_agg(x.relation||'.'||x.name,', ') into unexpected from (values
 ('column','assets','name'),('column','assets','description'),('column','assets','version'),('column','assets','reward_policy'),
 ('column','branches','name'),('column','branches','description'),('column','branches','governance_policy'),
 ('column','branches','permission_policy'),('column','branches','configuration_version'),
 ('column','memberships','accepted_version'),('column','memberships','application_method'),
 ('column','memberships','applied_at'),('column','memberships','joining_reason'),
 ('constraint','assets','assets_version_check'),('constraint','balances','balances_balance_finite'),
 ('constraint','branches','branch_config'),('constraint','ledger','ledger_amount_finite'),
 ('constraint','memberships','memberships_joining_reason_check'),
 ('trigger','communities','new_community_policy'),('trigger','communities','seed_currency'),
 ('trigger','config_versions','protect_schedule'),('trigger','ledger','ledger_record'),('trigger','ledger','ledger_settle'),('trigger','ledger','notice_ledger'),('trigger','memberships','end_trust'),
 ('trigger','memberships','notice_membership'),('trigger','memberships','provider_required'),
 ('trigger','profiles','reserved_name')
 ) x(kind,relation,name)
 where not case x.kind
  when 'column' then exists(select from pg_attribute a where a.attrelid=('public.'||x.relation)::regclass and a.attname=x.name and not a.attisdropped)
  when 'constraint' then exists(select from pg_constraint k where k.conrelid=('public.'||x.relation)::regclass and k.conname=x.name and k.convalidated)
  else exists(select from pg_trigger t where t.tgrelid=('public.'||x.relation)::regclass and t.tgname=x.name and t.tgenabled='O') end;
 if unexpected is not null then raise exception 'Expected additions missing: %',unexpected; end if;
 if not exists(select from pg_trigger where tgrelid='auth.users'::regclass and tgname='jawl_internal_login' and tgenabled='O' and tgdeferrable and tginitdeferred)
 then raise exception 'Auth username guard missing'; end if;
 if (select array_agg(id::text) from storage.buckets) is distinct from array['jawl-proof'] or exists(select from storage.objects)
 then raise exception 'Unexpected Storage bucket or object'; end if;
 if (select array_agg(policyname::text order by policyname::text collate "C") from pg_policies where schemaname='storage' and tablename='objects')
   is distinct from array['discovery_proof','proof_quota','proof_read','proof_upload','store_photo','transfer_photo']
 then raise exception 'Unexpected Storage object policies'; end if;
end $$;
select 'Upgrade additions match the reviewed list' as result;
commit;
