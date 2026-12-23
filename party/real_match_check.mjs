// node party/real_match_check.mjs [matches=20]: bot-only rounds over every game: share of draws, winners per seat, games a seat wins too often / never
import { simulate, rank } from './framework.js';
const F = ['sprint', 'coinrain', 'echotiles', 'potato', 'redlight', 'quickmaths', 'colorclash', 'cakestack', 'balloon', 'hurdle', 'rps', 'heartbeat', 'swim', 'pitstop', 'limbo', 'balance', 'whack', 'boulder', 'magnet', 'pillow', 'numberrush', 'oddone'];
const N = +process.argv[2] || 20;
console.log('game'.padEnd(11), 'draw%', ' wins S0 S1 S2 S3', ' flags');
let bad = 0;
for (const f of F) {
  const g = (await import('./games/' + f + '.js')).default, w = [0, 0, 0, 0]; let draws = 0;
  for (let s = 1; s <= N; s++) { const r = simulate(g, { seed: s * 13 + 1 }), pl = rank(r.scores), top = pl.map((p, i) => (p === 0 ? i : -1)).filter((i) => i >= 0); if (top.length > 1) { draws++; continue; } w[top[0]]++; }
  const dec = N - draws, flags = []; if (draws / N > .1) flags.push('DRAWS'); if (dec && Math.max(...w) / dec > .5) flags.push('SEAT>' + w.indexOf(Math.max(...w))); if (dec && w.some((x) => x === 0)) flags.push('NEVER:' + w.map((x, i) => (x ? '' : i)).join('')); if (flags.length) bad++;
  console.log(g.id.padEnd(11), String(Math.round(draws / N * 100)).padStart(4) + '%', '     ', w.map((x) => String(x).padStart(2)).join(' '), ' ', flags.join(' '));
}
console.log(bad + ' games flagged');
