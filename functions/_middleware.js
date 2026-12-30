/* Trava de acesso (Cloudflare Pages)

   Nenhuma página ou arquivo de dados abre sem login Google, e só entra quem tem
   e-mail do domínio configurado. Roda antes de qualquer arquivo do site.

   Variáveis do projeto no Cloudflare:
     GOOGLE_CLIENT_ID       credencial OAuth do Google
     GOOGLE_CLIENT_SECRET   credencial OAuth do Google (secreta)
     DOMINIO_PERMITIDO      domínio da equipe, sem @ (ex.: empresa.com)
     SESSION_SECRET         opcional; sem ela, a sessão é assinada com uma chave
                            derivada do GOOGLE_CLIENT_SECRET

   Se faltar qualquer variável obrigatória, o site fica BLOQUEADO, não aberto. */

const COOKIE = 'lm_sessao';
const COOKIE_STATE = 'lm_oauth_state';   // vive 10 min, só entre o login e a volta
const DIAS = 7;

/* ---------- assinatura da sessão (HMAC-SHA256, sem dependência) ---------- */
async function chave(segredo) {
  return crypto.subtle.importKey('raw', new TextEncoder().encode(segredo),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
function b64url(bytes) {
  let s = '';
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function deB64url(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  s += '='.repeat(s.length % 4 ? 4 - (s.length % 4) : 0);
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function assinar(dados, segredo) {
  const corpo = b64url(new TextEncoder().encode(JSON.stringify(dados)));
  const mac = await crypto.subtle.sign('HMAC', await chave(segredo),
    new TextEncoder().encode(corpo));
  return corpo + '.' + b64url(mac);
}
async function verificar(token, segredo) {
  if (!token || !token.includes('.')) return null;
  try {
    const [corpo, mac] = token.split('.');
    const ok = await crypto.subtle.verify('HMAC', await chave(segredo),
      deB64url(mac), new TextEncoder().encode(corpo));
    if (!ok) return null;
    const dados = JSON.parse(new TextDecoder().decode(deB64url(corpo)));
    if (dados.exp && dados.exp < Date.now()) return null;   // sessão vencida
    return dados;
  } catch { return null; }
}

/* ---------- para onde é seguro devolver a pessoa depois do login ----------
   Barra inicial NÃO basta. `//evil.com`, `///evil.com` e `/\evil.com` começam com
   barra e o navegador os trata como endereço ABSOLUTO no cabeçalho Location — é o
   open redirect clássico, e ele é valioso justamente aqui: o link começa num
   endereço da empresa e só desvia DEPOIS de um login Google legítimo, que é
   exatamente o que faz a vítima confiar no que vier a seguir.
   Exigimos barra E que o caractere seguinte não seja barra nem contrabarra. */
function destinoSeguro(d) {
  return typeof d === 'string' && /^\/(?![/\\])/.test(d);
}

function leCookie(req, nome) {
  for (const parte of (req.headers.get('Cookie') || '').split(';')) {
    const [k, ...v] = parte.trim().split('=');
    if (k === nome) return v.join('=');
  }
  return null;
}

/* ---------- a página de "seu e-mail não é do domínio" ---------- */
function recusado(dominio) {
  return new Response(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8">
<title>Acesso restrito</title><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;
margin:0;background:#070b10;color:#f1f6f8;text-align:center;padding:24px}
p{color:#9db0be;max-width:44ch;line-height:1.6}a{color:#c8ff3e}</style></head><body><main>
<h1>Acesso restrito</h1>
<p>Este painel é da equipe e abre só para quem tem e-mail <strong>@${dominio}</strong>.</p>
<p>Se você tem e-mail da empresa e caiu aqui, provavelmente entrou com outra conta Google.
<a href="/api/auth/logout">Sair e tentar de novo</a>.</p>
</main></body></html>`, { status: 403, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

/* ---------- login que não começou aqui ---------- */
function recusadoEstado() {
  return new Response(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8">
<title>Login expirado</title><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;
margin:0;background:#070b10;color:#f1f6f8;text-align:center;padding:24px}
p{color:#9db0be;max-width:44ch;line-height:1.6}a{color:#c8ff3e}</style></head><body><main>
<h1>Login expirado</h1>
<p>Este login demorou demais ou não começou nesta janela. Não é problema com a sua conta.</p>
<p><a href="/">Comece de novo</a>.</p>
</main></body></html>`, { status: 400, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

/* ---------- trava ainda não configurada ---------- */
function emConfiguracao() {
  return new Response(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8">
<title>Em configuração</title><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;
margin:0;background:#070b10;color:#f1f6f8;text-align:center;padding:24px}
p{color:#9db0be;max-width:44ch;line-height:1.6}</style></head><body><main>
<h1>Em configuração</h1>
<p>O login deste painel ainda não foi configurado. Até lá, ele fica fechado.</p>
</main></body></html>`, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

/* ============================ o middleware ============================ */
export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);

  const CLIENT_ID = env.GOOGLE_CLIENT_ID;
  const CLIENT_SECRET = env.GOOGLE_CLIENT_SECRET;
  const SEGREDO = env.SESSION_SECRET || (CLIENT_SECRET && 'sessao:' + CLIENT_SECRET);
  const DOMINIO = (env.DOMINIO_PERMITIDO || '').trim().toLowerCase().replace(/^@/, '');

  /* Falta configuração: bloqueia tudo e registra o motivo no log. */
  if (!CLIENT_ID || !CLIENT_SECRET || !DOMINIO) {
    const faltam = [!CLIENT_ID && 'GOOGLE_CLIENT_ID', !CLIENT_SECRET && 'GOOGLE_CLIENT_SECRET',
      !DOMINIO && 'DOMINIO_PERMITIDO'].filter(Boolean).join(', ');
    console.log('Site bloqueado: falta configurar ' + faltam);
    return emConfiguracao();
  }

  const redirect_uri = url.origin + '/api/auth/callback';

  /* ---- logout ---- */
  if (url.pathname === '/api/auth/logout') {
    const h = new Headers({ Location: '/' });
    h.append('Set-Cookie', `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`);
    return new Response(null, { status: 302, headers: h });
  }

  /* ---- início do login: manda para o Google, guardando o destino ----

     O `state` carrega DUAS coisas: o destino e um valor aleatório que também vai
     num cookie curto. Na volta, os dois têm que bater.

     O aleatório é o que impede CSRF de login — alguém fazer o navegador de outra
     pessoa concluir um login que ela não começou. Sem ele, o `state` vira só um
     recado previsível para nós mesmos, e o parâmetro deixa de fazer o trabalho
     para o qual existe no OAuth. É o mesmo desenho do adaptador da Vercel. */
  if (url.pathname === '/api/auth/login') {
    const bruto = url.searchParams.get('para') || '/';
    const destino = destinoSeguro(bruto) ? bruto : '/';
    const aleatorio = b64url(crypto.getRandomValues(new Uint8Array(16)));
    const state = b64url(new TextEncoder().encode(JSON.stringify({ n: destino, r: aleatorio })));

    const g = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    g.searchParams.set('client_id', CLIENT_ID);
    g.searchParams.set('redirect_uri', redirect_uri);
    g.searchParams.set('response_type', 'code');
    g.searchParams.set('scope', 'openid email');
    g.searchParams.set('hd', DOMINIO);            // dica ao Google, não é a trava
    g.searchParams.set('state', state);

    const h = new Headers({ Location: g.toString() });
    h.append('Set-Cookie',
      `${COOKIE_STATE}=${aleatorio}; Path=/; Max-Age=600; HttpOnly; Secure; SameSite=Lax`);
    return new Response(null, { status: 302, headers: h });
  }

  /* ---- volta do Google: troca o code, confere o domínio, cria a sessão ---- */
  if (url.pathname === '/api/auth/callback') {
    const code = url.searchParams.get('code');
    if (!code) return new Response('faltou o code', { status: 400 });

    /* O state tem que bater com o cookie: é o que prova que este login começou
       aqui, neste navegador, e não foi disparado por um terceiro.

       Isto vem ANTES de falar com o Google, de propósito: não se gasta uma troca
       de código autenticada para depois descobrir que a volta não era nossa. */
    const esperado = leCookie(request, COOKIE_STATE);
    let destino = '/';
    try {
      const parsed = JSON.parse(new TextDecoder().decode(deB64url(url.searchParams.get('state') || '')));
      if (!esperado || parsed.r !== esperado) return recusadoEstado();
      if (destinoSeguro(parsed.n)) destino = parsed.n;
    } catch { return recusadoEstado(); }

    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code, client_id: CLIENT_ID, client_secret: CLIENT_SECRET,
        redirect_uri, grant_type: 'authorization_code' }),
    });
    if (!r.ok) return new Response('falha ao autenticar', { status: 502 });

    const { id_token } = await r.json();
    /* o id_token vem do Google por canal server-to-server autenticado com o
       client_secret, então ler o payload aqui é suficiente — não é token de
       entrada não confiável. */
    const payload = JSON.parse(new TextDecoder().decode(deB64url(id_token.split('.')[1])));
    const email = (payload.email || '').toLowerCase();

    /* A TRAVA de verdade é esta linha — não o `hd` do passo anterior. */
    if (!email.endsWith('@' + DOMINIO) || payload.email_verified === false) {
      return recusado(DOMINIO);
    }

    const sessao = await assinar({ email, exp: Date.now() + DIAS * 86400_000 }, SEGREDO);
    const h = new Headers({ Location: destino });
    h.append('Set-Cookie',
      `${COOKIE}=${sessao}; Path=/; Max-Age=${DIAS * 86400}; HttpOnly; Secure; SameSite=Lax`);
    h.append('Set-Cookie',
      `${COOKIE_STATE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`);  // uso único
    return new Response(null, { status: 302, headers: h });
  }

  /* ---- qualquer outra rota: exige sessão ---- */
  const sessao = await verificar(leCookie(request, COOKIE), SEGREDO);
  if (sessao && sessao.email && sessao.email.endsWith('@' + DOMINIO)) {
    /* nada fica guardado em cache compartilhado */
    const pagina = await next();
    const resposta = new Response(pagina.body, pagina);
    resposta.headers.set('Cache-Control', 'private, no-cache');
    return resposta;
  }

  const para = encodeURIComponent(url.pathname + url.search);
  return Response.redirect(url.origin + '/api/auth/login?para=' + para, 302);
}
