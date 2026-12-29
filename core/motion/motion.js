// core/motion: movements out of body poses. Pure: no page, no three.js, no clock of its own.
//   const m = new Motion({ kinds: ['throw', 'lean'], n: 4, lock });           lock = what CamSetup hands over (who stands where, how big); may be left out
//   each frame:  for (const e of m.read(hub, now)) if (e.kind === 'throw' && e.phase === 'peak') shoot(e.who, e.strength, e.aim);
//   m.at(who, 'rh', now)      a hand a little ahead of the last picture, so the drawing feels immediate. m.view(who): everything about a person now
// An event: { who, kind, phase: 'start' | 'peak' | 'end', strength 0..1, t (ms), hand: 'l' | 'r', side: -1 left | 1 right, speed, dir: [x, y], from, to, aim, path }
//   start = something begins (for a sound or a glow, may come to nothing); peak = IT COUNTS NOW (contact, release, the bar is crossed); end = over
// All lengths are in the person's own shoulder widths (u), all speeds in u a second: a child of 1.1 m and an adult are equal. x to the right as on the screen, y down.
export const HAND_KINDS = ['swing', 'slash', 'smash', 'throw', 'roll', 'punch'], BODY_KINDS = ['lean', 'step', 'jump', 'squat', 'still', 'reach', 'pose', 'armsup'];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), HOLD = 200, FORGET = 1500, TORSO = 1.4, seen = (q) => !!q && (q.v ?? 1) > 0.3;

/** Who is who: people keep their number while they walk, cross and are hidden for a moment. Guess where each one would be by now, then the closest and most alike pairs first. */
export class People {
  constructor(n = 4, lock = null) { this.n = n; this.who = new Array(n).fill(null); if (lock) for (let i = 0; i < Math.min(n, lock.n || 0); i++) if (lock.slots[i] != null) this.who[i] = { x: lock.slots[i], y: lock.shoulderY?.[i] ?? 0.4, vx: 0, u: lock.span[i] || 0.18, t: null, first: true }; }
  match(poses, t) {
    const out = new Array(this.n).fill(null), pairs = [], cand = poses.map((p) => ({ p, x: p.cx * p.asp, y: p.cy, u: size(p) }));
    this.who.forEach((w, i) => { if (!w) return; if (w.t != null && t - w.t > FORGET) { this.who[i] = null; return; }
      const gap = w.t == null ? 0 : (t - w.t) / 1000, wx = w.first ? w.x * (cand[0]?.p.asp || 4 / 3) : w.x + w.vx * Math.min(gap, 0.8), reach = w.first ? 2.5 : 1.1 + 2.2 * Math.min(gap, 0.6);
      cand.forEach((c, k) => { const d = Math.hypot(c.x - wx, (c.y - w.y) * 0.6) / w.u, like = Math.abs(Math.log(c.u / w.u)); if (d < reach) pairs.push([d + 1.2 * like, i, k]); }); });
    const used = new Set(); pairs.sort((a, b) => a[0] - b[0]);
    for (const [, i, k] of pairs) { if (out[i] || used.has(k)) continue; used.add(k); out[i] = cand[k]; }
    cand.map((c, k) => [c, k]).filter(([, k]) => !used.has(k)).sort((a, b) => a[0].x - b[0].x).forEach(([c]) => { const i = this.who.findIndex((w, j) => !w && !out[j]); if (i >= 0) out[i] = c; });
    out.forEach((c, i) => { if (!c) return; const w = this.who[i];
      if (!w || w.first) this.who[i] = { x: c.x, y: c.y, vx: 0, u: w?.u || c.u, t };
      else { const dt = Math.max(0.01, (t - w.t) / 1000), a = 1 - Math.exp(-dt / 0.15); w.vx += (clamp((c.x - w.x) / dt, -8 * w.u, 8 * w.u) - w.vx) * a; w.x = c.x; w.y += (c.y - w.y) * 0.5; w.u += (c.u - w.u) * 0.08; w.t = t; } });
    return out.map((c) => c && c.p);
  }
}
/** A person's shoulder width in picture heights; from the back too when they stand turned sideways. */
export function size(p) { const s = Math.hypot((p.rs.x - p.ls.x) * p.asp, p.rs.y - p.ls.y); if (!seen(p.lp) || !seen(p.rp)) return Math.max(s, 0.03); return Math.max(s, Math.hypot((p.lp.x + p.rp.x) / 2 * p.asp - p.cx * p.asp, (p.lp.y + p.rp.y) / 2 - p.cy) / TORSO * 0.85, 0.03); }

