-- minimal stand-in for Supabase, local tests only
do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists(select 1 from pg_roles where rolname=r) then execute 'create role '||r; end if; end loop; end $$;
create schema auth; create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz, created_at timestamptz default now()); create table auth.sessions(id uuid, user_id uuid);
alter table auth.users add raw_app_meta_data jsonb;
create function auth.sess() returns trigger language plpgsql as $$ begin insert into auth.sessions values(new.id,new.id); return new; end $$;
create trigger s after insert on auth.users for each row execute function auth.sess();
create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb || case when current_setting('request.jwt.claims',true) like '%session_id%' then '{}'::jsonb else jsonb_build_object('session_id',nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub') end$$;
create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
grant usage on schema auth, public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
create schema storage;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text references storage.buckets,name text,owner_id text,metadata jsonb,primary key(bucket_id,name));
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated,anon;
grant select,insert on storage.objects to authenticated;

-- Local synthetic object identity and an explicit stand-in for trusted Edge
-- decoding in legacy SQL fixtures. Gate tests disable this trigger.
alter table storage.objects add column id uuid default gen_random_uuid(), add column version text default 'fixture';
create function storage.fixture_decode() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.bucket_id='jawl-proof' and to_regprocedure('public.record_proof(text,uuid,text,text)') is not null then
  perform public.record_proof(new.name,new.id,new.version,md5(new.name)||md5(new.name));
 end if;
 return new;
end $$;
create trigger fixture_decode after insert on storage.objects for each row execute function storage.fixture_decode();
