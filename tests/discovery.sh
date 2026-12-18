#!/bin/sh
set -e
cd "$(dirname "$0")/.."
exec env -i PATH="$PATH" sh -e <<'SUITE'
work=$(mktemp -d /tmp/jawl-discovery.XXXXXXXX)
export PGHOST="$work" HOME="$work"
initdb -A trust -D "$work/data" >/dev/null
pg_ctl -D "$work/data" -l "$work/server.log" -o "-k $work -c listen_addresses=''" -w start >/dev/null
trap 'pg_ctl -D "$work/data" -w stop >/dev/null; rm -rf "$work"' EXIT
createdb jawl_discovery_fixture
P="psql -q -v ON_ERROR_STOP=1 -d jawl_discovery_fixture"
$P -f tests/stub.sql
$P -c 'alter default privileges in schema public grant all on functions to anon,authenticated,service_role'
for f in supabase/migrations/*.sql; do $P -f "$f"; done
$P -f tests/privileges.sql -1 -f tests/discovery/foundation.sql -f tests/privileges.sql
$P -tA -f tests/privileges_snapshot.sql > "$work/grants"
cat tests/expected_privileges.txt tests/discovery/additions.txt | LC_ALL=C sort > "$work/expected"
LC_ALL=C sort "$work/grants" > "$work/actual"
diff -u "$work/expected" "$work/actual"
$P -f tests/security.sql -f tests/catalog.sql -f tests/discovery/access.sql
submit() {
  $P -Atc "set role authenticated; set request.jwt.claims='{\"sub\":\"10000000-0000-0000-0000-000000000002\"}'; select submit_discovery('00000000-0000-0000-0000-000000000001','41000000-0000-0000-0000-00000000000$1','race')"
}
pids=""
for i in $(seq 1 8); do submit 2 >"$work/retry$i" & pids="$pids $!"; done
for pid in $pids; do wait "$pid"; done
test "$(cat "$work"/retry* | grep -cx '41000000-0000-0000-0000-000000000002')" = 8
submit 3 >"$work/a" 2>&1 & a=$!
submit 4 >"$work/b" 2>&1 & b=$!
wins=0
if wait "$a"; then wins=$((wins+1)); else grep -q 'daily discovery limit' "$work/a"; fi
if wait "$b"; then wins=$((wins+1)); else grep -q 'daily discovery limit' "$work/b"; fi
test "$wins" = 1
$P -c "select ok((select count(*)=3 from discoveries) and (select count(*)=4 from proof_claims) and (select count(*)=1 from ledger),'eight retries, one remaining slot, no new credit')"
SUITE
