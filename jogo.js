// Página do jogo: transmissão, situação das equipes, arquivos e histórico
const grupoDe = (n) => dash.data('grupos').data?.find?.((g) => g.grupo === n);
const caixa = (titulo, ...filhos) => { const c = mk('section','cp-caixa'); if (titulo) c.append(mk('h2','',titulo)); c.append(...filhos.filter(Boolean)); return c; };
const dado = (l, v) => { const d = mk('div'); d.append(mk('span','cp-k',l), mk('span','cp-v' + (v ? '' : ' cp-open'), v || 'Em aberto')); return d; };

// O que cada resultado vale para o time, simulando só os pontos dos jogos que faltam no grupo
function cenarios(gr, id, alvo) {
  const falta = gr.jogos.filter((p) => p.gols_m == null), res = {vitoria: [], empate: [], derrota: []}, base = new Map(gr.times.map((t) => [t.id, t.p]));
  const roda = (i, pts, chave) => {
    if (i === falta.length) { const eu = pts.get(id), out = [...pts].filter(([k]) => k !== id).map(([, v]) => v); res[chave].push([out.filter((v) => v >= eu).length, out.filter((v) => v > eu).length]); return; }
    const p = falta[i];
    for (const [a, b, r] of [[3,0,'m'],[1,1,'e'],[0,3,'v']]) { const n = new Map(pts); n.set(p.mandante_id, n.get(p.mandante_id) + a); n.set(p.visitante_id, n.get(p.visitante_id) + b);
      roda(i + 1, n, p.id !== alvo.id ? chave : r === 'e' ? 'empate' : (r === 'm') === (p.mandante_id === id) ? 'vitoria' : 'derrota'); }
  };
  roda(0, base, null);
  const ler = (l) => l.every(([ge]) => ge <= 1) ? 'classifica' : l.every(([, gt]) => gt >= 2) ? 'fica fora' : 'depende dos outros resultados';
  return {vitoria: ler(res.vitoria), empate: ler(res.empate), derrota: ler(res.derrota)};
}
function blocoCenarios(g, p) {
  const gr = p?.grupo && grupoDe(p.grupo); if (p && p.num_fase > 1) return caixa('O que está em jogo', mk('p','','Jogo único. Quem vencer avança, e o empate leva direto para os pênaltis.'));
  if (!gr || temPlacar(p)) return null;
  const jogou = gr.times.every((t) => t.j >= 1), l = mk('div','cp-cen');
  if (!jogou) return caixa('O que está em jogo', mk('p','','Os dois primeiros do grupo avançam. Ainda é cedo para fechar contas: elas aparecem aqui a partir da 2ª rodada.'));
  for (const id of [p.mandante_id, p.visitante_id]) { const c = cenarios(gr, id, p), nome = nomeTime(id), u = new Set(Object.values(c)), d = mk('div'); d.append(mk('b','',nome));
    if (u.size === 1 && u.has('classifica')) d.append(mk('p','','Já está classificado.')); else if (u.size === 1 && u.has('fica fora')) d.append(mk('p','','Já está eliminado.'));
    else for (const [k, t] of [['vitoria','Vitória'],['empate','Empate'],['derrota','Derrota']]) { const x = mk('p'); x.append(mk('span','cp-mu',t + ': '), c[k]); d.append(x); } l.append(d); }
  return caixa('O que está em jogo', l, mk('p','cp-count','Conta só os pontos. Empate em pontos vai para vitórias, saldo e gols marcados.'));
}

