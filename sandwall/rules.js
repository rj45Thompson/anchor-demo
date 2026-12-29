// Sand wall (working name), the rules: a wall with a hole comes, your body has to fit. No page, no camera, no clock of its own; seeded.
// A shape: { l: [upper arm, forearm], r: [...], lean, tol?: { l0, l1, r0, r1, lean } } in degrees (0 = hanging, 90 = out to the side, 180 = up). Only angles: a child and an adult fit the same hole.
import { poseOf, apart, mirrored } from '../core/motion/motion.js';
export const LIMBS = ['l0', 'l1', 'r0', 'r1', 'lean'], TOL = { arm: 32, fore: 36, lean: 9 }, SAY = { l0: 'arm', l1: 'arm', r0: 'arm', r1: 'arm', lean: 'body' };
export const WALLS = 9, HATS = 9, ROUND_S = 75, BEST_MS = 300, LAST_MS = 1000, KEEP_MS = 500, WAIT_S = 3, HOLD_S = 0.5;
const stiff = (a) => (a > 118 ? Math.max(TOL.arm, a - 130 + 12) : 0);   // a stiff shoulder ends at 130: above that a hole is wider
const S = (name, l, r, lean = 0, silly = 0) => ({ name, l, r, lean, silly, tol: { ...(stiff(l[0]) && { l0: stiff(l[0]) }), ...(stiff(r[0]) && { r0: stiff(r[0]) }) } });
/** What the beach brings by itself. silly = worth more where a wall has two holes. */
export const BEACH = [S('hands up', [160, 165], [160, 165]), S('aeroplane', [90, 90], [90, 90]), S('strong', [90, 175], [90, 175]), S('scarecrow', [90, 5], [90, 5]), S('hello', [15, 10], [120, 170]), S('teapot', [40, -50], [100, 40]), S('arrow left', [90, 90], [15, 10], -13), S('arrow right', [15, 10], [90, 90], 13), S('zigzag', [90, 175], [90, 5], 0, 1), S('surfer', [95, 60], [110, 85], 13, 1), S('robot', [90, 5], [150, 165], 0, 1), S('windmill', [150, 150], [40, 40], -12, 1), S('crab', [70, 150], [70, 150], 0, 1), S('flamingo', [160, 165], [90, 175], 13, 1), S('scarecrow in the wind', [100, 30], [80, 150], -13, 1)];
export const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), get = (w, k) => (k === 'lean' ? w.lean || 0 : w[k[0]][+k[1]]), base = (k) => (k === 'lean' ? TOL.lean : k[1] === '0' ? TOL.arm : TOL.fore), norm = (a) => ((a % 360) + 540) % 360 - 180;
export const tolOf = (w, k) => w.tol?.[k] ?? base(k);

