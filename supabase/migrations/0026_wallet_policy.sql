begin;
-- Fail the upgrade on inconsistent history. Never rewrite money or snapshots.
alter table public.ledger add constraint ledger_amount_finite
 check (amount > '-Infinity'::numeric and amount < 'Infinity'::numeric) not valid;
alter table public.balances add constraint balances_balance_finite
 check (balance > '-Infinity'::numeric and balance < 'Infinity'::numeric) not valid;
alter table public.ledger validate constraint ledger_amount_finite;
alter table public.balances validate constraint balances_balance_finite;

-- Use the same initial policy as 0018, never supersede a configured version.
create function public.seed_voting_policy() returns trigger
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 insert into public.voting_policies values(new.id,1,'linear',7,20,50,true);
 return new;
end $$;
revoke all on function public.seed_voting_policy() from public,anon,authenticated,service_role;
create trigger new_community_policy after insert on public.communities
 for each row execute function public.seed_voting_policy();
insert into public.voting_policies
 select c.id,1,'linear',7,20,50,true from public.communities c
 where not exists(select from public.voting_policies p where p.community_id=c.id);
insert into public.schema_migrations(version) values(26);
commit;
