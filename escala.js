// Minha escala, textos para o WhatsApp, agenda, choques, jogos novos e histórico
const mesmoNome = (a, b) => !!a && !!b && norm(a).trim() === norm(b).trim();
const funcoesDe = (g, nome) => FUNC.filter(([f]) => mesmoNome(g[f], nome)).map(([, l]) => l);
const mudouNaFPF = (g) => { const p = oficial(g); return !!p && !!p.data && !!p.horario && (p.data !== g.iso || p.horario.slice(0,5) !== g.horario); };
const cidadeDe = (g) => oficial(g)?.cidade || g.cidade || 'Cidade a definir';
const tvuTexto = (g) => !g.tvu ? 'TVU a definir' : g.tvu === 'NÃO' ? 'Sem TVU' : g.tvu;
const diaCurto = (g) => `${sem[g.dia]}, ${g.data}`;

async function copiar(texto, b) {
  let ok = true;
  try { await navigator.clipboard.writeText(texto); }
  catch { const t = mk('textarea'); t.value = texto; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); ok = document.execCommand('copy'); t.remove(); }
  const antes = b.dataset.texto ??= b.textContent; b.textContent = ok ? 'Copiado' : 'Não foi possível copiar'; clearTimeout(b._t); b._t = setTimeout(() => { b.textContent = antes; }, 2000);
}
const enderecoJogo = (g) => location.origin + location.pathname + '#jogo/' + g.id;
function textoJogo(g) {
  const p = oficial(g), falta = FUNC.slice(0,8).filter(([f]) => !g[f]).map(([, l]) => l);
  return [`*${g.mandante} x ${g.visitante}*`, `${diaCurto(g)} às ${g.horario} (pré-jogo ${g.no_ar})`, [cidadeDe(g), p?.estadio, g.km != null ? g.km + ' km' : ''].filter(Boolean).join(', '), tvuTexto(g), '',
    ...FUNC.filter(([f]) => g[f]).map(([f, l]) => `${l}: ${g[f]}`), ...(falta.length ? [`*Em aberto:* ${falta.join(', ')}`] : []), ...(g.observacoes ? ['', g.observacoes] : []), '', enderecoJogo(g)].join('\n');
}
function textoLista(gs) {
  if (!gs.length) return 'Nenhum jogo na escala.';
  const out = ['*Escala Copinha 2027*']; let dia = '';
  for (const g of gs) { if (g.iso !== dia) { dia = g.iso; out.push('', `*${diaCurto(g)}*`); }
    out.push(`${g.horario} ${g.mandante} x ${g.visitante} (${cidadeDe(g)}, ${tvuTexto(g)})`, `Narrador: ${g.narrador || 'em aberto'} | Coordenador: ${g.coordenador || 'em aberto'} | Produtor: ${g.producao || 'em aberto'}`); }
  return out.join('\n');
}
const textoPessoa = (nome, gs) => gs.length ? [`*Escala de ${nome} na Copinha 2027*`, '', ...gs.map((g) => `${diaCurto(g)}, ${g.horario}: ${g.mandante} x ${g.visitante}, em ${cidadeDe(g)} (${funcoesDe(g, nome).join(' e ')})`)].join('\n') : `Nenhum jogo para ${nome}.`;

