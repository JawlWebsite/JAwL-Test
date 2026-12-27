begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,56))
 then raise exception 'Migration order error before 0057'; end if;
end $$;

insert into public.rule_areas(area,fields,defaults) values('reuse',$json$[
 {"key":"enabled","type":"switch","label":{"he":"מאגר הזבל פתוח","en":"The reuse store is open"}},
 {"key":"offer","type":"who","label":{"he":"מי מציע חפץ","en":"Who can offer an object"}},
 {"key":"request","type":"who","label":{"he":"מי מבקש חפץ","en":"Who can request an object"}},
 {"key":"minimum","type":"number","min":0,"max":1000000000000,"label":{"he":"יתרה נדרשת ב-JAwL, ללא תשלום","en":"Required JAwL balance, nothing is charged"}},
 {"key":"approval","type":"switch","label":{"he":"נדרש אישור המייסד לכל בקשה","en":"The Founder approves each request"}},
 {"key":"uses","type":"choice","label":{"he":"מה אפשר לבקש","en":"What members can request"},"options":[
  {"value":"both","label":{"he":"השאלה או קבלה לתמיד","en":"To borrow or to keep"}},
  {"value":"borrow","label":{"he":"השאלה בלבד","en":"To borrow only"}},
  {"value":"keep","label":{"he":"קבלה לתמיד בלבד","en":"To keep only"}}]},
 {"key":"line","type":"switch","label":{"he":"תור לחפץ שאינו זמין","en":"A line for an object that is out"}},
 {"key":"days","type":"whole","min":1,"max":365,"label":{"he":"ימי השאלה לכל היותר","en":"Longest loan in days"}},
 {"key":"held","type":"whole","min":1,"max":100,"label":{"he":"השאלות ובקשות פתוחות לחבר","en":"Open loans and requests per member"}},
 {"key":"daily","type":"whole","min":1,"max":100,"label":{"he":"הצעות ביום לחבר","en":"Offers per member per day"}},
 {"key":"categories","type":"names","max":20,"label":{"he":"קטגוריות","en":"Categories"}},
 {"key":"conditions","type":"names","max":20,"label":{"he":"מצבי חפץ","en":"Object conditions"}},
 {"key":"guide","type":"text","max":1000,"optional":true,"label":{"he":"הסבר לחברים (לא חובה)","en":"Guidance for members (optional)"}}
]$json$,$json${"enabled":true,"offer":"members","request":"members","minimum":0,"approval":true,"uses":"both","line":true,
 "days":14,"held":3,"daily":5,
 "categories":[{"he":"כללי","en":"General"},{"he":"אלקטרוניקה","en":"Electronics"},{"he":"כלי עבודה","en":"Tools"},{"he":"בית","en":"Home"}],
 "conditions":[{"he":"תקין","en":"Works"},{"he":"דורש תיקון","en":"Needs repair"},{"he":"לחלקים","en":"For parts"}]
}$json$);
do $$ begin
 if not valid_rules('reuse',(select defaults from rule_areas where area='reuse')) then raise exception 'Rule definitions mismatch'; end if;
end $$;

-- Objects only. There is no price, value or payment here.
create table public.store_objects(
 id uuid primary key,
 community_id uuid not null,
 donor uuid not null,
 revision int not null default 1,
 title text not null check(length(title)<=120 and title ~ '[^[:space:]]'),
 category jsonb not null,
 condition jsonb not null,
 body text not null check(length(body)<=2000),
 photo text not null unique references public.proof_claims,
 state text not null check(state in ('offered','available','out','kept','declined','removed','retired')),
 created_at timestamptz not null default now(),
 received_at timestamptz,
 edited_at timestamptz,
 decided_at timestamptz,
 reason text check(length(reason)<=1000),
 foreign key(community_id,donor) references public.memberships
);
create index store_list on public.store_objects(community_id,state,received_at,id);
create index store_daily on public.store_objects(community_id,donor,created_at);
-- One row for each request, never reused. Together they are the history of an object.
create table public.store_requests(
 id uuid primary key,
 object uuid not null references public.store_objects,
 community_id uuid not null,
 profile_id uuid not null,
 kind text not null check(kind in ('borrow','keep')),
 days int check(days between 1 and 365),
 note text check(length(note)<=1000),
 state text not null check(state in ('waiting','out','returned','kept','lost','declined','cancelled')),
 created_at timestamptz not null,
 handed_at timestamptz,
 due_at timestamptz,
 closed_at timestamptz,
 reason text check(length(reason)<=1000),
 check((kind='borrow')=(days is not null)),
 check((due_at is not null)=(kind='borrow' and handed_at is not null)),
 foreign key(community_id,profile_id) references public.memberships
);
create unique index store_one_holder on public.store_requests(object) where state in ('out','kept');
create unique index store_one_request on public.store_requests(object,profile_id) where state in ('waiting','out');
create index store_line on public.store_requests(object,created_at);
create index store_member on public.store_requests(profile_id,community_id,created_at);
alter table public.store_objects enable row level security;
alter table public.store_requests enable row level security;
revoke all on public.store_objects,public.store_requests from public,anon,authenticated,service_role;

