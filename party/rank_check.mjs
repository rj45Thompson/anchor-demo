// who wins by CPU level: share of rounds won by the level-0 (best) .. level-3 (weakest) CPU; good = falling from about 40 % to 10 %
import { simulate, rank } from './framework.js';
const F = ['sprint', 'coinrain', 'echotiles', 'potato', 'redlight', 'quickmaths', 'colorclash', 'cakestack', 'balloon', 'hurdle', 'rps', 'heartbeat', 'swim', 'pitstop', 'limbo', 'balance', 'whack', 'boulder', 'magnet', 'pillow', 'numberrush', 'oddone'];
const N = +process.argv[2] || 80; console.log('game         level0 level1 level2 level3   flags');
for (const f of F) { const g = (await import('./games/' + f + '.js')).default, w = [0, 0, 0, 0]; let n = 0;
  for (let s = 1; s <= N; s++) { const r = simulate(g, { seed: s * 13 + 1 }), pl = rank(r.scores), top = pl.map((p, i) => (p === 0 ? i : -1)).filter((i) => i >= 0); if (top.length > 1) continue; n++; w[r.core.sk[top[0]]]++; }
  const p = w.map((x) => Math.round(x / n * 100)), fl = []; if (p[0] < p[3]) fl.push('INVERTED'); if (p[0] > 60) fl.push('level0 dominates'); if (p[0] - p[3] < 5) fl.push('level has no effect');
  console.log(g.id.padEnd(12), p.map((x) => String(x).padStart(5) + '%').join(' '), '  ', fl.join(' ')); }
