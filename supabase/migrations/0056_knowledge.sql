begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,55))
 then raise exception 'Migration order error before 0056'; end if;
end $$;

-- Each community area describes its settings once, as data. The Founder's form,
-- the members' summary, the server check and the defaults all read this row.
-- A later setting or area needs a row here and the code that acts on it.
create table public.rule_areas(
 area text primary key check(area ~ '^[a-z]{2,20}$'),
 fields jsonb not null,
 defaults jsonb not null
);
alter table public.rule_areas enable row level security;
revoke all on public.rule_areas from public,anon,authenticated,service_role;
grant select on public.rule_areas to authenticated;
create policy rule_areas_read on public.rule_areas for select to authenticated using(true);

-- Field types: switch, who, choice, number, whole, names, text.
-- A "who" field uses the "minimum" field when it is set to a JAwL balance.
insert into public.rule_areas(area,fields,defaults) values('forum',$json$[
 {"key":"enabled","type":"switch","label":{"he":"הפורום פתוח","en":"The forum is open"}},
 {"key":"start","type":"who","label":{"he":"מי פותח נושא","en":"Who can start a topic"}},
 {"key":"reply","type":"who","label":{"he":"מי מגיב","en":"Who can reply"}},
 {"key":"minimum","type":"number","min":0,"max":1000000000000,"label":{"he":"יתרה נדרשת ב-JAwL, ללא תשלום","en":"Required JAwL balance, nothing is charged"}},
 {"key":"review","type":"choice","label":{"he":"אישור לפני פרסום","en":"Approval before posting"},"options":[
  {"value":"none","label":{"he":"ללא אישור מראש","en":"No prior approval"}},
  {"value":"topics","label":{"he":"נושאים חדשים","en":"New topics"}},
  {"value":"all","label":{"he":"נושאים ותגובות","en":"Topics and replies"}}]},
 {"key":"topics","type":"whole","min":1,"max":1000,"label":{"he":"נושאים ביום לחבר","en":"Topics per member per day"}},
 {"key":"replies","type":"whole","min":1,"max":1000,"label":{"he":"תגובות ביום לחבר","en":"Replies per member per day"}},
 {"key":"categories","type":"names","max":20,"label":{"he":"קטגוריות","en":"Categories"}},
 {"key":"guide","type":"text","max":1000,"optional":true,"label":{"he":"הסבר לחברים (לא חובה)","en":"Guidance for members (optional)"}}
]$json$,$json${"enabled":true,"start":"members","reply":"members","minimum":0,"review":"none","topics":5,"replies":50,
 "categories":[{"he":"כללי","en":"General"},{"he":"אנרגיה","en":"Energy"},{"he":"רעיונות להחלטה","en":"Ideas for a decision"}]
}$json$),('knowledge',$json$[
 {"key":"enabled","type":"switch","label":{"he":"מאגר הידע פתוח","en":"The knowledge library is open"}},
 {"key":"suggest","type":"who","label":{"he":"מי מציע תוכן","en":"Who can suggest content"}},
 {"key":"host","type":"who","label":{"he":"מי מציע סדנה","en":"Who can suggest a workshop"}},
 {"key":"minimum","type":"number","min":0,"max":1000000000000,"label":{"he":"יתרה נדרשת ב-JAwL, ללא תשלום","en":"Required JAwL balance, nothing is charged"}},
 {"key":"review","type":"switch","label":{"he":"נדרש אישור המייסד לפני פרסום","en":"The Founder approves before publication"}},
 {"key":"waitlist","type":"switch","label":{"he":"רשימת המתנה לסדנה מלאה","en":"Waiting list for a full workshop"}},
 {"key":"daily","type":"whole","min":1,"max":100,"label":{"he":"הצעות ביום לחבר","en":"Suggestions per member per day"}},
 {"key":"categories","type":"names","max":20,"label":{"he":"קטגוריות","en":"Categories"}},
 {"key":"types","type":"names","max":20,"label":{"he":"סוגי תוכן","en":"Content types"}},
 {"key":"guide","type":"text","max":1000,"optional":true,"label":{"he":"הסבר לחברים (לא חובה)","en":"Guidance for members (optional)"}}
]$json$,$json${"enabled":true,"suggest":"members","host":"members","minimum":0,"review":true,"waitlist":true,"daily":5,
 "categories":[{"he":"כללי","en":"General"},{"he":"אנרגיה","en":"Energy"},{"he":"תיקון ושימוש חוזר","en":"Repair and reuse"}],
 "types":[{"he":"מאמר","en":"Article"},{"he":"מדריך","en":"Guide"},{"he":"קישור","en":"Link"}]
}$json$);

