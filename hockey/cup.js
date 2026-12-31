// The Chunky Cup: all six teams in two groups of three, the best two of each group to the semi-finals, then the final. No page, no 3D; a seed gives the same cup.
// The player's own matches are played, the others are rolled here. A cup is plain data, so it can be kept in the browser's storage.
import { mulberry32 } from '../kit/rng.js';
const roll = (r, a, b) => { let g = [0, 0]; const s = [2.3 + r() * 1.6, 2.3 + r() * 1.6]; for (const i of [0, 1]) { let p = Math.exp(-s[i]), c = p, u = r(), k = 0; while (u > c && k < 9) { k++; p *= s[i] / k; c += p; } g[i] = k; } if (g[0] === g[1]) g[r() < 0.5 ? 0 : 1]++; return g; };
/** team = index of the player's team (0..5), level 0..2 */
export function newCup(team, level, seed = (Math.random() * 1e9) | 0) {
  const r = mulberry32(seed), rest = [0, 1, 2, 3, 4, 5].filter((t) => t !== team); for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const g = [[team, rest[0], rest[1]], [rest[2], rest[3], rest[4]]], c = { v: 1, seed, team, level, stage: 0, groups: g, games: [], done: false, won: false, n: 0 };
  c.games.push({ s: 0, a: team, b: rest[0], r: null }, { s: 1, a: rest[1], b: rest[0], r: null }, { s: 1, a: team, b: rest[1], r: null, me: true }, { s: 0, a: rest[2], b: rest[3], r: null }, { s: 0, a: rest[2], b: rest[4], r: null }, { s: 1, a: rest[3], b: rest[4], r: null }); c.games[0].me = true; return c;
}
export const NAMES = ['GROUP GAME 1', 'GROUP GAME 2', 'SEMI-FINAL', 'THE FINAL'];
/** a little harder every round */
export const levelNow = (c) => Math.min(2, c.level + [0, 0.12, 0.25, 0.42][c.stage]);
export const next = (c) => (c.done ? null : c.games.find((g) => g.me && !g.r) || null);
export const foe = (c) => { const g = next(c); return g ? (g.a === c.team ? g.b : g.a) : -1; };
export function table(c, k) {
  return c.groups[k].map((t) => { const o = { t, w: 0, l: 0, f: 0, a: 0 }; for (const g of c.games) if (g.s < 2 && g.r && (g.a === t || g.b === t)) { const [x, y] = g.a === t ? g.r : [g.r[1], g.r[0]]; o.f += x; o.a += y; if (x > y) o.w++; else o.l++; } return o; }).sort((p, q) => q.w - p.w || q.f - q.a - (p.f - p.a) || q.f - p.f || p.t - q.t);
}
/** the player's match is over: us, them */
export function report(c, us, them) {
  const g = next(c); if (!g) return c; const r = mulberry32((c.seed ^ (0x9e37 * (c.stage + 1))) >>> 0); g.r = g.a === c.team ? [us, them] : [them, us]; for (const o of c.games) if (o.s === c.stage && !o.r) o.r = roll(r); c.n++;
  if (c.stage === 0) c.stage = 1;
  else if (c.stage === 1) { const A = table(c, 0), B = table(c, 1); if (A[2].t === c.team) { c.done = true; return c; } c.stage = 2; for (const [a, b] of [[A[0].t, B[1].t], [B[0].t, A[1].t]]) c.games.push({ s: 2, a, b, r: null, me: a === c.team || b === c.team }); }
  else if (c.stage === 2) { const w = c.games.filter((o) => o.s === 2).map((o) => (o.r[0] > o.r[1] ? o.a : o.b)); if (us < them) { c.done = true; return c; } c.stage = 3; c.games.push({ s: 3, a: w[0], b: w[1], r: null, me: true }); }
  else { c.done = true; c.won = us > them; } return c;
}
