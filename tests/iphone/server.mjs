// Serves the built website to the simulator. It can cut the connection, and it can ask the open page a question.
import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.txt': 'text/plain' };
// Runs in the page: says whether it is the browser or the app, and answers questions one at a time.
export const link = (base = '', who = `matchMedia('(display-mode: standalone)').matches ? 'app' : 'browser'`) => `<script>(async () => {
  const wrong = window.__wrong = []; addEventListener('error', e => wrong.push(e.message)); addEventListener('unhandledrejection', e => wrong.push(String(e.reason)));
  window.__catch = 0; for (const n of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click']) addEventListener(n, e => { if (!window.__catch) return; if (n === 'pointerdown') window.__at = [e.clientX, e.clientY]; e.preventDefault(); e.stopImmediatePropagation(); }, { capture: true, passive: false });
  const who = ${who}, post = (path, body) => fetch('${base}' + path, { method: 'POST', body: JSON.stringify(body) });
  for (;;) try { const q = await (await post('/__link/ask', { who })).json(); if (!q.code) continue; let value; try { value = await eval('(async () => {' + q.code + '})()'); } catch (e) { value = { failed: String(e) }; } await post('/__link/answer', { id: q.id, value }); } catch { await new Promise(r => setTimeout(r, 300)); }
})();</script>`;

export function serve(root, port) {
  const waiting = { app: [], browser: [] }, answers = new Map(), state = { offline: false, seen: [] }; let id = 0;
  const server = createServer(async (q, r) => {
    const path = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    r.setHeader('access-control-allow-origin', '*'); // the installed app's pages have an address of their own
    if (path.startsWith('/__link/')) {
      let body = ''; for await (const part of q) body += part; body = JSON.parse(body);
      if (path.endsWith('answer')) { answers.get(body.id)?.(body.value); answers.delete(body.id); return r.end('{}'); }
      const list = waiting[body.who], me = { r, end: q => { clearTimeout(me.t); const i = list.indexOf(me); if (i >= 0) list.splice(i, 1); r.end(JSON.stringify(q)); } }; me.t = setTimeout(() => me.end({}), 5000); r.on('close', () => { clearTimeout(me.t); const i = list.indexOf(me); if (i >= 0) list.splice(i, 1); }); return void list.push(me);
    }
    state.seen.push(path); if (state.offline) return q.socket.destroy();
    const file = join(root, normalize(path.endsWith('/') ? path + 'index.html' : path));
    if (!file.startsWith(root) || !existsSync(file)) return r.writeHead(404).end();
    const type = TYPES[extname(file)] ?? 'application/octet-stream', size = statSync(file).size;
    if (file.endsWith('index.html')) return r.writeHead(200, { 'content-type': type, 'cache-control': 'max-age=600' }).end(readFileSync(file, 'utf8').replace('<head>', '<head>' + link()));
    const part = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range ?? ''), from = part ? +part[1] : 0, to = part?.[2] ? Math.min(+part[2], size - 1) : size - 1;
    r.writeHead(part ? 206 : 200, { 'content-type': type, 'content-length': to - from + 1, 'accept-ranges': 'bytes', 'cache-control': 'max-age=600', ...(part && { 'content-range': `bytes ${from}-${to}/${size}` }) });
    createReadStream(file, { start: from, end: to }).pipe(r);
  }).listen(port);
  /** Runs code in the open page and returns what it returns. */
  state.ask = (who, code, wait = 20000) => new Promise((yes, no) => {
    const end = Date.now() + wait, me = ++id, t = setTimeout(() => { answers.delete(me); no(new Error(`the ${who} did not answer: ${code.slice(0, 80)}`)); }, wait);
    answers.set(me, v => { clearTimeout(t); v?.failed ? no(new Error(v.failed)) : yes(v); });
    const send = () => { if (Date.now() > end) return; const page = waiting[who].at(-1); if (page) page.end({ id: me, code }); else setTimeout(send, 50); }; send();
  });
  state.close = () => { server.closeAllConnections(); server.close(); };
  return state;
}