-- An object that left the store stays visible to its donor and to whoever kept it.
create function public.store_open(o public.store_objects) returns boolean
language sql stable set search_path=pg_catalog,public,pg_temp as $$
 select case when founder_mfa(o.community_id) then o.state<>'removed'
  when not coalesce(is_active(o.community_id),false) or o.state='removed' then false
  when o.donor=me() or exists(select from store_requests r where r.object=o.id and r.profile_id=me() and r.state in ('out','kept')) then true
  else o.state in ('available','out') and (select (data->>'enabled')::boolean from current_rules(o.community_id,'reuse')) end
$$;
-- The private bucket asks this for every download.
create function public.store_photo(path text) returns boolean
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select exists(select from store_objects o where o.photo=path and store_open(o))
$$;
create policy store_photo on storage.objects for select to authenticated using(
 bucket_id='jawl-proof' and public.store_photo(name));

-- The only shape in which an object leaves the server. Who holds it is for the Founder.
create function public.store_view(o public.store_objects,whole boolean) returns jsonb
language sql stable set search_path=pg_catalog,public,pg_temp as $$
 select jsonb_strip_nulls(jsonb_build_object('id',o.id,'revision',o.revision,'title',o.title,'category',o.category,'condition',o.condition,
  'body',case when whole then o.body end,'photo',o.photo,'state',o.state,'at',coalesce(o.received_at,o.created_at),'edited_at',o.edited_at,
  'mine',o.donor=me(),'author',(select display_name from profiles where id=o.donor),
  'reason',case when o.donor=me() or founder_mfa(o.community_id) then o.reason end,
  'back_at',(select r.due_at from store_requests r where r.object=o.id and r.state='out'
   and (r.due_at>now() or r.profile_id=me() or founder_mfa(o.community_id))),
  'waiting',(select count(*) from store_requests r where r.object=o.id and r.state='waiting'),
  'request',(select jsonb_build_object('id',r.id,'kind',r.kind,'days',r.days,'state',r.state,'due_at',r.due_at,'late',coalesce(r.state='out' and r.due_at<now(),false),
    'reason',case when r.state='declined' then r.reason end,
    'line',case when r.state='waiting' then (select count(*) from store_requests w where w.object=o.id and w.state='waiting' and (w.created_at,w.id)<=(r.created_at,r.id)) end)
   from store_requests r where r.object=o.id and r.profile_id=me() and r.state<>'cancelled' order by r.created_at desc limit 1)))
$$;
create function public.store_tell(r public.store_requests,kind text) returns void
language sql set search_path=pg_catalog,public,pg_temp as $$
 insert into notifications(community_id,recipient,kind) select r.community_id,r.profile_id,kind where r.profile_id<>me()
$$;
-- The caller of the next three functions holds the row lock on the object.
create function public.store_hand(p uuid) returns void
language plpgsql set search_path=pg_catalog,public,pg_temp as $$
declare r store_requests;
begin
 update store_requests set state=case kind when 'keep' then 'kept' else 'out' end,handed_at=now(),
  due_at=case kind when 'borrow' then now()+make_interval(days=>days) end where id=p returning * into strict r;
 update store_objects set state=r.state where id=r.object;
 perform store_tell(r,'storeApproved');
 if r.state='kept' then perform store_clear(r.object,null); end if;
