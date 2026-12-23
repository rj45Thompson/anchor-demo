// A turn must not play slower: the hit direction flips AT ONCE. Foe on the left, Suds facing right: stick left + a blow in the same frame. The body is facing him on that frame
// and the first blow lands on its normal frame. Every blow, from every side.   node brawler/tests/turnhit.mjs
import * as C from '../core.js';
const DT = 1 / 60; let bad = 0; const check = (c, w) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + w); };
for (const side of [-1, 1]) for (const move of ['jab', 'hook', 'upper', 'front', 'kick', 'heavykick']) {
  const g = C.newGame({seed: 51}); g.spawnT = 1e9; g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.x += 50; }); const p = g.players[0]; p.hp = 1e5; for (let i = 0; i < 40; i++) C.step(g, DT, [{}]);
  p.face = -side; const e = C.spawnForTest(g, 'baker', p.x + side * 1.0, p.z); e.hp = 1e5; e.goal = null; let faced = null, hitAt = null;
  for (let f = 0; f < 60; f++) { e.x = p.x + side * 1.0; e.vx = 0; e.goal = null; if (e.state === 'attack') { e.state = 'idle'; e.hits = null; } /* a dummy: he stands and takes it */ C.step(g, DT, [f === 0 ? {x: side, move} : {x: side}]); if (f === 0) faced = p.face; if (hitAt === null && g.events.some((v) => (v.type === 'hit' || v.type === 'block') && v.id === e.id)) hitAt = f; }
  const want = Math.round(C.MOVES[move].a * 60);
  check(faced === side && hitAt !== null && hitAt <= want + 3, `${move} toward ${side < 0 ? 'left' : 'right'} while facing away: faces him on frame 0, lands on frame ${hitAt} (startup ${want})`);
}
console.log(bad ? `FAIL ${bad}` : 'ok   a turn never delays the hit'); process.exit(bad ? 1 : 0);
