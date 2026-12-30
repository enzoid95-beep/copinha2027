// Tira o fundo branco dos escudos da FPF que vêm sem transparência e guarda a cópia no Storage.
// Não recebe parâmetros: trata até 12 escudos pendentes por chamada.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { PNG } from 'npm:pngjs@7.0.0';
import jpeg from 'npm:jpeg-js@0.4.4';
import { Buffer } from 'node:buffer';

type Img = { width: number; height: number; data: Uint8Array };

function tratar(im: Img): { info: string; png?: Uint8Array } {
  const { width: W, height: H, data: D } = im, px = (x: number, y: number) => (y * W + x) * 4;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (D[px(x, y) + 3] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return { info: 'vazio' };
  const claro = (i: number) => D[i + 3] > 200 && Math.min(D[i], D[i + 1], D[i + 2]) > 222;
  const cantos = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => px(x, y));
  const brancos = cantos.filter(claro).length;
  const cores = cantos.map((i) => [D[i], D[i + 1], D[i + 2], D[i + 3]].join('.')).join(' ');
  if (brancos < 3) return { info: `ok ${W}x${H} cantos ${cores}` };
  // Preenche a partir das bordas: só sai o branco ligado ao lado de fora do escudo.
  const fora = new Uint8Array(W * H), fila: number[] = [];
  const por = (x: number, y: number) => { if (x < x0 || y < y0 || x > x1 || y > y1) return; const k = y * W + x; if (!fora[k] && (D[k * 4 + 3] <= 12 || claro(k * 4))) { fora[k] = 1; fila.push(k); } };
  for (let x = x0; x <= x1; x++) { por(x, y0); por(x, y1); }
  for (let y = y0; y <= y1; y++) { por(x0, y); por(x1, y); }
  while (fila.length) { const k = fila.pop()!, x = k % W, y = (k / W) | 0; por(x + 1, y); por(x - 1, y); por(x, y + 1); por(x, y - 1); }
  // Suaviza a borda: desfaz a mistura com branco nos pixels vizinhos ao que saiu.
  const vizinho = (x: number, y: number) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < W && Y < H && fora[Y * W + X]) return true; } return false; };
  const saida = new Uint8Array(D);
  let removidos = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const k = y * W + x, i = k * 4;
    if (fora[k]) { saida[i + 3] = 0; removidos++; continue; }
    const m = Math.min(D[i], D[i + 1], D[i + 2]);
    if (m > 90 && vizinho(x, y)) { const a = Math.max(0.05, (255 - m) / 165); for (let c = 0; c < 3; c++) saida[i + c] = Math.max(0, Math.min(255, Math.round((D[i + c] - 255 * (1 - a)) / a))); saida[i + 3] = Math.round(a * D[i + 3]); }
  }
  let a0 = W, b0 = H, a1 = -1, b1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (saida[px(x, y) + 3] > 20) { if (x < a0) a0 = x; if (x > a1) a1 = x; if (y < b0) b0 = y; if (y > b1) b1 = y; }
  if (a1 < 0) return { info: 'tudo branco' };
  const w = a1 - a0 + 1, h = b1 - b0 + 1, png = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = px(x + a0, y + b0), p = (y * w + x) * 4; for (let c = 0; c < 4; c++) png.data[p + c] = saida[o + c]; }
  return { info: `limpo ${W}x${H} -> ${w}x${h} saiu ${Math.round(100 * removidos / ((x1 - x0 + 1) * (y1 - y0 + 1)))}%`, png: PNG.sync.write(png) };
}

Deno.serve(async () => {
  const url = Deno.env.get('SUPABASE_URL')!, db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data: times, error } = await db.from('times').select('id,escudo').is('escudo_info', null).not('escudo', 'is', null).limit(12);
  if (error) return new Response(error.message, { status: 500 });
  for (const t of times!) {
    let info = '', limpo: string | null = null;
    try {
      const r = await fetch(t.escudo, { signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error('http ' + r.status);
      const b = Buffer.from(await r.arrayBuffer());
      const im: Img = b[0] === 0x89 ? PNG.sync.read(b) : b[0] === 0xff ? jpeg.decode(b, { useTArray: true, formatAsRGBA: true }) : (() => { throw new Error('formato ' + b.subarray(0, 4).toString('hex')); })();
      if (im.width * im.height > 4e6) throw new Error('grande demais ' + im.width);
      const s = tratar(im); info = s.info;
      if (s.png) {
        const nome = `${t.id}-1.png`, up = await db.storage.from('escudos').upload(nome, s.png, { contentType: 'image/png', upsert: true, cacheControl: '31536000' });
        if (up.error) throw new Error(up.error.message);
        limpo = `${url}/storage/v1/object/public/escudos/${nome}`;
      }
    } catch (e) { info = 'erro ' + (e as Error).message; }
    await db.from('times').update({ escudo_info: info.slice(0, 200), escudo_limpo: limpo }).eq('id', t.id);
  }
  return new Response(JSON.stringify({ tratados: times!.length }), { headers: { 'Content-Type': 'application/json' } });
});
