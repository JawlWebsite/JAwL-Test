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
# Take a real populated 0036 catalog report through 0037.
createdb jawl_prior
B="psql -q -v ON_ERROR_STOP=1 -d jawl_prior"
$B -f tests/stub.sql
for f in supabase/migrations/*.sql; do
  case "$f" in
    */0037_*) break ;;
  esac
  $B -f "$f"
done
$B -f tests/security.sql -f tests/review.sql -f tests/modes.sql -f tests/catalog.sql -f tests/prepare_approval.sql
$B -c 'create table before_discovery as select * from reports'
$B -f supabase/migrations/0037_*.sql
$B -c "select ok((select count(*)=1 from proof_claims k join reports r on (r.proof,r.photo_key,r.id)=(k.proof,k.photo_key,k.event_id))
 and not exists(table before_discovery except table reports),'populated proof backfill unchanged')"
for f in supabase/migrations/*.sql; do
 case "$f" in
  */0049_*)
   createdb -T jawl_discovery_fixture jawl_currency
   U="psql -q -v ON_ERROR_STOP=1 -d jawl_currency"
   $U -f tests/security.sql -f tests/catalog.sql -f tests/discovery/access.sql
   $U <<'BEFORE'
insert into discovery_rewards values('00000000-0000-0000-0000-000000000001',1,2000,10,'down',10,20);
BEFORE
   $U -f "$f"
   $U <<'AFTER'
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal2"}';
set role authenticated;
select publish_currency('00000000-0000-0000-0000-000000000001',1,1000000,true);
select set_discovery_rewards('00000000-0000-0000-0000-000000000001',1,1000,10,'down',10,20);
select ok(discovery_quote('41000000-0000-0000-0000-000000000001',4000,2)::numeric=2,'legacy discovery keeps upgrade rate');
select ok((select review_report(id,'approved',null,null,(estimate->>'points')::numeric,false)=(estimate->>'points')::numeric
 from reports where id='41000000-0000-0000-0000-000000000005'),'legacy report snapshot approves');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select submit_discovery('00000000-0000-0000-0000-000000000001','41000000-0000-0000-0000-000000000002','million');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000001","aal":"aal2"}';
select publish_currency('00000000-0000-0000-0000-000000000001',2,1000,true);
select ok(discovery_quote('41000000-0000-0000-0000-000000000002',1000000,2)::numeric=1,'Discovery pins one million');
AFTER
   ;;
 esac
 $P -f "$f"
done
$P -f tests/privileges.sql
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
$P -f tests/discovery/publication.sql -f ops/postflight.sql
publish() {
  $P -c "set role authenticated; set request.jwt.claims='{\"sub\":\"10000000-0000-0000-0000-000000000001\",\"aal\":\"aal2\"}'; select review_discovery_photo('42000000-0000-0000-0000-00000000000$1',true,'verified')"
}
publish 4 >"$work/racing" 2>&1 & racing=$!
$P -c "set role authenticated; set request.jwt.claims='{\"sub\":\"10000000-0000-0000-0000-000000000002\"}'; select withdraw_discovery('42000000-0000-0000-0000-000000000004')"
if ! wait "$racing"; then grep -q 'missing photo consent' "$work/racing"; fi
pids=""
for i in $(seq 1 8); do publish 5 >/dev/null & pids="$pids $!"; done
for pid in $pids; do wait "$pid"; done
$P -c "select ok((select not visible_photo(photo_key) and photo_path(photo_key) is null from discoveries where id='42000000-0000-0000-0000-000000000004'),'withdrawal wins publication race');
select ok((select count(*)=1 from audit_log where operation='review_discovery_photo' and entity='42000000-0000-0000-0000-000000000005') and (select count(*)=1 from ledger),'parallel publication retries make one decision and no reward')"
$P -f tests/discovery/assess.sql
assess() {
 $P -c "set role authenticated; set request.jwt.claims='{\"sub\":\"10000000-0000-0000-0000-000000000003\"}'; select submit_assessment('00000000-0000-0000-0000-000000000001',(select photo_key from energy_assessments limit 1),gen_random_uuid(),'question',null,'{\"question\":\"More detail?\"}')"
}
assess >"$work/q1" 2>&1 & a=$!
assess >"$work/q2" 2>&1 & b=$!
wins=0
if wait "$a"; then wins=$((wins+1)); else grep -q 'daily assessment limit' "$work/q1"; fi
if wait "$b"; then wins=$((wins+1)); else grep -q 'daily assessment limit' "$work/q2"; fi
test "$wins" = 1
echo "PASS assessment limit under concurrent submissions"
$P -f tests/discovery/energy.sql
pids=""
for i in $(seq 1 6); do
 $P -Atc "set role authenticated; set request.jwt.claims='{\"sub\":\"10000000-0000-0000-0000-000000000002\"}'; select answer_assessment(id,'2 kWh') from energy_assessments where evidence->>'question'='Meter reading?'" >"$work/reply$i" &
 pids="$pids $!"
