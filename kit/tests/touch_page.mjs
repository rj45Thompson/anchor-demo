// Browser (real touch through CDP): two fingers on kit games. usage: node touch_page.mjs <playwright-core index.mjs url> <repo root> [old]  ('old' serves kit/game.js from git origin/main to show the test fails on old code)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { execSync } from 'node:child_process';
const [pw, root, old] = process.argv.slice(2); const { chromium } = await import(pw);
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); try { if (old && u === '/kit/game.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(execSync('git show origin/main:kit/game.js', { cwd: root, maxBuffer: 1 << 26 })); } const f = path.join(root, u); const d = fs.statSync(f).isDirectory() ? path.join(f, 'index.html') : f; r.writeHead(200, { 'content-type': T[path.extname(d)] || 'application/octet-stream' }); r.end(fs.readFileSync(d)); } catch { r.writeHead(404); r.end(); } });
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); const port = srv.address().port;
const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0; const ck = (o, m) => { console.log((o ? 'ok   ' : 'FAIL ') + m); if (!o) bad++; };
async function page(url, w = 390, h = 780) { const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); p.cdp = await ctx.newCDPSession(p); await p.goto(`http://127.0.0.1:${port}/${url}`); await p.waitForFunction(() => window.__kit && __kit.phase === 'play', null, { timeout: 60000 }); return p; }
const tp = (p, type, pts) => p.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
for (const [name, url] of [['Wobble Tower', 'kitgames/tower/index.html?short=1&seed=1&players=1'], ['Fruit Sumo 3D', 'kitgames/sumo3d/index.html?short=1&seed=1&players=1']]) {
  const p = await page(url); await p.waitForTimeout(1500);
  await tp(p, 'touchStart', [[120, 500, 1]]); await tp(p, 'touchStart', [[120, 500, 1], [260, 560, 2]]);
  const two = await p.evaluate(() => ({ n: __kit.io.touches.size, down: __kit.io.pointer.down })); ck(two.n === 2 && two.down, `${name}: two fingers down (${JSON.stringify(two)})`);
  await tp(p, 'touchEnd', [[260, 560, 2]]);   // finger 1 lifts, finger 2 stays
  const one = await p.evaluate(() => ({ n: __kit.io.touches.size, down: __kit.io.pointer.down, cancelled: !!__kit.io.pointer.cancelled })); ck(one.n === 1 && one.down && !one.cancelled, `${name}: one finger lifted, the other still down (${JSON.stringify(one)}) - old code let go here`);
  await tp(p, 'touchEnd', []); await p.waitForTimeout(100);
  const none = await p.evaluate(() => ({ n: __kit.io.touches.size, down: __kit.io.pointer.down })); ck(none.n === 0 && !none.down, `${name}: last finger up, pointer up (${JSON.stringify(none)})`);
  await tp(p, 'touchStart', [[120, 500, 1]]); await tp(p, 'touchStart', [[120, 500, 1], [260, 560, 2]]); await tp(p, 'touchCancel', []); await p.waitForTimeout(100);
  const can = await p.evaluate(() => ({ n: __kit.io.touches.size, down: __kit.io.pointer.down, cancelled: !!__kit.io.pointer.cancelled })); ck(can.n === 0 && !can.down, `${name}: cancel (app switch) lets everything go (${JSON.stringify(can)})`);
  ck(!p.errs.length, `${name}: no page errors ${p.errs.slice(0, 2).join(' | ')}`); await p.context().close();
}
if (!old) {   // Fruit Sumo 3D, two people on one screen
  const p = await page('kitgames/sumo3d/index.html?short=1&seed=1&players=2'); await p.waitForTimeout(2000);
  const at = await p.evaluate(() => [__sumoScreen(0), __sumoScreen(1)]); console.log('wrestler screen spots', JSON.stringify(at)); ck(at[0] && at[1] && Math.hypot(at[0].x - at[1].x, at[0].y - at[1].y) > 40, 'two wrestlers on screen, apart');
  const before = await p.evaluate(() => JSON.stringify(__kit.state.blobs?.map((q) => [q.x, q.y, q.vx, q.vy]) ?? Object.keys(__kit.state)));
  const a = at[0], c = at[1];
  await tp(p, 'touchStart', [[a.x, a.y, 1]]); await tp(p, 'touchStart', [[a.x, a.y, 1], [c.x, c.y, 2]]);
  for (let k = 1; k <= 8; k++) await tp(p, 'touchMove', [[a.x - k * 6, a.y + k * 10, 1], [c.x + k * 6, c.y + k * 10, 2]]);
  const pulls = await p.evaluate(() => { const o = [0, 1].map((s) => window.__kit.match.seats[s]); return { seats: o, pulls: [0, 1].map((s) => { try { return JSON.stringify(__kit.state.blobs?.[s]?.pull ?? null); } catch { return 'n/a'; } }), n: __kit.io.touches.size }; }); console.log('mid-drag', JSON.stringify(pulls));
  await p.screenshot({ path: process.env.OUT ? process.env.OUT + '/sumo2-drag.png' : 'sumo2-drag.png' });
  await tp(p, 'touchEnd', []); await p.waitForTimeout(1500);
  const after = await p.evaluate(() => JSON.stringify(__kit.state.blobs?.map((q) => [q.x, q.y, q.vx, q.vy]) ?? Object.keys(__kit.state))); console.log('before', before, '\nafter ', after);
  ck(before !== after, 'both wrestlers moved after the two-finger release'); ck(!p.errs.length, 'sumo 2 players: no page errors ' + p.errs.slice(0, 2).join(' | ')); await p.context().close();
}
await b.close(); srv.close(); process.exit(bad ? 1 : 0);
