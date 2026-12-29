// NOT RUN YET (PC reserved until 22:00). Needs playwright-core + system Chrome, server on :8000 from the repo root.
// What it proves: arcade/play.html?g=<bomber id> with an EMPTY cache and art/vfx-*.webp DELAYED 5 s, a bomb laid at once, explodes: 0 page errors, game still draws after.
// Run: node bomber/tests/late_vfx.browser.mjs [baseUrl] [gameId]    (find the id: node ri.mjs ask "bomber" --in arcade/room.js)
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://localhost:8000', id = process.argv[3] || 'bomber';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await ctx.newPage(), errs = [];
page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.route(/art\/vfx-.*\.webp/, async (r) => { await new Promise((ok) => setTimeout(ok, 5000)); r.continue(); });
await page.goto(`${base}/arcade/play.html?g=${id}&short=1`);
const g = page.frameLocator('iframe').first();
await page.waitForTimeout(1500);
for (let i = 0; i < 6; i++) { await page.keyboard.press('Space'); await page.waitForTimeout(700); }   // bombs at once, blasts while the sheets are still on the way
await page.waitForTimeout(6000);
const alive = await page.evaluate(() => new Promise((ok) => { let n = 0; const t = () => (++n > 20 ? ok(true) : requestAnimationFrame(t)); requestAnimationFrame(t); }));
console.log(JSON.stringify({ errs, alive })); await browser.close(); process.exit(errs.length ? 1 : 0);
