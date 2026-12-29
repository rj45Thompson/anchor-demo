// D-Day B151: five guard raids in a row through "Fly it again": the JS heap (after collection) at the end of each, how long the button takes, and a picture in the fight of flights 1 and 5.
//   node dday/tests/heap_flights.mjs <repo dir> <out dir> [phone|pc] [snap] [flights=5]      exit 0: the last flight ends within 5 MB of flight 2, no page errors.  snap: also two heap snapshots, compared by constructor
// The game's clock runs three times as fast in the fights (each frame says 48 ms), real time at the start of a flight and from the bombs to the end screen; a steady robot shoots everything down.
import {startServe} from '../../kit/serve.mjs';
import fs from 'node:fs';
const {chromium} = await import('file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs');
const [dir, out, form = 'phone', ...rest] = process.argv.slice(2), snaps = rest.includes('snap'), N = +(rest.find((x) => /^\d+$/.test(x)) || 5), phone = form === 'phone'; fs.mkdirSync(out, {recursive: true});
const srv = await startServe({dir, minutes: 12});
const b = await chromium.launch({executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio', '--autoplay-policy=no-user-gesture-required']});
const ctx = await b.newContext(phone ? {viewport: {width: 844, height: 390}, hasTouch: true, isMobile: true, deviceScaleFactor: 2} : {viewport: {width: 1280, height: 720}}), p = await ctx.newPage(), errs = [];
p.on('pageerror', (e) => errs.push(String(e).slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
await p.addInitScript(() => {
  localStorage['dday-18'] = '1'; window.__k = 1; let last = 0, v = 0; const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => raf((n) => { if (n !== last) { v = last ? v + (window.__k > 1 ? 48 : n - last) : n; if (last && window.__gaps) window.__gaps.push(n - last); last = n; } f(v); });
});
const cdp = await ctx.newCDPSession(p), wait = (f, ms = 180000) => p.waitForFunction(f, null, {timeout: ms, polling: 50});
const heap = async () => { for (let i = 0; i < 3; i++) await cdp.send('HeapProfiler.collectGarbage'); return +((await cdp.send('Runtime.getHeapUsage')).usedSize / 1048576).toFixed(1); };
const snap = async () => { const c = [], h = (e) => c.push(e.chunk); cdp.on('HeapProfiler.addHeapSnapshotChunk', h); await cdp.send('HeapProfiler.takeHeapSnapshot', {reportProgress: false}); cdp.off('HeapProfiler.addHeapSnapshotChunk', h);
  const s = JSON.parse(c.join('')), m = s.snapshot.meta, F = m.node_fields, T = m.node_types[0], [iT, iN, iS] = ['type', 'name', 'self_size'].map((k) => F.indexOf(k)), g = new Map();
  for (let i = 0; i < s.nodes.length; i += F.length) { const t = T[s.nodes[i + iT]], k = t + ':' + (/string/.test(t) ? '' : s.strings[s.nodes[i + iN]].slice(0, 60)), e = g.get(k) || [0, 0]; e[0]++; e[1] += s.nodes[i + iS]; g.set(k, e); } return g; };
await p.goto(srv.url + 'dday/?noclip&fixedres'); await wait(() => window.__dday && window.__warmDone); console.log('ready, heap', await heap());
await p.evaluate(() => setInterval(() => {
  const d = __dday, b = d.battle; if (d.S.mode !== 'play') return; if (b.phase !== 'run') { d.fire(false); window.__k = 1; return; } if (performance.now() > (window.__slowTill || 0)) window.__k = 3;
  b.damage = 0; for (const s of b.squad.ships) s.hp = Math.max(s.hp, 60);
  const e = b.enemies.filter((x) => x.state === 'run' && !x.leave).sort((x, y) => Math.hypot(...x.p) - Math.hypot(...y.p))[0]; if (!e || b.guard.stage !== 'fight' || b.guard.t < 3) return d.fire(false);
  const l = Math.hypot(...e.p), st = d.S.station, o = {top: [0, 2.25, -4.6], ball: [0, -3.45, 1.6], tail: [0, .6, 14.5]}[st], w = e.p.map((c, i) => c + e.v[i] * l / 880 - o[i]), az = Math.atan2(w[0], -w[2]), el = Math.atan2(w[1], Math.hypot(w[0], w[2]));
  d.aimAt(az, el); if (d.S.aim[st].el < el - .1 || d.S.aim[st].el > el + .1) d.moveTo(el < 0 ? 'ball' : 'top'); Object.assign(d.S.guns[st], {heat: 0, locked: false, ammo: 1000}); d.fire(true);
}, 30));
const rows = []; let A = null;
for (let f = 1; f <= N; f++) {
  await p.evaluate(() => { window.__k = 1; window.__slowTill = performance.now() + 3500; window.__gaps = []; });
  const took = await p.evaluate((sel) => { const t = performance.now(); document.querySelector(sel).click(); return +(performance.now() - t).toFixed(1); }, f === 1 ? '#go' : '#again'); await p.waitForTimeout(3000);
  const gap = await p.evaluate(() => { const g = window.__gaps; window.__gaps = null; return Math.round(Math.max(...g)); });
  for (const [name, a] of [['fight', 2], ['city', 5]]) { await p.waitForFunction((a) => { const g = __dday.battle.guard; return g.n >= a && g.stage === 'fight' && g.t > 1.5; }, a, {timeout: 180000, polling: 30}); if (f === 1 || f === N) await p.screenshot({path: `${out}/${form}-${f}-${name}.png`}); }
  if (f === 1 || f === N) { await wait(() => __dday.S.mode === 'cine' && __dday.cine.t > 1.5).then(() => p.screenshot({path: `${out}/${form}-${f}-home.png`})); }
  await wait(() => __dday.S.mode === 'results'); await p.waitForTimeout(1200);
  const r = await p.evaluate(() => { const i = __dday.renderer.info.memory; return {kills: __dday.battle.kills, home: __dday.battle.squad.ships.filter((s) => s.state === 'ok').length, geo: i.geometries, tex: i.textures, dom: document.querySelectorAll('*').length}; });
  rows.push({flight: f, heap: await heap(), button: took, longest: gap, ...r}); console.log(JSON.stringify(rows.at(-1)));
  if (snaps && f === 2) A = await snap();
}
if (A) { const B = await snap(), d = []; for (const [k, [n, z]] of B) { const a = A.get(k) || [0, 0]; if (Math.abs(z - a[1]) > 20000) d.push([k, n - a[0], z - a[1]]); } console.log(d.sort((x, y) => y[2] - x[2]).slice(0, 30).map((x) => x.join('  ')).join('\n')); }
const grew = +(rows.at(-1).heap - rows[Math.min(1, rows.length - 1)].heap).toFixed(1); console.log(`grew ${grew} MB from flight 2 to flight ${N}; page errors ${errs.length}`, errs.slice(0, 5));
await b.close(); await srv.stop(); process.exit(grew <= 5 && !errs.length ? 0 : 1);
