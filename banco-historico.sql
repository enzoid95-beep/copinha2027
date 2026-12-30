-- Campanhas de 2026 e histórico público. Roda depois do banco-pastas.sql.

create table public.campanhas (
  time_id int primary key references public.times(id),
  ano int not null,
  fase int not null,
  jogos int not null, vitorias int not null, empates int not null, derrotas int not null,
  gols_pro int not null, gols_contra int not null,
  partidas jsonb not null,
  goleadores jsonb not null
);
alter table public.campanhas enable row level security;
revoke all on public.campanhas from anon, authenticated;
grant select on public.campanhas to anon;
grant select, insert, update, delete on public.campanhas to service_role;
create policy "Todos veem as campanhas" on public.campanhas for select to anon using (true);

alter table privado.historico add column por text;
create or replace function privado.registra() returns trigger language plpgsql security definer set search_path = '' as $$
declare autor text;
begin
  begin autor := left(nullif(current_setting('request.headers', true)::json->>'x-autor', ''), 200); exception when others then autor := null; end;
  insert into privado.historico (tabela, registro, antes, depois, por)
  values (tg_table_name, new.id::text, case when tg_op = 'UPDATE' then to_jsonb(old) end, to_jsonb(new), autor);
  return null;
end $$;

-- Histórico público: só o que mudou, campo a campo, sem dados internos.
create function public.historico(p_jogo text default null, p_limite int default 60)
returns table (id bigint, tabela text, registro text, em timestamptz, por text, titulo text, novo boolean, campos jsonb)
language sql stable security definer set search_path = '' as $$
  select * from (
    select h.id, h.tabela, h.registro, h.em, h.por,
      case h.tabela when 'jogos' then (h.depois->>'mandante') || ' x ' || (h.depois->>'visitante') else h.depois->>'nome' end as titulo,
      h.antes is null as novo,
      case when h.antes is null then '[]'::jsonb else (
        select coalesce(jsonb_agg(jsonb_build_object('campo', k.key, 'antes', h.antes->k.key, 'depois', k.value)), '[]'::jsonb)
        from jsonb_each(h.depois) k
        where (h.antes->k.key) is distinct from k.value and k.key not in ('versao','atualizado_em','partida_id')) end as campos
    from privado.historico h
    where p_jogo is null or (h.tabela = 'jogos' and h.registro = p_jogo) or (h.tabela = 'arquivos' and h.depois->>'jogo_id' = p_jogo)
  ) x
  where x.novo or jsonb_array_length(x.campos) > 0
  order by x.id desc limit least(greatest(coalesce(p_limite, 60), 1), 200)
$$;
revoke all on function public.historico(text, int) from public, authenticated;
grant execute on function public.historico(text, int) to anon;
