/* core/ragdoll/ragdoll.js: a Verlet ragdoll as pure maths (no three.js, no DOM, no randomness: the same start gives the same fall).
   The SOLVER is copied from void-titan/ragdoll.js (that file stays as it is until that game goes live with RJ's yes); what is new is that the
   SKELETON IS DATA: a definition says which points exist, which bones and braces link them, which joints are hinges or cones, which two
   points give the pelvis and the chest their frames. core/ragdoll/human.js is the 15-point human. Call style (like brawler/ragdoll.js):
     const r = new Ragdoll(HUMAN, posePoints(pose, x, y, z, facing), {floor: (x, y, z) => 0, box: [x0, x1, z0, z1]});
     r.impulse(vx, vy, vz, px, py, pz);  each frame: r.update(dt);  read r.p (Float64Array x,y,z per point) or r.pt(i).
   Cost: see ragdoll.test.mjs (microseconds per body per 60 Hz step). */
export const STEP = 1 / 60;
/* ---- vector helpers on Float64Array points ---- */
const v3 = () => [0, 0, 0];
function sub(o, P, a, b) {o[0] = P[a * 3] - P[b * 3]; o[1] = P[a * 3 + 1] - P[b * 3 + 1]; o[2] = P[a * 3 + 2] - P[b * 3 + 2]; return o}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function cross(o, a, b) {const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; o[0] = x; o[1] = y; o[2] = z; return o}
function norm(a) {const l = Math.hypot(a[0], a[1], a[2]); if (l > 1e-9) {a[0] /= l; a[1] /= l; a[2] /= l} return l}

/* a body frame: side = R - L, up = the SPINE (a to b) made square to side, forward = up x side (see void-titan/ragdoll.js for why the spine) */
export function frameOf(P, l, r, s0, s1, F = {f: v3(), u: v3(), s: v3()}) {
 sub(F.s, P, r, l); norm(F.s); sub(F.u, P, s1, s0);
 const d = dot(F.u, F.s); for (let k = 0; k < 3; k++) F.u[k] -= F.s[k] * d; norm(F.u);
 cross(F.f, F.u, F.s); return F}

