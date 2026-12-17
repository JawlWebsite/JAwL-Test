#!/bin/sh
# Run as an ordinary OS user with PostgreSQL server and client binaries in PATH.
# Ignore inherited connection settings and use only a fresh private Unix socket.
set -e
cd "$(dirname "$0")/.."
exec env -i PATH="$PATH" sh -e <<'TEST_SUITE'
work=$(mktemp -d /tmp/jawl-test.XXXXXXXX)
export PGHOST="$work" HOME="$work"
initdb -A trust -D "$work/data" >/dev/null
pg_ctl -D "$work/data" -l "$work/server.log" -o "-k $work -c listen_addresses=''" -w start
trap 'pg_ctl -D "$work/data" -w stop && rm -rf "$work"' EXIT
createdb jawl_test
P="psql -q -v ON_ERROR_STOP=1 -d jawl_test"
$P -f tests/stub.sql; for f in supabase/migrations/*.sql; do $P -f $f; done
$P -f tests/security.sql -f tests/review.sql -f tests/modes.sql -f tests/registration.sql -f tests/recovery.sql -f tests/config.sql
# concurrency: 20 parallel transfers of 1 from a balance of 10
$P -c "update memberships set status='active' where role='member'"
for i in $(seq 20); do $P -c "set request.jwt.claims='{\"sub\":\"10000000-0000-0000-0000-000000000002\"}'; select transfer('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000003',(select id from profiles where username='user3'),1,gen_random_uuid())" >/dev/null 2>&1 & done; wait
r=$($P -tAc "select string_agg(balance::int::text,',' order by balance) from balances")
[ "$r" = "0,10" ] && echo "PASS concurrency" || { echo "FAIL concurrency $r"; exit 1; }
createdb jawl_restore
pg_dump jawl_test | psql -q -v ON_ERROR_STOP=1 -d jawl_restore >/dev/null
q="select (select count(*) from ledger),(select sum(balance) from balances),(select count(*) from config_versions),(select count(*) from auth.users)"
[ "$(psql -tAc "$q" -d jawl_test)" = "$(psql -tAc "$q" -d jawl_restore)" ] && echo "PASS local dump/restore" || { echo "FAIL restore"; exit 1; }
$P -c "insert into recovery_codes select h('race'),id from profiles where username='user3'"
: > "$work/race"; for i in $(seq 10); do psql -tAc "select use_recovery_code('user3','race') is not null" -d jawl_test >>"$work/race" & done; wait
[ "$(grep -c t "$work/race")" = 1 ] && echo "PASS one winner per recovery code" || { echo FAIL race; exit 1; }
TEST_SUITE
