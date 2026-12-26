// node tally_stills.mjs <root> <outdir>: sets scores in Whack, Coin Rain, Odd One Out and photographs the piles beside the fruits, both formats
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import('file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs');
const [,, ROOT, OUT, wait, ...games] = process.argv;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
const LIVE = /^https?:/.test(ROOT);
const srv = LIVE ? { address: () => ({ port: 0 }), close() {} } : http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); }).listen(0);
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now();
let bad = 0;
for (const g of (process.env.G || 'whack,coinrain,oddone').split(',')) for (const [w, h] of [[390, 844], [844, 390]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  try { await p.goto(`http://127.0.0.1:${srv.address().port}/party/?game=${g}&cpu=1&oven=1`, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__party && window.__party.mode === 'card', null, { timeout: 90000 }); await p.evaluate(() => window.__party.skip());
    await p.waitForFunction(() => window.__party.core && window.__party.mode === 'play' && window.__party.core.t > 2, null, { timeout: 90000 });
    await p.evaluate(() => { const c = window.__party.core; window.__party.core.step = () => {}; [14, 6, 22, 3].forEach((v, i) => { c.score[i] = v; }); }); await p.waitForTimeout(1500);
    const n = await p.evaluate(() => { const v = window.__party.view; return v.tl ? v.tl.seats.map((s) => s && s.n) : null; }); await p.screenshot({ path: `${OUT}/tally-${g}-${w}x${h}.png` });
    console.log(g.padEnd(9), `${w}x${h}`, 'pieces per seat', JSON.stringify(n), errs.length ? 'ERRORS ' + errs[0] : 'no errors'); if (errs.length || !n) bad++;
  } catch (e) { console.log(g, w, 'ERR', String(e.message).slice(0, 100)); bad++; }
  await ctx.close(); }
await b.close(); srv.close(); console.log(bad ? 'TALLY STILLS FAILED' : 'TALLY STILLS DONE'); process.exit(bad ? 1 : 0);
