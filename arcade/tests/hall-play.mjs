// hoops, skee and whack in the hall, played with real touch: a flick scores or misses, a tap bonks, no errors   node arcade/tests/hall-play.mjs hoops skee whack
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import fs, { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = ROOT + '/arcade/tests/out'; fs.mkdirSync(OUT, { recursive: true });
const srv = await serve([['/', ROOT + '/']]), b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', m, x === undefined ? '' : JSON.stringify(x)); };
for (const g of process.argv.slice(2)) for (const [w, h] of [[844, 390], [390, 844]]) { const cx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), p = await cx.newPage(), errs = [], cdp = await cx.newCDPSession(p); p.on('pageerror', (e) => errs.push(String(e).slice(0, 300)));
  await p.goto(`http://127.0.0.1:${srv.address().port}/arcade/play3d/${g}/index.html?seed=5`); await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 50000 }); await sleep(800);
  const T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const flick = async (part) => { const x = w / 2, y = h * 0.86, L = h * part; await T('touchStart', x, y); for (let i = 1; i <= 8; i++) { await T('touchMove', x, y - L * i / 8); await sleep(16); } await T('touchEnd'); };
  if (g === 'whack') { const s = await p.evaluate(() => { const q = document.querySelector('#go').getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }); await T('touchStart', ...s); await T('touchEnd'); let hits = 0; const t0 = Date.now();
    while (Date.now() - t0 < 9000 && hits < 3) { const q = await p.evaluate(() => { const i = __game.holes.findIndex((k) => k.up && k.k > 0.6 && !k.hit); return { i, s: __game.score, st: __game.state }; }); if (q.i >= 0) { const [x, y] = [[0.36, 0.55], [0.5, 0.55], [0.64, 0.55]][q.i % 3]; void x; void y; const n = q.s; for (let yy = 0.3; yy < 0.95; yy += 0.05) { await T('touchStart', w * (0.5 + (q.i % 3 - 1) * (w > h ? 0.09 : 0.27)), h * yy); await T('touchEnd'); if (await p.evaluate((m) => __game.score > m, n)) { hits++; break; } } } await sleep(60); }
    ok(hits >= 2, `${g} ${w}x${h}: START and taps bonk moles`, { hits, score: await p.evaluate(() => __game.score) }); }
  else { const part = g === 'hoops' ? 0.73 * (h > w ? 0.28 : 0.5) : 0.72 * 0.5; let score = 0; for (let i = 0; i < 4 && !score; i++) { await flick(part); await sleep(g === 'hoops' ? 2600 : 4200); score = await p.evaluate(() => __game.score); } ok(score > 0, `${g} ${w}x${h}: a straight flick scores`, { score }); }
  ok(!errs.length, `${g} ${w}x${h}: no page errors`, errs); await cx.close(); }
await b.close(); srv.close(); process.exit(bad ? 1 : 0);
