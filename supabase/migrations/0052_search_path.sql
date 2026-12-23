begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,51))
 then raise exception 'Migration order error before 0052'; end if;
end $$;

-- Settings only. No body, signature, grant or row changes. Without an explicit
-- trailing pg_temp, PostgreSQL searches temporary tables before public.
-- Trigger functions and helpers from 0001-0006 that had no setting.
alter function public.forbid_change() set search_path=pg_catalog,public,pg_temp;
alter function public.guard_founder() set search_path=pg_catalog,public,pg_temp;
alter function public.guard_precision() set search_path=pg_catalog,public,pg_temp;
alter function public.guard_config() set search_path=pg_catalog,public,pg_temp;
alter function public.check_config() set search_path=pg_catalog,public,pg_temp;
alter function public.h(text) set search_path=pg_catalog,public,pg_temp;
-- Functions that were pinned to public alone.
alter function public.need_founder(uuid) set search_path=pg_catalog,public,pg_temp;
alter function public.apply_ledger() set search_path=pg_catalog,public,pg_temp;
alter function public.me() set search_path=pg_catalog,public,pg_temp;
alter function public.is_active(uuid) set search_path=pg_catalog,public,pg_temp;
alter function public.is_founder(uuid) set search_path=pg_catalog,public,pg_temp;
alter function public.founder_mfa(uuid) set search_path=pg_catalog,public,pg_temp;
alter function public.guard_active() set search_path=pg_catalog,public,pg_temp;
alter function public.transfer(uuid,uuid,uuid,numeric,uuid) set search_path=pg_catalog,public,pg_temp;
alter function public.set_membership(uuid,uuid,text,text) set search_path=pg_catalog,public,pg_temp;
alter function public.bootstrap_founder(uuid,uuid) set search_path=pg_catalog,public,pg_temp;
alter function public.rollback_config(uuid,integer,integer) set search_path=pg_catalog,public,pg_temp;
alter function public.register_profile(uuid,uuid,text,text,text,text) set search_path=pg_catalog,public,pg_temp;
alter function public.complete_registration(uuid,text,text,text) set search_path=pg_catalog,public,pg_temp;
alter function public.orphan_auth_users() set search_path=pg_catalog,public,pg_temp;
alter function public.admit(uuid,uuid,text) set search_path=pg_catalog,public,pg_temp;
alter function public.join_community(uuid,text) set search_path=pg_catalog,public,pg_temp;
alter function public.create_invite(uuid,integer,timestamptz,boolean) set search_path=pg_catalog,public,pg_temp;
alter function public.list_invites(uuid) set search_path=pg_catalog,public,pg_temp;
alter function public.revoke_invite(uuid,uuid) set search_path=pg_catalog,public,pg_temp;
alter function public.revoke_sessions(uuid) set search_path=pg_catalog,public,pg_temp;
alter function public.mark_welcomed(uuid) set search_path=pg_catalog,public,pg_temp;

insert into public.schema_migrations(version) values(52);
commit;
