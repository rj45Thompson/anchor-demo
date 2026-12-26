// node quiz_signs_check.mjs <root> <outdir>: in the answer-plate games (Colour Clash, Quick Maths) no sign (hint, big, lightband, card, qhint) may ever touch an answer plate, over a whole round
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import('file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs');
const [,, ROOT, OUT, wait, ...games] = process.argv;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
const LIVE = /^https?:/.test(ROOT);
const srv = LIVE ? { address: () => ({ port: 0 }), close() {} } : http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); }).listen(0);
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now();
let bad = 0;
for (const g of ['clash', 'maths']) for (const [w, h] of [[390, 844], [844, 390]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/party/?game=${g}&cpu=1&oven=1`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__party && window.__party.mode === 'card', null, { timeout: 90000 }); await p.evaluate(() => window.__party.skip());
  const shotAt = [3800, 4600, 7000]; let hist = [];
  const res = p.evaluate(async () => { const P = window.__party, S = P.S, v = P.view, T = THREE, W = innerWidth, H = innerHeight, issues = [], seen = new Set();
    const rectOf = (o) => { S.cam.updateMatrixWorld(); o.updateWorldMatrix(true, true); const bb = new T.Box3().setFromObject(o); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let k = 0; k < 8; k++) { const q = new T.Vector3(k & 1 ? bb.max.x : bb.min.x, k & 2 ? bb.max.y : bb.min.y, k & 4 ? bb.max.z : bb.min.z).project(S.cam), x = (q.x + 1) / 2 * W, y = (1 - q.y) / 2 * H; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; };
    const t0 = performance.now(); while (performance.now() - t0 < 12000) { await new Promise((r) => setTimeout(r, 150)); const plates = v.ch.filter((q) => q.visible).map(rectOf);
      for (const sel of ['#hint', '#big', '#lightband', '#card', '.qhint']) for (const e of document.querySelectorAll(sel)) { const cs = getComputedStyle(e); if (cs.display === 'none' || +cs.opacity < .05 || e.hidden) continue; if (!e.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(e); const r = rg.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue;   /* the drawn text, not the empty full-screen box */
 seen.add(sel); plates.forEach((pl, k) => { if (r.left < pl[2] - 2 && r.right > pl[0] + 2 && r.top < pl[3] - 2 && r.bottom > pl[1] + 2) issues.push(sel + ' touches answer plate ' + k + ' at ' + Math.round((performance.now() - t0) / 100) / 10 + ' s'); }); } }
    return { issues: [...new Set(issues)].slice(0, 6), seen: [...seen] }; });
  await p.waitForFunction(() => window.__party.core && window.__party.mode === 'play' && window.__party.core.t > .7, null, { timeout: 60000 }); await p.screenshot({ path: `${OUT}/signs-${g}-${w}x${h}-hint.png` });
  await p.waitForFunction(() => window.__party.core && window.__party.core.t > 3.2, null, { timeout: 60000 }); await p.screenshot({ path: `${OUT}/signs-${g}-${w}x${h}-question.png` });
  const r = await res; const ok = !r.issues.length && !errs.length; console.log(`${g} ${w}x${h}`, ok ? 'ok' : 'FAIL', JSON.stringify(r), errs.slice(0, 2).join('|')); if (!ok) bad++; await p.context().close();
}
await b.close(); srv.close(); console.log(bad ? 'SIGNS CHECK FAILED' : 'SIGNS CHECK PASSED'); process.exit(bad ? 1 : 0);
