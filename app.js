// Aba Transmissões: escala da CazéTV, edição e arquivos
const FASES = [['1ª fase','2 a 11 de janeiro'],['2ª fase','12 e 13 de janeiro'],['3ª fase','14 e 15 de janeiro'],['Oitavas','16 e 17 de janeiro'],['Quartas','18 e 19 de janeiro'],['Semi','21 e 22 de janeiro'],['Final','25 de janeiro']];

dash.calc('jogos', {inputs:['bruto'], fn:({jogos, arquivos}) => {
  const DIAS = ['DOM','SEG','TER','QUA','QUI','SEX','SÁB'], p2 = (n) => String(n).padStart(2,'0');
  return jogos.map((r) => {
    const [, m, d] = r.data.split('-'), hora = r.horario.slice(0,5), [hh, mm] = hora.split(':').map(Number);
    const ar = (hh*60 + mm - r.pre_jogo + 1440) % 1440;
    return {...r, bruto: r, iso: r.data, data: `${d}/${m}`, dia: DIAS[new Date(r.data + 'T12:00:00Z').getUTCDay()], horario: hora,
      no_ar: `${p2(Math.floor(ar/60))}:${p2(ar%60)}`, inicio: `${r.data}T${hora}:00-03:00`,
      em_aberto: ['reporter','cinegrafista','produtor_campo','narrador','comentarista_1','comentarista_2','coordenador','producao'].filter((k) => !r[k]).length,
      cabine_ok: !!(r.narrador && r.comentarista_1 && r.comentarista_2), arquivos: arquivos.filter((a) => a.jogo_id === r.id)};
  }).sort((a,b) => a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : a.id < b.id ? -1 : 1);
}});

dash.calc('resumo', {inputs:['jogos'], fn:(jogos) => [{jogos: jogos.length, dias: new Set(jogos.map((g) => g.data)).size, cidades: new Set(jogos.map((g) => norm(g.cidade))).size}]});

dash.calc('fases', {inputs:['jogos'], fn:(jogos) => FASES.filter(([f]) => !jogos.some((g) => g.fase === f)).map(([fase, datas]) => ({fase, datas}))});

// Interface

const root = [...document.querySelectorAll('.cp')];
const FUNC = [['reporter','Repórter'],['cinegrafista','Cinegrafista'],['produtor_campo','Produtor de campo'],['narrador','Narrador'],['comentarista_1','Comentarista 1'],['comentarista_2','Comentarista 2'],['coordenador','Coordenador'],['producao','Produtor'],['reporter_torcida','Repórter torcida'],['produtor_torcida','Produtor torcida']];
const abertos = new Set();
const norm = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const val = (g, f, cls, tag='span') => { const e = mk(tag, cls, g[f] ?? 'Em aberto'); if (g[f] == null) e.classList.add('cp-open'); return e; };
const indice = () => { const d = dash.data('indice'); return d.status === 'ok' ? d.data : null; };
const oficial = (g) => indice()?.partidas.get(g.partida_id);
const clube = (nome, id) => { const ix = indice(); return ix ? ix.times.get(id ?? ix.nomes.get(norm(nome).replace(/[^a-z0-9]+/g,' ').trim())) : null; };
const escudo = (t, nome, cls = '') => {
  const sigla = () => mk('span', 'cp-esc sem ' + cls, String(nome || '?').replace(/[^\p{L}\p{N} ]/gu,'').split(' ').filter(Boolean).slice(0,2).map((p) => p[0]).join('').toUpperCase());
  if (!t?.escudo) return sigla();
  const i = mk('img', 'cp-esc ' + cls); i.alt = ''; i.loading = cls === 'ja' ? 'eager' : 'lazy'; i.decoding = 'async'; i.width = i.height = 28; i.src = t.escudo_limpo || t.escudo; i.onerror = () => i.replaceWith(sigla()); return i;
};
const temPlacar = (p) => p && p.gols_m != null && p.gols_v != null;
const partida = (g, cls) => {
  const e = mk('div', cls), p = oficial(g), q = cls === 'cp-match' ? 'ja' : '', m = mk('span','cp-lado'), v = mk('span','cp-lado');
  m.append(escudo(clube(g.mandante, p?.mandante_id), g.mandante, q), val(g,'mandante')); v.append(escudo(clube(g.visitante, p?.visitante_id), g.visitante, q), val(g,'visitante'));
  e.append(m, ' ', mk('i', temPlacar(p) ? 'placar' : '', temPlacar(p) ? `${p.gols_m} x ${p.gols_v}` : 'x'), ' ', v); return e;
};
const hojeISO = (soma = 0) => new Intl.DateTimeFormat('en-CA', {timeZone:'America/Sao_Paulo'}).format(Date.now() + soma*864e5);
const quando = (iso, nome) => iso === hojeISO() ? 'Hoje, ' + nome.toLowerCase() : iso === hojeISO(1) ? 'Amanhã, ' + nome.toLowerCase() : nome;
const passou = (g) => new Date(g.inicio).getTime() + 135*6e4 < Date.now();
const estado = (el, d) => { if (d.status === 'ok') return false; el.replaceChildren(mk('p','cp-count', d.status === 'error' ? 'Não foi possível carregar os jogos. Confira a internet: o painel tenta de novo sozinho.' : 'Carregando…')); return true; };
const sem = {'SÁB':'Sábado','DOM':'Domingo','SEG':'Segunda','TER':'Terça','QUA':'Quarta','QUI':'Quinta','SEX':'Sexta'};
const tag = (g) => { const e = val(g,'tvu','cp-tag ' + (/1$/.test(g.tvu) ? 't1' : /2$/.test(g.tvu) ? 't2' : 't0')); if (!g.tvu) { e.className = 'cp-tag t0 cp-open'; e.textContent = 'TVU a definir'; } else if (g.tvu === 'NÃO') e.textContent = 'Sem TVU'; return e; };
const equipe = (g, fs, cls) => { const w = mk('div', cls); for (const [f,l] of fs) { const b = mk('div'); b.append(mk('span','cp-k',l), val(g,f,'cp-v')); w.append(b); } return w; };

