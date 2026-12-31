// Coconuts (working name): the rules without a page. Field of a person in metres: x -1.5..1.5, y 0.1..2 up (core/motion/plane.js puts the hands on it). Seeded.
// tall: the picture stands upright (one person): fewer, bigger things on steep lines. Sideways nothing of that counts.
// const R = new Round({ seed, people, tall }); each camera picture: R.hand(who, 0 | 1, [x, y] or null); each frame: for (const e of R.update(dt)) ...; R.things, R.score, R.blades
import { Blade, crosses } from '../core/motion/blade.js'; import { rng, gauss, ease } from '../core/motion/bodies.js';
export const FIELD = { w: 1.5, y0: 0.1, y1: 2, shoulder: 0.85 }, ROUND_S = 60, WAVES = [0, 15, 30, 45], RISE = 1.1, HANG = 0.7, FALL = 0.8, R_CUT = 0.27, REST = 200, AIR = 700, RIPE = 0.2, AGAIN = 1.1, INK = 1.5, SAFE = 0.64;
export const BLADE = { on: 2.6, rest: REST, min: 0.5, calm: 0.25 }, points = (n) => n * (n + 1) / 2, SHAPES = ['row', 'arc', 'steps', 'zigzag'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), angle = (a, b) => { const d = Math.abs(a - b) % Math.PI; return Math.min(d, Math.PI - d) * 57.3; };
/** n places in one readable line that ONE hand can sweep; side: -1 left hand, 1 right hand (its window goes from far out to a little over the middle). */
export function shape(r, kind, n, side, span = 1.9) {
  const w = Math.min(span, (n - 1) * 0.46), lo = -SAFE, hi = 1.4, x0 = lo + r() * (hi - lo - w), dir = r() < 0.5 ? -1 : 1, h = { row: 0.12, arc: 0.4, steps: 0.34, zigzag: 0.15 }[kind], c = 0.95 + 0.45 * r();
  return Array.from({ length: n }, (_, i) => { const k = n < 2 ? 0 : i / (n - 1) * 2 - 1; return [side * (x0 + (k + 1) / 2 * w), c + (kind === 'arc' ? dir * h * (0.5 - k * k) : kind === 'zigzag' ? (i % 2 ? h : -h) : kind === 'steps' ? dir * h * (Math.round((k + 1) * 1.5) / 1.5 - 1) : dir * h * k)]; });
}
/** Upright: how much higher than wide a metre of the field is in the picture (view.js), how far apart things have to be (metres across), how near a hand cuts (across; a little less upwards), how soon a mine is gone after the top, before the next shape comes. */
export const TALL = { up: 2.2, jelly: 1.0, puff: 0.95, cut: 0.36, k: 1.35, most: 4, giant: 5, dive: 0.25 };
export const apart = (p, q) => Math.hypot(p[0] - q[0], (p[1] - q[1]) * TALL.up);
/** Upright: n places, equally far apart in the picture, on a steep line that stays in the middle of the picture. */
export function tallShape(r, kind, n, side, giant) {
  const w = giant ? 1.94 : 1.2 + 0.5 * r(), h = giant ? 1.2 : 1.12 + 0.12 * r(), x0 = giant ? -0.94 : -SAFE + r() * (1.1 + SAFE - w), y0 = 0.62 + r() * (1.87 - 0.62 - h), dir = !giant && r() < 0.5, TAU = 6.2832, bend = r() < 0.5;
  const f = giant ? (k) => [(1 - Math.cos(k * Math.PI)) / 2, Math.sin(k * Math.PI)] : { row: (k) => [k, k], arc: (k) => (bend ? [Math.sin(k * TAU / 4), 1 - Math.cos(k * TAU / 4)] : [1 - Math.cos(k * TAU / 4), Math.sin(k * TAU / 4)]), steps: (k) => [k - 0.1 * Math.sin(k * TAU), k + 0.1 * Math.sin(k * TAU)], zigzag: (k) => [k + 0.16 * Math.sin(k * TAU), k] }[kind];
  const P = Array.from({ length: 121 }, (_, i) => { const [x, y] = f(i / 120); return [side * (x0 + x * w), y0 + (dir ? 1 - y : y) * h]; }), L = [0]; for (let i = 1; i <= 120; i++) L.push(L[i - 1] + apart(P[i], P[i - 1])); return Array.from({ length: n }, (_, i) => P[L.findIndex((l) => l >= L[120] * i / (n - 1) - 1e-9)]);
}
/** The line to draw through a shape, a little longer at both ends. */
export function bestLine(pts) { const a = pts[0], b = pts[1] || [a[0] + 0.3, a[1]], y = pts.at(-1), z = pts.at(-2) || [y[0] - 0.3, y[1]], out = (p, q) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; return [clamp(p[0] + (p[0] - q[0]) / d * 0.35, -1.5, 1.5), clamp(p[1] + (p[1] - q[1]) / d * 0.35, 0.15, 2)]; }; return [out(a, b), ...pts, out(y, z)]; }
/** What a mode (modes.js) may ask for on top: len (seconds), grip (a hand cuts from so many times further off), hang (so much longer at the top, s), air (rest after a stroke into nothing, ms). The plan of a mode may hold more kinds of thing:
 *  o.special = 'melon' (counts as two in a line) | 'ice' (afterwards the clock runs at half speed, see `pace`) | 'star' (its line pays double) in place of one coconut; { kind: 'lone', at: [x, y] } = one coconut by itself, { kind: 'big' } = the giant melon that every stroke hits, { kind: 'whale' } = the whale comes up (whale: true on the lone ones it blows out). */
