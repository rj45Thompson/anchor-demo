// headless phone test: Grab Night turn-taking around the lobby's claw machine, 4 players, no bots in the game itself (the test only presses DROP for each turn).
import { serve, ok, fails, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path'; import fs from 'node:fs';
const PWC = globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0];
const { chromium } = await import(pathToFileURL(PWC + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = process.argv[2] || ROOT + '/grabnight/tests/out'; fs.mkdirSync(OUT, { recursive: true });
const srv = await serve([['/', ROOT + '/']]), port = srv.address().port, BASE = process.env.BASE || 'http://127.0.0.1:' + port;
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
await c.addInitScript(() => { try { localStorage.setItem('anchor-claw-free-v1', '1'); } catch (e) {} });   // no free tokens: every grab is a free grab, so a try is quick
const p = await c.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
await p.goto(`${BASE}/grabnight/index.html`); await sleep(1500);
await p.screenshot({ path: OUT + '/menu.png' });
await p.click('#cnt [data-n="4"]'); await sleep(500);
ok(await p.evaluate(() => window.__turns.n) === 4, 'four players start');
ok(await p.waitForFunction(() => document.getElementById('fr').contentWindow.__claw?.api, null, { timeout: 40000 }).then(() => true, () => false), 'the claw machine loads in the frame');
await sleep(800); await p.screenshot({ path: OUT + '/turn1.png' });
const order = [];
for (let k = 0; k < 12; k++) {
  const cur = await p.evaluate(() => window.__turns.cur); order.push(cur);
  await p.evaluate(() => document.getElementById('fr').contentWindow.__claw.api.drop());
  const was = await p.evaluate(() => window.__turns.cur + ':' + window.__turns.grab);
  const moved = await p.waitForFunction((w) => window.__turns.over || window.__turns.cur + ':' + window.__turns.grab !== w, was, { timeout: 30000 }).then(() => true, () => false);
  if (!moved) { ok(false, 'turn ' + k + ' ended'); break; }
  if (k === 5) await p.screenshot({ path: OUT + '/mid.png' });
  if (await p.evaluate(() => window.__turns.over)) break;
}
ok(order.join('') === '012301230123', 'turns rotate P1..P4, three grabs each', order.join(''));
ok(await p.waitForFunction(() => !document.getElementById('res').hidden, null, { timeout: 8000 }).then(() => true, () => false), 'results screen after the last grab');
await p.screenshot({ path: OUT + '/results.png' });
await p.click('#chg'); await p.click('#cnt [data-n="1"]'); await sleep(500);
ok(await p.evaluate(() => window.__turns.n + ':' + window.__turns.per) === '1:5', 'solo: one player, five grabs, no bots');
ok(errs.length === 0, 'no page errors', errs.join(' | '));
await b.close(); srv.close(); process.exit(fails() ? 1 : 0);
