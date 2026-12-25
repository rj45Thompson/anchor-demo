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
  await p.screenshot({ path: `${OUT}/menu-${w}x${h}.png` });
  const out = await p.evaluate(() => { const h1 = document.querySelector('#menu h1'), pr = h1.getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(h1); const tr = rg.getBoundingClientRect(); const o = [];
    if (tr.left < pr.left + pr.width * .10 || tr.right > pr.right - pr.width * .10) o.push('title letters not inside the ropes');
    for (const e of document.querySelectorAll('button')) { if (!e.offsetParent || e.closest('#menu')) continue; const q = e.getBoundingClientRect(); if (q.width && q.left < pr.right + 6 && q.right > pr.left - 6 && q.top < pr.bottom + 6 && q.bottom > pr.top - 6) o.push('title plank touches ' + (e.id || e.className)); }
    const a = document.getElementById('bkid').getBoundingClientRect(), m = document.getElementById('bmore').getBoundingClientRect(); if (Math.abs(a.height - m.height) > 2) o.push('KID MODE button not as high as MORE'); if (a.bottom > innerHeight) o.push('KID MODE off screen'); return o; });
  await p.click('#bkid'); await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/kidpanel-${w}x${h}.png` }); await p.click('#kids .btn'); await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/kidpanel-on-${w}x${h}.png` });
  out.push(...await p.evaluate(() => { const o = [], kb = [...document.querySelectorAll('#kids .btn')].map((e) => e.getBoundingClientRect()), ks = getComputedStyle(document.querySelector('#kidp .ks'));
    if (kb.length !== 4 || kb.some((q) => q.width < 56 || q.height < 56)) o.push('kid buttons missing or under 56 px'); if (parseFloat(ks.fontSize) < 14) o.push('help under 14 px'); if (kb.some((q) => q.left < 0 || q.right > innerWidth || q.bottom > innerHeight)) o.push('kid buttons off screen');
    const dn = document.getElementById('kdone').getBoundingClientRect(); if (dn.bottom > innerHeight || dn.top < 0) o.push('DONE off screen'); if (!document.querySelector('#kids .btn.on')) o.push('no gold ring on chosen'); const s2 = document.querySelector('#kidp .ks').getBoundingClientRect(); if (s2.right > innerWidth || s2.left < 0 || s2.top < 0) o.push('sentence off screen'); return o; }));
  await p.click('#kdone'); await p.waitForTimeout(300); if (await p.evaluate(() => document.getElementById('menu').hidden)) out.push('DONE did not return to the menu');
  console.log(`${w}x${h}`, out.length ? 'FAIL ' + out.join('; ') : 'ok'); if (out.length) bad++; if (errs.length) console.log(' errors', errs.slice(0, 3));
  await p.context().close();
}
await b.close(); srv.close(); console.log(bad ? 'MENU CHECK FAILED' : 'MENU CHECK PASSED'); process.exit(bad ? 1 : 0);
