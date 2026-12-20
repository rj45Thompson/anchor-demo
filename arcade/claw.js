// the claw tension game's rules (BURNDOWN 28e/28f): pure logic, no DOM, so node tests it. Fake tokens only (coins.js), prizes from clawprizes.js.
// The claw sits over one of the 8 slots; TENSION 0..1 is the grip. Each prize has a sweet band; its weight moves the band toward tighter.
// Too loose: the prize SLIPS out on the way up. Too tight: the claw FAILS to grab (the prize is crushed shut-out). In the band: WIN.
import {PRIZES, SECRET} from './clawprizes.js';
import {balance, spend} from './coins.js';
export const COST = 1, SLOTS = PRIZES.length, BAND = 0.16, UNLOCKS_KEY = 'anchor-arcade-unlocks-v1', TRIES_KEY = 'anchor-arcade-claw-fails-v1';
export const SECRET_BASE = 0.03, SECRET_STEP = 0.03, SECRET_MAX = 0.45;
const mem = {};
const read = (k) => { let v = mem[k]; try { const l = globalThis.localStorage.getItem(k); if (l !== null && l !== undefined) v = l; } catch (e) {} return v; };
const write = (k, v) => { mem[k] = v; try { globalThis.localStorage.setItem(k, v); } catch (e) {} };
// the slot (0..SLOTS-1) under a claw at x (0..1 across the case), or -1 between/outside
export const slotAt = (x) => { const i = Math.floor(x * SLOTS); return x < 0 || x > 1 ? -1 : Math.min(SLOTS - 1, i); };
export const slotX = (i) => (i + 0.5) / SLOTS;
// the sweet spot for a prize: centre moves from 0.33 (weight 1) to 0.73 (weight 5); band is BAND wide
export const sweet = (p) => { const c = 0.25 + 0.08 * p.weight; return {lo: c - BAND / 2, hi: c + BAND / 2, mid: c}; };
// what a grab at this tension does to this prize: 'slip' (too loose), 'fail' (too tight), 'win'
export function grab(p, tension) { const s = sweet(p); return tension < s.lo ? 'slip' : tension > s.hi ? 'fail' : 'win'; }
export const secretChance = (fails) => Math.min(SECRET_MAX, SECRET_BASE + SECRET_STEP * Math.max(0, fails));
export const unlocks = () => { try { const o = JSON.parse(read(UNLOCKS_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
export const failedTries = () => { const n = parseInt(read(TRIES_KEY), 10); return Number.isFinite(n) && n > 0 ? n : 0; };
export const hasSecret = () => unlocks().secretPrize === true;
// one try: x = claw position 0..1, tension 0..1, rng() in [0,1) (injectable so tests are exact). Spends the token first.
// Returns {ok:false, why:'no-tokens'} or {ok:true, result:'miss'|'slip'|'fail'|'win', prize, secret, unlocked, chance}
export function attempt(x, tension, rng = Math.random) {
  if (!spend(COST)) return {ok: false, why: 'no-tokens', balance: balance()};
  const i = slotAt(x), res = {ok: true, slot: i, balance: balance()};
  if (i < 0) return {...res, result: 'miss', prize: null, secret: false, unlocked: false};
  const p = PRIZES[i], r = grab(p, tension);
  if (r !== 'win') { write(TRIES_KEY, String(failedTries() + 1)); return {...res, result: r, prize: p, secret: false, unlocked: false}; }
  // a clean grab: a chance that the shiny one was caught on the way, rising with every failed try before it
  const chance = secretChance(failedTries()), secret = rng() < chance;
  if (secret) { write(UNLOCKS_KEY, JSON.stringify({...unlocks(), secretPrize: true})); write(TRIES_KEY, '0'); }
  else write(TRIES_KEY, '0');
  return {...res, result: 'win', prize: secret ? SECRET : p, secret, unlocked: secret, chance};
}