end $$;
create function public.store_next(p uuid) returns void
language plpgsql set search_path=pg_catalog,public,pg_temp as $$
declare o store_objects; next uuid;
begin
 select * into strict o from store_objects where id=p;
 if o.state<>'available' or (select (data->>'approval')::boolean or not (data->>'enabled')::boolean from current_rules(o.community_id,'reuse')) then return; end if;
 select r.id into next from store_requests r join memberships m on m.community_id=r.community_id and m.profile_id=r.profile_id
  where r.object=p and r.state='waiting' and m.status='active' order by r.created_at,r.id limit 1;
 if next is not null then
  perform store_hand(next);
  perform forum_notify(o.community_id,'storeOut');
 end if;
end $$;
-- Nobody waits for an object that is gone.
create function public.store_clear(p uuid,why text) returns void
language plpgsql set search_path=pg_catalog,public,pg_temp as $$
declare r store_requests;
begin
 for r in update store_requests set state='declined',closed_at=now(),reason=why where object=p and state='waiting' returning * loop
  perform store_tell(r,'storeDeclined');
 end loop;
end $$;

create function public.save_object(c uuid,object_id uuid,expected int,entry jsonb) returns text
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare actor uuid; d jsonb; o store_objects; path text:=c||'/'||object_id||'.jpg'; boss boolean;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'unsupported isolation'; end if;
 actor:=forum_member(c); boss:=is_founder(c);
 perform 1 from memberships where community_id=c and profile_id=actor and status='active' for update;
 if not found then raise exception 'membership required'; end if;
 if jsonb_typeof(entry) is distinct from 'object' or entry-array['title','category','condition','body']<>'{}' then raise exception 'invalid item'; end if;
 select x.data into strict d from current_rules(c,'reuse') x;
 select * into o from store_objects where id=object_id for update;
 if found and expected=0 and o.community_id=c and o.donor=actor and o.revision=1
  and o.title=entry->>'title' and o.body=entry->>'body' then return o.state; end if;
 if found then
  if o.community_id<>c or not (boss or o.donor=actor) then raise exception 'unavailable'; end if;
  if o.revision is distinct from expected then raise exception 'stale item'; end if;
  if o.state not in ('offered','available','out') or not (boss or o.state='offered') then raise exception 'item locked'; end if;
 elsif expected is distinct from 0 then raise exception 'unavailable';
 end if;
 if not forum_can(c,d,'offer') then raise exception 'not allowed'; end if;
 if entry->'category' is distinct from o.category and not exists(select from jsonb_array_elements(d->'categories') x where x.value=entry->'category')
  or entry->'condition' is distinct from o.condition and not exists(select from jsonb_array_elements(d->'conditions') x where x.value=entry->'condition')
 then raise exception 'unknown category'; end if;
 if o.id is null then
  if not boss and (select count(*) from store_objects where community_id=c and donor=actor
    and created_at>=date_trunc('day',now(),'UTC'))>=(d->>'daily')::int then raise exception 'daily store limit'; end if;
  -- The same check and the same single use as evidence, so a photo of an object cannot also earn points.
  insert into proof_claims(proof,photo_key,event_id) values(path,gen_random_uuid(),object_id);
  insert into store_objects(id,community_id,donor,title,category,condition,body,photo,state,received_at)
  values(object_id,c,actor,entry->>'title',entry->'category',entry->'condition',entry->>'body',path,
   case when boss then 'available' else 'offered' end,case when boss then now() end) returning * into o;
  if not boss then perform forum_notify(c,'storeOffer'); end if;
 else
  update store_objects set (title,category,condition,body,revision,edited_at)=
   (entry->>'title',entry->'category',entry->'condition',entry->>'body',revision+1,now()) where id=object_id;
  if o.donor<>actor then
   insert into audit_log(community_id,actor,operation,entity,old_value,new_value)
   values(c,actor,'edit_store_object',object_id::text,to_jsonb(o.revision),to_jsonb(o.revision+1));
  end if;
 end if;
 return o.state;
end $$;
create function public.withdraw_object(p uuid) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 update store_objects set state='removed' where id=p and donor=me() and state='offered' and is_active(community_id);
 if not found then raise exception 'unavailable'; end if;
end $$;

