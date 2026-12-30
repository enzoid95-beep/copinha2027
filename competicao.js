// Aba Competição: grupos, jogos, artilharia e regulamento, com dados da FPF
const cazetv = (p) => /caz/i.test(p.canais || '') ? 1 : 0;
const canal = (p) => cazetv(p) ? 'CazéTV' : p.canais || 'Canal a definir';

dash.calc('indice', {inputs:['comp'], fn:({times, partidas}) => {
  const n = (v) => String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(), nomes = new Map(), vezes = new Map();
  for (const t of times) { const c = n(t.curto.replace(/-[A-Z]{2}$/,'')); vezes.set(c, (vezes.get(c) || 0) + 1); }
  for (const t of times) { const c = n(t.curto.replace(/-[A-Z]{2}$/,'')); if (vezes.get(c) === 1) nomes.set(c, t.id); }
  for (const t of times) nomes.set(n(t.curto), t.id);
  return {times: new Map(times.map((t) => [t.id, t])), partidas: new Map(partidas.map((p) => [p.id, p])), nomes};
}});

dash.calc('grupos', {inputs:['comp'], fn:({partidas, classificacao}) => {
  const G = new Map(), of = new Map(classificacao.map((c) => [c.time_id, c]));
  for (const p of partidas) {
    if (p.num_fase !== 1 || !p.grupo) continue;
    if (!G.has(p.grupo)) G.set(p.grupo, {grupo: p.grupo, sede: p.sede, jogos: [], times: new Map()});
    const g = G.get(p.grupo); g.jogos.push(p);
    for (const id of [p.mandante_id, p.visitante_id]) if (!g.times.has(id)) g.times.set(id, {id, p:0, j:0, v:0, e:0, d:0, gp:0, gc:0});
    if (p.gols_m == null || p.gols_v == null) continue;
    for (const [id, a, b] of [[p.mandante_id, p.gols_m, p.gols_v], [p.visitante_id, p.gols_v, p.gols_m]]) { const t = g.times.get(id); t.j++; t.gp += a; t.gc += b; if (a > b) { t.v++; t.p += 3; } else if (a === b) { t.e++; t.p++; } else t.d++; }
  }
  return [...G.values()].sort((a,b) => a.grupo - b.grupo).map((g) => {
    let ts = [...g.times.values()];
    // Quando a FPF já publicou a classificação da mesma rodada, vale a dela.
    if (ts.every((t) => of.get(t.id)?.jogos === t.j)) ts = ts.map((t) => { const o = of.get(t.id); return {id: t.id, pos: o.posicao, p: o.pontos, j: o.jogos, v: o.vitorias, e: o.empates, d: o.derrotas, gp: o.gols_pro, gc: o.gols_contra}; }).sort((a,b) => a.pos - b.pos);
    else {
      const k = (t) => [t.p, t.v, t.gp - t.gc, t.gp, -(of.get(t.id)?.vermelhos ?? 0), -(of.get(t.id)?.amarelos ?? 0)], cmp = (a,b) => { const x = k(a), y = k(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i]; return 0; };
      ts.sort((a,b) => { const c = cmp(a,b); if (c) return c; if (ts.filter((t) => !cmp(t,a)).length !== 2) return 0;
        const p = g.jogos.find((x) => x.gols_m != null && [x.mandante_id, x.visitante_id].includes(a.id) && [x.mandante_id, x.visitante_id].includes(b.id)); return !p || p.gols_m === p.gols_v ? 0 : (p.gols_m > p.gols_v ? p.mandante_id : p.visitante_id) === a.id ? -1 : 1; });
    }
    return {...g, times: ts, comecou: ts.some((t) => t.j)};
  });
}});

