// In the server's hand the ball's stripes side (yellow, blue, white) faces the camera. Browser test: node ball_facing.mjs <pw url> <page url> [still prefix]
const [pw, url, out] = process.argv.slice(2); const { chromium } = await import(pw); const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=angle', '--enable-unsafe-swiftshader'] }); let bad = 0;
for (const [n, vp] of [['sideways', { width: 844, height: 390 }], ['upright', { width: 390, height: 780 }]]) {
  const p = await (await b.newContext({ viewport: vp, hasTouch: true, isMobile: true })).newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); await p.goto(url); await p.waitForTimeout(6000);
  const tap = async (re) => { const bt = await p.evaluate(() => window.__slam.buttons()), t = bt.find(x => re.test(x.label)); if (!t) return false; await p.touchscreen.tap(t.x + t.w / 2, t.y + t.h / 2); await p.waitForTimeout(1200); return true; };
  await tap(/^PLAY$/); await tap(/QUICK/); await tap(/EASY/);
  let dot = null; for (let k = 0; k < 120 && dot === null; k++) { const st = await p.evaluate(() => { const m = window.__slam.m; return m && m.ball.held ? window.__slam.ballFacing() : null; }); if (st !== null) { await p.waitForTimeout(500); dot = await p.evaluate(() => window.__slam.ballFacing()); } else await p.waitForTimeout(150); }
  if (out) await p.screenshot({ path: out + '_' + n + '.png' }); const ok = dot !== null && dot > 0.98 && !errs.length; if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + n + ' stripes side faces the camera: ' + (dot === null ? 'no serve seen' : dot.toFixed(3)) + (errs.length ? ' ' + errs[0] : '')); await p.close(); }
await b.close(); process.exit(bad ? 1 : 0);