done
for pid in $pids; do wait "$pid"; done
$P -f tests/discovery/dialogue.sql
pids=""
for i in $(seq 1 10); do
 $P -Atc "set role authenticated; set request.jwt.claims='{\"sub\":\"10000000-0000-0000-0000-000000000001\",\"aal\":\"aal2\"}'; select test_approve()" >"$work/approval$i" &
 pids="$pids $!"
done
for pid in $pids; do wait "$pid"; done
$P -f tests/discovery/outcomes.sql -f tests/discovery/promote.sql -f tests/discovery/correction.sql
pids=""
for i in $(seq 1 10); do
 $P -Atc "set role authenticated; set request.jwt.claims='{\"sub\":\"10000000-0000-0000-0000-000000000001\",\"aal\":\"aal2\"}'; select correct_reward('42000000-0000-0000-0000-000000000005',2.5,1.25,'fixture')" >"$work/debit$i" &
 pids="$pids $!"
done
for pid in $pids; do wait "$pid"; done
test "$(sort -u "$work"/debit* | wc -l)" = 1
$P -f tests/discovery/corrected.sql -f ops/postflight.sql
$P -f tests/discovery/gate.sql
race_image(){
 $P -Atc "set role authenticated; set request.jwt.claims='{\"sub\":\"10000000-0000-0000-0000-000000000002\"}'; select $1"
}
c=00000000-0000-0000-0000-000000000001
race_image "submit_discovery('$c','46000000-0000-0000-0000-000000000001','duplicate')" >"$work/d1" 2>&1 & a=$!
race_image "submit_report('$c','70000000-0000-0000-0000-000000000001',2,'{\"x1\":1}','duplicate','46000000-0000-0000-0000-000000000002',false,false)" >"$work/d2" 2>&1 & b=$!
wins=0
if wait "$a"; then wins=$((wins+1)); else grep -q 'proof unavailable' "$work/d1" || cat "$work/d1"; fi
if wait "$b"; then wins=$((wins+1)); else grep -q 'proof unavailable' "$work/d2" || cat "$work/d2"; fi
test "$wins" = 1
grep -q 'proof unavailable' "$work/d1" "$work/d2"
$P -c "select ok((select count(*)=1 from proof_claims where proof like '%/46000000-%'),'same pixels can only enter one pathway')"
$P -f tests/discovery/upload.sql
wins=0
pids=""
for i in $(seq 1 8); do
 $P -Atc "set role authenticated; set request.jwt.claims='{\"sub\":\"10000000-0000-0000-0000-000000000002\"}'; insert into storage.objects values('jawl-proof','00000000-0000-0000-0000-000000000001/'||gen_random_uuid()||'.jpg',auth.uid()::text,'{}')" >"$work/upload$i" 2>&1 &
 pids="$pids $!"
done
for pid in $pids; do if wait "$pid"; then wins=$((wins+1)); fi; done
test "$wins" = 1
test "$(grep -l 'row-level security' "$work"/upload* | wc -l)" = 7
echo 'PASS eight concurrent uploads contend for one remaining slot'
SUITE