dash.draw('v', (el) => { const d = dash.data('resumo'); el.textContent = d.status === 'ok' && d.data[0] ? d.data[0][el.dataset.k] : '—'; });

const contagem = (g) => { const min = Math.ceil((new Date(g.inicio) - Date.now())/6e4), d = Math.floor(min/1440), h = Math.floor(min%1440/60);
  return min <= 0 ? 'Bola rolando' : d ? `Faltam ${d} d ${h} h` : h ? `Faltam ${h} h ${min%60} min` : `Faltam ${min} min`; };
const proximos = () => { const d = dash.data('jogos'); return d.status === 'ok' ? d.data.filter((g) => !passou(g)) : []; };
let heroi = null;
dash.draw('hero', (el) => {
  const d = dash.data('jogos'); if (estado(el, d)) return;
  const g = proximos()[0]; heroi = g?.id;
  if (!g) { el.replaceChildren(mk('p','cp-match','Nenhum jogo futuro na grade')); return; }
  const hh = mk('div','cp-hh'), f = mk('span','cp-falta',contagem(g)); hh.append(mk('span','','Próximo jogo'), f);
  const w = mk('div','cp-when'), c = mk('span'); c.append(val(g,'cidade')); if (g.km != null) c.append(' · ', val(g,'km'), '\u00a0km');
  w.append(mk('span','',`${quando(g.iso, sem[g.dia])}, ${g.data} às ${g.horario}`), mk('span','',`Pré-jogo às ${g.no_ar}`), c, tag(g));
  el.replaceChildren(hh, partida(g,'cp-match'), w, equipe(g, FUNC.slice(0,8), 'cp-crew'));
});
dash.draw('seguida', (el) => {
  const d = dash.data('jogos'); if (estado(el, d)) return;
  const l = proximos().slice(1,5);
  el.replaceChildren(...(l.length ? l.map((g) => { const b = mk('button','cp-seg'); b.type = 'button'; const q = mk('span','cp-segq'); q.append(mk('b','',g.horario), mk('small','',g.iso === hojeISO() ? 'Hoje' : g.data));
    const n = mk('span','cp-segn'); n.append(partida(g,'cp-t'), mk('small','',`Narração: ${g.narrador || 'em aberto'}`)); b.append(q, n); b.onclick = () => irPara(g.id); return b; }) : [mk('p','cp-count','Sem outros jogos na grade.')]));
});
function irPara(id) { abertos.add(id); dash.setParams({dia:'', tvu:'', busca:'', pend:false}); document.querySelectorAll('#busca,#tvu').forEach((e) => { e.value = ''; }); document.querySelectorAll('#pend').forEach((e) => { e.checked = false; });
  document.getElementById('jogo-' + id)?.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block:'start'}); }
