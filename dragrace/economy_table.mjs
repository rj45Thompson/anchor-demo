// node dragrace/economy_table.mjs [seed]   race by race for a newcomer who wins half their races: cash after the pay, what is affordable, what the player buys.
// The player buys the cheapest affordable part each time (the garage's own rules: garage.js payout, prices, needs). With "gaps" it prints the races between buys over 20 seeds.
// The rule the prices are held to: after the first buy something is affordable every 1-2 races through race 10, every 2-3 races after that (dragrace.test.mjs checks the 20-seed median and worst).
import * as G from './garage.js';
const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const FULL = (sv) => G.UPGRADE_KEYS.every((k) => G.levelOf(sv, G.FREE_CAR, k) >= G.UPGRADES[k].prices.length);
export function offers(sv) {
  const o = [];
  for (const k of G.UPGRADE_KEYS) { const p = G.priceOfNext(sv, sv.car, k); if (p !== null && G.canBuyUpgrade(sv, sv.car, k).ok) o.push({ what: k + ' ' + (G.levelOf(sv, sv.car, k) + 1), price: p, k }); }
  if (!sv.owned.tripo_hotrod && G.canBuyCar(sv, 'tripo_hotrod').ok) o.push({ what: 'Hot Rod', price: G.CARS.find((c) => c.key === 'tripo_hotrod').price, car: true });
  return o.sort((a, b) => a.price - b.price);
}
/** one newcomer: wins half their races (seeded coin, first 3 races 60 % like the beginner rivals), reaction 0.25-0.6 s, 0-2 perfect shifts */
export function play(seed, races = 30) {
  const r = rng(seed * 7919 + 3), sv = G.newSave(), rows = [], bought = [];
  for (let n = 1; n <= races; n++) {
    const won = r() < (n <= 3 ? 0.6 : 0.5), reaction = 0.25 + 0.35 * r(), perfects = Math.floor(r() * 3);
    const pay = G.payout({ finished: true, won, reaction_s: reaction, perfects }, sv.streak); G.applyPay(sv, pay, won);
    const before = offers(sv).map((o) => o.what + ' $' + o.price), cash = sv.cash, got = [];
    for (;;) {
      const o = offers(sv)[0]; if (!o) break;
      if (o.car) { G.buyCar(sv, 'tripo_hotrod'); sv.car = G.FREE_CAR; } else G.buyUpgrade(sv, sv.car, o.k);
      got.push(o.what); bought.push(n);
    }
    rows.push({ n, won, pay: pay.total, cash, afford: before, got, left: sv.cash });
  }
  return { rows, bought };
}
export function gaps(seeds = 20, races = 30) {
  const all = [], firstAt = [];
  for (let s = 1; s <= seeds; s++) {
    const { bought } = play(s, races), at = [...new Set(bought)];
    firstAt.push(at[0] ?? 99);
    all.push(at.map((n, i) => ({ n, gap: i ? n - at[i - 1] : null })));
  }
  return { all, firstAt };
}
if (process.argv[1] && process.argv[1].endsWith('economy_table.mjs')) {
  const seed = +process.argv[2] || 1, { rows } = play(seed);
  console.log('seed ' + seed + ': a newcomer who wins half; "affordable" is what the cash could buy that race');
  console.log('race  result  pay    cash   bought                            affordable (before buying)');
  for (const x of rows) console.log(String(x.n).padStart(3), ' ', (x.won ? 'win ' : 'loss'), ' ', ('$' + x.pay).padStart(6), ('$' + x.cash).padStart(7), ' ', x.got.join(', ').padEnd(32), x.afford.join('; '));
  // the gap rule, over 20 seeds: for each buy after the first, the races since the previous buy (by the race it happened in)
  const { all, firstAt } = gaps();
  const late = [], early = [];
  for (const a of all) for (const e of a) if (e.gap !== null) (e.n <= 10 ? early : late).push(e.gap);
  const med = (v) => { v = [...v].sort((a, b) => a - b); return v.length ? v[v.length >> 1] : 0; }, mx = (v) => Math.max(0, ...v);
  console.log('\n20 seeds: first buy at race', Math.min(...firstAt), '/', med(firstAt), '/', Math.max(...firstAt), '(min/median/max)');
  const p90 = (v) => { v = [...v].sort((a, b) => a - b); return v[Math.floor(v.length * 0.9)]; };
  console.log('races between buys, through race 10: median', med(early), '90 %', p90(early), 'worst', mx(early), '(n=' + early.length + ');  after race 10: median', med(late), '90 %', p90(late), 'worst', mx(late), '(n=' + late.length + ')');
  console.log('race of the last buy in 30 races (30 = not finished):', all.map((a) => a.length ? a[a.length - 1].n : 99).sort((a, b) => a - b).join(' '));
}
