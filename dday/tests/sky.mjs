// How long a good gunner sits with nothing to shoot, before the flak starts.  node dday/tests/sky.mjs
// The gunner downs one fighter every 2.5 s of having one inside RANGE. Exit 1 when the longest empty sky is 14 s or more.
import {newBattle, stepBattle, stepLull, FLAK, WAVES} from '../js/rules.js';
const RANGE = 1500, DT = 1 / 30;
let worst = 0, first = null, bad = 0;
for (const seed of [1944, 7, 99, 2024, 31]) {
  const b = newBattle(seed); let empty = 0, gun = 2.5, at = 0, real = 0;
  while (b.phase === 'run' && b.t < FLAK.from) {
    b.damage = 0; stepBattle(b, DT); stepLull(b, DT); real += DT;
    const near = b.enemies.filter((e) => e.state !== 'down' && Math.hypot(...e.p) < RANGE);
    if (near.length) {
      if (first === null) first = real;
      empty = 0;
      if ((gun -= DT) <= 0) { gun = 2.5; near[0].state = 'down'; near[0].fallT = 0; b.kills++; }
    } else { empty += DT; if (empty > worst) { worst = empty; at = b.t; } }
  }
  console.log(`seed ${seed}: run to the flak took ${real.toFixed(0)} s, longest empty sky so far ${worst.toFixed(1)} s`);
}
const check = (c, what) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + what); };
check(first < 7, `somebody is in range within 7 s of the run starting (${first.toFixed(1)} s)`);
check(worst < 14, `the longest empty sky before the flak is under 14 s (${worst.toFixed(1)} s)`);
process.exit(bad ? 1 : 0);
