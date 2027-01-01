// Grab Night: what you can play, as plans for the rules (core.js decides every grab, nothing here does). No page, no clock, seeded. A game for fun: no coins, no price for a try, no luck draw.
//   const M = ladder(stage, { easy, help }) | rush({ easy }) | duel({ easy, seed, cpu }) | today(day, { easy, help }); const G = begin(M, seed); each step: M.see(G.step(hands)); M.stars()
//   EASY: a claw closes on toys from further off and holds them better. help 0..2: more of it, for somebody who lost.
import { Case } from './core.js';
import { mulberry32 } from '../kit/rng.js';
export const NAME = { bear: 'BEAR', duck: 'DUCK', cat: 'CAT', dino: 'DINO', ghost: 'GHOST', robot: 'ROBOT', rocket: 'ROCKET', pizza: 'PIZZA', secret: 'GOLD CUP' };
export const SAYS = { bear: 'SITS STILL', duck: 'SMALL AND LIGHT', cat: 'RUNS FROM THE CLAW', dino: 'HEAVY: GO SLOW', ghost: 'COMES AND GOES', robot: 'WALKS AROUND', rocket: 'JUMPS', pizza: 'FLAT AND TASTY', secret: 'ONLY ONE!' };
/** The friends in front of the glass: each wants something of their own. */
export const FRIENDS = { nana: 'NANA', dez: 'DEZ', prof: 'THE PROF', wren: 'WREN' };
/** Ten nights. mix: what lies in the case; who asks for what (goal); win, two: toys for the first and second star; watch: the night watchman comes by. */
export const STAGES = [
  { name: 'OPENING NIGHT', new: 'bear', show: ['bear'], mix: ['bear', 'bear', 'duck'], who: 'nana', goal: ['bring', 1, 'duck'], win: 2, two: 7, len: 40 },
  { name: 'DUCK SOUP', new: 'duck', show: ['duck', 'bear'], mix: ['duck', 'bear', 'pizza'], who: 'dez', goal: ['bring', 3, 'duck'], win: 3, two: 7, len: 40 },
  { name: 'MIDNIGHT SNACK', new: 'pizza', show: ['pizza', 'duck'], mix: ['pizza', 'bear', 'duck', 'bear'], who: 'wren', goal: ['bring', 3, 'pizza'], win: 3, two: 7, len: 40 },
  { name: 'HEAVY SLEEPER', new: 'dino', show: ['dino', 'bear'], mix: ['dino', 'bear', 'duck'], who: 'prof', goal: ['bring', 2, 'dino'], win: 3, two: 6, len: 45 },
  { name: 'CAT BURGLAR', new: 'cat', show: ['cat', 'duck'], mix: ['cat', 'duck', 'bear', 'cat'], who: 'nana', goal: ['bring', 2, 'cat'], win: 3, two: 8, len: 45, watch: true },
  { name: 'NIGHT SHIFT', new: 'robot', show: ['robot', 'pizza'], mix: ['robot', 'pizza', 'bear', 'robot'], who: 'dez', goal: ['row', 3], win: 3, two: 8, len: 45, watch: true },
  { name: 'BOO!', new: 'ghost', show: ['ghost', 'duck'], mix: ['ghost', 'duck', 'pizza', 'ghost'], who: 'wren', goal: ['bring', 2, 'ghost'], win: 3, two: 7, len: 45 },
  { name: 'LIFT OFF', new: 'rocket', show: ['rocket', 'dino'], mix: ['rocket', 'dino', 'bear', 'rocket'], who: 'prof', goal: ['bring', 3, 'rocket'], win: 3, two: 7, len: 48 },
  { name: 'THE WHOLE GANG', new: null, show: ['cat', 'ghost', 'robot'], mix: ['cat', 'ghost', 'robot', 'rocket', 'dino', 'duck', 'pizza', 'bear'], who: 'nana', goal: ['kinds', 5], win: 4, two: 8, len: 50, watch: true },
  { name: 'THE GOLDEN ONE', new: 'secret', show: ['secret', 'dino', 'ghost'], mix: ['secret', 'dino', 'ghost', 'cat', 'robot', 'dino', 'rocket', 'cat'], one: true, who: 'dez', goal: ['bring', 1, 'secret'], win: 3, two: 8, len: 50, watch: true },
];
/** On EASY the second star asks for more on most nights: the clumsiest hands may have all three at once in fewer than half of their first tries (modes.test.mjs). */
export const EASY2 = [9, 9, 9, 6, 8, 10, 9, 9, 9, 8], twoOf = (i, easy) => (easy ? EASY2[i] : STAGES[i].two);
/** The lamp of the case, a colour of its own every night. */
export const LAMP = [0xffe9ff, 0xfff08a, 0xffb878, 0x8affb0, 0xff8ab8, 0x80c0ff, 0x9a90ff, 0xff8060, 0xe08aff, 0xffd040];
/** Where the machine stands: the arcade, the night market, the train station. */
export const PLACE = ['hall', 'hall', 'hall', 'market', 'market', 'market', 'station', 'station', 'station', 'market'], placeOf = (mode, stage = 0, day = 0) => (mode === 'ladder' ? PLACE[stage] : mode === 'duel' || (mode === 'today' && day % 3 === 1) ? 'market' : mode === 'rush' || (mode === 'today' && day % 3 === 2) ? 'station' : 'hall');
export const GOALS = { bring: (n, k) => `BRING ${n} ${NAME[k]}${n > 1 ? (k === 'pizza' ? 'S' : 'S') : ''}`, row: (n) => `${n} IN A ROW`, kinds: (n) => `${n} DIFFERENT TOYS`, catch: (n) => `CATCH ${n}`, clean: (n) => `${n} AND DROP NONE` };
export class Tally { constructor() { Object.assign(this, { got: {}, n: 0, row: 0, best: 0, slips: 0 }); }
  see(ev, who = 0) { for (const e of ev) { if (e.who !== who) continue; if (e.type === 'win') { this.n++; this.got[e.q.kind] = (this.got[e.q.kind] || 0) + 1; this.best = Math.max(this.best, ++this.row); } else if (e.type === 'slip' || e.type === 'miss') { this.row = 0; if (e.type === 'slip') this.slips++; } } return this; } }
