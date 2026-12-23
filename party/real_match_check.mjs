import { simulate, Match } from './framework.js';
import sprint from './games/sprint.js'; import hurdle from './games/hurdle.js'; import whack from './games/whack.js'; import clash from './games/colorclash.js'; import swim from './games/swim.js';
const G = [sprint, hurdle, whack, clash, swim], m = new Match(G, 5);
for (const g of G) { const r = simulate(g, { seed: 11 }); const pts = m.record(r.scores); console.log(g.id.padEnd(7), 'scores', r.scores.map((s) => Math.round(s * 10) / 10).join(' '), '-> points', pts.join(' ')); }
console.log('totals', m.total.join(' '), 'champion seat', m.champion());
