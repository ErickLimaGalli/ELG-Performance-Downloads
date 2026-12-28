-- Envio de pinturas em .zip direto para releases do GitHub (aditivo: nao altera dados existentes).
-- Quem grava e a Edge Function livery-upload, com a service_role.
begin;

-- Release do GitHub que guarda o arquivo. Vazio nas pinturas antigas, que usam um link externo.
alter table public.liveries add column if not exists release_id bigint;

create table if not exists public.livery_uploads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  release_id bigint not null,
  tag text not null,
  file_name text not null,
  size bigint not null,
  parts integer not null,
  meta jsonb not null,
  status text not null default 'uploading' check (status in ('uploading', 'sent')),
  created_at timestamptz not null default now()
);
create index if not exists livery_uploads_user_idx on public.livery_uploads (user_id, created_at);
alter table public.livery_uploads enable row level security;
revoke all on public.livery_uploads from anon, authenticated;
grant select, insert, update, delete on public.livery_uploads to service_role;
grant select, insert, update, delete on public.liveries to service_role;
grant select on public.site_admins to service_role;

commit;
