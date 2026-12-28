// B64: when the loading cover goes, every machine in the hall has its body (models held back 1.5 s on purpose); a model that never comes does not keep the cover up for ever.
// node arcade/tests/no-floating-signs.mjs <playwright-core index.mjs url> [base url]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
const {chromium} = await import(process.argv[2]); const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const T = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm'};
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)), g = f.endsWith(path.sep) ? f + 'index.html' : f; fs.readFile(g, (e, d) => { r.writeHead(e ? 404 : 200, {'content-type': T[path.extname(g)] || 'application/octet-stream'}); r.end(d); }); });
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); const base = process.argv[3] || `http://127.0.0.1:${srv.address().port}`;
const b = await chromium.launch({channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--mute-audio']}); let bad = 0;
for (const mode of ['slow', 'never']) {
  const c = await b.newContext({viewport: {width: 844, height: 390}, deviceScaleFactor: 2, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'}), p = await c.newPage();
  await c.route(/\/arcade\/models\/.*\.glb/, async (r) => { if (mode === 'never') return; await new Promise((k) => setTimeout(k, 1500)); r.continue().catch(() => {}); });
  await p.goto(base + '/arcade/', {waitUntil: 'commit'}); const t0 = Date.now(); let fr = null;
  while (Date.now() - t0 < 30000 && !fr) { for (const f of p.frames()) { const s = await f.evaluate(() => { const a = window.__arcade, l = document.querySelector('#load'); return a && (!l || +l.style.opacity === 0 && l.style.opacity !== '') ? {have: a.hall.models.length, all: a.hall.screens.length} : null; }).catch(() => null); if (s) { fr = s; break; } } await p.waitForTimeout(60); }
  const ok = !!fr && (mode === 'never' || fr.have >= fr.all && fr.all > 0); if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', mode, fr ? `cover gone after ${Date.now() - t0} ms, bodies ${fr.have} of ${fr.all}` : 'cover never went'); if (mode === 'slow') { await p.waitForTimeout(400); await p.screenshot({path: path.join(process.env.TEMP || '.', 'nofloat.png')}); } await c.close();
}
await b.close(); srv.close(); process.exit(bad ? 1 : 0);
