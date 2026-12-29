// A picture of every creature kind standing in front of the player (seeded randomness), for comparing two builds.
// node severance/tests/kind-pixels.browser.mjs <folder> <base url> <kinds, comma separated>
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0]);
const out = process.argv[2], base = process.argv[3], kinds = (process.argv[4] || 'flayed').split(',');
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
for (const kind of kinds) {
  const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 100)));
  await p.addInitScript(() => { let a = 1234; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; });
  await p.goto(base + `?dev&go=1&enter=face&kind=${kind}`); await p.waitForFunction(() => window.__sev?.loaded, null, { timeout: 90000 }); await p.waitForSelector('#warn-go', { state: 'visible', timeout: 30000 });
  await p.click('#warn-go'); await p.waitForTimeout(800); for (let i = 0; i < 4; i++) { if (await p.locator('#how-skip').isVisible().catch(() => false)) { await p.click('#how-skip'); await p.waitForTimeout(500); } }
  await p.waitForFunction(() => window.__sev.game, null, { timeout: 20000 });
  await p.waitForFunction(() => window.__sev.visibleAt !== undefined ? !!window.__sev.visibleAt && !document.getElementById('warmcover') : true, null, { timeout: 60000 }).catch(() => {});
  const st = await p.waitForFunction(() => { const g = window.__sev.game, m = g && g.monsters[0]; return !!m && m.state === 'staring' && window.__sev.views.size > 0; }, null, { timeout: 25000 }).then(() => 'staring', () => 'never staring');
  await p.waitForTimeout(600); await p.evaluate(() => { window.__sev.setPause(true); window.__sev.show(null); });   /* frozen, with the pause menu taken off the picture */ await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${kind}.png` }); console.log(`${kind}: ${st}, errors ${errs.join('|') || 'none'}`); await p.close();
}
await b.close();