// one hand: speed over about 60 ms whatever the camera's pace, one stroke at a time
class Hand {
  constructor(side) { this.side = side; this.h = []; this.s = null; this.last = null; this.path = []; this.v = [0, 0, 0]; }
  feed(q, t, dt, out) { this.see(q, t, dt, out); if (q) this.hid = false; }
  see(q, t, dt, out) {
    if (!q) { this.hid = true; if (this.h.length && t - this.h.at(-1).t > HOLD) { if (this.s) this.over(t, out); this.h.length = 0; this.pre = this.last1 = null; this.v = [0, 0, 0]; } return; }
    if (this.h.length && t - this.h.at(-1).t > 300) { if (this.s) this.over(t, out); this.h.length = 0; this.pre = this.last1 = null; }
    const e = { t, x: q[0], y: q[1], z: q[2], e: q[3] }; this.h.push(e); while (this.h.length > 2 && t - this.h[1].t >= 55) this.h.shift();
    // out for one picture and back: the tracker jumped, no hand did. That picture is forgotten
    if (this.pre) { const [p0, p1] = this.pre, A = [p1.x - p0.x, p1.y - p0.y], B = [e.x - p1.x, e.y - p1.y], la = Math.hypot(...A), lb = Math.hypot(...B); if (la > 0.2 && lb > 0.12 && A[0] * B[0] + A[1] * B[1] < -0.6 * la * lb) { this.h = this.h.filter((q) => q !== p1); if (this.h.length < 2) this.h.unshift(p0); if (this.s) { if (this.s.was) Object.assign(this.s, this.s.was); else this.s = null; } this.pre = [p0, e]; } else this.pre = [p1, e]; } else this.pre = this.last1 ? [this.last1, e] : null; this.last1 = e;
    if (this.h.length < 2) return; const a = this.h[0], d = Math.max(0.02, (t - a.t) / 1000), v = this.v = [(e.x - a.x) / d, (e.y - a.y) / d, (e.e - a.e) / d], b = this.h.at(-2), step = [e.x - b.x, e.y - b.y];
    const flat = Math.hypot(v[0], v[1]), sp = Math.max(flat, v[2]), s = this.s;
    if (flat > 3.4) { this.path.push([e.x, e.y, t]); if (this.path.length === 1) this.path.unshift([a.x, a.y, a.t]); } else if (this.path.length && t - this.path.at(-1)[2] > 90) this.path = []; while (this.path.length && t - this.path[0][2] > 260) this.path.shift();
    if (!s) { if (sp > 1.7) this.s = { t0: a.t, from: a, peak: sp, pv: v, pt: (a.t + t) / 2, hit: {}, n: 1, prev: sp, py: (a.y + e.y) / 2, low: Math.max(a.y, e.y), base: a.e }; return; }
    s.n++; if (this.hid) s.gap = true; const turn = s.pv[0] * step[0] + s.pv[1] * step[1] < -0.05 * Math.hypot(s.pv[0], s.pv[1]);
    if (turn && flat > 1.7) { this.over(t, out); this.s = { t0: b.t, from: b, peak: sp, pv: v, pt: t, hit: {}, n: 1, prev: sp, py: (b.y + e.y) / 2, low: Math.max(b.y, e.y), base: b.e }; return; }
    s.was = { peak: s.peak, py: s.py, pv: s.pv, pt: s.pt, prev: s.prev, n: s.n - 1 }; s.steady = s.prev > 0.3 * sp; const falling = sp < s.prev; if (sp > s.peak) { s.peak = sp; s.py = (a.y + e.y) / 2; s.pv = v; s.pt = (a.t + t) / 2; } s.prev = sp; s.now = e; s.dt = dt; s.falling = falling; s.v = v;
    if (sp < 0.35 * s.peak || t - s.t0 > 900) { s.falling = true; out(s, this); this.over(t, out); return; }
    out(s, this);
  }
  over(t, out) { const s = this.s; this.s = null; if (s) { s.done = true; if (!s.now) return; out(s, this); this.last = { t, v: s.pv, peak: s.peak, hit: Object.keys(s.hit).some((k) => s.hit[k] === 2) }; } }
}
// what a stroke is. The least speeds lie above a hand that goes to the hair, back to its place or swings while walking (up to 5 u a second); a game may ask for other ones: new Motion({ min: { throw: 4 } }). can(): could it be this one yet. full: the speed that is strength 1. Checked at the fastest moment, so nothing waits for the hand to stop.
const STROKE = {
  swing: { min: 6.5, full: 18, can: (s, d) => Math.abs(d[0]) > 0.45 && Math.abs(s.pv[0]) > 1.1 * Math.abs(s.pv[1]) },
  slash: { min: 7, full: 18, can: (s, d) => Math.hypot(d[0], d[1]) > 0.42 && Math.hypot(s.pv[0], s.pv[1]) > 6 },
  smash: { min: 6.5, full: 18, can: (s, d) => d[1] > 0.4 && s.pv[1] > 0.75 * Math.hypot(s.pv[0], s.pv[1]) },
  throw: { min: 6.2, full: 12, can: (s, d) => d[1] < -0.32 && -s.pv[1] > 0.6 * Math.hypot(s.pv[0], s.pv[1]) && s.now.y < 0.95 },
  roll: { min: 3.9, full: 8, can: (s, d) => d[1] < -0.28 && s.low > 1.15 && (s.py > 1.06 || (s.gap && s.low > 1.5)) && -s.pv[1] > 0.5 * Math.hypot(s.pv[0], s.pv[1]) },
  punch: { min: 4.5, full: 14, can: (s, d) => s.now.e - s.base > 0.42 && s.pv[2] > 3 && s.now.y > -0.9 && s.now.y < 0.75 },
};
/** The pose of a body in degrees: { l: [upper arm, forearm], r, ll: [thigh, shin], rl, lean }, 0 = hanging down, 90 = out to that side, 180 = up. null = not seen. A limb pointing at the camera is short in the picture and says little: short lists those. */
export function poseOf(p, u = size(p)) {
  const short = {}, a = (id, q, w, out, need) => { if (!seen(q) || !seen(w)) return null; const x = (w.x - q.x) * p.asp * out, y = w.y - q.y; if (Math.hypot(x, y) < need * u) short[id] = true; return Math.atan2(x, y) * 57.2958; };
  return { l: [a('l0', p.ls, p.le, -1, 0.3), a('l1', p.le, p.lw, -1, 0.28)], r: [a('r0', p.rs, p.re, 1, 0.3), a('r1', p.re, p.rw, 1, 0.28)], ll: [a('ll0', p.lp, p.lk, -1, 0.3), a('ll1', p.lk, p.la, -1, 0.3)], rl: [a('rl0', p.rp, p.rk, 1, 0.3), a('rl1', p.rk, p.ra, 1, 0.3)], lean: tilt(p), short };
}
/** How far two directions are apart, 0..180. */
export const apart = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
/** The same pose as in a mirror. */
export const mirrored = (w) => ({ ...w, l: w.r, r: w.l, ...(w.ll || w.rl ? { ll: w.rl, rl: w.ll } : {}), lean: w.lean == null ? w.lean : -w.lean });
/** How alike a body is to a pose, 0..1. want: any part of what poseOf gives. mirror: also try the other way round. */
export function poseMatch(p, want, mirror = false) {
  if (!p) return 0; const now = poseOf(p);
  const score = (w) => { let sum = 0, n = 0; for (const [k, g] of [['l', 1], ['r', 1], ['ll', 0.8], ['rl', 0.8]]) if (w[k]) for (const i of [0, 1]) if (w[k][i] != null) { n += g; if (now[k][i] != null) sum += g * clamp(1 - Math.max(0, apart(now[k][i], w[k][i]) - 8) / 50); }
    if (w.lean != null) { n += 1; sum += clamp(1 - Math.max(0, Math.abs(now.lean - w.lean) - 4) / 25); } return n ? sum / n : 0; };
  const a = score(want); return mirror ? Math.max(a, score(mirrored(want))) : a;
}
/** Degrees the back leans to the right (+) or left (-). Without hips in the picture (sitting at a table): from the slope of the shoulders and where the head is. */
export function tilt(p) { if (seen(p.lp) && seen(p.rp)) return Math.atan2((p.cx - (p.lp.x + p.rp.x) / 2) * p.asp, Math.max(0.01, (p.lp.y + p.rp.y) / 2 - p.cy)) * 57.2958; return Math.atan2(p.rs.y - p.ls.y, Math.max(0.01, (p.rs.x - p.ls.x) * p.asp)) * 57.2958; }

