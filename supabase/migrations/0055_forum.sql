begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,54))
 then raise exception 'Migration order error before 0055'; end if;
end $$;

-- An optional sixth tab. Saved five-tab layouts stay valid and unchanged.
create or replace function public.valid_navigation_settings(d jsonb) returns boolean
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
 or jsonb_array_length(nav->'tabs') not in (5,6)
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
    or coalesce(tab->>'id','') not in ('spiral','report','wallet','governance','community','account')
    or tab->>'id'=any(seen) or jsonb_typeof(tab->'visible') is distinct from 'boolean'
    or coalesce(tab->>'icon','') not in ('◎','✎','◈','✓','●','☀','✿','★')
    or not valid_base_settings(jsonb_build_object('public',jsonb_build_object('intro',tab->'label')))
    or length(tab#>>'{label,en}')>30 or length(tab#>>'{label,he}')>30
    or tab#>>'{label,en}' !~ '[^[:space:]]' or tab#>>'{label,he}' !~ '[^[:space:]]'
   then return false; end if;
   seen:=array_append(seen,tab->>'id');
   if tab->'visible'='true' then enabled:=array_append(enabled,tab->>'id'); end if;
 end loop;
 return seen @> array['spiral','report','wallet','governance','account']
  and 'account'=any(enabled) and coalesce(nav->>'home','')=any(enabled);
end $$;

-- Founder rules for community areas. Append only, so an earlier version can be
-- published again. Later areas extend the check and valid_rules().
create table public.community_rules(
 community_id uuid not null references public.communities,
 area text not null check(area in ('forum')),
 version int not null check(version>0),
 data jsonb not null,
 decision uuid references public.proposals,
 created_at timestamptz not null default now(),
 primary key(community_id,area,version)
);
create trigger immutable_rules before update or delete or truncate on public.community_rules
 for each statement execute function public.forbid_change();
alter table public.community_rules enable row level security;
revoke all on public.community_rules from public,anon,authenticated,service_role;
grant select on public.community_rules to authenticated;
create policy rules_member on public.community_rules for select to authenticated using(public.is_active(community_id));

create function public.valid_rules(kind text,d jsonb) returns boolean
language plpgsql immutable set search_path=pg_catalog,public,pg_temp as $$
declare item jsonb; k text;
begin
 if kind is distinct from 'forum' or jsonb_typeof(d) is distinct from 'object' or length(d::text)>20000
  or d-array['enabled','start','reply','minimum','review','topics','replies','categories','guide']<>'{}'
  or jsonb_typeof(d->'enabled') is distinct from 'boolean'
  or coalesce(d->>'start','') not in ('members','threshold','founder')
  or coalesce(d->>'reply','') not in ('members','threshold','founder')
  or coalesce(d->>'review','') not in ('none','topics','all')
  or jsonb_typeof(d->'minimum') is distinct from 'number'
  or jsonb_typeof(d->'categories') is distinct from 'array'
 then return false; end if;
 if (d->>'minimum')::numeric not between 0 and 1e12 then return false; end if;
 foreach k in array array['topics','replies'] loop
  if jsonb_typeof(d->k) is distinct from 'number' or d->>k !~ '^[0-9]{1,4}$' or (d->>k)::int not between 1 and 1000
  then return false; end if;
 end loop;
 if jsonb_array_length(d->'categories') not between 1 and 20
  or (select count(distinct value) from jsonb_array_elements(d->'categories'))<>jsonb_array_length(d->'categories')
 then return false; end if;
 for item in select value from jsonb_array_elements(d->'categories') loop
  if not coalesce(valid_public_copy(item),false) or length(item->>'he')>60 or length(item->>'en')>60 then return false; end if;
 end loop;
 if d?'guide' and (not coalesce(valid_public_copy(d->'guide'),false)
  or length(d#>>'{guide,he}')>1000 or length(d#>>'{guide,en}')>1000) then return false; end if;
 return true;
end $$;

-- Version 0 is the approved starting point until the Founder publishes a change.
create function public.current_rules(c uuid,kind text) returns table(version int,data jsonb)
language sql stable set search_path=pg_catalog,public,pg_temp as $$
 (select r.version,r.data from community_rules r where r.community_id=c and r.area=kind order by r.version desc limit 1)
 union all
 select 0,'{"enabled":true,"start":"members","reply":"members","minimum":0,"review":"none","topics":5,"replies":50,
  "categories":[{"he":"כללי","en":"General"},{"he":"אנרגיה","en":"Energy"},{"he":"רעיונות להחלטה","en":"Ideas for a decision"}]}'::jsonb
 where kind='forum' and not exists(select from community_rules r where r.community_id=c and r.area=kind)
$$;

create function public.set_rules(c uuid,kind text,expected int,rules jsonb,decided uuid default null)
returns int language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare cur int;
begin
 perform need_founder(c);
 perform 1 from communities where id=c for update;
 select coalesce(max(version),0) into cur from community_rules where community_id=c and area=kind;
 if expected is distinct from cur then raise exception 'stale rules'; end if;
 if not coalesce(valid_rules(kind,rules),false) then raise exception 'invalid rules'; end if;
 -- A vote never changes rules by itself. The Founder may cite the vote carried out.
 if decided is not null and not exists(select from proposals where id=decided and community_id=c and passed)
 then raise exception 'approved decision required'; end if;
 insert into community_rules(community_id,area,version,data,decision) values(c,kind,cur+1,rules,decided);
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value)
 values(c,me(),'community_rules',coalesce(decided,c)::text,jsonb_build_object('area',kind,'version',cur),
  jsonb_build_object('area',kind,'version',cur+1));
 return cur+1;
end $$;

-- A topic has a title and category. A reply points to its topic.
create table public.forum_posts(
 id uuid primary key,
 community_id uuid not null,
 author uuid not null,
 topic uuid references public.forum_posts,
 title text check(length(title)<=120 and title ~ '[^[:space:]]'),
 category jsonb,
 body text not null check(length(body)<=4000 and body ~ '[^[:space:]]'),
 state text not null check(state in ('pending','visible','declined','hidden','removed')),
 closed boolean not null default false,
 created_at timestamptz not null default now(),
 published_at timestamptz,
 edited_at timestamptz,
 decided_at timestamptz,
 reason text check(length(reason)<=1000),
 check((topic is null)=(title is not null) and (topic is null)=(category is not null)),
 check(topic is null or not closed),
 foreign key(community_id,author) references public.memberships
);
create index forum_replies on public.forum_posts(topic,created_at,id);
create index forum_daily on public.forum_posts(community_id,author,created_at);
create table public.forum_reports(
 id uuid primary key default gen_random_uuid(),
 post uuid not null references public.forum_posts,
 community_id uuid not null,
 reporter uuid not null,
 details text not null check(length(details)<=1000 and details ~ '[^[:space:]]'),
 -- What was reported, in case the author edits it afterwards.
 seen text not null,
 created_at timestamptz not null default now(),
 decided_at timestamptz,
 foreign key(community_id,reporter) references public.memberships
);
create unique index forum_open_report on public.forum_reports(post,reporter) where decided_at is null;
create index forum_reporter on public.forum_reports(reporter,created_at);
-- Each proposal has at most one discussion. One discussion may lead to several proposals.
create table public.forum_links(
 proposal uuid primary key references public.proposals,
 topic uuid not null references public.forum_posts
);
create index forum_link_topic on public.forum_links(topic);
alter table public.forum_posts enable row level security;
alter table public.forum_reports enable row level security;
alter table public.forum_links enable row level security;
-- No direct reads. The functions below remove hidden text before it leaves the server.
revoke all on public.forum_posts,public.forum_reports,public.forum_links from public,anon,authenticated,service_role;

create function public.forum_can(c uuid,d jsonb,op text) returns boolean
language sql stable set search_path=pg_catalog,public,pg_temp as $$
 select coalesce(is_active(c),false) and (d->>'enabled')::boolean and case
  when is_founder(c) then founder_mfa(c)
  when d->>op='members' then true
  when d->>op='threshold' then coalesce((select b.balance from balances b join assets a on a.id=b.asset_id
    join branches r on r.id=a.branch_id
    where a.community_id=c and a.symbol='JAwL' and r.key='energy' and b.profile_id=me()),0)>=(d->>'minimum')::numeric
  else false end
$$;
create function public.forum_member(c uuid) returns uuid
language plpgsql set search_path=pg_catalog,public,pg_temp as $$
begin
 if not coalesce(is_active(c),false) then raise exception 'membership required'; end if;
 if is_founder(c) then perform need_founder(c); end if;
 return me();
end $$;
create function public.forum_notify(c uuid,kind text) returns void
language sql set search_path=pg_catalog,public,pg_temp as $$
 insert into notifications(community_id,recipient,kind)
 select c,profile_id,kind from memberships where community_id=c and role='founder' and profile_id<>me()
$$;
-- One reply notice to the author of the topic, stamped like the reply itself.
create function public.forum_publish(p uuid) returns void
language sql set search_path=pg_catalog,public,pg_temp as $$
 insert into notifications(community_id,recipient,kind)
 select r.community_id,t.author,'forumReply' from forum_posts r join forum_posts t on t.id=r.topic
 where r.id=p and r.author<>t.author
$$;

create function public.submit_post(c uuid,post_id uuid,parent uuid,heading text,category jsonb,content text,about uuid default null)
returns text language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare actor uuid; d jsonb; prior forum_posts; head forum_posts; op text; quota int; next_state text;
 start_day timestamptz:=date_trunc('day',now(),'UTC');
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'unsupported isolation'; end if;
 actor:=forum_member(c);
 -- One request at a time for each member, so the daily limit cannot be raced.
 perform 1 from memberships where community_id=c and profile_id=actor and status='active' for update;
 if not found then raise exception 'membership required'; end if;
 select * into prior from forum_posts where id=post_id;
 if found then
  if prior.community_id=c and prior.author=actor and prior.topic is not distinct from parent
   and prior.title is not distinct from heading and prior.body=content then return prior.state; end if;
  raise exception 'conflicting request';
 end if;
 select r.data into strict d from current_rules(c,'forum') r;
 op:=case when parent is null then 'start' else 'reply' end;
 if not forum_can(c,d,op) then raise exception 'not allowed'; end if;
 if parent is null then
  if category is null or not (d->'categories') @> jsonb_build_array(category)
   or not exists(select from jsonb_array_elements(d->'categories') x where x.value=category)
  then raise exception 'unknown category'; end if;
 else
  if category is not null or heading is not null or about is not null then raise exception 'invalid reply'; end if;
  select * into head from forum_posts where id=parent and community_id=c and topic is null for share;
  if not found or head.state<>'visible' or head.closed then raise exception 'topic closed'; end if;
 end if;
 quota:=(d->>case when parent is null then 'topics' else 'replies' end)::int;
 if not is_founder(c) and (select count(*) from forum_posts f where f.community_id=c and f.author=actor
   and (f.topic is null)=(parent is null) and f.created_at>=start_day)>=quota
 then raise exception 'daily forum limit'; end if;
 next_state:=case when not is_founder(c) and (d->>'review'='all' or (d->>'review'='topics' and parent is null))
  then 'pending' else 'visible' end;
 insert into forum_posts(id,community_id,author,topic,title,category,body,state,published_at)
 values(post_id,c,actor,parent,heading,category,content,next_state,case when next_state='visible' then now() end);
 if about is not null then
  perform 1 from proposals where id=about and community_id=c and state in ('published','voting','closed') for share;
  if not found then raise exception 'proposal unavailable'; end if;
  -- Only a declined or withdrawn discussion may be replaced.
  insert into forum_links as l(proposal,topic) values(about,post_id)
  on conflict(proposal) do update set topic=excluded.topic
  where exists(select from forum_posts f where f.id=l.topic and f.state in ('declined','removed'));
  if not found then raise exception 'discussion exists'; end if;
 end if;
 if next_state='pending' then perform forum_notify(c,'forumPending');
 else perform forum_publish(post_id); end if;
 return next_state;
end $$;

create function public.edit_post(p uuid,heading text,label jsonb,content text)
returns text language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r forum_posts; d jsonb; next_state text;
begin
 select * into r from forum_posts where id=p and author=me() and is_active(community_id) for update;
 if not found then raise exception 'unavailable'; end if;
 perform forum_member(r.community_id);
 select x.data into strict d from current_rules(r.community_id,'forum') x;
 if r.state not in ('pending','visible') or r.closed or not forum_can(r.community_id,d,case when r.topic is null then 'start' else 'reply' end)
  or exists(select from forum_posts t where t.id=r.topic and (t.closed or t.state<>'visible'))
 then raise exception 'post locked'; end if;
 if r.topic is null and label is distinct from r.category
  and not exists(select from jsonb_array_elements(d->'categories') x where x.value=label)
 then raise exception 'unknown category'; end if;
 -- Where approval is required, an edited post needs it again.
 next_state:=case when not is_founder(r.community_id) and (r.state='pending' or d->>'review'='all'
   or (d->>'review'='topics' and r.topic is null)) then 'pending' else 'visible' end;
 update forum_posts set title=case when topic is null then heading end,category=case when topic is null then label end,
  body=content,edited_at=now(),state=next_state where id=p;
 if next_state='pending' and r.state<>'pending' then perform forum_notify(r.community_id,'forumPending'); end if;
 return next_state;
end $$;

create function public.remove_post(p uuid) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 update forum_posts set state='removed',edited_at=now()
 where id=p and author=me() and is_active(community_id) and state in ('pending','visible');
 if not found then raise exception 'unavailable'; end if;
end $$;

create function public.report_post(p uuid,explanation text) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r forum_posts;
begin
 select f.* into r from forum_posts f left join forum_posts t on t.id=f.topic
 where f.id=p and is_active(f.community_id) and f.state='visible' and coalesce(t.state,'visible') in ('visible','removed') for share of f;
 if not found or r.author=me() then raise exception 'unavailable'; end if;
 if (select count(*) from forum_reports where reporter=me() and created_at>now()-interval '1 hour')>=10
 then raise exception 'too many requests'; end if;
 insert into forum_reports(post,community_id,reporter,details,seen)
 values(p,r.community_id,me(),explanation,concat_ws(E'\n',r.title,r.body));
 perform forum_notify(r.community_id,'forumReport');
end $$;

create function public.moderate_post(p uuid,decision text,why text) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r forum_posts; first_time boolean;
begin
 select * into r from forum_posts where id=p and founder_mfa(community_id) for update;
 if not found then raise exception 'unavailable'; end if;
 perform need_founder(r.community_id);
 if decision is null or not (
  (decision in ('approve','decline') and r.state='pending')
  or (decision='hide' and r.state='visible') or (decision='restore' and r.state='hidden')
  or (decision='close' and r.topic is null and r.state='visible' and not r.closed)
  or (decision='reopen' and r.topic is null and r.closed)
  or (decision='keep' and exists(select from forum_reports where post=p and decided_at is null)))
 then raise exception 'invalid decision'; end if;
 if decision not in ('approve','reopen') and coalesce(length(btrim(why)),0)=0 then raise exception 'reason required'; end if;
 first_time:=decision='approve' and r.published_at is null;
 if decision<>'keep' then
  update forum_posts set
   state=case decision when 'approve' then 'visible' when 'restore' then 'visible'
     when 'decline' then 'declined' when 'hide' then 'hidden' else state end,
   closed=case decision when 'close' then true when 'reopen' then false else closed end,
   published_at=case when decision='approve' then coalesce(published_at,now()) else published_at end,
   reason=why,decided_at=now() where id=p;
  if r.author<>me() then
   insert into notifications(community_id,recipient,kind) values(r.community_id,r.author,'forumDecision');
  end if;
  if first_time then perform forum_publish(p); end if;
 end if;
 if decision in ('hide','keep') then
  insert into notifications(community_id,recipient,kind)
  select community_id,reporter,'forumReviewed' from forum_reports where post=p and decided_at is null;
  update forum_reports set decided_at=now() where post=p and decided_at is null;
 end if;
 insert into audit_log(community_id,actor,operation,entity,old_value,new_value,reason)
 values(r.community_id,me(),'moderate_post',p::text,jsonb_build_object('state',r.state,'closed',r.closed),to_jsonb(decision),why);
end $$;

-- The only shape in which a post leaves the server. Hidden and removed text stays behind.
create function public.forum_view(r public.forum_posts) returns jsonb
language sql stable set search_path=pg_catalog,public,pg_temp as $$
 select case when r.state='visible' or r.author=me() or founder_mfa(r.community_id) then jsonb_strip_nulls(jsonb_build_object(
   'id',r.id,'topic',r.topic,'title',r.title,'category',r.category,'body',r.body,'state',r.state,'closed',r.closed,
   'created_at',r.created_at,'edited_at',r.edited_at,'mine',r.author=me(),
   'author',(select display_name from profiles where id=r.author),
   'founder',exists(select from memberships where community_id=r.community_id and profile_id=r.author and role='founder'),
   'reason',case when r.closed or r.author=me() or founder_mfa(r.community_id) then r.reason end))
  else jsonb_build_object('id',r.id,'topic',r.topic,'state',r.state,'closed',r.closed,'created_at',r.created_at) end
$$;
-- A withdrawn topic stays in the list only while it holds replies.
create function public.forum_open(r public.forum_posts) returns boolean
language sql stable set search_path=pg_catalog,public,pg_temp as $$
 select r.topic is null and case when r.state='removed'
  then exists(select from forum_posts x where x.topic=r.id and x.state='visible')
  else r.state='visible' or r.author=me() or founder_mfa(r.community_id) end
$$;

create function public.read_forum(c uuid,label jsonb default null,before_at timestamptz default null,before_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare rule record; rows jsonb;
begin
 if not coalesce(is_active(c),false) then raise exception 'membership required'; end if;
 select * into strict rule from current_rules(c,'forum');
 if (rule.data->>'enabled')::boolean or founder_mfa(c) then
  select jsonb_agg(forum_view(x.f)||jsonb_build_object('replies',x.n,'active_at',x.active) order by x.active desc,(x.f).id desc) into rows
  from (select f,s.n,greatest(coalesce(f.published_at,f.created_at),s.latest) active
   from forum_posts f cross join lateral (select count(*) n,max(published_at) latest from forum_posts y
     where y.topic=f.id and y.state='visible') s
   where f.community_id=c and f.topic is null and forum_open(f) and (label is null or f.category=label)
    and (before_at is null or (greatest(coalesce(f.published_at,f.created_at),s.latest),f.id)<(before_at,before_id))
   order by active desc,f.id desc limit 21) x;
 end if;
 return jsonb_build_object('version',rule.version,'rules',rule.data,
  'can',jsonb_build_object('start',forum_can(c,rule.data,'start'),'reply',forum_can(c,rule.data,'reply')),
  'topics',coalesce(rows,'[]'));
end $$;

create function public.read_topic(p uuid,after_at timestamptz default null,after_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare r forum_posts; rows jsonb; links jsonb;
begin
 select * into r from forum_posts f where f.id=p and is_active(f.community_id);
 if not found or not forum_open(r) or not (founder_mfa(r.community_id)
  or (select (data->>'enabled')::boolean from current_rules(r.community_id,'forum')))
 then raise exception 'unavailable'; end if;
 select jsonb_agg(forum_view(x) order by x.created_at,x.id) into rows from (
  select * from forum_posts f where f.topic=p
   and (f.state in ('visible','hidden','removed') or f.author=me() or founder_mfa(f.community_id))
   and (after_at is null or (f.created_at,f.id)>(after_at,after_id))
  order by f.created_at,f.id limit 51) x;
 select jsonb_agg(jsonb_build_object('id',q.id,'title',q.title,'state',q.state) order by q.submitted_at) into links
 from forum_links l join proposals q on q.id=l.proposal
 where l.topic=p and (q.author=me() or q.state in ('published','voting','closed') or (q.state<>'draft' and founder_mfa(q.community_id)));
 return forum_view(r)||jsonb_build_object('posts',coalesce(rows,'[]'),'proposals',coalesce(links,'[]'));
end $$;

create function public.forum_queue(c uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 perform need_founder(c);
 return (select coalesce(jsonb_agg(x.item order by x.at,x.id),'[]') from (
  select f.id,least(f.created_at,(select min(created_at) from forum_reports where post=f.id and decided_at is null)) at,
   forum_view(f)||jsonb_build_object('heading',coalesce(f.title,(select t.title from forum_posts t where t.id=f.topic)),
   'reports',(select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'details',q.details,'seen',q.seen,'created_at',q.created_at,
     'reporter',(select display_name from profiles where id=q.reporter)) order by q.created_at),'[]')
     from forum_reports q where q.post=f.id and q.decided_at is null)) item
  from forum_posts f where f.community_id=c and (f.state='pending'
   or exists(select from forum_reports q where q.post=f.id and q.decided_at is null))
  order by at,f.id limit 50) x);
end $$;

-- The caller's own forum events, with the exact time of the notice each one sent.
create function public.forum_events(c uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'at',at,'topic',topic,'title',title) order by at desc),'[]') from (
  select 'forumReply' kind,r.published_at at,t.id topic,t.title from forum_posts r join forum_posts t on t.id=r.topic
   where t.community_id=c and t.author=me() and r.author<>me() and r.state='visible' and is_active(c)
  union all
  select 'forumDecision',f.decided_at,coalesce(t.id,f.id),coalesce(t.title,f.title) from forum_posts f left join forum_posts t on t.id=f.topic
   where f.community_id=c and f.author=me() and f.decided_at is not null and is_active(c)
    and (t.id is null or t.state='visible' or t.author=me())
  order by at desc limit 50) x
