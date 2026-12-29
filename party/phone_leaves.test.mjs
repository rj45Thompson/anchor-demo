// A phone that has been gone 30 s: its fruit becomes a computer player if CPU is on, otherwise the seat is empty; when the phone comes back it is a person again. Before: the seat stayed "human" (nobody played it) for good.
import { boot } from './test_harness.mjs';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
for (const cpu of [0, 1]) { globalThis.__fakeFam = null; const w = await boot({ query: cpu ? '?cpu=1' : '?', fps: 30 }); const p0 = w.pad(0), p1 = w.pad(1), p2 = w.pad(2); await w.until(() => false, 3);
  ok(w.P.isHuman(1) && w.P.isHuman(2), `cpu ${cpu}: three phones in: seats 1 and 2 are people`);
  w.pads.splice(w.pads.indexOf(p2), 1); await w.until(() => false, 20); ok(w.P.isHuman(2), `cpu ${cpu}: 20 s gone: still counted (a short drop-out)`);
  await w.until(() => false, 15); ok(!w.P.isHuman(2) && w.P.isHuman(1), `cpu ${cpu}: 35 s gone: not a person any more, the others still are`); ok(w.P.played(2) === !!cpu, `cpu ${cpu}: gone seat ${cpu ? 'plays as a computer player' : 'is empty (does not play)'}`);
  w.pads.push(p2); await w.until(() => false, 1); ok(w.P.isHuman(2) && w.P.played(2), `cpu ${cpu}: phone back: a person again, plays and scores`); }
console.log(bad ? 'PHONE LEAVES TEST FAILED' : 'PHONE LEAVES TEST PASSED'); process.exit(bad ? 1 : 0);
