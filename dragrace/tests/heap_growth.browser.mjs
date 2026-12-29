// Drag Race B150: JS heap after GC over many RESTART / RACE AGAIN loads (both call startDrag({rematch})). 12-29 numbers (d3d11 headless Chrome): before 16.3 MB at restart 2 -> 23.0 at 45 (153 KB a restart, +16 render objects, +20 meshes a restart);
// after 15.5 -> 16.6 (17 KB a restart, flat from restart 25). bugpass/longplay.mjs dragrace 7 min: 21 -> 37 MB on the live build before, 19 -> 19 MB (111 RESTARTs) after.
// node dragrace/tests/heap_growth.browser.mjs <repo dir> <restarts=45> <snapshots 0|1>      (run inside a browser turn; env PW = folder holding node_modules/playwright-core)
// reads the heap (two collections first) after every 5th restart; with snapshots=1 also two heap snapshots (restart 10 and the last) compared by constructor, biggest growth first
// the last line is JSON: {heap:[[restarts, MB]...], perRestartKB, geo, top:[[constructor, +count, +bytes]...], errs}
import { createRequire } from 'node:module';
import { startServe } from '../../kit/serve.mjs';
const require = createRequire((process.env.PW || 'C:/Users/r_jay/AppData/Local/Temp/claude/s/254984712044/scratchpad') + '/');
const { chromium } = require('playwright-core');
const [dir = '.', N = '45', snaps = '0'] = process.argv.slice(2), n = +N;
const srv = await startServe({ dir, minutes: 25 }), base = srv.url.replace(/\/$/, '');
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--js-flags=--expose-gc'] });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
await ctx.addInitScript(() => { localStorage.setItem('hoc.coach.strip', '1'); });
const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 140))); p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 120)); });
const cdp = await ctx.newCDPSession(p);
const staged = () => p.waitForFunction(() => { const r = window.HOC && HOC.state; return r && r.kind === 'drag' && r.run && r.run.green === null && document.body.classList.contains('inrun') && !(HOC.dragView && HOC.dragView.lateWarm); }, null, { timeout: 120000, polling: 100 });
const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage'); const u = await cdp.send('Runtime.getHeapUsage'); return +(u.usedSize / 1048576).toFixed(2); };
const snap = async () => { const ch = []; const h = (e) => ch.push(e.chunk); cdp.on('HeapProfiler.addHeapSnapshotChunk', h); await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false }); cdp.off('HeapProfiler.addHeapSnapshotChunk', h); return JSON.parse(ch.join('')); };
const sum = (s) => { const m = s.snapshot.meta, F = m.node_fields, nf = F.length, T = m.node_types[0], iT = F.indexOf('type'), iN = F.indexOf('name'), iS = F.indexOf('self_size'), N_ = s.nodes, S = s.strings, g = new Map();
  for (let i = 0; i < N_.length; i += nf) { const t = T[N_[i + iT]], k = t + ':' + (t === 'string' || t === 'concatenated string' ? '(strings)' : S[N_[i + iN]].slice(0, 60)), e = g.get(k) || [0, 0]; e[0]++; e[1] += N_[i + iS]; g.set(k, e); } return g; };
const geo = () => p.evaluate(() => { const r = HOC.state; let sc = r.car.group.parent; while (sc.parent) sc = sc.parent; let o = 0; sc.traverse(() => o++); const i = (HOC.renderer || window.__renderer || {}).info; return { objects: o, geometries: i && i.memory ? i.memory.geometries : null, textures: i && i.memory ? i.memory.textures : null }; });
await p.goto(base + '/dragcars/index.html?drag=only&tier=high', { waitUntil: 'commit' }); await staged(); await p.waitForTimeout(1500);
const out = { heap: [], errs }; let A = null;
for (let i = 1; i <= n; i++) {
  await p.evaluate(() => document.getElementById('dfailr').click()); await p.waitForTimeout(150); await staged(); await p.waitForTimeout(400);
  if (i === 2 || i % 5 === 0) out.heap.push([i, await heap()]);
  if (snaps === '1' && i === 10) A = sum(await snap());
  if (snaps === '1' && i === n) { const B = sum(await snap()), d = []; for (const [key, [c, sz]] of B) { const a = A.get(key) || [0, 0]; if (sz - a[1] > 8000) d.push([key, c - a[0], sz - a[1]]); } d.sort((x, y) => y[2] - x[2]); out.top = d.slice(0, 24); }
}
out.geo = await geo(); const h = out.heap, from = h.find((x) => x[0] === 10) || h[1], to = h.at(-1); out.perRestartKB = Math.round((to[1] - from[1]) * 1024 / (to[0] - from[0]));
console.log(JSON.stringify(out)); await b.close(); await srv.stop(); process.exit(0);