const FASE26 = ['','caiu na fase de grupos','caiu na 2ª fase','caiu na 3ª fase','caiu nas oitavas','caiu nas quartas','caiu na semifinal'];
function blocoTime(nome, id, atual) {
  const t = clube(nome, id), cp = dash.data('comp').data, c = mk('section','cp-caixa cp-time'), topo = mk('div','cp-timet'); topo.append(escudo(t, nome, 'ja'), mk('h2','',t?.curto || nome)); c.append(topo);
  if (!t) { c.append(mk('p','cp-count','Time não encontrado na tabela da FPF.')); return c; }
  const js = cp.partidas.filter((p) => p.mandante_id === t.id || p.visitante_id === t.id), gr = grupoDe(js.find((p) => p.grupo)?.grupo), i = gr?.times.findIndex((x) => x.id === t.id), x = gr?.times[i];
  if (x) { const sg = x.gp - x.gc, l = mk('div','cp-nums'); for (const [k, v] of [['Pontos',x.p],['Jogos',x.j],['Vitórias',x.v],['Empates',x.e],['Derrotas',x.d],['Gols',`${x.gp} a ${x.gc}`],['Saldo',sg > 0 ? '+' + sg : sg]]) { const d = mk('div'); d.append(mk('b','',v), mk('span','cp-k',k)); l.append(d); }
    c.append(mk('p','cp-pos', gr.comecou ? `${i + 1}º lugar no Grupo ${gr.grupo}` : `Grupo ${gr.grupo}, ainda sem jogos`), l); }
  c.append(mk('h4','','Jogos na Copinha 2027'), ...js.map((p) => { const e = linhaPartida(p); if (p.id === atual) e.classList.add('este'); return e; }));
  const go = cp.artilharia.filter((a) => a.time_id === t.id).sort((a,b) => b.gols - a.gols);
  if (go.length) c.append(mk('h4','','Goleadores'), mk('p','',go.map((a) => `${a.nome} (${a.gols})`).join(', ')));
  const k = cp.campanhas?.find((y) => y.time_id === t.id); c.append(mk('h4','','Na Copinha 2026'));
  if (!k) c.append(mk('p','','Não disputou.'));
  else { const u = k.partidas[k.partidas.length - 1], fim = k.fase === 7 ? (u.f > u.s ? 'foi campeão' : 'foi vice-campeão') : FASE26[k.fase], n = (q, a, b) => `${q} ${q === 1 ? a : b}`;
    c.append(mk('p','',`${fim[0].toUpperCase() + fim.slice(1)}: ${n(k.vitorias,'vitória','vitórias')}, ${n(k.empates,'empate','empates')} e ${n(k.derrotas,'derrota','derrotas')}, com ${n(k.gols_pro,'gol marcado','gols marcados')} e ${n(k.gols_contra,'sofrido','sofridos')}.`),
      mk('p','cp-count',`Último jogo: ${u.f} x ${u.s} contra ${u.adv.replace(/\b(SAF|FC|EC)\b\s?/gi, '').trim()}${u.f === u.s && k.fase > 1 && k.fase < 7 ? ', nos pênaltis' : ''}.`)); if (k.goleadores.length) c.append(mk('p','cp-count',`Goleadores: ${k.goleadores.slice(0,3).map((a) => `${a.nome} (${a.gols})`).join(', ')}.`)); }
  const f = pastaDoTime(t.id); if (f) { const a = mk('div','cp-acoes so-tela'); a.append(linkPasta(f, 'cp-btn', 'Material no Drive')); c.append(a); }
  return c;
}

const cacheHist = new Map();
function blocoHistorico(g) {
  const l = mk('div','cp-hists'), chave = g.versao + '|' + g.arquivos.map((a) => a.id).join(), c = cacheHist.get(g.id);
  const por = (hs) => l.replaceChildren(...linhasHistorico(hs, false, () => { cacheHist.delete(g.id); dash.desenhar('jogo'); }));
  if (c) por(c.hs); else l.append(mk('p','cp-count','Carregando…'));
  if (!c || c.chave !== chave) banco.historico(g.id, 40).then((hs) => { cacheHist.set(g.id, {chave, hs}); por(hs); }).catch(() => { if (!c) l.replaceChildren(mk('p','cp-count','Não foi possível carregar o histórico.')); });
  const s = caixa('Mudanças neste jogo', l); s.classList.add('so-tela'); return s;
}

async function usarFPF(g, p, b) { b.disabled = true; try { const n = await banco.salvar(g.id, g.versao, {data: p.data, horario: p.horario.slice(0,5)}); if (!n) { await sincronizar(); return; } troca((x) => ({...x, jogos: x.jogos.map((j) => j.id === n.id ? n : j)})); } catch { b.disabled = false; b.textContent = 'Não salvou. Tentar de novo'; } }