/* ---- the Verlet core shared by the ragdoll and the shield ---- */
class Verlet {
 constructor(pts, rad, opt = {}) {
  this.n = rad.length; this.p = Float64Array.from(pts); this.q = Float64Array.from(pts); this.r = rad.slice();
  this.w = new Float64Array(this.n).fill(1);   // inverse mass
  this.floor = opt.floor || (() => 0); this.g = opt.g ?? 22; this.box = opt.box || [-12, 12, -3.8, 3];
  this.fric = opt.fric ?? .55; this.damp = opt.damp ?? .996; this.iters = opt.iters ?? 8;
  this.dist = []; this.acc = 0; this.asleep = false; this.still = 0; this.t = 0}
 len(a, b) {return Math.hypot(this.p[a * 3] - this.p[b * 3], this.p[a * 3 + 1] - this.p[b * 3 + 1], this.p[a * 3 + 2] - this.p[b * 3 + 2])}
 link(a, b, lo = 1, hi = 1) {const d = Math.hypot(this.p[a * 3] - this.p[b * 3], this.p[a * 3 + 1] - this.p[b * 3 + 1], this.p[a * 3 + 2] - this.p[b * 3 + 2]); this.dist.push([a, b, d * lo, d * hi])}
 // velocity of every point (world units per second); a hit adds to it
 setVel(vx, vy, vz) {for (let i = 0; i < this.n; i++) {this.q[i * 3] = this.p[i * 3] - vx * STEP; this.q[i * 3 + 1] = this.p[i * 3 + 1] - vy * STEP; this.q[i * 3 + 2] = this.p[i * 3 + 2] - vz * STEP} this.wake()}
 // seed velocities from where the points were dt seconds ago (the animation's own motion carries into the fall)
 seedFrom(prev, dt) {const k = STEP / Math.max(dt, 1e-3); for (let i = 0; i < this.n * 3; i++) this.q[i] = this.p[i] - (this.p[i] - prev[i]) * k; this.wake()}
 // an impulse (velocity change, units/s) at a point: full on the points within rad of it, fading to nothing at 2 x rad
 impulse(vx, vy, vz, px, py, pz, rad = .6) {
  for (let i = 0; i < this.n; i++) {const d = Math.hypot(this.p[i * 3] - px, this.p[i * 3 + 1] - py, this.p[i * 3 + 2] - pz), w = d < rad ? 1 : Math.max(0, 1 - (d - rad) / rad);
   if (!w) continue; this.q[i * 3] -= vx * w * STEP; this.q[i * 3 + 1] -= vy * w * STEP; this.q[i * 3 + 2] -= vz * w * STEP}
  this.wake()}
 wake() {this.asleep = false; this.still = 0}
 capSpeed() {const cap = (this.maxSpeed || 1e9) * STEP; for (let i = 0; i < this.n * 3; i += 3) {const dx = this.p[i] - this.q[i], dy = this.p[i + 1] - this.q[i + 1], dz = this.p[i + 2] - this.q[i + 2], l = Math.hypot(dx, dy, dz); if (l > cap) {const k = cap / l; this.q[i] = this.p[i] - dx * k; this.q[i + 1] = this.p[i + 1] - dy * k; this.q[i + 2] = this.p[i + 2] - dz * k}}}
 // the fixed-step driver (UC-SBF31 3b): 60 Hz, at most maxSub steps a frame; time beyond that is dropped, never caught up
 update(dt, maxSub = 3) {if (this.asleep) return 0; this.acc = Math.min(this.acc + dt, maxSub * STEP); let n = 0; while (this.acc >= STEP - 1e-9 && n < maxSub) {this.step(); this.acc -= STEP; n++} return n}
 step() {if (this.hardSteps > 0) {this.hardSteps--; const it = this.iters; this.iters = this.hardIters; this.step1(); this.iters = it} else this.step1();
  // a later impact (a wall, the floor) can still push a joint past its limit: when one is over by more than 0.1 rad, solve again right now, up to 4 rounds, so the picture never shows it
  if (this.limitError && !this.asleep) for (let k = 0; k < 4 && this.limitError() > .1; k++) for (let it = 0; it < this.hardIters; it++) {this.solveLinks(); this.solveExtra && this.solveExtra(); this.collide()}
  if (this.maxSpeed) this.capSpeed()}
 step1() {const h = STEP, P = this.p, Q = this.q; this.t += h; let move = 0;
  for (let i = 0; i < this.n * 3; i += 3) {
   const vx = (P[i] - Q[i]) * this.damp, vy = (P[i + 1] - Q[i + 1]) * this.damp, vz = (P[i + 2] - Q[i + 2]) * this.damp;
   Q[i] = P[i]; Q[i + 1] = P[i + 1]; Q[i + 2] = P[i + 2]; P[i] += vx; P[i + 1] += vy - this.g * h * h; P[i + 2] += vz}
  this.pre && this.pre();
  for (let it = 0; it < this.iters; it++) {this.solveLinks(); this.solveExtra && this.solveExtra(); this.collide()}
  for (let i = 0; i < this.n * 3; i += 3) move = Math.max(move, Math.abs(P[i] - Q[i]), Math.abs(P[i + 1] - Q[i + 1]), Math.abs(P[i + 2] - Q[i + 2]));
  // sleep: nothing moved more than 1.5 mm a step for 40 steps (two thirds of a second)
  if (move < .0015) {if (++this.still > 40) this.asleep = true} else this.still = 0}
 solveLinks() {const P = this.p, W = this.w;
  for (const [a, b, lo, hi] of this.dist) {const dx = P[b * 3] - P[a * 3], dy = P[b * 3 + 1] - P[a * 3 + 1], dz = P[b * 3 + 2] - P[a * 3 + 2], d = Math.hypot(dx, dy, dz) || 1e-9;
   const L = d < lo ? lo : d > hi ? hi : d; if (L === d) continue; const ws = W[a] + W[b], f = (d - L) / d / ws;
   P[a * 3] += dx * f * W[a]; P[a * 3 + 1] += dy * f * W[a]; P[a * 3 + 2] += dz * f * W[a]; P[b * 3] -= dx * f * W[b]; P[b * 3 + 1] -= dy * f * W[b]; P[b * 3 + 2] -= dz * f * W[b]}}
 // the deck and the platform tops; friction slows a point that touches; the walkway box keeps it in the arena
 collide() {const P = this.p, Q = this.q, [x0, x1, z0, z1] = this.box;
  for (let i = 0; i < this.n; i++) {const j = i * 3, r = this.r[i], fl = this.floor(P[j], Q[j + 1] - r, P[j + 2]);
   if (P[j + 1] < fl + r) {P[j + 1] = fl + r; Q[j] += (P[j] - Q[j]) * this.fric * .25; Q[j + 2] += (P[j + 2] - Q[j + 2]) * this.fric * .25}
   if (P[j] < x0) P[j] = x0; else if (P[j] > x1) P[j] = x1;
   if (P[j + 2] < z0) P[j + 2] = z0; else if (P[j + 2] > z1) P[j + 2] = z1}}
 // kinetic + potential energy (per unit mass), for the tests
 energy() {let e = 0; for (let i = 0; i < this.n * 3; i += 3) {const vx = (this.p[i] - this.q[i]) / STEP, vy = (this.p[i + 1] - this.q[i + 1]) / STEP, vz = (this.p[i + 2] - this.q[i + 2]) / STEP; e += .5 * (vx * vx + vy * vy + vz * vz) + this.g * this.p[i + 1]} return e}
 pt(i, o = v3()) {o[0] = this.p[i * 3]; o[1] = this.p[i * 3 + 1]; o[2] = this.p[i * 3 + 2]; return o}}

