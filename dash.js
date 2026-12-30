// Base do painel: lê os CSVs, roda os cálculos e redesenha a tela quando um filtro muda.
const dash = (() => {
  const FONTES = {escala: 'data/escala.csv', originais: 'data/originais.csv'};
  const estado = {}, calcs = {}, desenhos = [];
  let params = {}, cache = {};

  function lerCSV(texto) {
    const linhas = []; let linha = [], campo = '', aspas = false;
    texto = texto.replace(/^\uFEFF/, '');
    for (let i = 0; i < texto.length; i++) {
      const c = texto[i];
      if (aspas) {
        if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
        else if (c === '"') aspas = false;
        else campo += c;
      } else if (c === '"') aspas = true;
      else if (c === ',') { linha.push(campo); campo = ''; }
      else if (c === '\n') { linha.push(campo); linhas.push(linha); linha = []; campo = ''; }
      else if (c !== '\r') campo += c;
    }
    if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
    const [cab = [], ...resto] = linhas;
    return resto.map((l) => Object.fromEntries(cab.map((k, i) => [k.trim(), l[i] || null])));
  }

  function data(id) {
    if (id in FONTES) return estado[id] || {status: 'loading', data: []};
    const c = calcs[id];
    if (!c) return {status: 'missing', data: []};
    if (cache[id]) return cache[id];
    const entradas = c.inputs.map(data), ruim = entradas.find((e) => e.status !== 'ok');
    if (ruim) return {status: ruim.status, data: []};
    try { cache[id] = {status: 'ok', data: c.fn(...entradas.map((e) => e.data))}; }
    catch (e) { console.error(`Cálculo "${id}":`, e); cache[id] = {status: 'error', data: []}; }
    return cache[id];
  }

  function desenhar() {
    for (const d of desenhos) for (const el of document.querySelectorAll(`[data-draw="${d.nome}"]`)) {
      try {
        if (typeof d.fn === 'function') { d.fn(el); continue; }
        if (!d.montados.has(el)) { el.replaceChildren(); d.montados.set(el, d.fn.mount(el)); }
        d.fn.update(el, d.montados.get(el));
      } catch (e) { console.error(`Desenho "${d.nome}":`, e); }
    }
  }

  async function start() {
    desenhar();
    await Promise.all(Object.entries(FONTES).map(async ([id, url]) => {
      try {
        const r = await fetch(url, {cache: 'no-cache'});
        if (!r.ok) throw new Error(`${url}: ${r.status}`);
        estado[id] = {status: 'ok', data: lerCSV(await r.text())};
      } catch (e) { console.error(e); estado[id] = {status: 'error', data: []}; }
    }));
    cache = {};
    desenhar();
  }

  return {
    data, start,
    calc: (id, c) => { calcs[id] = c; },
    draw: (nome, fn) => { desenhos.push({nome, fn, montados: new Map()}); },
    params: () => params,
    setParams: (p) => { params = {...params, ...p}; desenhar(); },
  };
})();
