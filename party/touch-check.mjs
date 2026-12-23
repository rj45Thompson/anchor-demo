// node party-touch.mjs <root> <out.json> game...   real touch (CDP touchscreen): ms from the finger going down to the first frame drawn after the game read the input
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import('file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs');
const [,, ROOT, OUT, ...games] = process.argv;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); }).listen(0);
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const results = []; const t0 = Date.now();
for (const g of games) for (const [w, h] of [[844, 390], [390, 844]]) {
  if (Date.now() - t0 > 560000) { results.push({ g, w, note: 'OUT OF TIME' }); continue; }
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const row = { g, fmt: w + 'x' + h }; const cdp = await p.context().newCDPSession(p);
  try {
    await p.goto(`http://127.0.0.1:${srv.address().port}/party/?game=${g}&cpu=1&oven=1`, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__party && window.__party.mode === 'card', null, { timeout: 40000 }); await p.evaluate(() => window.__party.skip());
    await p.waitForFunction(() => window.__party.mode === 'play', null, { timeout: 20000 }); await p.waitForTimeout(800);
    await p.evaluate(() => { const P = window.__party, S = P.S; window.__m = { down: 0, read: 0, frame: 0 }; const f = S.frame.bind(S); S.frame = (dt) => { f(dt); if (window.__m.read && !window.__m.frame) window.__m.frame = performance.now(); }; const st = P.core.step; P.core.step = function (dt, inp) { if (window.__m.down && !window.__m.read) { const i = inp[0]; if (i && (i.a || i.h || i.x || i.y || i.n)) window.__m.read = performance.now(); } return st.call(this, dt, inp); }; addEventListener('pointerdown', () => { window.__m.down = performance.now(); window.__m.read = 0; window.__m.frame = 0; }, true); });
    const btns = await p.evaluate(() => ['ba', 'dl', 'dr', 'du', 'dd'].map((id) => { const e = document.getElementById(id), r = e && e.getBoundingClientRect(), cs = e && getComputedStyle(e); return e && cs.display !== 'none' && r.width > 4 ? [id, r.left + r.width / 2, r.top + r.height / 2] : null; }).filter(Boolean));
    row.buttons = btns.map((x) => x[0]).join(',');
    for (const [id, x, y] of btns) { const lat = []; for (let k = 0; k < 3; k++) { await p.evaluate(() => { window.__m.down = 0; window.__m.read = 0; window.__m.frame = 0; }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await p.waitForTimeout(70); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(500); const m = await p.evaluate(() => window.__m); lat.push(m.read && m.frame ? Math.round(m.frame - m.down) : m.read ? 'noframe' : 'notread'); await p.waitForTimeout(150); } row[id] = lat.join('/'); }
    row.fps = await p.evaluate(() => new Promise((r) => { let n = 0, t = performance.now(); const f = () => { n++; performance.now() - t > 1000 ? r(Math.round(n)) : requestAnimationFrame(f); }; f(); }));
  } catch (e) { row.err = String(e.message).slice(0, 80); }
  if (errs.length) row.errors = errs.slice(0, 2); results.push(row); console.log(JSON.stringify(row)); await p.context().close();
}
fs.writeFileSync(OUT, JSON.stringify(results, null, 1)); await b.close(); srv.close();
