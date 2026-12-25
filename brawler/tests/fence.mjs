// Versus: both players have the SAME fence (the street's length, minus 0.6 m each side). The wider limit is for story enemies walking in.   node brawler/tests/fence.mjs
import * as C from '../core.js';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
for (const who of [0, 1]) for (const dir of [-1, 1]) {
  const g = C.newGame({versus: true}), L = C.AREAS[g.area].length, lo = 0.6, hi = L - 0.6;
  g.players[0].x = dir < 0 ? L / 2 + 3 : L / 2 - 3; g.players[1].x = dir < 0 ? L / 2 - 3 : L / 2 + 3;   // the walker has the whole street ahead of him and the other player behind
  for (let i = 0; i < 60 * 14; i++) { const inp = [{}, {}]; inp[who] = {x: dir}; C.step(g, 1 / 60, inp); g.players.forEach((p) => { p.hp = 1e9; }); }
  const x = g.players[who].x;
  ok(x >= lo - 0.05 && x <= hi + 0.05, `versus, P${who + 1} walking ${dir < 0 ? 'left' : 'right'} ends at ${x.toFixed(2)}, the fence is [${lo}, ${hi.toFixed(1)}]`);
}
{ const g = C.newGame({area: 'spin'}), L = C.AREAS.spin.length; const e = C.spawnForTest(g, 'baker', L + 1.5, 2); e.hp = e.max = 1e9; C.step(g, 1 / 60, [{}]); ok(e.x > L - 0.6, `story: an enemy walking in from past the street end is not clamped in at once (${e.x.toFixed(2)} of ${L})`); }
process.exit(bad ? 1 : 0);
