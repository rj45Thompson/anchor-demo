// A newcomer's first purchase by TOUCH: start the shift, tap the teach cards the game offers, watch the turret appear. Also the end card still.
// node minebot/checks/touch-first-buy.mjs <base url> <out folder>   (software renderer: no card needed)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0]);
const base = process.argv[2] || 'http://127.0.0.1:8891/minebot/', out = process.argv[3] || '.';
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [W, H] of [[844, 390], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 100)));
  await p.goto(base); await p.waitForFunction(() => window.__minebot, null, { timeout: 120000 });
  await p.locator('#start').tap(); await p.waitForTimeout(500);
  const t0 = Date.now(); const log = []; let turret = null, taps = 0;
  while (Date.now() - t0 < 240000 && turret === null) {
    const st = await p.evaluate(() => { const w = window.__minebot.w, g = document.querySelector('#teachgo'); return { t: w.t, turrets: w.turrets.length, money: Math.floor(w.money), go: !!(g && g.offsetParent), txt: g ? g.textContent : '' }; });
    if (st.turrets) { turret = st.t; break; }
    if (st.go) { await p.locator('#teachgo').tap(); taps++; log.push(`tap "${st.txt}" at ${st.t.toFixed(0)} s, $${st.money}`); await p.waitForTimeout(400); }
    else await p.waitForTimeout(300);
  }
  console.log(`${W}x${H}: first turret ${turret === null ? 'NEVER' : turret.toFixed(0) + ' s game time'}, ${taps} taps on the teach card:`, log.join(' | '), 'errors', errs.join('|') || 'none');
  await p.screenshot({ path: `${out}/firstbuy-${W}x${H}.png` });
  await p.evaluate(() => { window.__minebot.w.over = 'lost'; }); await p.waitForTimeout(3000); await p.screenshot({ path: `${out}/endcard-${W}x${H}.png` });
  await ctx.close();
}
await b.close();
