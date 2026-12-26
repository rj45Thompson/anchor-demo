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
    const B = { x: 100, y: 200 }; w.turrets.length = 0; [0, 1, 2, 2].forEach((lvl, i) => { const a = [-0.9, -0.3, 0.3, 0.9][i]; w.turrets.push({ x: B.x + Math.cos(a) * 46, y: B.y + Math.sin(a) * 46, lvl, up: lvl > 0 }); });
    w.drone2 = { x: w.drone.x + 60, y: w.drone.y - 40, hull: 100, cargo: 3, second: true, act: 'MINE', rule: -1, fire: null }; });
  await p.addStyleTag({ content: '#teach{display:none!important}' });
  await p.evaluate(() => { const w = window.__minebot.w; w.pirates.push({ x: 215, y: 240, hp: 9999, max: 9999, armour: 0 }); w.turrets.forEach((t) => { t.fire = w.pirates[0]; }); });
  await p.waitForTimeout(2500); await p.screenshot({ path: `${out}/new-models-${W}x${H}.png` });
  for (const [nm, dx, dy, dz] of [['turret', 1.6, 1.2, 3.4], ['drone', 2.0, 1.2, 3.6]]) {
    await p.evaluate(([nm, dx, dy, dz]) => { const v = window.__minebot.view; v.camHold = (cam) => { const f = v.focusOf(nm); if (!f) return; cam.position.set(f.x + dx, (nm === 'turret' ? 0.9 : 0.5) + dy, f.z + dz); cam.lookAt(f.x, nm === 'turret' ? 0.9 : 0.5, f.z); }; }, [nm, dx, dy, dz]);
    await p.waitForTimeout(900); await p.screenshot({ path: `${out}/new-models-${nm}-close-${W}x${H}.png` });
    await p.evaluate(() => { window.__minebot.view.camHold = null; });
  }
  console.log(`${W}x${H}: errors ${errs.join('|') || 'none'}`);
  await ctx.close();
}
await b.close();
