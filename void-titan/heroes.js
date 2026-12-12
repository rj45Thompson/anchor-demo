// aaa-default-hero: which hero the game picks when the player has not. Pure, so heroes.test.mjs can play it.
import {ROSTER} from './sim.js';

export const OPENING_HERO = 'Storm';   // the hero a new save opens on

// hero select: the player's own last pick (stick heroes included), else the flagship
export function openingHero(last, usable) {
  if (last !== null && usable(last)) return last;
  const i = ROSTER.findIndex(r => r.n === OPENING_HERO);
  if (i < 0 || !usable(i)) throw new Error('opening hero ' + OPENING_HERO + ' is missing or locked');
  return i;
}

// a CPU ally: any open hero not already in the party, never a stick hero (their look is unfinished)
export function cpuHero(taken, usable, rnd = Math.random) {
  const pool = ROSTER.map((_, i) => i).filter(i => !ROSTER[i].stick && !taken.has(i) && usable(i));
  if (!pool.length) throw new Error('no hero left for a CPU');
  return pool[Math.floor(rnd() * pool.length)];
}
