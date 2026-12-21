import { simulate, rank, Match, pickRandom, SEATS } from './framework.js';
import sprint from './games/sprint.js'; import coin from './games/coinrain.js'; import echo from './games/echotiles.js'; import potato from './games/potato.js'; import red from './games/redlight.js';
import maths from './games/quickmaths.js'; import clash from './games/colorclash.js'; import cake from './games/cakestack.js'; import balloon from './games/balloon.js'; import hurdle from './games/hurdle.js';
import rps from './games/rps.js'; import heart from './games/heartbeat.js'; import swim from './games/swim.js'; import pit from './games/pitstop.js'; import limbo from './games/limbo.js';
import balance from './games/balance.js';import whack from './games/whack.js';import boulder from './games/boulder.js';import magnet from './games/magnet.js';import rocket from './games/rocket.js';
const G = [sprint, coin, echo, potato, red, maths, clash, cake, balloon, hurdle, rps, heart, swim, pit, limbo, balance, whack, boulder, magnet, rocket]; let bad = 0; const ok = (c, m) => { if (!c) { console.log('FAIL', m); bad++; } };
ok(JSON.stringify(rank([5, 9, 9, 1])) === '[2,0,0,3]', 'rank ties'); const m = new Match(G, 2); m.record([1, 2, 3, 4]); ok(m.total.join() === '1,2,3,4', 'points'); ok(pickRandom(G, 5, 3).length === 5, 'pick');
for (const g of G) { const a = simulate(g, { seed: 5 }), b = simulate(g, { seed: 5 });
  ok(a.done, g.id + ' finishes'); ok(JSON.stringify(a.scores) === JSON.stringify(b.scores), g.id + ' deterministic'); ok(a.scores.length === SEATS && a.scores.every(Number.isFinite), g.id + ' scores finite');
  ok(a.t <= g.secs + 1, g.id + ' within ' + g.secs + 's got ' + a.t.toFixed(1)); const dis = new Set(); for (let s = 1; s <= 12; s++) dis.add(simulate(g, { seed: s }).scores.join()); ok(dis.size > 3, g.id + ' varies by seed');
  ok(simulate(g, { seed: 2 }).scores.some((s) => s > 0), g.id + ' non-vacuous: bots score');
  const idle = simulate(g, { seed: 2, humans: 4 }); ok(idle.done, g.id + ' ends with idle humans'); console.log(g.id, a.scores.map((x) => +x.toFixed(1)).join(' '), a.t.toFixed(1) + 's', 'idle', idle.scores.map((x) => +x.toFixed(1)).join(' ')); }
console.log(bad ? bad + ' failures' : 'ALL PASS'); process.exit(bad ? 1 : 0);
