-- For a dedicated Supabase project. Replace PROJECT_REF with the project ref.
begin;
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('testing-resumes','testing-resumes',false,3000000,array['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document']);
create table public.compass_saves (
 id uuid primary key,
 owner_hash text not null check (owner_hash ~ '^[0-9a-f]{64}$'),
 format text not null check (format in ('pdf','doc','docx')),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now() + interval '7 days'
);
create index compass_saves_owner_time on public.compass_saves(owner_hash,created_at desc);
alter table public.compass_saves enable row level security;
revoke all privileges on public.compass_saves from public,anon,authenticated;
grant insert,select,delete on public.compass_saves to service_role;
create or replace view public.compass_expired_files with (security_invoker=true) as
select o.name from storage.objects o
left join public.compass_saves s on o.name = s.id::text || '.' || s.format
where o.bucket_id = 'testing-resumes' and (
  s.expires_at <= now() or
  (s.id is null and o.created_at < now() - interval '10 minutes')
);
revoke all on public.compass_expired_files from public,anon,authenticated;
grant select on public.compass_expired_files to service_role;
select vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text,'compass_cleanup_key');
select cron.schedule('compass-expire', '*/5 * * * *', $$delete from public.compass_saves where expires_at <= now()$$);
select cron.schedule('compass-purge-files','*/5 * * * *', $cron$
select net.http_post(
  url:='https://PROJECT_REF.supabase.co/functions/v1/compass-files?action=cleanup',
  headers:=jsonb_build_object('Content-Type','application/json','x-compass-server',(select decrypted_secret from vault.decrypted_secrets where name='compass_cleanup_key')),
  body:='{}'::jsonb, timeout_milliseconds:=20000
);$cron$);
notify pgrst, 'reload schema';
commit;
-- Use only this digest as CLEANUP_DIGEST in the Edge Function.
select encode(sha256(convert_to(decrypted_secret,'UTF8')),'hex') as digest
from vault.decrypted_secrets where name='compass_cleanup_key';
