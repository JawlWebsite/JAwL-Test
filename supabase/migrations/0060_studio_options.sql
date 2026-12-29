begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,59))
 then raise exception 'Migration order error before 0060'; end if;
end $$;

-- A small PNG for the header. Saved once and never changed, so an older configuration
-- can always be restored with its own logo.
create table public.logos(
 id uuid primary key,
 community_id uuid not null references public.communities,
 image bytea not null check(octet_length(image) between 58 and 131072
  -- A PNG header whose width and height are 1 to 256.
  and substring(image from 1 for 16)='\x89504e470d0a1a0a0000000d49484452'::bytea
  and substring(image from 17 for 2)='\x0000'::bytea and substring(image from 21 for 2)='\x0000'::bytea
  and get_byte(image,18)*256+get_byte(image,19) between 1 and 256
  and get_byte(image,22)*256+get_byte(image,23) between 1 and 256),
 created_by uuid not null references public.profiles,
 created_at timestamptz not null default now()
);
create index logo_community on public.logos(community_id,created_at);
create trigger immutable_logos before update or delete or truncate on public.logos
 for each statement execute function public.forbid_change();
alter table public.logos enable row level security;
revoke all on public.logos from public,anon,authenticated,service_role;

create function public.save_logo(c uuid,p uuid,png text) returns uuid
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare picture bytea; old logos;
begin
 perform need_founder(c);
 if p is null or png is null or length(png)>174764 or png!~'^[A-Za-z0-9+/]+={0,2}$' or length(png)%4<>0
 then raise exception 'invalid logo'; end if;
 picture:=decode(png,'base64');
 perform 1 from communities where id=c for update;
 select * into old from logos where id=p;
 if found then
  if old.community_id<>c or old.image<>picture then raise exception 'invalid logo'; end if;
  return p;
 end if;
 if (select count(*) from logos where community_id=c and created_at>now()-interval '1 day')>=20
 then raise exception 'daily logo limit'; end if;
 begin
  insert into logos(id,community_id,image,created_by) values(p,c,picture,me());
 exception when check_violation then raise exception 'invalid logo'; end;
 insert into audit_log(community_id,actor,operation,entity) values(c,me(),'save_logo',p::text);
 return p;
end $$;

-- Everyone sees the published logo. Only the Founder sees one before publication.
create function public.read_logo(c uuid,p uuid) returns text
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select translate(encode(image,'base64'),E'\n','') from logos where id=p and community_id=c
  and (founder_mfa(c) or exists(select 1 from config_versions v where v.community_id=c and v.state='published'
   and v.data#>>'{public,appearance,logo}'='own' and v.data#>>'{public,appearance,logoImage}'=p::text))
$$;

-- The same checks as 0022, with every preset in one list. The first choice in
-- src/configuration/appearance.ts is shown when a setting is missing.
create or replace function public.valid_settings(d jsonb) returns boolean
language plpgsql immutable set search_path=pg_catalog,public,pg_temp as $$
declare a jsonb:=coalesce(d#>'{public,appearance}','{}'); points jsonb:=d#>'{public,points}'; preset record;
 presets constant jsonb:='{
  "accent":["matchPalette","ochre","plum"],
  "scheme":["dark","light","device"],
  "typeface":["sans","serif"],
  "textSize":["standard","largeText","extraLarge"],
  "menu":["menuByRole","menuSide","menuTop"]}';
begin
 if jsonb_typeof(d) is distinct from 'object' or length(d::text)>50000
    or jsonb_typeof(a)<>'object' then return false; end if;
 for preset in select * from jsonb_each(presets) loop
  if a?preset.key and (jsonb_typeof(a->preset.key)<>'string' or not preset.value?(a->>preset.key))
  then return false; end if;
  a:=a-preset.key;
 end loop;
 if a?'logoImage' and (jsonb_typeof(a->'logoImage')<>'string'
    or a->>'logoImage'!~'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$') then return false; end if;
 if a->'logo'='"own"' then
  if not a?'logoImage' then return false; end if;
  a:=a-'logo';
 end if;
 a:=a-'logoImage';
 -- Shown beside amounts, so it has no digits, control characters or direction marks.
 -- Compared as UTF-8 bytes: 00-1F, 7F, digits, U+0080-9F, 200B-200F, 2028-202E, 2060-2069 and FEFF.
 if points is not null and (jsonb_typeof(points)<>'string' or length(points#>>'{}') not between 1 and 20
    or points#>>'{}'<>btrim(points#>>'{}')
    or encode(convert_to(points#>>'{}','UTF8'),'hex')
     ~'^(..)*([01].|7f|3[0-9]|c2[89].|e280(8[b-f]|a[89a-e])|e281a[0-9]|efbbbf)')
 then return false; end if;
 d:=d #- '{public,points}';
 if d#>'{public,appearance}' is not null then d:=jsonb_set(d,'{public,appearance}',a); end if;
 return valid_page_settings(d);
end $$;

create or replace function public.check_settings(c uuid,d jsonb) returns void language plpgsql
set search_path=pg_catalog,public,pg_temp as $$
begin
 if not valid_settings(d) then raise exception 'invalid configuration'; end if;
 if (d#>>'{methods,email}'='true' and not exists(select 1 from provider_readiness where community_id=c and email))
 or (d#>>'{methods,google}'='true' and not exists(select 1 from provider_readiness where community_id=c and google))
 then raise exception 'provider not configured'; end if;
 if d#>'{public,appearance,logoImage}' is not null
  and not exists(select 1 from logos where community_id=c and id::text=d#>>'{public,appearance,logoImage}')
 then raise exception 'logo unavailable'; end if;
end $$;

revoke execute on function public.save_logo(uuid,uuid,text),public.read_logo(uuid,uuid)
 from public,anon,authenticated,service_role;
grant execute on function public.save_logo(uuid,uuid,text) to authenticated;
grant execute on function public.read_logo(uuid,uuid) to anon,authenticated;
insert into public.schema_migrations(version) values(60);
commit;
