// Open-ground model check + a real purchase still. node minebot/checks/open-ground.mjs <base url> <out folder>
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0]);
const base = process.argv[2] || 'http://127.0.0.1:8891/minebot/', out = process.argv[3] || '.';
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [W, H] of [[844, 390], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 100)));
  await p.goto(base); await p.waitForFunction(() => window.__minebot, null, { timeout: 120000 });
  await p.locator('#start').tap(); await p.waitForTimeout(600);
  await p.addStyleTag({ content: '#teach{display:none!important}' });
  const shot = async (n) => p.screenshot({ path: `${out}/${n}-${W}x${H}.png` });
  // 1+2: open ground. base and the player's robot hidden, turrets/drone side by side, the game's own camera
  await p.evaluate(() => { const m = window.__minebot, w = m.w, v = m.view; w.wave = 6; w.nextWave = w.t + 999; w.money = 0; w.pirates.length = 0;
    w.drone.x = 220; w.drone.y = 200; w.turrets.length = 0;
    w.turrets.push({ x: 215, y: 120, lvl: 1, up: true }, { x: 215, y: 280, lvl: 2, up: true });
    w.drone2 = { x: 270, y: 200, hull: 100, cargo: 0, second: true, act: 'IDLE', rule: -1, fire: null };
    window.__old = false; window.__fly = false; let t0 = 0;
    v.camHold = () => { const P = v.parts(); P.baseG.visible = false; P.bot.visible = false; if (P.bot2) { P.bot2.scale.setScalar(P.bot.scale.x * (window.__old ? 1 : 1.5)); } };
    setInterval(() => { const w2 = window.__minebot.w; if (window.__fly && w2.drone2) { t0 += 0.05; w2.drone2.x = 220 + Math.sin(t0 * 2.2) * 70; w2.drone2.y = 200 + Math.cos(t0 * 2.2) * 40; } }, 50); });
  await p.waitForTimeout(2200); await shot('og-idle');
  await p.evaluate(() => { const w = window.__minebot.w; w.pirates.push({ x: 330, y: 200, hp: 9999, max: 9999, armour: 0 }); w.turrets.forEach((t) => { t.fire = w.pirates[0]; }); });
  await p.waitForTimeout(700); await p.evaluate(() => { const w = window.__minebot.w; w.turrets.forEach((t) => { t.fire = w.pirates[0]; }); }); await shot('og-firing');
  await p.evaluate(() => { const w = window.__minebot.w; w.pirates.length = 0; w.turrets.forEach((t) => { t.fire = null; }); window.__fly = true; });
  await p.waitForTimeout(1800); await shot('og-drone-new-flying');
  await p.evaluate(() => { window.__old = true; const v = window.__minebot.view; });
  await p.waitForTimeout(250); await shot('og-drone-old-scale-flying');   // 1x; the trail stays (it is not part of the old model), so compare size only
  await p.evaluate(() => { window.__fly = false; window.__minebot.view.camHold = null; });
  // 3: a real purchase in a normal wave, nothing hidden or moved
  await p.reload(); await p.waitForFunction(() => window.__minebot, null, { timeout: 120000 }); await p.locator('#start').tap(); await p.waitForTimeout(600);
  await p.addStyleTag({ content: '#teach{display:none!important}' });
  await p.evaluate(() => { const m = window.__minebot, w = m.w; m.rules.length = 0; m.rules.push({c: 'enemy_near', a: 'SHOOT'}, {c: 'hull_low', a: 'REPAIR'}, {c: 'cargo_full', a: 'SELL'}, {c: 'can_upgrade', a: 'UPGRADE'}, {c: 'can_build', a: 'BUILD'}, {c: 'can_improve', a: 'IMPROVE'}, {c: 'always', a: 'MINE'}); w.wave = 5; w.nextWave = w.t + 40; w.money = 1100; w.turrets.length = 0; for (const a of [-0.9, -0.3, 0.3, 0.9]) w.turrets.push({ x: 100 + Math.cos(a) * 46, y: 200 + Math.sin(a) * 46, lvl: 1, up: true }); });
  let bought = null, tries = 0;
  while (!bought && tries++ < 120) { await p.waitForTimeout(500); bought = await p.evaluate(() => { const w = window.__minebot.w; return w.turrets.some((t) => t.lvl > 1) ? 'elite turret' : w.drone2 ? 'second drone' : null; }); }
  console.log(`${W}x${H}: bought ${bought} after ${tries * 0.5}s`);
  await p.waitForTimeout(2000); await shot('buy-2s');
  const info = await p.evaluate(() => { const v = window.__minebot.view, P = v.parts(), w = window.__minebot.w, c = P.cam, el = document.querySelector('#cv3'), r = el.getBoundingClientRect();
    const sc = (o, h) => { const a = o.position.clone().project(c), t = o.position.clone().add({ x: 0, y: h, z: 0 }).project(c); return { cx: Math.round((a.x * 0.5 + 0.5) * r.width), cy: Math.round((-a.y * 0.5 + 0.5) * r.height), hpx: Math.round(Math.abs(a.y - t.y) * 0.5 * r.height) }; };
    const f = v.focusOf('turret'); return { bot: sc(P.bot, 1.0), dome: sc(P.baseG, 2.0), turretElite: f ? { x: f.x, z: f.z } : null, botScale: P.bot.scale.x, canvas: [r.width, r.height] }; });
  console.log(JSON.stringify(info));
  console.log(`${W}x${H}: errors ${errs.join('|') || 'none'}`);
  await ctx.close();
}
await b.close();