$$;

create function public.propose_from_topic(c uuid,source uuid,proposal_id uuid,title text,category text,description text,rationale text,submit boolean)
returns uuid language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 perform forum_member(c);
 perform 1 from forum_posts f where f.id=source and f.community_id=c and f.topic is null and f.state='visible' for share;
 if not found then raise exception 'topic unavailable'; end if;
 perform propose(c,proposal_id,title,category,description,rationale,submit);
 insert into forum_links(proposal,topic) values(proposal_id,source) on conflict do nothing;
 if not exists(select from forum_links l where l.proposal=proposal_id and l.topic=source) then raise exception 'discussion exists'; end if;
 return proposal_id;
end $$;
create function public.proposal_topics(c uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select coalesce(jsonb_object_agg(l.proposal,l.topic),'{}') from forum_links l join forum_posts f on f.id=l.topic
 join proposals q on q.id=l.proposal
 where f.community_id=c and is_active(c) and f.state not in ('declined','removed')
  and (founder_mfa(c) or (select (data->>'enabled')::boolean from current_rules(c,'forum'))) and (f.state<>'hidden' or forum_open(f))
  and (f.state<>'pending' or forum_open(f))
  and (q.author=me() or q.state in ('published','voting','closed') or (q.state<>'draft' and founder_mfa(c)))
$$;

revoke execute on function public.valid_rules(text,jsonb),public.current_rules(uuid,text),
 public.set_rules(uuid,text,int,jsonb,uuid),public.forum_can(uuid,jsonb,text),public.forum_member(uuid),
 public.forum_notify(uuid,text),public.forum_publish(uuid),
 public.submit_post(uuid,uuid,uuid,text,jsonb,text,uuid),public.edit_post(uuid,text,jsonb,text),
 public.remove_post(uuid),public.report_post(uuid,text),public.moderate_post(uuid,text,text),
 public.forum_view(public.forum_posts),public.forum_open(public.forum_posts),
 public.read_forum(uuid,jsonb,timestamptz,uuid),public.read_topic(uuid,timestamptz,uuid),
 public.forum_queue(uuid),public.forum_events(uuid),
 public.propose_from_topic(uuid,uuid,uuid,text,text,text,text,boolean),public.proposal_topics(uuid)
 from public,anon,authenticated,service_role;
grant execute on function public.set_rules(uuid,text,int,jsonb,uuid),
 public.submit_post(uuid,uuid,uuid,text,jsonb,text,uuid),public.edit_post(uuid,text,jsonb,text),
 public.remove_post(uuid),public.report_post(uuid,text),public.moderate_post(uuid,text,text),
 public.read_forum(uuid,jsonb,timestamptz,uuid),public.read_topic(uuid,timestamptz,uuid),
 public.forum_queue(uuid),public.forum_events(uuid),
 public.propose_from_topic(uuid,uuid,uuid,text,text,text,text,boolean),public.proposal_topics(uuid)
 to authenticated;
insert into public.schema_migrations(version) values(55);
commit;
