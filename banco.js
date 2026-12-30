// Conversa com o Supabase: lê os jogos, salva edições e envia arquivos.
// A chave abaixo é a pública. O que ela pode fazer é limitado pelas regras do banco.
const banco = (() => {
  const URL_BASE = 'https://plenwyxxnbhjaeqrjcvr.supabase.co';
  const CHAVE = 'sb_publishable_KsvI-tFY2TzJHCIx5_NnvA_eJES_zKM';
  const CAB = {apikey: CHAVE, Authorization: `Bearer ${CHAVE}`};
  const LIMITE = 50 * 1024 * 1024;
  const TIPOS = {
    pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic',
    txt: 'text/plain', csv: 'text/csv', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    zip: 'application/zip', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', mp4: 'video/mp4', mov: 'video/quicktime',
  };

  // Nome escolhido em "Minha escala": aparece no histórico como autor da mudança.
  const autor = () => { try { return localStorage.getItem('copinha2027-eu') || ''; } catch { return ''; } };

  async function rest(caminho, opcoes = {}) {
    const r = await fetch(`${URL_BASE}/rest/v1/${caminho}`, {cache: 'no-store', ...opcoes,
      headers: {...CAB, ...(opcoes.method && autor() ? {'x-autor': encodeURIComponent(autor()).slice(0, 180)} : {}), 'Content-Type': 'application/json', ...(opcoes.headers || {})}});
    const texto = await r.text();
    if (!r.ok) { let m = texto; try { m = JSON.parse(texto).message; } catch {} throw new Error(m || `Erro ${r.status}`); }
    return texto ? JSON.parse(texto) : null;
  }

  return {
    aceitos: Object.keys(TIPOS).map((e) => '.' + e).join(','),
    async carregar() {
      const [jogos, arquivos, pastas, fora, sinc] = await Promise.all([
        rest('jogos?select=*&removido=is.false&order=data,horario,id'),
        rest('arquivos?select=*&removido=is.false&order=criado_em'),
        rest('pastas?select=id,nome,drive_id,time_id&removido=is.false&order=nome'),
        rest('jogos?select=partida_id&removido=is.true&partida_id=not.is.null'),
        rest('sincronizacao?select=concluida_em,alterada_em'),
      ]);
      return {dados: {jogos, arquivos, pastas, excluidas: fora.map((x) => x.partida_id)}, sinc: sinc[0] || {}};
    },
    async competicao() {
      const [times, partidas, classificacao, artilharia, campanhas] = await Promise.all([
        rest('times?select=*'), rest('partidas?select=*&order=data,horario,id'), rest('classificacao?select=*'), rest('artilharia?select=atleta_id,time_id,nome,gols&order=gols.desc,nome&limit=300'), rest('campanhas?select=*'),
      ]);
      return {times, partidas, classificacao, artilharia, campanhas};
    },
    async adicionar(jogo) { return (await rest('jogos', {method: 'POST', headers: {Prefer: 'return=representation'}, body: JSON.stringify(jogo)}))[0]; },
    // Só grava se ninguém salvou depois da versão que a pessoa abriu. Devolve null se houve conflito.
    async salvar(id, versao, mudancas) {
      const r = await rest(`jogos?id=eq.${encodeURIComponent(id)}&versao=eq.${versao}`,
        {method: 'PATCH', headers: {Prefer: 'return=representation'}, body: JSON.stringify(mudancas)});
      return r[0] || null;
    },
    jogo: async (id) => (await rest(`jogos?select=*&id=eq.${encodeURIComponent(id)}`))[0],
    async enviar(jogoId, arquivo, progresso) {
      const ext = (arquivo.name.split('.').pop() || '').toLowerCase();
      if (!TIPOS[ext]) throw new Error('tipo de arquivo não aceito');
      if (arquivo.size > LIMITE) throw new Error('passa do limite de 50 MB');
      if (!arquivo.size) throw new Error('arquivo vazio');
      const caminho = `${jogoId}/${crypto.randomUUID()}.${ext}`;
      await new Promise((ok, falha) => {
        const x = new XMLHttpRequest();
        x.open('POST', `${URL_BASE}/storage/v1/object/arquivos/${caminho}`);
        for (const k in CAB) x.setRequestHeader(k, CAB[k]);
        x.setRequestHeader('Content-Type', TIPOS[ext]);
        x.upload.onprogress = (e) => { if (e.lengthComputable) progresso(Math.round(100 * e.loaded / e.total)); };
        x.onload = () => x.status < 300 ? ok() : falha(new Error(`o envio falhou (${x.status})`));
        x.onerror = () => falha(new Error('sem conexão'));
        x.send(arquivo);
      });
      const r = await rest('arquivos', {method: 'POST', headers: {Prefer: 'return=representation'},
        body: JSON.stringify({jogo_id: jogoId, nome: arquivo.name.slice(-200), caminho})});
      return r[0];
    },
    novaPasta: async (p) => (await rest('pastas?select=id,nome,drive_id,time_id', {method: 'POST', headers: {Prefer: 'return=representation'}, body: JSON.stringify(p)}))[0],
    tirarPasta: (id) => rest(`pastas?id=eq.${encodeURIComponent(id)}`, {method: 'PATCH', body: '{"removido":true}'}),
    historico: (jogo, limite = 60) => rest('rpc/historico', {method: 'POST', body: JSON.stringify({p_jogo: jogo, p_limite: limite})}),
    restaurar: (tabela, id) => rest(`${tabela}?id=eq.${encodeURIComponent(id)}`, {method: 'PATCH', body: '{"removido":false}'}),
    remover: (id) => rest(`arquivos?id=eq.${encodeURIComponent(id)}`, {method: 'PATCH', body: '{"removido":true}'}),
    link: (a, baixar) => `${URL_BASE}/storage/v1/object/public/arquivos/${a.caminho}` + (baixar ? `?download=${encodeURIComponent(a.nome)}` : ''),
  };
})();
