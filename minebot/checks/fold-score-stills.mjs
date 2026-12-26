// The SCORE chip once everything is bought, the rules panel folding during a wave, and that every rule card stays reachable.
// node minebot/checks/fold-score-stills.mjs <base url> <out folder>   (software renderer)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0]);
const base = process.argv[2] || 'http://127.0.0.1:8893/minebot/', out = process.argv[3] || '.';
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const RULES = [{c: 'enemy_near', a: 'SHOOT'}, {c: 'hull_low', a: 'REPAIR'}, {c: 'cargo_full', a: 'SELL'}, {c: 'can_upgrade', a: 'UPGRADE'}, {c: 'can_build', a: 'BUILD'}, {c: 'can_improve', a: 'IMPROVE'}, {c: 'always', a: 'MINE'}];
for (const [W, H] of [[844, 390], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 100)));
  await p.addInitScript(() => localStorage.setItem('minebot-banked', '9200'));
  await p.goto(base); await p.waitForFunction(() => window.__minebot, null, { timeout: 120000 });
  await p.locator('#start').tap(); await p.waitForTimeout(500); await p.addStyleTag({ content: '#teach{display:none!important}' });
  const cover = () => p.evaluate(() => { const r = document.querySelector('#brain').getBoundingClientRect(), a = document.querySelector('#app').getBoundingClientRect(); return { pct: +(100 * (r.width * r.height) / (a.width * a.height)).toFixed(1), w: Math.round(100 * r.width / a.width), h: Math.round(100 * r.height / a.height), open: document.querySelector('#brain').classList.contains('open') }; });
  // 1. SCORE: everything bought
  await p.evaluate(([R]) => { const m = window.__minebot, w = m.w; m.rules.length = 0; m.rules.push(...R); w.nextWave = w.t + 999; w.wave = 8; m.redraw(); w.pirates.length = 0; w.ore.length = 0; w.money = 9522; w.turrets.length = 0; for (const a of [-0.9, -0.3, 0.3, 0.9]) w.turrets.push({ x: 100 + Math.cos(a) * 46, y: 200 + Math.sin(a) * 46, lvl: 2, up: true }); Object.assign(w.bot, { drill: true, cargo: true, tracks: true, second: true }); w.drone2 = { x: 160, y: 200, hull: 100, cargo: 0, second: true, act: 'IDLE', rule: -1, fire: null }; }, [RULES]);
  await p.waitForTimeout(1500); await p.evaluate(() => { if (window.__minebot.look) document.querySelector('#app').dispatchEvent(new Event('pointerdown')); }); await p.waitForTimeout(1200);
  await p.screenshot({ path: `${out}/score-chip-${W}x${H}.png` });
  console.log(`${W}x${H} score chip: "${(await p.locator('.stat.money').innerText()).replace(/\n/g, ' | ')}"`);
  // 2. the panel: open between waves, folded during a wave, every card reachable
  await p.evaluate(() => { const r = document.querySelector('#rbtn'); if (!document.querySelector('#brain').classList.contains('open')) r.click(); });
  await p.waitForTimeout(800); const open0 = await cover(); await p.screenshot({ path: `${out}/panel-open-calm-${W}x${H}.png` });
  await p.evaluate(() => { const w = window.__minebot.w; w.pirates.push({ x: 400, y: 150, hp: 9999, max: 9999, armour: 0 }); });
  await p.waitForTimeout(1500); const fold = await cover(); await p.screenshot({ path: `${out}/panel-folded-wave-${W}x${H}.png` });
  await p.evaluate(() => document.querySelector('#rbtn').click()); await p.waitForTimeout(700);
  const reach = await p.evaluate(() => { const cards = [...document.querySelectorAll('#rules .rule')], vp = [innerWidth, innerHeight]; let ok = 0; for (const c of cards) { c.scrollIntoView({ block: 'nearest' }); const r = c.getBoundingClientRect(); if (r.width > 0 && r.top >= -1 && r.bottom <= vp[1] + 1 && r.left >= -1 && r.right <= vp[0] + 1) ok++; } return { cards: cards.length, reachable: ok }; });
  await p.evaluate(() => document.querySelector('#rbtn').click()); await p.waitForTimeout(500);
  // the wave is beaten with the panel folded by the game: it opens again by itself
  await p.evaluate(() => { const w = window.__minebot.w; w.pirates.length = 0; if (document.querySelector('#brain').classList.contains('open')) document.querySelector('#rbtn').click(); }); await p.waitForTimeout(600);
  await p.evaluate(() => { const m = window.__minebot, w = m.w; document.querySelector('#rbtn').click(); }); await p.waitForTimeout(500);   // open it between waves (this is the state the game folds)
  await p.evaluate(() => { window.__minebot.w.pirates.push({ x: 400, y: 150, hp: 9999, max: 9999, armour: 0 }); }); await p.waitForTimeout(1500); const folded2 = (await cover()).open;
  await p.evaluate(() => { window.__minebot.w.pirates.length = 0; }); await p.waitForTimeout(1500); const after = await cover();
  console.log(`${W}x${H} panel: open between waves ${open0.pct}% (${open0.w}% x ${open0.h}%), folded in a wave ${fold.pct}% (open=${fold.open}), cards reachable ${reach.reachable}/${reach.cards} when opened in a wave, after the wave beaten: folded by the game=${!folded2}, open again by itself=${after.open}; errors ${errs.join('|') || 'none'}`);
  await ctx.close();
}
await b.close();