create function public.decide_object(p uuid,decision text,why text) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare o store_objects; to_state text;
begin
 select * into o from store_objects where id=p and founder_mfa(community_id) for update;
 if not found then raise exception 'unavailable'; end if;
 perform need_founder(o.community_id);
 to_state:=case when o.state='offered' and decision='receive' then 'available' when o.state='offered' and decision='decline' then 'declined'
  when o.state='available' and decision='retire' then 'retired' when o.state='retired' and decision='restore' then 'available' end;
 if to_state is null then raise exception 'invalid decision'; end if;
 if decision<>'receive' and coalesce(length(btrim(why)),0)=0 then raise exception 'reason required'; end if;
 update store_objects set state=to_state,reason=why,decided_at=now(),
  received_at=case when to_state='available' then coalesce(received_at,now()) else received_at end where id=p;
 if o.donor<>me() then
  insert into notifications(community_id,recipient,kind) values(o.community_id,o.donor,'storeDecision');
 end if;
 if decision='retire' then perform store_clear(p,why); end if;
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value,reason)
 values(o.community_id,me(),'decide_store_object',p::text,to_jsonb(o.state),to_jsonb(to_state),why);
end $$;

create function public.request_object(p uuid,request_id uuid,want text,for_days int,explain text) returns text
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare o store_objects; prior store_requests; d jsonb; actor uuid;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'unsupported isolation'; end if;
 select * into o from store_objects where id=p;
 if not found or not coalesce(store_open(o),false) then raise exception 'unavailable'; end if;
 actor:=forum_member(o.community_id);
 -- One request at a time for each member, so the limit cannot be raced. Then the object.
 perform 1 from memberships where community_id=o.community_id and profile_id=actor and status='active' for update;
 if not found then raise exception 'membership required'; end if;
 select * into strict o from store_objects where id=p for update;
 select * into prior from store_requests where id=request_id;
 if found then
  if prior.object=p and prior.profile_id=actor then return prior.state; end if;
  raise exception 'conflicting request';
 end if;
 if o.state not in ('available','out') then raise exception 'unavailable'; end if;
 if exists(select from store_requests where object=p and profile_id=actor and state in ('waiting','out')) then raise exception 'already requested'; end if;
 select x.data into strict d from current_rules(o.community_id,'reuse') x;
 -- The balance is a condition only. Nothing is charged.
 if not forum_can(o.community_id,d,'request') then raise exception 'not allowed'; end if;
 if want is null or want not in ('borrow','keep') or d->>'uses' not in ('both',want) then raise exception 'not allowed'; end if;
 if want='borrow' and coalesce(for_days not between 1 and (d->>'days')::int,true) then raise exception 'invalid days'; end if;
 if not (d->>'line')::boolean and (o.state='out' or exists(select from store_requests where object=p and state='waiting')) then raise exception 'object taken'; end if;
 if not is_founder(o.community_id) and (select count(*) from store_requests where community_id=o.community_id and profile_id=actor
   and state in ('waiting','out'))>=(d->>'held')::int then raise exception 'store limit'; end if;
 insert into store_requests(id,object,community_id,profile_id,kind,days,note,state,created_at)
 values(request_id,p,o.community_id,actor,want,case want when 'borrow' then for_days end,nullif(btrim(explain),''),'waiting',clock_timestamp());
 if (d->>'approval')::boolean then perform forum_notify(o.community_id,'storeRequest'); else perform store_next(p); end if;
 return (select state from store_requests where id=request_id);
end $$;
create function public.cancel_request(p uuid) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 perform 1 from store_objects where id=(select object from store_requests where id=p) for update;
 update store_requests set state='cancelled',closed_at=now() where id=p and profile_id=me() and state='waiting' and is_active(community_id);
 if not found then raise exception 'unavailable'; end if;
