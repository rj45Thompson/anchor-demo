// node party-world-still.mjs <root> <outdir> <wait ms> game1 game2 ...   -> <game>-844x390.png and <game>-390x844.png + triangles/calls
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import('file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs');
const [,, ROOT, OUT, wait, ...games] = process.argv;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
const LIVE = /^https?:/.test(ROOT);
const srv = LIVE ? { address: () => ({ port: 0 }), close() {} } : http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); }).listen(0);
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now();
for (const g of games) for (const [w, h] of ({ land: [[844, 390]], port: [[390, 844]] }[process.env.ORI] || [[844, 390], [390, 844]])) {
  if (Date.now() - t0 > 540000) { console.log('OUT OF TIME', g, w); continue; }
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  try {
    await p.goto(`${LIVE ? ROOT.replace(/\/$/, '') : 'http://127.0.0.1:' + srv.address().port}/party/?game=${g}&cpu=1&oven=1${process.env.EXTRA || ""}`, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__party && window.__party.mode === 'card', null, { timeout: 40000 }); await p.evaluate(() => window.__party.skip()); if (process.env.POD) { await p.waitForTimeout(+(process.env.PODWAIT || 4000)); await p.evaluate(() => { window.__party.core.done = true; }); } await p.waitForTimeout(+wait);
    const res = await p.evaluate(() => { const P = window.__party, S = P.S, v = P.view || {}, T = THREE, cam = S.cam; const proj = (o) => { o.updateWorldMatrix(true, true); const b = new T.Box3().setFromObject(o); if (b.isEmpty()) return null; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, ok = false; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) { const q = new T.Vector3(x, y, z).project(cam); if (q.z > 1) continue; ok = true; const sx = (q.x * .5 + .5) * innerWidth, sy = (-q.y * .5 + .5) * innerHeight; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); } return ok ? [x0, y0, x1, y1] : null; };
      const ui = []; for (const id of ['dl', 'dd', 'dr', 'du', 'ba', 'hint']) { const e = document.getElementById(id); if (!e) continue; const cs = getComputedStyle(e), r = e.getBoundingClientRect(); if (cs.display !== 'none' && r.width > 4 && r.height > 4) ui.push([id, [r.left, r.top, r.right, r.bottom]]); }
      const obj = []; const f0 = (v.p && v.p[0]) || (v.sw && v.sw[0]) || (v.pl && v.pl[0]); if (f0 && f0.visible !== false) { const b = proj(f0); if (b) obj.push(['you', b]); } if (v.mas) v.mas.list.forEach((m, i) => { if (m) { const b = proj(m.g); if (b) obj.push(['mascot' + i, b]); } }); if (v.base && v.base.length) v.base.forEach((b, i) => { const q = proj(b); if (q) obj.push(['tile' + i, q]); }); else if (v.g) (Array.isArray(v.g) ? v.g : [v.g]).forEach((g, i) => { const b = proj(g); if (b) obj.push(['board' + i, b]); });
      if (S.stGroups) S.stGroups.forEach((g, i) => { const b = proj(g); if (b) obj.push(['station' + i, b]); });
      const out = [], info = {}; const W = innerWidth, H = innerHeight; for (const [on, o] of obj) if (/^(you|mascot|board|station|tile)/.test(on) && (o[0] < -14 || o[2] > W + 14 || o[1] < -14 || o[3] > H + 14) && !/^tile/.test(on)) out.push('CUT ' + on + ' [' + o.map(Math.round).join(',') + ']');
      { const fs = obj.filter(([n]) => /^(station|board|you|mascot|tile)/.test(n)); if (fs.length) { const y0 = Math.min(...fs.map(([, o]) => o[1])), y1 = Math.max(...fs.map(([, o]) => o[3])); info.area = Math.round(Math.max(0, Math.min(y1, H) - Math.max(y0, 0)) / H * 100); if (S.pt && info.area < 45) out.push('AREA ' + info.area + '%'); } }
      for (const [un, u] of ui) for (const [on, o] of obj) { const w = Math.min(u[2], o[2]) - Math.max(u[0], o[0]), h = Math.min(u[3], o[3]) - Math.max(u[1], o[1]); if (w > 8 && h > 8 && !(un === 'hint' && on === 'board0')) out.push(un + 'x' + on + ' ' + Math.round(w) + 'x' + Math.round(h)); } return { ui: ui.map((x) => x[0]).join(','), out, area: info.area, pt: !!S.pt }; });
    await p.screenshot({ path: `${OUT}/${g}-${w}x${h}.png` });
    console.log(g, w + 'x' + h, res.out.length ? 'OVERLAP ' + res.out.join('; ') : 'ok', '(ui ' + res.ui + ') area ' + res.area + (res.pt ? ' [portrait layout]' : ''));
  } catch (e) { console.log('ERR', g, w, String(e.message).slice(0, 100)); try { await p.screenshot({ path: `${OUT}/${g}-${w}x${h}-ERR.png` }); } catch {} }
  if (errs.length) console.log(' errors', errs.slice(0, 3));
  await p.context().close();
}
await b.close(); srv.close();
