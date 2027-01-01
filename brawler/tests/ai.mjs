// RJ 12-18: each kind of enemy fights its own way. Measured while they wait for their turn: the Butcher crowds you, the Suit keeps away and backs off after a blow,
// the Dock Rat circles wide and the Enforcer holds his guard up more.
import * as C from '../core.js';
let bad = 0; const check = (c, what) => { if (!c) { bad++; console.log('FAIL ' + what); } else console.log('ok   ' + what); };
const SEEDS = 12;   // one seed is a throw of the dice (the Suit's distance differs by 0.35 m from seed to seed): the mean of twelve minutes
function profile(kind) { const r = Array.from({length: SEEDS}, (_, i) => minute(kind, (i + 1) * 11)); return {dist: r.reduce((a, x) => a + x.dist, 0) / SEEDS, block: r.reduce((a, x) => a + x.block, 0) / SEEDS}; }
function minute(kind, seed) {
  const g = C.newGame({seed}); g.beaten = ['bigcoo']; const p = g.players[0]; p.x = 20; p.z = 2; g.spawnT = 1e9;
  const e = C.makeFighterForTest ? null : null;
  const f = C.spawnForTest(g, kind, 26, 2);
  let wait = 0, dist = 0, block = 0, n = 0, back = 0, prev = f.state;
  for (let t = 0; t < 60 * 60; t++) {
    p.hp = 120; p.x = 20; p.z = 2; if (f.state === 'ko') { f.state = 'idle'; f.hp = C.maxHp(f); }
    C.step(g, 1 / 60, [{}]);
    if (!f.goal && !(p.safe > 0) && ['idle', 'walk', 'block'].includes(f.state)) { wait++; dist += Math.abs(f.x - p.x); }
    if (f.state === 'block') block++;
    n++;
  }
  return {dist: dist / Math.max(1, wait), block: block / n};
}
const P = Object.fromEntries(['pigeon', 'baker', 'karate', 'presser'].map((k) => [k, profile(k)]));
console.log(JSON.stringify(P));
check(P.karate.dist - P.baker.dist > 0.8, `the Suit waits further away than the Butcher (${P.karate.dist.toFixed(1)} vs ${P.baker.dist.toFixed(1)})`);
check(P.pigeon.dist > P.baker.dist + 0.1, `the Dock Rat circles wider than the Butcher (${P.pigeon.dist.toFixed(1)} vs ${P.baker.dist.toFixed(1)})`);   // everybody steps back while the hero gets up, so the two are closer together than they were (0.2)
check(P.presser.block > P.baker.block + 0.01, `the Enforcer guards more than the Butcher (${P.presser.block.toFixed(2)} vs ${P.baker.block.toFixed(2)})`);
process.exit(bad ? 1 : 0);