const nomeTime = (id, reserva) => indice()?.times.get(id)?.curto || reserva || 'A definir';
function linhaPartida(p, comGrupo, comData) {
  const e = mk('div','cp-pt' + (cazetv(p) ? ' cz' : '')), m = mk('span','cp-lado m'), v = mk('span','cp-lado');
  m.append(mk('span','',nomeTime(p.mandante_id, p.mandante)), escudo(clube('', p.mandante_id), p.mandante)); v.append(escudo(clube('', p.visitante_id), p.visitante), mk('span','',nomeTime(p.visitante_id, p.visitante)));
  const q = mk('span','cp-ptq'); q.append(mk('b','',p.horario ? p.horario.slice(0,5) : 'A definir')); if (!comGrupo || comData) q.append(mk('small','',p.data ? p.data.split('-').reverse().slice(0,2).join('/') : ''));
  const i = mk('span','cp-pti'); i.append(mk('span', cazetv(p) ? 'cp-tag t1' : '', canal(p))); if (comGrupo) i.append(mk('small','',[p.grupo ? 'Grupo ' + p.grupo : FASES[p.num_fase - 1]?.[0], p.cidade].filter(Boolean).join(' · ')));
  if (p.sumula) { const a = mk('a','cp-lk','Súmula'); a.href = p.sumula; a.target = '_blank'; a.rel = 'noopener'; i.append(a); }
  e.append(q, m, mk('span','cp-pl', temPlacar(p) ? `${p.gols_m} x ${p.gols_v}` : 'x'), v, i); return e;
}
const falhou = (el, d) => { if (d.status === 'ok') return false; el.replaceChildren(mk('p','cp-count', d.status === 'error' ? 'Não foi possível carregar os dados da competição. O painel tenta de novo sozinho.' : 'Carregando…')); return true; };

// Grupos
function tabelaGrupo(g, marcar = []) {
    const t = mk('table'), th = mk('thead'), tr = mk('tr'), tb = mk('tbody');
    for (const [x, n] of [['Time','Time'],['P','Pontos'],['J','Jogos'],['V','Vitórias'],['E','Empates'],['D','Derrotas'],['SG','Saldo de gols']]) { const e = mk('th','',x); e.scope = 'col'; if (x !== n) { const ab = mk('abbr','',x); ab.title = n; e.replaceChildren(ab); } tr.append(e); }
    th.append(tr);
    g.times.forEach((x, i) => { const l = mk('tr', (g.comecou && i < 2 ? 'zona' : '') + (marcar.includes(x.id) ? ' marca' : '')), n = mk('td'), w = mk('span','cp-lado'); w.append(escudo(clube('', x.id), nomeTime(x.id)), mk('span','',nomeTime(x.id))); n.append(w); l.append(n);
      const sg = x.gp - x.gc; for (const v of [x.p, x.j, x.v, x.e, x.d, sg > 0 ? '+' + sg : sg]) l.append(mk('td','',v)); tb.append(l); });
    t.append(th, tb); return t;
}
const gruposAbertos = new Set();
dash.draw('grupos', (el) => {
  const d = dash.data('grupos'); if (falhou(el, d)) return;
  const pr = dash.params(), q = norm(pr.buscaGrupo).trim(), num = q.match(/^(?:grupo\s*)?(\d{1,2})$/)?.[1];
  const gs = d.data.filter((g) => (!pr.soCaze || g.jogos.some(cazetv)) && (!q || (num ? g.grupo === +num : norm([g.sede, ...g.times.map((t) => nomeTime(t.id))].join(' ')).includes(q))));
  el.replaceChildren(...(gs.length ? gs.map((g) => {
    const c = mk('article','cp-gr'); c.id = 'grupo-' + g.grupo; const h = mk('div','cp-grh'); h.append(mk('h3','','Grupo ' + g.grupo), mk('span','',g.sede)); c.append(h);
    c.append(tabelaGrupo(g));
    const dt = mk('details'), corpoG = () => { if (dt.open && dt.children.length === 1) dt.append(...g.jogos.map((p) => linhaPartida(p))); }; dt.open = gruposAbertos.has(g.grupo);
    dt.append(mk('summary','','Jogos do grupo')); dt.ontoggle = () => { dt.open ? gruposAbertos.add(g.grupo) : gruposAbertos.delete(g.grupo); corpoG(); }; corpoG(); c.append(dt);
    c.append(mk('p','cp-cruza',`Na 2ª fase, cruza com o Grupo ${g.grupo % 2 ? g.grupo + 1 : g.grupo - 1}`)); return c;
  }) : [mk('p','cp-count','Nenhum grupo encontrado.')]));
});

