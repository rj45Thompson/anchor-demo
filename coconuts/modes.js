// Coconuts: what you can play, as plans for the rules (rules.js decides every cut, nothing here does). No page, no clock, seeded.
//   const M = ladder(stage, { easy, help }) | minute({ easy }) | today(day, { easy, help }) | duel({ easy, seed }); const R = begin(M, { seed, tall }), then R.update(dt * M.pace * R.pace), M.see(events), M.stars() (what is reached so far)
//   EASY: a hand cuts from further off, things hang longer, the rest between strokes is shorter, a finger is led towards the line (`lead`, touch only). help 0..2: more of it, for somebody who lost.
import { Round, ROUND_S, HANG, RISE, FALL, COUNTS, TALL } from './rules.js';
import { mulberry32 } from '../kit/rng.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), frac = (v) => v - Math.floor(v);
export const THINGS = { nut: 'COCONUT', crate: 'COIN CRATE', puff: 'PUFFERFISH', mine: 'JELLYFISH', melon: 'MELON', whale: 'THE WHALE', chest: 'TREASURE', ice: 'ICE NUT', big: 'BIG MELON', star: 'GOLD NUT' };
export const SAYS = { nut: 'ONE LINE, ONE CUT', crate: 'TOUCH THE COIN', puff: 'POP IT AS IT RISES', mine: 'GO ROUND IT', melon: 'COUNTS AS TWO', whale: 'BLOWS COCONUTS', chest: 'CUT IT THREE WAYS', ice: 'STOPS THE CLOCK', big: 'HIT IT, HIT IT!', star: 'DOUBLE POINTS' };
/** Ten stages. n: how many in a line (first, last); mix: what is in the shapes, one after the other ('' = coconuts only, a+b = both); then once in the stage: whale, big, chest, giant. win, two: share of all coconuts for the first and second star. */
export const STAGES = [
  { name: 'FIRST CUT', new: 'nut', show: ['nut'], n: [3, 3], gap: 2.9, kinds: ['row', 'arc'], mix: [''], win: 0.5, two: 0.8, goal: ['lines', 2], light: 'day' },
  { name: 'COIN CRATES', new: 'crate', show: ['nut', 'crate'], n: [3, 4], gap: 2.8, kinds: ['row', 'arc'], mix: ['crate', ''], win: 0.5, two: 0.78, goal: ['coins', 2], light: 'harbour' },
  { name: 'POP THE PUFFER', new: 'puff', show: ['nut', 'puff'], n: [3, 4], gap: 2.7, kinds: ['row', 'arc', 'steps'], mix: ['puff', 'puff+crate', ''], win: 0.5, two: 0.62, goal: ['puffs', 2], light: 'day' },
  { name: 'JELLY NIGHT', new: 'mine', show: ['nut', 'mine'], n: [3, 4], gap: 2.7, mix: ['', 'mine', 'mine+crate'], win: 0.55, two: 0.78, goal: ['clean', 1], light: 'night' },
  { name: 'MELON MARKET', new: 'melon', show: ['nut', 'melon'], n: [4, 4], gap: 2.6, mix: ['melon', 'melon+puff', 'melon+crate'], win: 0.55, two: 0.72, goal: ['best', 5], light: 'harbour' },
  { name: 'THAR SHE BLOWS', new: 'whale', show: ['whale', 'nut', 'puff'], n: [3, 4], gap: 2.6, mix: ['', 'puff', 'mine'], whale: 2, win: 0.45, two: 0.56, goal: ['whale', 7], light: 'day' },
  { name: 'TREASURE TIDE', new: 'chest', show: ['chest', 'nut', 'crate'], n: [4, 5], gap: 2.55, mix: ['crate', 'melon', 'mine'], chest: 2, win: 0.5, two: 0.75, goal: ['chest', 1], light: 'harbour' },
  { name: 'ICE COLD', new: 'ice', show: ['ice', 'nut', 'mine'], n: [4, 5], gap: 2.45, mix: ['ice', 'mine', 'puff', 'ice+mine'], win: 0.55, two: 0.76, goal: ['whole', 4], light: 'cove' },
  { name: 'THE BIG MELON', new: 'big', show: ['big', 'melon', 'puff'], n: [4, 5], gap: 2.4, mix: ['melon', 'puff', 'mine+crate'], big: 2, win: 0.55, two: 0.72, goal: ['burst', 1], light: 'gold' },
  { name: 'STORM TIDE', new: 'star', show: ['star', 'whale', 'big'], n: [4, 5], gap: 2.35, mix: ['star', 'mine', 'melon', 'ice+puff', 'crate+mine'], whale: 1, big: 1, giant: true, win: 0.5, two: 0.7, goal: ['giant', 5], light: 'storm' },
];
export const GOALS = { lines: (n) => `${n} LINES OF THREE`, coins: (n) => `${n} COINS`, puffs: (n) => `POP ${n} PUFFERFISH`, clean: () => 'NOT STUNG ONCE', best: (n) => `A LINE THAT PAYS X${n}`, whale: (n) => `CUT ${n} OF THE WHALE'S`, chest: () => 'OPEN THE TREASURE', whole: (n) => `${n} WHOLE LINES`, burst: () => 'BURST THE BIG MELON', giant: (n) => `X${n} IN THE BIG ONE`, cut: (n) => `CUT ${n}` };
/** What has happened in a round, counted from the events of the rules. */
export class Tally {
  constructor() { Object.assign(this, { cut: 0, lines: 0, whole: 0, best: 0, coins: 0, puffs: 0, stings: 0, whale: 0, chest: 0, burst: 0, giant: 0, ices: 0 }); }
  see(events) { for (const e of events) { if (e.who) continue; const q = e.q; if (e.type === 'cut') { if (COUNTS.has(q.type)) { this.cut = Math.min(this.of ?? 1e9, this.cut + 1); if (q.S.whale) this.whale++; if (q.type === 'ice') this.ices++; } else if (q.type === 'puff') this.puffs++; } else if (e.type === 'stroke') { this.best = Math.max(this.best, e.n); if (e.n > 2) this.lines++; if (e.all) this.whole++; this.giant = Math.max(this.giant, e.s.got.filter((o) => o.S.giant).length); } else if (e.type === 'coin') this.coins++; else if (e.type === 'mine') this.stings++; else if (e.type === 'chest') this.chest++; else if (e.type === 'burst') this.burst++; } return this; }
}
/** How far a goal is: [now, wanted]. */
export const have = (T, [w, n], over = false) => (w === 'clean' ? [over && !T.stings ? 1 : 0, 1] : [Math.min(n, T[w]), n]);