let diaAtual = hojeISO();
setInterval(() => { const p = proximos()[0]; if (p?.id !== heroi || diaAtual !== hojeISO()) { diaAtual = hojeISO(); if (!digitando()) dash.desenhar(); return; } if (p) document.querySelectorAll('.cp-falta').forEach((e) => { e.textContent = contagem(p); }); }, 20000);
const digitando = () => !!document.activeElement?.closest?.('.cp-form');
const espera = (fn, ms = 140) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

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

const CAMPOS_JOGO = [['mandante','Mandante',{req:1, max:80, lista:'clubes'}],['visitante','Visitante',{req:1, max:80, lista:'clubes'}],['fase','Fase',{op: FASES.map(([f]) => [f, f])}],
  ['data','Data',{tipo:'date', req:1, min:'2027-01-01', max:'2027-02-28'}],['horario','Horário',{tipo:'time', req:1}],['pre_jogo','Pré-jogo (minutos)',{tipo:'number', req:1, min:0, max:300}],
  ['cidade','Cidade',{max:80, lista:'cidades'}],['km','Distância (km)',{tipo:'number', min:0, max:5000}],['tvu','TVU',{op:[['','A definir'],['TVU-SP 1','TVU-SP 1'],['TVU-SP 2','TVU-SP 2'],['NÃO','Sem TVU']]}]];
const NUM = new Set(['km','pre_jogo']);
const paraCampo = (r, f) => r[f] == null ? '' : f === 'horario' ? r[f].slice(0,5) : String(r[f]);
const paraBanco = (f, v) => { const t = v.trim(); return NUM.has(f) ? (t === '' ? null : Number(t)) : t || null; };

// Liga o jogo à partida oficial da FPF, para trazer escudo, placar e avisos de mudança.
function ligacao(base, v) {
  const ix = indice(); if (!ix) return base.partida_id ?? null;
  const m = clube(v.mandante)?.id, t = clube(v.visitante)?.id, p = ix.partidas.get(base.partida_id);
  if (p && (!m || m === p.mandante_id) && (!t || t === p.visitante_id)) return p.id;
  const usados = new Set(dash.data('bruto').data.jogos.map((j) => j.partida_id));
  return m && t ? [...ix.partidas.values()].find((x) => x.mandante_id === m && x.visitante_id === t && x.data === v.data && !usados.has(x.id))?.id ?? null : null;
}

