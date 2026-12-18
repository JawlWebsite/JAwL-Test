begin;

-- Reuse all existing content checks. Legacy versions without a navigation
-- section use the original five tabs and do not need to be rewritten.
alter function public.valid_settings(jsonb) rename to valid_content_settings;

create function public.valid_settings(d jsonb) returns boolean
language plpgsql immutable set search_path=pg_catalog,public,pg_temp as $$
declare
 nav jsonb := d#>'{public,navigation}';
 tab jsonb;
 seen text[] := '{}';
 enabled text[] := '{}';
begin
 if jsonb_typeof(d) is distinct from 'object' or length(d::text)>50000 then return false; end if;
 if not valid_content_settings(d #- '{public,navigation}') then return false; end if;
 if nav is null then return true; end if;

 if jsonb_typeof(nav)<>'object' or jsonb_typeof(nav->'tabs') is distinct from 'array'
 then return false; end if;
 if nav-array['home','tabs','layout','scale','background','spacing','thumbnail']<>'{}'
 or jsonb_array_length(nav->'tabs')<>5
 or coalesce(nav->>'layout','') not in ('spiral','grid')
 or coalesce(nav->'scale','null') not in ('1','1.5','2')
 or coalesce(nav->'background','"garden"') not in ('"garden"','"sky"','"plain"')
 or coalesce(nav->'spacing','8') not in ('4','8','16')
 or coalesce(nav->'thumbnail','55') not in ('44','55','70')
 then return false; end if;

 -- Presentation only. Do not turn a label or a visibility flag into a permission.
 for tab in select * from jsonb_array_elements(nav->'tabs') loop
   if jsonb_typeof(tab)<>'object' then return false; end if;
   if tab-array['id','icon','label','visible']<>'{}'
    or coalesce(tab->>'id','') not in ('spiral','report','wallet','governance','account')
    or tab->>'id'=any(seen) or jsonb_typeof(tab->'visible') is distinct from 'boolean'
    or coalesce(tab->>'icon','') not in ('◎','✎','◈','✓','●','☀','✿','★')
    or not valid_base_settings(jsonb_build_object('public',jsonb_build_object('intro',tab->'label')))
    or length(tab#>>'{label,en}')>30 or length(tab#>>'{label,he}')>30
    or tab#>>'{label,en}' !~ '[^[:space:]]' or tab#>>'{label,he}' !~ '[^[:space:]]'
   then return false; end if;
   seen:=array_append(seen,tab->>'id');
   if tab->'visible'='true' then enabled:=array_append(enabled,tab->>'id'); end if;
 end loop;
 return 'account'=any(enabled) and coalesce(nav->>'home','')=any(enabled);
end $$;
revoke execute on function public.valid_settings(jsonb) from public,anon,authenticated,service_role;
insert into public.schema_migrations(version) values(20);
commit;