alter table public.community_rules add constraint rules_area foreign key(area) references public.rule_areas;
alter table public.community_rules drop constraint community_rules_area_check;

create or replace function public.valid_rules(kind text,d jsonb) returns boolean
language plpgsql stable set search_path=pg_catalog,public,pg_temp as $$
declare spec jsonb; f jsonb; v jsonb; item jsonb; cap numeric;
begin
 select fields into spec from rule_areas where area=kind;
 if spec is null or jsonb_typeof(d) is distinct from 'object' or length(d::text)>20000
  or d-array(select x->>'key' from jsonb_array_elements(spec) x)<>'{}' then return false; end if;
 for f in select value from jsonb_array_elements(spec) loop
  v:=d->(f->>'key'); cap:=(f->>'max')::numeric;
  if v is null then
   if f->'optional'='true' then continue; end if;
   return false;
  end if;
  case f->>'type'
   when 'switch' then if jsonb_typeof(v)<>'boolean' then return false; end if;
   when 'who' then if v not in ('"members"','"threshold"','"founder"') then return false; end if;
   when 'choice' then
    if not exists(select from jsonb_array_elements(f->'options') o where o->'value'=v) then return false; end if;
   when 'number' then
    if jsonb_typeof(v)<>'number' then return false; end if;
    if v::text::numeric not between (f->>'min')::numeric and cap then return false; end if;
   when 'whole' then
    if jsonb_typeof(v)<>'number' or v::text !~ '^[0-9]{1,9}$' then return false; end if;
    if v::text::numeric not between (f->>'min')::numeric and cap then return false; end if;
   when 'text' then
    if not coalesce(valid_public_copy(v),false) or length(v->>'he')>cap or length(v->>'en')>cap then return false; end if;
   when 'names' then
    if jsonb_typeof(v)<>'array' then return false; end if;
    if jsonb_array_length(v) not between 1 and cap
     or (select count(distinct value) from jsonb_array_elements(v))<>jsonb_array_length(v) then return false; end if;
    for item in select value from jsonb_array_elements(v) loop
     if not coalesce(valid_public_copy(item),false) or length(item->>'he')>60 or length(item->>'en')>60 then return false; end if;
    end loop;
   else return false;
  end case;
 end loop;
 return true;
end $$;
do $$ begin
 if exists(select from rule_areas where not valid_rules(area,defaults))
  or exists(select from community_rules where not valid_rules(area,data)) then raise exception 'Rule definitions mismatch'; end if;
end $$;
create or replace function public.current_rules(c uuid,kind text) returns table(version int,data jsonb)
language sql stable set search_path=pg_catalog,public,pg_temp as $$
 select coalesce(r.version,0),coalesce(r.data,a.defaults) from rule_areas a left join lateral (
  select x.version,x.data from community_rules x where x.community_id=c and x.area=a.area order by x.version desc limit 1) r on true
 where a.area=kind
$$;