function formulario(g, aoSair) {
  const novoJogo = !g.bruto;
  let base = g.bruto || {fase: '1ª fase', pre_jogo: 30}; const campos = {}, rotulos = {};
  const fm = mk('form','cp-form'), msg = mk('p','cp-msg'); msg.setAttribute('role','status');
  const campo = (w, f, l, o = {}) => {
    const lb = mk('label', o.largo ? 'largo' : ''), v = paraCampo(base, f); lb.append(mk('span','cp-k',l));
    const i = mk(o.op ? 'select' : o.largo ? 'textarea' : 'input','cp-f'); i.name = f;
    if (o.op) { for (const [val, t] of o.op) i.append(new Option(t, val)); if (![...i.options].some((x) => x.value === v)) i.append(new Option(v, v)); }
    else if (o.largo) { i.rows = 3; i.maxLength = 4000; }
    else { i.type = o.tipo || 'text'; if (o.tipo) { if (o.min != null) i.min = o.min; if (o.max != null) i.max = o.max; } else { i.maxLength = o.max || 120; i.autocomplete = 'off'; i.setAttribute('list', o.lista || 'nomes'); } }
    i.required = !!o.req; i.value = v; campos[f] = i; rotulos[f] = l; lb.append(i); w.append(lb);
  };
  const g1 = mk('div','cp-grid'), g2 = mk('div','cp-grid'), g3 = mk('div','cp-grid');
  for (const [f,l,o] of CAMPOS_JOGO) campo(g1, f, l, o);
  for (const [f,l] of FUNC) campo(g2, f, l);
  campo(g3, 'observacoes', 'Observações', {largo:1});
  const mudou = () => Object.keys(campos).filter((f) => campos[f].value.trim() !== paraCampo(base, f));
  const sair = aoSair || (() => { formularios.delete(g.id); dash.desenhar(); });
  const erro = (t) => { msg.className = 'cp-msg cp-open'; msg.textContent = t; };
  const comLigacao = (m) => { const v = Object.fromEntries(Object.keys(campos).map((f) => [f, campos[f].value.trim()])), id = ligacao(base, v); return id !== (base.partida_id ?? null) ? {...m, partida_id: id} : m; };
  const salvar = mk('button','cp-btn pri', novoJogo ? 'Adicionar jogo' : 'Salvar'); salvar.type = 'submit';
  const pe = mk('div','cp-pe'); pe.append(salvar, botao('Cancelar','', sair), msg);
  if (!novoJogo) {
    const x = botao('Excluir jogo','lk', async () => {
      if (!x.dataset.certeza) { x.dataset.certeza = '1'; x.textContent = 'Confirmar exclusão'; setTimeout(() => { delete x.dataset.certeza; x.textContent = 'Excluir jogo'; }, 4000); return; }
      x.disabled = true;
      try {
        let ok = await banco.salvar(g.id, base.versao, {removido: true});
        if (!ok) { const a = await banco.jogo(g.id); ok = a && await banco.salvar(g.id, a.versao, {removido: true}); }
        if (!ok) throw new Error('tente de novo');
        formularios.delete(g.id); troca((b) => ({...b, jogos: b.jogos.filter((j) => j.id !== g.id)}));
      } catch (e) { x.disabled = false; erro('O jogo não foi excluído. (' + e.message + ')'); }
    }); pe.append(x);
  }
  fm.append(mk('h4','','Jogo'), g1, mk('h4','','Equipe'), g2, g3, pe);
  fm.onsubmit = async (ev) => {
    ev.preventDefault();
    if (!novoJogo && !mudou().length) return sair();
    salvar.disabled = true; msg.className = 'cp-msg'; msg.textContent = 'Salvando…';
    try {
      if (novoJogo) {
        const v = Object.fromEntries(Object.keys(campos).map((f) => [f, paraBanco(f, campos[f].value)]));
        const novo = await banco.adicionar({...v, partida_id: ligacao(base, {...v, mandante: v.mandante, visitante: v.visitante})});
        troca((b) => ({...b, jogos: [...b.jogos, novo]})); sair(); irPara(novo.id); return;
      }
      for (let t = 0; t < 4; t++) {
        const m = mudou(); if (!m.length) return sair();
        const novo = await banco.salvar(g.id, base.versao, comLigacao(Object.fromEntries(m.map((f) => [f, paraBanco(f, campos[f].value)]))));
        if (novo) { formularios.delete(g.id); troca((b) => ({...b, jogos: b.jogos.map((x) => x.id === novo.id ? novo : x)})); return; }
        // Outra pessoa salvou antes: junta as duas edições e só para se mexeram no mesmo campo.
        const atual = await banco.jogo(g.id);
        if (!atual || atual.removido) { erro('Este jogo foi excluído por outra pessoa.'); return; }
        const choque = m.filter((f) => paraCampo(atual, f) !== paraCampo(base, f) && paraCampo(atual, f) !== campos[f].value.trim());
        for (const f in campos) if (!m.includes(f)) campos[f].value = paraCampo(atual, f);
        base = atual;
        if (choque.length) { msg.className = 'cp-msg cp-open'; msg.textContent = 'Outra pessoa mudou este jogo agora. ' + choque.map((f) => `${rotulos[f]}: ${paraCampo(atual, f) || 'em aberto'}`).join('; ') + '. Salve de novo para manter o seu ou cancele.'; return; }
      }
      throw new Error('muitas edições ao mesmo tempo');
    } catch (e) { erro(/jogos_partida_unica/.test(e.message) ? 'Este jogo já está na grade.' : 'Não foi salvo. Confira a internet e tente de novo. (' + e.message + ')'); }
    finally { salvar.disabled = false; }
  };
  fm.sujo = () => mudou().length > 0;
  fm.preencher = (v) => { base = {...base, partida_id: v.partida_id}; for (const f in v) if (campos[f]) campos[f].value = v[f] ?? ''; };
  return fm;
}