end $$;
create function public.decide_request(p uuid,decision text,why text) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r store_requests; o store_objects;
begin
 select x.* into o from store_objects x join store_requests q on q.object=x.id where q.id=p and founder_mfa(x.community_id) for update of x;
 if not found then raise exception 'unavailable'; end if;
 perform need_founder(o.community_id);
 select * into strict r from store_requests where id=p;
 if not coalesce(case decision when 'approve' then r.state='waiting' and o.state='available' when 'decline' then r.state='waiting'
   when 'return' then r.state='out' when 'lost' then r.state='out' end,false) then raise exception 'invalid decision'; end if;
 if decision in ('decline','lost') and coalesce(length(btrim(why)),0)=0 then raise exception 'reason required'; end if;
 if decision='approve' then
  if not exists(select from memberships where community_id=r.community_id and profile_id=r.profile_id and status='active') then raise exception 'membership required'; end if;
  perform store_hand(p);
 elsif decision='decline' then
  update store_requests set state='declined',closed_at=now(),reason=why where id=p;
  perform store_tell(r,'storeDeclined');
 else
  update store_requests set state=case decision when 'lost' then 'lost' else 'returned' end,closed_at=now(),reason=why where id=p;
  update store_objects set state=case decision when 'lost' then 'retired' else 'available' end,
   reason=case decision when 'lost' then why else reason end where id=o.id;
  perform store_tell(r,'storeClosed');
  if decision='lost' then perform store_clear(o.id,null); else perform store_next(o.id); end if;
 end if;
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value,reason)
 values(o.community_id,me(),'decide_store_request',p::text,to_jsonb(r.state),to_jsonb(decision),why);
end $$;

create function public.read_store(c uuid,label jsonb default null,words text default null,closed boolean default false,before_at timestamptz default null,before_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare rule record; rows jsonb; own jsonb; q text:=lower(btrim(left(words,100)));
begin
 if not coalesce(is_active(c),false) then raise exception 'membership required'; end if;
 select * into strict rule from current_rules(c,'reuse');
 select jsonb_agg(store_view(x.o,false) order by coalesce((x.o).received_at,(x.o).created_at) desc,(x.o).id desc) into rows from (
  select o from store_objects o where o.community_id=c and store_open(o)
   and case when closed then founder_mfa(c) and o.state in ('kept','declined','retired') else o.state in ('available','out') end
   and ((rule.data->>'enabled')::boolean or founder_mfa(c)) and (label is null or o.category=label)
   and (coalesce(q,'')='' or position(q in lower(o.title))>0 or position(q in lower(o.body))>0)
   and (before_at is null or (coalesce(o.received_at,o.created_at),o.id)<(before_at,before_id))
  order by coalesce(o.received_at,o.created_at) desc,o.id desc limit 21) x;
 -- What the caller offered, asked for or holds, with the first page.
 if before_at is null and not closed then
  select jsonb_agg(store_view(x.o,false) order by (x.o).created_at desc,(x.o).id) into own from (
   select o from store_objects o where o.community_id=c and store_open(o) and (o.donor=me()
    or exists(select from store_requests r where r.object=o.id and r.profile_id=me() and r.state in ('waiting','out','kept')))
   order by o.created_at desc,o.id limit 50) x;
 end if;
 return jsonb_build_object('version',rule.version,'rules',rule.data,
  'can',jsonb_build_object('offer',forum_can(c,rule.data,'offer'),'request',forum_can(c,rule.data,'request')),
  'objects',coalesce(rows,'[]'),'own',coalesce(own,'[]'));
end $$;
create function public.read_object(p uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare o store_objects; forum uuid; past jsonb;
begin
 select * into o from store_objects where id=p;
 if not found or not coalesce(store_open(o),false) then raise exception 'unavailable'; end if;
 select t.topic into forum from topic_records t join forum_posts f on f.id=t.topic where t.area='reuse' and t.record=p and forum_open(f);
 if founder_mfa(o.community_id) then
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',r.id,'name',q.display_name,'kind',r.kind,'days',r.days,'note',r.note,'state',r.state,
   'asked_at',r.created_at,'handed_at',r.handed_at,'due_at',r.due_at,'closed_at',r.closed_at,'late',r.state='out' and r.due_at<now(),'reason',r.reason))
   order by r.created_at,r.id),'[]') into past from store_requests r join profiles q on q.id=r.profile_id where r.object=p;
 end if;
 return store_view(o,true)||jsonb_strip_nulls(jsonb_build_object('topic',forum,'history',past));
