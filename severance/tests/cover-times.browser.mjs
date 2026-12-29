// How long the cover is up at each floor start, in one visit, for a player who reads the cards (A) and one who taps through (B), and how fast the title answers a tap while the warm-up runs.
// node severance/tests/cover-times.browser.mjs <A|B> <base url> [readSeconds]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0]);
const scen = process.argv[2] || 'A', base = process.argv[3] || 'http://127.0.0.1:8897/severance/', read = +(process.argv[4] || 10);
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));
await p.goto(base + '?dev'); await p.waitForFunction(() => window.__sev && window.__sev.ready, null, { timeout: 90000 }); const readyAt = await p.evaluate(() => performance.now());
await p.evaluate(() => { window.__lat = []; window.__fr = []; let l = performance.now(); addEventListener('pointerdown', (e) => window.__lat.push([+performance.now().toFixed(0), +(performance.now() - e.timeStamp).toFixed(0)]), true); const f = (t) => { window.__fr.push([+(t - l).toFixed(0), t]); l = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
const btn = p.waitForFunction(() => !document.getElementById('play-swipe').disabled, null, { timeout: 90000 }).then(() => p.evaluate(() => +performance.now().toFixed(0)));
if (scen === 'A') { // the title stands still for a while, and the player pokes at it
  for (let i = 0; i < 14; i++) { await p.waitForTimeout(700); await p.mouse.click(20, 20); }
}
const btnAt = await btn, lat1 = await p.evaluate(() => window.__lat.slice()), fr1 = await p.evaluate(() => Math.max(...window.__fr.map((x) => x[0])));
console.log(`the page is up at ${(readyAt / 1000).toFixed(1)} s, the buttons turn on at ${(btnAt / 1000).toFixed(1)} s`);
const after = lat1.filter((x) => x[0] > btnAt).map((x) => x[1]), before = lat1.filter((x) => x[0] <= btnAt).map((x) => x[1]);
console.log(`title taps: ${before.length} while the buttons say Loading (slowest answer ${before.length ? Math.max(...before) : '-'} ms), ${after.length} after they turned on (slowest answer ${after.length ? Math.max(...after) : '-'} ms);`);
console.log(`title: ${lat1.length} taps, slowest answer ${lat1.length ? Math.max(...lat1.map((x) => x[1])) : '-'} ms, longest frame ${fr1} ms, programs ${await p.evaluate(() => window.__sev.renderer.info.programs.length)}, loaded ${await p.evaluate(() => !!window.__sev.loaded)}`);
for (const floor of [1, 2, 3]) {
  await p.evaluate((f) => { window.__sev.params.set('floor', String(f)); if (window.__sev.game) window.__sev.toTitle(); window.__sev.visibleAt = 0; }, floor);
  await p.waitForSelector('#play-swipe', { state: 'visible', timeout: 20000 });
  const t0 = await p.evaluate(() => performance.now());
  await p.click('#play-swipe'); await p.waitForSelector('#warn-go', { state: 'visible', timeout: 20000 });
  if (scen === 'A') await p.waitForTimeout(read * 1000);
  await p.click('#warn-go'); await p.waitForTimeout(500);
  for (let i = 0; i < 4; i++) { if (await p.locator('#how-skip').isVisible().catch(() => false)) { if (scen === 'A') await p.waitForTimeout(1500); await p.click('#how-skip'); await p.waitForTimeout(300); } }
  await p.waitForFunction(() => window.__sev.game && window.__sev.visibleAt && !document.getElementById('warmcover'), null, { timeout: 60000 });
  const r = await p.evaluate((t0) => ({ cover: window.__sev.gateMs, tapToVisible: Math.round(window.__sev.visibleAt - t0), progs: window.__sev.renderer.info.programs.length }), t0);
  console.log(`floor ${floor} (${scen}): cover up ${r.cover} ms; from the first tap to the floor visible ${r.tapToVisible} ms; programs ${r.progs}`);
}
const lat = (await p.evaluate(() => window.__lat.slice())).map((x) => x[1]); console.log(`all taps: ${lat.length}, slowest answer ${Math.max(...lat)} ms; errors ${errs.join('|') || 'none'}`);
await b.close();
