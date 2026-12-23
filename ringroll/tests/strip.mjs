// frame strips of the best moment (?demo=hit), with the game clock stepped by hand so no frame is missed. node strip.mjs [ringroll|rimriot] -> tests/out/strip-*.png
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import fs, { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = ROOT + '/ringroll/tests/out'; fs.mkdirSync(OUT, { recursive: true });
const srv = await serve([['/', ROOT + '/']]), BASE = 'http://127.0.0.1:' + srv.address().port, only = process.argv[2];
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
for (const g of ['ringroll', 'rimriot'].filter((x) => !only || x === only)) for (const [nm, w, h] of [['p', 390, 844], ['l', 915, 412]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage(); p.on('pageerror', (e) => console.log('ERROR', g, String(e).slice(0, 300))); p.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', g, m.text().slice(0, 400)));
  p.on('response', (r) => r.status() >= 400 && console.log('HTTP', r.status(), r.url()));
  await p.addInitScript(() => { const q = []; let T = 0; performance.now = () => T; window.requestAnimationFrame = (f) => q.push(f); window.__step = (n, ms = 1000 / 60) => { for (let i = 0; i < n; i++) { T += ms; for (const f of q.splice(0)) f(T); } }; });
  await p.goto(`${BASE}/${g}/index.html?demo=hit`); await p.waitForFunction(() => document.querySelector('#cnt .btn')?.onclick, null, { timeout: 40000, polling: 200 }); await sleep(1500);
  await p.evaluate(() => { window.__step(3); document.querySelector('#cnt [data-n="1"]').click(); window.__step(2); });
  const hit = await p.evaluate((g) => { for (let i = 0; i < 600; i++) { window.__step(1); const L = (window.__ring || window.__rim).lanes[0]; if (g === 'ringroll' ? L.shot?.t > 1.1 : L.balls[0]?.vy < 0 && L.balls[0]?.y < 2.5) return i; } return -1; }, g);
  const shots = []; for (let k = 0; k < 12; k++) { shots.push((await p.screenshot({ type: 'png' })).toString('base64')); await p.evaluate(() => window.__step(6)); }
  const sheet = await (await b.newContext({ viewport: { width: nm === 'p' ? 12 * 195 : 4 * 458, height: nm === 'p' ? 422 : 3 * 206 } })).newPage(); await sheet.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap">${shots.map((s) => `<img src="data:image/png;base64,${s}" style="width:${nm === 'p' ? 195 : 458}px;display:block">`).join('')}`); await sleep(300);
  await sheet.screenshot({ path: `${OUT}/strip-${g}-${nm}.png` }); console.log(g, nm, 'first frame at step', hit); if (g === 'rimriot') { const m = await p.evaluate(() => { const R = window.__rim, U = () => R.crowd[0].rows[1].u.uS.value; window.__step(150); const a = U(); R.shoot(0, 0.3, 0.6); let k = 0; while (U() < 0.9 && k++ < 500) window.__step(1); return { before: a, sunk: U(), steps: k }; });
    console.log(m.before < 0.1 && m.sunk >= 0.9 ? 'PASS' : 'FAIL', 'the crowd sinks on a miss', JSON.stringify(m)); await p.screenshot({ path: `${OUT}/miss-${nm}.png` });
    await p.reload(); await p.waitForFunction(() => document.querySelector('#cnt .btn')?.onclick, null, { timeout: 40000, polling: 200 }); await sleep(900); await p.evaluate(() => { window.__step(3); document.querySelector('#cnt [data-n="4"]').click(); window.__step(8); for (let i = 1; i < 4; i++) window.__rim.shoot(i, 0.9, 0); window.__step(52); }); await p.screenshot({ path: `${OUT}/four-${nm}.png` }); }
  if (g === 'ringroll') { await p.evaluate(() => { let k = 0; while (window.__ring.lanes[0].busy && k++ < 300) window.__step(1); window.__step(45); }); await p.screenshot({ path: `${OUT}/ring-ready-${nm}.png` });
    await p.reload(); await p.waitForFunction(() => document.querySelector('#cnt .btn')?.onclick, null, { timeout: 40000, polling: 200 }); await sleep(900); await p.evaluate(() => window.__step(3)); await p.screenshot({ path: `${OUT}/ring-menu-${nm}.png` }); await p.evaluate(() => { document.querySelector('#cnt [data-n="4"]').click(); window.__step(8); for (let i = 1; i < 4; i++) window.__ring.shoot(i, [0, 0.75, 0.6, 1][i], 0); window.__step(38); }); await p.screenshot({ path: `${OUT}/ring-four-${nm}.png` }); }
  await p.context().close(); await sheet.context().close();
}
await b.close(); srv.close();
