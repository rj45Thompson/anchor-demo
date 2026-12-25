// Stills of the new teaching: the wave-3 UPGRADE hint card, the glowing rule row after tapping it, and the loss lesson, upright and sideways.
// node minebot/checks/hint-stills.mjs <base url> <out folder>   (software renderer)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0]);
const base = process.argv[2] || 'http://127.0.0.1:8891/minebot/', out = process.argv[3] || '.';
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [W, H] of [[844, 390], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 100)));
  await p.goto(base); await p.waitForFunction(() => window.__minebot, null, { timeout: 120000 });
  await p.locator('#start').tap(); await p.waitForTimeout(500);
  // a base with a turret at wave 3 and $120: the robot should offer the upgrade
  await p.evaluate(() => { const w = window.__minebot.w; w.wave = 3; w.nextWave = w.t + 30; w.turrets.push({ x: 140, y: 230 }); w.money = 120; });
  let txt = ''; for (let i = 0; i < 40 && !/UPGRADE/.test(txt); i++) { await p.waitForTimeout(250); txt = await p.evaluate(() => document.querySelector('#teach')?.hidden ? '' : document.querySelector('#teach')?.textContent || ''); }
  await p.screenshot({ path: `${out}/hint-card-${W}x${H}.png` });
  const tapped = await p.locator('#teachgo').isVisible().catch(() => false);
  if (tapped) { await p.locator('#teachgo').tap(); await p.waitForTimeout(1200); }
  await p.screenshot({ path: `${out}/hint-glow-${W}x${H}.png` });
  const glow = await p.evaluate(() => !!document.querySelector('.rule.glow'));
  await p.evaluate(() => { window.__minebot.w.over = 'lost'; }); await p.waitForTimeout(3000); await p.screenshot({ path: `${out}/loss-lesson-${W}x${H}.png` });
  console.log(`${W}x${H}: hint text "${txt.slice(0, 70)}", tapped ${tapped}, glowing row ${glow}, errors ${errs.join('|') || 'none'}`);
  await ctx.close();
}
await b.close();
