// node dragrace/rival_sim.mjs [seeds]   12-26 (the lobby): a clumsy, an average and a good driver, 10 races each, buying sensibly: the share of races won, by race number,
// with the old rival (the first-win ease only, e99de02a) and the new one (rivals.js fairRival: the same driving beats it after a purchase, the margin shrinking with every win).
// The strip is not run: the player's quarter is the sim's own house run for the car with the parts it owns (garage_balance.mjs et) plus the driver's cost over it; the rival is
// Marge's house run on the strip (11.725 s, reacting 0.417 s, measured in the page's own harness) leaving 0.62 s (+-0.08) after the green.
import * as G from './garage.js';
import { gainOf } from './garage_gain.js';
import { et } from './garage_balance.mjs';
import { pickRival, easeFirstWin, fairRival, FAIR } from '../dragcars/rivals.js';
const SEEDS = +process.argv[2] || 300, RACES = 10;
const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296), gauss = (r) => { let a = 0; for (let i = 0; i < 6; i++) a += r(); return (a - 3) / 0.7071; };
// the driver's cost over the sim's best run (s) and the start (s). good ~ the house driver (it ran 12.72 s on the stock car: the sim's own 12.73); clumsy = the 14.8 s run of the grader
const DRIVERS = {
  clumsy: { cost: [2.0, 0.6], react: [0.75, 0.22], foul: 0.08, perfects: 0 },
  average: { cost: [0.7, 0.3], react: [0.5, 0.12], foul: 0.02, perfects: 1 },
  good: { cost: [0.05, 0.15], react: [0.35, 0.07], foul: 0, perfects: 2 },
};
const RIVAL = { reaction_s: 0.4167, quarter_s: 11.725 }, MARGE = pickRival('tripo_muscle', ['tripo_muscle', 'tripo_hotrod'], 0, () => 0.5);
const memo = new Map(), houseQ = (upg) => { const k = JSON.stringify(upg); if (!memo.has(k)) memo.set(k, et(G.FREE_CAR, upg).quarter_s); return memo.get(k); };
const buySensibly = (sv) => {
  for (;;) {
    let best = null;
    for (const k of G.UPGRADE_KEYS) {
      if (k === 'nitrous') continue;
      const lvl = G.levelOf(sv, sv.car, k), t = G.canBuyUpgrade(sv, sv.car, k), g = lvl < G.UPGRADES[k].prices.length ? gainOf(sv.car, k, lvl + 1) : null;
      if (!t.ok || !g || g[1] > -0.05) continue;
      const v = -g[1] / G.priceOfNext(sv, sv.car, k); if (!best || v > best.v) best = { k, v };
    }
    if (!best) return; G.buyUpgrade(sv, sv.car, best.k);
  }
};
function career(driver, seed, mode) {
  const r = rng(seed * 7919 + driver.length), D = DRIVERS[driver], sv = G.newSave(), out = [];
  let last = null;
  for (let n = 1; n <= RACES; n++) {
    const upg = { ...G.emptyUpg(), ...sv.owned[sv.car] }, q = houseQ(upg) + Math.max(-0.2, D.cost[0] + D.cost[1] * gauss(r)), react = Math.max(0.0, D.react[0] + D.react[1] * gauss(r)), foul = r() < D.foul;
    let rv = easeFirstWin(pickRival('tripo_muscle', ['tripo_muscle', 'tripo_hotrod'], n - 1, () => r()), sv.wins);
    const gainS = G.freshLines(sv, sv.car, gainOf).reduce((a, f) => a + (f.dq === null ? 0 : -f.dq), 0);
    if (mode === 'new') rv = fairRival(rv, RIVAL, last, sv.wins, gainS);
    const mine = react + q, theirs = RIVAL.reaction_s + rv.reaction + RIVAL.quarter_s, won = !foul && mine < theirs;
    out.push({ won, bought: G.freshLines(sv, sv.car, gainOf).length > 0, mine, theirs, tuned: !!rv.tuned });
    G.clearFresh(sv, sv.car);
    G.applyPay(sv, G.payout({ finished: !foul, foul, won, reaction_s: foul ? -0.1 : react, perfects: D.perfects }, sv.streak), won);
    const exp = mode === 'new' && rv.expect !== undefined ? rv.expect : last && Number.isFinite(last.at) ? last.at : null;   // the page keeps a running figure: half what was expected (parts bought included), half what it took
    if (!foul) last = { at: exp === null ? mine : FAIR.keep * exp + (1 - FAIR.keep) * mine, rt: { ...(last ? last.rt : {}), [rv.key]: theirs }, lw: won }; else if (last) { last.rt = { ...last.rt, [rv.key]: theirs }; last.lw = false; }
    buySensibly(sv);
  }
  return out;
}
const pct = (x) => String(Math.round(100 * x)).padStart(3) + '%';
for (const driver of Object.keys(DRIVERS)) {
  const res = { old: [], new: [] };
  for (const mode of ['old', 'new']) for (let s = 1; s <= SEEDS; s++) res[mode].push(career(driver, s, mode));
  console.log('\n' + driver + ' (' + SEEDS + ' careers): share of races won, by race number');
  console.log('race        ' + Array.from({ length: RACES }, (_, i) => String(i + 1).padStart(4)).join('') + '   all');
  for (const mode of ['old', 'new']) {
    const by = Array.from({ length: RACES }, (_, i) => res[mode].filter((c) => c[i].won).length / SEEDS), all = by.reduce((a, b) => a + b, 0) / RACES;
    console.log((mode === 'old' ? 'old rival ' : 'new rival ').padEnd(12) + by.map(pct).join('') + '  ' + pct(all));
  }
  for (const mode of ['old', 'new']) {      // "I bought something and got worse": a win, a purchase, then a loss on the very next race
    let wonBuyLost = 0, wonBuy = 0, first3 = 0;
    for (const c of res[mode]) { for (let i = 0; i < RACES - 1; i++) if (c[i].won && c[i + 1].bought) { wonBuy++; if (!c[i + 1].won) wonBuyLost++; } if (c.slice(0, 3).some((x) => x.won)) first3++; }
    console.log('  ' + mode + ': after a win and a purchase the next race is lost ' + pct(wonBuy ? wonBuyLost / wonBuy : 0) + ' of ' + wonBuy + ' times; wins one of the first three races ' + pct(first3 / SEEDS) + ';' + (mode === 'new' ? ' "tuned" said in ' + pct(res.new.reduce((a, c) => a + c.filter((x) => x.tuned).length, 0) / (SEEDS * RACES)) + ' of races' : ''));
  }
}