class Person {
  constructor(who, u, m) { this.who = who; this.m = m; this.u = u; this.fixed = !!u; this.hands = { l: new Hand('l'), r: new Hand('r') }; this.cool = {}; this.on = {}; this.n = 0; this.ref = null; this.t = null; this.vel = {}; this.pos = {}; this.motion = 0; this.quiet = 0; this.lean = 0; this.arm = 1.45; this.zone = {}; this.lost = 0; }
  feed(p, t, emit) {
    const m = this.m, dt = this.t == null ? 1 / 30 : clamp((t - this.t) / 1000, 0.005, 0.3), S = size(p); this.t = t; this.p = p; this.n++;
    this.u = this.u ? this.u + (S - this.u) * (this.n < 8 && !this.fixed ? 0.4 : 1 - Math.exp(-dt / 4)) : S; const u = this.u, hip = seen(p.lp) && seen(p.rp), c = [p.cx * p.asp, p.cy];
    this.c = this.c && dt < 0.3 ? [this.c[0] + (c[0] - this.c[0]) * 0.7, this.c[1] + (c[1] - this.c[1]) * 0.7] : c;
    // where things are and how fast, for drawing ahead and for holding still
    let mv = 0, mn = 0; for (const [k, q] of [['head', p.head], ['lh', p.lh], ['rh', p.rh], ['c', { x: p.cx, y: p.cy }]]) { if (!seen(q)) { delete this.pos[k]; continue; } const o = this.pos[k], x = q.x * p.asp;
      if (o) { const vx = (x - o.x) / dt, vy = (q.y - o.y) / dt, a = 1 - Math.exp(-dt / 0.05), v = (this.vel[k] ||= [0, 0]), back = v[0] * vx + v[1] * vy < 0; v[0] += (vx - v[0]) * (back ? 1 : a); v[1] += (vy - v[1]) * (back ? 1 : a); } else this.vel[k] = [0, 0]; this.pos[k] = { x, y: q.y }; }
    this.was = (this.was || []).filter((o) => t - o.t < 210); const old = this.was.find((o) => t - o.t <= 140) || this.was.at(-1); if (old) for (const [k, w] of [['head', 2], ['c', 3], ['lh', 0.7], ['rh', 0.7]]) if (this.pos[k] && old[k]) { mv += Math.hypot(this.pos[k].x - old[k].x, this.pos[k].y - old[k].y) / u / ((t - old.t) / 1000) * w; mn += w; } this.was.push({ t, ...this.pos });
    const raw = mn ? clamp((mv / mn - 0.35) / 1.1) : 0; this.motion += (raw - this.motion) * (1 - Math.exp(-dt * (raw > this.motion ? 10 : 6)));
    if (m.has.hand) for (const [k, q, sh] of [['l', p.lh, p.ls], ['r', p.rh, p.rs]]) { let r = null; if (seen(q)) { const x = q.x * p.asp, z = ((q.z ?? 0) - (sh.z ?? 0)) * p.asp; r = [(x - this.c[0]) / u, (q.y - this.c[1]) / u, z / u, Math.hypot(x - sh.x * p.asp, q.y - sh.y, z) / u]; }
      this.hands[k].feed(r, t, dt, (s, h) => this.stroke(s, h, t, emit)); }
    // how long this person's arms are, shoulder to hand: seen full length when they hang or stretch, shorter when they point at the camera, so the longer ones count
    for (const [q, e, h] of [[p.ls, p.le, p.lh], [p.rs, p.re, p.rh]]) if (seen(e) && seen(h)) { const l = (Math.hypot((e.x - q.x) * p.asp, e.y - q.y) + Math.hypot((h.x - e.x) * p.asp, h.y - e.y)) / u, d = clamp(l - this.arm, -0.25, 0.25); this.arm = clamp(this.arm + d * (d > 0 || this.n < 30 ? 0.08 : 0.002), 1, 2.2); }
    // both arms up: the LOWER hand counts, in arm lengths above the shoulders; a high catch (plane.js) ends at 0.62. The picture before has them on their way already, so one jumping point is no throw; once down, 0.4 s until the next
    if (m.has.armsup && this.pos.lh && this.pos.rh) { const h = (this.c[1] - Math.max(this.pos.lh.y, this.pos.rh.y)) / u / this.arm, on = m.min.armsup ?? 0.76, o = this.on.armsup; const come = h > on && (this.high ?? 0) > on - 0.4; this.high = h; if (o) { if (h < on - 0.12) this.cool.armsup = t + 400; this.bar('armsup', t, h, on, on - 0.12, 1, emit); } else if (come && t > (this.cool.armsup || 0)) this.bar('armsup', t, h, on, on - 0.12, 1, emit); }
    if (m.has.body) this.body(p, t, dt, u, hip, emit);
    for (const z of m.zones) this.reach(z, p, t, dt, u, emit); for (const w of m.poses) this.match(w, p, t, dt, emit);
  }
  stroke(s, h, t, emit) {
    const now = s.now || s.from, d = [now.x - s.from.x, now.y - s.from.y];
    for (const k of this.m.hand) { const K = STROKE[k], st = s.hit[k]; const ev = (phase, strength) => emit({ who: this.who, kind: k, phase, strength, t: s.pt, hand: h.side, side: Math.sign(s.pv[0]) || 1, speed: s.peak, dir: [s.pv[0], s.pv[1]], from: [s.from.x, s.from.y], to: [now.x, now.y], aim: clamp((now.x - (h.side === 'l' ? -0.5 : 0.5)) / 1.6, -1, 1), path: h.path });
      if (s.done) { if (st === 1 && s.gap) { s.hit[k] = 2; ev('peak', clamp(s.peak / K.full)); } if (st) ev('end', st === 2 ? clamp(s.peak / K.full) : 0); continue; }
      if (st === 2 || s.n < 2 || s.peak < (this.m.min[k] ?? K.min) * (s.gap ? 0.75 : 1) || t < (this.cool[k + h.side] || 0)) continue;
      const L = h.last; if (L && L.hit && s.t0 - L.t < 900 && s.peak < 0.75 * L.peak && L.v[0] * s.pv[0] + L.v[1] * s.pv[1] < 0) continue;   // the hand on its way back
      if (!(st && s.gap) && !K.can(s, d)) continue; if (!st) { s.hit[k] = 1; ev('start', clamp(s.peak / K.full)); }
      // now: the speed is falling, or at this camera pace the next picture would be past the fastest moment
      if (s.falling || (s.dt > 0.05 && s.steady)) { s.hit[k] = 2; this.cool[k + h.side] = t + 320; ev('peak', clamp(s.peak / K.full)); } }
  }
  // a state with a bar to cross: start and peak at the crossing (strength then), the peak's height again with 'end'
  bar(kind, t, val, on, off, full, emit, more = {}) {
    const o = this.on[kind]; if (!o) { if (val > on) { this.on[kind] = { max: val, ...more }; for (const phase of ['start', 'peak']) emit({ who: this.who, kind, phase, strength: clamp(val / full), t, value: val, ...more }); } return; }
    o.max = Math.max(o.max, val); if (val < off) { delete this.on[kind]; emit({ who: this.who, kind, phase: 'end', strength: clamp(o.max / full), t, value: o.max, ...more }); }
  }
  /** The bar of a kind: the usual one, the game's own (min: { jump: 0.2 }) or one a person (min: { jump: [0.2, 0.14] }). */
  least(k, usual) { const w = this.m.min[k]; return (Array.isArray(w) ? w[this.who] : w) ?? usual; }
  body(p, t, dt, u, hip, emit) {
    const has = this.m.has, x = p.cx * p.asp, feet = seen(p.la) && seen(p.ra) ? (p.la.y + p.ra.y) / 2 : null, hy = hip ? (p.lp.y + p.rp.y) / 2 : null;
    if (!this.ref) this.ref = { y: p.cy, hy, feet, lean: 0, x, n: 0 }; const r = this.ref, B = (this.B ||= { y: p.cy, x, vy: 0, vx: 0 }), k = 1 - Math.exp(-dt / 0.035);
    const oy = B.y, ox = B.x; B.y += (p.cy - B.y) * k; B.x += (x - B.x) * k; const kv = 1 - Math.exp(-dt / 0.05); B.vy += ((B.y - oy) / dt - B.vy) * kv; B.vx += ((B.x - ox) / dt - B.vx) * kv;
    if (hy != null) B.hy = B.hy == null ? hy : B.hy + (hy - B.hy) * k; if (feet != null) B.f = B.f == null ? feet : B.f + (feet - B.f) * k;
    const ahead = 0.05, up = (r.y - B.y - B.vy * ahead) / u, hipUp = hy == null || r.hy == null ? up : (r.hy - B.hy) / u, footUp = feet == null || r.feet == null ? up : (r.feet - B.f) / u;
    // lean: what this person's straight is, learned slowly
    const L = tilt(p); this.lean += (L - this.lean) * (1 - Math.exp(-dt / 0.06)); const dev = this.lean - r.lean; if (Math.abs(dev) < 7) r.lean += dev * (1 - Math.exp(-dt / 3));
    if (has.lean) { const s = Math.sign(dev), o = this.on.lean; this.bar('lean', t, o ? dev * o.side : Math.abs(dev), 12, 7, 30, emit, { side: o ? o.side : s }); }
    const calm = Math.abs(B.vy) < 0.35 * u; r.n++;
    if (has.jump) { const o = this.on.jump, J = this.least('jump', 0.24); if (r.tall != null && Math.abs(B.y - r.tall) < 0.15 * u && calm) { r.y = r.tall; r.tall = null; } if (o || (r.n > 6 && (r.tall == null || B.y < r.tall - 0.2 * u) && -B.vy > 4.6 * J * u && hipUp > J / 2 && footUp > J / 2)) this.bar('jump', t, Math.min(up, o ? up : hipUp + 0.2), J, J / 2, 0.9, emit); if (this.on.jump && calm && ++this.on.jump.calm > 12) delete this.on.jump; else if (this.on.jump) this.on.jump.calm ||= 0; }
    if (has.squat) { const S = this.least('squat', 0.42); this.bar('squat', t, r.n > 6 ? Math.min(-up, hy == null || r.hy == null || this.m.bow ? 9 : -hipUp + 0.15) : 0, S, S * 0.52, 1.2, emit); }
    // standing height: follows while standing; after a squat of 6 s the person has sat down, that is the new height
    const low = this.on.squat; if (low) low.t0 ??= t; else if (r.tall == null) this.stood = r.y; if (!this.on.jump && ((!low && Math.abs(up) < 0.2) || r.n < 6 || (low && t - low.t0 > 6000) || (!low && calm && (this.off = (this.off || 0) + dt) > 0.7))) { const a = r.n < 6 ? 0.5 : low || this.off > 0.7 ? 1 : 1 - Math.exp(-dt / 1.2); r.y += (B.y - r.y) * a; if (hy != null) r.hy = r.hy == null ? hy : r.hy + (B.hy - r.hy) * a; if (feet != null) r.feet = r.feet == null ? feet : r.feet + (B.f - r.feet) * a; if (low && a === 1) { r.tall ??= this.stood; delete this.on.squat; } if (Math.abs(up) < 0.2) this.off = 0; }
    // a step: the feet's place moves to another one, from standing. Needs the person to have stood for a moment, so somebody walking about does not step without end
    if (has.step) { const mx = hip ? (p.lp.x + p.rp.x) / 2 * p.asp : x, G = (this.G ||= { x: mx, at: mx, still: 0 }); G.x += (mx - G.x) * k; const v = (G.x - (G.old ?? G.x)) / dt / u; G.old = G.x; G.v = (G.v || 0) + (v - (G.v || 0)) * kv;
      if (Math.abs(G.v) < 0.7) { G.still += dt; if (G.still > 0.12) { if (!G.ready) G.at = G.x; G.at += (G.x - G.at) * (1 - Math.exp(-dt / 0.12)); G.ready = true; } } else G.still = 0;
      const gone = (G.x + G.v * u * ahead - G.at) / u; if (G.ready && Math.abs(gone) > 0.5) { G.ready = false; const e = { who: this.who, kind: 'step', side: Math.sign(gone), strength: clamp(Math.abs(G.v) / 5), t, value: gone }; emit({ ...e, phase: 'start' }); emit({ ...e, phase: 'peak' }); G.go = e; } if (G.go && G.ready) { emit({ ...G.go, phase: 'end', t }); G.go = null; } }
    if (has.still) { this.quiet = this.motion < 0.12 ? this.quiet + dt : 0; const o = this.on.still; if (!o && this.quiet > 0.5) { this.on.still = {}; for (const phase of ['start', 'peak']) emit({ who: this.who, kind: 'still', phase, strength: 1 - this.motion, t }); } else if (o && this.motion > 0.3) { delete this.on.still; emit({ who: this.who, kind: 'still', phase: 'end', strength: this.motion, t }); } }
  }
  /** Is a hand (or the body) at a place? place: { id, x, y, r, with: 'hands' | 'body' | 'any', who }, in u from between the shoulders. */
  reach(z, p, t, dt, u, emit) {
    if (z.who != null && z.who !== this.who) return; const w = z.with || 'hands', pts = []; if (w !== 'body') for (const [k, n] of [['l', 'lh'], ['r', 'rh']]) if (seen(p[n])) pts.push([k, p[n], this.vel[n]]); if (w !== 'hands') pts.push(['b', { x: p.cx, y: p.cy + 0.5 * u }, this.vel.c], ['b', p.head, this.vel.head]);
    const cx = this.home ?? this.c[0]; let best = null; for (const [k, q, v = [0, 0]] of pts) { const d = Math.hypot((q.x * p.asp + v[0] * 0.04 - (w === 'hands' ? this.c[0] : cx)) / u - z.x, (q.y + v[1] * 0.04 - this.c[1]) / u - z.y); if (!best || d < best.d) best = { d, k, v }; }
    const id = 'reach:' + z.id, o = this.on[id]; if (!best) { if (o && t - o.t > HOLD) { delete this.on[id]; emit({ who: this.who, kind: 'reach', id: z.id, phase: 'end', strength: 0, t }); } return; }
    if (best.d < z.r) { if (!o) { const e = { who: this.who, kind: 'reach', id: z.id, hand: best.k, strength: clamp(Math.hypot(...best.v) / u / 8), t }; emit({ ...e, phase: 'start' }); emit({ ...e, phase: 'peak' }); this.on[id] = { t }; } else o.t = t; } else if (o && best.d > z.r * 1.2) { delete this.on[id]; emit({ who: this.who, kind: 'reach', id: z.id, phase: 'end', strength: 0, t }); }
  }
  match(w, p, t, dt, emit) { const id = 'pose:' + w.id, s = poseMatch(p, w, w.mirror); (this.score ||= {})[w.id] = s; const o = (this.zone[id] ||= { k: 0 }); o.k = s > (w.need ?? 0.8) ? o.k + dt : 0; const e = { who: this.who, kind: 'pose', id: w.id, strength: s, t }; if (!this.on[id] && o.k > (w.hold ?? 0.1)) { this.on[id] = 1; emit({ ...e, phase: 'start' }); emit({ ...e, phase: 'peak' }); } else if (this.on[id] && s < (w.need ?? 0.8) - 0.12) { delete this.on[id]; emit({ ...e, phase: 'end' }); } }
}

