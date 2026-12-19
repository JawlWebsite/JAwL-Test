begin;
lock table public.schema_migrations in exclusive mode;
do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,43))
 then raise exception 'Migration order error before 0044'; end if;
end $$;

-- Private validation receipts and one claim per decoded image per community.
create table jawl_proof_private.checked(
 path text primary key, object_id uuid not null, revision text, digest text not null check(digest ~ '^[0-9a-f]{64}$')
);
create table jawl_proof_private.used(
 community_id uuid not null, digest text not null, proof text unique not null references public.proof_claims,
 primary key(community_id,digest)
);
revoke all on all tables in schema jawl_proof_private from public,anon,authenticated,service_role;

create function public.proof_ticket(c uuid,request_id uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare obj storage.objects;
begin
 if is_active(c) is not true then return null; end if;
 select * into obj from storage.objects where bucket_id='jawl-proof' and name=c||'/'||request_id||'.jpg'
 and owner_id=auth.uid()::text and metadata->>'mimetype'='image/jpeg'
 and (metadata->>'size')::bigint between 1 and 5242880;
 if not found then return null; end if;
 if exists(select from jawl_proof_private.checked where path=obj.name and object_id=obj.id and revision is not distinct from obj.version)
 then return jsonb_build_object('checked',true); end if;
 if not rate_ok('proof:'||auth.uid(),12,60) then return null; end if;
 return jsonb_build_object('path',obj.name,'object_id',obj.id,'revision',obj.version);
end $$;

create function public.record_proof(p text,oid uuid,rev text,fingerprint text)
returns boolean language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 perform 1 from storage.objects where bucket_id='jawl-proof' and name=p and id=oid and version is not distinct from rev;
 if not found then return false; end if;
 insert into jawl_proof_private.checked values(p,oid,rev,fingerprint) on conflict do nothing;
 return exists(select from jawl_proof_private.checked where path=p and object_id=oid
  and revision is not distinct from rev and digest=fingerprint);
end $$;

create function jawl_proof_private.require_check()
returns trigger language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 insert into jawl_proof_private.used
 select split_part(new.proof,'/',1)::uuid,k.digest,new.proof from jawl_proof_private.checked k
 join storage.objects o on o.bucket_id='jawl-proof' and o.name=k.path and o.id=k.object_id
  and o.version is not distinct from k.revision where k.path=new.proof and o.owner_id=auth.uid()::text
 on conflict do nothing;
 if not found then raise exception 'proof unavailable'; end if;
 return new;
end $$;
create trigger verified_proof after insert on public.proof_claims
 for each row execute function jawl_proof_private.require_check();
revoke all on function public.proof_ticket(uuid,uuid),public.record_proof(text,uuid,text,text),
 jawl_proof_private.require_check() from public,anon,authenticated,service_role;
grant execute on function public.proof_ticket(uuid,uuid) to authenticated;
grant execute on function public.record_proof(text,uuid,text,text) to service_role;
insert into public.schema_migrations(version) values(44);
commit;
