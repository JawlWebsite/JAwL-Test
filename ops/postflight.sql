-- Candidate schema checks, before enabling any writer.
begin transaction isolation level repeatable read read only;
do $$
begin
 if (select array_agg(version order by version) from public.schema_migrations)
   is distinct from array(select generate_series(1,68)) then raise exception 'Expected 0001 through 0068'; end if;
 if exists(select from unnest(array[
    'public.forbid_change()','public.guard_founder()','public.guard_precision()','public.guard_config()',
    'public.check_config()','public.h(text)','public.need_founder(uuid)','public.apply_ledger()','public.me()',
    'public.is_active(uuid)','public.is_founder(uuid)','public.founder_mfa(uuid)','public.guard_active()',
    'public.transfer(uuid,uuid,uuid,numeric,uuid,text,boolean,boolean,boolean)','public.set_membership(uuid,uuid,text,text)',
    'public.bootstrap_founder(uuid,uuid)','public.rollback_config(uuid,integer,integer)',
    'public.register_profile(uuid,uuid,text,text,text,text)',
    'public.complete_registration(uuid,text,text,text)','public.orphan_auth_users()',
    'public.admit(uuid,uuid,text)','public.join_community(uuid,text)',
    'public.create_invite(uuid,integer,timestamptz,boolean)','public.list_invites(uuid)',
    'public.revoke_invite(uuid,uuid)','public.revoke_sessions(uuid)','public.mark_welcomed(uuid)'
   ]) f(signature) left join pg_proc p on p.oid=to_regprocedure(f.signature)
   where not coalesce(p.proconfig @> array['search_path=pg_catalog, public, pg_temp'],false))
 then raise exception 'Function search_path mismatch'; end if;
 if not exists(select 1 from pg_trigger t join pg_proc p on p.oid=t.tgfoid
   where t.tgrelid='public.memberships'::regclass and t.tgname='founder_guard'
   and t.tgenabled='O' and p.oid='public.guard_founder()'::regprocedure
   and md5(replace(p.prosrc,chr(13),''))='935d8ae4cc67df502514130cbef781cc')
   or not exists(select 1 from pg_trigger where tgrelid='auth.users'::regclass
     and tgname='jawl_internal_login' and tgenabled='O' and tgdeferrable and tginitdeferred and tgfoid='public.guard_internal_login()'::regprocedure)
   then raise exception 'Founder or Auth guard missing'; end if;
 if exists(select from public.communities c where not exists(
    select from public.currency_rates v where v.community_id=c.id and v.version=1 and v.rate=1000))
 or exists(select from public.reports r join public.currency_rates v on
    (v.community_id,v.version)=(r.community_id,r.currency_version)
    where not (r.estimate @> jsonb_build_object('currencyVersion',v.version,'currencyRate',v.rate)))
 or (select count(*) from pg_trigger where tgenabled='O' and tgfoid='public.pin_currency()'::regprocedure
    and (tgrelid,tgname) in (('public.reports'::regclass,'report_currency'),('public.discoveries'::regclass,'discovery_currency')))<>2
 then raise exception 'Currency seed, snapshot or trigger mismatch'; end if;
 if exists(select from public.action_versions v where v.definition?'rewardPolicy'
   and not exists(select from public.catalog_rewards p where p.community_id=v.community_id
     and to_jsonb(p.version)=v.definition->'rewardPolicy' and v.definition @> p.terms))
 then raise exception 'Catalog policy snapshot mismatch'; end if;
 if exists(select from public.config_schedule s where s.state='pending' and not exists(
   select from public.config_versions v where v.community_id=s.community_id and v.state='draft' and v.version=s.draft
   and v.version=(select max(version) from public.config_versions where community_id=s.community_id)))
 or exists(select from unnest(array['anon','authenticated','service_role']) r
   where has_function_privilege(r,'public.publish_due_configs()','EXECUTE'))
 then raise exception 'Invalid scheduled draft or worker privileges'; end if;
 if not (select relrowsecurity from pg_class where oid='public.recipient_search_windows'::regclass)
 or exists(select from unnest(array['anon','authenticated','service_role']) r
   where has_table_privilege(r,'public.recipient_search_windows','SELECT'))
 or has_function_privilege('anon','public.find_recipient(uuid,text)','EXECUTE')
 or not has_function_privilege('authenticated','public.find_recipient(uuid,text)','EXECUTE')
 then raise exception 'Recipient search privacy mismatch'; end if;
 if exists(select 1 from public.config_versions where state='published' and public.valid_settings(data) is not true)
 then raise exception 'Legacy publication requires private review. Preserve originals.'; end if;
 if not exists(select 1 from storage.buckets where id='jawl-proof' and public=false
   and file_size_limit=5242880 and allowed_mime_types=array['image/jpeg'])
 then raise exception 'Private proof bucket mismatch'; end if;
 if not exists(select from pg_trigger where tgrelid='public.proof_claims'::regclass
    and tgname='verified_proof' and tgenabled in ('O','A')
    and tgfoid='jawl_proof_private.require_check()'::regprocedure)
 or not exists(select from pg_policies where schemaname='storage' and tablename='objects'
    and policyname='proof_quota' and permissive='RESTRICTIVE' and cmd='INSERT' and 'authenticated'=any(roles))
 or not exists(select from pg_policies where schemaname='storage' and tablename='objects' and policyname='store_photo' and cmd='SELECT' and roles=array['authenticated']::name[])
 or not exists(select from pg_policies where schemaname='storage' and tablename='objects' and policyname='transfer_photo' and cmd='SELECT' and roles=array['authenticated']::name[])
 or not (select relrowsecurity from pg_class where oid='storage.objects'::regclass)
 or exists(select from (values ('anon'),('authenticated')) r(role_name)
   where has_schema_privilege(role_name,'jawl_proof_private','usage')
   or has_schema_privilege(role_name,'jawl_assessment_private','usage'))
 then raise exception 'Proof guard or private schema access mismatch'; end if;
 if exists(select from jawl_proof_private.used u
   left join jawl_proof_private.checked k on k.path=u.proof and k.digest=u.digest
   left join storage.objects o on o.bucket_id='jawl-proof' and o.name=k.path
    and o.id=k.object_id and o.version is not distinct from k.revision
   where o.id is null or split_part(u.proof,'/',1)<>u.community_id::text)
 then raise exception 'Claimed proof receipt or object identity mismatch'; end if;
 if exists(select 1 from public.reports r where r.proof is not null and not exists(select 1 from storage.objects o
      where o.bucket_id='jawl-proof' and o.name=r.proof))
 then raise exception 'Report missing proof metadata'; end if;
 if exists(select 1 from (select id,proof,photo_key from public.reports where proof is not null union all
   select id,proof,photo_key from public.discoveries) r
   where not exists(select 1 from public.proof_claims k where k.event_id=r.id and k.proof=r.proof and k.photo_key=r.photo_key))
 then raise exception 'Proof claim mismatch'; end if;
 if exists(select 1 from public.discoveries d where not exists(select 1 from storage.objects o
   where o.bucket_id='jawl-proof' and o.name=d.proof))
 then raise exception 'Missing discovery proof'; end if;
 if exists(select 1 from public.reports r where r.status='approved' and r.points>0
    and not exists(select 1 from public.ledger l where l.event_key='report:'||r.id and l.community_id=r.community_id
      and l.to_profile=r.contributor and l.amount=r.points and l.type='reward'))
 then raise exception 'Approved credit is missing or inconsistent'; end if;
 if exists(select from public.reports r where r.estimate is null and (r.status='approved' or r.points>0
    or exists(select from public.ledger l where l.event_key='report:'||r.id)))
 then raise exception 'Reward without an estimate'; end if;
 -- A paid transfer has exactly its ledger row, and nothing else moved for one that waits.
 if exists(select from public.transfers n left join public.ledger l on l.id=n.ledger where n.state='paid' and
    (l.type,l.community_id,l.asset_id,l.from_profile,l.to_profile,l.amount,l.event_key)
     is distinct from ('transfer',n.community_id,n.asset_id,n.payer,n.recipient,n.amount,'transfer:'||n.sender||':'||n.id))
 or exists(select from public.transfers n join public.ledger l on l.event_key='transfer:'||n.sender||':'||n.id where n.state<>'paid')
 or has_table_privilege('anon','public.transfers','SELECT') or has_table_privilege('authenticated','public.transfers','INSERT,UPDATE,DELETE')
 then raise exception 'Transfer mismatch'; end if;
 -- The parts of each holder add up to the balance, and those of each entry to its ledger row.
 if exists(select from public.balances b full join (select asset_id,holder,sum(remaining) held from public.ledger_parts group by 1,2) p
    on (p.asset_id,p.holder)=(b.asset_id,b.profile_id) where coalesce(b.balance,0)<>coalesce(p.held,0))
 or exists(select from public.ledger l left join (select entry,sum(amount) total from public.ledger_parts group by 1) p on p.entry=l.id
    where l.to_profile is not null and l.amount is distinct from p.total)
 then raise exception 'Parts differ from the balances'; end if;
 -- Under a fixed rule every approved report earned exactly it, or nothing.
 if exists(select from public.reports r join public.currency_rates v on (v.community_id,v.version)=(r.community_id,r.currency_version)
   where v.fixed is not null and r.points>0 and r.points<>v.fixed)
 or exists(select from public.ledger l join public.reports r on l.event_key='report:'||r.id
   join public.currency_rates v on (v.community_id,v.version)=(r.community_id,r.currency_version) where l.amount<>coalesce(v.fixed,l.amount))
 then raise exception 'Fixed reward mismatch'; end if;
 -- What the Founder recorded was confirmed with the member and approved in the same request.
 if exists(select from public.reports r where r.recorded_by is not null and (r.status<>'approved' or r.reviewer is distinct from r.recorded_by
    or not exists(select from public.audit_log a where a.community_id=r.community_id and a.operation='credit_action'
      and a.entity=r.id::text and a.actor=r.recorded_by and a.new_value->>'asked'='true')))
 then raise exception 'Founder credit without its confirmation'; end if;
 -- An automatic approval relies on a grant that covered each part it decided.
 if exists(select from public.reports r left join public.trust_grants g
    on (g.community_id,g.profile_id,g.version)=(r.community_id,r.contributor,r.trust_version)
   where (r.status='approved' and r.reviewer is null and r.trust_version is null)
    or (r.trust_version is not null and (r.status<>'approved' or r.reviewer is not null or 'approve'=any(g.permissions) is not true
     or (r.points>0 and 'issue'<>all(g.permissions) and not exists(select from public.audit_log a
       where a.community_id=r.community_id and a.operation='finish_report' and a.entity=r.id::text and a.new_value->>'part'='issue')))))
 then raise exception 'Automatic approval without its permission'; end if;
 if exists(select 1 from public.discovery_energy e join public.discoveries d on e.discovery=d.id
   where e.points>0 and (d.contributor=e.reviewer or not exists(select from public.ledger l
    where l.event_key='discovery:'||e.discovery and l.community_id=e.community_id and l.to_profile=d.contributor
    and l.amount=e.points and l.type='reward' and l.policy_version=e.policy)))
 then raise exception 'Discovery credit missing or inconsistent'; end if;
 if exists(select from public.ledger x where x.event_key like 'reward-correction:%' and not exists(
   select from public.ledger l join public.audit_log a on a.community_id=l.community_id
   and a.operation='correct_reward' and 'reward-correction:'||a.entity=x.event_key
   and a.new_value->>'receipt'=x.id::text and a.old_value->>'receipt'=l.id::text
   where l.event_key in ('report:'||a.entity,'discovery:'||a.entity)
    and l.community_id=x.community_id and l.asset_id=x.asset_id and l.type='reward'
    and x.type='correction' and l.to_profile=x.from_profile and x.to_profile is null
    and x.amount between 0.001 and l.amount and x.policy_version=l.policy_version))
 then raise exception 'Reward correction missing original credit or audit'; end if;
 if exists(select 1 from public.ballots b left join public.vote_weights w using(proposal,profile_id)
   where w.profile_id is null) then raise exception 'Ballot without frozen weight'; end if;
 if exists(select from unnest(array['forum_posts','forum_reports','forum_links','library_items','workshop_signups','topic_records','store_objects','store_requests','author_notes','recovery_requests','logos','ledger_parts']) f
    cross join unnest(array['anon','authenticated','service_role']) r
    where has_table_privilege(r,'public.'||f,'SELECT') or not (select relrowsecurity from pg_class where oid=('public.'||f)::regclass))
 or exists(select from public.community_rules where valid_rules(area,data) is not true)
 or exists(select from public.rule_areas where valid_rules(area,defaults) is not true)
 then raise exception 'Community area privacy or rules mismatch'; end if;
end $$;
select (select count(*) from jawl_proof_private.checked) verification_receipts,
 (select count(*) from jawl_proof_private.used) fingerprint_claims,
 (select count(*) from public.reports) reports,
 (select count(*) from storage.objects where bucket_id='jawl-proof') proof_objects,
 (select count(*) from public.action_versions) action_versions,
 (select count(*) from public.proposals) proposals,
 (select count(*) from public.vote_weights) weights,
 (select count(*) from public.ballots) ballots;
commit;
