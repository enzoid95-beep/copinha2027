// Cálculos: cruzam as duas abas e geram os números do painel
dash.calc('jogos', {inputs:['escala'], title:'Jogos', description:'Um jogo por linha da aba principal, com os campos vazios contados.',
 fn:(escala) => {
  const s = (v) => String(v ?? '').replace(/\u200b/g,'').trim();
  const slug = (v) => s(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-');
  const cols = {reporter:'Repórter', cinegrafista:'Cinegrafista', produtor_campo:'Produtor Campo', narrador:'Narrador', comentarista_1:'Comentarista 1', comentarista_2:'Comentarista 2', coordenador:'Coordenador', producao:'Produção', reporter_torcida:'Repórter Torcida', produtor_torcida:'Produtor Torcida'};
  let fase = '';
  const out = [];
  for (const r of escala) {
    const data = s(r['Data']);
    if (!data && /FASE|OITAVAS|QUARTAS|SEMI|FINAL/i.test(s(r['Dia']))) { fase = s(r['Dia']); continue; }
    if (!/^\d{1,2}\/\d{1,2}/.test(data) || !s(r['Mandante'])) continue;
    const [d, m] = data.split('/').map((x) => String(Number(x)).padStart(2,'0'));
    const [hh, mm] = s(r['Horário']).split(':').map(Number);
    const ini = hh*60 + (mm||0), ar = ini - (Number(s(r['Pré-jogo']))||0);
    const f = (t) => String(Math.floor(t/60)).padStart(2,'0') + ':' + String(t%60).padStart(2,'0');
    const g = {id: `${d}${m}-${slug(r['Mandante'])}`, fase, dia: s(r['Dia']), data: `${d}/${m}`, horario: f(ini), no_ar: f(ar), inicio: `2027-${m}-${d}T${f(ini)}:00-03:00`,
      cidade: s(r['LOCAL']), mandante: s(r['Mandante']), visitante: s(r['Visitante']), km: Number(s(r['DISTANCIA']).replace(/[^\d]/g,''))||null, tvu: s(r['TVU'])};
    for (const k in cols) g[k] = s(r[cols[k]]) || null;
    g.em_aberto = ['reporter','cinegrafista','produtor_campo','narrador','comentarista_1','comentarista_2','coordenador','producao'].filter((k) => !g[k]).length;
    g.cabine_ok = !!(g.narrador && g.comentarista_1 && g.comentarista_2);
    out.push(g);
  }
  return out.sort((a,b) => a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : 0);
 }});

dash.calc('resumo', {inputs:['jogos'], title:'Resumo da operação', description:'Totais da aba principal. Nomes faltando não incluem repórter e produtor de torcida.',
 fn:(jogos) => {
  let choques = 0;
  for (const cs of [['tvu'],['reporter'],['cinegrafista'],['produtor_campo'],['narrador'],['comentarista_1','comentarista_2'],['coordenador'],['producao']]) { const m = {};
    for (const g of jogos) for (const c of cs) if (g[c] && g[c] !== 'NÃO' && !/^ENG /.test(g[c])) { const k = g.data + '|' + g[c]; m[k] = (m[k]||0) + 1; }
    choques += Object.values(m).filter((x) => x > 1).length; }
  return [{jogos: jogos.length, dias: new Set(jogos.map((g) => g.data)).size, cidades: new Set(jogos.map((g) => g.cidade)).size, abertas: jogos.reduce((t,g) => t + g.em_aberto, 0), cabines: jogos.filter((g) => g.cabine_ok).length, choques}];
 }});

dash.calc('fases', {inputs:['escala','jogos'], title:'Próximas fases', description:'Fases da aba principal que ainda não têm jogos.',
 fn:(escala, jogos) => { const out = []; let cur = null;
  for (const r of escala) { const dia = String(r['Dia'] ?? '').trim();
    if (r['Data'] || !dia) continue;
    if (/FASE|OITAVAS|QUARTAS|SEMI|FINAL/i.test(dia)) { cur = {fase: dia, dias: []}; out.push(cur); }
    else if (cur) for (const m of dia.matchAll(/(\d{1,2})(?:\/\d{1,2})?/g)) cur.dias.push(m[1]); }
  return out.filter((f) => f.dias.length && !jogos.some((g) => g.fase === f.fase)).map((f) => ({fase: f.fase, datas: f.dias.join(' e ') + ' de janeiro'})); }});
// Interface

const root = [...document.querySelectorAll('.cp')];
const FUNC = [['reporter','Repórter'],['cinegrafista','Cinegrafista'],['produtor_campo','Produtor de campo'],['narrador','Narrador'],['comentarista_1','Comentarista 1'],['comentarista_2','Comentarista 2'],['coordenador','Coordenador'],['producao','Produção'],['reporter_torcida','Repórter torcida'],['produtor_torcida','Produtor torcida']];
const abertos = new Set();
const norm = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const val = (g, f, cls, tag='span') => { const e = mk(tag, cls, g[f] ?? 'Em aberto'); if (g[f] == null) e.classList.add('cp-open'); e.dataset.source = 'jogos'; e.dataset.field = f; e.dataset.where = 'id=' + g.id; return e; };
const partida = (g, cls) => { const e = mk('div', cls); e.append(val(g,'mandante'), ' ', mk('i','','x'), ' ', val(g,'visitante')); return e; };
const estado = (el, d) => { if (d.status === 'ok') return false; el.replaceChildren(mk('p','cp-count', d.status === 'error' ? 'Não foi possível carregar os dados.' : 'Carregando…')); return true; };
const sem = {'SÁB':'Sábado','DOM':'Domingo','SEG':'Segunda','TER':'Terça','QUA':'Quarta','QUI':'Quinta','SEX':'Sexta'};
const tag = (g) => { const e = val(g,'tvu','cp-tag ' + (/1$/.test(g.tvu) ? 't1' : /2$/.test(g.tvu) ? 't2' : 't0')); if (!/^TVU/.test(g.tvu)) e.textContent = 'Sem TVU'; return e; };
const equipe = (g, fs, cls) => { const w = mk('div', cls); for (const [f,l] of fs) { const b = mk('div'); b.append(mk('span','cp-k',l), val(g,f,'cp-v')); w.append(b); } return w; };

dash.draw('v', (el) => { const d = dash.data('resumo'); el.textContent = d.status === 'ok' && d.data[0] ? d.data[0][el.dataset.k] : '—'; });

const heroFill = (el) => {
  const d = dash.data('jogos'); if (estado(el, d)) return;
  const now = Date.now(), g = d.data.find((x) => new Date(x.inicio).getTime() + 2*36e5 > now);
  if (!g) { el.replaceChildren(mk('div','cp-match','Nenhum jogo futuro na escala')); return; }
  const min = Math.ceil((new Date(g.inicio) - now)/6e4), dd = Math.floor(min/1440), h = Math.floor(min%1440/60);
  const falta = min <= 0 ? 'Bola rolando' : dd ? `Faltam ${dd} d ${h} h` : h ? `Faltam ${h} h ${min%60} min` : `Faltam ${min} min`;
  const hh = mk('div','cp-hh'); hh.append(mk('span','','Próximo jogo'), mk('span','',falta));
  const w = mk('div','cp-when'), q = mk('span','',(sem[g.dia] || g.dia) + ', '); q.append(val(g,'data'), ' às ', val(g,'horario'));
  const a = mk('span','','Pré-jogo às '); a.append(val(g,'no_ar'));
  const c = mk('span'); c.append(val(g,'cidade')); if (g.km) c.append(' · ', val(g,'km'), '\u00a0km');
  w.append(q, a, c, tag(g));
  el.replaceChildren(hh, partida(g,'cp-match'), w, equipe(g, FUNC.slice(0,8), 'cp-crew'));
};
dash.draw('hero', {mount: (el) => setInterval(() => heroFill(el), 30000), update: heroFill, unmount: (el, t) => clearInterval(t)});

const P = () => { const p = dash.params(); return {dia: p.dia || '', tvu: p.tvu || '', busca: norm(p.busca).trim(), pend: !!p.pend}; };
const filtra = (gs) => { const p = P(); return gs.filter((g) => (!p.dia || g.data === p.dia) && (!p.tvu || g.tvu === p.tvu) && (!p.pend || !g.cabine_ok) && (!p.busca || norm([g.mandante,g.visitante,g.cidade,...FUNC.map(([f]) => g[f] ?? '')].join(' ')).includes(p.busca))); };

dash.draw('dias', (el) => {
  const d = dash.data('jogos'), sel = P().dia, ds = [...new Map((d.status === 'ok' ? d.data : []).map((g) => [g.data, g.dia]))];
  const foco = el.contains(document.activeElement) ? document.activeElement.dataset.d : null;
  el.replaceChildren(...[['','Todos'],...ds].map(([data, dia]) => { const b = mk('button','cp-day'); b.type = 'button'; b.dataset.d = data; b.setAttribute('aria-pressed', String(sel === data));
    if (data) b.append(mk('small','',dia), data); else b.append('Todos'); b.onclick = () => dash.setParams({dia: data}); return b; }));
  if (foco != null) for (const b of el.children) if (b.dataset.d === foco) b.focus({preventScroll:true});
});
dash.draw('conta', (el) => { const d = dash.data('jogos'); if (d.status !== 'ok') { el.textContent = ''; return; } const n = filtra(d.data).length; el.textContent = n === d.data.length ? 'Clique em um jogo para ver a equipe completa.' : n ? `Mostrando ${n} de ${d.data.length} jogos.` : 'Nenhum jogo com esses filtros.'; });
dash.draw('lista', (el) => {
  const d = dash.data('jogos'); if (estado(el, d)) return;
  const out = []; let dia = '';
  for (const g of filtra(d.data)) {
    if (g.data !== dia) { dia = g.data; const h = mk('h3','cp-dh', sem[g.dia] || g.dia); h.append(mk('span','',g.data)); out.push(h); }
    const det = mk('details','cp-game'); det.id = 'jogo-' + g.id; det.open = abertos.has(g.id);
    det.ontoggle = () => { det.open ? abertos.add(g.id) : abertos.delete(g.id); };
    const s = mk('summary'), st = mk('span','cp-st' + (g.em_aberto ? ' w' : ''));
    if (g.em_aberto) st.append(g.em_aberto > 1 ? 'Faltam ' : 'Falta ', val(g,'em_aberto')); else st.append('Completo');
    const cl = (f, c, l) => { const e = mk('div','cp-c ' + c); e.append(mk('span','cp-k',l), val(g,f)); return e; };
    const com = mk('div','cp-c cp-co'); com.append(mk('span','cp-k','Comentaristas'), val(g,'comentarista_1'), ', ', val(g,'comentarista_2'));
    const ci = mk('div','cp-c cp-ci'); ci.append(val(g,'cidade')); if (g.km) ci.append(' · ', val(g,'km'), '\u00a0km');
    s.append(val(g,'horario','cp-h'), partida(g,'cp-t'), ci, tag(g), cl('reporter','cp-rp','Repórter'), cl('narrador','cp-nr','Narrador'), com, st);
    det.append(s, equipe(g, FUNC, 'cp-det')); out.push(det);
  }
  el.replaceChildren(...out);
});

dash.draw('fases', (el) => { const d = dash.data('fases'); if (estado(el, d)) return;
  el.replaceChildren(...d.data.map((f, i) => { const b = mk('div'); b.style.setProperty('--i', i); b.append(mk('b','',f.fase), mk('span','',f.datas + ', jogos a definir')); return b; })); });

for (const c of root) {
  c.querySelectorAll('#busca').forEach((e) => e.addEventListener('input', () => dash.setParams({busca: e.value})));
  c.querySelectorAll('#tvu').forEach((e) => e.addEventListener('change', () => dash.setParams({tvu: e.value})));
  c.querySelectorAll('#pend').forEach((e) => e.addEventListener('change', () => dash.setParams({pend: e.checked})));
}
let antes = null;
window.addEventListener('beforeprint', () => { antes ??= new Set(abertos); document.querySelectorAll('.cp-game').forEach((e) => { e.open = true; }); });
window.addEventListener('afterprint', () => { if (!antes) return; const a = antes; antes = null; document.querySelectorAll('.cp-game').forEach((e) => { e.open = a.has(e.id.slice(5)); }); });

dash.start();
