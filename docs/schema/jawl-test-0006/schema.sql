-- JAwL-Test structure at migration 0006, before the upgrade. No rows. See README.md.



SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE OR REPLACE FUNCTION "public"."admit"("c" "uuid", "p" "uuid", "invite" "text") RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare mode text; need boolean; s text := 'pending'; begin
 select coalesce((select data->>'registration_mode' from config_versions where community_id=c and state='published'),'approval') into mode;
 if mode='closed' then raise exception 'registration closed'; end if;
 if mode in ('invite','invite_open') then
  update invites set uses_left=uses_left-1 where hash=h(invite) and community_id=c and uses_left>0 and revoked_at is null and (expires_at is null or expires_at>now()) returning requires_approval into need;
  if not found then raise exception 'invalid invitation'; end if;
  if not coalesce(need,mode='invite') then s:='active'; end if;
 elsif mode='open' then s:='active'; end if;
 insert into memberships(community_id,profile_id,status) values(c,p,s); return s; end $$;


ALTER FUNCTION "public"."admit"("c" "uuid", "p" "uuid", "invite" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."apply_ledger"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare a assets; p uuid; begin
 select * into strict a from assets where id=new.asset_id and community_id=new.community_id for share;
 if new.amount<>round(new.amount,a.precision) then raise exception 'too many decimals'; end if;
 if (new.type='reward' and (new.from_profile is not null or new.to_profile is null)) or
    (new.type='transfer' and (new.from_profile is null or new.to_profile is null or not a.transferable)) then raise exception 'invalid entry'; end if;
 foreach p in array array_remove(array[new.from_profile,new.to_profile],null) loop
  perform 1 from memberships where community_id=new.community_id and profile_id=p and status='active' for share;
  if not found then raise exception 'not an active member of this community'; end if;
  insert into balances values(new.community_id,new.asset_id,p,0) on conflict do nothing;
 end loop;
 perform 1 from balances where asset_id=new.asset_id and profile_id in (new.from_profile,new.to_profile) order by profile_id for update;
 if new.from_profile is not null then
  update balances set balance=balance-new.amount where asset_id=new.asset_id and profile_id=new.from_profile and balance>=new.amount;
  if not found then raise exception 'insufficient balance'; end if; end if;
 update balances set balance=balance+new.amount where asset_id=new.asset_id and profile_id=new.to_profile;
 return new; end $$;


ALTER FUNCTION "public"."apply_ledger"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."bootstrap_founder"("c" "uuid", "auth_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare p uuid; begin
 if exists(select 1 from memberships where community_id=c and role='founder') then raise exception 'founder already exists'; end if;
 select id into strict p from profiles where auth_user_id=auth_id;
 insert into memberships values(c,p,'active','founder') on conflict(community_id,profile_id) do update set status='active', role='founder';
 insert into audit_log(community_id,actor,operation,entity) values(c,p,'bootstrap_founder',p::text); end $$;


ALTER FUNCTION "public"."bootstrap_founder"("c" "uuid", "auth_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_config"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$ declare d jsonb := new.data; begin
 if coalesce(d->>'registration_mode','approval') not in ('approval','open','invite','invite_open','closed')
  or jsonb_typeof(coalesce(d->'public','{}'))<>'object' or jsonb_typeof(coalesce(d->'members','{}'))<>'object'
  or jsonb_typeof(coalesce(d->'methods','{}'))<>'object'
  or exists(select 1 from jsonb_each(coalesce(d->'methods','{}')) e where e.key not in ('username','email','google') or jsonb_typeof(e.value)<>'boolean')
 then raise exception 'invalid configuration'; end if; return new; end $$;


ALTER FUNCTION "public"."check_config"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."complete_registration"("c" "uuid", "uname" "text", "dname" "text", "invite" "text" DEFAULT NULL::"text") RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare u auth.users; prov text := auth.jwt()->'app_metadata'->>'provider'; begin
 select * into strict u from auth.users where id=auth.uid();
 if u.email_confirmed_at is null or u.email like '%@users.jawl.invalid' or prov not in ('email','google') or prov is null then raise exception 'not eligible'; end if;
 return register_profile(c,u.id,uname,dname,invite,prov); end $$;


ALTER FUNCTION "public"."complete_registration"("c" "uuid", "uname" "text", "dname" "text", "invite" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_invite"("c" "uuid", "n" integer DEFAULT 1, "expires" timestamp with time zone DEFAULT NULL::timestamp with time zone, "needs_approval" boolean DEFAULT NULL::boolean) RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare code text := replace(gen_random_uuid()::text,'-',''); begin
 perform need_founder(c); if n<1 then raise exception 'uses must be positive'; end if;
 insert into invites(hash,community_id,expires_at,uses_left,requires_approval) values(h(code),c,expires,n,needs_approval);
 insert into audit_log(community_id,actor,operation,entity) values(c,me(),'create_invite',n::text); return code; end $$;


ALTER FUNCTION "public"."create_invite"("c" "uuid", "n" integer, "expires" timestamp with time zone, "needs_approval" boolean) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."forbid_change"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$ begin raise exception '% is append-only', tg_table_name; end $$;


ALTER FUNCTION "public"."forbid_change"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."founder_mfa"("c" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$select is_founder(c) and coalesce(auth.jwt()->>'aal','')='aal2'$$;


ALTER FUNCTION "public"."founder_mfa"("c" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."guard_active"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$ begin
 perform 1 from assets a join branches b on b.id=a.branch_id where a.id=new.asset_id and a.status='active' and b.status='active' for share;
 if not found then raise exception 'asset or branch disabled'; end if; return new; end $$;


ALTER FUNCTION "public"."guard_active"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."guard_config"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$ begin
 if tg_op='UPDATE' then
  if old.state='draft' then return new; end if;
  if old.state='published' and new.state='retired' and to_jsonb(new)-'state'=to_jsonb(old)-'state' then return new; end if;
 elsif old.state='draft' then return old; end if;
 raise exception 'published history is immutable'; end $$;


ALTER FUNCTION "public"."guard_config"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."guard_founder"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    IF OLD.role = 'founder' THEN
        IF TG_OP = 'DELETE' THEN
            RAISE EXCEPTION 'founder membership is protected';
        END IF;

        IF (to_jsonb(NEW) - 'welcomed_at')
            IS DISTINCT FROM
           (to_jsonb(OLD) - 'welcomed_at') THEN
            RAISE EXCEPTION 'founder membership is protected';
        END IF;
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."guard_founder"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."guard_precision"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$ begin
 if new.precision<>old.precision and exists(select 1 from ledger where asset_id=old.id) then raise exception 'precision is fixed once used'; end if;
 return new; end $$;


ALTER FUNCTION "public"."guard_precision"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."h"("t" "text") RETURNS "bytea"
    LANGUAGE "sql" IMMUTABLE
    AS $$select sha256(convert_to(t,'UTF8'))$$;


ALTER FUNCTION "public"."h"("t" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_active"("c" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$select exists(select 1 from memberships where community_id=c and profile_id=me() and status='active')$$;


ALTER FUNCTION "public"."is_active"("c" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_founder"("c" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$select exists(select 1 from memberships where community_id=c and profile_id=me() and status='active' and role='founder')$$;


ALTER FUNCTION "public"."is_founder"("c" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."join_community"("c" "uuid", "invite" "text" DEFAULT NULL::"text") RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$ begin
 if me() is null then raise exception 'not allowed'; end if; return admit(c,me(),invite); end $$;


ALTER FUNCTION "public"."join_community"("c" "uuid", "invite" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."list_invites"("c" "uuid") RETURNS TABLE("id" "uuid", "uses_left" integer, "expires_at" timestamp with time zone, "requires_approval" boolean, "revoked_at" timestamp with time zone)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$ begin
 perform need_founder(c); return query select i.id,i.uses_left,i.expires_at,i.requires_approval,i.revoked_at from invites i where i.community_id=c; end $$;


ALTER FUNCTION "public"."list_invites"("c" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."mark_welcomed"("c" "uuid") RETURNS "void"
    LANGUAGE "sql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$update memberships set welcomed_at=now() where community_id=c and profile_id=me() and status='active' and welcomed_at is null$$;


ALTER FUNCTION "public"."mark_welcomed"("c" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."me"() RETURNS "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
 select id from profiles where auth_user_id=auth.uid()
 and exists(select 1 from auth.sessions s where s.id=(auth.jwt()->>'session_id')::uuid and s.user_id=auth.uid())$$;


ALTER FUNCTION "public"."me"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."need_founder"("c" "uuid") RETURNS "void"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$ begin
 if not is_founder(c) or coalesce(auth.jwt()->>'aal','')<>'aal2' then raise exception 'founder with MFA required'; end if; end $$;


ALTER FUNCTION "public"."need_founder"("c" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."new_recovery_codes"() RETURNS SETOF "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare code text; begin
 if me() is null or (exists(select 1 from memberships where profile_id=me() and role='founder') and coalesce(auth.jwt()->>'aal','')<>'aal2') then raise exception 'not allowed'; end if;
 delete from recovery_codes where profile_id=me();
 for i in 1..8 loop code:=replace(gen_random_uuid()::text,'-',''); insert into recovery_codes values(h(code),me()); return next code; end loop; end $$;


ALTER FUNCTION "public"."new_recovery_codes"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."orphan_auth_users"() RETURNS SETOF "uuid"
    LANGUAGE "sql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
 select id from auth.users u where email like '%@users.jawl.invalid' and created_at<now()-interval '1 hour' and not exists(select 1 from profiles where auth_user_id=u.id)$$;


ALTER FUNCTION "public"."orphan_auth_users"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."publish_config"("c" "uuid", "new_data" "jsonb", "expected_version" integer, "why" "text" DEFAULT NULL::"text") RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare v int; cur int; begin
 perform need_founder(c); perform 1 from communities where id=c for update;
 select coalesce(max(version),0) into cur from config_versions where community_id=c;
 if cur<>expected_version then raise exception 'configuration changed, reload'; end if;
 if jsonb_typeof(new_data) is distinct from 'object' or coalesce(new_data->>'registration_mode','approval') not in ('approval','open','invite','invite_open','closed') then raise exception 'invalid configuration'; end if;
 update config_versions set state='retired' where community_id=c and state='published';
 v:=cur+1;
 insert into config_versions(community_id,version,state,data,effective_at,created_by) values(c,v,'published',new_data,now(),me());
 insert into audit_log(community_id,actor,operation,entity,new_value,reason) values(c,me(),'publish_config',v::text,new_data,why);
 return v; end $$;


ALTER FUNCTION "public"."publish_config"("c" "uuid", "new_data" "jsonb", "expected_version" integer, "why" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."rate_ok"("k" "text", "max" integer, "secs" integer) RETURNS boolean
    LANGUAGE "sql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
 insert into rate_hits values(k,floor(extract(epoch from now())/secs),1)
 on conflict(key,bucket) do update set n=rate_hits.n+1 returning n<=max$$;


ALTER FUNCTION "public"."rate_ok"("k" "text", "max" integer, "secs" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."read_config"("c" "uuid") RETURNS "jsonb"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
 select jsonb_build_object('version',version,'registration_mode',coalesce(data->>'registration_mode','approval'),
  'methods',coalesce(data->'methods','{"username":true}'),'public',coalesce(data->'public','{}'),
  'members',case when is_active(c) then data->'members' end)
 from config_versions where community_id=c and state='published'$$;


ALTER FUNCTION "public"."read_config"("c" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."recover_founder"("c" "uuid", "new_auth" "uuid", "why" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare p uuid; old uuid; begin
 select pr.id,pr.auth_user_id into strict p,old from memberships m join profiles pr on pr.id=m.profile_id where m.community_id=c and m.role='founder';
 update profiles set auth_user_id=new_auth where id=p;
 delete from auth.sessions where user_id=old; delete from recovery_codes where profile_id=p;
 insert into audit_log(community_id,actor,operation,entity,reason) values(c,p,'recover_founder',new_auth::text,why); end $$;


ALTER FUNCTION "public"."recover_founder"("c" "uuid", "new_auth" "uuid", "why" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."register_profile"("c" "uuid", "auth_id" "uuid", "uname" "text", "dname" "text", "invite" "text" DEFAULT NULL::"text", "method" "text" DEFAULT 'username'::"text") RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $_$
declare d jsonb; p uuid; begin
 select data into d from config_versions where community_id=c and state='published';
 if not coalesce((d->'methods'->>method)::boolean, method='username') then raise exception 'method disabled'; end if;
 if uname !~ '^[A-Za-z0-9_]{3,30}$' then raise exception 'invalid username'; end if;
 insert into profiles(auth_user_id,username,display_name) values(auth_id,lower(uname),dname) returning id into p;
 return admit(c,p,invite); end $_$;


ALTER FUNCTION "public"."register_profile"("c" "uuid", "auth_id" "uuid", "uname" "text", "dname" "text", "invite" "text", "method" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."revoke_invite"("c" "uuid", "invite_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$ begin
 perform need_founder(c); update invites i set revoked_at=now() where i.id=invite_id and i.community_id=c;
 insert into audit_log(community_id,actor,operation,entity) values(c,me(),'revoke_invite',invite_id::text); end $$;


ALTER FUNCTION "public"."revoke_invite"("c" "uuid", "invite_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."revoke_sessions"("u" "uuid") RETURNS "void"
    LANGUAGE "sql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$delete from auth.sessions where user_id=u$$;


ALTER FUNCTION "public"."revoke_sessions"("u" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."rls_auto_enable"() RETURNS "event_trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'pg_catalog'
    AS $$
DECLARE
  cmd record;
  tbl name;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        SELECT c.relname INTO tbl FROM pg_catalog.pg_class c WHERE c.oid = cmd.objid;
        EXECUTE format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$$;


ALTER FUNCTION "public"."rls_auto_enable"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."rollback_config"("c" "uuid", "to_version" integer, "expected_version" integer) RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare d jsonb; begin
 perform need_founder(c);
 select data into strict d from config_versions where community_id=c and version=to_version and state<>'draft';
 return publish_config(c,d,expected_version,'rollback to '||to_version); end $$;


ALTER FUNCTION "public"."rollback_config"("c" "uuid", "to_version" integer, "expected_version" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_membership"("c" "uuid", "p" "uuid", "s" "text", "why" "text" DEFAULT NULL::"text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare was text; begin
 perform need_founder(c);
 select status into strict was from memberships where community_id=c and profile_id=p for update;
 update memberships set status=s where community_id=c and profile_id=p;
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value,reason) values(c,me(),'membership',p::text,to_jsonb(was),to_jsonb(s),why); end $$;


ALTER FUNCTION "public"."set_membership"("c" "uuid", "p" "uuid", "s" "text", "why" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."transfer"("c" "uuid", "a" "uuid", "recipient" "uuid", "amt" numeric, "request_id" "uuid") RETURNS bigint
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare k text := 'transfer:'||me()||':'||request_id; r bigint; begin
 if not coalesce(is_active(c),false) then raise exception 'not allowed'; end if;
 insert into ledger(community_id,asset_id,type,from_profile,to_profile,amount,event_key,authorized_by)
 values(c,a,'transfer',me(),recipient,amt,k,me()) on conflict(event_key) do nothing returning id into r;
 if r is null then select id into strict r from ledger where event_key=k and community_id=c and asset_id=a and to_profile=recipient and amount=amt; end if;
 return r; end $$;


ALTER FUNCTION "public"."transfer"("c" "uuid", "a" "uuid", "recipient" "uuid", "amt" numeric, "request_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."use_recovery_code"("uname" "text", "code" "text") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare a uuid; begin
 update recovery_codes r set used_at=now() from profiles p where r.profile_id=p.id and p.username=lower(uname) and r.hash=h(code) and r.used_at is null returning p.auth_user_id into a;
 if a is not null then delete from auth.sessions where user_id=a; end if;
 return a; end $$;


ALTER FUNCTION "public"."use_recovery_code"("uname" "text", "code" "text") OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."assets" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "community_id" "uuid" NOT NULL,
    "branch_id" "uuid" NOT NULL,
    "symbol" "text" NOT NULL,
    "precision" integer DEFAULT 3 NOT NULL,
    "transferable" boolean NOT NULL,
    "redeemable" boolean DEFAULT false NOT NULL,
    "governance_eligible" boolean NOT NULL,
    "status" "text" DEFAULT 'active'::"text" NOT NULL,
    CONSTRAINT "assets_precision_check" CHECK ((("precision" >= 0) AND ("precision" <= 6))),
    CONSTRAINT "assets_redeemable_check" CHECK ((NOT "redeemable")),
    CONSTRAINT "assets_status_check" CHECK (("status" = ANY (ARRAY['active'::"text", 'disabled'::"text"])))
);


ALTER TABLE "public"."assets" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."audit_log" (
    "id" bigint NOT NULL,
    "community_id" "uuid",
    "actor" "uuid",
    "operation" "text" NOT NULL,
    "entity" "text" NOT NULL,
    "old_value" "jsonb",
    "new_value" "jsonb",
    "reason" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."audit_log" OWNER TO "postgres";


ALTER TABLE "public"."audit_log" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."audit_log_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."balances" (
    "community_id" "uuid",
    "asset_id" "uuid" NOT NULL,
    "profile_id" "uuid" NOT NULL,
    "balance" numeric DEFAULT 0 NOT NULL,
    CONSTRAINT "balances_balance_check" CHECK (("balance" >= (0)::numeric))
);


ALTER TABLE "public"."balances" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."branches" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "community_id" "uuid" NOT NULL,
    "key" "text" NOT NULL,
    "type" "text" NOT NULL,
    "status" "text" DEFAULT 'disabled'::"text" NOT NULL,
    "capabilities" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "version" integer DEFAULT 1 NOT NULL,
    CONSTRAINT "branches_status_check" CHECK (("status" = ANY (ARRAY['active'::"text", 'disabled'::"text"])))
);


ALTER TABLE "public"."branches" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."communities" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "slug" "text" NOT NULL,
    "name" "text" NOT NULL,
    "status" "text" DEFAULT 'active'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."communities" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."community_roles" (
    "community_id" "uuid" NOT NULL,
    "key" "text" NOT NULL,
    "permissions" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "criteria" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "active" boolean DEFAULT false NOT NULL
);


ALTER TABLE "public"."community_roles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."config_versions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "community_id" "uuid" NOT NULL,
    "version" integer NOT NULL,
    "state" "text" NOT NULL,
    "data" "jsonb" NOT NULL,
    "effective_at" timestamp with time zone,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "config_versions_state_check" CHECK (("state" = ANY (ARRAY['draft'::"text", 'published'::"text", 'retired'::"text"])))
);


ALTER TABLE "public"."config_versions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."invites" (
    "hash" "bytea" NOT NULL,
    "community_id" "uuid" NOT NULL,
    "expires_at" timestamp with time zone,
    "uses_left" integer NOT NULL,
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "requires_approval" boolean,
    "revoked_at" timestamp with time zone,
    CONSTRAINT "invites_uses_left_check" CHECK (("uses_left" >= 0))
);


ALTER TABLE "public"."invites" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ledger" (
    "id" bigint NOT NULL,
    "community_id" "uuid" NOT NULL,
    "asset_id" "uuid" NOT NULL,
    "type" "text" NOT NULL,
    "from_profile" "uuid",
    "to_profile" "uuid",
    "amount" numeric NOT NULL,
    "event_key" "text" NOT NULL,
    "policy_version" integer,
    "authorized_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "ledger_amount_check" CHECK (("amount" > (0)::numeric)),
    CONSTRAINT "ledger_check" CHECK ((("from_profile" IS NOT NULL) OR ("to_profile" IS NOT NULL))),
    CONSTRAINT "ledger_check1" CHECK (("from_profile" IS DISTINCT FROM "to_profile")),
    CONSTRAINT "ledger_type_check" CHECK (("type" = ANY (ARRAY['reward'::"text", 'transfer'::"text", 'correction'::"text"])))
);


ALTER TABLE "public"."ledger" OWNER TO "postgres";


ALTER TABLE "public"."ledger" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."ledger_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."memberships" (
    "community_id" "uuid" NOT NULL,
    "profile_id" "uuid" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "role" "text" DEFAULT 'member'::"text" NOT NULL,
    "welcomed_at" timestamp with time zone,
    CONSTRAINT "memberships_role_check" CHECK (("role" = ANY (ARRAY['member'::"text", 'founder'::"text"]))),
    CONSTRAINT "memberships_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'active'::"text", 'rejected'::"text", 'suspended'::"text"])))
);


ALTER TABLE "public"."memberships" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "auth_user_id" "uuid",
    "username" "text" NOT NULL,
    "display_name" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."profiles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."rate_hits" (
    "key" "text" NOT NULL,
    "bucket" bigint NOT NULL,
    "n" integer NOT NULL
);


ALTER TABLE "public"."rate_hits" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."recovery_codes" (
    "hash" "bytea" NOT NULL,
    "profile_id" "uuid" NOT NULL,
    "used_at" timestamp with time zone
);


ALTER TABLE "public"."recovery_codes" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."schema_migrations" (
    "version" integer NOT NULL,
    "applied_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."schema_migrations" OWNER TO "postgres";


ALTER TABLE ONLY "public"."assets"
    ADD CONSTRAINT "assets_community_id_symbol_key" UNIQUE ("community_id", "symbol");



ALTER TABLE ONLY "public"."assets"
    ADD CONSTRAINT "assets_id_community_id_key" UNIQUE ("id", "community_id");



ALTER TABLE ONLY "public"."assets"
    ADD CONSTRAINT "assets_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."audit_log"
    ADD CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."balances"
    ADD CONSTRAINT "balances_pkey" PRIMARY KEY ("asset_id", "profile_id");



ALTER TABLE ONLY "public"."branches"
    ADD CONSTRAINT "branches_community_id_key_key" UNIQUE ("community_id", "key");



ALTER TABLE ONLY "public"."branches"
    ADD CONSTRAINT "branches_id_community_id_key" UNIQUE ("id", "community_id");



ALTER TABLE ONLY "public"."branches"
    ADD CONSTRAINT "branches_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."communities"
    ADD CONSTRAINT "communities_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."communities"
    ADD CONSTRAINT "communities_slug_key" UNIQUE ("slug");



ALTER TABLE ONLY "public"."community_roles"
    ADD CONSTRAINT "community_roles_pkey" PRIMARY KEY ("community_id", "key");



ALTER TABLE ONLY "public"."config_versions"
    ADD CONSTRAINT "config_versions_community_id_version_key" UNIQUE ("community_id", "version");



ALTER TABLE ONLY "public"."config_versions"
    ADD CONSTRAINT "config_versions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."invites"
    ADD CONSTRAINT "invites_id_key" UNIQUE ("id");



ALTER TABLE ONLY "public"."invites"
    ADD CONSTRAINT "invites_pkey" PRIMARY KEY ("hash");



ALTER TABLE ONLY "public"."ledger"
    ADD CONSTRAINT "ledger_event_key_key" UNIQUE ("event_key");



ALTER TABLE ONLY "public"."ledger"
    ADD CONSTRAINT "ledger_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."memberships"
    ADD CONSTRAINT "memberships_pkey" PRIMARY KEY ("community_id", "profile_id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_auth_user_id_key" UNIQUE ("auth_user_id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."rate_hits"
    ADD CONSTRAINT "rate_hits_pkey" PRIMARY KEY ("key", "bucket");



ALTER TABLE ONLY "public"."recovery_codes"
    ADD CONSTRAINT "recovery_codes_pkey" PRIMARY KEY ("hash");



ALTER TABLE ONLY "public"."schema_migrations"
    ADD CONSTRAINT "schema_migrations_pkey" PRIMARY KEY ("version");



CREATE UNIQUE INDEX "one_founder_per_community" ON "public"."memberships" USING "btree" ("community_id") WHERE ("role" = 'founder'::"text");



CREATE UNIQUE INDEX "one_published" ON "public"."config_versions" USING "btree" ("community_id") WHERE ("state" = 'published'::"text");



CREATE UNIQUE INDEX "profiles_lower_idx" ON "public"."profiles" USING "btree" ("lower"("username"));



CREATE OR REPLACE TRIGGER "asset_precision" BEFORE UPDATE ON "public"."assets" FOR EACH ROW EXECUTE FUNCTION "public"."guard_precision"();



CREATE OR REPLACE TRIGGER "audit_immutable" BEFORE DELETE OR UPDATE OR TRUNCATE ON "public"."audit_log" FOR EACH STATEMENT EXECUTE FUNCTION "public"."forbid_change"();



CREATE OR REPLACE TRIGGER "config_check" BEFORE INSERT ON "public"."config_versions" FOR EACH ROW EXECUTE FUNCTION "public"."check_config"();



CREATE OR REPLACE TRIGGER "config_guard" BEFORE DELETE OR UPDATE ON "public"."config_versions" FOR EACH ROW EXECUTE FUNCTION "public"."guard_config"();



CREATE OR REPLACE TRIGGER "founder_guard" BEFORE DELETE OR UPDATE ON "public"."memberships" FOR EACH ROW EXECUTE FUNCTION "public"."guard_founder"();



CREATE OR REPLACE TRIGGER "ledger_active" BEFORE INSERT ON "public"."ledger" FOR EACH ROW EXECUTE FUNCTION "public"."guard_active"();



CREATE OR REPLACE TRIGGER "ledger_apply" AFTER INSERT ON "public"."ledger" FOR EACH ROW EXECUTE FUNCTION "public"."apply_ledger"();



CREATE OR REPLACE TRIGGER "ledger_immutable" BEFORE DELETE OR UPDATE OR TRUNCATE ON "public"."ledger" FOR EACH STATEMENT EXECUTE FUNCTION "public"."forbid_change"();



ALTER TABLE ONLY "public"."assets"
    ADD CONSTRAINT "assets_branch_id_community_id_fkey" FOREIGN KEY ("branch_id", "community_id") REFERENCES "public"."branches"("id", "community_id");



ALTER TABLE ONLY "public"."audit_log"
    ADD CONSTRAINT "audit_log_actor_fkey" FOREIGN KEY ("actor") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."audit_log"
    ADD CONSTRAINT "audit_log_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "public"."communities"("id");



ALTER TABLE ONLY "public"."balances"
    ADD CONSTRAINT "balances_asset_id_community_id_fkey" FOREIGN KEY ("asset_id", "community_id") REFERENCES "public"."assets"("id", "community_id");



ALTER TABLE ONLY "public"."balances"
    ADD CONSTRAINT "balances_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."branches"
    ADD CONSTRAINT "branches_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "public"."communities"("id");



ALTER TABLE ONLY "public"."community_roles"
    ADD CONSTRAINT "community_roles_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "public"."communities"("id");



ALTER TABLE ONLY "public"."config_versions"
    ADD CONSTRAINT "config_versions_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "public"."communities"("id");



ALTER TABLE ONLY "public"."config_versions"
    ADD CONSTRAINT "config_versions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."invites"
    ADD CONSTRAINT "invites_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "public"."communities"("id");



ALTER TABLE ONLY "public"."ledger"
    ADD CONSTRAINT "ledger_asset_id_community_id_fkey" FOREIGN KEY ("asset_id", "community_id") REFERENCES "public"."assets"("id", "community_id");



ALTER TABLE ONLY "public"."ledger"
    ADD CONSTRAINT "ledger_authorized_by_fkey" FOREIGN KEY ("authorized_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."ledger"
    ADD CONSTRAINT "ledger_from_profile_fkey" FOREIGN KEY ("from_profile") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."ledger"
    ADD CONSTRAINT "ledger_to_profile_fkey" FOREIGN KEY ("to_profile") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."memberships"
    ADD CONSTRAINT "memberships_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "public"."communities"("id");



ALTER TABLE ONLY "public"."memberships"
    ADD CONSTRAINT "memberships_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_auth_user_id_fkey" FOREIGN KEY ("auth_user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."recovery_codes"
    ADD CONSTRAINT "recovery_codes_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id");



ALTER TABLE "public"."assets" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."audit_log" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."balances" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."branches" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."communities" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."community_roles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."config_versions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."invites" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."ledger" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."memberships" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "r" ON "public"."assets" FOR SELECT USING ("public"."is_active"("community_id"));



CREATE POLICY "r" ON "public"."audit_log" FOR SELECT USING ("public"."founder_mfa"("community_id"));



CREATE POLICY "r" ON "public"."balances" FOR SELECT USING (((("profile_id" = "public"."me"()) AND "public"."is_active"("community_id")) OR "public"."founder_mfa"("community_id")));



CREATE POLICY "r" ON "public"."branches" FOR SELECT USING ("public"."is_active"("community_id"));



CREATE POLICY "r" ON "public"."communities" FOR SELECT USING ("public"."is_active"("id"));



CREATE POLICY "r" ON "public"."community_roles" FOR SELECT USING ("public"."founder_mfa"("community_id"));



CREATE POLICY "r" ON "public"."config_versions" FOR SELECT USING ("public"."founder_mfa"("community_id"));



CREATE POLICY "r" ON "public"."ledger" FOR SELECT USING ((((("public"."me"() = "from_profile") OR ("public"."me"() = "to_profile")) AND "public"."is_active"("community_id")) OR "public"."founder_mfa"("community_id")));



CREATE POLICY "r" ON "public"."memberships" FOR SELECT USING ((("profile_id" = "public"."me"()) OR "public"."founder_mfa"("community_id")));



CREATE POLICY "r" ON "public"."profiles" FOR SELECT USING ((("id" = "public"."me"()) OR (EXISTS ( SELECT 1
   FROM "public"."memberships" "m"
  WHERE (("m"."profile_id" = "profiles"."id") AND "public"."founder_mfa"("m"."community_id"))))));



ALTER TABLE "public"."rate_hits" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."recovery_codes" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."schema_migrations" ENABLE ROW LEVEL SECURITY;




ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";






















































































































































REVOKE ALL ON FUNCTION "public"."admit"("c" "uuid", "p" "uuid", "invite" "text") FROM PUBLIC;



REVOKE ALL ON FUNCTION "public"."apply_ledger"() FROM PUBLIC;



REVOKE ALL ON FUNCTION "public"."bootstrap_founder"("c" "uuid", "auth_id" "uuid") FROM PUBLIC;



REVOKE ALL ON FUNCTION "public"."check_config"() FROM PUBLIC;



REVOKE ALL ON FUNCTION "public"."complete_registration"("c" "uuid", "uname" "text", "dname" "text", "invite" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."complete_registration"("c" "uuid", "uname" "text", "dname" "text", "invite" "text") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."create_invite"("c" "uuid", "n" integer, "expires" timestamp with time zone, "needs_approval" boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."create_invite"("c" "uuid", "n" integer, "expires" timestamp with time zone, "needs_approval" boolean) TO "authenticated";



REVOKE ALL ON FUNCTION "public"."forbid_change"() FROM PUBLIC;



REVOKE ALL ON FUNCTION "public"."founder_mfa"("c" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."founder_mfa"("c" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."guard_active"() FROM PUBLIC;



REVOKE ALL ON FUNCTION "public"."guard_config"() FROM PUBLIC;



REVOKE ALL ON FUNCTION "public"."guard_founder"() FROM PUBLIC;



REVOKE ALL ON FUNCTION "public"."guard_precision"() FROM PUBLIC;



REVOKE ALL ON FUNCTION "public"."h"("t" "text") FROM PUBLIC;



REVOKE ALL ON FUNCTION "public"."is_active"("c" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."is_active"("c" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."is_founder"("c" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."is_founder"("c" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."join_community"("c" "uuid", "invite" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."join_community"("c" "uuid", "invite" "text") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."list_invites"("c" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."list_invites"("c" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."mark_welcomed"("c" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."mark_welcomed"("c" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."me"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."me"() TO "authenticated";



REVOKE ALL ON FUNCTION "public"."need_founder"("c" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."need_founder"("c" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."new_recovery_codes"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."new_recovery_codes"() TO "authenticated";



REVOKE ALL ON FUNCTION "public"."orphan_auth_users"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."orphan_auth_users"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."publish_config"("c" "uuid", "new_data" "jsonb", "expected_version" integer, "why" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."publish_config"("c" "uuid", "new_data" "jsonb", "expected_version" integer, "why" "text") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."rate_ok"("k" "text", "max" integer, "secs" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."rate_ok"("k" "text", "max" integer, "secs" integer) TO "service_role";



REVOKE ALL ON FUNCTION "public"."read_config"("c" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."read_config"("c" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."read_config"("c" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."recover_founder"("c" "uuid", "new_auth" "uuid", "why" "text") FROM PUBLIC;



REVOKE ALL ON FUNCTION "public"."register_profile"("c" "uuid", "auth_id" "uuid", "uname" "text", "dname" "text", "invite" "text", "method" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."register_profile"("c" "uuid", "auth_id" "uuid", "uname" "text", "dname" "text", "invite" "text", "method" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."revoke_invite"("c" "uuid", "invite_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."revoke_invite"("c" "uuid", "invite_id" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."revoke_sessions"("u" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."revoke_sessions"("u" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."rls_auto_enable"() FROM PUBLIC;



REVOKE ALL ON FUNCTION "public"."rollback_config"("c" "uuid", "to_version" integer, "expected_version" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."rollback_config"("c" "uuid", "to_version" integer, "expected_version" integer) TO "authenticated";



REVOKE ALL ON FUNCTION "public"."set_membership"("c" "uuid", "p" "uuid", "s" "text", "why" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."set_membership"("c" "uuid", "p" "uuid", "s" "text", "why" "text") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."transfer"("c" "uuid", "a" "uuid", "recipient" "uuid", "amt" numeric, "request_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."transfer"("c" "uuid", "a" "uuid", "recipient" "uuid", "amt" numeric, "request_id" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."use_recovery_code"("uname" "text", "code" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."use_recovery_code"("uname" "text", "code" "text") TO "service_role";


















GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."assets" TO "service_role";
GRANT SELECT ON TABLE "public"."assets" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."audit_log" TO "service_role";
GRANT SELECT ON TABLE "public"."audit_log" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."balances" TO "service_role";
GRANT SELECT ON TABLE "public"."balances" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."branches" TO "service_role";
GRANT SELECT ON TABLE "public"."branches" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."communities" TO "service_role";
GRANT SELECT ON TABLE "public"."communities" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."community_roles" TO "service_role";
GRANT SELECT ON TABLE "public"."community_roles" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."config_versions" TO "service_role";
GRANT SELECT ON TABLE "public"."config_versions" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."invites" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."ledger" TO "service_role";
GRANT SELECT ON TABLE "public"."ledger" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."memberships" TO "service_role";
GRANT SELECT ON TABLE "public"."memberships" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."profiles" TO "service_role";
GRANT SELECT ON TABLE "public"."profiles" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."rate_hits" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."recovery_codes" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."schema_migrations" TO "service_role";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "service_role";




































-- Added by hand: supabase db dump leaves out event triggers.
create event trigger ensure_rls on ddl_command_end
  when tag in ('CREATE TABLE','CREATE TABLE AS','SELECT INTO')
  execute function public.rls_auto_enable();
