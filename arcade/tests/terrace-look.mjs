// the beach terrace: stills at 844x390 and 390x844 at a few spots, plus fps and draw calls.   node arcade/tests/terrace-look.mjs [spot,spot..] [outdir]
const NT = !!process.env.NOTERR;
// spots: x,z of the walker in the lobby's frame, or a name below. Stills: <out>/<name>-l.png (landscape) and -p.png (portrait)
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import fs, { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = process.argv[3] || 'C:/Users/r_jay/.claude/games-polish/shots/lobby-big'; fs.mkdirSync(OUT, { recursive: true });
const SPOTS = { door: [34, 1.5], pool: [48, 6], poolside: [58, 14], dune: [76, 12], both: [57, 13], top: [72, 11.5], in: [38, 3], cab: [51.2, 4.5], sand: [45, 4] };
const want = (process.argv[2] || 'pool,poolside,top').split(',');
const srv = await serve([['/', ROOT + '/']]), b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
for (const [nm, w, h] of [['l', 844, 390], ['p', 390, 844]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage();
  p.on('pageerror', (e) => console.log('PAGEERR', String(e).slice(0, 300))); p.on('console', (m) => { if (m.type() === 'error') console.log('console.error', m.text().slice(0, 300)); });
  await p.addInitScript(() => { const C = { d: 0, t: 0 }; window.__gl = C; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const o = WebGL2RenderingContext.prototype[k]; WebGL2RenderingContext.prototype[k] = function (...a) { C.d++; const n = a[k.includes('Elements') ? 1 : 2] || 0; C.t += (k.includes('Instanced') ? a[a.length - 1] : 1) * n / 3; return o.apply(this, a); }; } });
  await p.goto(`http://127.0.0.1:${srv.address().port}/arcade/index.html?offline=1&at=slide${NT ? '&noterrace' : ''}`);
  await p.waitForFunction((arg) => window.__arcade && window.__arcade.lobby && (arg ? window.__arcade.lobby.hall : window.__arcade.lobby.hall?.terrace), NT, { timeout: 90000 }).catch(() => console.log('terrace not up'));
  await sleep(1500);
  for (const s of want) {
    const [x, z] = SPOTS[s] || s.split(':').map(Number);
    await p.evaluate(([x, z]) => { const l = window.__sbfLobby; l.teleport(x, z); }, [x, z]); await sleep(1800);
    console.log('shot', s); await p.screenshot({ path: `${OUT}/${s.replace(':', '_')}-${nm}.png`, timeout: 90000 });
    const r = await p.evaluate(() => new Promise((res) => { __gl.d = __gl.t = 0; let k = 0; const t0 = performance.now(), f = () => { if (++k < 90) requestAnimationFrame(f); else res({ calls: Math.round(__gl.d / 90), tris: Math.round(__gl.t / 90 / 1000) + 'k', fps: Math.round(90000 / (performance.now() - t0)) }); }; requestAnimationFrame(f); }));
    console.log(nm, s, JSON.stringify(r));
  }
  if (process.env.RIDE) { await p.evaluate(() => window.__sbfLobby.teleport(77.7, 2.6)); await sleep(800); await p.evaluate(() => window.__sbfLobby.ride());
    for (const [k, ms] of [['ride1', 900], ['ride2', 1100], ['ride3', 900]]) { await sleep(ms); await p.screenshot({ path: `${OUT}/${k}-${nm}.png` }); } }
}
await b.close(); srv.close();
