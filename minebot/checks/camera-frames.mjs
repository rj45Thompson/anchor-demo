// The robot must never leave the picture or sit under a button. node minebot/checks/camera-frames.mjs <base url> <out folder>
// Software renderer (no card). Both formats; the drone runs a good rule set for three minutes of game time (x4), sampled every 100 ms.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0]);
const base = process.argv[2] || 'http://127.0.0.1:8887/minebot/', out = process.argv[3] || '.';
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let bad = 0;
for (const [W, H] of [[844, 390], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 100)));
  await p.goto(base); await p.waitForFunction(() => window.__minebot && window.__view, null, { timeout: 120000 });
  await p.evaluate(() => { const r = window.__minebot.rules; r.splice(0, r.length, { c: 'enemy_near', a: 'SHOOT' }, { c: 'hull_low', a: 'FLEE' }, { c: 'can_build', a: 'BUILD' }, { c: 'can_upgrade', a: 'UPGRADE' }, { c: 'cargo_full', a: 'SELL' }, { c: 'always', a: 'MINE' }); });
  await p.locator('#start').tap(); await p.waitForTimeout(500);
  for (let i = 0; i < 4; i++) { const t = await p.locator('#speed').textContent(); if (/4/.test(t)) break; await p.locator('#speed').tap(); await p.waitForTimeout(150); }
  const t0 = Date.now(); let n = 0, outside = 0, under = 0, worst = null;
  while (Date.now() - t0 < 300000) {
    const s = await p.evaluate(() => { const w = window.__minebot.w, v = window.__view, c = document.querySelector('canvas'); if (!v || !c) return null; const r = c.getBoundingClientRect(), [x, y] = v.botScreen(); const X = r.left + x, Y = r.top + y;
      const btns = [...document.querySelectorAll('button')].filter((e) => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').map((e) => e.getBoundingClientRect()).filter((q) => q.width > 0 && q.height > 0);
      const hit = btns.find((q) => X > q.left && X < q.right && Y > q.top && Y < q.bottom);
      return { t: w.t, over: w.over, X, Y, W: innerWidth, H: innerHeight, hit: hit ? [Math.round(hit.left), Math.round(hit.top)] : null }; });
    if (!s) { await p.waitForTimeout(100); continue; }
    if (s.over || s.t >= 180) break;
    n++; const m = 6; const out1 = s.X < m || s.Y < m || s.X > s.W - m || s.Y > s.H - m; if (out1) { outside++; worst ||= s; } if (s.hit) { under++; worst ||= s; }
    await p.waitForTimeout(100);
  }
  console.log(`${W}x${H}: ${n} samples, robot outside the picture ${outside}, under a button ${under}, game time reached ${(await p.evaluate(() => window.__minebot.w.t)).toFixed(0)} s, errors ${errs.join('|') || 'none'}`, worst ? JSON.stringify(worst) : '');
  await p.screenshot({ path: `${out}/camera-${W}x${H}.png` }); bad += outside + under; await ctx.close();
}
await b.close(); process.exit(bad ? 1 : 0);