end $$;
-- What waits for the Founder: offers, requests that can be approved, and loans by date.
create function public.store_queue(c uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 perform need_founder(c);
 return jsonb_build_object(
  'offers',(select coalesce(jsonb_agg(store_view(o,false) order by o.created_at,o.id),'[]') from store_objects o where o.community_id=c and o.state='offered'),
  'requests',(select coalesce(jsonb_agg(store_view(o,false) order by o.received_at,o.id),'[]') from store_objects o where o.community_id=c and o.state='available'
    and exists(select from store_requests r where r.object=o.id and r.state='waiting')),
  'loans',(select coalesce(jsonb_agg(store_view(o,false)||jsonb_build_object('holder',q.display_name,'late',r.due_at<now()) order by r.due_at,o.id),'[]')
    from store_requests r join store_objects o on o.id=r.object join profiles q on q.id=r.profile_id where o.community_id=c and r.state='out'));
end $$;
-- The caller's own events, with the exact time of the notice each one sent.
create function public.store_events(c uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'at',at,'object',object,'title',title) order by at desc),'[]') from (
  select 'storeDecision' kind,o.decided_at at,o.id object,o.title from store_objects o
   where o.community_id=c and o.donor=me() and o.decided_at is not null and store_open(o)
  union all
  select k.kind,case k.kind when 'storeApproved' then r.handed_at else r.closed_at end,o.id,o.title
   from store_requests r join store_objects o on o.id=r.object cross join unnest(array['storeApproved','storeDeclined','storeClosed']) k(kind)
   where o.community_id=c and r.profile_id=me() and store_open(o)
    and case k.kind when 'storeApproved' then r.handed_at is not null when 'storeDeclined' then r.state='declined' else r.state in ('returned','lost') end
  order by at desc limit 50) x
$$;

-- One place that says which record of an area may be discussed. A later area adds a branch here.
create function public.area_record(kind text,record_id uuid) returns table(community_id uuid,title text,discussed boolean)
language sql stable set search_path=pg_catalog,public,pg_temp as $$
 select i.community_id,i.title,i.state in ('visible','cancelled') from library_items i where kind='knowledge' and i.id=record_id and library_open(i)
 union all
 select o.community_id,o.title,o.state in ('available','out') from store_objects o where kind='reuse' and o.id=record_id and store_open(o)
$$;
create or replace function public.discuss_record(c uuid,kind text,record_id uuid,post_id uuid,heading text,category jsonb,content text)
returns text language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare result text;
begin
 perform forum_member(c);
 if not exists(select from area_record(kind,record_id) r where r.community_id=c and r.discussed) then raise exception 'unavailable'; end if;
 result:=submit_post(c,post_id,null,heading,category,content,null);
 insert into topic_records as t(area,record,topic) values(kind,record_id,post_id)
 on conflict(area,record) do update set topic=excluded.topic
 where t.topic=excluded.topic or exists(select from forum_posts f where f.id=t.topic and f.state in ('declined','removed'));
 if not found then raise exception 'discussion exists'; end if;
 return result;
end $$;
create or replace function public.topic_source(p uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select coalesce(jsonb_agg(jsonb_build_object('area',t.area,'id',t.record,'title',r.title)),'[]')
 from topic_records t cross join lateral area_record(t.area,t.record) r where t.topic=p
$$;

revoke execute on function public.store_open(public.store_objects),public.store_photo(text),public.store_view(public.store_objects,boolean),
 public.store_tell(public.store_requests,text),public.store_hand(uuid),public.store_next(uuid),public.store_clear(uuid,text),
 public.save_object(uuid,uuid,int,jsonb),public.withdraw_object(uuid),public.decide_object(uuid,text,text),
 public.request_object(uuid,uuid,text,int,text),public.cancel_request(uuid),public.decide_request(uuid,text,text),
 public.read_store(uuid,jsonb,text,boolean,timestamptz,uuid),public.read_object(uuid),public.store_queue(uuid),public.store_events(uuid),
 public.area_record(text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.store_photo(text),
 public.save_object(uuid,uuid,int,jsonb),public.withdraw_object(uuid),public.decide_object(uuid,text,text),
 public.request_object(uuid,uuid,text,int,text),public.cancel_request(uuid),public.decide_request(uuid,text,text),
 public.read_store(uuid,jsonb,text,boolean,timestamptz,uuid),public.read_object(uuid),public.store_queue(uuid),public.store_events(uuid)
 to authenticated;
insert into public.schema_migrations(version) values(57);
commit;
