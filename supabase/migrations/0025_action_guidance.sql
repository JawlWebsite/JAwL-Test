begin;
alter function public.action_quote(jsonb,jsonb) rename to question_action_quote;
-- Instructions travel with the immutable definition. They cannot disable
-- mandatory evidence, change consent, or alter the numeric evaluation.
create function public.action_quote(d jsonb, inputs jsonb) returns jsonb
language plpgsql immutable set search_path=pg_catalog,public,pg_temp as $$
declare guide jsonb:=d->'guide'; k text; bound int;
begin
 if guide is null then return question_action_quote(d,inputs); end if;
 if jsonb_typeof(guide)<>'object' or length(d::text)>40000 then raise exception 'invalid guide'; end if;
 if guide-array['category','description','instructions','evidence','icon','position']<>'{}'
    or coalesce(guide->'icon','"🌱"') not in ('"🌱"','"💧"','"☀"','"🚲"','"⚡"','"♻"')
    or jsonb_typeof(coalesce(guide->'position','0'))<>'number'
    or coalesce(guide->>'position','0') !~ '^[0-9]{1,4}$'
 then raise exception 'invalid guide'; end if;
 foreach k in array array['category','description','instructions','evidence'] loop
   bound:=case when k='category' then 60 else 1000 end;
   if guide?k and (not valid_public_copy(guide->k)
      or length(guide->k->>'he')>bound or length(guide->k->>'en')>bound)
   then raise exception 'invalid guide text'; end if;
 end loop;
 return question_action_quote(d-'guide',inputs);
end $$;
revoke execute on function public.action_quote(jsonb,jsonb) from public,anon,authenticated,service_role;
insert into public.schema_migrations(version) values(25);
commit;
