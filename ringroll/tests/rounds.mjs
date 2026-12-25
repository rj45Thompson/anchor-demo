// three solo rounds of each camera game by real CDP touch (no bots, no fake poses): Ring Roll, Rim Riot, Whomp Hollow. Prints per-round scores.
import { serve, ok, fails, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path'; import fs from 'node:fs';
const PWC = globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0];
const { chromium } = await import(pathToFileURL(PWC + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = ROOT + '/ringroll/tests/out'; fs.mkdirSync(OUT, { recursive: true });
let BASE = process.env.BASE, srv; if (!BASE) { srv = await serve([['/', ROOT + '/']]); BASE = 'http://127.0.0.1:' + srv.address().port; }
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
for (const [game, hook] of [['ringroll', '__ring'], ['rimriot', '__rim'], ['whomp', '__whomp']].filter(([g]) => !process.env.ONLY || process.env.ONLY === g)) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const p = await c.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  const cdp = await c.newCDPSession(p);
  const touch = async (pts) => { const [a, ...rest] = pts; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a[0], y: a[1], id: 1 }] }); for (const q of rest) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: q[0], y: q[1], id: 1 }] }); await sleep(16); } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const drag = (x0, y0, x1, y1) => touch(Array.from({ length: 9 }, (_, k) => [x0 + (x1 - x0) * k / 8, y0 + (y1 - y0) * k / 8]));
  await p.goto(`${BASE}/${game}/index.html`); await sleep(1500);
  const scores = [];
  for (let rd = 0; rd < 3; rd++) {
    await p.click(await p.locator('#touch1').isVisible() ? '#touch1' : '#cnt [data-n="1"]'); await sleep(900);
    const t0 = Date.now(); let k = 0;
    while (Date.now() - t0 < 60000 && (await p.evaluate((h) => window[h].mode(), hook)) === 'play') {
      if (game === 'whomp') { const hq = await p.evaluate(() => { const w = window.__whomp, c = w.cells()[0], hp = []; for (let j = 0; j < 6; j++) { const q = w.holeXY(0, j); hp.push([q.x + c.x, q.y + c.y]); } return hp; }); const q = hq[k++ % 6]; await touch([[q[0], q[1] - 20], [q[0], q[1]]]); await sleep(120); }
      else { const j = (k++ * 37) % 60 - 30, x = 195 + j; await drag(x, 800, x + (game === 'rimriot' ? j / 3 : j), game === 'rimriot' ? 800 - 228 - j / 2 : 800 - 190 - j); await sleep(game === 'rimriot' ? 1700 : 1500); }
    }
    const s = await p.evaluate((h) => window[h].lanes[0].score ?? window[h].lanes[0].pts, hook); scores.push(s);
    if (rd === 0) await p.screenshot({ path: `${OUT}/${game}-r1-end.png` });
    await sleep(500);
  }
  console.log(game, 'round scores', JSON.stringify(scores));
  ok(scores.every((s) => s > 0), `${game}: three touch rounds each finish and score`, JSON.stringify(scores));
  ok(errs.length === 0, `${game}: no page errors`, errs.join('|'));
  await c.close();
}
await b.close(); srv?.close(); process.exit(fails() ? 1 : 0);
