// A wave holds the players between two lines (g.lock); a foe that has walked in must be held inside the same lines (with a margin), not strike from outside.
//   node brawler/tests/foefence.mjs   Player pushes at the line for 60 s, one rat: share of time the rat is outside the lines, and blows landed from outside.
import * as C from '../core.js';
const DT = 1 / 60; let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
for (const side of [1, -1]) for (const seed of [3, 11]) {
  const g = C.newGame({seed}), p = g.players[0]; C.enterArea(g, 'yards', 28); p.hp = 1e9;
  g.fighters = g.fighters.filter((f) => f.player >= 0); g.spawned = 0;
  let steps = 0; while (!g.lock && steps++ < 600) C.step(g, DT, [{}]);
  if (!g.lock) { ok(false, 'a wave locks the street'); continue; }
  for (const f of g.fighters) if (f.team === 1) f.state = 'ko';
  const rat = C.spawnForTest(g, 'pigeon', side > 0 ? g.lock.hi + 2.2 : g.lock.lo - 2.2, p.z); rat.hp = rat.max = 1e9; g.spawnT = 1e9;   // the last rat of the wave, standing outside
  const lo = g.lock.lo, hi = g.lock.hi; let out = 0, n = 0, hitsOut = 0;
  for (let t = 0; t < 60; t += DT) {
    p.x = Math.min(Math.max(p.x, lo), hi); g.events = [];
    C.step(g, DT, [{x: side * 0.5}]);
    if (rat.x < lo - 0.4 || rat.x > hi + 0.4) { out++; if (rat.state === 'attack') hitsOut++; } n++;
    for (const e of g.events) if (e.type === 'hit' && e.id === p.id && (rat.x < lo - 0.4 || rat.x > hi + 0.4)) hitsOut += 100;
  }
  ok(out / n < 0.05 && hitsOut === 0, `side ${side} seed ${seed}: the rat is outside the lines ${(100 * out / n).toFixed(0)}% of 60 s, attacking from outside ${hitsOut % 100} frames, blows landed from outside ${Math.floor(hitsOut / 100)}`);
}
process.exit(bad ? 1 : 0);
