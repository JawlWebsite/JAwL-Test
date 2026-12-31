-- Protected 0006 state. Run right before and right after the upgrade, with writes
-- closed. Both outputs must be identical, including the final digest row.
-- Counts and digests only, but keep the output in the private change record.
begin transaction isolation level repeatable read read only;
set local timezone='UTC';
set local search_path=pg_catalog,pg_temp;
set local bytea_output='hex';
set local extra_float_digits=1;
with
-- The upgrade adds exactly these to 0006 tables. Anything else changes a digest.
added(kind,relation,name) as (values
 ('column','assets','name'),('column','assets','description'),('column','assets','version'),('column','assets','reward_policy'),
 ('column','branches','name'),('column','branches','description'),('column','branches','governance_policy'),
 ('column','branches','permission_policy'),('column','branches','configuration_version'),
 ('column','memberships','accepted_version'),('column','memberships','application_method'),
 ('column','memberships','applied_at'),('column','memberships','joining_reason'),
 ('constraint','assets','assets_version_check'),('constraint','balances','balances_balance_finite'),
 ('constraint','branches','branch_config'),('constraint','ledger','ledger_amount_finite'),
 ('constraint','memberships','memberships_joining_reason_check'),
 ('trigger','communities','new_community_policy'),('trigger','communities','seed_currency'),
 ('trigger','config_versions','protect_schedule'),('trigger','ledger','notice_ledger'),('trigger','ledger','ledger_settle'),('trigger','ledger','ledger_record'),
 ('trigger','memberships','end_trust'),('trigger','memberships','notice_membership'),('trigger','memberships','provider_required'),
 ('trigger','profiles','reserved_name')
), protected(relation) as (values ('assets'),('audit_log'),('balances'),('branches'),('communities'),
 ('community_roles'),('config_versions'),('invites'),('ledger'),('memberships'),('profiles'),
 ('rate_hits'),('recovery_codes'),('schema_migrations')
), hidden as (
 select p.relation,coalesce(array_agg(a.name) filter (where a.kind='column'),'{}') as columns
 from protected p left join added a using(relation) group by 1
), stored(relation,data) as (
 select 'assets',to_jsonb(t) from public.assets t
 union all select 'audit_log',to_jsonb(t) from public.audit_log t
 union all select 'balances',to_jsonb(t) from public.balances t
 union all select 'branches',to_jsonb(t) from public.branches t
 union all select 'communities',to_jsonb(t) from public.communities t
 union all select 'community_roles',to_jsonb(t) from public.community_roles t
 union all select 'config_versions',to_jsonb(t) from public.config_versions t
 union all select 'invites',to_jsonb(t) from public.invites t
 union all select 'ledger',to_jsonb(t) from public.ledger t
 union all select 'memberships',to_jsonb(t) from public.memberships t
 union all select 'profiles',to_jsonb(t) from public.profiles t
 union all select 'rate_hits',to_jsonb(t) from public.rate_hits t
 union all select 'recovery_codes',to_jsonb(t) from public.recovery_codes t
 union all select 'schema_migrations',to_jsonb(t) from public.schema_migrations t where version<=6
), fingerprints as (
 select '1 rows' as section,p.relation as item,count(s.data) as entries,
  md5(coalesce(string_agg(md5((s.data-h.columns)::text),'' order by md5((s.data-h.columns)::text)),'')) as digest
 from protected p join hidden h using(relation) left join stored s using(relation) group by 1,2
), managed(item,data) as (
 select 'auth.users',to_jsonb(t) from auth.users t
 union all select 'auth.users ids',to_jsonb(t.id) from auth.users t
 union all select 'auth.identities',to_jsonb(t) from auth.identities t
 union all select 'auth.mfa_factors',to_jsonb(t) from auth.mfa_factors t
 union all select 'auth.sessions',to_jsonb(t) from auth.sessions t
 union all select 'auth.refresh_tokens',to_jsonb(t) from auth.refresh_tokens t
 union all select 'storage.objects',to_jsonb(t) from storage.objects t
), managed_names(item) as (values ('auth.users'),('auth.users ids'),('auth.identities'),
 ('auth.mfa_factors'),('auth.sessions'),('auth.refresh_tokens'),('storage.objects')
), managed_rows as (
 select '2 managed',n.item,count(m.data),
  md5(coalesce(string_agg(md5(m.data::text),'' order by md5(m.data::text)),''))
 from managed_names n left join managed m using(item) group by 2
), facts(item,value) as (
 select 'active founders',(select string_agg(community_id||' '||profile_id,',' order by community_id,profile_id)
  from public.memberships where role='founder' and status='active')
 union all select 'published settings',(select string_agg(community_id||' '||version||' '||data::text,',' order by community_id,version)
  from public.config_versions where state='published')
 union all select 'profile links',(select string_agg(p.id||' '||u.id,',' order by p.id)
  from public.profiles p join auth.users u on u.id=p.auth_user_id)
 union all select 'balances differing from ledger',(select string_agg(coalesce(b.profile_id,e.profile_id)::text,',')
  from public.balances b full join (select community_id,asset_id,profile_id,sum(amount) as net from (
    select community_id,asset_id,to_profile as profile_id,amount from public.ledger where to_profile is not null
    union all select community_id,asset_id,from_profile,-amount from public.ledger where from_profile is not null) m
   group by 1,2,3) e using(community_id,asset_id,profile_id)
  where b.balance is null or b.balance<>coalesce(e.net,0) or b.balance<0)
), fact_rows as (
 select '3 facts',item,case when value is null then 0 else length(value)-length(replace(value,',',''))+1 end,md5(coalesce(value,'')) from facts
), definitions(kind,relation,name,definition) as (
 select 'column',c.relname,a.attname,format_type(a.atttypid,a.atttypmod)||' '||a.attnotnull||' '||a.attidentity::text
   ||' '||coalesce(pg_get_expr(d.adbin,d.adrelid),'')
 from pg_attribute a join pg_class c on c.oid=a.attrelid left join pg_attrdef d on d.adrelid=c.oid and d.adnum=a.attnum
 where c.relnamespace='public'::regnamespace and a.attnum>0 and not a.attisdropped
 union all select 'constraint',c.relname,k.conname,pg_get_constraintdef(k.oid)||' '||k.convalidated
 from pg_constraint k join pg_class c on c.oid=k.conrelid where c.relnamespace='public'::regnamespace and k.contype<>'n'
 union all select 'trigger',c.relname,t.tgname,pg_get_triggerdef(t.oid)||' '||t.tgenabled::text
 from pg_trigger t join pg_class c on c.oid=t.tgrelid where c.relnamespace='public'::regnamespace and not t.tgisinternal
 union all select 'index',tablename,indexname,indexdef from pg_indexes where schemaname='public'
 union all select 'policy',tablename,policyname,concat_ws(' ',permissive,roles::text,cmd,qual,with_check) from pg_policies where schemaname='public'
 union all select 'security',relname,'row security',relrowsecurity||' '||relforcerowsecurity from pg_class where relnamespace='public'::regnamespace
 union all select 'grant',c.relname,coalesce(r.rolname,'public'),string_agg(x.privilege_type||' '||x.is_grantable,',' order by x.privilege_type)
 from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x left join pg_roles r on r.oid=x.grantee
 where c.relnamespace='public'::regnamespace and c.relkind='r' group by c.relname,r.rolname
), structure as (
 select '4 structure',p.relation,count(*),
  md5(string_agg(concat_ws('|',d.kind,d.name,d.definition),E'\n' order by d.kind,d.name))
 from protected p join definitions d on d.relation=p.relation
 where not exists(select from added a where a.kind=d.kind and a.relation=d.relation and a.name=d.name)
 group by 2
), everything as (
 select * from fingerprints union all select * from managed_rows union all select * from fact_rows union all select * from structure
)
select section,item,entries,digest from everything
union all select '5 total','compare this row first',count(*),
 md5(string_agg(concat_ws('|',section,item,entries,digest),E'\n' order by section,item)) from everything
order by section,item;
commit;
