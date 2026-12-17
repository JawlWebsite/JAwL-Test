begin;
alter function public.valid_settings(jsonb) rename to valid_base_settings;
create function public.valid_settings(d jsonb) returns boolean language plpgsql immutable
set search_path=pg_catalog,public,pg_temp as $$
declare appearance jsonb:=coalesce(d#>'{public,appearance}','{}');
 blocks jsonb:=coalesce(d#>'{public,blocks}','[]'); b jsonb;
begin
 if length(d::text)>50000 or jsonb_typeof(d) is distinct from 'object'
 or jsonb_typeof(appearance)<>'object' or jsonb_typeof(blocks)<>'array' then return false; end if;
 if not valid_base_settings(d #- '{public,appearance}' #- '{public,blocks}')
 or appearance-array['palette','logo','language']<>'{}'
 or coalesce(appearance->'palette','"forest"') not in ('"forest"','"ocean"','"earth"')
 or coalesce(appearance->'logo','"spiral"') not in ('"spiral"','"leaf"','"sun"')
 or coalesce(appearance->'language','"he"') not in ('"he"','"en"')
 or jsonb_array_length(blocks)>30 then return false; end if;
 for b in select * from jsonb_array_elements(blocks) loop
   if jsonb_typeof(b)<>'object' or b-array['type','text']<>'{}'
     or coalesce(b->>'type','') not in ('heading','paragraph','card')
     or not valid_base_settings(jsonb_build_object('public',jsonb_build_object('intro',b->'text')))
   then return false; end if;
 end loop;
 return true;
end $$;

create function public.validate_config(c uuid, candidate jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 perform need_founder(c);
 perform check_settings(c,candidate);
 return candidate;
end $$;

-- Keep an append-only sequence of draft snapshots. Existing publish_config
-- checks the latest version including drafts, preventing stale overwrites.
create function public.save_config_draft(c uuid,new_data jsonb,expected_version int)
returns int language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare cur int;
begin
 perform need_founder(c);
 perform 1 from communities where id=c for update;
 select coalesce(max(version),0) into cur from config_versions where community_id=c;
 if cur is distinct from expected_version then raise exception 'configuration changed, reload'; end if;
 perform check_settings(c,new_data);
 insert into config_versions(community_id,version,state,data,created_by)
 values(c,cur+1,'draft',new_data,me());
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value)
 values(c,me(),'save_config_draft',(cur+1)::text,jsonb_build_object('version',cur),jsonb_build_object('version',cur+1));
 return cur+1;
end $$;
revoke execute on function public.valid_settings(jsonb),public.validate_config(uuid,jsonb),
 public.save_config_draft(uuid,jsonb,int) from public,anon,authenticated,service_role;
grant execute on function public.validate_config(uuid,jsonb),public.save_config_draft(uuid,jsonb,int) to authenticated;
insert into public.schema_migrations(version) values(12);
commit;
