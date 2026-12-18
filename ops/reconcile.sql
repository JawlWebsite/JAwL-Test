-- Capture the result in a protected change record before and after upgrade.
-- Aggregate output only. Never paste an Auth or application dump into a ticket.
begin transaction isolation level repeatable read read only;
do $$
begin
 if exists (
   with movements as (
     select community_id,asset_id,to_profile as profile_id,amount from public.ledger where to_profile is not null
     union all
     select community_id,asset_id,from_profile,-amount from public.ledger where from_profile is not null
   ), expected as (
     select community_id,asset_id,profile_id,sum(amount) as net
     from movements group by community_id,asset_id,profile_id
   )
   select 1 from expected e full join public.balances b using(community_id,asset_id,profile_id)
   where b.balance is null or b.balance<>coalesce(e.net,0) or b.balance<0
 ) then raise exception 'Balance and ledger disagree. Stop for authorized reconciliation.'; end if;
end $$;
select (select count(*) from auth.users) as accounts,
       (select count(*) from public.profiles) as profiles,
       (select count(*) from public.profiles where auth_user_id is not null) as linked_profiles,
       (select count(*) from public.memberships) as memberships,
       (select count(*) from public.memberships where role='founder') as founders,
       (select count(*) from public.config_versions) as versions,
       (select count(*) from public.audit_log) as audit_rows,
       (select count(*) from public.invites) as invitations,
       (select count(*) from public.recovery_codes) as recovery_rows;
select community_id,role,status,count(*) as members from public.memberships group by 1,2,3 order by 1,2,3;
select community_id,version from public.config_versions where state='published' order by community_id;
select community_id,asset_id,type,count(*) as entries,sum(amount) as amount
from public.ledger group by 1,2,3 order by 1,2,3;
select community_id,asset_id,count(*) as wallets,sum(balance) as total
from public.balances group by 1,2 order by 1,2;
commit;
