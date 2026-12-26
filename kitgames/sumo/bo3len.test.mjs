// node kitgames/sumo/bo3len.test.mjs: how long a best of three lasts for a person, and how long a knocked-out player waits (real seconds: the page runs 4x once the human has been out 1.5 s)
import assert from 'node:assert/strict'; import { newMatch, stepMatch } from '../../kit/match.js'; import { rules } from './rules.js';
const N = +process.env.N || 300, lens = [], waits = [], seats = ['human', 'cpu', 'cpu', 'cpu'];
for (let k = 0; k < N; k++) {
  const m = newMatch(rules, { seed: 1 + k, seats, level: +process.env.LEVEL || 1, opts: { erode: true, rounds: 3, lively: 3 } }); let real = 0, out = -1, round = 1;
  const close = () => { if (out >= 0) waits.push(real - out); out = -1; };
  while (!m.over && m.steps < 60 * 900) { const b = m.state.blobs[0], ff = !b.alive && (b.fall || 0) > 1.5; stepMatch(m, seats.map((s, i) => (s === 'human' ? rules.ai(m.state, i, m.rng, 1 / 60) : null))); m.state.events.length = 0; real += ff ? 1 / 240 : 1 / 60;
    if (m.state.round !== round) { close(); round = m.state.round; } else if (out < 0 && !m.state.blobs[0].alive) out = real; }
  close();
  lens.push(real);
}
const q = (a, p) => [...a].sort((x, y) => x - y)[Math.floor(a.length * p)], med = q(lens, 0.5);
console.log(`best of three, 4 players: median ${med.toFixed(0)} s, p90 ${q(lens, 0.9).toFixed(0)} s, max ${Math.max(...lens).toFixed(0)} s; knocked-out wait: median ${q(waits, 0.5).toFixed(1)} s, p90 ${q(waits, 0.9).toFixed(1)} s, max ${Math.max(...waits).toFixed(1)} s (n ${waits.length})`);
assert.ok(med <= 180, 'median best of three over 3 minutes: ' + med.toFixed(0)); assert.ok(q(waits, 0.9) <= 20, 'a knocked-out player waits over 20 s');
