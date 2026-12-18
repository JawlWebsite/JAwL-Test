# Two different reports compete for one member's remaining allowance.
for i in 1 2; do
  as 1 "select review_report('81000000-0000-0000-0000-00000000000$i','approved',null,null,1,false)" &
done
wait
grep -q 'daily reward limit' "$work/errs"
$P -c "select ok(count(*) filter(where status='approved')=2 and count(*) filter(where status='pending')=2
 and count(l.id)=2 and bool_and((l.id is not null)=(status='approved')),
 'concurrent daily limit, independent members and atomic rollback')
 from reports r left join ledger l on l.event_key='report:'||r.id
 where r.action_id='71000000-0000-0000-0000-000000000009'"
