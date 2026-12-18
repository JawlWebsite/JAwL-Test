begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,32))
 then raise exception 'Migration order error before 0033'; end if;
end $$;
create index report_match_window on public.reports(community_id,contributor,action_id,version,submitted_at);
-- Only same-version numeric answers are comparable. Do not compare names,
-- filenames, private questions, or confirmations. Repetition can be legitimate.
create function public.report_matches(c uuid, ids uuid[]) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 perform need_founder(c);
 if cardinality(ids)>1000 then raise exception 'too many reports'; end if;
 return coalesce((select jsonb_object_agg(id, matches) from (
  select r.id,count(*) matches from reports r join reports other
   on other.community_id=c and other.contributor=r.contributor
   and other.action_id=r.action_id and other.version=r.version and other.id<>r.id
   and other.status<>'rejected'
   and other.submitted_at between r.submitted_at-interval '24 hours' and r.submitted_at+interval '24 hours'
  where r.community_id=c and r.status='pending' and r.id=any(ids)
  and not exists(select from jsonb_each(r.inputs) i where jsonb_typeof(i.value)='number'
     and other.inputs->i.key is distinct from i.value)
  group by r.id
 ) counts),'{}'::jsonb);
end $$;
revoke all on function public.report_matches(uuid,uuid[]) from public,anon,authenticated,service_role;
grant execute on function public.report_matches(uuid,uuid[]) to authenticated;
insert into public.schema_migrations(version) values(33);
commit;
