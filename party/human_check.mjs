// node party/human_check.mjs [runs=40]: one human seat (0) + 3 CPUs. 'nothing' = the human does nothing; 'careful' = the human plays like the best / second best CPU level.
import { rng, SEATS, lagBots } from './framework.js';
const F = ['sprint', 'coinrain', 'echotiles', 'potato', 'redlight', 'quickmaths', 'colorclash', 'cakestack', 'balloon', 'hurdle', 'rps', 'heartbeat', 'swim', 'pitstop', 'limbo', 'balance', 'whack', 'boulder', 'magnet', 'pillow', 'numberrush', 'oddone'];
const N = +process.argv[2] || 40;
function run(g, seed, mode) {
  const core = g.make(seed, 4), r = rng(seed + 7); const perm = mode === 'careful0' ? [0, 1, 2, 3] : mode === 'careful1' ? [1, 0, 2, 3] : [3, 0, 1, 2]; core.sk = perm; const raw = core.bot; if (g.lag) { core.lagBase = g.lag; lagBots(core); } const lagged = core.bot; let t = 0; const dt = 1 / 30; const inp = [0, 1, 2, 3].map(() => ({ a: false, h: false, x: 0, y: 0 }));
  while (!core.done && t < 90) { for (let i = 0; i < 4; i++) { Object.assign(inp[i], { a: false, h: false, x: 0, y: 0, cell: -1 }); if (i > 0 || mode !== 'nothing') Object.assign(inp[i], (i === 0 ? raw : lagged)(i, t, r)); } core.step(dt, inp); t += dt; }
  const s = core.score, top = Math.max(...s), winners = s.map((v, i) => (v === top ? i : -1)).filter((i) => i >= 0);
  return { win: winners.includes(0) && winners.length === 1 ? 1 : winners.includes(0) ? 0.5 : 0, last: s[0] === Math.min(...s) ? 1 : 0, secs: t };
}
console.log('game        nothing: win% last% | careful(best CPU level): win% | careful(2nd best): win%  | flags');
let bad = 0;
for (const f of F) {
  const g = (await import('./games/' + f + '.js')).default, agg = (m) => { let w = 0, l = 0; for (let s = 1; s <= N; s++) { const x = run(g, s * 17 + 3, m); w += x.win; l += x.last; } return [Math.round(w / N * 100), Math.round(l / N * 100)]; };
  const a = agg('nothing'), b = agg('careful0'), c = agg('careful1'), flags = [];
  if (a[0] > 5) flags.push('NOTHING WINS ' + a[0] + '%'); if (a[1] < 60) flags.push('doing nothing is rarely last'); if (b[0] > 70) flags.push('careful always wins'); if (c[0] < 20) flags.push('careful 2nd best rarely wins'); if (b[0] < 30) flags.push('careful best CPU level < 30%');
  if (flags.length) bad++;
  console.log(g.id.padEnd(11), String(a[0]).padStart(4) + '%', String(a[1]).padStart(4) + '%      ', String(b[0]).padStart(4) + '%                 ', String(c[0]).padStart(4) + '%               ', flags.join('; '));
}
console.log(bad + ' flagged');