-- A page or a workshop. Its type and topic are names from the Founder's lists.
create table public.library_items(
 id uuid primary key,
 community_id uuid not null,
 author uuid not null,
 revision int not null default 1,
 title text not null check(length(title)<=120 and title ~ '[^[:space:]]'),
 category jsonb not null,
 type jsonb,
 body text not null check(length(body)<=10000 and body ~ '[^[:space:]]'),
 link text check(length(link)<=500 and link ~ '^https://[^[:space:]"<>]+$'),
 workshop boolean not null,
 starts_at timestamptz,
 ends_at timestamptz,
 place text check(length(place)<=200),
 seats int check(seats between 1 and 10000),
 minimum numeric check(minimum between 0 and 1e12),
 meeting text check(length(meeting)<=1000),
 state text not null check(state in ('pending','visible','declined','hidden','removed','cancelled')),
 created_at timestamptz not null default now(),
 published_at timestamptz,
 edited_at timestamptz,
 decided_at timestamptz,
 changed_at timestamptz,
 reason text check(length(reason)<=1000),
 check(workshop=(starts_at is not null) and workshop=(minimum is not null) and workshop=(type is null)),
 check(workshop or (ends_at is null and place is null and seats is null and meeting is null and state<>'cancelled')),
 check(ends_at>starts_at),
 foreign key(community_id,author) references public.memberships
);
create index library_list on public.library_items(community_id,workshop,state,published_at,id);
create index library_daily on public.library_items(community_id,author,created_at);
create table public.workshop_signups(
 item uuid references public.library_items,
 community_id uuid not null,
 profile_id uuid not null,
 status text not null check(status in ('registered','waiting','cancelled')),
 queued_at timestamptz not null,
 changed_at timestamptz not null,
 primary key(item,profile_id),
 foreign key(community_id,profile_id) references public.memberships
);
create index workshop_member on public.workshop_signups(profile_id,changed_at);
-- One discussion for a record of any community area.
create table public.topic_records(
 area text not null references public.rule_areas,
 record uuid not null,
 topic uuid not null references public.forum_posts,
 primary key(area,record)
);
create index topic_record_topic on public.topic_records(topic);
alter table public.library_items enable row level security;
alter table public.workshop_signups enable row level security;
alter table public.topic_records enable row level security;
revoke all on public.library_items,public.workshop_signups,public.topic_records from public,anon,authenticated,service_role;

create function public.library_open(r public.library_items) returns boolean
language sql stable set search_path=pg_catalog,public,pg_temp as $$
 select case when founder_mfa(r.community_id) then r.state<>'removed'
  when not coalesce(is_active(r.community_id),false) then false
  when not (select (data->>'enabled')::boolean from current_rules(r.community_id,'knowledge')) then false
  else r.state in ('visible','cancelled') or (r.author=me() and r.state<>'removed') end
$$;
-- The only shape in which an item leaves the server. Meeting details go to those who take part.
create function public.library_view(r public.library_items,whole boolean) returns jsonb
language sql stable set search_path=pg_catalog,public,pg_temp as $$
 select jsonb_strip_nulls(jsonb_build_object('id',r.id,'revision',r.revision,'title',r.title,'category',r.category,'type',r.type,
  'body',case when whole then r.body end,'link',case when whole then r.link end,'workshop',r.workshop,'starts_at',r.starts_at,
  'ends_at',r.ends_at,'place',r.place,'seats',r.seats,'minimum',r.minimum,'state',r.state,'at',coalesce(r.published_at,r.created_at),'published_at',r.published_at,
  'edited_at',r.edited_at,'mine',r.author=me(),'author',(select display_name from profiles where id=r.author),
  'reason',case when r.state in ('declined','hidden','cancelled') then r.reason end,
  'status',(select s.status from workshop_signups s where s.item=r.id and s.profile_id=me() and s.status<>'cancelled'),
  'registered',case when r.workshop then (select count(*) from workshop_signups s where s.item=r.id and s.status='registered') end,
  'waiting',case when r.workshop then (select count(*) from workshop_signups s where s.item=r.id and s.status='waiting') end,
  'over',case when r.workshop then r.starts_at<=now() end,
  'has_meeting',case when r.workshop then r.meeting is not null end,
  'meeting',case when whole and (r.author=me() or founder_mfa(r.community_id)
    or (r.state='visible' and exists(select from workshop_signups s where s.item=r.id and s.profile_id=me() and s.status='registered')))
   then r.meeting end))
$$;
create function public.workshop_notify(p uuid,kind text) returns void
language sql set search_path=pg_catalog,public,pg_temp as $$
 insert into notifications(community_id,recipient,kind)
 select s.community_id,s.profile_id,kind from workshop_signups s join library_items i on i.id=s.item
 where s.item=p and s.status in ('registered','waiting') and i.starts_at>now() and s.profile_id<>me()
