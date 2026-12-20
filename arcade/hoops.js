// the hoops shot game's rules (BURNDOWN 28c): pure logic, no DOM, so node tests it. Fake tokens only (coins.js).
// 5 balls; each ball sits at a spot on the floor (x across, power = the push it needs). AIM -1..1 should point at the hoop (the opposite of the spot's x);
// POWER 0..1 comes off a meter that swings up and down while SHOOT is held. Inside the make window it goes in; a swish (the middle) scores 3.
// A streak pays tokens back at the end: PAY_STREAK in a row pays 1, all five pays 3 (net +2).
import {balance, earn, spend} from './coins.js';
export const COST = 1, BALLS = 5, PERIOD = 1.4, WIN_P = 0.11, WIN_A = 0.24, SWISH = 0.45, RIM = 1.35, RIM_CHANCE = 0.4;
export const PAY_STREAK = 3, PAY_SMALL = 1, PAY_PERFECT = 3, BEST_KEY = 'anchor-arcade-hoops-best-v1';
const mem = {};
const read = (k) => { let v = mem[k]; try { const l = globalThis.localStorage.getItem(k); if (l !== null && l !== undefined) v = l; } catch (e) {} return v; };
const write = (k, v) => { mem[k] = v; try { globalThis.localStorage.setItem(k, v); } catch (e) {} };
// the power meter: 0 up to 1 and back down, one sweep every PERIOD seconds, from the moment SHOOT goes down
export const meter = (sec) => { const u = ((sec / PERIOD) % 1 + 1) % 1; return u < 0.5 ? u * 2 : 2 - u * 2; };
export const idealAim = (spot) => Math.max(-1, Math.min(1, -spot.x * 1.1));
// five spots: spread left to right in a shuffled order, near and far mixed (power 0.42 .. 0.82)
export function spots(rng = Math.random) {
  const xs = [-0.6, -0.3, 0, 0.3, 0.6], ps = [0.45, 0.82, 0.6, 0.72, 0.52];
  const a = xs.slice(), b = ps.slice();
  const shuf = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  shuf(a); shuf(b);
  return a.map((x, i) => ({x, power: b[i]}));
}
// what one shot does: {result: 'swish'|'make'|'rim-in'|'short'|'long'|'left'|'right', points, ex, ep}
export function judge(spot, aim, power, rng = Math.random) {
  const ep = (power - spot.power) / WIN_P, ea = (aim - idealAim(spot)) / WIN_A, r = Math.hypot(ep, ea);
  const out = {ex: ea, ep, r};
  if (r <= SWISH) return {...out, result: 'swish', points: 3};
  if (r <= 1) return {...out, result: 'make', points: 2};
  if (r <= RIM && rng() < RIM_CHANCE) return {...out, result: 'rim-in', points: 2};
  const result = Math.abs(ep) >= Math.abs(ea) ? (ep < 0 ? 'short' : 'long') : (ea < 0 ? 'left' : 'right');
  return {...out, result, points: 0};
}
export const scored = (res) => res === 'swish' || res === 'make' || res === 'rim-in';
export const best = () => { const n = parseInt(read(BEST_KEY), 10); return Number.isFinite(n) && n > 0 ? n : 0; };
export const payout = (maxStreak) => maxStreak >= BALLS ? PAY_PERFECT : maxStreak >= PAY_STREAK ? PAY_SMALL : 0;
// begin a round: spends the token first. {ok:false, why:'no-tokens'} or {ok:true, game}
export function begin(rng = Math.random) {
  if (!spend(COST)) return {ok: false, why: 'no-tokens', balance: balance()};
  return {ok: true, game: {spots: spots(rng), i: 0, score: 0, makes: 0, streak: 0, maxStreak: 0, over: false, paid: 0, newBest: false, log: []}};
}
// take the next shot; when the fifth is taken the round ends, tokens are paid and the best score is kept
export function shoot(game, aim, power, rng = Math.random) {
  if (game.over) return null;
  const spot = game.spots[game.i], j = judge(spot, Math.max(-1, Math.min(1, aim)), Math.max(0, Math.min(1, power)), rng);
  game.i++; game.log.push(j.result);
  if (scored(j.result)) { game.score += j.points; game.makes++; game.streak++; game.maxStreak = Math.max(game.maxStreak, game.streak); } else game.streak = 0;
  if (game.i >= BALLS) {
    game.over = true; game.paid = payout(game.maxStreak); if (game.paid) earn(game.paid);
    if (game.score > best()) { game.newBest = true; write(BEST_KEY, String(game.score)); }
  }
  return {...j, spot, game};
}
