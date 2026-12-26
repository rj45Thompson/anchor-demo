// Presses made during the 3-2-1 must not fire on the first frame of play (review PARTY-6): shipped page in node (test_harness.mjs).
import { boot } from './test_harness.mjs';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
for (const g of ['sprint', 'oddone', 'magnet']) { const w = await boot({ query: `?game=${g}&cpu=0&players=2`, fps: 60 }); await w.until(() => w.P.mode === 'count', 20);
  for (let k = 0; k < 12; k++) { w.key('Space', true); await w.frame(); await w.frame(); w.key('Space', false); await w.frame(); await w.frame(); }
  await w.until(() => w.P.mode === 'play', 20); const c = w.P.core; let first = null; const st = c.step; c.step = (d, i) => { if (!first) first = { n: i[0].n, a: i[0].a }; st(d, i); }; await w.frame(); await w.frame();
  ok(first && !(first.n > 0) && !first.a, `${g}: 12 presses during 3-2-1, none after GO -> the first frame of play reads ${first ? first.n : '?'} presses`); }
console.log(bad ? 'LATCH TEST FAILED' : 'LATCH TEST PASSED'); process.exit(bad ? 1 : 0);