// Jogos por dia
const diaPadrao = (ps) => { const ds = [...new Set(ps.map((p) => p.data).filter(Boolean))].sort(); return ds.find((x) => x >= hojeISO()) || ds[ds.length - 1]; };
const nomeDia = (iso) => ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'][new Date(iso + 'T12:00:00Z').getUTCDay()];
dash.draw('diasComp', (el) => {
  const d = dash.data('comp'); if (d.status !== 'ok') { el.replaceChildren(); return; }
  const ds = [...new Set(d.data.partidas.map((p) => p.data).filter(Boolean))].sort(), sel = dash.params().diaComp || diaPadrao(d.data.partidas);
  const foco = el.contains(document.activeElement);
  el.replaceChildren(...ds.map((x) => { const b = mk('button','cp-day'); b.type = 'button'; b.setAttribute('aria-pressed', String(x === sel)); b.append(mk('small','',x === hojeISO() ? 'HOJE' : nomeDia(x).slice(0,3).toUpperCase()), x.split('-').reverse().slice(0,2).join('/')); b.onclick = () => dash.setParams({diaComp: x}); return b; }));
  if (foco) el.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
});
dash.draw('partidas', (el) => {
  const d = dash.data('comp'); if (falhou(el, d)) return;
  const pr = dash.params(), dia = pr.diaComp || diaPadrao(d.data.partidas), doDia = d.data.partidas.filter((p) => p.data === dia), ps = doDia.filter((p) => !pr.soCazeJogos || cazetv(p));
  el.replaceChildren(mk('h3','cp-dh',`${quando(dia, nomeDia(dia))}: ${ps.length} ${ps.length === 1 ? 'jogo' : 'jogos'}`), ...(ps.length ? ps.map((p) => linhaPartida(p, true)) : [mk('p','cp-count','A CazéTV não tem jogo neste dia.')]));
});

// Artilharia
dash.draw('artilharia', (el) => {
  const d = dash.data('comp'); if (falhou(el, d)) return;
  const a = [...d.data.artilharia].sort((x,y) => y.gols - x.gols || x.nome.localeCompare(y.nome)).slice(0,40);
  if (!a.length) { const v = mk('div','cp-vazio'); v.append(mk('b','','A artilharia começa com a bola rolando'), mk('p','','Os goleadores aparecem aqui assim que a FPF publicar os gols dos primeiros jogos, em 02/01.')); el.replaceChildren(v); return; }
  let pos = 0, ant = null;
  el.replaceChildren(...a.map((x, i) => { if (x.gols !== ant) { pos = i + 1; ant = x.gols; } const l = mk('div','cp-gol' + (pos === 1 ? ' lider' : '')), n = mk('span','cp-goln'); n.append(mk('b','',x.nome), mk('small','',nomeTime(x.time_id)));
    l.append(mk('span','cp-golp',pos + 'º'), escudo(clube('', x.time_id), nomeTime(x.time_id)), n, mk('span','cp-golg',x.gols), mk('small','',x.gols === 1 ? 'gol' : 'gols')); return l; }));
});
dash.draw('fonte', (el) => { const s = dash.data('sinc').data; el.textContent = s?.concluida_em ? 'Dados oficiais da FPF, conferidos ' + (hojeISO() === new Intl.DateTimeFormat('en-CA', {timeZone:'America/Sao_Paulo'}).format(new Date(s.concluida_em)) ? 'hoje' : new Date(s.concluida_em).toLocaleDateString('pt-BR', {timeZone:'America/Sao_Paulo', day:'2-digit', month:'2-digit'})) + ' às ' + new Date(s.concluida_em).toLocaleTimeString('pt-BR', {timeZone:'America/Sao_Paulo', hour:'2-digit', minute:'2-digit'}) + '.' : 'Dados oficiais da FPF.'; });

