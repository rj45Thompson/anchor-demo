// node dragrace/economy_sim.mjs   the garage's money curve: two newcomers x 20 seeds, the race number of each purchase (garage.js payout + prices; the strip is not run)
// careful: reaction 0.30-0.55 s, 0-2 perfect shifts, wins 60 % of the first 3 races (the beginner rivals) and 50 % after; weak: reaction 0.55-1.0 s, 0-1 perfects, wins 30 %.
// buys, in order: tyres, engine, nitrous, weight, turbo (level 1 each), then the Hot Rod; always the first thing it can afford in that order
import * as G from './garage.js';
const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const ORDER = ['tyres', 'engine', 'nitrous', 'weight', 'turbo'];
export function run(persona, seed, races = 20) {
  const r = rng(seed * 7919 + (persona === 'careful' ? 1 : 2)), sv = G.newSave(), at = {}, streakWin = persona === 'careful' ? [0.6, 0.5] : [0.3, 0.3];
  for (let n = 1; n <= races; n++) {
    const careful = persona === 'careful', won = r() < streakWin[n <= 3 ? 0 : 1];
    const reaction = careful ? 0.3 + 0.25 * r() : 0.55 + 0.45 * r(), perfects = careful ? Math.floor(r() * 3) : Math.floor(r() * 2);
    G.applyPay(sv, G.payout({ finished: true, won, reaction_s: reaction, perfects }, sv.streak), won);
    for (;;) {
      let bought = false;
      for (const k of ORDER) if (G.levelOf(sv, sv.car, k) === 0 && G.canBuyUpgrade(sv, sv.car, k).ok) { G.buyUpgrade(sv, sv.car, k); at[k] = n; bought = true; break; }
      if (!bought && ORDER.every((k) => G.levelOf(sv, G.FREE_CAR, k) > 0) && !at.hotrod && G.canBuyCar(sv, 'tripo_hotrod').ok) { G.buyCar(sv, 'tripo_hotrod'); at.hotrod = n; bought = true; sv.car = G.FREE_CAR; }
      if (!bought) break;
    }
  }
  return at;
}
if (process.argv[1] && process.argv[1].endsWith('economy_sim.mjs')) {
  for (const p of ['careful', 'weak']) {
    const rows = Array.from({ length: 20 }, (_, i) => run(p, i + 1));
    console.log('\n' + p + ' newcomer, 20 seeds: the race number of each purchase (min / median / max), first and second purchase of any kind');
    const cols = [...ORDER, 'hotrod'];
    for (const k of cols) { const v = rows.map((x) => x[k] ?? 99).sort((a, b) => a - b); console.log(k.padEnd(8), v[0], '/', (v[9] + v[10]) / 2, '/', v[19]); }
    const first = rows.map((x) => Math.min(...cols.map((k) => x[k] ?? 99))).sort((a, b) => a - b), second = rows.map((x) => cols.map((k) => x[k] ?? 99).sort((a, b) => a - b)[1]).sort((a, b) => a - b);
    console.log('first buy of any kind', first[0], '/', (first[9] + first[10]) / 2, '/', first[19], '   second', second[0], '/', (second[9] + second[10]) / 2, '/', second[19]);
  }
}