/** How far a goal is: [now, wanted]. */
export const have = (T, [w, n, k]) => [Math.min(n, w === 'bring' ? T.got[k] || 0 : w === 'row' ? T.best : w === 'kinds' ? Object.keys(T.got).length : T.n), n];
const soft = (easy, help) => ({ grip: (easy ? 1.2 : 1) * (1 + 0.1 * help), calm: (easy ? 1.3 : 1) * (1 + 0.25 * help) }), deal = (mix, n, one) => { const L = [], m = one ? mix.slice(1) : mix; for (let i = 0; i < n; i++) L.push(m[i % m.length]); if (one) L[n - 1] = mix[0]; return L; };
export function begin(M, seed = 1) { M.T = [new Tally(), new Tally()]; M.see = (ev) => { M.T.forEach((t, i) => t.see(ev, i)); return ev; }; const G = new Case({ seed: M.seed ?? seed, toys: deal(M.mix, 15, M.one), claws: M.claws || 1, len: M.len, watch: M.watch, keep: 13, ...M.opts }); if (M.one) G.deal = deal(M.mix.slice(1), 15); return G; }
const three = (M) => () => { const T = M.T[0], [a, b] = have(T, M.goal); return [T.n >= M.win, T.n >= M.two, a >= b]; };
export function ladder(i, { easy = false, help = 0 } = {}) { const s = STAGES[i], M = { mode: 'ladder', stage: i, ...s, two: twoOf(i, easy), seed: 300 + i * 17, opts: soft(easy, help) }; M.stars = three(M); return M; }
export const rush = ({ easy = false } = {}) => ({ mode: 'rush', len: 60, mix: ['bear', 'duck', 'pizza', 'dino', 'cat', 'robot', 'rocket', 'ghost'], watch: true, opts: soft(easy, 0), stars: () => [] });
/** Two claws in one case; cpu: the friend on the other one. */
export const duel = ({ easy = false, seed = 1, cpu = null } = {}) => ({ mode: 'duel', len: 50, claws: 2, cpu, seed, mix: ['bear', 'duck', 'dino', 'pizza', 'robot', 'cat'], opts: soft(easy, 0), stars: () => [] });

