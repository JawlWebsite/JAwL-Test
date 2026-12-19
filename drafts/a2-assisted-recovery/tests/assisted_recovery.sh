#!/bin/sh
# Draft tests (Claude). Own temporary cluster, synthetic data. Run from the repository root:
#   sh drafts/a2-assisted-recovery/tests/assisted_recovery.sh
set -e
cd "$(dirname "$0")/../../.."
exec env -i PATH="$PATH" bash -e <<'SUITE'
work=$(mktemp -d /tmp/jawl-asr.XXXXXXXX); export PGHOST="$work" HOME="$work"
initdb -A trust -D "$work/data" >/dev/null
pg_ctl -D "$work/data" -l "$work/server.log" -o "-k $work -c listen_addresses='' -c max_connections=200" -w start >/dev/null
trap 'pg_ctl -D "$work/data" -w stop >/dev/null; rm -rf "$work"' EXIT
createdb x; P="psql -q -v ON_ERROR_STOP=1 -d x"; Q="psql -q -d x"
$P -f tests/stub.sql; $P -c "create schema extensions; create extension pgcrypto schema extensions"
for f in supabase/migrations/*.sql; do $P -f "$f"; done
$P -f drafts/a2-assisted-recovery/DRAFT_assisted_recovery.sql
$P -f drafts/a2-assisted-recovery/tests/assisted_recovery.sql >"$work/raw.txt" 2>&1 || grep -E "ERROR|FAIL" "$work/raw.txt" | head -5
sed -n 's/^psql:[^ ]* NOTICE:  //p' "$work/raw.txt" | tee "$work/out.txt"
[ "$(grep -c '^FAIL' "$work/out.txt")" = 0 ]
C="'00000000-0000-0000-0000-000000000001'"
# concurrency: one request, many approvals, many redemptions
$P -o /dev/null -c "select mkuser(20,'as_c20'); select mkuser(21,'as_c21'); select request_recovery($C,'as_c20','x'); select request_recovery($C,'as_c21','x')" 2>/dev/null || true
for i in $(seq 10); do $Q -tA -c "set role service_role; select request_recovery($C,'as_c20','again')" >/dev/null 2>&1 & done; wait
[ "$($Q -tAc "select count(*) from recovery_requests where member=pid(20)")" = 1 ] && echo "PASS 10 parallel requests: one row" || echo "FAIL parallel requests"
R=$($Q -tAc "select id from recovery_requests where member=pid(20)"); : > "$work/win"
for i in $(seq 10); do $Q -tA -c "select as_user(1); set role authenticated; select decide_recovery($C,'$R',true,'personal_recognition','recognised in person')" 2>/dev/null | grep -E '^[0-9a-f]{32}$' >> "$work/win" & done; wait
[ "$(wc -l < "$work/win")" = 1 ] && echo "PASS 10 parallel approvals: one token" || echo "FAIL parallel approvals ($(wc -l < "$work/win"))"
T=$(cat "$work/win"); : > "$work/red"
for i in $(seq 10); do $Q -tA -c "set role service_role; select redeem_recovery($C,'as_c20','$T')" 2>/dev/null | grep -E '^[0-9a-f-]{36}$' >> "$work/red" & done; wait
[ "$(wc -l < "$work/red")" = 1 ] && echo "PASS 10 parallel redemptions: one winner" || echo "FAIL parallel redemptions ($(wc -l < "$work/red"))"
echo "summary: $(grep -c '^PASS' "$work/out.txt") SQL PASS"
SUITE