$$;
-- Give free seats to the first in line. The caller holds the row lock on the workshop.
create function public.fill_workshop(p uuid) returns void
language plpgsql set search_path=pg_catalog,public,pg_temp as $$
declare w library_items; free int;
begin
 select * into strict w from library_items where id=p;
 if w.state<>'visible' or w.starts_at<=now() then return; end if;
 free:=coalesce(w.seats,1000000)-(select count(*) from workshop_signups where item=p and status='registered');
 if free<=0 then return; end if;
 with next as (select s.profile_id from workshop_signups s join memberships m on m.community_id=s.community_id and m.profile_id=s.profile_id
   where s.item=p and s.status='waiting' and m.status='active' order by s.queued_at,s.profile_id limit free),
 moved as (update workshop_signups s set status='registered',changed_at=now() from next
   where s.item=p and s.profile_id=next.profile_id returning s.community_id,s.profile_id)
 insert into notifications(community_id,recipient,kind) select community_id,profile_id,'workshopSeat' from moved;
end $$;

create function public.save_item(c uuid,item_id uuid,expected int,entry jsonb) returns text
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare actor uuid; d jsonb; r library_items; fresh library_items; event boolean; boss boolean; next_state text;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'unsupported isolation'; end if;
 actor:=forum_member(c); boss:=is_founder(c);
 perform 1 from memberships where community_id=c and profile_id=actor and status='active' for update;
 if not found then raise exception 'membership required'; end if;
 select x.data into strict d from current_rules(c,'knowledge') x;
 if jsonb_typeof(entry) is distinct from 'object' or jsonb_typeof(entry->'workshop') is distinct from 'boolean'
  or entry-array['title','category','type','body','link','workshop','starts_at','ends_at','place','seats','minimum','meeting']<>'{}'
 then raise exception 'invalid item'; end if;
 event:=(entry->>'workshop')::boolean;
 select * into r from library_items where id=item_id for update;
 if found and expected=0 and r.community_id=c and r.author=actor and r.revision=1
  and r.title=entry->>'title' and r.body=entry->>'body' then return r.state; end if;
 if found then
  if r.community_id<>c or not (boss or r.author=actor) then raise exception 'unavailable'; end if;
  if r.revision is distinct from expected then raise exception 'stale item'; end if;
  if r.workshop<>event or r.state in ('removed','cancelled','declined') then raise exception 'item locked'; end if;
  -- What the Founder approved is changed only by the Founder.
  if not boss and (r.state='hidden' or (r.state='visible' and (d->>'review')::boolean)) then raise exception 'item locked'; end if;
 elsif expected is distinct from 0 then raise exception 'unavailable';
 end if;
 if not forum_can(c,d,case when event then 'host' else 'suggest' end) then raise exception 'not allowed'; end if;
 if r.id is null and not boss and (select count(*) from library_items where community_id=c and author=actor
   and created_at>=date_trunc('day',now(),'UTC'))>=(d->>'daily')::int then raise exception 'daily library limit'; end if;
 if entry->'category' is distinct from r.category and not exists(select from jsonb_array_elements(d->'categories') x where x.value=entry->'category')
  or not event and entry->'type' is distinct from r.type and not exists(select from jsonb_array_elements(d->'types') x where x.value=entry->'type')
 then raise exception 'unknown category'; end if;
 fresh:=r;
 fresh.id:=item_id; fresh.community_id:=c; fresh.author:=coalesce(r.author,actor); fresh.workshop:=event;
 fresh.title:=entry->>'title'; fresh.category:=entry->'category'; fresh.body:=entry->>'body';
 fresh.type:=case when event then null else entry->'type' end;
 fresh.link:=nullif(entry->>'link','');
 fresh.starts_at:=(entry->>'starts_at')::timestamptz; fresh.ends_at:=(entry->>'ends_at')::timestamptz;
 fresh.place:=nullif(entry->>'place',''); fresh.seats:=(entry->>'seats')::int;
 fresh.minimum:=case when event then coalesce((entry->>'minimum')::numeric,0) else (entry->>'minimum')::numeric end;
 fresh.meeting:=nullif(entry->>'meeting','');
 if event and not isfinite(fresh.starts_at) or event and fresh.ends_at is not null and not isfinite(fresh.ends_at)
  or event and fresh.starts_at is distinct from r.starts_at and not coalesce(fresh.starts_at>now(),false)
 then raise exception 'future date required'; end if;
 next_state:=coalesce(r.state,case when boss or not (d->>'review')::boolean then 'visible' else 'pending' end);
 fresh.state:=next_state;
 fresh.revision:=coalesce(r.revision,0)+1;
 fresh.created_at:=coalesce(r.created_at,now());
 if next_state='visible' then fresh.published_at:=coalesce(r.published_at,now()); end if;
 if r.id is null then
  insert into library_items select fresh.*;
  if next_state='pending' then perform forum_notify(c,'libraryPending'); end if;
 else
  fresh.edited_at:=now();
  if event and (r.starts_at,r.ends_at,r.place,r.meeting) is distinct from (fresh.starts_at,fresh.ends_at,fresh.place,fresh.meeting)
  then fresh.changed_at:=now(); end if;
  update library_items set (revision,title,category,type,body,link,starts_at,ends_at,place,seats,minimum,meeting,edited_at,changed_at)=
   (fresh.revision,fresh.title,fresh.category,fresh.type,fresh.body,fresh.link,fresh.starts_at,fresh.ends_at,fresh.place,fresh.seats,
    fresh.minimum,fresh.meeting,fresh.edited_at,fresh.changed_at) where id=item_id;
  if next_state='visible' and event then
   if fresh.changed_at is distinct from r.changed_at then perform workshop_notify(item_id,'workshopChanged'); end if;
   perform fill_workshop(item_id);
  end if;
  if boss and r.author<>actor then
   insert into audit_log(community_id,actor,operation,entity,old_value,new_value)
   values(c,actor,'edit_library_item',item_id::text,to_jsonb(r.revision),to_jsonb(fresh.revision));
  end if;
 end if;
 return next_state;
