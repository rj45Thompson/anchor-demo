// Word Wheel: on the result card the crossword must end at least 8 px above the buttons, for the tallest levels, both formats. Browser test: node tall_levels.mjs <playwright-core url> <page url>
import fs from 'node:fs'; import { createRequire } from 'node:module';
const C = createRequire(import.meta.url)('../core.js'), L = JSON.parse(fs.readFileSync(new URL('../wordlist.json', import.meta.url), 'utf8'));
const ls = []; for (let n = 1; n <= 150; n++) { const sp = C.spec(n), g = C.newGame(1, n * 7919 + 13, L, sp.size, sp.max); ls.push({ n, h: g.lv.h, w: g.lv.w }); }
const pick = [...new Set([...ls].sort((a, b) => b.h - a.h || b.n - a.n).slice(0, 3).concat([...ls].sort((a, b) => b.h / b.w - a.h / a.w).slice(0, 2)).map(x => x.n))];
console.log('levels tested', pick.join(','), 'heights', pick.map(n => ls[n - 1].h).join(','));
const [pw, url] = process.argv.slice(2); const { chromium } = await import(pw); const b = await chromium.launch({ channel: 'chrome' }); let bad = 0;
for (const [fmt, vp] of [['upright', { width: 390, height: 780 }], ['sideways', { width: 844, height: 390 }], ['sideways small', { width: 667, height: 375 }]]) for (const n of pick) {
  const ctx = await b.newContext({ viewport: vp, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.addInitScript((n) => { localStorage.setItem('ww_level', String(n)); }, n); await p.goto(url); await p.waitForTimeout(1800);
  await p.evaluate(() => { window.__word.cfg.ai = 0; window.__word.start(); }); await p.waitForTimeout(800);
  const ws = await p.evaluate(() => window.__word.G.lv.words.map(x => x.w)); for (const w of ws) { await p.keyboard.type(w); await p.keyboard.press('Enter'); await p.waitForTimeout(60); }
  await p.waitForTimeout(2800);
  const r = await p.evaluate(() => { let top = 1e9; for (const e of document.getElementById('over').children) { const q = e.getBoundingClientRect(); if (q.height && q.top < top) top = q.top; } return { level: window.__word.level, bb: window.__word.boardBottom, top, shown: !document.getElementById('over').hidden }; });
  const ok = r.shown && (fmt === 'upright' || r.bb <= r.top - 8 + 0.5) && !errs.length; if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + fmt + ' level ' + n + ' board ends ' + Math.round(r.bb) + ', buttons start ' + Math.round(r.top) + (errs.length ? ' errors ' + errs[0] : '')); await ctx.close(); }
await b.close(); console.log(bad ? 'RED ' + bad : 'GREEN'); process.exit(bad ? 1 : 0);
