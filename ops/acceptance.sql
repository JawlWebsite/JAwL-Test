-- Read-only. Shows what the hosted acceptance run left behind, without names,
-- texts, photos or codes. Set the start of the run in the first line.
with since as (select timestamptz '2026-12-28 00:00+00' as t),
report as (select r.*, d.definition from public.reports r join public.action_versions d using(community_id,action_id,version), since where submitted_at>=t)
select * from (values
 (1,'accounts created',(select count(*)::text from auth.users,since where created_at>=t)),
 (2,'members active now',(select count(*)::text from public.memberships where status='active')),
 (3,'recovery codes used',(select count(*)::text from public.recovery_codes,since where used_at>=t)),
 (4,'reports sent / approved',(select count(*)||' / '||count(*) filter(where status='approved') from report)),
 (5,'each approved report: joules, points, rate',(select string_agg(concat_ws(' ',approved_j,points,coalesce((select rate from public.currency_rates c where c.community_id=report.community_id and c.version=currency_version),(definition->>'rate')::numeric)),'; ' order by submitted_at) from report where status='approved')),
 (6,'approved reports without exactly one ledger entry',(select count(*)::text from report where status='approved' and points>0 and 1<>(select count(*) from public.ledger l where l.event_key='report:'||report.id and l.amount=report.points))),
 (7,'balances that differ from the ledger',(select count(*)::text from (
   select asset_id,profile_id,balance from public.balances where balance<>0 except
   select asset_id,p,sum(a) from (select asset_id,to_profile p,amount a from public.ledger where to_profile is not null
    union all select asset_id,from_profile,-amount from public.ledger where from_profile is not null) x group by 1,2) y)),
 (8,'photos: approved / shared with members / with guests',(select count(*) filter(where photo_approved)||' / '||count(*) filter(where share_members)||' / '||count(*) filter(where share_guests) from report)),
 (9,'notices by kind',(select string_agg(kind||' '||n,', ' order by kind) from (select kind,count(*) n from public.notifications,since where created_at>=t group by 1) k)),
 (10,'proposals by state',(select string_agg(state||' '||n,', ' order by state) from (select state,count(*) n from public.proposals group by 1) k)),
 (11,'votes / frozen weights',(select count(*)::text from public.ballots)||' / '||(select count(*)::text from public.vote_weights)),
 (12,'action versions kept',(select string_agg((definition#>>'{name,en}')||' v'||version,', ' order by created_at) from public.action_versions))
) as result(n,item,value) order by n;
