// Cálculos: cruzam as duas abas e geram os números do painel
const FASES = [['1ª fase','2 a 11 de janeiro'],['2ª fase','12 e 13 de janeiro'],['3ª fase','14 e 15 de janeiro'],['Oitavas','16 e 17 de janeiro'],['Quartas','18 e 19 de janeiro'],['Semi','21 e 22 de janeiro'],['Final','25 de janeiro']];

dash.calc('jogos', {inputs:['bruto'], fn:({jogos, arquivos}) => {
  const DIAS = ['DOM','SEG','TER','QUA','QUI','SEX','SÁB'], p2 = (n) => String(n).padStart(2,'0');
  return jogos.map((r) => {
    const [, m, d] = r.data.split('-'), hora = r.horario.slice(0,5), [hh, mm] = hora.split(':').map(Number);
    const ar = (hh*60 + mm - r.pre_jogo + 1440) % 1440;
    return {...r, bruto: r, data: `${d}/${m}`, dia: DIAS[new Date(r.data + 'T12:00:00Z').getUTCDay()], horario: hora,
      no_ar: `${p2(Math.floor(ar/60))}:${p2(ar%60)}`, inicio: `${r.data}T${hora}:00-03:00`,
      em_aberto: ['reporter','cinegrafista','produtor_campo','narrador','comentarista_1','comentarista_2','coordenador','producao'].filter((k) => !r[k]).length,
      cabine_ok: !!(r.narrador && r.comentarista_1 && r.comentarista_2), arquivos: arquivos.filter((a) => a.jogo_id === r.id)};
  }).sort((a,b) => a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : a.id < b.id ? -1 : 1);
}});

dash.calc('resumo', {inputs:['jogos'],
 fn:(jogos) => {
  let choques = 0;
  for (const cs of [['tvu'],['reporter'],['cinegrafista'],['produtor_campo'],['narrador'],['comentarista_1','comentarista_2'],['coordenador'],['producao']]) { const m = {};
    for (const g of jogos) for (const c of cs) if (g[c] && g[c] !== 'NÃO' && !/^ENG /.test(g[c])) { const k = g.data + '|' + g[c]; m[k] = (m[k]||0) + 1; }
    choques += Object.values(m).filter((x) => x > 1).length; }
  return [{jogos: jogos.length, dias: new Set(jogos.map((g) => g.data)).size, cidades: new Set(jogos.map((g) => g.cidade)).size, abertas: jogos.reduce((t,g) => t + g.em_aberto, 0), cabines: jogos.filter((g) => g.cabine_ok).length, choques}];
 }});

dash.calc('fases', {inputs:['jogos'], fn:(jogos) => FASES.filter(([f]) => !jogos.some((g) => g.fase === f)).map(([fase, datas]) => ({fase, datas}))});

// Interface

const root = [...document.querySelectorAll('.cp')];
const FUNC = [['reporter','Repórter'],['cinegrafista','Cinegrafista'],['produtor_campo','Produtor de campo'],['narrador','Narrador'],['comentarista_1','Comentarista 1'],['comentarista_2','Comentarista 2'],['coordenador','Coordenador'],['producao','Produção'],['reporter_torcida','Repórter torcida'],['produtor_torcida','Produtor torcida']];
const abertos = new Set();
const norm = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const val = (g, f, cls, tag='span') => { const e = mk(tag, cls, g[f] ?? 'Em aberto'); if (g[f] == null) e.classList.add('cp-open'); return e; };
const partida = (g, cls) => { const e = mk('div', cls); e.append(val(g,'mandante'), ' ', mk('i','','x'), ' ', val(g,'visitante')); return e; };
const estado = (el, d) => { if (d.status === 'ok') return false; el.replaceChildren(mk('p','cp-count', d.status === 'error' ? 'Não foi possível carregar os jogos. Confira a internet: o painel tenta de novo sozinho.' : 'Carregando…')); return true; };
const sem = {'SÁB':'Sábado','DOM':'Domingo','SEG':'Segunda','TER':'Terça','QUA':'Quarta','QUI':'Quinta','SEX':'Sexta'};
const tag = (g) => { const e = val(g,'tvu','cp-tag ' + (/1$/.test(g.tvu) ? 't1' : /2$/.test(g.tvu) ? 't2' : 't0')); if (!g.tvu) { e.className = 'cp-tag t0 cp-open'; e.textContent = 'TVU a definir'; } else if (g.tvu === 'NÃO') e.textContent = 'Sem TVU'; return e; };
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
const filtra = (gs) => { const p = P(); return gs.filter((g) => (!p.dia || g.data === p.dia) && (!p.tvu || g.tvu === p.tvu) && (!p.pend || !g.cabine_ok) && (!p.busca || norm([g.mandante,g.visitante,g.cidade,...FUNC.map(([f]) => g[f] ?? ''), g.observacoes ?? ''].join(' ')).includes(p.busca))); };

