begin;
-- Numeric definitions keep the original evaluator, bounds and behavior.
alter function public.action_quote(jsonb,jsonb) rename to numeric_action_quote;
create function public.action_quote(d jsonb, inputs jsonb) returns jsonb
language plpgsql immutable set search_path=pg_catalog,public,pg_temp as $$
declare
 questions jsonb:=d->'questions'; q jsonb; opt jsonb; k text; answer jsonb;
 keys text[]:='{}'; english text[]; hebrew text[];
begin
 if questions is null then return numeric_action_quote(d,inputs); end if;
 if jsonb_typeof(questions)<>'array' or jsonb_typeof(inputs) is distinct from 'object'
   or length(d::text)>24000 or length(inputs::text)>10000
 then raise exception 'invalid questions'; end if;
 if jsonb_array_length(questions)>8 then raise exception 'too many questions'; end if;
 for q in select value from jsonb_array_elements(questions) loop
   k:=q->>'key';
   if jsonb_typeof(q)<>'object' then raise exception 'invalid question'; end if;
   if coalesce(k,'') !~ '^q[1-8]$' or k=any(keys)
     or q-array['key','kind','label','required','options']<>'{}'
     or coalesce(q->>'kind','') not in ('text','checkbox','dropdown')
     or jsonb_typeof(q->'required') is distinct from 'boolean'
     or not valid_public_copy(q->'label')
     or (q->>'kind'='dropdown')<>(q?'options')
   then raise exception 'invalid question'; end if;
   if q?'options' then
     if jsonb_typeof(q->'options')<>'array' then raise exception 'invalid options'; end if;
     if jsonb_array_length(q->'options') not between 2 and 8 then raise exception 'invalid options'; end if;
     english:='{}'; hebrew:='{}';
     for opt in select value from jsonb_array_elements(q->'options') loop
       if not valid_public_copy(opt) or lower(btrim(opt->>'en'))=any(english) or btrim(opt->>'he')=any(hebrew)
       then raise exception 'invalid options'; end if;
       english:=array_append(english,lower(btrim(opt->>'en')));
       hebrew:=array_append(hebrew,btrim(opt->>'he'));
     end loop;
   end if;
   keys:=array_append(keys,k);
   answer:=inputs->k;
   if answer is null and q->'required'='false' then continue; end if;
   if answer is null then raise exception 'missing answer'; end if;
   case q->>'kind'
     when 'text' then
       if jsonb_typeof(answer)<>'string' or length(answer#>>'{}')>500
         or answer#>>'{}' !~ '[^[:space:]]' then raise exception 'invalid text'; end if;
     when 'checkbox' then
       if jsonb_typeof(answer)<>'boolean' or (q->'required'='true' and answer<>'true')
       then raise exception 'invalid checkbox'; end if;
     when 'dropdown' then
       if jsonb_typeof(answer)<>'string' or answer#>>'{}' !~ '^[0-7]$' then raise exception 'invalid choice'; end if;
       if (answer#>>'{}')::int>=jsonb_array_length(q->'options') then raise exception 'invalid choice'; end if;
   end case;
 end loop;
 -- Unknown keys, collisions with numeric fields and formulas referencing
 -- question keys fail in the original evaluator after private values are removed.
 return numeric_action_quote(d-'questions',inputs-keys);
end $$;
revoke execute on function public.action_quote(jsonb,jsonb) from public,anon,authenticated,service_role;

-- Only numeric measurements from the pinned action version may leave the report.
create or replace function public.spiral(c uuid,after_key uuid default null) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare member boolean:=is_active(c); photos jsonb; totals jsonb;
begin
 select jsonb_agg(item order by photo_key) into photos from (
   select r.photo_key,jsonb_build_object('key',r.photo_key) ||
   case when member then jsonb_build_object('name',p.display_name,'action',a.definition->'name',
    'submitted',r.submitted_at,'joules',r.approved_j::text,'points',r.points::text,
    'quantities',(select jsonb_object_agg(f->>'key',r.inputs->(f->>'key'))
       from jsonb_array_elements(a.definition->'fields') f),'fields',a.definition->'fields')
   else '{}'::jsonb end item
   from reports r join profiles p on p.id=r.contributor
   join action_versions a on a.community_id=c and a.action_id=r.action_id and a.version=r.version
   where r.community_id=c and (after_key is null or r.photo_key>after_key)
   and visible_photo(r.photo_key)
   order by r.photo_key limit 24
 ) page;
 select jsonb_object_agg(boundary,saved::text) into totals from
 (select estimate->>'boundary' boundary,sum(approved_j) saved from reports
 where community_id=c and status='approved' group by 1) by_boundary;
 return jsonb_build_object('photos',coalesce(photos,'[]'),'energy',coalesce(totals,'{}'),
  'members',(select count(*) from memberships where community_id=c and status='active'),
  'actions',(select count(*) from reports where community_id=c and status='approved'),
  'issued',(select coalesce(sum(l.amount),0)::text from ledger l join assets a on a.id=l.asset_id
    where l.community_id=c and l.type='reward' and a.symbol='JAwL'));
end $$;
insert into public.schema_migrations(version) values(24);
commit;