const LONE = 0.3, life = (o, hang = 0) => RISE + (o.kind === 'chest' ? 2.2 : o.kind === 'big' ? 3.2 : o.giant ? 0.8 : HANG) + hang + FALL;
/** One coconut by itself, spread so that no two that follow each other are near. */
const lone = (t, i, more = {}) => ({ t, kind: 'lone', n: 1, side: 1, at: [-1 + 2 * frac(0.31 + i * 0.618), 0.8 + 0.85 * frac(0.2 + i * 0.41)], ...more });
/** The whale comes up and blows ten coconuts into the air. */
const whale = (t, side, n = 10) => [{ t, kind: 'whale', side }, ...Array.from({ length: n }, (_, i) => lone(t + 1 + i * LONE, i, { whale: true }))];
function plan(r, s, len) {
  const L = [], end = len - (s.giant ? 8.2 : 3.4), kinds = s.kinds || ['row', 'arc', 'steps', 'zigzag'], once = [...Array(s.whale || 0).fill('whale'), ...Array(s.big || 0).fill('big'), ...Array(s.chest || 0).fill('chest')], every = Math.max(2, Math.round((end - 1) / s.gap / (once.length + 1))); let t = 0.7, i = 0, k = 0;
  while (t < end) {
    if (once.length && k && k % every === 0) { const w = once.shift(), side = r() < 0.5 ? -1 : 1; k++; if (w === 'whale') { L.push(...whale(t, side)); t += 1 + 10 * LONE + 1.3; } else { L.push({ t, kind: w, n: 1, side }); t += w === 'big' ? 4.3 : 3.2; } continue; }
    const m = s.mix[i % s.mix.length].split('+'), u = clamp(t / end, 0, 1), n = Math.round(s.n[0] + (s.n[1] - s.n[0]) * u);
    L.push({ t, side: r() < 0.5 ? -1 : 1, kind: kinds[(r() * kinds.length) | 0], n, crate: m.includes('crate'), mine: m.includes('mine'), puff: m.includes('puff'), special: ['melon', 'ice', 'star'].find((q) => m.includes(q)), from: i > 2 && r() < 0.35 ? (r() < 0.5 ? -1 : 1) : 0, late: true }); i++; k++; t += s.gap;
  }
  if (s.giant) L.push({ t: len - 5.2, kind: 'arc', n: 9, giant: true, side: r() < 0.5 ? -1 : 1 }); return L.map((o) => ({ seed: (r() * 1e9) | 0, ...o }));
}
/** Where the sky would be empty for a while single coconuts come; the old minute is otherwise unchanged. */
export function fill(L, len = ROUND_S) { const O = [...L].sort((a, b) => a.t - b.t), add = []; let end = 0, i = 0; for (const o of [...O, { t: len, kind: 'end' }]) { for (let t = end - 0.9; t < o.t - 1.2; t += 1.1) if (t > 0.3) add.push({ ...lone(t, i++), seed: 1 + i }); if (o.kind !== 'end') end = Math.max(end, o.t + life(o)); } return [...O, ...add].sort((a, b) => a.t - b.t); }
/** How many coconuts a plan offers: upright a shape holds fewer. */
export const offered = (L, tall) => L.reduce((a, o) => a + (o.kind === 'lone' ? 1 : !o.n || o.n < 2 ? 0 : tall ? (o.giant ? TALL.giant : Math.min(TALL.most, o.n)) : o.n), 0);

