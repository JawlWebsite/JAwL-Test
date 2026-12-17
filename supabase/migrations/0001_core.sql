-- 0001 core. Additive only from here on. RLS on, no policies = deny all to clients.
begin;
create table schema_migrations(version int primary key, applied_at timestamptz not null default now());
create table communities(id uuid primary key default gen_random_uuid(), slug text unique not null,
  name text not null, status text not null default 'active', created_at timestamptz not null default now());
create table branches(id uuid primary key default gen_random_uuid(), community_id uuid not null references communities,
  key text not null, type text not null, status text not null default 'disabled' check (status in ('active','disabled')),
  capabilities jsonb not null default '[]', version int not null default 1, unique(community_id,key), unique(id,community_id));
create table profiles(id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users on delete set null,
  username text not null, display_name text not null, created_at timestamptz not null default now());
create unique index on profiles(lower(username));
create table memberships(community_id uuid references communities, profile_id uuid references profiles,
  status text not null default 'pending' check (status in ('pending','active','rejected','suspended')),
  role text not null default 'member' check (role in ('member','founder')),
  primary key(community_id,profile_id));
create unique index one_founder on memberships(role) where role='founder';
create table assets(id uuid primary key default gen_random_uuid(), community_id uuid not null, branch_id uuid not null,
  symbol text not null, precision int not null default 3 check (precision between 0 and 6),
  transferable boolean not null, redeemable boolean not null default false check (not redeemable),
  governance_eligible boolean not null, unique(community_id,symbol), unique(id,community_id),
  foreign key(branch_id,community_id) references branches(id,community_id));
create table config_versions(id uuid primary key default gen_random_uuid(), community_id uuid not null references communities,
  version int not null, state text not null check (state in ('draft','published','retired')),
  data jsonb not null, effective_at timestamptz, created_by uuid references profiles,
  created_at timestamptz not null default now(), unique(community_id,version));
create unique index one_published on config_versions(community_id) where state='published';
create table ledger(id bigint generated always as identity primary key, community_id uuid not null,
  asset_id uuid not null, type text not null check (type in ('reward','transfer','correction')),
  from_profile uuid references profiles, to_profile uuid references profiles,
  amount numeric(20,3) not null check (amount>0), event_key text not null unique,
  policy_version int, authorized_by uuid references profiles, created_at timestamptz not null default now(),
  foreign key(asset_id,community_id) references assets(id,community_id),
  check (from_profile is not null or to_profile is not null), check (from_profile is distinct from to_profile));
create table audit_log(id bigint generated always as identity primary key, community_id uuid references communities,
  actor uuid references profiles, operation text not null, entity text not null,
  old_value jsonb, new_value jsonb, reason text, created_at timestamptz not null default now());
create function forbid_change() returns trigger language plpgsql as
$$ begin raise exception '% is append-only', tg_table_name; end $$;
create trigger ledger_immutable before update or delete or truncate on ledger for each statement execute function forbid_change();
create trigger audit_immutable before update or delete or truncate on audit_log for each statement execute function forbid_change();
do $$ declare t text; begin
  foreach t in array array['schema_migrations','communities','branches','profiles','memberships','assets','config_versions','ledger','audit_log'] loop
    execute format('alter table %I enable row level security', t); end loop; end $$;
insert into schema_migrations values (1);
commit;
