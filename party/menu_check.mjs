// node menu_check.mjs <root> <outdir>: title letters stay inside the ropes (14 % each side), plank never touches the sound button, stills of the menu
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import('file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs');
const [,, ROOT, OUT, wait, ...games] = process.argv;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
const LIVE = /^https?:/.test(ROOT);
const srv = LIVE ? { address: () => ({ port: 0 }), close() {} } : http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); }).listen(0);
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now();
let bad = 0;
for (const [w, h] of [[360, 740], [390, 844], [844, 390], [1920, 1080]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/party/`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__party && document.querySelector('#menu') && getComputedStyle(document.querySelector('#menu')).display !== 'none', null, { timeout: 60000 }); await p.waitForTimeout(4500);
  await p.screenshot({ path: `${OUT}/before-tap-${w}x${h}.png` });
  await p.click('#kids .btn'); await p.waitForTimeout(500);
  const r = await p.evaluate(() => { const h1 = document.querySelector('#menu h1'), pr = h1.getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(h1); const tr = rg.getBoundingClientRect(); const out = []; if (tr.left < pr.left + pr.width * .10 || tr.right > pr.right - pr.width * .10) out.push('letters inside ropes? text ' + Math.round(tr.left) + '-' + Math.round(tr.right) + ' plank ' + Math.round(pr.left) + '-' + Math.round(pr.right));
    for (const e of document.querySelectorAll('button')) { if (!e.offsetParent || e.closest('#menu')) continue; const q = e.getBoundingClientRect(); if (q.width && q.left < pr.right + 6 && q.right > pr.left - 6 && q.top < pr.bottom + 6 && q.bottom > pr.top - 6) out.push('title plank touches ' + (e.id || e.className) + ' ' + [q.left, q.top, q.right, q.bottom].map(Math.round)); }
    const kh = document.getElementById('kidhelp'); if (kh.hidden) out.push('kid help not shown'); return out; });
  console.log(`${w}x${h}`, r.length ? 'FAIL ' + r.join('; ') : 'ok'); if (r.length) bad++; if (errs.length) console.log(' errors', errs.slice(0, 3));
  await p.screenshot({ path: `${OUT}/after-tap-${w}x${h}.png` }); await p.context().close();
}
await b.close(); srv.close(); console.log(bad ? 'MENU CHECK FAILED' : 'MENU CHECK PASSED'); process.exit(bad ? 1 : 0);
