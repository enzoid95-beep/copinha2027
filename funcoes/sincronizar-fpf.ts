// Copia a tabela, a classificação e a artilharia da Copinha do site da FPF para o banco.
// Não recebe parâmetros e ignora chamadas repetidas em menos de 1 minuto.
import { createClient } from 'npm:@supabase/supabase-js@2';

const BASE = 'https://futebolpaulista.com.br/Handlers/Competicoes/';
const C = 75, ANO = 2027, CAT = 45;

async function fpf(caminho: string) {
  const r = await fetch(BASE + caminho, { headers: { Accept: 'application/json', 'User-Agent': 'Painel Copinha 2027' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`FPF respondeu ${r.status} em ${caminho.split('?')[0]}`);
  const j = await r.json();
  if (!j.Sucesso) throw new Error(`FPF: ${j.Mensagem}`);
  return j.Retorno;
}
const idClube = (u: string | null) => Number(u?.match(/CLUBE\/(\d+)/)?.[1]) || null;
const dataISO = (d: string | null) => { const m = d?.match(/^(\d{2})\/(\d{2})\/(\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };
const hora = (h: string | null) => { const m = h?.match(/^(\d{1,2})[h:](\d{2})/); return m ? `${m[1].padStart(2, '0')}:${m[2]}` : null; };
const limpo = (n: string) => n.replace(/\b(SAF|FC|EC|AA|AD|SC|AC)\b/g, '').replace(/\s+/g, ' ').trim() || n;
const responder = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async () => {
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const ok = async (p: PromiseLike<{ data?: any; error: any }>) => { const { data, error } = await p; if (error) throw new Error(error.message); return data; };
  try {
    const agora = new Date().toISOString();
    const vez = await ok(db.from('sincronizacao').update({ iniciada_em: agora }).eq('id', 1)
      .or(`iniciada_em.is.null,iniciada_em.lt.${new Date(Date.now() - 60000).toISOString()}`).select());
    if (!vez.length) return responder({ pulou: true });

    const rodadas: { Rodada: number }[] = await fpf(`ListarRodadas.ashx?IdCampeonato=${C}&Ano=${ANO}&IdCategoria=${CAT}`);
    const jogos: any[] = [];
    for (const r of rodadas.slice(0, 15)) jogos.push(...(await fpf(`ListarTabela.ashx?IdCampeonato=${C}&Ano=${ANO}&Rodada=${r.Rodada}&IdClube=0&IdCategoria=${CAT}`)).listTabela);
    if (jogos.length < 192) throw new Error(`tabela incompleta: ${jogos.length} jogos`);

    const times = new Map<number, any>();
    const partidas = jogos.map((g) => {
      const m = idClube(g.EscudoMandante), v = idClube(g.EscudoVisitante), grupo = g.Grupo?.match(/^(\d+)\s*-\s*(.+)$/);
      if (m) times.set(m, { id: m, nome: g.NomePopularMandante, escudo: g.EscudoMandante });
      if (v) times.set(v, { id: v, nome: g.NomePopularVisitante, escudo: g.EscudoVisitante });
      return { id: g.IdJogo, numero: g.Numero, rodada: g.Rodada, fase: g.Fase, num_fase: g.NumFase, grupo: g.NumFase === 1 && grupo ? Number(grupo[1]) : null, sede: grupo?.[2] ?? null,
        data: dataISO(g.Data), horario: hora(g.Horario), mandante_id: m, visitante_id: v, mandante: g.NomePopularMandante ?? 'A definir', visitante: g.NomePopularVisitante ?? 'A definir',
        gols_m: g.ResultadoMandante, gols_v: g.ResultadoVisitante, estadio: g.NomePopularEstadio || g.Estadio, cidade: g.Municipio, canais: g.CanaisTransmissao || null,
        sumula: /^https:\/\//.test(g.LinkSumula ?? '') ? g.LinkSumula : null };
    });

    const gols = new Map<string, any>();
    for (let p = 0; p < 4; p++) {
      const pag: any[] = await fpf(`ListarArtilharia.ashx?idCampeonato=${C}&IdClube=0&exercicio=${ANO}&idCategoria=${CAT}&pagina=${p}`);
      for (const a of pag) {
        if (a.TipoGol === 'C' || !times.has(a.IdClube)) continue;
        const k = `${a.IdAtleta}-${a.IdClube}`, x = gols.get(k);
        if (x) x.gols += a.Gols; else gols.set(k, { atleta_id: a.IdAtleta, time_id: a.IdClube, nome: a.AtletaApelido || a.AtletaNomeCompleto, gols: a.Gols });
      }
      if (pag.length < 150) break;
    }

    const fases: any[] = await fpf(`ListarClassificacaoFases.ashx?idCampeonato=${C}&exercicio=${ANO}&idCategoria=${CAT}`);
    const f1 = fases.find((f) => f.Ordem === 1);
    const linhas: any[] = f1 ? await fpf(`ListarClassificacaoTabela.ashx?IdCampeonato=${C}&IdCampeonatoFase=${f1.idCampeonatoFase}&exercicio=${ANO}&idCategoria=${CAT}`) : [];
    const classificacao = linhas.filter((l) => times.has(l.IdClube) && /^\d+/.test(l.NomeGrupo)).map((l) => ({ time_id: l.IdClube, grupo: parseInt(l.NomeGrupo), posicao: l.Classificacao,
      pontos: l.Pontos, jogos: l.Jogados, vitorias: l.Vitorias, empates: l.Empates, derrotas: l.Derrota, gols_pro: l.GolsPro, gols_contra: l.GolsContra, amarelos: l.CartoesAmarelos, vermelhos: l.CartoesVermelhos }));
    const artilharia = [...gols.values()];

    // Só grava quando algo mudou, para as telas abertas não recarregarem à toa.
    const bruto = new TextEncoder().encode(JSON.stringify([partidas, artilharia, classificacao, [...times.values()]]));
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bruto))].map((b) => b.toString(16).padStart(2, '0')).join('');
    const anterior = vez[0].resumo?.split(' ')[0];
    const contagem = { partidas: partidas.length, times: times.size, artilheiros: artilharia.length, classificacao: classificacao.length };
    if (anterior === hash) {
      await ok(db.from('sincronizacao').update({ concluida_em: new Date().toISOString() }).eq('id', 1));
      return responder({ mudou: false, ...contagem });
    }
    const conhecidos = new Map((await ok(db.from('times').select('id,curto'))).map((t: any) => [t.id, t.curto]));
    await ok(db.from('times').upsert([...times.values()].map((t) => ({ ...t, curto: conhecidos.get(t.id) ?? limpo(t.nome) }))));
    await ok(db.from('partidas').upsert(partidas));
    if (artilharia.length) { await ok(db.from('artilharia').upsert(artilharia.map((a) => ({ ...a, visto_em: agora })))); await ok(db.from('artilharia').delete().lt('visto_em', agora)); }
    if (classificacao.length) { await ok(db.from('classificacao').upsert(classificacao.map((c) => ({ ...c, visto_em: agora })))); await ok(db.from('classificacao').delete().lt('visto_em', agora)); }
    const fim = new Date().toISOString();
    await ok(db.from('sincronizacao').update({ concluida_em: fim, alterada_em: fim, resumo: `${hash} ${JSON.stringify(contagem)}` }).eq('id', 1));
    return responder({ mudou: true, ...contagem });
  } catch (e) {
    console.error(e);
    return responder({ erro: String((e as Error).message ?? e) }, 500);
  }
});
