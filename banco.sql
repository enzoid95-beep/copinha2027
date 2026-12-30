-- Estrutura do banco no Supabase (sem os dados)

create schema if not exists privado;
revoke all on schema privado from public, anon, authenticated;

create table public.jogos (
  id text primary key check (id ~ '^[a-z0-9-]{1,80}$'),
  fase text not null check (length(fase) between 1 and 30),
  data date not null check (data between '2027-01-01' and '2027-02-28'),
  horario time not null,
  pre_jogo int not null default 30 check (pre_jogo between 0 and 300),
  cidade text check (length(cidade) <= 80),
  mandante text not null check (length(mandante) between 1 and 80),
  visitante text not null check (length(visitante) between 1 and 80),
  km int check (km between 0 and 5000),
  tvu text check (length(tvu) <= 30),
  reporter text check (length(reporter) <= 120),
  cinegrafista text check (length(cinegrafista) <= 120),
  produtor_campo text check (length(produtor_campo) <= 120),
  narrador text check (length(narrador) <= 120),
  comentarista_1 text check (length(comentarista_1) <= 120),
  comentarista_2 text check (length(comentarista_2) <= 120),
  coordenador text check (length(coordenador) <= 120),
  producao text check (length(producao) <= 120),
  reporter_torcida text check (length(reporter_torcida) <= 120),
  produtor_torcida text check (length(produtor_torcida) <= 120),
  observacoes text check (length(observacoes) <= 4000),
  versao int not null default 1,
  atualizado_em timestamptz not null default now()
);

create table public.arquivos (
  id uuid primary key default gen_random_uuid(),
  jogo_id text not null references public.jogos(id) on delete cascade,
  nome text not null check (length(nome) between 1 and 200),
  caminho text not null unique check (caminho ~ '^[a-z0-9-]{1,80}/[0-9a-f-]{36}\.[a-z0-9]{1,8}$'),
  tamanho bigint not null default 0,
  criado_em timestamptz not null default now(),
  removido boolean not null default false,
  check (split_part(caminho, '/', 1) = jogo_id)
);
create index arquivos_jogo_idx on public.arquivos (jogo_id);

create table privado.historico (
  id bigint generated always as identity primary key,
  tabela text not null,
  registro text not null,
  antes jsonb,
  depois jsonb,
  em timestamptz not null default now()
);

create function privado.antes_jogo() returns trigger language plpgsql set search_path = '' as $$
declare c text; n jsonb := to_jsonb(new);
begin
  foreach c in array array['fase','cidade','mandante','visitante','tvu','reporter','cinegrafista','produtor_campo','narrador','comentarista_1','comentarista_2','coordenador','producao','reporter_torcida','produtor_torcida','observacoes'] loop
    n := jsonb_set(n, array[c], coalesce(to_jsonb(nullif(btrim(n->>c), '')), 'null'::jsonb));
  end loop;
  new := jsonb_populate_record(new, n);
  new.id := old.id;
  new.versao := old.versao + 1;
  new.atualizado_em := now();
  return new;
end $$;
create trigger antes_jogo before update on public.jogos for each row execute function privado.antes_jogo();

create function privado.registra() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into privado.historico (tabela, registro, antes, depois)
  values (tg_table_name, new.id::text, case when tg_op = 'UPDATE' then to_jsonb(old) end, to_jsonb(new));
  return null;
end $$;
create trigger registra_jogo after update on public.jogos for each row execute function privado.registra();
create trigger registra_arquivo after insert or update on public.arquivos for each row execute function privado.registra();

create function privado.antes_arquivo() returns trigger language plpgsql security definer set search_path = '' as $$
declare t bigint;
begin
  if (select count(*) from public.arquivos where jogo_id = new.jogo_id and not removido) >= 60 then
    raise exception 'Limite de 60 arquivos por jogo';
  end if;
  select coalesce((metadata->>'size')::bigint, 0) into t from storage.objects where bucket_id = 'arquivos' and name = new.caminho;
  if not found then raise exception 'Arquivo não encontrado'; end if;
  new.tamanho := t;
  new.criado_em := now();
  new.removido := false;
  return new;
end $$;
create trigger antes_arquivo before insert on public.arquivos for each row execute function privado.antes_arquivo();
revoke all on all functions in schema privado from public, anon, authenticated;

alter table public.jogos enable row level security;
alter table public.arquivos enable row level security;
alter table privado.historico enable row level security;
revoke all on public.jogos, public.arquivos from anon, authenticated;
grant usage on schema public to anon;
grant select on public.jogos, public.arquivos to anon;
grant update (fase,data,horario,pre_jogo,cidade,mandante,visitante,km,tvu,reporter,cinegrafista,produtor_campo,narrador,comentarista_1,comentarista_2,coordenador,producao,reporter_torcida,produtor_torcida,observacoes) on public.jogos to anon;
grant insert (jogo_id, nome, caminho) on public.arquivos to anon;
grant update (removido) on public.arquivos to anon;

create policy "Todos veem os jogos" on public.jogos for select to anon using (true);
create policy "Quem tem o link edita os jogos" on public.jogos for update to anon using (true) with check (true);
create policy "Todos veem os arquivos" on public.arquivos for select to anon using (true);
create policy "Quem tem o link anexa arquivos" on public.arquivos for insert to anon with check (true);
create policy "Quem tem o link tira arquivos da lista" on public.arquivos for update to anon using (true) with check (true);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('arquivos', 'arquivos', true, 52428800, array[
  'application/pdf','image/png','image/jpeg','image/webp','image/gif','image/heic','text/plain','text/csv',
  'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/zip','audio/mpeg','audio/wav','audio/mp4','video/mp4','video/quicktime']);
create policy "Quem tem o link envia arquivos dos jogos" on storage.objects for insert to anon
  with check (bucket_id = 'arquivos' and name ~ '^[a-z0-9-]{1,80}/[0-9a-f-]{36}\.[a-z0-9]{1,8}$'
    and exists (select 1 from public.jogos j where j.id = split_part(objects.name, '/', 1)));