/* an angle clamped onto the arc [lo, hi] by the SHORTER way round: a knee folded past its limit reads as a small positive angle
   (atan2 wraps at pi), and clamping that to the straight end would snap the shin through the thigh. */
export function clampArc(ph, lo, hi) {if (ph >= lo && ph <= hi) return ph; const T = 2 * Math.PI, w = a => ((a % T) + T) % T;
 return w(lo - ph) < w(ph - hi) ? lo : hi}

/* ---- the ragdoll, from a skeleton definition ---- */
/* a joint-limit correction D (child c to where it should be): the child takes half, its base a fifth the other way, capped at NUDGE a pass:
   Verlet turns every correction into speed and an uncapped one, against the floor, pumped a body to 3x its energy (measured) */
function nudge(P, b, c, D, NUDGE) {const l = Math.hypot(D[0], D[1], D[2]), k = l > NUDGE ? NUDGE / l : 1;
 for (let i = 0; i < 3; i++) {P[c * 3 + i] += D[i] * .5 * k; P[b * 3 + i] -= D[i] * .2 * k}}
/* def = {names, rad, bones: [[a,b]], braces: [[a,b,lo,hi]], hinges: [[upper, joint, lower, frame, lowest, highest]], cones: [[base, child, frame, [fwd, up, side], maxAngle]],
          frames: {p: [left, right], c: [left, right]}, spine: [from, to], root: name, mass: {name: weight}, foldMax} (points by name) */