dash.draw('dias', (el) => {
  const d = dash.data('jogos'), sel = P().dia, ds = [...new Map((d.status === 'ok' ? d.data : []).map((g) => [g.data, g.dia]))];
  const foco = el.contains(document.activeElement) ? document.activeElement.dataset.d : null;
  el.replaceChildren(...[['','Todos'],...ds].map(([data, dia]) => { const b = mk('button','cp-day'); b.type = 'button'; b.dataset.d = data; b.setAttribute('aria-pressed', String(sel === data));
    if (data) b.append(mk('small','',dia), data); else b.append('Todos'); b.onclick = () => dash.setParams({dia: data}); return b; }));
  if (foco != null) for (const b of el.children) if (b.dataset.d === foco) b.focus({preventScroll:true});
});
dash.draw('conta', (el) => { const d = dash.data('jogos'); if (d.status !== 'ok') { el.textContent = ''; return; } const n = filtra(d.data).length; el.textContent = n === d.data.length ? 'Clique em um jogo para ver a equipe, editar ou enviar arquivos.' : n ? `Mostrando ${n} de ${d.data.length} jogos.` : 'Nenhum jogo com esses filtros.'; });

// Dentro do jogo: detalhes, arquivos e edição
const formularios = new Map(), envios = new Map();
const tamanho = (b) => b >= 1048576 ? (b/1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b/1024)) + ' KB';
const botao = (texto, cls, fn) => { const b = mk('button', 'cp-btn ' + (cls || ''), texto); b.type = 'button'; b.onclick = fn; return b; };
const troca = (fn) => { const b = dash.data('bruto').data; dash.definir('bruto', 'ok', fn(b)); };

function enviarArquivos(g, lista) {
  for (const arq of lista) {
    const e = {nome: arq.name, texto: 'Enviando… 0%', erro: false};
    envios.set(g.id, [...(envios.get(g.id) || []), e]);
    const some = () => envios.set(g.id, (envios.get(g.id) || []).filter((x) => x !== e));
    banco.enviar(g.id, arq, (p) => { e.texto = p < 100 ? `Enviando… ${p}%` : 'Finalizando…'; if (e.el) e.el.textContent = e.texto; })
      .then((novo) => { some(); troca((b) => ({...b, arquivos: [...b.arquivos.filter((a) => a.id !== novo.id), novo]})); })
      .catch((err) => { e.erro = true; e.texto = 'Não enviado: ' + err.message; e.fechar = () => { some(); dash.desenhar(); }; dash.desenhar(); });
  }
  dash.desenhar();
}

function blocoArquivos(g) {
  const w = mk('div','cp-arqs'); w.append(mk('h4','','Arquivos'));
  const ul = mk('ul');
  for (const a of g.arquivos) {
    const li = mk('li'), l = mk('a','',a.nome); l.href = banco.link(a); l.target = '_blank'; l.rel = 'noopener';
    const d = mk('a','cp-lk','Baixar'); d.href = banco.link(a, true);
    const x = botao('Remover','lk', () => {
      if (!x.dataset.certeza) { x.dataset.certeza = '1'; x.textContent = 'Confirmar'; setTimeout(() => { delete x.dataset.certeza; x.textContent = 'Remover'; }, 4000); return; }
      x.disabled = true;
      banco.remover(a.id).then(() => troca((b) => ({...b, arquivos: b.arquivos.filter((y) => y.id !== a.id)}))).catch(() => { x.disabled = false; x.textContent = 'Não removido. Tentar de novo'; });
    });
    li.append(l, mk('span','cp-k',tamanho(a.tamanho)), d, x); ul.append(li);
  }
  for (const e of envios.get(g.id) || []) {
    const li = mk('li'); e.el = mk('span', e.erro ? 'cp-open' : 'cp-k', e.texto); li.append(mk('span','',e.nome), e.el);
    if (e.fechar) li.append(botao('Fechar','lk', e.fechar)); ul.append(li);
  }
  if (ul.children.length) w.append(ul);
  const zona = mk('label','cp-zona'), inp = mk('input'); inp.type = 'file'; inp.multiple = true; inp.accept = banco.aceitos;
  inp.onchange = () => { enviarArquivos(g, [...inp.files]); inp.value = ''; };
  zona.append(inp, mk('b','','Enviar arquivos'), mk('span','','ou arraste para cá. Até 50 MB cada.'));
  zona.ondragover = (e) => { e.preventDefault(); zona.classList.add('sobre'); };
  zona.ondragleave = () => zona.classList.remove('sobre');
  zona.ondrop = (e) => { e.preventDefault(); zona.classList.remove('sobre'); enviarArquivos(g, [...e.dataTransfer.files]); };
  w.append(zona); return w;
}

