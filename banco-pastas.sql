-- Atalhos do Drive de Conteúdo. Roda depois do banco-competicao.sql.

create table public.pastas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(btrim(nome)) between 1 and 80),
  drive_id text not null check (drive_id ~ '^[A-Za-z0-9_-]{15,80}$'),
  time_id int references public.times(id),
  removido boolean not null default false,
  criado_em timestamptz not null default now()
);
create unique index pastas_drive_unica on public.pastas (drive_id) where not removido;
create index pastas_time_idx on public.pastas (time_id);
create function privado.nova_pasta() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.pastas) >= 600 then raise exception 'Limite de pastas atingido'; end if;
  new.nome := btrim(new.nome);
  return new;
end $$;
revoke all on function privado.nova_pasta() from public, anon, authenticated;
create trigger nova_pasta before insert on public.pastas for each row execute function privado.nova_pasta();
create trigger registra_pasta after insert or update on public.pastas for each row execute function privado.registra();
alter table public.pastas enable row level security;
revoke all on public.pastas from anon, authenticated;
grant select, insert (nome, drive_id, time_id), update (removido) on public.pastas to anon;
create policy "Todos veem as pastas" on public.pastas for select to anon using (true);
create policy "Quem tem o link adiciona pastas" on public.pastas for insert to anon with check (true);
create policy "Quem tem o link tira pastas" on public.pastas for update to anon using (true) with check (true);