// ---------- a hole anybody can fit ----------
/** The bodies a hole is tried on: arm lengths in shoulder widths, how high the arm goes, how far the body leans. */
export const BODIES = { adult: { arm: [0.8, 0.75], high: 175, lean: 25 }, child: { arm: [0.66, 0.62], high: 175, lean: 25 }, sitting: { arm: [0.8, 0.75], high: 170, lean: 14 }, stiff: { arm: [0.78, 0.74], high: 130, lean: 11 } };
/** Hands and elbows in shoulder widths from between the shoulders. */
export function place(w, arm = BODIES.adult.arm) { const n = (w.lean || 0) / 57.2958, o = {}; for (const [k, s] of [['l', -1], ['r', 1]]) { const a = w[k][0] / 57.2958, b = w[k][1] / 57.2958, q = [s * 0.5 * Math.cos(n), s * 0.5 * Math.sin(n)], e = [q[0] + s * Math.sin(a) * arm[0], q[1] + Math.cos(a) * arm[0]]; o[k + 's'] = q; o[k + 'e'] = e; o[k + 'w'] = [e[0] + s * Math.sin(b) * arm[1], e[1] + Math.cos(b) * arm[1]]; } o.head = [Math.sin(n) * 0.8, -Math.cos(n) * 0.8]; return o; }
/** Arms out of where fingers dragged the hands to (in shoulder widths, as place gives them): the elbow goes outwards. */
export function fromHands(lw, rw, lean = 0, arm = BODIES.adult.arm) { const n = lean / 57.2958, o = { lean }; for (const [k, s, h] of [['l', -1, lw], ['r', 1, rw]]) { const dx = (h[0] - s * 0.5 * Math.cos(n)) * s, dy = h[1] - s * 0.5 * Math.sin(n), d = clamp(Math.hypot(dx, dy), Math.abs(arm[0] - arm[1]) + 0.05, arm[0] + arm[1] - 0.001), to = Math.atan2(dx, dy), b = Math.acos(clamp((arm[0] ** 2 + d * d - arm[1] ** 2) / (2 * arm[0] * d), -1, 1)); o[k] = [to + b, to - b].map((u) => { const ex = Math.sin(u) * arm[0], ey = Math.cos(u) * arm[0]; return [ex, [u * 57.2958, Math.atan2(Math.sin(to) * d - ex, Math.cos(to) * d - ey) * 57.2958]]; }).sort((a, c) => c[0] - a[0])[0][1]; } return o; }
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** The nearest this body comes to the shape, and whether that fits with room to spare. Hands need half a shoulder width between them and must not cover the face: there a tracker loses them. */
export function fitsBody(w, B, spare = 6) { const near = { l: [clamp(w.l[0], 0, B.high), w.l[1]], r: [clamp(w.r[0], 0, B.high), w.r[1]], lean: clamp(w.lean || 0, -B.lean, B.lean) }, q = place(near, B.arm); return LIMBS.every((k) => apart(get(near, k), get(w, k)) <= tolOf(w, k) - spare) && gap(q.lw, q.rw) >= 0.5 && gap(q.lw, q.head) >= 0.42 && gap(q.rw, q.head) >= 0.42; }
export const possible = (w) => Object.values(BODIES).every((B) => fitsBody(w, B));
/** Any seen pose becomes a hole that EVERY body in BODIES can fit: too hard is moved or widened, never refused. made.changed tells what. */
export function fair(raw) {
  const w = { name: raw.name || 'yours', l: [...raw.l], r: [...raw.r], lean: clamp(raw.lean || 0, -14, 14), tol: {}, made: true }, sh = raw.short || {}, changed = [];
  for (const k of ['l', 'r']) { const a = norm(w[k][0] ?? 20), b = norm(w[k][1] ?? a); w[k] = [a < -90 ? 170 : clamp(a, 0, 170), b]; const bend = clamp(norm(w[k][1] - w[k][0]), -140, 140); w[k][1] = norm(w[k][0] + bend); if (sh[k + 0]) w.tol[k + 0] = 60; if (sh[k + 1]) w.tol[k + 1] = 70; }
  for (const k of ['l', 'r']) if (stiff(w[k][0])) w.tol[k + 0] = Math.max(w.tol[k + 0] || 0, stiff(w[k][0]));
  if (Math.abs(w.lean) > 5) w.tol.lean = TOL.lean + 1;
  // hands off the face and away from each other: open the elbow, then lift the arm to the side, a little at a time
  for (let i = 0; i < 80 && !possible(w); i++) for (const k of ['l', 'r']) { const bad = Object.values(BODIES).some((B) => { const near = { ...w, l: [Math.min(w.l[0], B.high), w.l[1]], r: [Math.min(w.r[0], B.high), w.r[1]], lean: clamp(w.lean, -B.lean, B.lean) }, q = place(near, B.arm); return gap(q.lw, q.rw) < 0.5 || gap(q[k + 'w'], q.head) < 0.42; }); if (!bad) continue; const d = norm(w[k][0] - w[k][1]); if (Math.abs(d) > 5) w[k][1] = norm(w[k][1] + Math.sign(d) * 5); else { w[k][0] += w[k][0] < 90 ? 5 : -5; w[k][1] = w[k][0]; } }
  for (const k of LIMBS) if (apart(get(w, k), k === 'lean' ? raw.lean || 0 : raw[k[0]][+k[1]] ?? 0) > 3) changed.push(k); if (changed.length) w.changed = changed; return w;
}

