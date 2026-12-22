begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,50))
 then raise exception 'Migration order error before 0051'; end if;
end $$;

-- Keep only the caller and the number of searches. No searched names or
-- recipient identities are retained in the quota history.
create table public.recipient_search_windows(
 community_id uuid not null references public.communities,
 searcher uuid not null references public.profiles,
 window_kind text not null check(window_kind in ('minute','day')),
 window_start timestamptz not null,
 queries integer not null check(queries between 1 and 100),
 primary key(community_id,searcher,window_kind,window_start)
);
alter table public.recipient_search_windows enable row level security;
revoke all on public.recipient_search_windows from public,anon,authenticated,service_role;

-- The transfer RPC still makes the final eligibility and balance decision.
-- Search reveals only a bounded set of active peers in the caller's own
-- community. POSITION treats %, _ and other input as literal characters.
create or replace function public.find_recipient(c uuid,username_query text)
returns table(profile_id uuid,username text,display_name text)
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare actor uuid; q text; bucket timestamptz; n integer; window_name text; cap integer;
begin
 if is_active(c) is not true then raise exception 'membership required'; end if;
 actor:=me();
 q:=lower(btrim(username_query));
 if q is null or char_length(q) not between 3 and 40 then return; end if;
 foreach window_name in array array['minute','day'] loop
  if window_name='minute' then
   bucket:=date_trunc('minute',now()); cap:=20;
  else
   bucket:=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC'; cap:=100;
  end if;
  n:=null;
  insert into public.recipient_search_windows as w
   (community_id,searcher,window_kind,window_start,queries)
   values(c,actor,window_name,bucket,1)
   on conflict(community_id,searcher,window_kind,window_start)
   do update set queries=w.queries+1 where w.queries<cap
   returning queries into n;
  if n is null then raise exception 'recipient search limit'; end if;
 end loop;
 return query
 select p.id,p.username,p.display_name
 from public.profiles p join public.memberships m on m.profile_id=p.id
 where m.community_id=c and m.status='active' and p.id<>actor
   and (position(q in lower(p.username))>0 or position(q in lower(p.display_name))>0)
 order by case when lower(p.username)=q then 0
               when lower(p.display_name)=q then 1
               when left(lower(p.username),char_length(q))=q then 2
               else 3 end,lower(p.display_name),p.id
 limit 5;
end $$;
revoke all on function public.find_recipient(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.find_recipient(uuid,text) to authenticated;

insert into public.schema_migrations(version) values(51);
commit;
