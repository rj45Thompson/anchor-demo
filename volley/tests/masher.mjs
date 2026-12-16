// How often somebody who only spams the hit button, and never moves, wins on NORMAL. node volley/tests/masher.mjs [matches]
// Exits 1 if mashing wins more than 15% of its matches.
import {TEAMS, newMatch, step, DT} from '../core.js';
const N = +process.argv[2] || 200;
let won = 0, points = [0, 0];
for (let n = 0; n < N; n++) {
  const m = newMatch({teams: [TEAMS[1], TEAMS[2]], humans: [0, null, null, null], seed: n + 1, to: 15, serving: n & 1});
  for (const p of m.players) p.skill = p.team ? 0.6 : 0.78;
  let next = 0;
  for (let t = 0; t < 120 * 2400 && m.phase !== 'over'; t++) {
    let a = false;
    if ((next -= DT) <= 0) { a = true; next = 0.25; }
    step(m, [{mx: 0, mz: 0, a, b: false}]);
    m.events.length = 0;
  }
  if (m.winner === 0) won++;
  points[0] += m.score[0]; points[1] += m.score[1];
}
const pct = Math.round(100 * won / N);
console.log(`masher wins ${pct}% of ${N} matches (points ${points[0]}-${points[1]})`);
process.exit(pct > 15 ? 1 : 0);
