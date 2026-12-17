begin;
create function public.founder_dashboard(c uuid) returns jsonb language plpgsql stable
security definer set search_path=pg_catalog,public,pg_temp as $$
declare monthly jsonb; counts jsonb;
begin
 perform need_founder(c);
 select jsonb_build_object(
  'members',(select count(*) from memberships where community_id=c and status='active'),
  'applications',(select count(*) from memberships where community_id=c and status='pending'),
  'reviewQueue',(select count(*) from reports where community_id=c and status='pending'),
  'photos',(select count(*) from reports where community_id=c and status='pending' and share_members),
  'approvedActions',(select count(*) from reports where community_id=c and status='approved'),
  'proposals',(select count(*) from proposals where community_id=c and state='submitted'),
  'voting',(select count(*) from proposals where community_id=c and state='voting' and deadline>now()),
  'safety',(select count(*) from safety_requests where community_id=c and decision is null),
  'issued',(select coalesce(sum(l.amount),0)::text from ledger l join assets a on a.id=l.asset_id
            where l.community_id=c and a.symbol='JAwL' and l.type='reward'),
  'transfers',(select count(*) from ledger where community_id=c and type='transfer'),
  'schemaVersion',(select max(version) from schema_migrations),
  'published',coalesce((select version from config_versions where community_id=c and state='published'),0)
 ) into counts;
 select jsonb_agg(to_jsonb(rows) order by period desc,action_id) into monthly from (
  select to_char(reviewed_at at time zone 'UTC','YYYY-MM') period,action_id,version,
    estimate->>'boundary' boundary,count(*) actions,sum(approved_j)::text joules,sum(points)::text issued
  from reports where community_id=c and status='approved' group by 1,2,3,4
 ) rows;
 return jsonb_build_object('counts',counts,'monthly',coalesce(monthly,'[]'),
  'branches',coalesce((select jsonb_agg(jsonb_build_object('name',coalesce(name,key),'status',status,'version',version))
    from branches where community_id=c),'[]'));
end $$;
revoke execute on function public.founder_dashboard(uuid) from public,anon,authenticated,service_role;
grant execute on function public.founder_dashboard(uuid) to authenticated;
insert into public.schema_migrations(version) values(19);
commit;
