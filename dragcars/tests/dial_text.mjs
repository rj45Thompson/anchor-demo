// B67: the speed dial's "Km/h" is at least 11 px and the number at least 26 px, on phones both ways. Browser test: node dial_text.mjs <pw url> <page url> [still prefix]
const [pw, url, out] = process.argv.slice(2); const { chromium } = await import(pw); const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=angle', '--enable-unsafe-swiftshader'] }); let bad = 0;
for (const [n, vp] of [['upright', { width: 390, height: 780 }], ['sideways', { width: 844, height: 390 }], ['small', { width: 568, height: 320 }]]) {
  const p = await (await b.newContext({ viewport: vp, hasTouch: true, isMobile: true })).newPage(); await p.goto(url); await p.waitForTimeout(3500);
  const r = await p.evaluate(() => { document.body.classList.add('dragmode'); const h = document.getElementById('hud-speed'); h.style.display = 'block'; const f = (id) => { const e = document.getElementById(id), c = getComputedStyle(e); return parseFloat(c.fontSize); }; return { unit: f('unit'), num: f('speed'), dial: h.getBoundingClientRect().width }; });
  const ok = r.unit >= 11 && r.num >= 26; if (!ok) bad++; if (out) await p.screenshot({ path: out + '_' + n + '.png' }); console.log((ok ? 'PASS ' : 'FAIL ') + n + ' dial ' + Math.round(r.dial) + ' px: Km/h ' + r.unit.toFixed(1) + ' px, number ' + r.num.toFixed(1) + ' px'); await p.close(); }
await b.close(); process.exit(bad ? 1 : 0);