export class Ragdoll extends Verlet {
 constructor(def, pts, opt = {}) {super(pts, def.rad.map(r => r * (opt.scale ?? 1)), {iters: 12, ...opt});   // 12 passes and a .12 nudge (8 and .05 left hard hits 0.85 rad over a limit for a moment; 16 passes cost more and did not help)
  this.nudgeMax = opt.nudge ?? .12;
  this.hardIters = opt.hardIters ?? 48; this.hardSteps = 0; this.maxSpeed = opt.maxSpeed ?? 14;   // after a hit, the first 0.3 s (18 steps) solve the joints 4x as often, and no point starts faster than maxSpeed
  const J = this.J = Object.fromEntries(def.names.map((n, i) => [n, i])); this.def = def;
  for (const [a, b] of def.bones) this.link(J[a], J[b]);
  this.nBones = def.bones.length;
  for (const [a, b, lo, hi] of def.braces) this.link(J[a], J[b], lo, hi);
  // the fold limit of knees and elbows is a minimum reach (end to end at foldMax), a plain distance: Verlet holds those stiffly
  for (const [a, b, c] of def.hinges) {const A = J[a], B = J[b], C = J[c], la = this.len(A, B), lb = this.len(B, C), th = Math.PI - def.foldMax;
   this.dist.push([A, C, Math.sqrt(la * la + lb * lb - 2 * la * lb * Math.cos(th)), Infinity])}
  for (const [n, w] of Object.entries(def.mass || {})) this.w[J[n]] = w;
  this.cones = def.cones.map(([b, c, fr, ax, ang]) => [J[b], J[c], fr, ax, Math.cos(ang), Math.sin(ang)]);
  this.hinges = def.hinges.map(([a, b, c, fr, lo, hi]) => [J[a], J[b], J[c], fr, lo, hi]);
  this.fp = [J[def.frames.p[0]], J[def.frames.p[1]]]; this.fc = [J[def.frames.c[0]], J[def.frames.c[1]]]; this.sp = [J[def.spine[0]], J[def.spine[1]]]; this.root = J[def.root];
  this.Fp = {f: v3(), u: v3(), s: v3()}; this.Fc = {f: v3(), u: v3(), s: v3()}; this.anchor = null;
  this._a = v3(); this._d = v3(); this._u = v3(); this._v = v3(); this._x = v3()}
 pelvisFrame(F = this.Fp) {return frameOf(this.p, this.fp[0], this.fp[1], this.sp[0], this.sp[1], F)}
 chestFrame(F = this.Fc) {return frameOf(this.p, this.fc[0], this.fc[1], this.sp[0], this.sp[1], F)}
 // a soft pull of the root toward where the sim has the body that is still alive and flying
 pre() {const A = this.anchor; if (!A) return; const P = this.p, i = this.root * 3;
  for (let k = 0; k < 2; k++) {const T = k ? A.y : A.x; if (T == null) continue; let v = 0; for (let j = k; j < this.n * 3; j += 3) v += P[j] - this.q[j]; v /= this.n;
   const dv = ((T - P[i + k]) * A.k - v) * .5; for (let j = k; j < this.n * 3; j += 3) this.q[j] -= dv}}
 solveExtra() {const P = this.p, D = this._D || (this._D = v3()); this.pelvisFrame(); this.chestFrame();
  const A = this._a, d = this._d, F0 = null;
  for (const [b, c, fr, ax, cs, sn] of this.cones) {const F = fr === 'p' ? this.Fp : this.Fc;
   for (let k = 0; k < 3; k++) A[k] = F.f[k] * ax[0] + F.u[k] * ax[1] + F.s[k] * ax[2]; norm(A);
   sub(d, P, c, b); const L = norm(d); const cd = dot(d, A); if (cd >= cs || L < 1e-6) continue;
   // swing the child back onto the cone's edge, in the plane of the axis and where it is
   const pr = this._x; for (let k = 0; k < 3; k++) pr[k] = d[k] - A[k] * cd; if (norm(pr) < 1e-6) {pr[0] = F.f[0]; pr[1] = F.f[1]; pr[2] = F.f[2]}
   for (let k = 0; k < 3; k++) D[k] = P[b * 3 + k] + (A[k] * cs + pr[k] * sn) * L - P[c * 3 + k];
   nudge(P, b, c, D, this.nudgeMax)}
  const u = this._u, v = this._v, x = this._x;
  for (const [a, b, c, fr, lo, hi] of this.hinges) {const F = fr === 'p' ? this.Fp : this.Fc, ax = this.hingeAxis(F, P, a, b, u);
   sub(v, P, c, b); const Lv = norm(v); if (Lv < 1e-6) continue;
   const va = dot(v, ax), vp = [v[0] - ax[0] * va, v[1] - ax[1] * va, v[2] - ax[2] * va]; if (norm(vp) < 1e-6) continue;
   let ph = Math.atan2(dot(cross(x, u, vp), ax), dot(u, vp));
   ph = clampArc(ph, lo, hi);
   // the lower limb rebuilt in the hinge plane at the clamped angle: v' = u cos + (axis x u) sin; half the way each iteration
   cross(x, ax, u); const cp = Math.cos(ph), sp = Math.sin(ph);
   for (let k = 0; k < 3; k++) D[k] = P[b * 3 + k] + (u[k] * cp + x[k] * sp) * Lv - P[c * 3 + k];
   nudge(P, b, c, D, this.nudgeMax)}}
 // the hinge axis of a limb: the body frame's side axis made square to the upper bone u (unit, written to u). When the upper bone
 // lies along the side axis (an arm held straight out), the frame's forward axis takes over smoothly, so the axis never degenerates.
 hingeAxis(F, P, a, b, u) {sub(u, P, b, a); norm(u); const ax = this._ax || (this._ax = v3()), sd = dot(F.s, u), fd = dot(F.f, u);
  const ws = Math.max(0, 1 - sd * sd), wf = 1 - ws;   // ws: how square the side axis is to the bone
  for (let k = 0; k < 3; k++) ax[k] = (F.s[k] - u[k] * sd) * ws + (F.f[k] - u[k] * fd) * wf * Math.sign(sd || 1);
  norm(ax); return ax}
 // how far each limit is broken right now (radians; 0 = held), for the tests
 limitError() {const P = this.p; this.pelvisFrame(); this.chestFrame(); let worst = 0; const A = v3(), d = v3(), u = v3(), v = v3(), x = v3();
  for (const [b, c, fr, ax, cs] of this.cones) {const F = fr === 'p' ? this.Fp : this.Fc; for (let k = 0; k < 3; k++) A[k] = F.f[k] * ax[0] + F.u[k] * ax[1] + F.s[k] * ax[2]; norm(A);
   sub(d, P, c, b); norm(d); worst = Math.max(worst, Math.acos(Math.max(-1, Math.min(1, dot(d, A)))) - Math.acos(cs))}
  for (const [a, b, c, fr, lo, hi] of this.hinges) {const ax = this.hingeAxis(fr === 'p' ? this.Fp : this.Fc, P, a, b, u); sub(v, P, c, b); norm(v);
   const va = dot(v, ax); for (let k = 0; k < 3; k++) v[k] -= ax[k] * va; if (norm(v) < 1e-6) continue;
   const ph = Math.atan2(dot(cross(x, u, v), ax), dot(u, v)); if (ph < lo || ph > hi) { const T = 2 * Math.PI, w = (a) => ((a % T) + T) % T, dl = Math.min(w(lo - ph), w(ph - lo)), dh = Math.min(w(hi - ph), w(ph - hi)); worst = Math.max(worst, Math.min(dl, dh)); }}   // the distance to the arc by the SHORTER way (an angle at the wrap is not a 3 radian error)
  return worst}
 // the worst bone length error, in world units (the pelvis bones are 0.2 long, so a fraction overstates a 1 cm stretch)
 lengthError() {let w = 0; for (const [a, b, lo, hi] of this.dist.slice(0, this.nBones)) {const P = this.p, d = Math.hypot(P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]); w = Math.max(w, lo - d, d - hi)} return w}}
