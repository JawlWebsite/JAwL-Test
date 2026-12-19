-- Optional owner setup after postflight and explicit approval. Requires pg_cron.
-- Run as the owner that applied 0050, only in the intended writable installation.
do $$ begin
 if not exists(select from pg_proc where oid='public.schedule_config(uuid,int,timestamptz)'::regprocedure
    and proowner=current_user::regrole) then raise exception 'Use the migration owner'; end if;
 if exists(select from cron.job where jobname='jawl-studio') then raise exception 'Inspect existing timer first'; end if;
 perform cron.schedule('jawl-studio','* * * * *','select public.publish_due_configs()');
end $$;
