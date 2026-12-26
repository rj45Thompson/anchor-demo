// A look between waves while the rules panel is open: the panel slides away, then comes back exactly as it was. Also: the HUD rows in score mode.
// node minebot/checks/look-panel.mjs <base url> <out folder>   (software renderer)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0]);
const base = process.argv[2] || 'http://127.0.0.1:8893/minebot/', out = process.argv[3] || '.';
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const RULES = [{c: 'enemy_near', a: 'SHOOT'}, {c: 'hull_low', a: 'REPAIR'}, {c: 'cargo_full', a: 'SELL'}, {c: 'can_upgrade', a: 'UPGRADE'}, {c: 'can_build', a: 'BUILD'}, {c: 'can_improve', a: 'IMPROVE'}, {c: 'always', a: 'MINE'}];
for (const [W, H] of [[844, 390], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 100)));
  await p.addInitScript(() => localStorage.setItem('minebot-banked', '9200'));
  await p.goto(base); await p.waitForFunction(() => window.__minebot, null, { timeout: 120000 }); await p.locator('#start').tap(); await p.waitForTimeout(500); await p.addStyleTag({ content: '#teach{display:none!important}' });
  await p.evaluate(([R]) => { const m = window.__minebot, w = m.w; m.rules.length = 0; m.rules.push(...R); m.redraw(); w.nextWave = w.t + 999; w.wave = 5; w.pirates.length = 0; w.ore.length = 0; w.turrets.length = 0; for (const a of [-0.9, -0.3, 0.3, 0.9]) w.turrets.push({ x: 100 + Math.cos(a) * 46, y: 200 + Math.sin(a) * 46, lvl: 1, up: true }); w.money = 0; }, [RULES]);
  await p.waitForTimeout(700); await p.evaluate(() => { if (window.__minebot.look) document.querySelector('#app').dispatchEvent(new Event('pointerdown')); }); await p.waitForTimeout(300);
  await p.evaluate(() => { const r = document.querySelector('#rbtn'); if (!document.querySelector('#brain').classList.contains('open')) r.click(); }); await p.waitForTimeout(600);
  const snap = () => p.evaluate(() => { const br = document.querySelector('#brain'), r = br.getBoundingClientRect(), rl = document.querySelector('#rules'); return { open: br.classList.contains('open'), onScreen: r.left < innerWidth - 4 && r.top < innerHeight - 4, scroll: rl.scrollTop, canScroll: rl.scrollHeight > rl.clientHeight }; });
  await p.evaluate(() => { const rl = document.querySelector('#rules'); rl.scrollTop = 40; });
  let before = await snap();
  await p.evaluate(() => { window.__minebot.w.money = 450; });
  await p.waitForFunction(() => window.__minebot.look, null, { timeout: 60000, polling: 20 }); before = await snap(); before.onScreen = true;   // the panel as the player left it, the moment the look starts
  await p.waitForFunction(() => window.__minebot.look && window.__minebot.look.t >= 0.5, null, { timeout: 60000, polling: 40 }); await p.evaluate(() => { window.__lookHold = true; }); await p.waitForTimeout(1200);
  const during = await snap(); await p.screenshot({ path: `${out}/look-panel-away-${W}x${H}.png` });
  await p.evaluate(() => { window.__lookHold = false; }); await p.waitForFunction(() => !window.__minebot.look, null, { timeout: 60000, polling: 60 }); await p.waitForTimeout(900);
  const after = await snap(); await p.screenshot({ path: `${out}/look-panel-back-${W}x${H}.png` });
  console.log(`${W}x${H}: panel before ${JSON.stringify(before)} | during the look ${JSON.stringify(during)} | after ${JSON.stringify(after)} => ${!during.onScreen && after.onScreen && after.open === before.open && after.scroll === before.scroll ? 'RETURNS AS IT WAS' : 'MISMATCH'}`);
  // HUD rows in score mode
  await p.evaluate(() => { const w = window.__minebot.w; w.wave = 8; w.money = 9522; Object.assign(w.bot, { drill: true, cargo: true, tracks: true, second: true }); w.turrets.forEach((t) => { t.lvl = 2; }); w.drone2 = { x: 160, y: 200, hull: 100, cargo: 0, second: true, act: 'IDLE', rule: -1, fire: null }; });
  await p.waitForTimeout(800); await p.evaluate(() => { if (window.__minebot.look) { document.querySelector('#app').dispatchEvent(new Event('pointerdown')); } }); await p.waitForTimeout(400); await p.evaluate(() => { document.querySelector('#app').dispatchEvent(new Event('pointerdown')); }); await p.waitForTimeout(500);
  const rows = await p.evaluate(() => { const tops = [...document.querySelectorAll('#hud .stat')].map((e) => e.getBoundingClientRect().top).sort((x, y) => x - y); let rows = 0, last = -99; for (const t of tops) { if (t - last > 20) rows++; last = Math.max(last, t); } return { rows, chips: tops.length, chipWidths: [...document.querySelectorAll('#hud .stat')].map((e) => Math.round(e.getBoundingClientRect().width)) }; });
  await p.screenshot({ path: `${out}/hud-score-${W}x${H}.png` });
  console.log(`${W}x${H}: HUD in score mode: ${rows.rows} row(s), ${rows.chips} chips, widths ${rows.chipWidths.join('/')}; errors ${errs.join('|') || 'none'}`);
  await ctx.close();
}
await b.close();
