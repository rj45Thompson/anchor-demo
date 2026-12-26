// A picture of a floor a few seconds into play, both formats: node severance/tests/stills.browser.mjs <folder> <base url> <floor> [seconds]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0]);
const out = process.argv[2], base = process.argv[3] || 'http://127.0.0.1:8895/severance/', floor = process.argv[4] || '1', secs = +(process.argv[5] || 14);
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
for (const [W, H] of [[844, 390], [390, 844]]) {
  const p = await (await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true })).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));
  await p.goto(base + `?dev&go=${floor}`); await p.waitForFunction(() => window.__sev?.loaded, null, { timeout: 90000 }); await p.waitForSelector('#warn-go', { state: 'visible', timeout: 30000 });
  await p.click('#warn-go'); await p.waitForTimeout(800); for (let i = 0; i < 4; i++) { if (await p.locator('#how-skip').isVisible().catch(() => false)) { await p.click('#how-skip'); await p.waitForTimeout(500); } }
  await p.waitForFunction(() => window.__sev.game, null, { timeout: 20000 }); await p.waitForTimeout(secs * 1000);
  await p.screenshot({ path: `${out}/floor${floor}-${W}x${H}.png` }); console.log(`floor ${floor} ${W}x${H}: errors ${errs.join('|') || 'none'}`); await p.close();
}
await b.close();
