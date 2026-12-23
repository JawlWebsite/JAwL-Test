#!/bin/sh
# Draft v2 tests (Claude). Own temporary cluster, synthetic data. From the repository root:
#   sh drafts/a2-recovery-v2/tests/recovery_v2.sh        (exit code 0 only if every check passed)
set -e
cd "$(dirname "$0")/../../.."
exec env -i PATH="$PATH" bash -e <<'SUITE'
work=$(mktemp -d /tmp/jawl-rv2.XXXXXXXX); export PGHOST="$work" HOME="$work"; fail=0
initdb -A trust -D "$work/data" >/dev/null
pg_ctl -D "$work/data" -l "$work/server.log" -o "-k $work -c listen_addresses='' -c max_connections=200" -w start >/dev/null
trap 'pg_ctl -D "$work/data" -w stop >/dev/null; rm -rf "$work"' EXIT
createdb x; P="psql -q -v ON_ERROR_STOP=1 -d x"; Q="psql -q -tA -d x"
$P -f tests/stub.sql; for f in supabase/migrations/*.sql; do $P -f "$f"; done
$P -f drafts/a2-recovery-v2/DRAFT_recovery_v2.sql
$P -f drafts/a2-recovery-v2/tests/recovery_v2.sql >"$work/raw.txt" 2>&1 || { grep -E "ERROR|FAIL" "$work/raw.txt" | head -5; fail=1; }
sed -n 's/^psql:[^ ]* NOTICE:  //p' "$work/raw.txt" | tee "$work/out.txt"
grep -q '^FAIL' "$work/out.txt" && fail=1
C="'00000000-0000-0000-0000-000000000001'"
chk() { if [ "$2" = "$3" ]; then echo "PASS $1"; else echo "FAIL $1 (got $2, wanted $3)"; fail=1; fi; }
$P -o /dev/null -c "select ready(20,'as_race')"
chk "race starts with no request" "$($Q -c "select count(*) from recovery_requests where member=pid(20)")" 0
for i in $(seq 10); do $Q -c "set role service_role; select request_recovery($C,'as_race')" >> "$work/req" 2>/dev/null & done; wait
chk "10 parallel first requests all answered the same" "$(grep -c '^received$' "$work/req")" 10
chk "10 parallel first requests: one row" "$($Q -c "select count(*) from recovery_requests where member=pid(20)")" 1
R=$($Q -c "select id from recovery_requests where member=pid(20)"); : > "$work/au"
for i in $(seq 10); do $Q -c "select as_user(1); set role authenticated; select authorize_recovery($C,'$R',true,'concurrent check')" 2>/dev/null | grep -x authorized >> "$work/au" & done; wait
chk "10 parallel authorizations: one winner" "$(wc -l < "$work/au" | tr -d ' ')" 1
chk "one authorization audit row" "$($Q -c "select count(*) from audit_log where operation='recovery_authorized' and entity='$R'")" 1
CH=$($Q -c "set role service_role; select issue_recovery_challenge($C,'as_race')->>'challenge_id'" | tail -1); : > "$work/co"
for i in $(seq 10); do $Q -c "set role service_role; select consume_recovery($C,'$CH')" 2>/dev/null | grep -E '^[0-9a-f-]{36}$' >> "$work/co" & done; wait
chk "10 parallel consumptions: one winner" "$(wc -l < "$work/co" | tr -d ' ')" 1
chk "consumed once, attempts 1" "$($Q -c "select state||attempts from recovery_requests where id='$R'")" consumed1
: > "$work/fi"
for i in $(seq 10); do $Q -c "set role service_role; select finish_recovery('$R',true,true)" 2>/dev/null | grep -x completed >> "$work/fi" & done; wait
chk "10 parallel confirmations: one completion" "$(wc -l < "$work/fi" | tr -d ' ')" 1
chk "one completion notice" "$($Q -c "select count(*) from notifications where kind='recoveryCompleted' and recipient=pid(20)")" 1
echo "summary: $(grep -c '^PASS' "$work/out.txt") SQL PASS, exit $fail"
exit $fail
SUITE
