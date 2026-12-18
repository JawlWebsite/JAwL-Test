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
SUITE
