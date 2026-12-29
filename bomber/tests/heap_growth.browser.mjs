// Bakudan Bash B149: JS heap after GC over several matches. 12-29 numbers (this harness, swiftshader): old 14.1 MB at 2 min -> 17.8 at 6.5 min (+4.5 per 5 min); fixed 11.4 -> 11.8 (+0.4).
// node bomber/tests/heap_growth.browser.mjs <repo dir> <snapshots 0|1> <seconds>   (inside a browser turn; 1 = also two heap snapshots at 120 s and 300 s, compared by constructor)
// node heap.mjs <dir> <snapshots:0|1> <seconds>   plays Bakudan Bash match after match and reads the JS heap (after GC) every 30 s; optional heap snapshots at 120 s and 300 s, compared by constructor
import {startServe} from '../../kit/serve.mjs';
import fs from 'node:fs';
const {chromium} = await import('file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs');
const [dir, snaps = '0', secs = '420'] = process.argv.slice(2), srv = await startServe({dir, minutes: 14}), base = srv.url.replace(/\/$/, '');
const b = await chromium.launch({executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--js-flags=--expose-gc']});
const ctx = await b.newContext({viewport: {width: 844, height: 390}, hasTouch: true, isMobile: true}), p = await ctx.newPage(), errs = [];
p.on('pageerror', (e) => errs.push(String(e).slice(0, 120))); const cdp = await ctx.newCDPSession(p);
await p.goto(base + '/bomber/'); await p.waitForFunction(() => window.__bb && !document.body.classList.contains('booting'), null, {timeout: 60000});
const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage'); const u = await cdp.send('Runtime.getHeapUsage'); return +(u.usedSize / 1048576).toFixed(1); };
const snap = async () => { const chunks = []; const h = (e) => chunks.push(e.chunk); cdp.on('HeapProfiler.addHeapSnapshotChunk', h); await cdp.send('HeapProfiler.takeHeapSnapshot', {reportProgress: false}); cdp.off('HeapProfiler.addHeapSnapshotChunk', h); return JSON.parse(chunks.join('')); };
const sum = (s) => { const m = s.snapshot.meta, F = m.node_fields, nf = F.length, T = m.node_types[0], iT = F.indexOf('type'), iN = F.indexOf('name'), iS = F.indexOf('self_size'), N = s.nodes, S = s.strings, g = new Map(); for (let i = 0; i < N.length; i += nf) { const k = T[N[i + iT]] + ':' + (T[N[i + iT]] === 'string' || T[N[i + iT]] === 'concatenated string' ? '(strings)' : S[N[i + iN]].slice(0, 60)), e = g.get(k) || [0, 0]; e[0]++; e[1] += N[i + iS]; g.set(k, e); } return g; };
const rounds = [{couch: false, online: false, map: 0, rules: 'ffa', target: 3, cpu: 'normal', rivals: '3'}, {couch: false, online: false, map: 1, rules: 'ffa', target: 1, cpu: 'easy', rivals: '1'}, {couch: false, online: false, map: 2, rules: 'teams', target: 3, cpu: 'normal', rivals: '3'}];
const t0 = Date.now(), out = {heap: [], errs}; let nextMatch = 0, nextHeap = 30, k = 0, A = null;
while ((Date.now() - t0) / 1000 < +secs) {
  const s = (Date.now() - t0) / 1000;
  if (s >= nextMatch) { await p.evaluate((c) => window.__bb.start(c), rounds[k++ % 3]).catch(() => {}); nextMatch = s + 50; }
  for (const key of ['KeyD', 'KeyS', 'KeyA', 'KeyW']) { await p.keyboard.down(key); await p.waitForTimeout(260); await p.keyboard.up(key); if (Math.random() < 0.5) await p.keyboard.press('Space'); }
  if (s >= nextHeap) { out.heap.push([Math.round(s), await heap()]); nextHeap += 30; }
  if (snaps === '1' && !A && s >= 120) A = sum(await snap()), out.snapA = Math.round(s);
  if (snaps === '1' && A && !out.top && s >= 300) { const B = sum(await snap()), d = []; for (const [key, [n, sz]] of B) { const a = A.get(key) || [0, 0]; if (sz - a[1] > 20000) d.push([key, n - a[0], sz - a[1]]); } d.sort((x, y) => y[2] - x[2]); out.top = d.slice(0, 14); }
}
console.log(JSON.stringify(out)); await b.close(); await srv.stop();