// ---------- today: one friend, one wish, the same for everybody ----------
export const dayOf = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
export const dayBefore = (day) => dayOf(new Date(Math.floor(day / 10000), Math.floor(day / 100) % 100 - 1, day % 100 - 1));
const WISH = [['bring', 6, 'duck'], ['bring', 5, 'bear'], ['bring', 4, 'cat'], ['bring', 5, 'robot'], ['bring', 5, 'ghost'], ['bring', 3, 'dino'], ['bring', 5, 'rocket'], ['row', 5], ['kinds', 5], ['catch', 7]];
export function todays(day) { const r = mulberry32(day), w = [...WISH[(r() * WISH.length) | 0]], who = Object.keys(FRIENDS)[(r() * 4) | 0], bag = ['bear', 'duck', 'cat', 'dino', 'ghost', 'robot', 'rocket', 'pizza'].map((k) => [r(), k]).sort((a, b) => a[0] - b[0]).map((k) => k[1]), k = w[0] === 'bring' ? w[2] : bag[0], rest = bag.filter((q) => q !== k); return { day, who, wish: w, mix: w[0] === 'kinds' ? bag : w[0] === 'row' ? ['bear', k, 'duck', rest[0], 'pizza'] : [k, rest[0], k, rest[1], rest[2]], show: [k, rest[0], rest[1]], watch: r() < 0.5 }; }
export function today(day, { easy = false, help = 0 } = {}) { const D = todays(day), M = { mode: 'today', ...D, len: 32, goal: D.wish, seed: day, opts: { grip: (easy ? 1.15 : 1) * (1 + 0.06 * help), calm: (easy ? 1.18 : 1) * (1 + 0.14 * help) } }; M.stars = () => { const [a, b] = have(M.T[0], M.goal); return [a >= b]; }; return M; }

// ---------- what is kept: stars, tries, best, days in a row, and the shelf with everything you ever caught ----------
export const fresh = () => ({ v: 1, stars: STAGES.map(() => 0), lost: STAGES.map(() => 0), best: [0, 0], day: 0, streak: 0, tried: 0, tries: 0, easy: true, shelf: {} });
export function load(text) { const n = fresh(); try { const o = JSON.parse(text); if (o && o.v === 1) for (const k in n) if (Array.isArray(n[k])) n[k] = n[k].map((_, i) => Math.max(0, +o[k]?.[i] || 0)); else if (k === 'shelf') { for (const q in NAME) if (+o.shelf?.[q] > 0) n.shelf[q] = Math.floor(+o.shelf[q]); } else if (typeof o[k] === typeof n[k]) n[k] = o[k]; } catch { /* a broken save is a new one */ } return n; }
const bits = (m) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1);
export const total = (P) => P.stars.reduce((a, m) => a + bits(m), 0), open = (P, i) => i === 0 || !!(P.stars[i - 1] & 1), helpFor = (P, mode, i) => Math.min(2, mode === 'ladder' ? P.lost[i] : P.tried === i ? P.tries : 0);
export const nextStage = (P) => { const i = P.stars.findIndex((m) => !(m & 1)); if (i >= 0) return i; const j = P.stars.findIndex((m) => m !== 7); return j >= 0 ? j : STAGES.length - 1; };
export function settle(P, M, G) {
  const out = { stars: M.stars(), pass: true, fresh: [] }; for (const k of G.got[0]) { if (!P.shelf[k]) out.fresh.push(k); P.shelf[k] = (P.shelf[k] || 0) + 1; }
  if (M.mode === 'ladder') { out.pass = out.stars[0]; P.stars[M.stage] |= out.stars.reduce((m, s, i) => m | (s ? 1 << i : 0), 0); P.lost[M.stage] = out.pass ? 0 : P.lost[M.stage] + 1; }
  else if (M.mode === 'rush') { const k = P.easy ? 1 : 0; out.best = G.won[0] > P.best[k] && P.best[k] > 0; P.best[k] = Math.max(P.best[k], G.won[0]); }
  else if (M.mode === 'today') { out.pass = out.stars[0]; if (P.tried !== M.day) { P.tried = M.day; P.tries = 0; } P.tries = out.pass ? 0 : P.tries + 1; if (out.pass && P.day !== M.day) { P.streak = P.day === dayBefore(M.day) ? P.streak + 1 : 1; P.day = M.day; } } return out;
}
