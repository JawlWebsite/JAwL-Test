begin;
-- Positive numeric division with div avoids rounding up at a boundary.
create function public.action_points(d jsonb, joules numeric) returns numeric
language sql immutable set search_path=pg_catalog,public,pg_temp as $$
 select least(case when d->>'rounding'='down'
   then trunc(div(joules*1000,(d->>'rate')::numeric)*0.001,3)
   else round(joules/(d->>'rate')::numeric,3) end,
   (d->>'cap')::numeric)
$$;
revoke execute on function public.action_points(jsonb,numeric) from public,anon,authenticated,service_role;

alter function public.action_quote(jsonb,jsonb) rename to defaulted_action_quote;
create function public.action_quote(d jsonb, inputs jsonb) returns jsonb
language plpgsql immutable set search_path=pg_catalog,public,pg_temp as $$
declare result jsonb;
begin
 if not (d?'rounding') then return defaulted_action_quote(d,inputs); end if;
 if d->'rounding' not in ('"nearest"','"down"') then raise exception 'invalid rounding'; end if;
 result:=defaulted_action_quote(d-'rounding',inputs);
 return jsonb_set(result,'{points}',to_jsonb(action_points(d,(result->>'joules')::numeric)::text));
end $$;
revoke execute on function public.action_quote(jsonb,jsonb) from public,anon,authenticated,service_role;
create or replace function public.review_quote(report_id uuid,joules numeric) returns numeric
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r reports; d jsonb; approved numeric;
begin
 select * into strict r from reports where id=report_id;
 perform need_founder(r.community_id);
 select definition into strict d from action_versions where community_id=r.community_id and action_id=r.action_id and version=r.version;
 approved:=coalesce(joules,(r.estimate->>'joules')::numeric);
 if approved not between 0 and 1e18 or scale(approved)>100 then raise exception 'invalid energy'; end if;
 if r.contributor=me() then return 0; end if;
 return action_points(d,approved);
end $$;
insert into public.schema_migrations(version) values(28);
commit;
