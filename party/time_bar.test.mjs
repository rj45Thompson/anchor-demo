// The rounds that have a hidden time limit tell it: core.limit() gives [left, total] and the page shows the bar (red in the last third); no bar when there is no limit.
import { boot } from './test_harness.mjs'; import { GAMES } from './main_games.mjs'; import { SEATS } from './framework.js';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
for (const id of ['echo', 'maths', 'clash', 'rps']) { const g = GAMES.find((x) => x.id === id); const c = g.make(5, SEATS); ok(typeof c.limit === 'function', `${id}: has a time limit that is told (core.limit)`); let seen = false; const inp = [0, 1, 2, 3].map(() => ({ a: false, h: false, x: 0, y: 0, n: 0, cell: -1 }));
  for (let f = 0; f < 60 * 40 && !seen; f++) { c.step(1 / 30, inp); const L = c.limit(); if (L) { seen = L[1] > 0 && L[0] <= L[1]; } } ok(seen, `${id}: limit() reports [left, total] during the timed part`); }
globalThis.__fakeFam = null; const w = await boot({ query: '?game=clash&players=2', fps: 30 }); w.pad(0); w.pad(1); await w.until(() => w.P.mode === 'play', 40); await w.until(() => !w.$('tbar').hidden, 20);
ok(!w.$('tbar').hidden, 'the bar is on screen during a question'); const w1 = w.$('tbar').firstChild.style.transform; await w.until(() => w.$('tbar').classList.contains('red'), 8); ok(w.$('tbar').classList.contains('red'), `turns red in the last third (scale ${w1} -> ${w.$('tbar').firstChild.style.transform})`);
console.log(bad ? 'TIME BAR TEST FAILED' : 'TIME BAR TEST PASSED'); process.exit(bad ? 1 : 0);