// ---------- does this body fit this hole ----------
/** One person in front of the walls. feed() every camera picture; glow says limb by limb what fits now; verdict() at the moment the wall is there. */
export class Judge {
  constructor() { this.last = {}; this.h = []; this.glow = {}; this.holes = []; this.lost = null; }
  wall(holes) { this.holes = holes; this.h = []; this.glow = {}; this.best = 0; }
  /** now: from poseOf(pose) or from fingers, null = nobody there. zero: this person's (and this phone's) straight. */
  feed(now, t, zero = 0) {
    const v = {}; this.lost = null; for (const k of LIMBS) { let a = now ? (k === 'lean' ? now.lean - zero : now[k[0]][+k[1]]) : null; if (a != null && Number.isFinite(a)) this.last[k] = { a, t }; else { const o = this.last[k]; a = o && t - o.t < KEEP_MS ? o.a : null; } v[k] = a; if (a == null && !this.lost) this.lost = k; }
    this.now = v; if (!this.holes.length) return; const all = this.holes.map((w) => Object.fromEntries(LIMBS.map((k) => [k, v[k] == null ? null : apart(v[k], get(w, k)) / tolOf(w, k)])));
    this.h.push({ t, all, lost: this.lost }); while (t - this.h[0].t > 1500) this.h.shift();
    const worst = all.map((d) => LIMBS.reduce((a, k) => a + Math.max(0, (d[k] ?? 2) - 0.6), 0)); this.best = worst.indexOf(Math.min(...worst)); const d = all[this.best]; for (const k of LIMBS) this.glow[k] = d[k] != null && d[k] <= (this.glow[k] ? 1.2 : 1);
  }
  get fits() { return !!this.holes.length && LIMBS.every((k) => this.glow[k]); }
  /** { hole } through that one, { hole: -1, bad: [limbs] } splat, { lost: limb } no verdict: a limb was out of sight. The best 300 ms of the last second count, the middle value of each limb in them, so one trembling picture decides nothing. */
  verdict(t) {
    const L = this.h.filter((e) => t - e.t <= LAST_MS), order = this.holes.map((w, i) => i).sort((a, b) => (this.holes[b].silly || 0) - (this.holes[a].silly || 0)); let near = null;
    for (const i of order) for (let a = 0; a < L.length; a++) { const W = L.slice(a).filter((e) => e.t - L[a].t <= BEST_MS); if (W.length < 3 || W.at(-1).t - W[0].t < BEST_MS * 0.6 || W.some((e) => e.lost)) continue; const m = LIMBS.map((k) => W.map((e) => e.all[i][k]).sort((x, y) => x - y)[W.length >> 1]), bad = LIMBS.filter((k, j) => m[j] > 1); if (!bad.length) return { hole: i }; if (!near || bad.length < near.length) near = bad; }
    if (!near || L.at(-1)?.lost) return { lost: L.at(-1)?.lost || this.lost || 'l1' }; return { hole: -1, bad: near };
  }
}

// ---------- bots: they strike poses, the same judge decides ----------
export const BOTS = { easy: { off: 17, miss: 0.3, react: 0.9 }, normal: { off: 13, miss: 0.15, react: 0.7 }, hard: { off: 8, miss: 0.05, react: 0.5 } };
const REST = { l: [14, 10], r: [14, 10], lean: 0 };
export function botPose(b, w, r) { const g = () => (r() + r() + r() - 1.5) * 1.15, o = BOTS[b], q = { l: w.l.map((a) => a + g() * o.off), r: w.r.map((a) => a + g() * o.off), lean: (w.lean || 0) + g() * o.off * 0.25 }; if (r() < o.miss) { const k = 'lr'[r() < 0.5 ? 0 : 1]; q[k] = q[k].map((a) => a + (r() < 0.5 ? -70 : 70)); } return q; }
const between = (a, b, k) => { k = clamp(k, 0, 1); k = k * k * (3 - 2 * k); const m = (x, y) => x + norm(y - x) * k; return { l: [m(a.l[0], b.l[0]), m(a.l[1], b.l[1])], r: [m(a.r[0], b.r[0]), m(a.r[1], b.r[1])], lean: a.lean + (b.lean - a.lean) * k }; };