const CAMPOS_JOGO = [['mandante','Mandante',{req:1, max:80}],['visitante','Visitante',{req:1, max:80}],['fase','Fase',{op: FASES.map(([f]) => [f, f])}],
  ['data','Data',{tipo:'date', req:1, min:'2027-01-01', max:'2027-02-28'}],['horario','Horário',{tipo:'time', req:1}],['pre_jogo','Pré-jogo (minutos)',{tipo:'number', req:1, min:0, max:300}],
  ['cidade','Cidade',{max:80, lista:'cidades'}],['km','Distância (km)',{tipo:'number', min:0, max:5000}],['tvu','TVU',{op:[['','A definir'],['TVU-SP 1','TVU-SP 1'],['TVU-SP 2','TVU-SP 2'],['NÃO','Sem TVU']]}]];
const NUM = new Set(['km','pre_jogo']);
const paraCampo = (r, f) => r[f] == null ? '' : f === 'horario' ? r[f].slice(0,5) : String(r[f]);
const paraBanco = (f, v) => { const t = v.trim(); return NUM.has(f) ? (t === '' ? null : Number(t)) : t || null; };

function formulario(g) {
  let base = g.bruto; const campos = {}, rotulos = {};
  const fm = mk('form','cp-form'), msg = mk('p','cp-msg'); msg.setAttribute('role','status');
  const campo = (w, f, l, o = {}) => {
    const lb = mk('label', o.largo ? 'largo' : ''), v = paraCampo(base, f); lb.append(mk('span','cp-k',l));
    const i = mk(o.op ? 'select' : o.largo ? 'textarea' : 'input','cp-f'); i.name = f;
    if (o.op) { for (const [val, t] of o.op) i.append(new Option(t, val)); if (![...i.options].some((x) => x.value === v)) i.append(new Option(v, v)); }
    else if (o.largo) { i.rows = 3; i.maxLength = 4000; }
    else { i.type = o.tipo || 'text'; if (o.tipo) { if (o.min != null) i.min = o.min; if (o.max != null) i.max = o.max; } else { i.maxLength = o.max || 120; i.autocomplete = 'off'; i.setAttribute('list', o.lista || 'nomes'); if (f === 'mandante' || f === 'visitante') i.removeAttribute('list'); } }
    i.required = !!o.req; i.value = v; campos[f] = i; rotulos[f] = l; lb.append(i); w.append(lb);
  };
  const g1 = mk('div','cp-grid'), g2 = mk('div','cp-grid'), g3 = mk('div','cp-grid');
  for (const [f,l,o] of CAMPOS_JOGO) campo(g1, f, l, o);
  for (const [f,l] of FUNC) campo(g2, f, l);
  campo(g3, 'observacoes', 'Observações', {largo:1});
  const mudou = () => Object.keys(campos).filter((f) => campos[f].value.trim() !== paraCampo(base, f));
  const sair = () => { formularios.delete(g.id); dash.desenhar(); };
  const salvar = mk('button','cp-btn pri','Salvar'); salvar.type = 'submit';
  const pe = mk('div','cp-pe'); pe.append(salvar, botao('Cancelar','', sair), msg);
  fm.append(mk('h4','','Jogo'), g1, mk('h4','','Equipe'), g2, g3, pe);
  fm.onsubmit = async (ev) => {
    ev.preventDefault();
    if (!mudou().length) return sair();
    salvar.disabled = true; msg.className = 'cp-msg'; msg.textContent = 'Salvando…';
    try {
      for (let t = 0; t < 4; t++) {
        const m = mudou(); if (!m.length) return sair();
        const novo = await banco.salvar(g.id, base.versao, Object.fromEntries(m.map((f) => [f, paraBanco(f, campos[f].value)])));
        if (novo) { formularios.delete(g.id); troca((b) => ({...b, jogos: b.jogos.map((x) => x.id === novo.id ? novo : x)})); return; }
        // Outra pessoa salvou antes: junta as duas edições e só para se mexeram no mesmo campo.
        const atual = await banco.jogo(g.id), choque = m.filter((f) => paraCampo(atual, f) !== paraCampo(base, f) && paraCampo(atual, f) !== campos[f].value.trim());
        for (const f in campos) if (!m.includes(f)) campos[f].value = paraCampo(atual, f);
        base = atual;
        if (choque.length) { msg.className = 'cp-msg cp-open'; msg.textContent = 'Outra pessoa mudou este jogo agora. ' + choque.map((f) => `${rotulos[f]}: ${paraCampo(atual, f) || 'em aberto'}`).join('; ') + '. Salve de novo para manter o seu ou cancele.'; return; }
      }
      throw new Error('muitas edições ao mesmo tempo');
    } catch (e) { msg.className = 'cp-msg cp-open'; msg.textContent = 'Não foi salvo. Confira a internet e tente de novo. (' + e.message + ')'; }
    finally { salvar.disabled = false; }
  };
  fm.sujo = () => mudou().length > 0;
  return fm;
}

