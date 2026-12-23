import { play, playMany } from '../../kit/sim.js'; import { rules } from './rules.js';
const mk = (tol, tap, lead = 0) => ({ ...rules, init: (c) => ({ ...rules.init(c), tol, lead }), ai: tap ? (s, i, rng) => (i === s.turn && !s.hand.fall && rng() < tap ? { drop: true } : null) : rules.ai });
for (const [name, r] of [['beginner (random taps 1.2%/step)', mk(0, 0.012)], ['beginner fast 3%', mk(0, 0.03)], ['average tol .41', mk(0.41)], ['good tol .15 lead', mk(0.15, 0, 0.66)], ['pro tol .07 lead', mk(0.07, 0, 0.66)]]) {
  const o = playMany(r, 200, { seats: ['cpu'], maxSteps: 60 * 900 }); const bl = []; for (let i = 0; i < 60; i++) bl.push(play(r, { seed: 100 + i, seats: ['cpu'], maxSteps: 60 * 900 }).state.blocks); bl.sort((a, b) => a - b);
  console.log(name.padEnd(34), 'secs avg', o.avgSeconds.toFixed(0), '(', o.minSeconds.toFixed(0), '-', o.maxSeconds.toFixed(0), ') crates median', bl[30], 'max', bl[59], 'stuck', o.stuck);
}