function corpo(g) {
  const w = mk('div','cp-corpo');
  if (formularios.has(g.id)) w.append(formularios.get(g.id));
  else {
    const p = oficial(g);
    if (p && (p.data !== g.iso || p.horario?.slice(0,5) !== g.horario)) w.append(mk('p','cp-muda',`Atenção: na tabela da FPF este jogo está em ${p.data ? p.data.split('-').reverse().slice(0,2).join('/') : 'data a definir'}${p.horario ? ' às ' + p.horario.slice(0,5) : ''}.`));
    w.append(equipe(g, FUNC, 'cp-grid'));
    if (g.observacoes) { const o = mk('div','cp-obs'); o.append(mk('span','cp-k','Observações'), mk('p','',g.observacoes)); w.append(o); }
    const acoes = mk('div','cp-acoes');
    acoes.append(botao('Editar jogo','pri', () => { const f = formulario(g); formularios.set(g.id, f); dash.desenhar(); f.querySelector('input').focus({preventScroll:true}); }));
    if (p?.grupo) acoes.append(botao(`Ver Grupo ${p.grupo}`,'', () => abrirGrupo(p.grupo)));
    for (const [n, id] of [[g.mandante, p?.mandante_id], [g.visitante, p?.visitante_id]]) { const f = pastaDoTime(clube(n, id)?.id); if (f) acoes.append(linkPasta(f, 'cp-btn', `Drive: ${f.nome}`)); }
    if (p?.estadio) acoes.append(mk('span','cp-count', `Estádio: ${p.estadio}`));
    w.append(acoes);
  }
  w.append(blocoArquivos(g)); return w;
}

dash.draw('nomes', (el) => { const d = dash.data('jogos'); if (d.status === 'ok') el.replaceChildren(...[...new Set(d.data.flatMap((g) => FUNC.map(([f]) => g[f]).filter(Boolean)))].sort((a,b) => a.localeCompare(b)).map((n) => new Option(n))); });
dash.draw('clubes', (el) => { const d = indice(); if (d) el.replaceChildren(...[...d.times.values()].map((t) => t.curto.toUpperCase()).sort((a,b) => a.localeCompare(b)).map((n) => new Option(n))); });
dash.draw('cidades', (el) => { const d = dash.data('jogos'); if (d.status === 'ok') el.replaceChildren(...[...new Set(d.data.map((g) => g.cidade).filter(Boolean))].sort((a,b) => a.localeCompare(b)).map((n) => new Option(n))); });

function cardJogo(g) {
  const det = mk('details','cp-game' + (g.iso === hojeISO() ? ' hoje' : '')); det.id = 'jogo-' + g.id; det.open = abertos.has(g.id);
  const s = mk('summary'), st = mk('span','cp-st' + (g.em_aberto ? ' w' : ''));
  // O conteúdo só é montado quando o jogo é aberto, para a grade ficar leve.
  const montar = () => { if (det.open && !det.querySelector('.cp-corpo')) det.append(corpo(g)); };
  det.ontoggle = () => { det.open ? abertos.add(g.id) : abertos.delete(g.id); montar(); };
  // Aberto, o card ocupa a linha toda: garante que ele continue à vista.
  s.onclick = () => setTimeout(() => { if (det.open) det.scrollIntoView({block:'nearest'}); }, 30);
  if (g.em_aberto) st.append(g.em_aberto > 1 ? 'Faltam ' : 'Falta ', val(g,'em_aberto')); else st.append('Completo');
  const cl = (f, l) => { const e = mk('div','cp-c'); e.append(mk('span','cp-k',l), val(g,f)); return e; };
  const qd = mk('div','cp-qd'), nome = g.iso === hojeISO() ? 'Hoje' : g.iso === hojeISO(1) ? 'Amanhã' : sem[g.dia];
  qd.append(mk('span','cp-dia',nome), mk('b','cp-data',g.data), mk('b','cp-hora',g.horario));
  const ci = mk('div','cp-ci'); ci.append(val(g,'cidade')); if (g.km != null) ci.append(' · ', val(g,'km'), '\u00a0km');
  const nomes = mk('div','cp-tres'); nomes.append(cl('narrador','Narrador'), cl('coordenador','Coordenador'), cl('producao','Produtor'));
  if (g.arquivos.length) st.append(mk('small','', g.arquivos.length === 1 ? ' · 1 arquivo' : ` · ${g.arquivos.length} arquivos`));
  const pe = mk('div','cp-rod'); pe.append(ci, st);
  s.append(qd, tag(g), partida(g,'cp-duelo'), nomes, pe); det.append(s); montar(); return det;
}
const cards = (gs) => { const w = mk('div','cp-cards'); w.append(...gs.map(cardJogo)); return w; };
let verAntigos = false;
dash.draw('lista', (el) => {
  const d = dash.data('jogos'); if (estado(el, d)) return;
  const gs = filtra(d.data), p = P(), livre = !p.dia && !p.busca, antigos = livre ? gs.filter(passou) : [];
  const out = [cards(livre ? gs.filter((g) => !passou(g)) : gs)];
  if (antigos.length) { const w = mk('details','cp-antigos'); w.open = verAntigos || antigos.some((g) => abertos.has(g.id)); w.ontoggle = () => { verAntigos = w.open; }; w.append(mk('summary','',`Já transmitidos (${antigos.length})`), cards(antigos)); out.push(w); }
  el.replaceChildren(...out);
});

