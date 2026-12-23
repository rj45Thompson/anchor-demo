// Headless play for node: `import { playMany } from './kit/sim.js'`. No DOM, no timers. 1000 matches take seconds.
import { newMatch, stepMatch, scoresOf, winnersOf } from './match.js';
/** play one match; `script(seat, state, step)` may drive human seats, else humans are driven by rules.ai too */
export function play(rules, { seed = 1, seats, short = false, maxSteps = 60 * 600, script, opts } = {}) {
  seats ||= Array.from({ length: rules.players?.def || 2 }, () => 'cpu');
  const m = newMatch(rules, { seed, seats, short, opts });
  while (!m.over && m.steps < maxSteps) {
    const hi = script ? seats.map((s, i) => (s === 'human' ? script(i, m.state, m.steps) : null)) : seats.map((s, i) => (s === 'human' && rules.ai ? rules.ai(m.state, i, m.rng, 1 / 60) : null));
    stepMatch(m, hi); m.state.events.length = 0;
  }
  const scores = scoresOf(m); return { seed, steps: m.steps, seconds: m.t, over: m.over, stuck: !m.over, scores, winners: winnersOf(scores), state: m.state };
}
/** n seeded matches: win share per seat, average length, how many never ended (stuck) */
export function playMany(rules, n = 100, opts = {}) {
  const t0 = Date.now(), r = { n, wins: [], stuck: 0, avgSeconds: 0, avgScore: [], minSeconds: 1e9, maxSeconds: 0, ties: 0 };
  for (let i = 0; i < n; i++) {
    const o = play(rules, { ...opts, seed: (opts.seed || 1) + i });
    if (o.stuck) r.stuck++; r.avgSeconds += o.seconds / n; r.minSeconds = Math.min(r.minSeconds, o.seconds); r.maxSeconds = Math.max(r.maxSeconds, o.seconds);
    o.scores.forEach((s, k) => { r.avgScore[k] = (r.avgScore[k] || 0) + s / n; }); if (o.winners.length > 1) r.ties++;
    o.winners.forEach((k) => { r.wins[k] = (r.wins[k] || 0) + 1 / o.winners.length; });
  }
  r.wins = r.wins.map((w) => w / n); r.ms = Date.now() - t0; return r;
}
