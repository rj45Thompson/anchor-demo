// Stills of the two new things: the double-barrel third turret step and the orange second drone, next to the first two turret steps.
// node minebot/checks/new-models-still.mjs <base url> <out folder>   (software renderer)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0]);
const base = process.argv[2] || 'http://127.0.0.1:8891/minebot/', out = process.argv[3] || '.';
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [W, H] of [[844, 390], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 100)));
  await p.goto(base); await p.waitForFunction(() => window.__minebot, null, { timeout: 120000 });
  await p.locator('#start').tap(); await p.waitForTimeout(600);
  await p.evaluate(() => { const m = window.__minebot, w = m.w; w.wave = 6; w.nextWave = w.t + 60; w.money = 50; w.bot.second = true; w.bot.drill = true;
    const B = { x: 140, y: 230 }; w.turrets.length = 0; [0, 1, 2, 2].forEach((lvl, i) => { const a = i * 1.57 + 0.8; w.turrets.push({ x: B.x + Math.cos(a) * 46, y: B.y + Math.sin(a) * 46, lvl, up: lvl > 0 }); });
    w.drone2 = { x: w.drone.x + 60, y: w.drone.y - 40, hull: 100, cargo: 3, second: true, act: 'MINE', rule: -1, fire: null }; });
  await p.waitForTimeout(2500); await p.screenshot({ path: `${out}/new-models-${W}x${H}.png` });
  console.log(`${W}x${H}: errors ${errs.join('|') || 'none'}`);
  await ctx.close();
}
await b.close();