function corpo(g) {
  const w = mk('div','cp-corpo');
  if (formularios.has(g.id)) w.append(formularios.get(g.id));
  else {
    w.append(equipe(g, FUNC, 'cp-grid'));
    if (g.observacoes) { const o = mk('div','cp-obs'); o.append(mk('span','cp-k','Observações'), mk('p','',g.observacoes)); w.append(o); }
    w.append(botao('Editar jogo','pri', () => { const f = formulario(g); formularios.set(g.id, f); dash.desenhar(); f.querySelector('input').focus({preventScroll:true}); }));
  }
  w.append(blocoArquivos(g)); return w;
}

dash.draw('nomes', (el) => { const d = dash.data('jogos'); if (d.status === 'ok') el.replaceChildren(...[...new Set(d.data.flatMap((g) => FUNC.map(([f]) => g[f]).filter(Boolean)))].sort((a,b) => a.localeCompare(b)).map((n) => new Option(n))); });
dash.draw('cidades', (el) => { const d = dash.data('jogos'); if (d.status === 'ok') el.replaceChildren(...[...new Set(d.data.map((g) => g.cidade).filter(Boolean))].sort((a,b) => a.localeCompare(b)).map((n) => new Option(n))); });

dash.draw('lista', (el) => {
  const d = dash.data('jogos'); if (estado(el, d)) return;
  const out = []; let dia = '';
  for (const g of filtra(d.data)) {
    if (g.data !== dia) { dia = g.data; const h = mk('h3','cp-dh', sem[g.dia] || g.dia); h.append(mk('span','',g.data)); out.push(h); }
    const det = mk('details','cp-game'); det.id = 'jogo-' + g.id; det.open = abertos.has(g.id);
    det.ontoggle = () => { det.open ? abertos.add(g.id) : abertos.delete(g.id); };
    const s = mk('summary'), st = mk('span','cp-st' + (g.em_aberto ? ' w' : ''));
    if (g.em_aberto) st.append(g.em_aberto > 1 ? 'Faltam ' : 'Falta ', val(g,'em_aberto')); else st.append('Completo');
    if (g.arquivos.length) st.append(mk('small','', g.arquivos.length === 1 ? '1 arquivo' : `${g.arquivos.length} arquivos`));
    const cl = (f, c, l) => { const e = mk('div','cp-c ' + c); e.append(mk('span','cp-k',l), val(g,f)); return e; };
    const com = mk('div','cp-c cp-co'); com.append(mk('span','cp-k','Comentaristas'), val(g,'comentarista_1'), ', ', val(g,'comentarista_2'));
    const ci = mk('div','cp-c cp-ci'); ci.append(val(g,'cidade')); if (g.km != null) ci.append(' · ', val(g,'km'), '\u00a0km');
    s.append(val(g,'horario','cp-h'), partida(g,'cp-t'), ci, tag(g), cl('reporter','cp-rp','Repórter'), cl('narrador','cp-nr','Narrador'), com, st);
    det.append(s, corpo(g)); out.push(det);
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

// Carga inicial e atualização: busca as mudanças da equipe a cada 20 segundos
const COPIA = 'copinha2027';
let ultima = '';
async function sincronizar() {
  const avisos = document.querySelectorAll('#aviso');
  try {
    const b = await banco.carregar(), t = JSON.stringify(b);
    avisos.forEach((a) => { a.hidden = true; });
    // Não redesenha enquanto alguém digita: tenta de novo na próxima volta.
    if (t === ultima || document.activeElement?.closest?.('.cp-form')) return;
    ultima = t;
    try { localStorage.setItem(COPIA, t); } catch {}
    dash.definir('bruto', 'ok', b);
  } catch (e) {
    console.error(e);
    if (dash.data('bruto').status !== 'ok') {
      let c = null; try { c = JSON.parse(localStorage.getItem(COPIA)); } catch {}
      dash.definir('bruto', c ? 'ok' : 'error', c || []);
    }
    avisos.forEach((a) => { a.hidden = dash.data('bruto').status !== 'ok'; });
  }
}
dash.desenhar();
sincronizar();
setInterval(() => { if (!document.hidden) sincronizar(); }, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) sincronizar(); });
window.addEventListener('beforeunload', (e) => {
  const enviando = [...envios.values()].flat().some((x) => !x.erro);
  if (enviando || [...formularios.values()].some((f) => f.sujo())) e.preventDefault();
});
