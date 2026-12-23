// The match core: pure, no browser. The browser game loop and the node simulator both run THIS, so a thousand test matches are the real game.
// rules = { players:{min,max,def}, init(cfg)->state, step(state, inputs, dt, rng), score(state)->number[], over(state)->bool,
//           ai?(state, seat, rng, dt)->input, time?, shortTime? }   cfg = { seed, seats, players, short, rng }
// A rule may push {type, ...} objects onto state.events; the view/audio drain them.
import { mulberry32 } from './rng.js';
export const FIXED_DT = 1 / 60;
export function newMatch(rules, { seed = 1, seats = ['human', 'cpu'], short = false } = {}) {
  const rng = mulberry32(seed), cfg = { seed, seats, players: seats.length, short, rng };
  const state = rules.init(cfg); state.events ||= [];
  return { rules, rng, seats, seed, short, state, t: 0, steps: 0, over: false };
}
export function stepMatch(m, humanInputs, dt = FIXED_DT) {
  if (m.over) return m;
  const { rules, state, seats, rng } = m;
  const inputs = seats.map((s, i) => (s === 'cpu' ? (rules.ai ? rules.ai(state, i, rng, dt) : null) : humanInputs?.[i] ?? null));
  rules.step(state, inputs, dt, rng); m.steps++; m.t += dt;
  const limit = m.short ? rules.shortTime ?? rules.time : rules.time;
  if (rules.over(state) || (limit && m.t >= limit)) m.over = true;
  return m;
}
export const scoresOf = (m) => m.rules.score(m.state);
export function winnersOf(scores) { const hi = Math.max(...scores); return scores.map((s, i) => (s === hi ? i : -1)).filter((i) => i >= 0); }
