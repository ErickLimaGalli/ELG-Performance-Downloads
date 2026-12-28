-- Contador de downloads das pinturas (aditivo: nao altera dados existentes)
begin;

alter table public.liveries add column if not exists downloads integer not null default 0;

-- Um registro por visitante, pintura e dia, so para nao contar cliques repetidos.
create table if not exists public.livery_download_hits (
  livery_id uuid not null references public.liveries(id) on delete cascade,
  day date not null default current_date,
  visitor text not null,
  primary key (livery_id, day, visitor)
);
alter table public.livery_download_hits enable row level security;
revoke all on public.livery_download_hits from anon, authenticated;

create or replace function public.register_livery_download(p_livery uuid)
returns integer
language plpgsql security definer set search_path to ''
as $$
declare
  h json := nullif(current_setting('request.headers', true), '')::json;
  ip text := coalesce(h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for', ',', 1), '');
  who text := md5(coalesce(auth.uid()::text, ip) || p_livery::text || current_date::text);
  total integer;
begin
  if not exists (select 1 from public.liveries where id = p_livery and status = 'approved') then
    return null;
  end if;
  delete from public.livery_download_hits where day < current_date;
  insert into public.livery_download_hits (livery_id, visitor) values (p_livery, who)
    on conflict do nothing;
  if found then
    update public.liveries set downloads = downloads + 1 where id = p_livery;
  end if;
  select downloads into total from public.liveries where id = p_livery;
  return total;
end $$;

revoke all on function public.register_livery_download(uuid) from public;
grant execute on function public.register_livery_download(uuid) to anon, authenticated;

-- Ponto de partida: downloads que o GitHub ja contava em 28/12/2026.
update public.liveries set downloads = 3 where id = '2dfbcc5b-7806-4d06-a448-bf4e17e34f96' and downloads = 0;
update public.liveries set downloads = 1 where id = 'b2db1d56-cda8-4824-8728-205cca51fd44' and downloads = 0;

commit;
