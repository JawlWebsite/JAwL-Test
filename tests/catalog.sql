\i supabase/seeds/energy.sql
\i supabase/seeds/energy.sql
select ok(count(*)=11 and bool_and(not published),'idempotent draft catalog') from action_versions;
select ok(count(action_quote(definition,sample))=11,'all provisional formulas validate') from action_versions;
select ok((action_quote(definition,sample)->>'joules')::numeric=1200000,'bus savings relative to displaced car')
from action_versions where action_id='70000000-0000-0000-0000-000000000010';
