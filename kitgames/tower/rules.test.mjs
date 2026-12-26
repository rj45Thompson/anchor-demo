// node kitgames/tower/rules.test.mjs
import assert from 'node:assert/strict'; import { playMany, play } from '../../kit/sim.js'; import { rules, stable, margin, SLIP, topX } from './rules.js';
assert.ok(stable([0, 0.2, 0.4]) && !stable([0, 1.5, 3]) && margin([0, 0]) === 0, 'overhang maths');
const mk = (tol, lead = 0) => ({ ...rules, init: (c) => ({ ...rules.init(c), tol, lead }) });
const run = (r, n = 150) => playMany(r, n, { seats: ['cpu'], maxSteps: 60 * 900, seed: 300 });
const beginner = run(mk(0.38)), good = run(mk(0.15)), pro = run(mk(0.07));
console.log('beginner-ish (aims, no lead)', beginner.avgSeconds.toFixed(0), 's  good', good.avgSeconds.toFixed(0), 's  pro', pro.avgSeconds.toFixed(0), 's');
assert.ok(beginner.avgSeconds > 20 && beginner.avgSeconds < 45, 'a beginner round is 25-40 s: ' + beginner.avgSeconds); assert.ok(good.avgSeconds >= 60, 'a good player lasts 60+ s: ' + good.avgSeconds); assert.ok(pro.avgSeconds > good.avgSeconds, 'skill pays'); assert.equal(beginner.stuck + good.stuck, 0);
for (const n of [2, 4]) { const r = playMany(rules, 1500, { seats: Array(n).fill('cpu'), seed: 700 }); console.log(n + ' seats wins', r.wins.map((w) => w.toFixed(2)).join('/'), 'avg', r.avgSeconds.toFixed(0) + 's'); assert.equal(r.stuck, 0); r.wins.forEach((w) => assert.ok(Math.abs(w - 1 / n) < 0.05, 'seat shares: ' + r.wins)); }
// helmets: a wild crate slides off, costs one helmet, the tower is still standing; three of them end it with the big collapse
let seen = null; const wild = play(rules, { seed: 4, seats: ['human'], maxSteps: 60 * 400, script: (i, s) => { if (s.helmets === 2 && !seen) seen = { blocks: s.blocks, topple: s.topple, amp: s.amp }; if (s.hand.fall || s.t < 0.4) return null; const d = Math.abs(s.hand.x - topX(s)); return s.blocks < 10 ? (d < 0.1 ? { drop: true } : null) : d > SLIP + 0.02 ? { drop: true } : null; } });
assert.ok(seen && seen.topple === 0 && seen.amp > 0.75, 'after one slip the tower stands and sways harder'); assert.ok(wild.over && wild.state.why === 'helmets' && wild.state.slips === 3, 'three slips end it: ' + wild.state.why);
const collapse = (() => { let n = 0; for (let sd = 1; sd <= 200; sd++) { const o = play(mk(0.41), { seed: sd, seats: ['cpu'] }); if (o.state.why !== 'helmets') n++; } return n; })(); assert.ok(collapse > 20, 'real collapses happen too (' + collapse + '/200)');
// the first game of a clumsy player: blind taps must not end it after one crate (the first crates forgive, a first helmet can only go from crate 9 on)
const weakest = { ...rules, ai: (s, i, rng) => (i === s.turn && !s.hand.fall && rng() < 0.012 ? { drop: true } : null) }, wk = []; for (let sd = 1; sd <= 200; sd++) wk.push(play(weakest, { seed: sd, seats: ['cpu'], maxSteps: 60 * 900 }).state.blocks); wk.sort((a, b) => a - b); console.log('weakest bot (blind taps): crates median', wk[100], 'p10', wk[20]); assert.ok(wk[100] >= 7 && wk[20] >= 5, 'a clumsy first game lasts (blind taps, nothing clamps any more, the first six crates only slide off): median >= 7 crates, 10% never below 5');
console.log('tower rules ok');
