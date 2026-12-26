// The win card with the banked score: a new record, and a shift below the best. node minebot/checks/bank-stills.mjs <base url> <out folder>
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0]);
const base = process.argv[2] || 'http://127.0.0.1:8891/minebot/', out = process.argv[3] || '.';
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [W, H] of [[844, 390], [390, 844]]) for (const [tag, prev] of [['record', 8000], ['below', 11040]]) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 100)));
  await p.addInitScript((v) => localStorage.setItem('minebot-banked', v), String(prev));
  await p.goto(base); await p.waitForFunction(() => window.__minebot, null, { timeout: 120000 });
  await p.locator('#start').tap(); await p.waitForTimeout(500);
  await p.evaluate(() => { const w = window.__minebot.w; w.wave = 10; w.money = 9522; w.earned = 11800; w.kills = 31; w.pirates.length = 0; w.over = 'won'; });
  await p.waitForTimeout(3600); await p.screenshot({ path: `${out}/bank-${tag}-${W}x${H}.png` });
  console.log(`${W}x${H} ${tag}: ${(await p.locator('#cBank').innerText().catch(() => '?')).replace(/\n/g, ' | ')} errors ${errs.join('|') || 'none'}`);
  await ctx.close();
}
await b.close();
