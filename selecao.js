// Listas, calendário e horários no visual do site, no lugar dos que o navegador desenha.
// O <select> ou o campo continua sendo o dono do valor; aqui só muda o que abre.
const HORAS = Array.from({length: 64}, (_, i) => `${String(8 + (i >> 2)).padStart(2,'0')}:${String(i % 4 * 15).padStart(2,'0')}`);
const caixaSel = (sel, cls) => { const s = mk('span', 'cp-sel' + (cls ? ' ' + cls : '')); s.append(sel); return s; };

if ('showPopover' in HTMLElement.prototype) (() => {
  document.documentElement.classList.add('tem-pop');
  const pop = mk('div','cp-pop'); pop.id = 'cp-pop'; pop.popover = 'manual'; pop.setAttribute('role','listbox');
  let dono = null, itens = [], ativo = -1, letras = '', relogio, escolhendo = false;
  const ehSel = (e) => e?.tagName === 'SELECT' && !!e.closest('.cp-sel'), ehLista = (e) => !!e?.dataset?.lista;
  const tipo = (e) => e.dataset.tipo || (e.dataset.lista === 'horas' ? 'horas' : 'lista');

  function fonte(el) {
    if (el.tagName === 'SELECT') return [...el.options].map((o) => ({v: o.value, t: o.text, g: o.parentElement.label || ''}));
    if (el.dataset.lista === 'horas') return HORAS.map((h) => ({v: h, t: h}));
    return [...(document.getElementById(el.dataset.lista)?.options || [])].map((o) => ({v: o.text, t: o.text}));
  }
  function fechar() {
    if (!dono) return;
    dono.setAttribute('aria-expanded','false'); dono.removeAttribute('aria-activedescendant'); dono.closest('.cp-sel')?.classList.remove('aberto');
    dono = null; if (pop.matches(':popover-open')) pop.hidePopover(); pop.remove();
  }
  function lugar() {
    if (!dono) return;
    const r = (dono.closest('.cp-sel') || dono).getBoundingClientRect(), vv = window.visualViewport, topo = vv?.offsetTop || 0, alt = vv?.height || innerHeight, larg = document.documentElement.clientWidth;
    if (!dono.isConnected || r.bottom < topo || r.top > topo + alt) return fechar();
    const baixo = topo + alt - r.bottom - 14, cima = r.top - topo - 14, t = tipo(dono), teto = t === 'lista' ? 460 : 400, sobe = baixo < Math.min(pop.scrollHeight, teto) && cima > baixo;
    pop.style.maxHeight = Math.min(teto, Math.max(sobe ? cima : baixo, 120)) + 'px';
    pop.style.width = Math.min(t === 'dias' ? Math.max(r.width, 300) : t === 'horas' ? Math.max(r.width, 280) : Math.max(r.width, 190), larg - 16) + 'px';
    pop.style.left = Math.max(8, Math.min(r.left, larg - pop.offsetWidth - 8)) + 'px';
    pop.style.top = (sobe ? r.top - pop.offsetHeight - 6 : r.bottom + 6) + 'px';
  }
  function marcar(i, rolar = true) {
    pop.querySelector('.ativo')?.classList.remove('ativo'); ativo = i;
    const o = pop.querySelector(`[data-i="${i}"]`); if (!o) return dono.removeAttribute('aria-activedescendant');
    o.classList.add('ativo'); dono.setAttribute('aria-activedescendant', o.id);
    if (rolar) { const a = o.offsetTop - 44, b = o.offsetTop + o.offsetHeight + 8; if (a < pop.scrollTop) pop.scrollTop = a; else if (b > pop.scrollTop + pop.clientHeight) pop.scrollTop = b - pop.clientHeight; }
  }
  function opcao(it, i, texto = it.t) {
    const o = mk('div','cp-popo', texto); o.id = 'cp-popo-' + i; o.dataset.i = i; o.setAttribute('role','option');
    o.setAttribute('aria-selected', String(it.v === dono.value)); if (texto !== it.t) o.setAttribute('aria-label', it.t); if (!it.v) o.classList.add('vazio'); return o;
  }
  function montar() {
    const t = tipo(dono), nos = [];
    if (t === 'dias') {
      let mes = '', grade;
      itens.forEach((it, i) => {
        const [a, m, d] = it.v.split('-').map(Number), quando = new Date(a, m - 1, d);
        if (mes !== `${a}-${m}`) {
          mes = `${a}-${m}`; nos.push(mk('div','cp-popg', quando.toLocaleDateString('pt-BR', {month:'long', year:'numeric'})));
          grade = mk('div','cp-popd'); for (const s of 'DSTQQSS') { const x = mk('small','',s); x.ariaHidden = 'true'; grade.append(x); }
          for (let k = 0; k < quando.getDay(); k++) grade.append(mk('i')); nos.push(grade);
        }
        grade.append(opcao(it, i, String(d)));
      });
    } else if (t === 'horas') { const g = mk('div','cp-poph'); g.append(...itens.map((it, i) => opcao(it, i))); nos.push(g); }
    else { let g = ''; itens.forEach((it, i) => { if ((it.g || '') !== g) { g = it.g; nos.push(mk('div','cp-popg', g)); } nos.push(opcao(it, i)); }); }
    pop.replaceChildren(...nos);
  }
  function abrir(el, filtro) {
    let l = fonte(el); if (tipo(el) === 'dias') l = l.filter((x) => x.v);
    if (filtro) { const f = norm(filtro); l = l.filter((x) => norm(x.t).includes(f)).sort((a, b) => norm(b.t).startsWith(f) - norm(a.t).startsWith(f)); }
    if (!l.length || (filtro && l.length === 1 && l[0].v === filtro)) return fechar();
    if (dono !== el) { fechar(); dono = el; (el.closest('dialog') || document.querySelector('.cp')).append(pop); pop.showPopover(); }
    itens = l; el.setAttribute('role','combobox'); el.setAttribute('aria-haspopup','listbox'); el.setAttribute('aria-controls','cp-pop'); el.setAttribute('aria-expanded','true');
    pop.setAttribute('aria-label', el.getAttribute('aria-label') || el.closest('label')?.querySelector('.cp-k')?.textContent || 'Opções');
    el.closest('.cp-sel')?.classList.add('aberto'); montar(); pop.scrollTop = 0; lugar(); if (dono) marcar(filtro ? -1 : itens.findIndex((x) => x.v === el.value));
  }
  function escolher(i) {
    const el = dono, v = itens[i]?.v; if (!el || v == null) return; fechar();
    if (el.value === v) return; el.value = v; escolhendo = true;
    for (const e of ['input','change']) el.dispatchEvent(new Event(e, {bubbles: true}));
    escolhendo = false;
  }

  pop.addEventListener('mousedown', (e) => e.preventDefault()); // o foco fica no campo
  pop.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); const o = e.target.closest('[data-i]'); if (o) escolher(+o.dataset.i); });
  pop.addEventListener('mousemove', (e) => { const o = e.target.closest('[data-i]'); if (o && +o.dataset.i !== ativo) marcar(+o.dataset.i, false); });
  document.addEventListener('pointerdown', (e) => { if (dono && !pop.contains(e.target) && e.target !== dono && !(dono.closest('label') || dono.closest('.cp-sel'))?.contains(e.target)) fechar(); }, true);
  document.addEventListener('click', (e) => {
    const cx = e.target.closest?.('.cp-sel') || e.target.closest?.('label')?.querySelector('.cp-sel');
    if (cx) { const s = cx.querySelector('select'); e.preventDefault(); if (dono === s) return fechar(); if (matchMedia('(pointer:fine)').matches) s.focus(); abrir(s); }
    else if (ehLista(e.target) && dono !== e.target) abrir(e.target);
  });
  document.addEventListener('input', (e) => {
    const el = e.target; if (escolhendo || !ehLista(el)) return;
    if (el.dataset.lista === 'horas') { let d = el.value.replace(/\D/g,''); if (/^[3-9]/.test(d)) d = '0' + d; d = d.slice(0,4); const v = d.length > 2 ? d.slice(0,2) + ':' + d.slice(2) : d; if (v !== el.value) el.value = v; }
    if (document.activeElement === el) abrir(el, el.value.trim());
  }, true);
  document.addEventListener('focusout', (e) => {
    if (e.target === dono) fechar();
    if (e.target.dataset?.lista === 'horas' && /^\d\d$/.test(e.target.value)) { e.target.value += ':00'; e.target.dispatchEvent(new Event('input', {bubbles: true})); }
  });
  document.addEventListener('keydown', (e) => {
    const el = e.target, sel = ehSel(el); if (!sel && !ehLista(el)) return;
    const aberto = dono === el, t = tipo(el), passo = t === 'dias' ? 7 : t === 'horas' ? 4 : 1, seta = {ArrowDown: passo, ArrowUp: -passo, ...(passo > 1 && (sel || ativo >= 0) ? {ArrowRight: 1, ArrowLeft: -1} : {})}[e.key];
    if (!aberto) { if (['ArrowDown','ArrowUp'].includes(e.key) || (sel && ['Enter',' '].includes(e.key))) { e.preventDefault(); abrir(el); return; } if (!sel || e.key.length > 1 || e.ctrlKey || e.metaKey) return; }
    if (aberto && seta) { e.preventDefault(); const n = ativo < 0 ? (seta > 0 ? 0 : itens.length - 1) : ativo + seta; if (itens[n]) marcar(n); }
    else if (aberto && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); }
    else if (aberto && (e.key === 'Enter' || (sel && e.key === ' ' && !letras))) { if (ativo >= 0 || sel) { e.preventDefault(); ativo >= 0 ? escolher(ativo) : fechar(); } else fechar(); }
    else if (sel && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault(); if (!aberto) abrir(el); clearTimeout(relogio); letras += norm(e.key); relogio = setTimeout(() => { letras = ''; }, 700);
      const i = itens.findIndex((x) => norm(x.t).startsWith(letras)); if (i >= 0) marcar(i);
    }
  }, true);
  addEventListener('scroll', (e) => { if (dono && e.target !== pop) lugar(); }, true);
  addEventListener('resize', lugar); window.visualViewport?.addEventListener('resize', lugar);
  addEventListener('hashchange', fechar);
})();
