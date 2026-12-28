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
# Replaying one correction across sessions must create exactly one debit.
for i in $(seq 1 8); do
  as 1 "select correct_reward('81000000-0000-0000-0000-000000000003',1,0.25,'test')" && echo ok >>"$work/corrected" &
done
wait
test "$(wc -l < "$work/corrected")" = 8
$P -c "select ok((select count(*)=1 and sum(amount)=0.75 from ledger where event_key='reward-correction:81000000-0000-0000-0000-000000000003')
 and (select count(*)=1 from audit_log where operation='correct_reward' and entity='81000000-0000-0000-0000-000000000003'),
 'parallel correction retries create one debit and audit event')"
# A trusted member sends the same report twice at once. One is approved, the other waits.
$P <<'SQL'
select as_user(1); set role authenticated;
select save_action('00000000-0000-0000-0000-000000000001','71000000-0000-0000-0000-00000000000a',0,
 def(1000,100000,'["*","x1",1000]',true)||'{"dailyCap":100}','{"x1":1}',true);
select set_trust('00000000-0000-0000-0000-000000000001',(select profile_id from memberships m join profiles p on p.id=m.profile_id where p.auth_user_id=u(2)),0,'{approve,issue}');
reset role;
insert into storage.objects select 'jawl-proof','00000000-0000-0000-0000-000000000001/81000000-0000-0000-0000-00000000001'||i||'.jpg',u(2)::text,'{"mimetype":"image/jpeg","size":32}' from generate_series(1,6) i;
SQL
for i in 1 2 3 4 5 6; do
  as 2 "select submit_report('00000000-0000-0000-0000-000000000001','71000000-0000-0000-0000-00000000000a',1,'{\"x1\":5}','test','81000000-0000-0000-0000-00000000001$i',false,false)" &
done
wait
$P -c "select ok(count(*)=6 and count(*) filter(where status='approved')=1 and count(l.id)=1 and bool_and((l.id is not null)=(status='approved')),
 'parallel similar reports: one automatic credit, the others wait')
 from reports r left join ledger l on l.event_key='report:'||r.id where r.action_id='71000000-0000-0000-0000-00000000000a'"
