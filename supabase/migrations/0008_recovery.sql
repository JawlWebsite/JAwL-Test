begin;
-- Bounded fixed-window counters. Historical rate_hits is left intact.
create table public.rate_slots(slot int primary key check(slot between 0 and 65535),
 bucket bigint not null, hits int not null);
alter table public.rate_slots enable row level security;
revoke all on public.rate_slots from public, anon, authenticated, service_role;
create or replace function public.rate_ok(k text, max int, secs int) returns boolean
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare allowed boolean; digest bytea:=public.h(k);
begin
 if k is null or length(k)>128 or max is null or max not between 1 and 1000
    or secs is null or secs not between 1 and 86400 then return false; end if;
 insert into rate_slots values(get_byte(digest,0)*256+get_byte(digest,1),floor(extract(epoch from now())/secs),1)
 on conflict(slot) do update set
 hits=case when rate_slots.bucket=excluded.bucket then least(rate_slots.hits+1,1001) else 1 end,
 bucket=excluded.bucket returning hits<=max into allowed;
 return allowed;
end $$;

create function public.revoke_recovery_codes() returns void language plpgsql
security definer set search_path=pg_catalog,public,pg_temp as $$
declare p uuid:=me();
begin
 if p is null or (exists(select 1 from memberships where profile_id=p and role='founder')
    and coalesce(auth.jwt()->>'aal','')<>'aal2') then raise exception 'not allowed'; end if;
 perform 1 from profiles where id=p for update;
 update recovery_codes set used_at=now() where profile_id=p and used_at is null;
end $$;
create or replace function public.new_recovery_codes() returns setof text language plpgsql
security definer set search_path=pg_catalog,public,pg_temp as $$
declare code text;
begin
 perform revoke_recovery_codes();
 for i in 1..8 loop
   code:=replace(gen_random_uuid()::text,'-','');
   insert into recovery_codes values(h(code),me());
   return next code;
 end loop;
end $$;
revoke execute on function public.revoke_recovery_codes() from public, anon, service_role;
grant execute on function public.revoke_recovery_codes() to authenticated;
insert into public.schema_migrations(version) values(8);
commit;
