// node qr_read.mjs <root> <outdir>: opens the real join card (ADD PHONES, real relay) upright at device scale 2 and tries to DECODE the code from the screenshot (BarcodeDetector); reports size and result
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import('file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs');
const [,, ROOT, OUT, wait, ...games] = process.argv;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
const LIVE = /^https?:/.test(ROOT);
const srv = LIVE ? { address: () => ({ port: 0 }), close() {} } : http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); }).listen(0);
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now();
let bad = 0;
for (const [w, h] of [[390, 780], [360, 640]]) { const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const p = await ctx.newPage();
  try { await p.goto(`http://127.0.0.1:${srv.address().port}/party/`, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__party && document.getElementById('bph'), null, { timeout: 90000 }); await p.waitForTimeout(3500);
    await p.evaluate(() => document.getElementById('bph').click()); const shown = await p.waitForFunction(() => { const q = document.getElementById('qrbox'); const c = q && q.querySelector('canvas'); return q && !q.hidden && c && document.getElementById('qrcode').textContent.trim().length > 0; }, null, { timeout: 25000 }).then(() => true, () => false);
    if (!shown) { console.log(`${w}x${h}`, 'join card did not open (relay not reachable from here?)'); await p.screenshot({ path: `${OUT}/qr-${w}x${h}-none.png` }); bad++; await ctx.close(); continue; }
    await p.waitForTimeout(1500); const box = await p.evaluate(() => { const c = document.querySelector('#qrbox canvas').getBoundingClientRect(); return { w: Math.round(c.width), h: Math.round(c.height), text: document.getElementById('qrcode').textContent.trim(), fs: parseFloat(getComputedStyle(document.getElementById('qrcode')).fontSize), supported: typeof BarcodeDetector !== 'undefined' } });
    const shot = await p.locator('#qrbox canvas').screenshot({ path: `${OUT}/qr-${w}x${h}.png` }); await p.screenshot({ path: `${OUT}/qr-card-${w}x${h}.png` });
    let dec = 'BarcodeDetector not available in this Chrome'; if (box.supported) { dec = await p.evaluate(async (b64) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); const bmp = await createImageBitmap(new Blob([u], { type: 'image/png' })); const d = new BarcodeDetector({ formats: ['qr_code'] }); const r = await d.detect(bmp); return r.length ? 'DECODED: ' + r[0].rawValue.slice(0, 80) : 'NOT decoded'; }, shot.toString('base64')); }
    console.log(`${w}x${h}`, JSON.stringify(box), dec); if (/NOT/.test(dec)) bad++;
  } catch (e) { console.log(w, 'ERR', String(e.message).slice(0, 120)); bad++; } await ctx.close(); }
await b.close(); srv.close(); console.log(bad ? 'QR READ INCOMPLETE' : 'QR READ DONE'); process.exit(0);
