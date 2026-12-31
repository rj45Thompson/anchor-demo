// way-finding (phase 4A): every area on the signpost and in FIND A GAME has a plate and a tile, the arrow points where the area lies, and REAL taps (touchscreen) on every plate and every tile walk you into that area, in both formats.   node arcade/tests/wayfinding.mjs
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import fs, { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), { AREA_SIGNS } = await import('../wayfinding.js'), { AREAS, areaAt } = await import('../floor.js'), { PLACED, START } = await import('../places.js');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } };
// pure: the arrow points where the area lies, seen from the start (the camera looks north: +x is right, +z is down the picture)
const ANG = { e: 0, se: 45, s: 90, sw: 135, w: 180 };
for (const a of AREA_SIGNS) { const r = AREAS[a.id].rect, cx = (r[0] + r[2]) / 2, cz = (r[1] + r[3]) / 2, ang = Math.atan2(cz - START.z, cx - START.x) * 180 / Math.PI; let d = Math.abs(ang - ANG[a.dir]); d = Math.min(d, 360 - d);
  ok(d <= 45, a.id + ': arrow ' + a.dir + ' points to the area (' + ang.toFixed(0) + ' deg, off by ' + d.toFixed(0) + ')');
  const m = PLACED.find((q) => q.cab.id === a.to && !q.twin); ok(m && areaAt(m.front.x, m.front.z) === a.id, a.id + ': its first machine ' + a.to + ' stands in it (front at ' + (m && m.front.x + ',' + m.front.z) + ')');
  ok(fs.existsSync(ROOT + '/arcade/ui/area-' + a.id + '.webp') && fs.statSync(ROOT + '/arcade/ui/area-' + a.id + '.webp').size < 40000, a.id + ': a small tile image ships'); }
const srv = await serve([['/', ROOT + '/']]), BASE = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu'] });
// the sign hangs clear of the top bar (name, MENU) and of the other buttons, and is whole on the screen
for (const [w, h] of [[1280, 720], [1024, 600], [844, 390], [667, 375], [390, 844], [360, 640]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1000, isMobile: w < 1000 }), p = await c.newPage();
  await p.goto(BASE + '/arcade/index.html?offline=1'); await p.waitForFunction(() => window.__sbfLobby && window.__sbfLobby.me && document.querySelector('#signpost') && !document.querySelector('#signpost').hidden, null, { timeout: 90000 }); await sleep(1500);
  const r = await p.evaluate(() => { document.querySelector('#lMeName').textContent = 'WWWWWWWWWWWWWW'; const s = document.querySelector('#signpost').getBoundingClientRect(), hit = [];
    for (const e of document.querySelectorAll('#lobby .ltop, #lobby .ltop button, #lobby button, #greeter button')) { const q = e.getBoundingClientRect(); if (q.width && getComputedStyle(e).visibility !== 'hidden' && q.left < s.right - 1 && q.right > s.left + 1 && q.top < s.bottom - 1 && q.bottom > s.top + 1) hit.push(e.id || e.className); }
    return { hit, s: [s.left, s.top, s.right, s.bottom].map(Math.round) }; });
  ok(!r.hit.length && r.s[0] >= 0 && r.s[1] >= 0 && r.s[2] <= w && r.s[3] <= h && r.s[2] - r.s[0] > 200, `${w}x${h}: the sign hangs clear of the top bar with the longest name, and whole (${r.s}; it covers: ${r.hit.join(' ') || 'nothing'})`); await c.close();
}
if (process.argv.includes('--hang')) { await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'the sign hangs clear'); process.exit(bad ? 1 : 0); }
let taps = 0;
async function run(fmt, w, h, kind, a) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), p = await c.newPage(); p.on('pageerror', (e) => console.log('PAGEERR', String(e).slice(0, 120)));
  await p.goto(BASE + '/arcade/index.html?offline=1&noterrace'.replace('&noterrace', '')); await p.waitForFunction(() => window.__sbfLobby && window.__sbfLobby.me && document.querySelector('#signpost'), null, { timeout: 90000 }); await sleep(2500);
  if (kind === 'plate') { await p.waitForFunction(() => !document.querySelector('#signpost').hidden, null, { timeout: 8000 }).catch(() => {}); ok(await p.evaluate(() => !document.querySelector('#signpost').hidden), fmt + ' ' + a.id + ': the signpost shows at the start');
    const r = await p.evaluate((id) => { const e = document.querySelector(`#signpost button[data-area=${id}]`).getBoundingClientRect(); return [e.left + e.width / 2, e.top + e.height / 2, document.elementFromPoint(e.left + e.width / 2, e.top + e.height / 2)?.dataset?.area]; }, a.id);
    ok(r[2] === a.id, fmt + ' ' + a.id + ': the plate is not covered by anything (top element: ' + r[2] + ')'); await p.touchscreen.tap(r[0], r[1]); }
  else { await p.locator('#hubGames').tap(); await sleep(500); const t = p.locator(`#areaTiles button[data-area=${a.id}]`); await t.scrollIntoViewIfNeeded(); await t.tap(); }
  taps++;
  let got = null; const t0 = Date.now(); while (Date.now() - t0 < 60000) { const m = await p.evaluate(() => { const m = window.__sbfLobby.me; return m && [m.x, m.z]; }); if (m && areaAt(m[0], m[1]) === a.id) { got = m; break; } await sleep(500); }
  ok(got, fmt + ' ' + kind + ' tap ' + a.id + ': you stand in the area' + (got ? ' (after ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)' : ''));
  ok(p.url().includes('/arcade/'), fmt + ' ' + a.id + ': the page stayed in the arcade (no game opened)');
  await c.close();
}
for (const [fmt, w, h] of [['844x390', 844, 390], ['390x844', 390, 844]]) for (const kind of ['plate', 'tile']) await Promise.all(AREA_SIGNS.map((a) => run(fmt, w, h, kind, a)));
await b.close(); srv.close();
console.log(bad ? bad + ' FAILED' : 'wayfinding ok (' + AREA_SIGNS.length + ' areas, ' + taps + ' real taps)'); process.exit(bad ? 1 : 0);
