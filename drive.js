// Aba Drive de Conteúdo: atalhos para as pastas do Google Drive
const pastaDoTime = (id) => id && dash.data('bruto').data?.pastas?.find((p) => p.time_id === id);
const linkPasta = (p, cls, texto) => { const a = mk('a', cls, texto); a.href = 'https://drive.google.com/drive/folders/' + encodeURIComponent(p.drive_id); a.target = '_blank'; a.rel = 'noopener'; return a; };
const iconePasta = () => { const s = document.createElementNS('http://www.w3.org/2000/svg','svg'), c = document.createElementNS(s.namespaceURI,'path'); s.setAttribute('viewBox','0 0 24 24'); s.setAttribute('aria-hidden','true'); c.setAttribute('d','M4 4.5h5.2c.5 0 1 .2 1.4.6L12 6.5h8A2 2 0 0 1 22 8.5v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2z'); s.append(c); return s; };
let modoPastas = 'grade'; try { modoPastas = localStorage.getItem('copinha2027-pastas') || 'grade'; } catch {}

dash.draw('contaPastas', (el) => { const l = dash.data('bruto').data?.pastas; el.textContent = l ? `${l.length} pastas.` : ''; });
dash.draw('pastas', (el) => {
  const d = dash.data('bruto'); if (estado(el, d)) return;
  document.querySelectorAll('[data-modo]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.modo === modoPastas)));
  const q = norm(dash.params().buscaPasta).trim(), ix = indice();
  const l = (d.data.pastas || []).filter((p) => !q || norm(p.nome + ' ' + (ix?.times.get(p.time_id)?.curto || '')).includes(q)).sort((a,b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  if (!l.length) { el.replaceChildren(mk('p','cp-count', q ? 'Nenhuma pasta com esse nome.' : 'Nenhuma pasta ainda.')); return; }
  const w = mk('div','cp-pastas ' + modoPastas);
  for (const p of l) {
    const c = mk('div','cp-pasta'), a = linkPasta(p, ''), t = ix?.times.get(p.time_id); a.append(iconePasta(), mk('span','nome',p.nome)); if (t) a.append(escudo(t, p.nome));
    const mais = mk('button','cp-mais','⋮'); mais.type = 'button'; mais.setAttribute('aria-label', `Opções da pasta ${p.nome}`);
    mais.onclick = () => { const x = botao('Tirar do painel','cp-tira', () => { x.disabled = true; banco.tirarPasta(p.id).then(() => troca((b) => ({...b, pastas: b.pastas.filter((y) => y.id !== p.id)}))).catch(() => { x.disabled = false; x.textContent = 'Tentar de novo'; }); });
      mais.replaceWith(x); x.focus(); x.onblur = () => { if (!x.disabled) x.replaceWith(mais); }; };
    c.append(a, mais); w.append(c);
  }
  el.replaceChildren(w);
});

function abrirNovaPasta() {
  const dlg = mk('dialog','cp-dlg'); dlg.style.width = 'min(520px, calc(100vw - 24px))';
  const fm = mk('form','cp-form cp-novap'), msg = mk('p','cp-msg'), nome = mk('input','cp-f'), link = mk('input','cp-f'); msg.setAttribute('role','status');
  nome.required = link.required = true; nome.maxLength = 80; nome.setAttribute('list','clubes'); nome.autocomplete = 'off'; link.type = 'url'; link.placeholder = 'https://drive.google.com/drive/folders/…';
  const l1 = mk('label'), l2 = mk('label'); l1.append(mk('span','cp-k','Nome da pasta'), nome); l2.append(mk('span','cp-k','Link da pasta no Google Drive'), link);
  const ok = mk('button','cp-btn pri','Adicionar pasta'), pe = mk('div','cp-pe'); ok.type = 'submit'; pe.append(ok, msg); fm.append(l1, l2, pe);
  fm.onsubmit = async (ev) => {
    ev.preventDefault(); const id = link.value.match(/^https:\/\/drive\.google\.com\/drive\/(?:u\/\d+\/)?(?:mobile\/)?folders\/([\w-]{15,80})/)?.[1];
    msg.className = 'cp-msg cp-open'; if (!id) { msg.textContent = 'Esse não é um link de pasta do Google Drive.'; return; }
    ok.disabled = true;
    try { const p = await banco.novaPasta({nome: nome.value.trim(), drive_id: id, time_id: clube(nome.value)?.id ?? null}); dlg.close(); troca((b) => ({...b, pastas: [...(b.pastas || []), p]})); }
    catch (e) { msg.textContent = /pastas_drive_unica/.test(e.message) ? 'Essa pasta já está no painel.' : 'Não foi salva. Confira a internet e tente de novo.'; } finally { ok.disabled = false; }
  };
  const topo = mk('div','cp-dlgt'); topo.append(mk('h2','','Adicionar pasta'), botao('Fechar','', () => dlg.close()));
  dlg.append(topo, mk('p','cp-count','Crie a pasta no Google Drive e cole o link aqui. O compartilhamento dela não muda.'), fm);
  dlg.onclose = () => dlg.remove(); document.querySelector('.cp').append(dlg); dlg.showModal(); nome.focus();
}
document.querySelectorAll('#novaPasta').forEach((e) => e.addEventListener('click', abrirNovaPasta));
document.querySelectorAll('#buscaPasta').forEach((e) => e.addEventListener('input', espera(() => dash.setParams({buscaPasta: e.value}))));
document.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => { modoPastas = b.dataset.modo; try { localStorage.setItem('copinha2027-pastas', modoPastas); } catch {} dash.desenhar(); }));
