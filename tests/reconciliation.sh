#!/bin/sh
# Before and after comparison for the 0006 upgrade, on a disposable synthetic cluster.
set -eu
cd "$(dirname "$0")/.."
exec env -i PATH="$PATH" sh -eu <<'SUITE'
work=$(mktemp -d /tmp/jawl-rec.XXXXXXXX)
export PGHOST="$work" HOME="$work"
initdb -A trust -D "$work/data" >/dev/null
pg_ctl -D "$work/data" -l "$work/server.log" -o "-k $work -c listen_addresses=''" -w start >/dev/null
trap 'pg_ctl -D "$work/data" -w stop >/dev/null && rm -rf "$work"' EXIT
sql() { d=$1; shift; psql -XqAt -v ON_ERROR_STOP=1 -d "$d" "$@"; }
createdb source
for f in tests/stub.sql supabase/migrations/000[1-6]*.sql tests/security.sql; do sql source -f "$f" >"$work/setup" 2>&1; done
sql source -c "insert into schema_migrations(version) values(6);
 create table auth.identities(id uuid,user_id uuid); create table auth.refresh_tokens(id int,revoked boolean);
 create table auth.mfa_factors(id uuid,user_id uuid,status text);
 insert into auth.identities select id,id from auth.users;
 insert into auth.mfa_factors select id,id,'verified' from auth.users limit 1;
 insert into recovery_codes select h('synthetic'),id from profiles limit 1"
sql source -f ops/snapshot_0006.sql >"$work/before"
# A different client time zone and search path must not matter.
PGOPTIONS='-c timezone=Asia/Jerusalem -c search_path=public' sql source -f ops/snapshot_0006.sql >"$work/again"
cmp "$work/before" "$work/again"
if sql source -f ops/additions.sql >/dev/null 2>&1; then echo "FAIL additions accepted before the upgrade"; exit 1; fi
createdb -T source upgraded
python3 ops/upgrade.py >"$work/upgrade.sql"
sql upgraded -f "$work/upgrade.sql" >/dev/null
sql upgraded -f ops/snapshot_0006.sql >"$work/after"
diff "$work/before" "$work/after"
sql upgraded -f ops/additions.sql
echo "PASS upgrade leaves every protected 0006 digest unchanged"
n=0
while IFS='|' read -r script change; do
  [ -n "$script" ] || continue
  n=$((n+1))
  createdb -T upgraded "case$n"
  sql "case$n" -c "set session_replication_role=replica; $change"
  if [ "$script" = additions ]; then
    if sql "case$n" -f ops/additions.sql >/dev/null 2>&1; then echo "FAIL additions missed: $change"; exit 1; fi
  else
    sql "case$n" -f ops/snapshot_0006.sql >"$work/changed"
    # Both the total and at least one named row must differ.
    [ "$(diff "$work/before" "$work/changed" | grep -c '^>')" -ge 2 ] || { echo "FAIL snapshot missed: $change"; exit 1; }
  fi
  dropdb "case$n"
done <<'CASES'
snapshot|update profiles set display_name='changed' where username='user2'
snapshot|update ledger set event_key='changed'
snapshot|update balances set balance=balance+1
snapshot|update memberships set joining_reason=null,status='suspended' where role='member'
snapshot|update audit_log set created_at=created_at+interval '1 microsecond' where id=(select min(id) from audit_log)
snapshot|delete from recovery_codes
snapshot|alter table rate_hits add column surprise int
snapshot|update config_versions set data=data||'{"x":1}' where state='published'
snapshot|update schema_migrations set applied_at=now() where version=6
snapshot|delete from auth.mfa_factors
snapshot|update auth.users set email='changed@example.invalid' where id=(select id from auth.users limit 1)
snapshot|insert into auth.refresh_tokens values(1,false)
snapshot|insert into auth.sessions values(gen_random_uuid(),null)
snapshot|alter table memberships disable trigger founder_guard
snapshot|alter table ledger drop constraint ledger_amount_check
snapshot|grant select on profiles to anon
snapshot|create policy surprise on profiles for select using(true)
snapshot|alter table invites disable row level security
additions|create table surprise(id int)
additions|drop view verified_energy
additions|insert into currency_rates(community_id,version,rate) select id,2,5 from communities
additions|delete from voting_policies
additions|insert into notifications(community_id,recipient,kind) values(gen_random_uuid(),gen_random_uuid(),'x')
additions|alter table profiles disable trigger reserved_name
additions|insert into storage.buckets(id,name) values('other','other')
additions|create policy surprise on storage.objects for select using(true)
additions|insert into schema_migrations(version) values(1000)
CASES
[ "$n" = 27 ]
echo "PASS $n unexpected changes detected"
SUITE
