begin;

alter function public.valid_settings(jsonb) rename to valid_navigation_settings;

-- Public text shares the existing bilingual, length and secret checks.
create function public.valid_public_copy(value jsonb) returns boolean
language sql immutable set search_path=pg_catalog,public,pg_temp as $$
 select valid_base_settings(jsonb_build_object('public',jsonb_build_object('intro',value)))
   and coalesce(value->>'he','') ~ '[^[:space:]]'
   and coalesce(value->>'en','') ~ '[^[:space:]]'
$$;

create function public.valid_settings(d jsonb) returns boolean
language plpgsql immutable set search_path=pg_catalog,public,pg_temp as $$
declare
 pages jsonb:=coalesce(d#>'{public,pages}','{}');
 blocks jsonb:=coalesce(d#>'{public,blocks}','[]');
 info text[]:=array['about','how','help','calculations'];
 b jsonb;
begin
 if jsonb_typeof(d) is distinct from 'object' or length(d::text)>50000
    or jsonb_typeof(pages)<>'object' or jsonb_typeof(blocks)<>'array'
 then return false; end if;
 if not valid_navigation_settings(d #- '{public,pages}' #- '{public,blocks}')
    or pages-(info||array['signin','signup','footer'])<>'{}'
    or jsonb_array_length(blocks)>30 then return false; end if;
 for b in select value from jsonb_each(pages) loop
   if not valid_public_copy(b) then return false; end if;
 end loop;
 for b in select value from jsonb_array_elements(blocks) loop
   if jsonb_typeof(b)<>'object' then return false; end if;
   if b='{"type":"divider"}' then continue; end if;
   if b->>'type' in ('heading','paragraph','card') then
     -- Retain the exact text rules for older block types.
     if b-array['type','text']<>'{}' or not valid_base_settings(
       jsonb_build_object('public',jsonb_build_object('intro',b->'text')))
     then return false; end if;
     continue;
   end if;
   if not valid_public_copy(b->'text') then return false; end if;
   case b->>'type'
     when 'faqEntry' then
       if b-array['type','text','answer']<>'{}' or not valid_public_copy(b->'answer')
       then return false; end if;
     when 'internalLink','pageButton' then
       if b-array['type','text','target']<>'{}'
          or not (coalesce(b->>'target','')=any(info))
          or not (pages ? (b->>'target')) then return false; end if;
     else return false;
   end case;
 end loop;
 return true;
end $$;
revoke execute on function public.valid_public_copy(jsonb),public.valid_settings(jsonb)
 from public,anon,authenticated,service_role;
insert into public.schema_migrations(version) values(21);
commit;
