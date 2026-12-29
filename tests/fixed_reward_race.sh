# Sourced by run.sh. Eight reports at the same moment and two places for today.
createdb -T jawl_test jawl_daily
Q="psql -q -v ON_ERROR_STOP=1 -d jawl_daily"
$Q <<'SETUP'
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select set_reward_rule('00000000-0000-0000-0000-000000000001',version,rate,1,2,true) from currency_rates
 where community_id='00000000-0000-0000-0000-000000000001' order by version desc limit 1;
select save_action('00000000-0000-0000-0000-000000000001','e6600000-0000-4000-8000-000000000009',0,
 '{"name":{"en":"Ride","he":"רכיבה"},"assumptions":"test","active":true,"boundary":"electricity","rate":1000,"cap":100,"dailyCap":100,
 "fields":[{"key":"x1","label":{"en":"Trips","he":"נסיעות"},"unit":"count","min":0,"max":100,"integer":true}],"formula":["*","x1",1000]}','{"x1":1}',true);
SETUP
$Q -Atc "select count(*) from reports r join profiles p on p.id=r.contributor where p.username='user2' and r.recorded_by is null and r.status<>'rejected' and r.submitted_at>=date_trunc('day',now(),'UTC')" >"$work/sent_before"
pids=""
for i in 1 2 3 4 5 6 7 8; do
  $Q >"$work/daily$i" 2>&1 <<RACE & pids="$pids $!"
insert into storage.objects values('jawl-proof','00000000-0000-0000-0000-000000000001/e6600000-0000-4000-8000-00000000001$i.jpg','10000000-0000-0000-0000-000000000002','{"mimetype":"image/jpeg","size":32}');
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002","aal":"aal2"}';
select submit_report('00000000-0000-0000-0000-000000000001','e6600000-0000-4000-8000-000000000009',1,'{"x1":$i}','race','e6600000-0000-4000-8000-00000000001$i',false,false);
RACE
done
wins=0
for pid in $pids; do if wait "$pid"; then wins=$((wins+1)); fi; done
left=$((2-$(cat "$work/sent_before"))); [ "$left" -ge 0 ] || left=0
[ "$left" -gt 0 ] || { echo "FAIL the race fixture has no free place"; exit 1; }
[ "$wins" = "$left" ] && [ "$(grep -l 'daily report limit' "$work"/daily? | wc -l)" = $((8-left)) ] || { echo "FAIL daily report race $wins of $left"; cat "$work"/daily?; exit 1; }
echo "PASS daily report limit under a race"