export class Motion {
  constructor({ kinds = HAND_KINDS, n = 4, lock = null, zones = [], poses = [], min = {}, bow = false } = {}) { const bad = kinds.filter((k) => !HAND_KINDS.includes(k) && !BODY_KINDS.includes(k)); if (bad.length) throw new Error('core/motion does not know: ' + bad); this.hand = kinds.filter((k) => HAND_KINDS.includes(k)); this.has = Object.fromEntries(kinds.map((k) => [k, true])); this.has.hand = this.hand.length > 0; this.has.body = ['lean', 'step', 'jump', 'squat', 'still'].some((k) => this.has[k]); this.min = min; this.bow = bow; this.zones = zones; this.poses = poses; this.n = n; this.lock = lock; this.people = new People(n, lock); this.is = new Array(n).fill(null); this.frame = -1; this.events = []; }
  /** From a PoseHub, call it every screen frame: does something only when the camera had a new picture. */
  read(hub, now) { const ps = hub.poll(now); if (hub.frames === this.frame) return []; this.frame = hub.frames; return this.feed(hub.found || ps.filter(Boolean), now); }
  /** One camera picture: all bodies in it (from fromLandmarks), the time in ms. */
  feed(poses, t) {
    const out = [], got = this.people.match(poses, t), emit = (e) => out.push(e);
    for (let i = 0; i < this.n; i++) { const p = got[i]; if (p) { p.slot = i; (this.is[i] ||= new Person(i, this.lock?.span?.[i] ? Math.max(this.lock.span[i], 0.03) : 0, this)).feed(p, t, emit); } else if (this.is[i]) { const q = this.is[i]; for (const k of ['l', 'r']) q.hands[k].feed(null, t, 0, (s, h) => q.stroke(s, h, t, emit)); if (t - q.t > FORGET) this.is[i] = null; } }
    return out;
  }
  /** A point ('lh', 'rh', 'head', 'c') as it should be drawn now: picture place 0..1, up to 80 ms ahead of the last picture. */
  at(who, k, now) { const q = this.is[who], o = q?.pos[k]; if (!o) return null; const v = q.vel[k], sp = Math.hypot(v[0], v[1]) / q.u, a = sp < 0.3 ? 0 : clamp((now - q.t) / 1000 + 0.03, 0, 0.08), f = Math.min(1, 0.5 * q.u / (Math.hypot(v[0], v[1]) * a || 1)); return { x: (o.x + v[0] * a * f) / q.p.asp, y: o.y + v[1] * a * f }; }
  view(who) { const q = this.is[who]; return q && { pose: q.p, t: q.t, straight: q.ref?.lean || 0, u: q.u, c: q.c, arm: q.arm, lean: q.lean - (q.ref?.lean || 0), motion: q.motion, score: q.score || {}, path: { l: q.hands.l.path, r: q.hands.r.path }, on: Object.keys(q.on) }; }
}
