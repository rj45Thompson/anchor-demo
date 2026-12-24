// HOOPS: natural swipes score: short, long and slanted, by real touch, both formats; stills   node arcade/tests/hoops-swipes.mjs
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import fs, { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = ROOT + '/arcade/tests/out'; fs.mkdirSync(OUT, { recursive: true });
const srv = await serve([['/', ROOT + '/']]), b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }); let bad = 0;
for (const [w, h, list] of [[390, 844, [[175, 0], [260, 0], [380, 0], [430, 0], [250, .1], [320, -.2]]], [844, 390, [[140, 0], [200, 0], [270, 0], [200, .1], [250, -.2]]]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1.5 }), p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await p.goto(`http://127.0.0.1:${srv.address().port}/arcade/play3d/hoops/index.html`); await p.waitForFunction(() => window.__game && !document.querySelector('#loading:not(.off):not([hidden])') || document.body.classList.contains('ready'), null, { timeout: 60000 }); await sleep(5000); await p.screenshot({ path: `${OUT}/hoops-${w}.png`, timeout: 60000 });
  const cdp = await c.newCDPSession(p), t = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  for (const [len, lean] of list) { const s0 = await p.evaluate(() => __game.score), x = w / 2 + 40, y = h - 60; await t('touchStart', x, y); for (let i = 1; i <= 8; i++) { await t('touchMove', x + len * lean * i / 8, y - len * i / 8); await sleep(16); } await t('touchEnd'); await sleep(2700); const s1 = await p.evaluate(() => __game.score), ok = s1 > s0; if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', `${w}x${h} swipe ${len} px, lean ${lean}: scores`, s0, s1); }
  const arrow = await p.evaluate(() => [...document.querySelectorAll('#fsTab,#fsBack')].filter((e) => getComputedStyle(e).display !== 'none').map((e) => { const r = e.getBoundingClientRect(); return [e.id, Math.round(r.left), Math.round(r.top)]; })); const okA = arrow.length && arrow.every((a) => a[1] < 20 && a[2] < 40); if (!okA) bad++; console.log(okA ? 'PASS' : 'FAIL', `${w}x${h}: back arrow top left`, JSON.stringify(arrow));
  if (errs.length) bad++; console.log(errs.length ? 'FAIL' : 'PASS', 'no page errors', JSON.stringify(errs)); await c.close();
}
process.exit(bad ? 1 : 0);