// Adicionar jogo: escolhe na tabela da FPF ou preenche à mão
function abrirNovo() {
  const dlg = mk('dialog','cp-dlg'), fechar = () => { if (dlg.open) dlg.close(); }, fm = formulario({id:'novo'}, fechar);
  const busca = mk('input','cp-f'), l = mk('div','cp-ops'); busca.type = 'search'; busca.placeholder = 'Digite um time ou cidade'; busca.setAttribute('aria-label','Buscar jogo na tabela da FPF');
  const listar = () => {
    const ix = indice(), q = norm(busca.value).trim(), usados = new Set(dash.data('bruto').data.jogos?.map((j) => j.partida_id));
    const ops = ix ? [...ix.partidas.values()].filter((p) => p.data >= hojeISO() && !usados.has(p.id) && (!q || norm([p.mandante, p.visitante, ix.times.get(p.mandante_id)?.curto, ix.times.get(p.visitante_id)?.curto, p.cidade].join(' ')).includes(q))).sort((a,b) => (cazetv(b) - cazetv(a)) || (a.data + a.horario < b.data + b.horario ? -1 : 1)).slice(0,6) : [];
    l.replaceChildren(...(ops.length ? ops.map((p) => { const m = ix.times.get(p.mandante_id), v = ix.times.get(p.visitante_id), b = mk('button','cp-op'); b.type = 'button';
      const t = mk('span','cp-t'); t.append(escudo(m, p.mandante), m?.curto || p.mandante, ' x ', v?.curto || p.visitante, escudo(v, p.visitante));
      b.append(t, mk('small','',`${p.data.split('-').reverse().slice(0,2).join('/')} às ${p.horario?.slice(0,5) || 'a definir'} · ${p.cidade}${cazetv(p) ? ' · CazéTV' : ''}`));
      b.onclick = () => { fm.preencher({partida_id: p.id, mandante: (m?.curto || p.mandante).toUpperCase(), visitante: (v?.curto || p.visitante).toUpperCase(), fase: FASES[p.num_fase - 1]?.[0] || '1ª fase', data: p.data, horario: p.horario?.slice(0,5) || '', cidade: p.cidade?.toUpperCase() });
        for (const x of l.children) x.setAttribute('aria-pressed', String(x === b)); }; return b; }) : [mk('p','cp-count', ix ? 'Nenhum jogo encontrado. Preencha os campos abaixo.' : 'A tabela da FPF ainda não carregou.')]));
  };
  busca.oninput = espera(listar); listar();
  const topo = mk('div','cp-dlgt'); topo.append(mk('h2','','Adicionar jogo'), botao('Fechar','', fechar));
  dlg.append(topo, mk('p','cp-count','Escolha na tabela da FPF para preencher sozinho, ou complete os campos à mão.'), busca, l, fm);
  dlg.onclose = () => { dlg.remove(); novoAberto = null; }; novoAberto = fm;
  document.querySelector('.cp').append(dlg); dlg.showModal();
}
let novoAberto = null;

dash.draw('fases', (el) => { const d = dash.data('fases'); if (estado(el, d)) return;
  el.replaceChildren(...d.data.map((f, i) => { const b = mk('div'); b.style.setProperty('--i', i); b.append(mk('b','',f.fase), mk('span','',f.datas + ', jogos a definir')); return b; })); });

for (const c of root) {
  c.querySelectorAll('#busca').forEach((e) => e.addEventListener('input', espera(() => dash.setParams({busca: e.value}))));
  c.querySelectorAll('#tvu').forEach((e) => e.addEventListener('change', () => dash.setParams({tvu: e.value})));
  c.querySelectorAll('#pend').forEach((e) => e.addEventListener('change', () => dash.setParams({pend: e.checked})));
  c.querySelectorAll('#novo').forEach((e) => e.addEventListener('click', abrirNovo));
}
let antes = null;
window.addEventListener('beforeprint', () => { antes ??= new Set(abertos); document.querySelectorAll('.cp-game').forEach((e) => { e.open = true; }); });
window.addEventListener('afterprint', () => { if (!antes) return; const a = antes; antes = null; document.querySelectorAll('.cp-game').forEach((e) => { e.open = a.has(e.id.slice(5)); }); });