export const BIG_HITS = 8, ICE = 2.2, COUNTS = new Set(['nut', 'crate', 'melon', 'ice', 'star']);
export class Round {
  constructor({ seed = 1, people = 1, blade = {}, order = null, tall = false, len = ROUND_S, grip = 1, hang = 0, air = AIR, busy = false } = {}) {
    Object.assign(this, { len, grip, hang, tire: air, busy, iceTo: -9, whale: null });
    this.tall = tall && people < 2;
    this.r = rng(seed); this.n = people; this.t = 0; this.over = false; this.things = []; this.shapes = []; this.out = []; this.score = new Array(people).fill(0); this.streak = new Array(people).fill(0); this.ink = new Array(people).fill(-9); this.mineAt = new Array(people).fill(-9); this.missed = new Array(people).fill(null); this.wave = -1; this.id = 0; this.halves = [];
    this.blades = Array.from({ length: people }, () => [new Blade({ ...BLADE, ...blade }), new Blade({ ...BLADE, ...blade })]); this.at = Array.from({ length: people }, () => [null, null]); this.plan = order || this.order();
  }
  /** The whole round beforehand: everybody gets the same things, mirrored for the second person. */
  order() {
    const r = this.r, L = [], add = (t, o) => L.push({ t, side: this.n > 1 ? -1 : r() < 0.5 ? -1 : 1, ...o }); WAVES.forEach((t0, w) => { let t = t0 + (w ? 0 : 1), k = 0; const end = t0 + (w === 3 ? 8.6 : 11.2); for (; t < end; k++) { const n = w === 0 ? (k < 2 ? 3 : 4) : 4 + (r() < 0.5 ? 1 : 0), kind = w === 0 && k < 2 ? 'row' : SHAPES[(r() * 4) | 0];
      if (w === 2 && k === 2) { add(t, { kind: 'chest', n: 1 }); t += 3.4; continue; } if (this.n > 1 && w > 0 && k === 1) { add(t, { kind: 'gold', n: 1 }); t += 2.4; continue; }
      const o = { kind, n, crate: r() < 0.35, mine: w > 0 && r() < 0.45, puff: w > 1 && r() < 0.3, from: w > 0 && r() < 0.4 ? (r() < 0.5 ? -1 : 1) : 0 }; add(t, o); if (w > 1 && k % 3 === 1) { add(t + 1.2, { kind: SHAPES[(r() * 4) | 0], n: 3, from: -(o.from || 1) }); t += 1.1; } t += w === 0 ? 2.7 : 2.4; } });
    add(55.2, { kind: 'arc', n: 9, giant: true }); return L.map((s) => ({ ...s, seed: (r() * 1e9) | 0 }));
  }
  /** How fast the clock should run: half speed after an ice coconut. Whoever calls update() multiplies by it. */
  get pace() { return this.t < this.iceTo ? 0.5 : 1; }
  spawn(o) {
    if (o.kind === 'whale') { this.whale = { t: this.t, side: o.side }; this.out.push({ type: 'whale' }); return; }
    if (this.tall && !o.late && !o.special && o.t >= WAVES[2] && o.n === 3) { if (o.t < 52) { this.plan.unshift({ ...o, t: o.t + 0.6, late: true }); this.plan.sort((a, b) => a.t - b.t); } return; }   // upright there is no room for two shapes at a time
    for (let who = 0; who < this.n; who++) { const r = rng(o.seed), S = { id: ++this.id, who, kind: o.kind, t: this.t, top: this.t + RISE, side: o.side * (who ? -1 : 1), from: (o.from || 0) * (who ? -1 : 1), hang: (o.kind === 'chest' ? 2.2 : o.kind === 'big' ? 3.2 : o.giant ? 0.8 : HANG) + this.hang, whale: !!o.whale, giant: !!o.giant, best: 0 }; let pts = o.kind === 'chest' ? [[S.side * 0.4, 1.15]] : o.kind === 'big' ? [[S.side * 0.12, 1.2]] : o.kind === 'lone' ? [o.at] : o.kind === 'gold' ? [[-S.side * SAFE * 0.9, 1.2]] : this.tall && o.n > 2 ? tallShape(r, o.kind, o.giant ? TALL.giant : Math.min(TALL.most, o.n), S.side, o.giant) : shape(r, o.kind, o.n, S.side, o.giant ? 2.04 : 1.9);
      S.pts = pts; S.line = bestLine(pts); const T = (type, p, more = {}) => { const q = { id: ++this.id, who, S, type, x: p[0], y: p[1], push: null, turn: (this.id * 2.4) % 6.283, spin: (this.id % 2 ? 1 : -1) * (0.8 + (this.id * 0.37) % 1), ...more }; this.things.push(q); return q; }; const crate = o.crate ? (r() * pts.length) | 0 : -1, odd = o.special ? (o.seed >> 3) % pts.length : -1;
      pts.forEach((p, i) => T(o.kind === 'chest' ? 'chest' : o.kind === 'gold' ? 'gold' : o.kind === 'big' ? 'big' : i === odd ? o.special : i === crate ? 'crate' : 'nut', p, { on: true, hits: [] }));
      const free = (d) => { for (let k = 0; k < (this.tall ? 200 : 30); k++) { const p = this.tall ? [S.side * (-1.05 + 2.1 * r()), 0.7 + 1.15 * r()] : [S.side * (-SAFE + r() * 2), 0.6 + 1.2 * r()]; if (this.tall && this.things.some((q) => q.who === who && q.type !== 'coin' && apart([q.x, q.y], p) < d)) continue; if (S.line.every((a, i) => !i || !crosses([...S.line[i - 1], 0], [...a, 1], () => p, 0.55))) return p; } return null; }; if (o.puff) { const p = free(TALL.puff); if (p) T('puff', p); } if (o.mine && this.t - this.mineAt[who] > INK + 1) { const p = free(TALL.jelly); if (p && !this.things.some((q) => q.type === 'mine' && q.who === who)) T('mine', p); }
      this.shapes.push(S); this.out.push({ type: 'shape', who, S }); }
  }
  /** Where a thing is at a time (ms of this round). The whole shape moves as one and stands still at the top. */
  get calm() { return !this.over && !this.things.length && !this.shapes.length; }
  get giant() { return this.shapes.find((S) => S.giant) || null; }
  place(q, ms) { const S = q.S, t = ms / 1000; if (q.type === 'coin') return [q.x, q.y - 0.35 * Math.max(0, t - q.t0)]; const u = t - S.top, k = u < 0 ? u / RISE : u > S.hang ? (u - S.hang) / FALL : 0, p = q.push, g = p ? Math.min(1, (t - p.t) / 0.3) : 0; return [q.x - S.from * (u < 0 ? -u : 0) * 0.7 * S.side + (p ? p.d[0] * g : 0), q.y - 2.1 * k * k + (p ? p.d[1] * g : 0)]; }
  /** Things are cut from a little before the top on: while they rise people bring their hand to the start of the line, and that must not cost anything. */
  ripe(q, t = this.t) { return q.type === 'puff' || t >= q.S.top - RIPE; }
  live(q) { return this.t < (q.type === 'coin' ? q.t0 + 2 : q.S.top + q.S.hang + (this.tall && q.type === 'mine' ? TALL.dive : FALL)); }
  add(who, p) { this.score[who] += p; return p; }
  /** One camera picture (or finger move) of one hand. */
  hand(who, i, p) {
    if (this.over) return; const ms = this.t * 1000, B = this.blades[who][i], s = B.feed(p, ms); this.at[who][i] = p; if (p && B.speed < 1.5) for (const q of this.things) if (q.type === 'coin' && q.who === who && !q.gone) { const [x, y] = this.place(q, ms); if (Math.hypot(x - p[0], y - p[1]) < 0.3) { q.gone = true; this.add(who, 2); this.out.push({ type: 'coin', who, q }); } }
    for (const o of new Set([s, B.s])) if (o && o.len >= B.min) this.run(who, o, i);
  }
  /** A finger left the glass: its stroke is over, and the next one is fresh only after the rest time. */
  poke(who, [x, y]) {   // a tap: the nearest thing under it is knocked away for a point, as often as a dull stroke does it
    const off = (q) => { const p = this.place(q, this.t * 1000); return Math.hypot(p[0] - x, p[1] - y); }, q = this.things.filter((q) => q.who === who && !q.gone && this.live(q) && (COUNTS.has(q.type) || q.type === 'puff') && !(q.push && this.t - q.push.t <= AGAIN)).sort((a, b) => off(a) - off(b))[0];
    if (!q || off(q) > R_CUT * 1.2) return; if (q.push) { q.x += q.push.d[0]; q.y += q.push.d[1]; } q.push = { t: this.t, d: [q.x < x ? -0.3 : 0.3, 0.45] }; this.add(who, 1); this.out.push({ type: 'push', who, q, p: 1 });
  }
  lift(who, i) { const B = this.blades[who][i], t = this.t * 1000; const s = B.flush(); if (s) { if (s.len >= B.min) this.run(who, s, i); } else if (B.ready) B.left = t; B.lift(t); this.at[who][i] = null; }
  /** Does this piece of a stroke cut q. */
  meets(a, b, q) { if (!this.tall || q.type === 'big') return crosses(a, b, (t) => this.place(q, t), (q.type === 'big' ? 0.5 : R_CUT) * this.grip); const f = ([x, y, t]) => [x, y * TALL.k, t]; return crosses(f(a), f(b), (t) => f(this.place(q, t)), TALL.cut * this.grip); }
  run(who, s, i) {
    s.k ??= 1; s.i ??= i; s.got ||= []; for (; s.k < s.pts.length; s.k++) { const a = s.pts[s.k - 1], b = s.pts[s.k]; for (const q of this.things) { if (q.who !== who || q.gone || q.type === 'coin' || q.cutBy === s || !this.ripe(q, b[2] / 1000)) continue; if (!this.meets(a, b, q)) continue; const d = Math.atan2(b[1] - a[1], b[0] - a[0]);
      if (q.type === 'big') { q.cutBy = s; s.any = 'one'; this.smash(who, s, q); continue; }
      if (!s.sharp) { if (!q.push || this.t - q.push.t > AGAIN) { if (q.push) { q.x += q.push.d[0]; q.y += q.push.d[1]; } q.push = { t: this.t, d: [Math.cos(d) * 0.45, Math.sin(d) * 0.45] }; if (q.type !== 'mine') this.add(who, 1); this.out.push({ type: 'push', who, q, p: q.type === 'mine' ? 0 : 1 }); } continue; } q.cutBy = s; if (q.S.pts.length < 2 || q.type === 'puff') s.any = 'one'; this.cut(who, s, q, d); } }
    if (s.done && !s.paid) { s.paid = true; const n = s.got.length + (s.plus || 0); if (n) { this.streak[who] = n > 2 ? this.streak[who] + 1 : this.streak[who]; const m = Math.min(2, 1 + 0.25 * Math.floor(this.streak[who] / 2)), all = s.got.some((q) => s.got.filter((o) => o.S === q.S).length === q.S.pts.length && q.S.pts.length > 2), p = this.add(who, Math.round(points(n) * (all ? 2 : 1) * (s.mine ? 1 : m) * (s.star ? 2 : 1))); for (const S of new Set(s.got.map((q) => q.S))) S.best = Math.max(S.best, s.got.filter((q) => q.S === S).length); this.out.push({ type: 'stroke', who, n, p, all, s, star: !!s.star }); } if (s.sharp && !s.mine && n < 2 && s.any !== 'one' && this.things.some((q) => q.who === who && q.type !== 'coin' && this.ripe(q, s.t0 / 1000))) { this.blades[who][s.i].tire(this.tire); this.out.push({ type: 'air', who, s }); } if (s.mine) this.streak[who] = 0; }
  }
  /** The giant melon: every stroke through it counts, rested or not; the last one bursts it. */
  smash(who, s, q) { const n = q.hits.push(s); this.add(who, 2); this.out.push({ type: 'smash', who, q, s, n }); if (n < BIG_HITS) return; q.gone = true; q.S.best = 1; this.add(who, 15); this.out.push({ type: 'burst', who, q, s }); }
  cut(who, s, q, d) {
    const e = { type: 'cut', who, q, s }; if (q.type === 'mine') { q.gone = true; s.mine = true; this.ink[who] = this.mineAt[who] = this.t; this.out.push({ ...e, type: 'mine' }); return; }
    if (q.type === 'puff') { q.gone = true; if (this.t < q.S.top) { this.add(who, 3); this.out.push(e); } else { s.mine = true; this.out.push({ ...e, type: 'prick' }); } return; }
    if (q.type === 'chest') { if (q.hits.some((h) => angle(h, d) < 35)) return; q.hits.push(d); this.add(who, 2); this.out.push(e); if (q.hits.length === 3) { q.gone = true; q.S.best = 1; this.add(who, 6); this.out.push({ type: 'chest', who, q }); } return; }
    if (q.type === 'gold') { q.hit = this.t; this.out.push(e); const o = this.things.filter((g) => g.type === 'gold' && !g.gone && g.S.t === q.S.t); if (o.length === this.n && o.every((g) => g.hit != null && this.t - g.hit < 1)) { for (const g of o) { g.gone = true; g.S.best = 1; this.add(g.who, 10); } this.out.push({ type: 'gold' }); } return; }
    if (q.type === 'melon') s.plus = (s.plus || 0) + 1; if (q.type === 'star') s.star = true; if (q.type === 'ice') this.iceTo = this.t + ICE;
    const [x, y] = this.place(q, this.t * 1000); this.halves.push({ id: q.id, who, type: q.type, x, y, line: d, turn: q.turn + q.spin * this.t, t: this.t }); q.gone = true; s.got.push(q); this.out.push(e); if (q.type === 'crate') { this.things.push({ id: ++this.id, who, S: q.S, type: 'coin', x, y, t0: this.t }); }
  }
  update(dt) {
    if (this.over) return []; this.t += dt; const w = WAVES.filter((t) => t <= this.t).length - 1; if (w !== this.wave) { this.wave = w; this.out.push({ type: 'wave', w }); } while (this.plan.length && this.plan[0].t <= this.t) this.spawn(this.plan.shift());
    if (this.busy && this.t > 1 && this.t < this.len - 2.5 && (this.plan[0]?.t ?? 99) > this.t + 0.7 && !this.things.some((q) => q.type !== 'coin' && !q.gone)) { const i = this.id; this.spawn({ t: this.t, kind: 'lone', n: 1, side: 1, extra: true, seed: i + 1, at: [-0.8 + 1.6 * ((0.31 + i * 0.618) % 1), 1 + 0.6 * ((0.2 + i * 0.41) % 1)] }); }   // quick hands never wait: one coconut more
    this.things = this.things.filter((q) => !q.gone && this.live(q)); this.halves = this.halves.filter((h) => this.t - h.t < 1); this.shapes = this.shapes.filter((S) => { if (this.t < S.top + S.hang + FALL + 0.3) return true; const m = this.missed[S.who], loss = points(S.pts.length) - points(S.best); if (S.pts.length > 1 && S.best < S.pts.length && (!m || loss > m.loss)) this.missed[S.who] = { S, loss, line: S.line, got: S.best }; return false; });
    if (this.t >= this.len) { this.over = true; this.out.push({ type: 'over', score: [...this.score], missed: this.missed }); } const o = this.out; this.out = []; return o;
  }
}
/** Somebody who aims: sees a shape, takes a hand to the start of its line, waits for the top, one stroke. err: how far off (m), react (s), greed: how often the whole line is seen, not half of it. Also the CPU players (skill 0..1). */
export const SKILL = (k) => ({ err: 0.22 - 0.16 * k, react: 0.75 - 0.4 * k, greed: 0.35 + 0.65 * k, late: 0.16 - 0.1 * k, speed: 4 + 2 * k });
export class Aimer {
  constructor(seed, o = SKILL(0.8), who = 0) { this.r = rng(seed); this.o = o; this.who = who; this.p = [[-0.55, 0.3], [0.55, 0.3]]; this.job = [null, null]; this.done = new Set(); }
  hands(R) {
    const { r, o } = this, t = R.t; for (const S of R.shapes) { if (S.who !== this.who || this.done.has(S.id) || t < S.t + o.react) continue; const i = S.side < 0 ? 0 : 1; if (this.job[i]) continue; this.done.add(S.id); const e = () => gauss(r) * o.err, off = [e(), e()]; let L = S.line.map((p) => [p[0] + off[0] + e() * 0.3, p[1] + off[1] + e() * 0.3]); if (L.length > 4 && r() > o.greed) L = L.slice(0, Math.ceil(L.length / 2) + 1);
      if (S.kind === 'chest') { const c = S.pts[0], ray = (a) => [[c[0] - Math.cos(a) * 0.55, c[1] - Math.sin(a) * 0.55], [c[0] + Math.cos(a) * 0.55, c[1] + Math.sin(a) * 0.55]]; this.job[i] = [0, 2.1, 1.05].map((a, k) => ({ L: ray(a).map((p) => [p[0] + e(), p[1] + e()]), at: S.top + 0.05 + 0.85 * k })); } else { if (Math.hypot(L[0][0] - this.p[i][0], L[0][1] - this.p[i][1]) > Math.hypot(L.at(-1)[0] - this.p[i][0], L.at(-1)[1] - this.p[i][1])) L.reverse(); this.job[i] = [{ L, at: S.top + 0.02 + gauss(r) * o.late }]; } }
    for (const i of [0, 1]) { const J = this.job[i]?.[0]; if (!J) { const c = R.things.find((q) => q.type === 'coin' && q.who === this.who && (q.x < 0 ? 0 : 1) === i), to = c ? R.place(c, t * 1000) : [i ? 0.55 : -0.55, 0.5], d = Math.hypot(to[0] - this.p[i][0], to[1] - this.p[i][1]) || 1, m = Math.min(d, 1.4 / 60); this.p[i] = this.p[i].map((v, k) => v + (to[k] - v) / d * m); continue; }
      if (!J.from) { J.from = this.p[i]; J.t = t; J.len = J.L.slice(1).map((p, k) => Math.hypot(p[0] - J.L[k][0], p[1] - J.L[k][1])); J.sum = J.len.reduce((a, b) => a + b, 0); J.go = Math.max(J.at, t + 0.4 + 0.32); }
      if (t < J.go) { const k = ease((t - J.t) / 0.4); this.p[i] = J.from.map((v, q) => v + (J.L[0][q] - v) * k); continue; } let k = (t - J.go) / (J.sum / o.speed * 1.4), s = clamp(ease(k), 0, 1) * J.sum, a = 0; while (a < J.len.length - 1 && s > J.len[a]) s -= J.len[a++]; const f = Math.min(1, s / (J.len[a] || 1)); this.p[i] = J.L[a].map((v, q) => v + (J.L[a + 1][q] - v) * f); if (k >= 1) { this.job[i].shift(); if (!this.job[i].length) this.job[i] = null; } }
    return this.p;
  }
}
/** Somebody who has understood the rest and nothing else: strikes anywhere in long lines, rests, strikes again, a little more than the rest time apart. */
export class Chancer { constructor(seed, pause = 0.35, speed = 5) { this.speed = speed; this.r = rng(seed); this.pause = pause; this.p = [[-0.5, 1], [0.5, 1]]; this.j = [null, null]; }
  hands(R) { return this.p.map((p, i) => { let j = this.j[i]; if (!j || R.t > j.t + j.d + this.pause) { const side = p[0] > (i ? 0.4 : -0.4) ? -1 : 1, x = clamp(p[0] + side * (1.3 + 0.6 * this.r()), i ? -0.7 : -1.45, i ? 1.45 : 0.7), to = [x, 0.7 + this.r()]; j = this.j[i] = { from: p, to, t: R.t, d: Math.hypot(x - p[0], to[1] - p[1]) / this.speed * 1.4 }; } const k = ease((R.t - j.t) / j.d); return this.p[i] = j.from.map((v, q) => v + (j.to[q] - v) * k); }); } }
/** Somebody who waves both arms as wild as they can. f: strokes there and back a second. */
export class Waver { constructor(seed, f = 2) { const r = this.r = rng(seed); this.q = [0, 1].map(() => ({ f: f * (0.85 + 0.3 * r()), a: r() * 6.3, d: r() * 3.1, w: 0.4 + 0.5 * r() })); }
  hands(R) { return this.q.map((q, i) => { const t = R.t, d = q.d + q.w * t, A = 0.75 + 0.15 * Math.sin(t * 1.3 + q.a), s = A * Math.sin(6.283 * q.f * t + q.a); return [clamp((i ? 0.45 : -0.45) + s * Math.cos(d), -1.5, 1.5), clamp(1.1 + s * 0.8 * Math.sin(d), 0.1, 2)]; }); } }