// Arquivo de agenda (.ics): do começo do pré-jogo até 2 horas depois do apito
function baixarAgenda(gs, nome) {
  const utc = (d) => d.toISOString().replace(/[-:]|\.\d+/g, ''), esc = (t) => String(t).replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
  const dobra = (l) => { const e = new TextEncoder(), out = []; let a = ''; for (const ch of l) { if (e.encode(a + ch).length > 73) { out.push(a); a = ' '; } a += ch; } return [...out, a].join('\r\n'); };
  const linhas = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Copinha 2027//Central//PT','CALSCALE:GREGORIAN'];
  for (const g of gs) { const t = new Date(g.inicio).getTime(), f = nome ? funcoesDe(g, nome).join(' e ') : '';
    linhas.push('BEGIN:VEVENT', `UID:${g.id}@copinha2027`, `DTSTAMP:${utc(new Date())}`, `DTSTART:${utc(new Date(t - g.pre_jogo*6e4))}`, `DTEND:${utc(new Date(t + 2*36e5))}`,
      `SUMMARY:${esc(`${g.mandante} x ${g.visitante}${f ? ` (${f})` : ''}`)}`, `LOCATION:${esc([oficial(g)?.estadio, cidadeDe(g)].filter(Boolean).join(', '))}`, `DESCRIPTION:${esc(`Pré-jogo ${g.no_ar}, jogo ${g.horario}. ${tvuTexto(g)}.\n${enderecoJogo(g)}`)}`, 'END:VEVENT'); }
  const a = mk('a'); a.href = URL.createObjectURL(new Blob([[...linhas,'END:VCALENDAR',''].map(dobra).join('\r\n')], {type:'text/calendar;charset=utf-8'})); a.download = nome ? `Copinha 2027 - ${nome}.ics` : 'Copinha 2027.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// Minha escala
let euSalvo = ''; try { euSalvo = localStorage.getItem('copinha2027-eu') || ''; } catch {}
const escolherEu = (n) => { try { n ? localStorage.setItem('copinha2027-eu', n) : localStorage.removeItem('copinha2027-eu'); } catch {} dash.setParams({eu: n}); };
if (euSalvo) dash.setParams({eu: euSalvo});
// Só coordenadores e produtores usam a Minha escala
dash.draw('eu', (el) => {
  const d = dash.data('jogos'), eu = dash.params().eu || ''; if (d.status !== 'ok') return;
  const nomes = (f) => [...new Set(d.data.map((g) => g[f]).filter(Boolean))].sort((a,b) => a.localeCompare(b, 'pt-BR')), co = nomes('coordenador'), pr = nomes('producao').filter((n) => !co.includes(n));
  if (eu && !co.includes(eu) && !pr.includes(eu)) { setTimeout(() => escolherEu('')); return; }
  const chave = [...co, '|', ...pr].join(); if (el.dataset.chave !== chave) {
    el.dataset.chave = chave; const grupo = (l, ns) => { const o = mk('optgroup'); o.label = l; o.append(...ns.map((n) => new Option(n))); return o; };
    el.replaceChildren(new Option('Minha escala: escolha seu nome', ''), grupo('Coordenadores', co), grupo('Produtores', pr)); el.onchange = () => escolherEu(el.value); }
  el.value = eu;
});
dash.draw('minha', (el) => {
  const eu = dash.params().eu, d = dash.data('jogos'); if (!eu || d.status !== 'ok') { el.replaceChildren(); return; }
  const gs = d.data.filter((g) => funcoesDe(g, eu).length), fut = gs.filter((g) => !passou(g)), g = fut[0], c = mk('section','cp-caixa cp-minha'), t = mk('div');
  t.append(mk('h2','',eu), mk('p','', g ? `${fut.length === 1 ? 'Falta 1 jogo' : `Faltam ${fut.length} jogos`}. O próximo é ${g.mandante} x ${g.visitante}, ${g.iso === hojeISO() ? 'hoje' : g.iso === hojeISO(1) ? 'amanhã' : diaCurto(g).toLowerCase()} às ${g.horario}, em ${cidadeDe(g)}, como ${funcoesDe(g, eu).join(' e ').toLowerCase()}.` : gs.length ? 'Todos os seus jogos já foram.' : 'Nenhum jogo na escala por enquanto.'));
  const a = mk('div','cp-acoes'); if (g) { a.append(botao('Abrir próximo jogo','pri', () => abrirJogo(g.id)), botao('Salvar na agenda','', () => baixarAgenda(fut, eu))); const w = botao('Copiar para o WhatsApp','', () => copiar(textoPessoa(eu, fut), w)); a.append(w); }
  a.append(botao('Ver todos os jogos','lk', () => escolherEu(''))); c.append(t, a); el.replaceChildren(c);
});

// Choques: mesma pessoa ou TVU em dois jogos do mesmo dia, ou em duas funções do mesmo jogo
function choques(v, so) {
  const d = dash.data('jogos'); if (d.status !== 'ok' || !v.data) return [];
  const dia = v.iso || v.data, out = [], vistos = new Map(), campos = [...FUNC, ['tvu','TVU']];
  for (const [f, l] of campos) {
    const n = v[f]; if (!n || n === 'NÃO' || /^eng\b/i.test(n)) continue;
    const antes = vistos.get(norm(n)); if (antes && (!so || so.has(f) || so.has(antes[0]))) out.push(`${n} está em duas funções neste jogo: ${antes[1]} e ${l}.`); vistos.set(norm(n), [f, l]);
    if (so && !so.has(f)) continue;
    for (const o of d.data) { if (o.id === v.id || o.iso !== dia) continue; const fs = f === 'tvu' ? (o.tvu === n ? ['TVU'] : []) : funcoesDe(o, n); if (fs.length) out.push(`${n} já está em ${o.mandante} x ${o.visitante}, no mesmo dia às ${o.horario}${f === 'tvu' ? '' : ` (${fs.join(' e ')})`}.`); }
  }
  return [...new Set(out)];
}

// Jogos que a FPF publicou com a CazéTV e ainda não estão na grade
const kmDe = (cidade) => dash.data('jogos').data.find((g) => mesmoNome(g.cidade, cidade) && g.km != null)?.km ?? null;
const novosDaCaze = () => { const ix = indice(), b = dash.data('bruto'); if (!ix || b.status !== 'ok') return []; const tem = new Set([...b.data.jogos.map((j) => j.partida_id), ...(b.data.excluidas || [])]);
  return [...ix.partidas.values()].filter((p) => cazetv(p) && p.data >= hojeISO() && p.horario && p.mandante_id && p.visitante_id && !tem.has(p.id)); };
const jogoDaPartida = (p) => { const ix = indice(), cid = p.cidade?.toUpperCase() ?? null; return {partida_id: p.id, mandante: (ix.times.get(p.mandante_id)?.curto || p.mandante).toUpperCase(), visitante: (ix.times.get(p.visitante_id)?.curto || p.visitante).toUpperCase(), fase: FASES[p.num_fase - 1]?.[0] || '1ª fase', data: p.data, horario: p.horario.slice(0,5), pre_jogo: 30, cidade: cid, km: kmDe(cid)}; };
dash.draw('novos', (el) => {
  const l = novosDaCaze(); if (!l.length) { el.replaceChildren(); return; }
  const c = mk('section','cp-caixa cp-novos'), msg = mk('p','cp-open'); msg.setAttribute('role','status');
  const por = async (ps, bs) => { bs.forEach((b) => { b.disabled = true; }); let erro = 0; const novos = [];
    for (const p of ps) { try { novos.push(await banco.adicionar(jogoDaPartida(p))); } catch (e) { if (!/jogos_partida_unica/.test(e.message)) erro++; } }
    if (novos.length) troca((b) => ({...b, jogos: [...b.jogos, ...novos.filter((n) => !b.jogos.some((j) => j.id === n.id))]})); else sincronizar();
    if (erro) { bs.forEach((b) => { b.disabled = false; }); msg.textContent = `${erro === 1 ? '1 jogo não foi adicionado' : erro + ' jogos não foram adicionados'}. Confira a internet e tente de novo.`; } };
  const topo = mk('div','cp-hd'), t = mk('div'); t.append(mk('h2','', l.length === 1 ? 'Jogo novo da CazéTV' : `${l.length} jogos novos da CazéTV`), mk('p','cp-count','A FPF publicou e ainda não estão na grade. A equipe você preenche depois.')); topo.append(t);
  if (l.length > 1) { const b = botao('Adicionar todos','pri', () => por(l, [...c.querySelectorAll('button')])); topo.append(b); }
  c.append(topo); for (const p of l) { const w = mk('div','cp-novo'); w.append(linhaPartida(p, true, true)); const b = botao('Adicionar', l.length === 1 ? 'pri' : '', () => por([p], [b])); w.append(b); c.append(w); }
  c.append(msg); el.replaceChildren(c);
});

// Histórico com desfazer
const ROTULOS = new Map([...CAMPOS_JOGO.map(([f, l]) => [f, l]), ...FUNC, ['observacoes','Observações']]);
const valorHist = (f, v) => v == null || v === '' ? 'em aberto' : f === 'data' ? v.split('-').reverse().slice(0,2).join('/') : f === 'horario' ? v.slice(0,5) : f === 'tvu' && v === 'NÃO' ? 'Sem TVU' : String(v);
const quandoHist = (iso) => { const d = new Date(iso), z = {timeZone:'America/Sao_Paulo'}, h = d.toLocaleTimeString('pt-BR', {...z, hour:'2-digit', minute:'2-digit'}), dia = new Intl.DateTimeFormat('en-CA', z).format(d); return (dia === hojeISO() ? 'Hoje' : dia === hojeISO(-1) ? 'Ontem' : dia.split('-').reverse().slice(0,2).join('/')) + ' às ' + h; };
async function desfazer(h) {
  const rem = h.campos.find((c) => c.campo === 'removido');
  if (h.tabela !== 'jogos') { await banco.restaurar(h.tabela, h.registro); return; }
  const atual = await banco.jogo(h.registro); if (!atual) throw new Error('jogo não encontrado');
  const igual = (a, b) => (a ?? null) === (b ?? null), m = {};
  for (const c of h.campos) if (igual(atual[c.campo], c.depois)) m[c.campo] = c.antes;
  if (!Object.keys(m).length) throw new Error('esse campo já mudou de novo depois');
  if (!rem && ('mandante' in m || 'visitante' in m || 'data' in m)) { const j = {...atual, ...m}, id = ligacao(atual, j); if (id !== atual.partida_id) m.partida_id = id; }
  if (!await banco.salvar(atual.id, atual.versao, m)) throw new Error('alguém salvou agora; tente de novo');
}
function linhasHistorico(hs, comTitulo, depois) {
  if (!hs.length) return [mk('p','cp-count','Nenhuma mudança ainda.')];
  // O que entrou de uma vez só vira uma linha
  const juntos = []; for (const h of hs) { const u = juntos[juntos.length - 1]; if (u && h.novo && u.novo && u.tabela === h.tabela && u.em === h.em) { u.varios = (u.varios || 1) + 1; continue; } juntos.push({...h}); }
  return juntos.map((h) => {
    if (h.varios) { const e = mk('div','cp-hist'), t = mk('div'); t.append(mk('span','cp-k',quandoHist(h.em)), mk('b','',`${h.varios} ${{jogos:'jogos adicionados', arquivos:'arquivos adicionados', pastas:'pastas adicionadas'}[h.tabela]} de uma vez`)); e.append(t); return e; }
    const e = mk('div','cp-hist'), t = mk('div'), rem = h.campos.find((c) => c.campo === 'removido'), coisa = {jogos:'Jogo', arquivos:'Arquivo', pastas:'Pasta'}[h.tabela];
    let autor = ''; try { autor = h.por ? ' · ' + decodeURIComponent(h.por) : ''; } catch {}
    t.append(mk('span','cp-k', quandoHist(h.em) + autor)); if (comTitulo || h.tabela !== 'jogos') t.append(mk('b','',h.titulo));
    const fem = h.tabela === 'pastas';
    if (h.novo) t.append(mk('p','',`${coisa} ${fem ? 'adicionada' : 'adicionado'}`)); else if (rem) t.append(mk('p','',`${coisa} ${rem.depois ? (fem ? 'retirada' : 'excluído') : (fem ? 'trazida' : 'trazido') + ' de volta'}`));
    else for (const c of h.campos) { const p = mk('p'); p.append(mk('span','cp-mu',(ROTULOS.get(c.campo) || c.campo) + ': '), valorHist(c.campo, c.antes), ' → ', mk('b','',valorHist(c.campo, c.depois))); t.append(p); }
    e.append(t);
    if (!h.novo && !(rem && !rem.depois)) { const b = botao(rem ? 'Trazer de volta' : 'Desfazer','', async () => { b.disabled = true; try { await desfazer(h); await sincronizar(); depois(); } catch (er) { b.disabled = false; b.textContent = 'Tentar de novo'; e.querySelector('.cp-open')?.remove(); t.append(mk('p','cp-open','Não deu para desfazer: ' + (/unica/.test(er.message) ? 'ele já está na grade' : er.message) + '.')); } }); e.append(b); }
    return e;
  });
}
function abrirHistorico() {
  const dlg = mk('dialog','cp-dlg'), l = mk('div','cp-hists'), topo = mk('div','cp-dlgt'); topo.append(mk('h2','','Histórico'), botao('Fechar','', () => dlg.close()));
  const carregar = async () => { try { l.replaceChildren(...linhasHistorico(await banco.historico(null, 80), true, carregar)); } catch { l.replaceChildren(mk('p','cp-open','Não foi possível carregar. Confira a internet.')); } };
  l.append(mk('p','cp-count','Carregando…')); dlg.append(topo, mk('p','cp-count','Quem escolhe o nome em Minha escala aparece como autor das mudanças.'), l); dlg.onclose = () => dlg.remove(); document.querySelector('.cp').append(dlg); dlg.showModal(); carregar();
}
document.querySelectorAll('#historico').forEach((e) => e.addEventListener('click', abrirHistorico));