dash.draw('jogo', (el) => {
  const d = dash.data('jogos'); if (estado(el, d)) return;
  const g = d.data.find((x) => x.id === dash.params().jogo), voltar = botao('Voltar para a grade','', () => navegar('transmissoes'));
  if (!g) { document.title = 'Copinha 2027'; const c = caixa('Este jogo não está na grade', mk('p','','Ele pode ter sido excluído. No histórico dá para trazer de volta.')), a = mk('div','cp-acoes'); a.append(voltar, botao('Abrir histórico','', abrirHistorico)); c.append(a); el.replaceChildren(c); return; }
  document.title = `${g.mandante} x ${g.visitante} · Copinha 2027`;
  const p = oficial(g), ed = formularios.get(g.id), topo = mk('div','cp-hd so-tela'), ac = mk('div','cp-acoes'), zap = botao('Copiar para o WhatsApp','', () => copiar(textoJogo(g), zap));
  ac.append(zap, botao('Salvar na agenda','', () => baixarAgenda([g])), botao('Imprimir ficha','', () => print())); if (!ed) ac.append(botao('Editar jogo','pri', () => { const f = formulario(g); formularios.set(g.id, f); dash.desenhar('jogo'); f.querySelector('input').focus({preventScroll:true}); f.scrollIntoView({block:'center'}); }));
  topo.append(voltar, ac);

  const hero = mk('section','cp-hero cp-pgh'), qd = mk('div','cp-pgq'); qd.append(mk('span','cp-dia',quando(g.iso, sem[g.dia])), mk('b','cp-data',g.data), mk('b','cp-hora',g.horario));
  const sub = mk('p','cp-pgs', [p?.num_fase > 1 ? FASES[p.num_fase-1]?.[0] : p?.grupo ? `Grupo ${p.grupo}, ${p.rodada}ª rodada` : g.fase, p?.estadio, cidadeDe(g)].filter(Boolean).join(' · '));
  const cont = mk('span','cp-pgc', temPlacar(p) ? 'Encerrado' : passou(g) ? 'Aguardando resultado da FPF' : contagem(g)); if (!temPlacar(p) && !passou(g)) cont.dataset.inicio = g.inicio;
  hero.append(qd, partida(g,'cp-duelo'), sub, cont);

  const alertas = mk('div','cp-alertas');
  if (mudouNaFPF(g)) { const c = mk('section','cp-caixa cp-aten'); c.append(mk('p','',`Na tabela da FPF, este jogo está em ${p.data.split('-').reverse().slice(0,2).join('/')} às ${p.horario.slice(0,5)}.`)); const b = botao('Usar data e hora da FPF','pri', () => usarFPF(g, p, b)); c.append(b); alertas.append(c); }
  const ch = choques(g); if (ch.length) { const c = mk('section','cp-caixa cp-aten'), t = mk('div'); t.append(mk('b','','Choque na escala'), ...ch.map((x) => mk('p','',x))); c.append(t); alertas.append(c); }

  const tec = mk('div','cp-grid'); tec.append(dado('Entra no ar', `${g.no_ar} (pré-jogo de ${g.pre_jogo} min)`), dado('Bola rolando', g.horario), dado('Cidade', cidadeDe(g) + (g.km != null ? `, ${g.km} km de SP` : '')), dado('Estádio', p?.estadio), dado('TVU', g.tvu ? tvuTexto(g) : ''), dado('Transmissão na FPF', p ? canal(p) : 'Jogo sem ligação com a tabela'));
  if (p?.sumula) { const a = mk('a','cp-lk','Abrir súmula'); a.href = p.sumula; a.target = '_blank'; a.rel = 'noopener'; const x = mk('div'); x.append(mk('span','cp-k','Súmula'), a); tec.append(x); }
  const tr = ed ? caixa('Editar jogo', ed) : caixa('Transmissão', tec, mk('h4','','Equipe'), equipe(g, FUNC, 'cp-grid')); if (!ed && g.observacoes) tr.append(mk('h4','','Observações'), (() => { const o = mk('div','cp-obs'); o.append(mk('p','',g.observacoes)); return o; })());

  const gr = p?.grupo && grupoDe(p.grupo), lado = mk('div','cp-lateral'), cen = dash.data('comp').status === 'ok' && blocoCenarios(g, p); if (cen) lado.append(cen);
  if (gr) { const c = caixa(`Grupo ${gr.grupo}`, tabelaGrupo(gr, [p.mandante_id, p.visitante_id]), mk('p','cp-cruza',`Na 2ª fase, cruza com o Grupo ${gr.grupo % 2 ? gr.grupo + 1 : gr.grupo - 1}`)); c.classList.add('cp-gr','fixo'); const a = mk('div','cp-acoes so-tela'); a.append(botao('Ver na competição','', () => abrirGrupo(gr.grupo))); c.append(a); lado.append(c); }
  const arq = mk('section','cp-caixa so-tela'); arq.append(blocoArquivos(g));
  const esq = mk('div','cp-lateral'); esq.append(tr, arq);
  const cima = mk('div','cp-pg2' + (lado.children.length ? '' : ' um')); cima.append(esq); if (lado.children.length) cima.append(lado);
  const times = mk('div','cp-pgt'); if (dash.data('comp').status === 'ok') times.append(blocoTime(g.mandante, p?.mandante_id, p?.id), blocoTime(g.visitante, p?.visitante_id, p?.id));
  el.replaceChildren(topo, ...(alertas.children.length ? [alertas] : []), hero, cima, times, blocoHistorico(g));
});
setInterval(() => document.querySelectorAll('.cp-pgc[data-inicio]').forEach((e) => { e.textContent = contagem({inicio: e.dataset.inicio}); }), 20000);