// ---------- the round ----------
/** The holes a device keeps: the five that caught most people. */
export const keepFive = (list, w, splats) => { const key = (q) => [...q.l, ...q.r, q.lean].map((a) => Math.round(a / 20)).join(), L = list.filter((q) => key(q) !== key(w)); return [{ ...w, splats }, ...L].sort((a, b) => (b.splats || 0) - (a.splats || 0)).slice(0, 5); };
/** Seconds the shape can be seen before the wall is there. */
export const seeS = (k, round) => Math.max(1.6, 3 - 0.13 * k - 0.12 * (round - 1));
/**
 * new Round({ seed, people: 1 | 2, round: 1.., saved: [shapes], bots: [null | 'easy' | 'normal' | 'hard'] })
 * each camera picture: r.pose(i, poseOf(p) or null, ms, zero);   each screen frame: for (const e of r.update(dt)) ...
 * events: wall { holes, who } | freeze { who } | stamp { who, hole } | wait { who, limb } | through { who, hole, silly } | splat { who, bad, hats } | void { who } | over { hats, winner }
 */
export class Round {
  constructor({ seed = 1, people = 1, round = 1, saved = [], bots = [] } = {}) {
    Object.assign(this, { r: rng(seed), people, round, bots, hats: new Array(people).fill(HATS), judges: Array.from({ length: people }, () => new Judge()), t: 0, k: -1, phase: 'gap', left: 1.2, night: round >= 3, result: [], made: null, saved: saved.map((w) => possible(w) ? w : fair(w)), splats: 0 });
    const easy = this.mix(BEACH.filter((w) => !w.silly)), silly = this.mix(BEACH.filter((w) => w.silly)); this.easy = easy; this.sillyOnes = silly; if (round === 1) { const i = easy.findIndex((w) => w.name === 'hands up'); easy.unshift(...easy.splice(i, 1)); } this.acts = bots.map(() => null);
  }
  mix(L) { L = [...L]; for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; }
  get maker() { return (Math.floor(this.k / 3) + this.round - 1) % this.people; }
  pose(i, now, t, zero = 0) { this.ms = t; if (this.bots[i]) return; this.judges[i].feed(now, t, zero); if (this.phase === 'freeze' && i === this.maker) this.seen(now && { ...now, lean: now.lean - zero }, t); }
  /** While FREEZE runs: the last pose that was held for half a second, all of it in sight. */
  seen(q, t) { if (!q || [...q.l, ...q.r].some((a) => a == null)) { this.held = null; return; } const h = this.held; if (h && LIMBS.every((k) => apart(get(h.q, k), get(q, k)) < 16)) { if (t - h.t >= HOLD_S * 1000) this.shape = { l: [...q.l], r: [...q.r], lean: q.lean, short: q.short }; } else this.held = { q, t }; }
  nextHoles() {
    const s = this.k % 3, set = Math.floor(this.k / 3), beach = () => { const w = (this.k > 1 && this.r() < 0.5 && this.sillyOnes.pop()) || this.easy.shift() || this.sillyOnes.pop() || BEACH[1]; return w; };
    if (s < 2) return this.round === 2 ? [this.easy.shift() || BEACH[1], this.sillyOnes.pop() || BEACH[8]] : [beach()];
    if (this.people === 1) { const w = this.kept || (this.saved.length ? this.saved[Math.floor(this.r() * this.saved.length)] : beach()); return [this.kept ? mirrored2(w) : w]; }   // alone: what you made in the set before, the other way round
    return [this.made || beach()];
  }
  /** Two people, last wall: the maker's shape and its mirror picture side by side; each has an own hole, never touching hands. */
  get pair() { return this.people === 2 && this.k === WALLS - 1; }
  holeFor(i) { return this.pair && i !== this.maker ? this.holes.map(mirrored2) : this.holes; }
  update(dt) {
    const ev = []; if (this.phase === 'over') return ev; this.t += dt; this.left -= dt; this.ms = this.ms === undefined || this.bots.every(Boolean) && this.bots.length ? (this.ms ?? 0) + dt * 1000 : this.ms; this.clock = (this.clock ?? 0) + dt;
    if (this.phase === 'wall') for (let i = 0; i < this.people; i++) if (this.bots[i]) this.botTick(i);
    if (this.phase === 'freeze' && this.bots[this.maker]) this.shape ||= botPose('hard', this.sillyOnes[0] || BEACH[12], this.r);
    if (this.left > 0) return ev;
    if (this.phase === 'gap') { this.k++; if (this.k >= WALLS) { this.phase = 'over'; const m = Math.max(...this.hats); ev.push({ type: 'over', hats: [...this.hats], winner: this.people > 1 && this.hats.filter((h) => h === m).length === 1 ? this.hats.indexOf(m) : null }); return ev; }
      if (this.k % 3 === 2) { this.phase = 'freeze'; this.left = 3.5; this.shape = this.held = null; ev.push({ type: 'freeze', who: this.maker }); } else this.send(ev); }
    else if (this.phase === 'freeze') { this.made = this.shape && fair(this.shape); if (this.people === 1) { const mine = this.made; this.send(ev, mine); this.kept = mine || this.kept; } else { if (this.made) ev.push({ type: 'stamp', who: this.maker, hole: this.made }); this.send(ev); } }
    else if (this.phase === 'wall') this.arrive(ev);
    return ev;
  }
  send(ev, mine) { if (mine) ev.push({ type: 'stamp', who: 0, hole: mine }); this.holes = this.nextHoles(); this.phase = 'wall'; this.waited = false; this.left = this.see = seeS(this.k, this.round); for (let i = 0; i < this.people; i++) { this.judges[i].wall(this.holeFor(i)); if (this.bots[i]) { const H = this.holeFor(i), w = H.length > 1 && (this.bots[i] === 'hard' || this.r() < 0.4) ? H[1] : H[0]; this.acts[i] = { from: this.acts[i]?.to || REST, to: botPose(this.bots[i], w, this.r), t: this.clock }; } } ev.push({ type: 'wall', k: this.k, holes: this.holes, each: this.judges.map((j) => j.holes), pair: this.pair, made: this.holes[0].made || false, see: this.see }); }
  botTick(i) { const a = this.acts[i]; this.judges[i].feed(between(a.from, a.to, (this.clock - a.t - BOTS[this.bots[i]].react) / 0.5), this.ms); }
  arrive(ev) {
    const V = this.judges.map((j) => j.verdict(this.ms ?? 0)); const gone = V.findIndex((v) => v.lost);
    if (gone >= 0 && !this.waited) { this.waited = true; this.left = WAIT_S; ev.push({ type: 'wait', who: gone, limb: V[gone].lost }); return; }
    let splat = false; V.forEach((v, i) => { if (v.lost) ev.push({ type: 'void', who: i }); else if (v.hole >= 0) { const s = this.holes.length > 1 && this.holes[v.hole].silly; if (s) this.hats[i] += 2; ev.push({ type: 'through', who: i, hole: v.hole, silly: !!s }); } else { splat = true; this.splats++; this.hats[i] = Math.max(0, this.hats[i] - 1); ev.push({ type: 'splat', who: i, bad: v.bad, hats: this.hats[i] }); } this.result.push({ k: this.k, who: i, ...v }); });
    if (this.holes[0].made) this.saved = keepFive(this.saved, this.holes[0], V.filter((v) => v.hole === -1).length); for (const j of this.judges) j.wall([]); this.phase = 'gap'; this.left = splat ? 2 : 1;
  }
}
const mirrored2 = (w) => ({ ...mirrored(w), tol: w.tol && Object.fromEntries(Object.entries(w.tol).map(([k, v]) => [k[0] === "l" && k !== "lean" ? "r" + k[1] : k[0] === "r" ? "l" + k[1] : k, v])) });
export { mirrored2 as mirror };
