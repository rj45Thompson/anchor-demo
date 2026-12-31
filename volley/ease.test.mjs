// The help in a first match (ease.js): somebody clumsy (random stick, random buttons) scores 3 or more of 11 in round 1 of the cup, a good player loses nothing by it, and it ends.   node volley/ease.test.mjs
import { TEAMS, newMatch, step, think, DT } from './core.js';
import { Ease, DONE } from './ease.js';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const mid = (L, k = 0.5) => [...L].sort((a, b) => a - b)[Math.floor((L.length - 1) * k)];
let close = 0, frames = 0;
function play(n, help, clumsy = true, away = false) {
  let s = n * 7 + 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647; r();
  const m = newMatch({ teams: [TEAMS[1], TEAMS[0]], humans: [0, null, null, null], seed: n + 1, to: 11 }); for (const p of m.players) p.skill = p.team ? 0.32 : 0.78;
  const E = help ? new Ease() : null; let turn = 0, next = 0, k = 0, mx = 0, mz = 0;
  while (m.phase !== 'over' && m.t < 900) {
    let inp = { mx, mz, a: false, b: false };
    if (away) inp = { mx: 0, mz: 0, a: false, b: false }; else if (!clumsy) inp = think(m, m.players[0], DT); else {
      if (m.t >= turn) { turn = m.t + 1.85; next = m.t + 0.6; k = 0; const g = [0, 0, 0.4, -0.4, 3.14, 2.6, 1.57, -1.57][(r() * 8) | 0]; mx = Math.cos(g); mz = Math.sin(g); }
      if (k < 5 && m.t >= next) { next += 0.23; k++; if (r() < 0.75) inp.a = true; else inp.b = true; } }
    step(m, [E ? E.help(m, inp) : inp]); m.events.length = 0; if (m.phase === 'rally') { frames++; close += Math.abs(m.players[0].x - m.players[1].x) < 0.9; } }
  return { score: m.score, own: E?.own, on: E?.on };
}
const N = 80, run = (...o) => Array.from({ length: N }, (_, n) => play(n, ...o)), pts = (L) => L.map((g) => g.score[0]);
const before = run(false), after = run(true); ok(mid(pts(before)) <= 1, `without help the clumsy one gets ${mid(pts(before))} of 11 (middle of ${N} matches)`);
ok(mid(pts(after)) >= 3 && mid(pts(after), 0.1) >= 3, `with help ${mid(pts(after))} of 11, in the worst tenth ${mid(pts(after), 0.1)}`);
ok(after.filter((g) => g.score[0] > g.score[1]).length < N * 0.4, `and still loses most matches (${after.filter((g) => g.score[0] > g.score[1]).length} of ${N} won)`);
ok(close / frames < 0.09, `you and your mate stand in front of each other in ${(100 * close / frames).toFixed(1)} % of the rally (before the lanes 12.6 %)`);
const idle = run(true, true, true), most = Math.max(...pts(idle)); ok(!idle.some((g) => g.score[0] > g.score[1]) && mid(pts(idle)) <= 2, `an untouched phone loses all ${N} matches, ${mid(pts(idle))}-11 in the middle, ${most} points at the most`);
const g0 = run(false, false), g1 = run(true, false), won = (L) => L.filter((g) => g.score[0] > g.score[1]).length; ok(won(g1) >= won(g0) - N * 0.1, `a good player is not held back by it: ${won(g1)} wins with, ${won(g0)} without`);
const E = new Ease(), m = newMatch({ seed: 1 }), inp = { mx: 1, mz: 0, a: true, b: true }; E.own = DONE + 8; ok(E.help(m, inp) === inp, `after ${DONE + 8} own hits it is gone: the press goes through untouched`);
process.exit(bad ? 1 : 0);