end $$;

create function public.withdraw_item(p uuid) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r library_items;
begin
 select * into r from library_items where id=p and author=me() and is_active(community_id) for update;
 if not found or r.state not in ('pending','visible') then raise exception 'unavailable'; end if;
 perform forum_member(r.community_id);
 -- A published workshop stays readable as cancelled, so those who registered know.
 update library_items set state=case when r.workshop and r.state='visible' then 'cancelled' else 'removed' end,
  changed_at=now(),reason=null where id=p;
 if r.workshop and r.state='visible' then perform workshop_notify(p,'workshopCancelled'); end if;
end $$;

create function public.decide_item(p uuid,decision text,why text) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r library_items; to_state text;
begin
 select * into r from library_items where id=p and founder_mfa(community_id) for update;
 if not found then raise exception 'unavailable'; end if;
 perform need_founder(r.community_id);
 to_state:=case when r.state='pending' and decision='approve' then 'visible' when r.state='pending' and decision='decline' then 'declined'
  when r.state='visible' and decision='hide' then 'hidden' when r.state='hidden' and decision='restore' then 'visible'
  when r.state='visible' and r.workshop and decision='cancel' then 'cancelled' end;
 if to_state is null then raise exception 'invalid decision'; end if;
 if decision<>'approve' and coalesce(length(btrim(why)),0)=0 then raise exception 'reason required'; end if;
 update library_items set state=to_state,reason=why,decided_at=now(),
  published_at=case when to_state='visible' then coalesce(published_at,now()) else published_at end,
  changed_at=case when decision in ('hide','cancel') then now() else changed_at end where id=p;
 if r.author<>me() then
  insert into notifications(community_id,recipient,kind) values(r.community_id,r.author,'libraryDecision');
 end if;
 if r.workshop and decision in ('hide','cancel') then perform workshop_notify(p,'workshopCancelled'); end if;
 if r.workshop and decision='restore' then perform fill_workshop(p); end if;
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value,reason)
 values(r.community_id,me(),'decide_library_item',p::text,to_jsonb(r.state),to_jsonb(to_state),why);
