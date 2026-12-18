#!/bin/sh
# Adapted from Claude's migration_order.sh. Disposable socket and synthetic rows only.
set -eu
cd "$(dirname "$0")/.."
exec env -i PATH="$PATH" sh -eu <<'SUITE'
work=$(mktemp -d /tmp/jawl-ord.XXXXXXXX)
export PGHOST="$work" HOME="$work"
initdb -A trust -D "$work/data" >/dev/null
pg_ctl -D "$work/data" -l "$work/server.log" -o "-k $work -c listen_addresses=''" -w start >/dev/null
trap 'pg_ctl -D "$work/data" -w stop >/dev/null && rm -rf "$work"' EXIT
createdb rehearsal
Q="psql -Xq -d rehearsal -v ON_ERROR_STOP=1"
for f in tests/stub.sql supabase/migrations/000[1-6]*.sql tests/security.sql; do
  $Q -f "$f" >"$work/setup"
done
python3 ops/upgrade.py >"$work/full.sql"
python3 - "$work" <<'PY'
import sys
from pathlib import Path
root = Path(sys.argv[1])
blocks = (root / "full.sql").read_text().split("-- STEP ")
head, steps = blocks[0], blocks[1:]
steps[-1], end = steps[-1].split("-- FINAL CHECK")
for case, order in {
    "skip7": steps[1:],
    "skip12": steps[:5]+steps[6:],
    "duplicate": steps[:6]+steps[5:],
    "swap": steps[:5]+[steps[6],steps[5]]+steps[7:],
    "tail": steps[:-1],
}.items():
    (root / (case+".sql")).write_text(head+"".join("-- STEP "+s for s in order)+end)
PY
fingerprint() { $Q -At -f tests/restore_fingerprints.sql; }
reject() {
  if $Q -f "$work/$1.sql" >"$work/error" 2>&1; then echo "Accepted $1"; exit 1; fi
  grep -F "$2" "$work/error" >/dev/null || { tail "$work/error"; exit 1; }
  fingerprint >"$work/after"
  cmp "$work/before" "$work/after"
  echo "PASS $1 refused, original table fingerprints intact"
}
$Q -At -f ops/status.sql >"$work/status"
fingerprint >"$work/before"
grep -q preflight_0006 "$work/status"
reject skip7 'Migration order error before 0008'
reject skip12 'Migration order error before 0013'
reject duplicate 'Migration order error before 0012'
reject swap 'Migration order error before 0013'
reject tail 'Expected 0001 through'
$Q -f "$work/full.sql" >"$work/result"
$Q -f ops/postflight.sql >/dev/null
echo "PASS ordered upgrade 0007 through latest"
$Q -At -f ops/status.sql >"$work/status"
fingerprint >"$work/before"
grep -q postflight "$work/status"
reject full 'Unexpected version history'
for f in supabase/migrations/*.sql; do
  case "$f" in */000[1-6]_*) continue;; esac
  if $Q -f "$f" >"$work/error" 2>&1; then echo "Accepted replay $f"; exit 1; fi
done
fingerprint >"$work/after"
cmp "$work/before" "$work/after"
echo "PASS every individual upgrade replay refused"
createdb blank
python3 ops/upgrade.py --fresh >"$work/new.sql"
psql -Xq -d blank -v ON_ERROR_STOP=1 -f tests/stub.sql -f "$work/new.sql" -f ops/postflight.sql >/dev/null
reject new "Existing installation"
echo "PASS empty installation bundle"
SUITE
