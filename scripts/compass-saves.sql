-- Run once in a dedicated Compass Supabase project. Replace the placeholder
-- with the SHA-256 hex digest of COMPASS_SAVE_SECRET, never the secret itself.
begin;
create extension if not exists pg_cron;
create table public.compass_saves (
  id uuid primary key default gen_random_uuid(),
  owner_hash text not null check (owner_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  format text not null check (format in ('pdf','doc','docx')),
  file_base64 text not null check (length(file_base64) between 1 and 4000000),
  result jsonb not null check (jsonb_typeof(result) = 'object' and octet_length(result::text) < 200000)
);
create index compass_saves_owner_time on public.compass_saves(owner_hash, created_at desc);
alter table public.compass_saves enable row level security;
revoke all on public.compass_saves from public, anon, authenticated;
grant select, delete, insert(owner_hash,format,file_base64,result) on public.compass_saves to anon;
-- All operations require both a server credential and a browser-specific owner.
-- The same predicate applies to new rows via the implicit WITH CHECK.
create policy compass_private on public.compass_saves for all to anon using (
  expires_at > now()
  and owner_hash = (select current_setting('request.headers', true)::jsonb ->> 'x-compass-owner')
  and (select encode(sha256(convert_to(current_setting('request.headers', true)::jsonb ->> 'x-compass-server', 'UTF8')), 'hex')) = 'REPLACE_WITH_SHA256'
);
select cron.schedule('compass-expire', '*/15 * * * *',
  $$delete from public.compass_saves where expires_at <= now()$$);
notify pgrst, 'reload schema';
commit;
