-- Compare complete synthetic rows after the encrypted archive round trip.
-- Only for the temporary fixture databases. Never export operational secrets.
select format('select %L, count(*), md5(coalesce(string_agg(digest, '''' order by digest),'''')) from
 (select md5(to_jsonb(t)::text) as digest from %I.%I t) hashed',
 schemaname||'.'||tablename,schemaname,tablename)
from pg_tables where schemaname in ('public','auth','storage','jawl_proof_private','jawl_assessment_private') order by schemaname,tablename
\gexec
