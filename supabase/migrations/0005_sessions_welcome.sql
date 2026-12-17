begin;
-- a revoked session loses database access at once, even while its access token is unexpired
create or replace function me() returns uuid language sql stable security definer set search_path=public as $$
 select id from profiles where auth_user_id=auth.uid()
 and exists(select 1 from auth.sessions s where s.id=(auth.jwt()->>'session_id')::uuid and s.user_id=auth.uid())$$;
create function revoke_sessions(u uuid) returns void language sql security definer set search_path=public as $$delete from auth.sessions where user_id=u$$;
alter table memberships add welcomed_at timestamptz;
create function mark_welcomed(c uuid) returns void language sql security definer set search_path=public as
 $$update memberships set welcomed_at=now() where community_id=c and profile_id=me() and status='active' and welcomed_at is null$$;
revoke execute on function revoke_sessions(uuid),mark_welcomed(uuid) from public, anon, authenticated;
grant execute on function revoke_sessions(uuid) to service_role;
grant execute on function mark_welcomed(uuid) to authenticated;
insert into schema_migrations values(5);
commit;