const soft = (easy, help) => ({ pace: (easy ? 0.92 : 1) * (1 - 0.05 * help), opts: { grip: (easy ? 1.2 : 1) * (1 + 0.07 * help), hang: (easy ? 0.3 : 0) + 0.12 * help, ...(easy || help ? { air: 0, blade: { rest: 110 } } : {}) }, lead: easy || help ? 0.34 + 0.05 * help : 0 });
/** A round of a mode. M.plan is made here, because upright and sideways hold different numbers of coconuts. */
export function begin(M, { seed = 1, tall = false } = {}) {
  M.T = new Tally(); M.see = (ev) => M.T.see(ev); const R = new Round({ busy: true, seed: M.seed ?? seed, tall, len: M.len, order: M.make ? M.make(mulberry32(M.seed ?? seed)) : null, ...M.opts }); if (!M.make) R.plan = fill(R.plan, M.len); M.T.of = M.of = offered(R.plan, tall); M.win = Math.round(M.of * (M.share?.[0] || 0)); M.two = Math.round(M.of * (M.share?.[1] || 0)); return R;
}
export function ladder(i, { easy = false, help = 0 } = {}) { const s = STAGES[i], M = { mode: 'ladder', stage: i, len: i < 2 ? 30 : i < 9 ? 34 : 42, ...soft(easy, help), goal: s.goal, light: s.light, share: [s.win, s.two], seed: 700 + i * 31, make: (r) => fill(plan(r, s, M.len), M.len), stars: (over = false) => { const [a, b] = have(M.T, s.goal, over), one = M.T.cut >= M.win; return [one, M.T.cut >= M.two, a >= b && (one || s.goal[0] !== 'clean')]; } }; return M; }
export function minute({ easy = false } = {}) { return { mode: 'minute', len: ROUND_S, ...soft(easy, 0), light: 'day', stars: () => [] }; }
/** Two people, one after the other, the same coconuts for both. */
export function duel({ easy = false, seed = 1 } = {}) { const s = { n: [3, 5], gap: 2.5, mix: ['', 'crate', 'melon', 'mine', 'star', 'puff'], whale: 1, big: 1 }, M = { mode: 'duel', len: 34, seed, ...soft(easy, 0), light: 'gold', turn: 0, points: [0, 0], make: (r) => fill(plan(r, s, M.len), M.len), stars: () => [] }; return M; }

// ---------- today: one wish a day, the same for everybody ----------
export const dayOf = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
export const dayBefore = (day) => dayOf(new Date(Math.floor(day / 10000), Math.floor(day / 100) % 100 - 1, day % 100 - 1));
const WISH = [['whole', 6, 2], ['best', 5, 5], ['lines', 7, 6], ['whale', 5, 5], ['burst', 1, 1], ['chest', 1, 1], ['coins', 3, 2]], LIGHTS = ['day', 'gold', 'night', 'storm'];   // the wish on NORMAL, on EASY
export function todays(day, easy = false) { const r = mulberry32(day), w = WISH[(r() * WISH.length) | 0], bag = ['crate', 'melon', 'puff', 'mine', 'ice', 'star'].map((q) => [r(), q]).sort((a, b) => a[0] - b[0]).map((q) => q[1]).slice(0, 3); if (w[0] === 'best' && !bag.includes('melon')) bag[0] = 'melon'; if (w[0] === 'coins' && !bag.includes('crate')) bag[0] = 'crate'; const once = { whale: 'whale', burst: 'big', chest: 'chest' }[w[0]] || ['whale', 'big', 'chest'][(r() * 3) | 0]; return { day, wish: [w[0], w[easy ? 2 : 1]], often: { best: 'melon', coins: 'crate' }[w[0]], bag, once, show: [once, ...bag.slice(0, 2)], light: LIGHTS[(r() * 4) | 0] }; }
export function today(day, { easy = false, help = 0 } = {}) { const D = todays(day, easy), s = { n: [4, 5], gap: 2.5, mix: D.often ? [D.often, D.often + '+' + D.bag.find((q) => q !== D.often), D.often, ''] : ['', ...D.bag], [D.once]: 1 }, M = { mode: 'today', day, len: 34, ...soft(easy, help), goal: D.wish, light: D.light, seed: day, make: (r) => fill(plan(r, s, M.len), M.len), stars: (over = false) => { const [a, b] = have(M.T, D.wish, over); return [a >= b]; } }; return M; }

