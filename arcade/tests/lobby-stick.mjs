// the hall's walking stick never stays pushed: window loses focus, hidden tab, page left; the walker stands still again   node arcade/tests/lobby-stick.mjs [old lobby.js: shows the fault]
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import fs, { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), srv = await serve([['/', ROOT + '/']]), b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }); let bad = 0;
const ok = (c, m) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', m); };
for (const [w, h] of [[844, 390], [390, 844]]) { const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  if (process.argv[2]) await p.route('**/arcade/lobby.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(process.argv[2], 'utf8') }));
  await p.goto(`http://127.0.0.1:${srv.address().port}/arcade/?offline`); await p.waitForFunction(() => window.__arcade && __arcade.hall && __arcade.hall.ready && __arcade.lobby.me && __arcade.lobby.me.hero, null, { timeout: 60000 }); await sleep(800);
  const d = await c.newCDPSession(p), box = await p.locator('#lStick').boundingBox(), X = box.x + box.width / 2, Y = box.y + box.height / 2, touch = (type, pts) => d.send('Input.dispatchTouchEvent', { type, touchPoints: pts }), pushed = async () => { await sleep(120); return p.evaluate(() => document.querySelector('#lStick i').style.transform !== ''); };
  await p.evaluate(() => { window.__ups = []; for (const k of ['pointerdown', 'pointerup', 'pointercancel']) addEventListener(k, (e) => __ups.push({ k: k.slice(7), n: e.pointerId }), true); });
  const still = async () => { await sleep(250); const at = () => p.evaluate(() => [__arcade.lobby.me.x, __arcade.lobby.me.z]), a = await at(); await sleep(350); const b2 = await at(); return Math.hypot(a[0] - b2[0], a[1] - b2[1]) < 0.02; };
  const push = async () => { await touch('touchStart', [{ x: X, y: Y, id: 1 }]); await touch('touchMove', [{ x: X + 30, y: Y, id: 1 }]); return pushed(); }, end = () => touch('touchEnd', []).catch(() => {}), t = `${w}x${h}: `;
  ok(await push(), t + 'the stick follows the finger'); await end(); ok(!await pushed(), t + 'lifting releases it');
  await push(); await p.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); ok(!await pushed() && await still(), t + 'hidden tab releases it and the walker stands'); await p.evaluate(() => { delete document.hidden; }); await end();
  await push(); await p.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide'))); ok(!await pushed(), t + 'leaving the page releases it'); await end();
  await push(); await p.evaluate(() => dispatchEvent(new Event('blur'))); ok(!await pushed() && await still(), t + 'an app switch releases it and the walker stands'); await end();
  ok(await push(), t + 'and it works again afterwards'); await end(); ok(!errs.length, t + 'no page errors ' + errs.join()); await c.close(); }
process.exit(bad ? 1 : 0);
