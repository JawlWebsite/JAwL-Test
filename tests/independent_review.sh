#!/bin/sh
# Independent wallet / issuance / calculation / governance review tests (Claude).
# Own temporary cluster, synthetic data, no network. Errors and failed assertions abort verification.
set -e
cd "$(dirname "$0")/.."
exec env -i PATH="$PATH" sh -e <<'SUITE'
work=$(mktemp -d /tmp/jawl-rev.XXXXXXXX); export PGHOST="$work" HOME="$work"
initdb -A trust -D "$work/data" >/dev/null
pg_ctl -D "$work/data" -l "$work/server.log" -o "-k $work -c listen_addresses='' -c max_connections=200" -w start >/dev/null
trap 'pg_ctl -D "$work/data" -w stop >/dev/null; rm -rf "$work"' EXIT
createdb jawl_rev; P="psql -q -v ON_ERROR_STOP=1 -d jawl_rev"
$P -f tests/stub.sql; for f in supabase/migrations/*.sql; do $P -f "$f"; done
if ! $P -f tests/independent_review.sql >"$work/raw.txt" 2>&1; then
  tail -20 "$work/raw.txt" >&2
  exit 1
fi
sed -n 's/^psql:[^ ]* NOTICE:  //p' "$work/raw.txt"
. tests/independent_review_concurrency.sh >"$work/races.txt"
cat "$work/races.txt"
[ "$(grep -c '^PASS' "$work/races.txt")" = 6 ]
! grep -q '^FAIL' "$work/races.txt"
$P -f tests/reward_limits.sql >/dev/null
. tests/reward_race.sh
$P -f tests/catalog_rewards.sql >/dev/null
# Two Studio tabs saving from the same base must never overwrite each other.
pids=""
for i in 1 2; do
 $P -c "select as_user(1); set role authenticated; select save_catalog_reward($C,2,'{\"rate\":1000,\"cap\":2,\"dailyCap\":3,\"weeklyCap\":5,\"rounding\":\"nearest\"}',1000,1)" >"$work/policy$i" 2>&1 &
 pids="$pids $!"
done
wins=0
for pid in $pids; do if wait "$pid"; then wins=$((wins+1)); fi; done
test "$wins" = 1
grep -q 'stale catalog reward' "$work/policy1" "$work/policy2"
$P -c "select ok((select count(*)=3 from catalog_rewards) and (select count(*)=3 from audit_log where operation='save_catalog_reward'),'single policy winner and audited versions')"
pids=""
for i in 1 2; do
 $P -c "select as_user(1); set role authenticated; select publish_currency($C,4,1000000,true)" >"$work/currency$i" 2>&1 &
 pids="$pids $!"
done
wins=0
for pid in $pids; do if wait "$pid"; then wins=$((wins+1)); fi; done
test "$wins" = 1
grep -q 'confirm changed currency' "$work/currency1" "$work/currency2"
$P -c "select ok((select count(*)=5 from currency_rates where community_id=$C) and (select count(*)=4 from audit_log where operation='publish_currency'),'single currency winner and audited versions')"
SUITE
