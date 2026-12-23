// The first frame after loading can carry a time from before the loading work, so a time step can be negative. A throw or a move right after loading must still count.
// node arcade/tests/first-throw.mjs
import { serve } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import { globSync } from 'node:fs'; import { pathToFileURL, fileURLToPath } from 'node:url';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = fileURLToPath(new URL('../../', import.meta.url)).replaceAll('\\', '/'), srv = await serve([['/', ROOT]]); let bad = 0; const ok = (c, m, x = '') => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', m, x); };
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
for (const [w, h] of [[844, 390], [390, 844]]) { const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage(), err = []; p.on('pageerror', (e) => err.push(String(e).slice(0, 160)));
  await p.addInitScript(() => { const R = window.requestAnimationFrame.bind(window); let done = false; window.requestAnimationFrame = (f) => R((t) => { if (!done && document.body?.classList.contains('ready')) { done = true; window.__late = true; return f(t - 4000); } f(t); }); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/arcade/play3d/hoops/index.html`); await p.waitForFunction(() => window.__late, null, { timeout: 40000 }); await p.waitForTimeout(700);
  await p.evaluate(() => __game.shoot(0.73, 0)); await p.waitForTimeout(2200); const r = await p.evaluate(() => ({ score: __game.score, time: +document.querySelector('#time').textContent }));
  ok(r.score === 2 && r.time < 45, `hoops ${w}x${h}: a throw 0.7 s after loading counts, with a first frame that is 4 s late`, JSON.stringify(r)); ok(!err.length, 'no page errors', err.join()); await p.context().close(); }
await b.close(); srv.close(); process.exit(bad ? 1 : 0);