end $$;

create function public.join_workshop(p uuid,attend boolean) returns text
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare w library_items; mine workshop_signups; d jsonb; next_status text;
begin
 select * into w from library_items i where i.id=p and i.workshop and is_active(i.community_id) for update;
 if not found or attend is null then raise exception 'unavailable'; end if;
 perform forum_member(w.community_id);
 select * into mine from workshop_signups where item=p and profile_id=me();
 if not attend then
  if mine.status in ('registered','waiting') then
   update workshop_signups set status='cancelled',changed_at=now() where item=p and profile_id=me();
   if mine.status='registered' then perform fill_workshop(p); end if;
  end if;
  return 'cancelled';
 end if;
 select x.data into strict d from current_rules(w.community_id,'knowledge') x;
 if w.state<>'visible' or not (d->>'enabled')::boolean then raise exception 'unavailable'; end if;
 if mine.status in ('registered','waiting') then return mine.status; end if;
 if w.starts_at<=now() then raise exception 'workshop started'; end if;
 -- The balance is a condition only. Nothing is charged.
 if not forum_can(w.community_id,jsonb_build_object('enabled',true,'join','threshold','minimum',w.minimum),'join')
 then raise exception 'balance required'; end if;
 next_status:=case when w.seats is null or (select count(*) from workshop_signups where item=p and status='registered')<w.seats
  then 'registered' else 'waiting' end;
 if next_status='waiting' and not (d->>'waitlist')::boolean then raise exception 'workshop full'; end if;
 insert into workshop_signups values(p,w.community_id,me(),next_status,clock_timestamp(),now())
 on conflict(item,profile_id) do update set status=excluded.status,queued_at=excluded.queued_at,changed_at=excluded.changed_at;
 return next_status;
end $$;

