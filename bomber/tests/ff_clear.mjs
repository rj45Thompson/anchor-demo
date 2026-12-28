// B39: upright, the KO / Fast-forwarding line must not touch the bomb button or the pad. Browser test: node ff_clear.mjs <pw url> <page url> [still]
const [pw, url, out] = process.argv.slice(2); const { chromium } = await import(pw); const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=angle', '--enable-unsafe-swiftshader'] }); let bad = 0;
for (const [n, vp] of [['upright', { width: 390, height: 780 }], ['small', { width: 360, height: 640 }], ['sideways', { width: 844, height: 390 }]]) {
  const p = await (await b.newContext({ viewport: vp, hasTouch: true, isMobile: true })).newPage(); await p.goto(url); await p.waitForTimeout(3000);
  const r = await p.evaluate(() => { const f = document.getElementById('ff'); f.hidden = false; for (const id of ['touch', 'bombBtn', 'stickZone', 'stick']) { const e = document.getElementById(id); if (e) { e.hidden = false; e.style.display = 'block'; } } const q = (id) => { const e = document.getElementById(id).getBoundingClientRect(); return { x0: e.left, x1: e.right, y0: e.top, y1: e.bottom }; }; return { ff: q('ff'), bomb: q('bombBtn'), pad: q('stick') }; });
  const hit = (a, c) => a.x0 < c.x1 && a.x1 > c.x0 && a.y0 < c.y1 && a.y1 > c.y0; const ok = !hit(r.ff, r.bomb) && !hit(r.ff, r.pad); if (!ok) bad++;
  if (out) await p.screenshot({ path: out + '_' + n + '.png' }); console.log((ok ? 'PASS ' : 'FAIL ') + n + ' ff ' + JSON.stringify(r.ff, (k, v) => typeof v === 'number' ? Math.round(v) : v) + ' bomb y0 ' + Math.round(r.bomb.y0)); await p.close(); }
await b.close(); process.exit(bad ? 1 : 0);
