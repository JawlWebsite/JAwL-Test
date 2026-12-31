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
# Independently exercise the 0006 -> HEAD path with populated records.
createdb jawl_upgrade
U="psql -q -v ON_ERROR_STOP=1 -d jawl_upgrade"
$U -f tests/stub.sql
python3 ops/upgrade.py > "$work/upgrade.sql"
count=0
for f in supabase/migrations/*.sql; do
  count=$((count+1))
  case "$f" in
    supabase/migrations/"$(printf '%04d' "$count")"_*) ;;
    *) echo "Unexpected migration sequence at $f"; exit 1 ;;
  esac
  if [ "$count" -le 6 ]; then
    $U -f "$f"
  fi
done
$U -f tests/security.sql
# Clone the synthetic 0006 state before upgrading. The founder recorded 6
# separately in the hosted rehearsal, whereas the original SQL file does not.
createdb -T jawl_upgrade jawl_recorded
psql -q -v ON_ERROR_STOP=1 -d jawl_recorded -c "insert into schema_migrations(version,applied_at) values(6,'2026-12-17 00:00:00+00')"
for source in jawl_upgrade jawl_recorded; do
  U="psql -q -v ON_ERROR_STOP=1 -d $source"
  $U -f ops/preflight_0006.sql
  $U -At -f ops/reconcile.sql > "$work/before.txt"
  $U -v after_counts="$work/after.txt" -v upgrade_script="$work/upgrade.sql" -v migration_count="$count" -f tests/upgrade.sql
  cmp "$work/before.txt" "$work/after.txt"
  echo "PASS unchanged 0006 reconciliation totals on $source"
  if $U -f ops/preflight_0006.sql >"$work/repeat.log" 2>&1; then echo "FAIL upgrade repeat allowed"; exit 1; fi
  grep -q 'Unexpected version history' "$work/repeat.log"
  echo "PASS repeat 0006 upgrade refused on $source"
done
$U -c "select ok((select applied_at='2026-12-17 00:00:00+00' from schema_migrations where version=6),'preserved original version 6 timestamp')"
createdb jawl_test
P="psql -q -v ON_ERROR_STOP=1 -d jawl_test"
$P -f tests/stub.sql; for f in supabase/migrations/*.sql; do $P -f $f; done
$P -f tests/security.sql -f tests/review.sql -f tests/modes.sql -f tests/registration.sql -f tests/recovery.sql -f tests/config.sql -f tests/identity.sql -f tests/registry.sql -f tests/studio.sql -f tests/schedule.sql -f tests/actions.sql -f tests/templates.sql -f tests/questions.sql -f tests/sources.sql -f tests/catalog.sql -f tests/wallet.sql -f tests/founder_transfer.sql -f tests/voting.sql -f tests/forum.sql -f tests/knowledge.sql -f tests/reuse.sql -f tests/notes.sql -f tests/assisted.sql -f tests/studio_options.sql -f tests/trust.sql -f tests/credit.sql -f tests/quick.sql -f tests/fixed_reward.sql -f tests/transfer_note.sql -f tests/transfer_source.sql -f tests/dashboard.sql -f tests/extensibility.sql -f tests/navigation.sql -f tests/pages.sql -f tests/appearance.sql
# concurrency: 20 parallel transfers of 1 from a balance of 10
$P -c "update memberships set status='active' where role='member'"
for i in $(seq 20); do $P -c "set request.jwt.claims='{\"sub\":\"10000000-0000-0000-0000-000000000002\"}'; select transfer('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000003',(select id from profiles where username='user3'),1,gen_random_uuid(),'Thanks')" >/dev/null 2>&1 & done; wait
r=$($P -tAc "select string_agg(balance::int::text,',' order by balance) from balances")
[ "$r" = "0,10" ] && echo "PASS concurrency" || { echo "FAIL concurrency $r"; exit 1; }
. tests/fixed_reward_race.sh
$P -f tests/prepare_approval.sql
# Wait for every caller. A failed approval RPC must fail the test.
pids=""
for i in $(seq 10); do
  $P -c "set role authenticated; set request.jwt.claims='{\"sub\":\"10000000-0000-0000-0000-000000000007\",\"aal\":\"aal2\"}'; select review_report('40000000-0000-0000-0000-000000000001','approved',null,null,5040,true)" >/dev/null &
  pids="$pids $!"
done
for pid in $pids; do wait "$pid"; done
$P -f tests/preservation.sql
$P -f tests/direct_access.sql
createdb jawl_restore
pg_dump -Fc -f "$work/test.dump" jawl_test
archive="$work/test.dump"
if command -v gpg >/dev/null; then
  # Disposable key, synthetic fixtures only. No external storage access.
  head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' > "$work/key"
  gpg --batch --pinentry-mode loopback --passphrase-file "$work/key" --symmetric --cipher-algo AES256 -o "$work/test.gpg" "$archive"
  gpg --batch --pinentry-mode loopback --passphrase-file "$work/key" -o "$work/verified.dump" --decrypt "$work/test.gpg"
  cmp "$archive" "$work/verified.dump"
  archive="$work/verified.dump"
  echo "PASS encrypted archive round trip"
else
  echo "SKIP encryption rehearsal (gpg unavailable)"
fi
pg_restore --exit-on-error -d jawl_restore "$archive"
for db in jawl_test jawl_restore; do
  psql -Xq -v ON_ERROR_STOP=1 -d "$db" -f ops/reconcile.sql -f ops/postflight.sql
  psql -XqAt -v ON_ERROR_STOP=1 -d "$db" -f tests/restore_fingerprints.sql > "$work/$db.txt"
  test -s "$work/$db.txt"
done
cmp "$work/jawl_test.txt" "$work/jawl_restore.txt"
echo "PASS local dump/restore full table fingerprints"
$P -c "insert into recovery_codes select h('race'),id from profiles where username='user3'"
: > "$work/race"; for i in $(seq 10); do psql -tAc "select use_recovery_code('user3','race') is not null" -d jawl_test >>"$work/race" & done; wait
[ "$(grep -c t "$work/race")" = 1 ] && echo "PASS one winner per recovery code" || { echo FAIL race; exit 1; }
# The restored fixture must include actual receipts, not just empty schemas.
grep -Eq '^jawl_proof_private\.used\|[1-9]' "$work/jawl_restore.txt"
grep -Eq '^jawl_proof_private\.checked\|[1-9]' "$work/jawl_restore.txt"
# Only in a disposable restored fixture. The connection closing rolls back
# the simulated metadata drift on both success and failure.
{
  echo "begin; update storage.objects set version='unexpected' where name in (select proof from jawl_proof_private.used);"
  sed '/^begin transaction/d; /^commit;/d' ops/postflight.sql
  echo 'rollback;'
} > "$work/drift.sql"
if psql -Xq -v ON_ERROR_STOP=1 -d jawl_restore -f "$work/drift.sql" >"$work/drift.log" 2>&1; then
  echo "FAIL mismatched restored proof revision accepted"; exit 1
fi
grep -q 'Claimed proof receipt or object identity mismatch' "$work/drift.log"
psql -Xq -v ON_ERROR_STOP=1 -d jawl_restore -f ops/postflight.sql
echo 'PASS mismatched proof revision blocked and fixture unchanged'
TEST_SUITE