// Navegação: cada aba e cada jogo têm endereço próprio, então dá para voltar e mandar o link
const ABAS = ['transmissoes','competicao','drive'], PARTES = ['grupos','jogos','artilharia','regulamento'];
const parteAtual = () => document.querySelector('[data-parte]:not([hidden])')?.dataset.parte || 'grupos';
const posicoes = new Map(); let rotaAtual = null, grupoAlvo = null;
history.scrollRestoration = 'manual';
function mostrar(aba, parte) {
  document.querySelectorAll('[data-aba]').forEach((s) => { s.hidden = s.dataset.aba !== aba; });
  if (parte) document.querySelectorAll('[data-parte]').forEach((s) => { s.hidden = s.dataset.parte !== parte; });
  const marcada = aba === 'jogo' ? 'transmissoes' : aba;
  document.querySelectorAll('[data-ir]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.ir === marcada || b.dataset.ir === (parte || parteAtual()))));
}
function rota() {
  const h = decodeURIComponent(location.hash.slice(1)), antes = rotaAtual;
  if (antes != null) posicoes.set(antes, scrollY);
  rotaAtual = h || 'transmissoes';
  if (h.startsWith('jogo/')) { mostrar('jogo'); dash.setParams({jogo: h.slice(5)}); }
  else { mostrar(PARTES.includes(h) ? 'competicao' : ABAS.includes(h) ? h : 'transmissoes', PARTES.includes(h) ? h : null); document.title = 'Copinha 2027 · Central de transmissões CazéTV'; dash.desenhar(); }
  // Voltando de um jogo, a grade fica onde estava.
  if (antes !== rotaAtual) scrollTo(0, antes?.startsWith('jogo/') && !h.startsWith('jogo/') ? posicoes.get(rotaAtual) || 0 : PARTES.includes(h) && PARTES.includes(antes) ? scrollY : 0);
  if (grupoAlvo) { const c = document.getElementById('grupo-' + grupoAlvo); grupoAlvo = null; c?.scrollIntoView({block:'center'}); c?.classList.add('foco'); setTimeout(() => c?.classList.remove('foco'), 2500); }
}
const navegar = (alvo) => { if (location.hash === '#' + alvo) rota(); else location.hash = alvo; };
function abrirGrupo(n) { document.querySelectorAll('#buscaGrupo').forEach((e) => { e.value = ''; }); document.querySelectorAll('#soCaze').forEach((e) => { e.checked = false; }); dash.setParams({buscaGrupo:'', soCaze:false}); gruposAbertos.add(n); grupoAlvo = n; navegar('grupos'); }
addEventListener('hashchange', rota);
document.querySelectorAll('[data-ir]').forEach((b) => b.addEventListener('click', () => navegar(b.dataset.ir === 'competicao' ? parteAtual() : b.dataset.ir)));
document.querySelectorAll('#buscaGrupo').forEach((e) => e.addEventListener('input', espera(() => dash.setParams({buscaGrupo: e.value}))));
document.querySelectorAll('#soCaze').forEach((e) => e.addEventListener('change', () => dash.setParams({soCaze: e.checked})));
document.querySelectorAll('#soCazeJogos').forEach((e) => e.addEventListener('change', () => dash.setParams({soCazeJogos: e.checked})));

// Carga: mostra na hora a última versão guardada no aparelho e busca novidades a cada 20 segundos
const COPIA = 'copinha2027-v10';
let ultima = '', ultimaComp = null, buscando = false;
const guardar = (k, t) => { try { localStorage.setItem(COPIA + k, t); } catch {} };
const lerCopia = (k) => { try { return JSON.parse(localStorage.getItem(COPIA + k)); } catch { return null; } };
async function sincronizar() {
  if (buscando) return; buscando = true;
  const avisos = document.querySelectorAll('#aviso');
  try {
    const {dados, sinc} = await banco.carregar(), t = JSON.stringify(dados);
    const comp = sinc.alterada_em !== ultimaComp || dash.data('comp').status !== 'ok' ? await banco.competicao() : null;
    avisos.forEach((a) => { a.hidden = true; });
    if (digitando()) return; // não redesenha enquanto alguém digita
    dash.guardar('sinc', sinc);
    if (comp) { ultimaComp = sinc.alterada_em; guardar('c', JSON.stringify({em: ultimaComp, comp})); dash.guardar('comp', comp); }
    if (t !== ultima) { ultima = t; guardar('j', t); dash.guardar('bruto', dados); }
    if (comp || t !== desenhada) { desenhada = t; dash.desenhar(); } else dash.desenhar('fonte');
  } catch (e) {
    console.error(e);
    for (const k of ['bruto','comp']) if (dash.data(k).status !== 'ok') dash.guardar(k, [], 'error');
    dash.desenhar();
    avisos.forEach((a) => { a.hidden = dash.data('bruto').status !== 'ok'; });
  } finally { buscando = false; }
}
let desenhada = '';
{ const j = lerCopia('j'), c = lerCopia('c'); if (j) dash.guardar('bruto', j); if (c?.comp) { dash.guardar('comp', c.comp); ultimaComp = c.em; } }
rota();
sincronizar();
setInterval(() => { if (!document.hidden) sincronizar(); }, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) sincronizar(); });
window.addEventListener('beforeunload', (e) => {
  const enviando = [...envios.values()].flat().some((x) => !x.erro);
  if (enviando || novoAberto?.sujo() || [...formularios.values()].some((f) => f.sujo())) e.preventDefault();
});
