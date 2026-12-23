#!/bin/sh
# Privilege regression check. Run as an ordinary OS user with PostgreSQL binaries on PATH.
# Own temporary cluster; never touches an existing database. Synthetic only.
#   sh tests/privileges.sh            compare with tests/expected_privileges.txt
#   Review diffs individually. Edit the baseline only after explaining intended grants.
set -e
cd "$(dirname "$0")/.."
exec env -i PATH="$PATH" sh -e <<'SUITE'
work=$(mktemp -d /tmp/jawl-priv.XXXXXXXX)
export PGHOST="$work" HOME="$work"
initdb -A trust -D "$work/data" >/dev/null
pg_ctl -D "$work/data" -l "$work/server.log" -o "-k $work -c listen_addresses=''" -w start >/dev/null
trap 'pg_ctl -D "$work/data" -w stop >/dev/null; rm -rf "$work"' EXIT
createdb jawl_priv
P="psql -q -v ON_ERROR_STOP=1 -d jawl_priv"
$P -f tests/stub.sql
# Model broad default grants for new functions and sequences to API roles.
# Emulate that, so a forgotten REVOKE shows up here instead of in production.
$P -c "alter default privileges in schema public grant all on functions to anon, authenticated, service_role; alter default privileges in schema public grant all on sequences to anon, authenticated, service_role"
for f in supabase/migrations/*.sql; do $P -f "$f"; done
$P -f tests/privileges.sql
$P -f tests/search_path.sql
$P -tA -f tests/privileges_snapshot.sql > "$work/actual.txt"
if diff -u tests/expected_privileges.txt "$work/actual.txt"; then echo "PASS privilege snapshot unchanged"; else echo "FAIL privileges changed: review each change before updating the baseline"; exit 1; fi
SUITE
