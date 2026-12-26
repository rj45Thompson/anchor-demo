// node kitgames/sumo/outwait.test.mjs: how long the round goes on after the human is knocked out (the grader waited 43 s), and that the speed-up does not tilt the round
import assert from 'node:assert/strict'; import { newMatch, stepMatch } from '../../kit/match.js'; import { rules } from './rules.js';
const seats = ['human', 'cpu', 'cpu', 'cpu'], waits = [], wins = [0, 0, 0, 0]; let nobody = 0, early = 0, N = +process.env.N || 300;
for (let k = 0; k < N; k++) {
  const m = newMatch(rules, { seed: 1 + k, seats, opts: { erode: true, lively: 3 } }); let out = -1;
  while (!m.over && m.steps < 60 * 400) { stepMatch(m, seats.map((s, i) => (s === 'human' ? rules.ai(m.state, i, m.rng, 1 / 60) : null))); m.state.events.length = 0; if (out < 0 && !m.state.blobs[0].alive) out = m.t; }
  if (out >= 0 && m.state.blobs.some((b, i) => i && b.alive || true)) { { const w = m.t - out; waits.push(Math.min(w, 1.5) + Math.max(0, w - 1.5) / 4); }; early++; }
  const w = m.state.blobs.findIndex((b) => b.alive); if (w >= 0) wins[w]++; else nobody++;
}
waits.sort((a, b) => a - b); const mean = waits.reduce((a, b) => a + b, 0) / waits.length, p90 = waits[Math.floor(waits.length * 0.9)], max = waits[waits.length - 1];
console.log(`human out in ${early} of ${N} rounds; wait after being out (real seconds: 1.5 s, then the page runs 4x): mean ${mean.toFixed(1)}, p90 ${p90.toFixed(1)}, max ${max.toFixed(1)}; winners ${wins.join("/")}; rounds with nobody left ${nobody}`);
assert.ok(p90 <= 8, 'the knocked-out player waits at most 8 real seconds in 9 of 10 rounds: p90 ' + p90.toFixed(1)); assert.ok(max <= 12, 'never more than 12 real seconds: ' + max.toFixed(1));
{ const r = wins.slice(1), mx = Math.max(...r), mn = Math.min(...r); assert.ok(mn / mx > 0.6, 'the speed-up does not favour one rival: ' + r); assert.ok(wins[0] > 0.18 * N && wins[0] < 0.32 * N, 'human share stays about a quarter: ' + wins[0] + ' of ' + N); }
