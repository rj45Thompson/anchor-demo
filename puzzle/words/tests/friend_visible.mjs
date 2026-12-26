// Word Wheel upright result card: the new friend and the teaser silhouette must be at least 60 % clear of the wooden plate. Browser test: node friend_visible.mjs <pw url> <page url> [still prefix]
const [pw, url, out] = process.argv.slice(2); const { chromium } = await import(pw); const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=angle', '--enable-unsafe-swiftshader'] }); let bad = 0;
for (const [name, lvl, wait] of [['arrival', 5, 5200], ['teaser', 3, 5200], ['teaser1', 4, 5200]]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.addInitScript((l) => localStorage.setItem('ww_level', String(l)), lvl); await p.goto(url); await p.waitForTimeout(2500);
  await p.evaluate(() => { window.__word.cfg.ai = 0; window.__word.start(); }); await p.waitForTimeout(2500);
  for (const w of await p.evaluate(() => window.__word.G.lv.words.map(x => x.w))) { await p.keyboard.type(w); await p.keyboard.press('Enter'); await p.waitForTimeout(120); }
  await p.waitForTimeout(wait); if (out) await p.screenshot({ path: out + '_' + name + '.png' });
  const r = await p.evaluate(() => { const q = document.getElementById('signs').getBoundingClientRect(); return { plate: { x0: q.left, x1: q.right, y0: q.top, y1: q.bottom }, boxes: window.__word.world.friendBoxes() }; });
  const want = r.boxes.filter(x => name === 'arrival' ? !x.sil : x.sil); let ok = want.length > 0 && !errs.length;
  for (const f of want) { const ix = Math.max(0, Math.min(f.x1, r.plate.x1) - Math.max(f.x0, r.plate.x0)), iy = Math.max(0, Math.min(f.y1, r.plate.y1) - Math.max(f.y0, r.plate.y0)), area = (f.x1 - f.x0) * (f.y1 - f.y0), clear = 1 - ix * iy / area; if (clear < .6) ok = false; console.log('  box', JSON.stringify([f.x0, f.y0, f.x1, f.y1].map(Math.round)), 'clear', clear.toFixed(2)); }
  if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + ' friends ' + want.length + (errs.length ? ' errors ' + errs[0] : '')); await ctx.close(); }
await b.close(); process.exit(bad ? 1 : 0);
