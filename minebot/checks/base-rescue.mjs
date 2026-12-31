// Does the big button in danger offer the thing that buys the most time? Real fights are stopped when the dome falls to half and to a quarter, and every answer is played out from there: node minebot/checks/base-rescue.mjs [fights a player=30]
import * as B from '../base.js';
import {step, rng} from '../game.js';
import {PLAYERS, play, rulesOf} from './base-balance.mjs';
const N = +process.argv[2] || 30, cases = [];
const copy = (w, seed = 1) => { const o = {}; for (const k in w) if (typeof w[k] !== 'function') o[k] = w[k]; const c = structuredClone(o); c.rand = rng(seed); c.ro = rng(seed + 9); c.events = []; return c; };
const act = (w, k) => { if (k === 'fix') B.repair(w); else if (k === 'pulse') B.pulse(w); else if (k === 'home') w.big.recall = w.t + 12; else if (k) B.build(w, k); };
const lasts = (w, k, rules) => { let s = 0; for (const seed of [3, 4, 5]) { const c = copy(w, seed), t0 = c.t; act(c, k); while (!c.over && c.t - t0 < 20 && c.pirates.length) step(c, rules); s += c.over === 'lost' ? c.t - t0 : 20; } return s / 3; };
PLAYERS.untaught = {...PLAYERS.quick, learn: 0};   // never tapped TEACH IT TO GUARD
for (const n of ['weak', 'normal', 'quick', 'untaught', 'strong']) for (let i = 1; i <= N; i++) play(PLAYERS[n], 500 + i, 0, null, {}, 0, (w) => { for (const e of w.events) if (e.alarm) cases.push([n, e.alarm, copy(w), rulesOf(PLAYERS[n], w)]); });
let none = 0, good = 0, best = 0, regret = 0, shown = 0, gain = 0; const kinds = {}, est = {};
for (const [, , w, rules] of cases) {
  const list = B.rescue(w), base = lasts(w, null, rules), S = w.big.stock, all = ['fix', 'pulse', 'dome', 'gun', 'mortar', 'home'].filter((k) => k === 'fix' ? S.copper >= 1 : k === 'pulse' ? w.big.pulse >= 1 : k === 'home' ? true : (() => { const q = B.nextOf(w, k, B.frontOf(w)); return q && B.afford(w, q.cost); })()), g = Object.fromEntries(all.map((k) => [k, lasts(w, k, rules) - base])), top = Math.max(0, ...Object.values(g));
  for (const q of list) if (q.do in g) (est[q.do] ||= []).push([q.secs, g[q.do]]);
  if (!list.length) { none++; regret += top; continue; } const k = list[0].do, r = g[k] ?? 0; shown++; kinds[k] = (kinds[k] || 0) + 1; gain += r; regret += top - r; if (r >= 1 || base >= 19) good++; if (top - r < 1) best++;
}
const pct = (a, b) => Math.round(100 * a / Math.max(1, b)) + '%', mean = (a, i) => (a.reduce((s, q) => s + q[i], 0) / a.length).toFixed(1);
console.log(cases.length, 'moments of danger, a button shown in', shown, JSON.stringify(kinds), 'no button', none); console.log('the button buys', (gain / shown).toFixed(1), 's on average; at least 1 s in', pct(good, shown), '; within 1 s of the best answer in', pct(best, shown), '; left on the table', (regret / cases.length).toFixed(1), 's'); for (const k in est) console.log(k.padEnd(7), 'guessed', mean(est[k], 0), 'played', mean(est[k], 1), 'n', est[k].length);
const ok = (v, m) => { console.log((v ? 'ok   ' : 'FAIL ') + m); if (!v) process.exitCode = 1; }; ok(good / shown >= 0.85, 'what the button offers buys time'); ok(best / shown >= 0.8, 'and it is the best answer, or as good as the best');
