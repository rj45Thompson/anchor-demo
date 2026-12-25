// the claw's stick never stays pushed: hidden tab, page left, a lift only the window sees; a second finger does not release it   node arcade/tests/claw-stick.mjs [old common.js: shows the fault]
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import fs, { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), srv = await serve([['/', ROOT + '/']]), b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }); let bad = 0;
const ok = (c, m) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', m); };
for (const [w, h] of [[844, 390], [390, 844]]) { const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  if (process.argv[2]) await p.route('**/play3d/common.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(process.argv[2], 'utf8') }));
  await p.goto(`http://127.0.0.1:${srv.address().port}/arcade/play3d/claw/index.html`); await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 }); await sleep(800);
  const d = await c.newCDPSession(p), box = await p.locator('#stick').boundingBox(), X = box.x + box.width / 2, Y = box.y + box.height / 2, touch = (type, pts) => d.send('Input.dispatchTouchEvent', { type, touchPoints: pts }), pushed = async () => { await sleep(120); return p.evaluate(() => document.querySelector('#stick i').style.transform !== ''); };
  await p.evaluate(() => { window.__ups = []; for (const k of ['pointerdown', 'pointerup', 'pointercancel']) addEventListener(k, (e) => __ups.push({ k: k.slice(7), n: e.pointerId }), true); });
  const push = async () => { await touch('touchStart', [{ x: X, y: Y, id: 1 }]); await touch('touchMove', [{ x: X + 30, y: Y, id: 1 }]); return pushed(); }, end = () => touch('touchEnd', []).catch(() => {}), t = `${w}x${h}: `;
  ok(await push(), t + 'the stick follows the finger'); await touch('touchStart', [{ x: X + 30, y: Y, id: 1 }, { x: w / 2, y: 60, id: 2 }]); ok(await pushed(), t + 'a second finger elsewhere does not release it'); await p.evaluate(() => dispatchEvent(new PointerEvent('pointerup', { pointerId: __ups.at(-1).n })));
  ok(await p.evaluate(() => { const u = __ups; return u.at(-1).k === 'up' && u.filter((e) => e.k === 'down').length === 2 && u.at(-1).n !== u[0].n; }) && await pushed(), t + 'lifting that second finger does not either (the lift was seen)');
  await end(); ok(!await pushed(), t + 'lifting releases it');
  await push(); await p.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); ok(!await pushed(), t + 'hidden tab releases it'); await p.evaluate(() => { delete document.hidden; }); await end();
  await push(); await p.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide'))); ok(!await pushed(), t + 'leaving the page releases it'); await end();
  await p.evaluate(() => document.querySelector('#stick').addEventListener('pointerdown', (e) => { window.__id = e.pointerId; }, true)); await push(); await p.evaluate(() => dispatchEvent(new PointerEvent('pointerup', { pointerId: __id }))); ok(!await pushed(), t + 'a lift only the window sees releases it'); await end();
  ok(await push(), t + 'and it works again afterwards'); await end(); ok(!errs.length, t + 'no page errors ' + errs.join()); await c.close(); }
process.exit(bad ? 1 : 0);
