begin;
alter function public.valid_settings(jsonb) rename to valid_page_settings;
create function public.valid_settings(d jsonb) returns boolean
language plpgsql immutable set search_path=pg_catalog,public,pg_temp as $$
declare a jsonb:=coalesce(d#>'{public,appearance}','{}');
begin
 if jsonb_typeof(d) is distinct from 'object' or length(d::text)>50000
    or jsonb_typeof(a)<>'object' then return false; end if;
 -- Presets only. Keep arbitrary CSS, colors, URLs and font loading out of settings.
 if coalesce(a->'scheme','"device"') not in ('"device"','"light"','"dark"')
    or coalesce(a->'typeface','"sans"') not in ('"sans"','"serif"')
    or coalesce(a->'textSize','"standard"') not in ('"standard"','"largeText"','"extraLarge"')
    or coalesce(a->'accent','"matchPalette"') not in ('"matchPalette"','"ochre"','"plum"')
 then return false; end if;
 return valid_page_settings(d #- '{public,appearance,scheme}' #- '{public,appearance,typeface}'
   #- '{public,appearance,textSize}' #- '{public,appearance,accent}');
end $$;
revoke execute on function public.valid_settings(jsonb) from public,anon,authenticated,service_role;
insert into public.schema_migrations(version) values(22);
commit;
