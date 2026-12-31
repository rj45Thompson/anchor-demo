// The same player run after run, with the workshop credit kept and spent (never better play, only the kit): node minebot/checks/base-campaign.mjs [people=60] [level=0] [runs=7]
import {PLAYERS, play} from './base-balance.mjs';
import * as B from '../base.js';
const N = +process.argv[2] || 60, LVL = +process.argv[3] || 0, RUNS = +process.argv[4] || 10;
// buys what is cheapest until nothing can be paid: nobody has to know what is best
export function shop(k) { for (;;) { let b = null, c = 1e9; for (const p in B.PERKS) { const cost = B.PERKS[p].price[k.perks[p] || 0]; if (cost != null && cost < c) { c = cost; b = p; } } if (!b || c > k.credit) return; k.credit -= c; k.perks[b] = (k.perks[b] || 0) + 1; } }
const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
export function campaign(P, n = N, lvl = LVL, runs = RUNS) {
  const rows = Array.from({length: runs}, () => ({waves: [], pay: [], won: 0, steps: []})), first = [];
  for (let i = 0; i < n; i++) { const k = {credit: 0, perks: {}}; let f = 0, lost = 0, ease = 0; for (let r = 0; r < runs; r++) { ease = B.easeOffer(lost, f, ease) || ease; const w = play(P, 1000 * (i + 1) + r, lvl, null, k.perks, ease); if (w.over !== 'won') lost++; rows[r].waves.push(w.big.cleared || 0); rows[r].pay.push(B.keeps(w)); rows[r].steps.push(Object.values(k.perks).reduce((a, b) => a + b, 0)); if (w.over === 'won') { rows[r].won++; if (!f) f = r + 1; } k.credit += B.keeps(w); shop(k); } first.push(f || 99); }
  return {rows: rows.map((q) => ({waves: med(q.waves), mean: q.waves.reduce((a, b) => a + b, 0) / n, pay: med(q.pay), won: q.won / n, steps: med(q.steps)})), first: med(first), by: (r) => first.filter((f) => f <= r).length / n};
}
if (process.argv[1].endsWith('base-campaign.mjs')) {
  const out = {}; for (const p of (process.argv[5] || 'weak,normal,strong').split(',')) { const c = out[p] = campaign(PLAYERS[p]); console.log(p.padEnd(7), 'first win: median run', c.first > 90 ? 'none' : c.first, ' won by run 3/5/7:', [3, 5, 7].map((r) => Math.round(c.by(r) * 100) + '%').join(' ')); c.rows.forEach((q, i) => console.log('   run', i + 1, ' workshop steps', String(q.steps).padStart(2), ' waves beaten', q.mean.toFixed(1).padStart(4), ' won', String(Math.round(q.won * 100)).padStart(3) + '%', ' credit', q.pay)); }
  let bad = 0; const ok = (v, m) => { console.log((v ? 'ok   ' : 'FAIL ') + m); if (!v) bad++; };
  if (LVL === 0 && out.weak) { ok(out.weak.first >= 2 && out.weak.first <= 3, 'a weak player who takes the weaker pirates when they are offered wins for the first time in run 2 or 3'); ok(out.weak.rows.slice(0, 2).every((q) => q.won <= 0.3), 'and seldom before they are offered'); }
  if (LVL === 1 && out.weak) { ok(out.weak.first >= 2 && out.weak.first <= 3, 'on the night side too a weak player who takes the weaker pirates wins for the first time by run 3'); ok(out.weak.rows.slice(0, 2).every((q) => q.won <= 0.1), 'and not before they are offered'); }
  if (LVL === 0 && out.normal) { const n = out.normal, r = n.rows; ok(n.first >= 1 && n.first <= 2, 'a normal player wins for the first time in run 1 or 2'); ok(r[0].won <= 0.6, 'the first run is not a gift'); ok(r[1].mean > r[0].mean, 'run 2 gets further than run 1'); ok(r.slice(1, 5).every((q, i) => q.won >= r[i].won - 0.05) && r[4].won >= 0.6, 'and every run after that wins more often'); }
  process.exit(bad ? 1 : 0);
}