/** A finger near the line of a shape that can be cut now is led towards it, never further than `most` metres off and never past it. Only the finger's way into the rules; jellyfish keep half a metre from every line, so nobody is led into one. */
export function lead(R, [x, y], most) {
  if (!most) return [x, y]; let best = null, d = most; for (const S of R.shapes) { if (S.pts.length < 2 || R.t < S.top - 0.3 || R.t > S.top + S.hang + 0.2) continue; const L = S.line; for (let i = 1; i < L.length; i++) { const [ax, ay] = L[i - 1], bx = L[i][0] - ax, by = L[i][1] - ay, k = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1), 0, 1), px = ax + bx * k, py = ay + by * k, e = Math.hypot(x - px, y - py); if (e < d) { d = e; best = [px, py]; } } }
  if (!best) return [x, y]; const w = 0.85 * (1 - (d / most) ** 2); return [x + (best[0] - x) * w, y + (best[1] - y) * w];
}

// ---------- what is kept: stars, tries, best points, today's days in a row; and the colours of your water, which stars buy ----------
export const WATERS = [{ name: 'SEA WATER', at: 0 }, { name: 'SUNSET', at: 3, c: [0xe8452a, 0xff8a2a, 0xffd25a, 0xfff3c0] }, { name: 'LIME', at: 8, c: [0x3f9a12, 0x7ed321, 0xc4f25a, 0xf4ffd0] }, { name: 'BERRY', at: 14, c: [0x9a1fb8, 0xe03fc8, 0xff8ae6, 0xffe2fa] }, { name: 'NIGHT', at: 20, c: [0x2a2470, 0x4b46c8, 0x7fa0ff, 0xd8f0ff] }, { name: 'PURE GOLD', at: 26, c: [0xb87408, 0xf0a818, 0xffe05a, 0xfffbd8] }];
export const fresh = () => ({ v: 1, stars: STAGES.map(() => 0), lost: STAGES.map(() => 0), best: [0, 0, 0, 0], day: 0, streak: 0, tried: 0, tries: 0, easy: false, water: 0 });
export function load(text) { const n = fresh(); try { const o = JSON.parse(text); if (o && o.v === 1) for (const k in n) if (Array.isArray(n[k])) n[k] = n[k].map((_, i) => Math.max(0, +o[k]?.[i] || 0)); else if (typeof o[k] === typeof n[k]) n[k] = o[k]; } catch { /* a broken save is a new one */ } return n; }
const bits = (m) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1);
export const total = (P) => P.stars.reduce((a, m) => a + bits(m), 0), open = (P, i) => i === 0 || !!(P.stars[i - 1] & 1), shelf = (easy, tall) => (easy ? 2 : 0) + (tall ? 1 : 0);
export const nextStage = (P) => { const i = P.stars.findIndex((m) => !(m & 1)); if (i >= 0) return i; const j = P.stars.findIndex((m) => m !== 7); return j >= 0 ? j : STAGES.length - 1; };
export const helpFor = (P, mode, i) => Math.min(2, mode === 'ladder' ? P.lost[i] : P.tried === i ? P.tries : 0);
/** A finished round goes into the save: { stars: [..], pass, best (a new one), water (a new colour) }. */
export function settle(P, M, R) {
  const before = total(P), out = { stars: M.stars(true), pass: true };
  if (M.mode === 'ladder') { out.pass = out.stars[0]; P.stars[M.stage] |= out.stars.reduce((m, s, i) => m | (s ? 1 << i : 0), 0); P.lost[M.stage] = out.pass ? 0 : P.lost[M.stage] + 1; }
  else if (M.mode === 'minute') { const k = shelf(P.easy, R.tall); out.best = R.score[0] > P.best[k] && P.best[k] > 0; P.best[k] = Math.max(P.best[k], R.score[0]); }
  else if (M.mode === 'today') { out.pass = out.stars[0]; if (P.tried !== M.day) { P.tried = M.day; P.tries = 0; } P.tries = out.pass ? 0 : P.tries + 1; if (out.pass && P.day !== M.day) { P.streak = P.day === dayBefore(M.day) ? P.streak + 1 : 1; P.day = M.day; } }
  out.water = WATERS.findIndex((g) => g.at > before && g.at <= total(P)); if (out.water > 0) P.water = out.water; return out;
}
