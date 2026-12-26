// The look after a purchase: a still 1 s into the look for a turret, the double turret and the second drone, and one still 2 s after it in normal play.
// node minebot/checks/purchase-look.mjs <base url> <out folder>   (software renderer)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0]);
const base = process.argv[2] || 'http://127.0.0.1:8891/minebot/', out = process.argv[3] || '.';
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const RULES = [{c: 'enemy_near', a: 'SHOOT'}, {c: 'hull_low', a: 'REPAIR'}, {c: 'cargo_full', a: 'SELL'}, {c: 'can_upgrade', a: 'UPGRADE'}, {c: 'can_build', a: 'BUILD'}, {c: 'can_improve', a: 'IMPROVE'}, {c: 'always', a: 'MINE'}];
const SC = { turret: (w) => { w.wave = 3; w.turrets.length = 0; }, elite: (w) => { w.wave = 5; w.turrets.length = 0; for (const a of [-0.9, -0.3, 0.3, 0.9]) w.turrets.push({ x: 100 + Math.cos(a) * 46, y: 200 + Math.sin(a) * 46, lvl: 1, up: true }); }, drone: (w) => { w.wave = 6; w.turrets.length = 0; for (const a of [-0.9, -0.3, 0.3, 0.9]) w.turrets.push({ x: 100 + Math.cos(a) * 46, y: 200 + Math.sin(a) * 46, lvl: 2, up: true }); } };
for (const [W, H] of [[844, 390], [390, 844]]) for (const kind of Object.keys(SC)) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 100)));
  await p.goto(base); await p.waitForFunction(() => window.__minebot, null, { timeout: 120000 });
  await p.locator('#start').tap(); await p.waitForTimeout(500); await p.addStyleTag({ content: '#teach{display:none!important}' });
  await p.evaluate(([k, R, f]) => { const m = window.__minebot, w = m.w; m.rules.length = 0; m.rules.push(...R); w.nextWave = w.t + 999; w.pirates.length = 0; w.ore.length = 0; (new Function('w', 'return (' + f + ')(w)'))(w); }, [kind, RULES, SC[kind].toString()]);
  await p.waitForTimeout(500);   // the game sees the injected turrets as new and looks at one: tap it away, then the money arrives
  await p.evaluate(() => { if (window.__minebot.look) document.querySelector('#app').dispatchEvent(new Event('pointerdown')); }); await p.waitForTimeout(300);
  await p.evaluate(([k]) => { const w = window.__minebot.w; if (k === 'turret') w.money = 100; else if (k === 'elite') w.money = 450; else { w.money = 1000; w.saving = 'second'; } }, [kind]);
  const got = await p.waitForFunction(() => window.__minebot.look && window.__minebot.look.t >= 0.9, null, { timeout: 90000, polling: 80 }).then(() => true, () => false);
  const lbl = await p.locator('#lookLbl').innerText().catch(() => '?');
  if (got) await p.screenshot({ path: `${out}/look-${kind}-${W}x${H}.png` });
  let after = false; if (kind === 'elite') { await p.waitForFunction(() => !window.__minebot.look, null, { timeout: 30000, polling: 80 }).catch(() => {}); await p.waitForTimeout(2000); await p.screenshot({ path: `${out}/after-${kind}-${W}x${H}.png` }); after = true; }
  console.log(`${W}x${H} ${kind}: look ${got ? 'shown' : 'NOT SHOWN'} label "${lbl.replace(/\n/g, ' / ')}"${after ? ' after-still taken' : ''} errors ${errs.join('|') || 'none'}`);
  await ctx.close();
}
await b.close();
