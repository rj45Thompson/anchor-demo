// after a round: one PLAY AGAIN repeats the last way of playing (touch count or camera); the help line shows, takes no touches, and goes after the first move
import { serve, ok, fails, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import fs, { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = ROOT + '/ringroll/tests/out'; fs.mkdirSync(OUT, { recursive: true });
const srv = await serve([['/', ROOT + '/']]), BASE = 'http://127.0.0.1:' + srv.address().port;
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
const cdp = await c.newCDPSession(p), T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
const drag = async (dy) => { await T('touchStart', 195, 760); for (let i = 1; i <= 6; i++) { await T('touchMove', 195, 760 - dy * i / 6); await sleep(16); } await T('touchEnd'); };
const vis = (s) => p.evaluate((q) => { const e = document.querySelector(q); return !!e && e.getClientRects().length > 0; }, s), txt = (s) => p.evaluate((q) => document.querySelector(q)?.textContent, s);
const wait = (f, a, ms = 40000) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);
for (const [g, hook, dy] of [['ringroll', '__ring', 190], ['rimriot', '__rim', 228], ['whomp', '__whomp', 0]]) {
  await p.goto(`${BASE}/${g}/index.html${g === 'whomp' ? '?round=6' : ''}`); await wait((h) => !!window[h] || !!document.querySelector('#cnt'), hook); await sleep(1500);
  ok(!(await vis('#again')) && !(await vis('#helpline')), g + ': title screen has no PLAY AGAIN and no help line');
  await p.evaluate(() => document.getElementById('tmore')?.offsetWidth && document.getElementById('tmore').click()); await p.tap('#cnt [data-n="2"]'); await sleep(3200);
  ok(await vis('#helpline'), g + ': help line shows', await txt('#helpline')); await p.screenshot({ path: `${OUT}/help-${g}.png` });
  ok(await p.evaluate(() => { const r = document.getElementById('helpline').getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.id !== 'helpline'; }), g + ': help line never takes a touch');
  if (g === 'whomp') { for (let i = 0; i < 40 && await vis('#helpline'); i++) { const h = await p.evaluate(() => { const w = window.__whomp, L = w.lanes[0], k = Object.keys(L.holes).find((k) => L.holes[k] && !L.holes[k].hit); return k === undefined ? null : w.holeXY(0, +k); }); if (h) { await T('touchStart', h.x, h.y); await T('touchEnd'); } await sleep(120); } }
  else await drag(dy / 2);
  await sleep(400); ok(!(await vis('#helpline')), g + ': help line gone after the first move');
  if (g !== 'whomp') await p.evaluate((h) => { for (const L of window[h].lanes) { L.left = 0; L.balls && (L.balls.length = 0); L.over = true; } }, hook);
  ok(await wait(() => !document.getElementById('menu').hidden, null), g + ': round ends');
  await sleep(300); await p.screenshot({ path: `${OUT}/again-${g}.png` });
  ok(await vis('#again') && await txt('#again') === 'PLAY AGAIN' && await txt('#cam') === 'WITH CAMERA', g + ': PLAY AGAIN first, camera is the small choice');
  if (g !== 'whomp') ok(await txt('#menu h1') === 'A TIE', g + ': level scores are a tie', await txt('#menu h1'));
  await p.tap('#again'); await sleep(500);
  ok(await p.evaluate((h) => window[h].mode() === 'play' && window[h].lanes.length === 2 && !window.__setup.step, hook), g + ': it repeats touch with the same 2 players');
}
// camera setup with no body in view: step back; Grab Night: move, then drop
await p.goto(`${BASE}/ringroll/index.html?fake=1`); await sleep(1500); await p.evaluate(() => { window.__pose = () => []; }); await p.tap('#cam'); await sleep(700);
if (await p.evaluate(() => window.__setup.step === 'allow')) await p.click('#cs-go'); await sleep(500); if (await p.evaluate(() => window.__setup.step === 'place')) await p.click('#cs-go'); await sleep(500);
ok(await txt('#helpline') === 'STEP BACK UNTIL YOUR HANDS SHOW', 'camera setup: step back line', await txt('#helpline')); ok(await p.evaluate(() => { const e = document.getElementById('helpline'), r = e.getBoundingClientRect(); e.style.pointerEvents = 'auto'; const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e; e.style.pointerEvents = 'none'; return top; }), 'camera setup: the line is on top of the setup screen'); await p.screenshot({ path: OUT + '/help-camera.png' });
await p.evaluate(() => { window.__pose = () => [0.2, 0.4, 0.6, 0.8].map((x) => ({ x, y: 0.42, s: 0.05 })); }); ok(await wait(() => document.getElementById('helpline').textContent === 'HOLD STILL', null, 6000), 'camera setup: hold still line');
await p.goto(`${BASE}/grabnight/index.html`); await sleep(1200); await p.tap('#cnt [data-n="1"]'); const cl = (t) => wait((x) => { const e = document.getElementById('helpline'); return x ? !e.hidden && e.textContent === x : e.hidden; }, t, 30000);
ok(await cl('MOVE THE CLAW OVER A PRIZE'), 'grab night: move line'); await p.screenshot({ path: OUT + '/help-grab.png' });
await p.evaluate(() => { const a = document.getElementById('fr').contentWindow.__claw.api; a.set(a.claw.x + 0.1, a.claw.z); }); ok(await cl('TAP DROP'), 'grab night: drop line');
await p.evaluate(() => document.getElementById('fr').contentWindow.__claw.api.drop()); ok(await cl(null), 'grab night: line gone after the drop');
ok(!errs.length, 'no page errors', errs.join(' | ')); await b.close(); srv.close(); process.exit(fails() ? 1 : 0);
