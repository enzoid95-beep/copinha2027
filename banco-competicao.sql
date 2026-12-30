-- Competição, novos jogos e exclusão. Roda depois do banco.sql.
-- A lista de nomes curtos dos 128 times e o agendamento ficam só no Supabase.

create table public.times (
  id int primary key,
  curto text not null,
  nome text,
  escudo text
);
create table public.partidas (
  id int primary key,
  numero int,
  rodada int not null,
  fase text not null,
  num_fase int not null,
  grupo int,
  sede text,
  data date,
  horario time,
  mandante_id int references public.times(id),
  visitante_id int references public.times(id),
  mandante text not null,
  visitante text not null,
  gols_m int,
  gols_v int,
  estadio text,
  cidade text,
  canais text,
  sumula text
);
create index partidas_mandante_idx on public.partidas (mandante_id);
create index partidas_visitante_idx on public.partidas (visitante_id);
create table public.classificacao (
  time_id int primary key references public.times(id),
  grupo int not null,
  posicao int not null,
  pontos int not null, jogos int not null, vitorias int not null, empates int not null, derrotas int not null,
  gols_pro int not null, gols_contra int not null, amarelos int not null default 0, vermelhos int not null default 0,
  visto_em timestamptz not null
);
create table public.artilharia (
  atleta_id int not null,
  time_id int not null references public.times(id),
  nome text not null,
  gols int not null,
  visto_em timestamptz not null,
  primary key (atleta_id, time_id)
);
create index artilharia_time_idx on public.artilharia (time_id);
create table public.sincronizacao (
  id int primary key default 1 check (id = 1),
  iniciada_em timestamptz,
  concluida_em timestamptz,
  alterada_em timestamptz,
  resumo text
);
insert into public.sincronizacao (id) values (1);
create table privado.sinc_hash (id int primary key default 1, hash text);

alter table public.jogos add column partida_id int references public.partidas(id), add column removido boolean not null default false;
create unique index jogos_partida_unica on public.jogos (partida_id) where not removido;
alter table public.jogos alter column id set default 'j-' || replace(gen_random_uuid()::text, '-', '');

create function privado.novo_jogo() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.jogos) >= 400 then raise exception 'Limite de jogos atingido'; end if;
  new.id := 'j-' || replace(gen_random_uuid()::text, '-', '');
  new.versao := 1; new.atualizado_em := now(); new.removido := false;
  return new;
end $$;
revoke all on function privado.novo_jogo() from public, anon, authenticated;
create trigger novo_jogo before insert on public.jogos for each row when (current_user = 'anon') execute function privado.novo_jogo();
create trigger registra_novo_jogo after insert on public.jogos for each row execute function privado.registra();

alter table public.times enable row level security;
alter table public.partidas enable row level security;
alter table public.classificacao enable row level security;
alter table public.artilharia enable row level security;
alter table public.sincronizacao enable row level security;
alter table privado.sinc_hash enable row level security;
revoke all on public.times, public.partidas, public.classificacao, public.artilharia, public.sincronizacao from anon, authenticated;
grant select on public.times, public.partidas, public.classificacao, public.artilharia, public.sincronizacao to anon;
grant select, insert, update, delete on public.times, public.partidas, public.classificacao, public.artilharia, public.sincronizacao to service_role;
create policy "Todos veem os times" on public.times for select to anon using (true);
create policy "Todos veem as partidas" on public.partidas for select to anon using (true);
create policy "Todos veem a classificacao" on public.classificacao for select to anon using (true);
create policy "Todos veem a artilharia" on public.artilharia for select to anon using (true);
create policy "Todos veem a sincronizacao" on public.sincronizacao for select to anon using (true);

grant insert (fase,data,horario,pre_jogo,cidade,mandante,visitante,km,tvu,reporter,cinegrafista,produtor_campo,narrador,comentarista_1,comentarista_2,coordenador,producao,reporter_torcida,produtor_torcida,observacoes,partida_id) on public.jogos to anon;
grant update (partida_id, removido) on public.jogos to anon;
create policy "Quem tem o link adiciona jogos" on public.jogos for insert to anon with check (true);
