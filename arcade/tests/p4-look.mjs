// phase 4 stills: node arcade/tests/p4-look.mjs spot[,spot..] [prefix] [outdir]   spots: start | name below | x:z. Both formats (844x390, 390x844). Warms an area by teleporting there first.
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import fs, { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), PRE = process.argv[3] || 'p4a-', OUT = process.argv[4] || 'C:/Users/r_jay/.claude/games-polish/shots/lobby-big'; fs.mkdirSync(OUT, { recursive: true });
const SPOTS = JSON.parse(process.env.SPOTS || '{}');
const want = (process.argv[2] || 'start').split(',');
const srv = await serve([['/', ROOT + '/']]), b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
for (const [nm, w, h] of [['844x390', 844, 390], ['390x844', 390, 844]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage();
  p.on('pageerror', (e) => console.log('PAGEERR', String(e).slice(0, 300))); p.on('console', (m) => { if (m.type() === 'error') console.log('console.error', m.text().slice(0, 300)); });
  await p.addInitScript(() => { const C = { d: 0, t: 0 }; window.__gl = C; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const o = WebGL2RenderingContext.prototype[k]; WebGL2RenderingContext.prototype[k] = function (...a) { C.d++; const n = a[k.includes('Elements') ? 1 : 2] || 0; C.t += (k.includes('Instanced') ? a[a.length - 1] : 1) * n / 3; return o.apply(this, a); }; } });
  await p.goto(`http://127.0.0.1:${srv.address().port}/arcade/index.html?offline=1`);
  await p.waitForFunction(() => window.__arcade && window.__arcade.lobby && window.__sbfLobby, null, { timeout: 90000 }).catch(() => console.log('lobby not up'));
  await sleep(3000);
  for (const s of want) {
    if (s !== 'start') { const [x, z] = SPOTS[s] || s.split(':').map(Number); await p.evaluate(([x, z]) => window.__sbfLobby.teleport(x, z), [x, z]); await sleep(4000); await p.evaluate(([x, z]) => window.__sbfLobby.teleport(x, z), [x, z]); await sleep(2500); }
    await p.waitForFunction(() => (window.__camPics || []).every((im) => !im.src || (im.complete && im.naturalWidth)), null, { timeout: 20000 }).catch(() => console.log('a machine picture did not load')); await sleep(400);
    const f = `${OUT}/${PRE}${s.replace(':', '_')}-${nm}.png`; await p.screenshot({ path: f, timeout: 90000 }); console.log('shot', f);
    if (process.env.MENU) { await p.locator('#hubGames').tap(); await sleep(1200); const f2 = `${OUT}/${PRE}findagame-${nm}.png`; await p.screenshot({ path: f2 }); console.log('shot', f2); }
    const r = await p.evaluate(() => new Promise((res) => { __gl.d = __gl.t = 0; let k = 0; const t0 = performance.now(), f = () => { if (++k < 60) requestAnimationFrame(f); else res({ calls: Math.round(__gl.d / 60), tris: Math.round(__gl.t / 60 / 1000) + 'k', fps: Math.round(60000 / (performance.now() - t0)) }); }; requestAnimationFrame(f); }));
    console.log(nm, s, JSON.stringify(r));
  }
}
await b.close(); srv.close();
