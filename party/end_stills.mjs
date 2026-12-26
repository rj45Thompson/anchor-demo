// node end_stills.mjs <root> <outdir>: forces the end of a round and takes frames of the 1.2 s TIME! (crown, stars, tumble) in four rounds, both formats; balance upright is also recorded as a video
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import('file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs');
const [,, ROOT, OUT, wait, ...games] = process.argv;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
const LIVE = /^https?:/.test(ROOT);
const srv = LIVE ? { address: () => ({ port: 0 }), close() {} } : http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); }).listen(0);
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now();
const GAMES = (process.env.G || 'balance,whack,sprint,maths').split(','); let bad = 0;
for (const g of GAMES) for (const [w, h] of [[390, 844], [844, 390]]) {
  const rec = g === 'balance' && w === 390; const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, ...(rec ? { recordVideo: { dir: `${OUT}/video`, size: { width: w, height: h } } } : {}) }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  try { await p.goto(`http://127.0.0.1:${srv.address().port}/party/?game=${g}&cpu=1&oven=1`, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__party && window.__party.mode === 'card', null, { timeout: 90000 }); await p.evaluate(() => window.__party.skip());
    await p.waitForFunction(() => window.__party.core && window.__party.mode === 'play' && window.__party.core.t > 4, null, { timeout: 90000 });
    await p.evaluate(() => { const c = window.__party.core; c.score[0] = Math.max(...c.score) + 1; if (c.out) c.out[0] = true; }); await p.waitForTimeout(900); await p.evaluate(() => { window.__party.core.done = true; });   // the leader of Balance has already fallen off
    for (let k = 0; k < 9; k++) { await p.screenshot({ path: `${OUT}/end-${g}-${w}x${h}-${k}.png` }); await p.waitForTimeout(110); if (await p.evaluate(() => window.__party.mode !== 'over')) break; }
    const n = await p.evaluate(() => { let c = 0, s = 0; const wk = (o) => { if (o.userData && o.userData.crown) c++; if (o.userData && o.userData.star) s++; (o.children || []).forEach(wk); }; wk(window.__party.S.root); return [c, s, window.__party.mode]; });
    console.log(g.padEnd(8), `${w}x${h}`, 'after TIME!: crowns/stars/mode at the end of the loop', JSON.stringify(n), errs.length ? 'ERRORS ' + errs[0] : 'no errors'); if (errs.length) bad++;
  } catch (e) { console.log(g, w, 'ERR', String(e.message).slice(0, 100)); bad++; }
  await ctx.close(); }
await b.close(); srv.close(); console.log(bad ? 'END STILLS FAILED' : 'END STILLS DONE'); process.exit(bad ? 1 : 0);
