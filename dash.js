// Base do painel: guarda os dados, roda os cálculos e redesenha a tela quando algo muda.
const dash = (() => {
  const estado = {}, calcs = {}, desenhos = [];
  let params = {}, cache = {};

  function data(id) {
    if (estado[id]) return estado[id];
    const c = calcs[id];
    if (!c) return {status: 'loading', data: []};
    if (cache[id]) return cache[id];
    const entradas = c.inputs.map(data), ruim = entradas.find((e) => e.status !== 'ok');
    if (ruim) return {status: ruim.status, data: []};
    try { cache[id] = {status: 'ok', data: c.fn(...entradas.map((e) => e.data))}; }
    catch (e) { console.error(`Cálculo "${id}":`, e); cache[id] = {status: 'error', data: []}; }
    return cache[id];
  }

  function desenhar(so) {
    for (const d of desenhos) if (!so || d.nome === so) for (const el of document.querySelectorAll(`[data-draw="${d.nome}"]`)) {
      if (el.closest('[hidden]')) continue; // aba fechada: desenha quando abrir
      try {
        if (typeof d.fn === 'function') { d.fn(el); continue; }
        if (!d.montados.has(el)) { el.replaceChildren(); d.montados.set(el, d.fn.mount(el)); }
        d.fn.update(el, d.montados.get(el));
      } catch (e) { console.error(`Desenho "${d.nome}":`, e); }
    }
  }

  return {
    data, desenhar,
    guardar: (id, dados, status = 'ok') => { estado[id] = {status, data: dados}; cache = {}; },
    definir: (id, status, dados) => { estado[id] = {status, data: dados}; cache = {}; desenhar(); },
    calc: (id, c) => { calcs[id] = c; },
    draw: (nome, fn) => { desenhos.push({nome, fn, montados: new Map()}); },
    params: () => params,
    setParams: (p) => { params = {...params, ...p}; desenhar(); },
  };
})();
