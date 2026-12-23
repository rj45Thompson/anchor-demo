// the skill grab inside Grab Night: tokens in the wallet -> mash -> wheel -> a locked grip wins a prize that is credited to the player.
import { serve, ok, fails, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import { globSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const PWC = globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0];
const { chromium } = await import(pathToFileURL(PWC + '/index.mjs').href);
import path from 'node:path'; const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = ROOT + '/grabnight/tests/out';
import fs from 'node:fs'; fs.mkdirSync(OUT, { recursive: true });
let BASE = process.env.BASE, srv; if (!BASE) { srv = await serve([['/', ROOT + '/']]); BASE = 'http://localhost:' + srv.address().port; }
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
const p = await c.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
await p.goto(`${BASE}/grabnight/index.html`); await sleep(1200);
await p.evaluate(() => localStorage.setItem('anchor-arcade-tokens-v1', JSON.stringify({ n: 5 })));
await p.click('#cnt [data-n="1"]'); await sleep(500); await p.waitForFunction(() => document.getElementById('cin').hidden, null, { timeout: 30000 });
await p.waitForFunction(() => document.getElementById('fr').contentWindow.__claw?.api, null, { timeout: 40000 });
const F = (fn, a) => p.evaluate(`(${fn})(${JSON.stringify(a ?? null)})`);
const frame = () => p.frames().find((f) => /claw/.test(f.url()));
const fr = frame();
const info = await fr.evaluate(() => ({ tok: localStorage.getItem('anchor-arcade-tokens-v1'), free: localStorage.getItem('anchor-claw-free-v1') }));
console.log('wallet', JSON.stringify(info));
let wins = 0, tries = 0;
for (let k = 0; k < 4 && wins < 1; k++) {
  tries++;
  await fr.evaluate(() => { const a = window.__claw.api, pr = a.prizes.slice().sort((x, y) => y.b.position.y - x.b.position.y)[0]; a.set(pr.b.position.x, pr.b.position.z); });
  await sleep(700);
  await fr.evaluate(() => window.__claw.api.drop());
  const gotMash = await fr.waitForFunction(() => window.__claw.state === 'mash', null, { timeout: 20000 }).then(() => true, () => false);
  if (k === 0) ok(gotMash, 'with tokens the grab opens the mash meter');
  if (!gotMash) continue;
  if (k === 0) await p.screenshot({ path: OUT + '/skill-mash.png' });
  const t0 = Date.now();
  while (Date.now() - t0 < 6000 && (await fr.evaluate(() => window.__claw.state)) === 'mash') { await fr.evaluate(() => window.__claw.api.act()); await sleep(110); }
  const inWheel = await fr.evaluate(() => window.__claw.state) === 'wheel';
  if (k === 0) ok(inWheel, 'mashing fills the meter and the wheel starts');
  if (!inWheel) continue;
  await fr.waitForFunction(() => window.__claw.api.sk.armed, null, { timeout: 4000 });
  if (k === 0) await p.screenshot({ path: OUT + '/skill-wheel.png' });
  await fr.waitForFunction(() => { const s = window.__claw.api.sk; const d = Math.abs(((s.needle - s.zone.center) % 1 + 1) % 1); return Math.min(d, 1 - d) < s.zone.width / 2 - 0.02 || window.__claw.state !== 'wheel'; }, null, { polling: 'raf', timeout: 8000 });
  await fr.evaluate(() => window.__claw.api.act());
  const res = await fr.waitForFunction(() => ['close', 'result'].includes(window.__claw.state), null, { timeout: 5000 }).then(() => true, () => false);
  if (k === 0) await p.screenshot({ path: OUT + '/skill-result.png' });
  const before = await p.evaluate(() => window.__turns.score.join(','));
  await p.waitForFunction((w) => window.__turns.score.join(',') !== w || window.__turns.over, before, { timeout: 40000 }).then(() => {}, () => {});
  const sc = await p.evaluate(() => window.__turns.score.reduce((a, x) => a + x, 0)); if (sc > wins) wins = sc;
  await sleep(800);
}
ok(wins >= 1, 'a locked skill grab wins a prize and Grab Night credits it', 'tries ' + tries + ' wins ' + wins);
ok(errs.length === 0, 'no page errors', errs.join(' | '));
await b.close(); srv?.close(); process.exit(fails() ? 1 : 0);
