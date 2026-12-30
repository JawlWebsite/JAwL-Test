# Sourced by independent_review.sh (uses $work and $P). Parallel callers against one database.
Q="psql -q -d jawl_rev"
as() { $Q -c "select as_user($1); set role authenticated; $2" >/dev/null 2>>"$work/errs"; }
$P -o /dev/null -c "select mkuser(10,'rev_c10'); select mkuser(11,'rev_c11'); select mkuser(12,'rev_c12'); select fund(10,100); select fund(11,100); select fund(12,10)"
P10=$($Q -tAc "select pid(10)"); P11=$($Q -tAc "select pid(11)"); P2=$($Q -tAc "select pid(2)"); P3=$($Q -tAc "select pid(3)")
C="'00000000-0000-0000-0000-000000000001'"; A="'00000000-0000-0000-0000-000000000003'"
total() { $Q -tAc "select coalesce(sum(balance),0) from balances"; }
T0=$(total); : > "$work/errs"; : > "$work/ok1"
for i in $(seq 25); do
  as 10 "select transfer($C,$A,'$P11',1,gen_random_uuid(),'Thanks')" && echo x >> "$work/ok1" &
  as 11 "select transfer($C,$A,'$P10',1,gen_random_uuid(),'Thanks')" && echo x >> "$work/ok1" &
done; wait
if [ "$(wc -l < "$work/ok1")" = 50 ] && ! grep -qi deadlock "$work/errs" && [ "$(total)" = "$T0" ]; then echo "PASS 50 opposite transfers: no deadlock, supply conserved"; else echo "FAIL opposite transfers ($(wc -l < "$work/ok1") ok; $(grep -ci deadlock "$work/errs") deadlocks)"; fi
P12=$($Q -tAc "select pid(12)"); : > "$work/ok2"
for i in $(seq 30); do
  case $((i%3)) in 0) R=$P2;; 1) R=$P3;; 2) R=$P10;; esac
  as 12 "select transfer($C,$A,'$R',1,gen_random_uuid(),'Thanks')" && echo x >> "$work/ok2" &
done; wait
if [ "$(wc -l < "$work/ok2")" = 10 ] && [ "$($Q -tAc "select balance from balances where profile_id='$P12'")" = 0.000000 -o "$($Q -tAc "select balance from balances where profile_id='$P12'")" = 0 ] && [ "$(total)" = "$T0" ]; then echo "PASS 30 parallel spends of a 10 balance: exactly 10 succeed"; else echo "FAIL double spend ($(wc -l < "$work/ok2") succeeded)"; fi
RQ=$($Q -tAc "select gen_random_uuid()"); B0=$($Q -tAc "select balance from balances where profile_id='$P10'"); : > "$work/ok3"
for i in $(seq 20); do as 10 "select transfer($C,$A,'$P11',1,'$RQ','Thanks')" && echo x >> "$work/ok3" & done; wait
if [ "$($Q -tAc "select count(*) from ledger where from_profile='$P10' and event_key like 'transfer:%$RQ'")" = 1 ] && [ "$($Q -tAc "select $B0-balance from balances where profile_id='$P10'")" = 1.000000 -o "$($Q -tAc "select $B0-balance from balances where profile_id='$P10'")" = 1 ]; then echo "PASS 20 parallel retries of one request: one debit"; else echo "FAIL retried transfer debited more than once"; fi
# approve and reject racing on the same report
RA=$($Q -tAc "select gen_random_uuid()"); RB=$($Q -tAc "select gen_random_uuid()")
$P -o /dev/null -c "select mkreport(2,1,'$RA'); select mkreport(2,1,'$RB')"
for R in $RA $RB; do for i in 1 2 3 4 5 6 7 8; do
  as 1 "select review_report('$R','approved',null,null,5040,false)" &
  as 1 "select review_report('$R','rejected','no',null,null,false)" &
done; done; wait
BAD=$($Q -tAc "select count(*) from reports r where r.id in('$RA','$RB') and ((select count(*) from ledger where event_key='report:'||r.id) > 1 or ((select count(*) from ledger where event_key='report:'||r.id)=1) is distinct from (r.status='approved' and r.points=5040))")
if [ "$BAD" = 0 ] && [ "$($Q -tAc "select count(*) from reports where id in('$RA','$RB') and status in('approved','rejected')")" = 2 ]; then echo "PASS racing approve/reject: one outcome per report, ledger agrees"; else echo "FAIL approval race ($BAD inconsistent)"; fi
# opening one vote many times
$P -o /dev/null -c "select as_user(6); set role authenticated; select propose('00000000-0000-0000-0000-000000000001','90000000-0000-0000-0000-000000000001','T','C','D','R',true)"
for i in $(seq 10); do as 1 "select review_proposal('90000000-0000-0000-0000-000000000001','voting',null)" & done; wait
if [ "$($Q -tAc "select count(*) from audit_log where operation='review_proposal' and entity='90000000-0000-0000-0000-000000000001'")" = 1 ] && [ "$($Q -tAc "select count(*)=(select count(*) from memberships where status='active') from vote_weights where proposal='90000000-0000-0000-0000-000000000001'")" = t ]; then echo "PASS 10 simultaneous openings: one snapshot, one audit row"; else echo "FAIL vote opening race"; fi
if [ "$($Q -tAc "select count(*) from balances b where balance<0 or balance<>coalesce((select sum(amount) from ledger where to_profile=b.profile_id and asset_id=b.asset_id),0)-coalesce((select sum(amount) from ledger where from_profile=b.profile_id and asset_id=b.asset_id),0)")" = 0 ]; then echo "PASS final: every balance equals its ledger history, none negative"; else echo "FAIL final ledger invariant"; fi
