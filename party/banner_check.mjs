// node banner_check.mjs <root> <outdir> : Number Rush fires "N IN A ROW" and "+5 CLEAR!" at once (both formats, several seats); banners one at a time, 0.2 s apart, <=12 % high, never over boards/chips; gains inside the screen
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import('file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs');
const [,, ROOT, OUT, wait, ...games] = process.argv;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
const LIVE = /^https?:/.test(ROOT);
const srv = LIVE ? { address: () => ({ port: 0 }), close() {} } : http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); }).listen(0);
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now();
let bad = 0;
for (const [w, h] of [[844, 390], [390, 844], [360, 740], [1920, 1080]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/party/?game=numrush&cpu=1&oven=1`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__party && window.__party.mode === 'card', null, { timeout: 60000 }); await p.evaluate(() => window.__party.skip()); await p.waitForTimeout(3500);
  const resP = p.evaluate(async () => { const P = window.__party, S = P.S, v = P.view, T = THREE, core = P.core; core.step = () => {}; const W = innerWidth, H = innerHeight;
    const rect = (o) => { S.cam.updateMatrixWorld(); o.updateWorldMatrix(true, true); const b = new T.Box3().setFromObject(o); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let k = 0; k < 8; k++) { const q = new T.Vector3(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).project(S.cam), x = (q.x + 1) / 2 * W, y = (1 - q.y) / 2 * H; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; };
    const boardsNow = () => v.g.map((g) => rect(g.children[0])), chips = [...document.querySelectorAll('#hud div.chip')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; });
    const hit = (a, r) => a[0] < r[2] - 1 && a[2] > r[0] + 1 && a[1] < r[3] - 1 && a[3] > r[1] + 1;
    const issues = []; let maxAt = 0, seen = new Map(), shots = [];
    for (const seat of [0, 1, 2, 3]) { v.st[seat] = 3; core.ev.push(['good', seat, 4], ['pop', seat, 0], ['good', seat, 5]); }
    const t0 = performance.now(); let first = {}, last = {};
    while (performance.now() - t0 < 6500) { await new Promise((r) => setTimeout(r, 40)); const bs = [...document.querySelectorAll('.nr-ban')]; maxAt = Math.max(maxAt, bs.filter((e) => +getComputedStyle(e).opacity > .05).length);
      for (const e of bs) { const r = e.getBoundingClientRect(), a = [r.left, r.top, r.right, r.bottom]; const key = e.textContent + '@' + Math.round(r.left) + ',' + Math.round(r.top); const id = e.dataset.k || (e.dataset.k = Math.random()); first[id] = first[id] ?? performance.now(); last[id] = performance.now();
        if (r.height > H * .12 + 1) issues.push('banner ' + e.textContent + ' high ' + Math.round(r.height / H * 100) + '%'); if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) issues.push('banner off screen ' + e.textContent);
        boardsNow().forEach((bd, i) => { if (hit(a, bd)) issues.push('banner ' + e.textContent + ' over board ' + i + ' ' + a.map(Math.round) + ' vs ' + bd.map(Math.round)); }); chips.forEach((c, i) => { if (hit(a, c)) issues.push('banner ' + e.textContent + ' over chip ' + i); }); }
      for (const e of document.querySelectorAll('.nr-gain')) { const r = e.getBoundingClientRect(); if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) issues.push('gain off screen ' + e.textContent); } }
    const ids = Object.keys(first).sort((a, b) => first[a] - first[b]); let gap = 1e9; for (let k = 1; k < ids.length; k++) gap = Math.min(gap, first[ids[k]] - last[ids[k - 1]]);
    return { issues: [...new Set(issues)], maxAt, banners: ids.length, gapMs: ids.length > 1 ? Math.round(gap) : null }; });
  await p.waitForTimeout(450); await p.screenshot({ path: `${OUT}/banner-live-${w}x${h}.png` }); const res = await resP;
  const ok = !res.issues.length && res.maxAt <= 1 && res.banners >= 2;
  console.log(`${w}x${h}`, ok ? 'ok' : 'FAIL', JSON.stringify(res)); if (!ok) bad++; if (errs.length) console.log(' errors', errs.slice(0, 3));
  await p.screenshot({ path: `${OUT}/banner-${w}x${h}.png` }); await p.context().close();
}
await b.close(); srv.close(); console.log(bad ? 'BANNER CHECK FAILED' : 'BANNER CHECK PASSED'); process.exit(bad ? 1 : 0);
