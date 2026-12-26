// node kitgames/tower/danger.test.mjs: (1) from the moment the tower is lost it leans on for 1.3 s before the first crate goes; (2) how long before THAT moment danger() was already at 0.7 or more (the creak and the leaning label start there), over 3 kinds of player
import assert from 'node:assert/strict'; import { play } from '../../kit/sim.js'; import * as TR from './rules.js';
const err = (s) => TR.craneX(s) - (s.xs[s.xs.length - 1] + TR.sway(s, s.xs.length, s.t)), N = +process.env.N || 150;
const pol = { perfect: (e) => e < 0.04, mixed: (e) => e < 0.3, sloppy: (e) => e > 0.35 && e < 0.9 };
const res = {}, delays = [];
for (const [name, ok] of Object.entries(pol)) { let falls = 0, warned = 0, warned1 = 0, lead = []; for (let k = 0; k < N; k++) { let hist = [], t0 = null, tTop = null; const o = play(TR.rules, { seed: 1500 + k, seats: ['human'], maxSteps: 60 * 700, script: (i, s) => { if (s.pre > 0 && t0 === null) t0 = s.t; if (s.topple && tTop === null) tTop = s.t; if (t0 === null) hist.push([s.t, TR.danger(s).m]); if (s.hand.fall || s.topple) return null; return ok(Math.abs(err(s))) ? { drop: true } : null; } });
  if (o.state.why === 'lean' || o.state.why === 'overhang') { falls++; assert.ok(t0 !== null && tTop - t0 >= 1.29, 'the tower leans on for 1.3 s before the first crate goes: ' + (tTop - t0)); delays.push(tTop - t0); const w = hist.filter(([t, m]) => m >= 0.7); if (w.length) { warned++; const first = w[w.length - 1][0]; lead.push(t0 - hist.find(([t, m]) => t >= (w.find(() => true)[0]))[0]); } const before1 = hist.filter(([t]) => t <= t0 - 1); if (before1.some(([, m]) => m >= 0.7)) warned1++; } }
  res[name] = { falls, warned, warnedOneSecondBefore: warned1, pct1s: falls ? Math.round(100 * warned1 / falls) : null }; }
console.log(JSON.stringify(res)); for (const [n, r] of Object.entries(res)) if (r.falls > 20) console.log(n + ': ' + r.pct1s + ' % of the falls were announced at least 1 s before');

console.log('lost to first crate gone: min ' + Math.min(...delays).toFixed(2) + ' s, max ' + Math.max(...delays).toFixed(2) + ' s over ' + delays.length + ' falls');