create function public.read_library(c uuid,label jsonb default null,words text default null,before_at timestamptz default null,before_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare rule record; pages jsonb; events jsonb; q text:=lower(btrim(left(words,100)));
begin
 if not coalesce(is_active(c),false) then raise exception 'membership required'; end if;
 select * into strict rule from current_rules(c,'knowledge');
 select jsonb_agg(library_view(x.i,false) order by coalesce((x.i).published_at,(x.i).created_at) desc,(x.i).id desc) into pages from (
  select i from library_items i where i.community_id=c and not i.workshop and library_open(i) and (label is null or i.category=label)
   and (coalesce(q,'')='' or position(q in lower(i.title))>0 or position(q in lower(i.body))>0)
   and (before_at is null or (coalesce(i.published_at,i.created_at),i.id)<(before_at,before_id))
  order by coalesce(i.published_at,i.created_at) desc,i.id desc limit 21) x;
 -- Workshops come with the first page: those ahead by date, then the last ones held.
 if before_at is null then
  select jsonb_agg(library_view(x.i,false) order by x.past,x.near,(x.i).id) into events from (
   select i,i.starts_at<=now() past,abs(extract(epoch from i.starts_at-now())) near from library_items i
   where i.community_id=c and i.workshop and library_open(i) and (label is null or i.category=label)
    and (coalesce(q,'')='' or position(q in lower(i.title))>0 or position(q in lower(i.body))>0)
   order by past,near,i.id limit 100) x;
 end if;
 return jsonb_build_object('version',rule.version,'rules',rule.data,
  'can',jsonb_build_object('suggest',forum_can(c,rule.data,'suggest'),'host',forum_can(c,rule.data,'host')),
  'pages',coalesce(pages,'[]'),'workshops',coalesce(events,'[]'));
end $$;
create function public.read_item(p uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare r library_items; people jsonb; forum uuid;
begin
 select * into r from library_items where id=p;
 if not found or not coalesce(library_open(r),false) then raise exception 'unavailable'; end if;
 if r.workshop and (r.author=me() or founder_mfa(r.community_id)) then
  select coalesce(jsonb_agg(jsonb_build_object('name',q.display_name,'status',s.status) order by s.status,s.queued_at,s.profile_id),'[]') into people
  from workshop_signups s join profiles q on q.id=s.profile_id where s.item=p and s.status<>'cancelled';
 end if;
 select t.topic into forum from topic_records t join forum_posts f on f.id=t.topic where t.area='knowledge' and t.record=p and forum_open(f);
 return library_view(r,true)||jsonb_strip_nulls(jsonb_build_object('people',people,'topic',forum,
  'place_in_line',(select count(*) from workshop_signups s join workshop_signups m on m.item=s.item and m.profile_id=me() and m.status='waiting'
    where s.item=p and s.status='waiting' and (s.queued_at,s.profile_id)<=(m.queued_at,m.profile_id))));
end $$;
create function public.library_queue(c uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 perform need_founder(c);
 return (select coalesce(jsonb_agg(library_view(i,false) order by i.created_at,i.id),'[]') from library_items i
  where i.community_id=c and i.state='pending');
end $$;
-- The caller's own events, with the exact time of the notice each one sent.
create function public.library_events(c uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'at',at,'item',item,'title',title) order by at desc),'[]') from (
  select 'libraryDecision' kind,i.decided_at at,i.id item,i.title from library_items i
   where i.community_id=c and i.author=me() and i.decided_at is not null and library_open(i)
  union all
  select k.kind,case k.kind when 'workshopSeat' then s.changed_at else i.changed_at end,i.id,i.title
   from workshop_signups s join library_items i on i.id=s.item
   cross join unnest(array['workshopSeat','workshopChanged','workshopCancelled']) k(kind)
   where i.community_id=c and s.profile_id=me() and s.status<>'cancelled' and library_open(i)
    and case k.kind when 'workshopSeat' then s.status='registered' when 'workshopChanged' then i.state='visible' else i.state='cancelled' end
    and (k.kind='workshopSeat' or i.changed_at is not null)
  order by at desc limit 50) x
$$;

create function public.discuss_record(c uuid,kind text,record_id uuid,post_id uuid,heading text,category jsonb,content text)
returns text language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare result text; r library_items;
begin
 perform forum_member(c);
 -- A later area adds its own visibility check here.
 if kind='knowledge' then
  select * into r from library_items where id=record_id and community_id=c for share;
 end if;
 if r.id is null or r.state not in ('visible','cancelled') or not library_open(r) then raise exception 'unavailable'; end if;
 result:=submit_post(c,post_id,null,heading,category,content,null);
 insert into topic_records as t(area,record,topic) values(kind,record_id,post_id)
 on conflict(area,record) do update set topic=excluded.topic
 where t.topic=excluded.topic or exists(select from forum_posts f where f.id=t.topic and f.state in ('declined','removed'));
 if not found then raise exception 'discussion exists'; end if;
 return result;
end $$;
create function public.topic_source(p uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select coalesce(jsonb_agg(jsonb_build_object('area',t.area,'id',i.id,'title',i.title)),'[]')
 from topic_records t join library_items i on t.area='knowledge' and i.id=t.record where t.topic=p and library_open(i)
$$;

revoke execute on function public.library_open(public.library_items),public.library_view(public.library_items,boolean),
 public.workshop_notify(uuid,text),public.fill_workshop(uuid),public.save_item(uuid,uuid,int,jsonb),public.withdraw_item(uuid),
 public.decide_item(uuid,text,text),public.join_workshop(uuid,boolean),public.read_library(uuid,jsonb,text,timestamptz,uuid),
 public.read_item(uuid),public.library_queue(uuid),public.library_events(uuid),
 public.discuss_record(uuid,text,uuid,uuid,text,jsonb,text),public.topic_source(uuid)
 from public,anon,authenticated,service_role;
grant execute on function public.save_item(uuid,uuid,int,jsonb),public.withdraw_item(uuid),
 public.decide_item(uuid,text,text),public.join_workshop(uuid,boolean),public.read_library(uuid,jsonb,text,timestamptz,uuid),
 public.read_item(uuid),public.library_queue(uuid),public.library_events(uuid),
 public.discuss_record(uuid,text,uuid,uuid,text,jsonb,text),public.topic_source(uuid)
 to authenticated;
insert into public.schema_migrations(version) values(56);
commit;
