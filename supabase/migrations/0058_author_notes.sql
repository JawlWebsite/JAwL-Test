begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,57))
 then raise exception 'Migration order error before 0058'; end if;
end $$;

-- A one-way note from the Founder to the author of a topic or library item.
-- Only those two read it. It is not a message thread: the author cannot answer here.
create table public.author_notes(
 id uuid primary key,
 community_id uuid not null,
 area text not null references public.rule_areas,
 record uuid not null,
 recipient uuid not null,
 body text not null check(length(body)<=1000 and body ~ '[^[:space:]]'),
 created_at timestamptz not null default now(),
 foreign key(community_id,recipient) references public.memberships
);
create index author_note_record on public.author_notes(area,record,created_at);
create index author_note_recipient on public.author_notes(community_id,recipient,created_at);
alter table public.author_notes enable row level security;
revoke all on public.author_notes from public,anon,authenticated,service_role;

-- The records that can carry a note. A record its author removed takes no more notes.
create function public.note_record(kind text,p uuid) returns table(community_id uuid,author uuid)
language sql stable set search_path=pg_catalog,public,pg_temp as $$
 select f.community_id,f.author from forum_posts f where kind='forum' and f.id=p and f.topic is null and f.state<>'removed'
 union all
 select i.community_id,i.author from library_items i where kind='knowledge' and i.id=p and i.state<>'removed'
$$;

create function public.send_note(note_id uuid,kind text,record_id uuid,content text,approve boolean default false)
returns void language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare target record; prior author_notes;
begin
 select * into target from note_record(kind,record_id);
 if not found or not founder_mfa(target.community_id) or target.author=me() then raise exception 'unavailable'; end if;
 perform need_founder(target.community_id);
 select * into prior from author_notes where id=note_id;
 if found then
  if prior.area=kind and prior.record=record_id and prior.body=content then return; end if;
  raise exception 'conflicting request';
 end if;
 -- The approval and its note are saved together or not at all.
 if approve then
  if kind='forum' then perform moderate_post(record_id,'approve',null);
  else perform decide_item(record_id,'approve',null); end if;
 end if;
 insert into author_notes(id,community_id,area,record,recipient,body)
 values(note_id,target.community_id,kind,record_id,target.author,content);
 insert into notifications(community_id,recipient,kind) values(target.community_id,target.author,'authorNote');
 -- The log says that a note was sent, not what it said.
 insert into audit_log(community_id,actor,operation,entity,new_value)
 values(target.community_id,me(),'author_note',record_id::text,jsonb_build_object('area',kind));
end $$;

create function public.read_notes(kind text,record_id uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',n.id,'body',n.body,'created_at',n.created_at) order by n.created_at,n.id),'[]')
 from author_notes n where n.area=kind and n.record=record_id
  and ((n.recipient=me() and is_active(n.community_id)) or founder_mfa(n.community_id))
$$;

-- The caller's own notes, with the exact time of the notice each one sent.
create function public.note_events(c uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select coalesce(jsonb_agg(jsonb_build_object('at',at,'area',area,'record',record,'title',title) order by at desc),'[]') from (
  select n.created_at at,n.area,n.record,coalesce(f.title,i.title) title from author_notes n
  left join forum_posts f on n.area='forum' and f.id=n.record and forum_open(f)
  left join library_items i on n.area='knowledge' and i.id=n.record and library_open(i)
  where n.community_id=c and n.recipient=me() and is_active(c) and coalesce(f.id,i.id) is not null
  order by n.created_at desc limit 50) x
$$;

revoke execute on function public.note_record(text,uuid),public.send_note(uuid,text,uuid,text,boolean),
 public.read_notes(text,uuid),public.note_events(uuid) from public,anon,authenticated,service_role;
grant execute on function public.send_note(uuid,text,uuid,text,boolean),
 public.read_notes(text,uuid),public.note_events(uuid) to authenticated;
insert into public.schema_migrations(version) values(58);
commit;
