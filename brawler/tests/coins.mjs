// Spin Street pays about one buy ($30, the cheapest gear) before the Docks.   node brawler/tests/coins.mjs
import * as C from '../core.js';
const sums = [];
for (let s = 1; s <= 40; s++) {
  const g = C.newGame({seed: s * 13}); let tot = 0;
  for (let i = 0; i < 3; i++) { const f = C.spawnForTest(g, 'pigeon', 5, 2); f.hp = 1; C.damage(g, f, 50, 1, 2, false, g.players[0]); for (const c of g.coins) tot += c.value || 0; g.coins = []; }
  sums.push(tot);
}
const mn = Math.min(...sums), mean = sums.reduce((a, b) => a + b) / sums.length;
console.log(`3 rats on Spin pay ${mn}-${Math.max(...sums)}, mean ${mean.toFixed(0)}`);
console.log(mn >= 24 && mean >= 30 ? 'ok   enough for one buy' : 'FAIL too little coin before the Docks'); process.exit(mn >= 24 && mean >= 30 ? 0 : 1);
