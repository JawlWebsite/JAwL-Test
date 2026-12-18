begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,40))
 then raise exception 'Migration order error before 0041'; end if;
end $$;

-- Keep provenance out of public action_versions and member-facing definitions.
create table public.discovery_promotions(
 discovery uuid primary key references public.discovery_energy,
 community_id uuid not null, action_id uuid not null, version int not null default 1 check(version=1),
 unique(community_id,action_id),
 foreign key(community_id,action_id,version) references public.action_versions
);
alter table public.discovery_promotions enable row level security;
revoke all on public.discovery_promotions from public,anon,authenticated,service_role;
grant select on public.discovery_promotions to authenticated;
create policy promotion_founder on public.discovery_promotions for select to authenticated using(founder_mfa(community_id));
create trigger fixed_promotion before update or delete or truncate on public.discovery_promotions
 for each statement execute function public.forbid_change();

create function public.promote_discovery(c uuid,event_id uuid,a uuid,d jsonb,inputs jsonb)
returns int language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare original discovery_energy; prior discovery_promotions; result jsonb;
begin
 perform need_founder(c);
 select * into original from discovery_energy where community_id=c and discovery=event_id and outcome='approved' for update;
 if not found then raise exception 'approved discovery required'; end if;
 select * into prior from discovery_promotions where discovery=event_id;
 if found then
  if prior.action_id=a and exists(select from action_versions where action_id=a and community_id=c and version=1
     and definition=d and sample=inputs) then return 1; end if;
  raise exception 'already promoted';
 end if;
 if a=event_id or d->'active' is distinct from 'false'::jsonb or not d?'references'
   or d->>'boundary' is distinct from original.boundary
 then raise exception 'inactive referenced draft required'; end if;
 result:=action_quote(d,inputs);
 if (result->>'joules')::numeric is distinct from original.joules then raise exception 'sample does not reproduce approval'; end if;
 perform save_action(c,a,0,d,inputs,false);
 insert into discovery_promotions(discovery,community_id,action_id) values(event_id,c,a);
 insert into audit_log(community_id,actor,operation,entity,new_value)
 values(c,me(),'promote_discovery',event_id::text,jsonb_build_object('action',a,'version',1));
 return 1;
end $$;
revoke all on function public.promote_discovery(uuid,uuid,uuid,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.promote_discovery(uuid,uuid,uuid,jsonb,jsonb) to authenticated;
insert into public.schema_migrations(version) values(41);
commit;
