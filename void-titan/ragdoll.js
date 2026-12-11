/* ragdoll.js - UC-SBF31 step 3: a lightweight Verlet ragdoll for the minions, and the rigid shield a shield-bearer drops.
   Pure maths: no three.js, no DOM, no randomness, so ragdoll.test.mjs runs it in node. minions.js draws it.

   The skeleton is 15 points that make 11 bodies (BODIES): pelvis, spine, head, the upper and lower arms and legs. Every body keeps
   its length (distance links); the hips and the shoulders give the pelvis and chest frames their side axis, the spine their up. Joint
   limits keep it from ever bending grotesquely:
   - knees and elbows are HINGES about the side axis of their frame: a knee only bends backward, an elbow only forward; the part of
     the lower limb out of that plane is pulled back into it; how far they fold is a minimum reach (FOLD_MAX, about 146 degrees);
   - neck, hips and shoulders are CONES: the child bone stays within an angle of an axis fixed in the parent frame;
   - braces between the shoulders, the chest and the hips (a length range) stop the torso twisting or folding, and are the spine's bend limit.
   Positions are world units (the game's: y up, x along the walkway, z toward the camera). The body collides with a floor function
   (the deck, the platform tops) with friction, and sleeps once nothing moves. A stepper runs it at a fixed 60 Hz with a substep cap
   (UC-SBF31 3b). */

export const JN = ['pel', 'chs', 'hed', 'shL', 'elL', 'haL', 'shR', 'elR', 'haR', 'hpL', 'knL', 'ftL', 'hpR', 'knR', 'ftR'];
export const J = Object.fromEntries(JN.map((n, i) => [n, i]));
export const NP = JN.length;
// body proportions at scale 1 (a figure about 2.6 tall; the heroes are 2.9)
export const DIMS = {hipW: .16, pelUp: .12, thigh: .6, shin: .58, spine: .74, shW: .3, shDrop: .1, neck: .34, ua: .46, fa: .44};
// collision radius per point (head is round, hands and feet small)
export const RAD = JN.map(n => n === 'hed' ? .22 : n === 'haL' || n === 'haR' || n === 'ftL' || n === 'ftR' ? .07 : n === 'chs' ? .16 : .1);
// the 11 bodies, for drawing: [name, from, to, frame] - frame 'p' = pelvis, 'c' = chest (it gives each body its roll)
export const BODIES = [['pelvis', 'hpL', 'hpR', 'p'], ['spine', 'pel', 'chs', 'c'], ['head', 'chs', 'hed', 'c'],
 ['uarmL', 'shL', 'elL', 'c'], ['farmL', 'elL', 'haL', 'c'], ['uarmR', 'shR', 'elR', 'c'], ['farmR', 'elR', 'haR', 'c'],
 ['thighL', 'hpL', 'knL', 'p'], ['shinL', 'knL', 'ftL', 'p'], ['thighR', 'hpR', 'knR', 'p'], ['shinR', 'knR', 'ftR', 'p']];
export const STEP = 1 / 60, HINGE_MAX = 2.8, FOLD_MAX = 2.55;

/* ---- poses: joint angles -> the 15 points (UC-SBF31 1: every clip is a pose; the ragdoll starts from the pose it is in) ----
   P: lean (spine forward), tilt (head on spine), t1/t2 thigh angle forward of straight down (1 = left, 2 = right), k1/k2 knee bend,
   a1/a2 upper arm forward of straight down, e1/e2 elbow bend, o1/o2 arm out to the side, sp leg splay, tw shoulder twist,
   roll (whole body about its side axis, for lying down), air (true: hang the body at y, else its lowest point rests on y).
   Facing f = +1 looks along +x; the right side is then +z. f = -1 is the same body turned round (a rotation, never a mirror). */
export function posePoints(P, x, y, z, f, s = 1, out = new Float64Array(NP * 3)) {
 const D = DIMS, S = Math.sin, C = Math.cos, L = [];   // local points: [forward, up, side]
 const set = (n, a) => {L[J[n]] = a};
 const add = (a, d, k) => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k];
 const nrm = d => {const l = Math.hypot(d[0], d[1], d[2]) || 1; return [d[0] / l, d[1] / l, d[2] / l]};
 const sp = P.sp ?? .06;
 set('pel', [0, 0, 0]);
 for (const [sd, t, k, hp, kn, ft] of [[-1, P.t1 ?? 0, P.k1 ?? 0, 'hpL', 'knL', 'ftL'], [1, P.t2 ?? 0, P.k2 ?? 0, 'hpR', 'knR', 'ftR']]) {
  const h = [0, -D.pelUp, sd * D.hipW], kp = add(h, nrm([S(t), -C(t), sd * sp]), D.thigh), fp = add(kp, nrm([S(t - k), -C(t - k), sd * sp * .5]), D.shin);
  set(hp, h); set(kn, kp); set(ft, fp)}
 const lean = P.lean ?? 0, up = [S(lean), C(lean), 0], fw = [C(lean), -S(lean), 0], tw = P.tw ?? 0, side = nrm([-S(tw) * C(lean), S(tw) * S(lean), C(tw)]);
 const ch = add([0, 0, 0], up, D.spine); set('chs', ch);
 const ht = lean + (P.tilt ?? 0); set('hed', add(ch, [S(ht), C(ht), 0], D.neck));
 for (const [sd, a, e, o, sh, el, ha] of [[-1, P.a1 ?? 0, P.e1 ?? 0, P.o1 ?? .15, 'shL', 'elL', 'haL'], [1, P.a2 ?? 0, P.e2 ?? 0, P.o2 ?? .15, 'shR', 'elR', 'haR']]) {
  const sp0 = add(add(ch, up, -D.shDrop), side, sd * D.shW);
  const dir = (ang) => {const c = C(o), so = S(o); const d = [fw[0] * S(ang) - up[0] * C(ang), fw[1] * S(ang) - up[1] * C(ang), fw[2] * S(ang) - up[2] * C(ang)];
   return nrm([d[0] * c + side[0] * sd * so, d[1] * c + side[1] * sd * so, d[2] * c + side[2] * sd * so])};
  const ep = add(sp0, dir(a), D.ua), hp = add(ep, dir(a + e), D.fa); set(sh, sp0); set(el, ep); set(ha, hp)}
 // roll the whole body about its side axis, round the pelvis (lying down, getting up)
 const r = P.roll || 0, cr = C(r), sr = S(r);
 if (r) for (const p of L) {const a = p[0], b = p[1]; p[0] = a * cr - b * sr; p[1] = a * sr + b * cr}
 let base = 0;
 if (!P.air) {let lo = Infinity; L.forEach((p, i) => {lo = Math.min(lo, p[1] * s - RAD[i] * s)}); base = -lo}
 L.forEach((p, i) => {out[i * 3] = x + f * p[0] * s; out[i * 3 + 1] = y + base + p[1] * s; out[i * 3 + 2] = z + f * p[2] * s});
 return out}

/* ---- vector helpers on Float64Array points ---- */
const v3 = () => [0, 0, 0];
function sub(o, P, a, b) {o[0] = P[a * 3] - P[b * 3]; o[1] = P[a * 3 + 1] - P[b * 3 + 1]; o[2] = P[a * 3 + 2] - P[b * 3 + 2]; return o}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function cross(o, a, b) {const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; o[0] = x; o[1] = y; o[2] = z; return o}
function norm(a) {const l = Math.hypot(a[0], a[1], a[2]); if (l > 1e-9) {a[0] /= l; a[1] /= l; a[2] /= l} return l}

/* a body frame: side = R - L, up = the SPINE (chest - pelvis) made square to side, forward = up x side.
   Up is taken from the spine, not from the pelvis triangle's own apex: that apex sits only 0.12 above the hip line, and a hard landing
   pushed it through to the other side, which turned the frame inside out and made every limit fight the floor (measured: bones
   stretched 100-250 %). The spine cannot invert against its own side axis, so neither can the frame. */
export function frameOf(P, l, r, F = {f: v3(), u: v3(), s: v3()}) {
 sub(F.s, P, r, l); norm(F.s); sub(F.u, P, J.chs, J.pel);
 const d = dot(F.u, F.s); for (let k = 0; k < 3; k++) F.u[k] -= F.s[k] * d; norm(F.u);
 cross(F.f, F.u, F.s); return F}
export const pelvisFrame = (P, F) => frameOf(P, J.hpL, J.hpR, F);
export const chestFrame = (P, F) => frameOf(P, J.shL, J.shR, F);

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
 // the fixed-step driver (UC-SBF31 3b): 60 Hz, at most maxSub steps a frame; time beyond that is dropped, never caught up
 update(dt, maxSub = 3) {if (this.asleep) return 0; this.acc = Math.min(this.acc + dt, maxSub * STEP); let n = 0; while (this.acc >= STEP - 1e-9 && n < maxSub) {this.step(); this.acc -= STEP; n++} return n}
 step() {const h = STEP, P = this.p, Q = this.q; this.t += h; let move = 0;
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

/* ---- the ragdoll (UC-SBF31 3, 4) ---- */
/* a joint-limit correction D (child c to where it should be): the child takes half, its base a fifth the other way, so a child pinned
   by the floor (a head landing first) turns the body instead of fighting it; capped at NUDGE a pass, because Verlet turns every
   correction into speed and an uncapped one, against the floor, pumped a body to 3x its energy (measured on a sit-down landing) */
const NUDGE = .05;
function nudge(P, b, c, D) {const l = Math.hypot(D[0], D[1], D[2]), k = l > NUDGE ? NUDGE / l : 1;
 for (let i = 0; i < 3; i++) {P[c * 3 + i] += D[i] * .5 * k; P[b * 3 + i] -= D[i] * .2 * k}}
// cones: [base, child, frame, axis in that frame as (forward, up, side), max angle]; side is mirrored for the left limbs
const CONES = [['chs', 'hed', 'c', [.2, 1, 0], .7],
 ['hpL', 'knL', 'p', [.55, -1, -.12], 1.4], ['hpR', 'knR', 'p', [.55, -1, .12], 1.4],
 ['shL', 'elL', 'c', [.35, -.55, -.55], 2.35], ['shR', 'elR', 'c', [.35, -.55, .55], 2.35]];
// hinges: [upper, joint, lower, frame, lowest angle, highest angle] - signed bend about the frame's side axis
const HINGES = [['hpL', 'knL', 'ftL', 'p', -HINGE_MAX, 0], ['hpR', 'knR', 'ftR', 'p', -HINGE_MAX, 0],
 ['shL', 'elL', 'haL', 'c', 0, HINGE_MAX], ['shR', 'elR', 'haR', 'c', 0, HINGE_MAX]];
const BONES = [['pel', 'hpL'], ['pel', 'hpR'], ['hpL', 'hpR'], ['pel', 'chs'], ['chs', 'shL'], ['chs', 'shR'], ['shL', 'shR'], ['chs', 'hed'],
 ['shL', 'elL'], ['elL', 'haL'], ['shR', 'elR'], ['elR', 'haR'], ['hpL', 'knL'], ['knL', 'ftL'], ['hpR', 'knR'], ['knR', 'ftR']];
// braces: they keep the torso from twisting or folding sideways, and they ARE the spine's bend limit (a forward fold shortens them)
const BRACES = [['shL', 'hpL'], ['shR', 'hpR'], ['shL', 'hpR'], ['shR', 'hpL'], ['chs', 'hpL'], ['chs', 'hpR'], ['hed', 'shL'], ['hed', 'shR']];
export {CONES, HINGES, BONES};

export class Ragdoll extends Verlet {
 // pts: the 15 points of a pose (posePoints); opt.floor(x, yBelow, z) -> floor height; opt.box [xmin, xmax, zmin, zmax]
 constructor(pts, opt = {}) {super(pts, RAD.map(r => r * (opt.scale ?? 1)), opt);
  for (const [a, b] of BONES) this.link(J[a], J[b]);
  for (const [a, b] of BRACES) this.link(J[a], J[b], .86, 1.1);
  // the fold limit of knees and elbows is a minimum reach (end to end at FOLD_MAX), a plain distance: Verlet holds those stiffly. A
  // hinge that clamped the fold itself fought the floor when a body sat down on its own heels and threw it 3x its energy (measured)
  for (const [a, b, c] of HINGES) {const A = J[a], B = J[b], C = J[c], la = this.len(A, B), lb = this.len(B, C), th = Math.PI - FOLD_MAX;
   this.dist.push([A, C, Math.sqrt(la * la + lb * lb - 2 * la * lb * Math.cos(th)), Infinity])}
  this.w[J.pel] = .5; this.w[J.chs] = .6;   // the trunk is heavier than the limbs
  this.cones = CONES.map(([b, c, fr, ax, ang]) => [J[b], J[c], fr, ax, Math.cos(ang), Math.sin(ang)]);
  this.hinges = HINGES.map(([a, b, c, fr, lo, hi]) => [J[a], J[b], J[c], fr, lo, hi]);
  this.Fp = {f: v3(), u: v3(), s: v3()}; this.Fc = {f: v3(), u: v3(), s: v3()}; this.anchor = null;
  this._a = v3(); this._d = v3(); this._u = v3(); this._v = v3(); this._x = v3()}
 // a soft pull of the pelvis toward where the sim has a minion that is still alive and flying (UC-SBF31 3: the launched ragdoll)
 pre() {const A = this.anchor; if (!A) return; const P = this.p, i = J.pel * 3;
  // a velocity servo on the whole body: its mean speed is blended toward the speed that brings the pelvis to the sim's spot, so it
  // follows the sim's arc while the limbs keep tumbling round it (pulling the pelvis alone sagged: the rest of the body hung off it)
  for (let k = 0; k < 2; k++) {const T = k ? A.y : A.x; if (T == null) continue; let v = 0; for (let j = k; j < this.n * 3; j += 3) v += P[j] - this.q[j]; v /= this.n;
   const dv = ((T - P[i + k]) * A.k - v) * .5; for (let j = k; j < this.n * 3; j += 3) this.q[j] -= dv}}
 solveExtra() {const P = this.p, D = this._D || (this._D = v3()); pelvisFrame(P, this.Fp); chestFrame(P, this.Fc);
  const A = this._a, d = this._d;
  for (const [b, c, fr, ax, cs, sn] of this.cones) {const F = fr === 'p' ? this.Fp : this.Fc;
   for (let k = 0; k < 3; k++) A[k] = F.f[k] * ax[0] + F.u[k] * ax[1] + F.s[k] * ax[2]; norm(A);
   sub(d, P, c, b); const L = norm(d); const cd = dot(d, A); if (cd >= cs || L < 1e-6) continue;
   // swing the child back onto the cone's edge, in the plane of the axis and where it is
   const pr = this._x; for (let k = 0; k < 3; k++) pr[k] = d[k] - A[k] * cd; if (norm(pr) < 1e-6) {pr[0] = F.f[0]; pr[1] = F.f[1]; pr[2] = F.f[2]}
   for (let k = 0; k < 3; k++) D[k] = P[b * 3 + k] + (A[k] * cs + pr[k] * sn) * L - P[c * 3 + k];
   nudge(P, b, c, D)}
  const u = this._u, v = this._v, x = this._x;
  for (const [a, b, c, fr, lo, hi] of this.hinges) {const F = fr === 'p' ? this.Fp : this.Fc, ax = this.hingeAxis(F, P, a, b, u);
   sub(v, P, c, b); const Lv = norm(v); if (Lv < 1e-6) continue;
   const va = dot(v, ax), vp = [v[0] - ax[0] * va, v[1] - ax[1] * va, v[2] - ax[2] * va]; if (norm(vp) < 1e-6) continue;
   let ph = Math.atan2(dot(cross(x, u, vp), ax), dot(u, vp));
   ph = clampArc(ph, lo, hi);
   // the lower limb rebuilt in the hinge plane at the clamped angle: v' = u cos + (axis x u) sin; half the way each iteration
   cross(x, ax, u); const cp = Math.cos(ph), sp = Math.sin(ph);
   for (let k = 0; k < 3; k++) D[k] = P[b * 3 + k] + (u[k] * cp + x[k] * sp) * Lv - P[c * 3 + k];
   nudge(P, b, c, D)}}
 // the hinge axis of a limb: the body frame's side axis made square to the upper bone u (unit, written to u). When the upper bone
 // lies along the side axis (an arm held straight out), the frame's forward axis takes over smoothly, so the axis never degenerates.
 hingeAxis(F, P, a, b, u) {sub(u, P, b, a); norm(u); const ax = this._ax || (this._ax = v3()), sd = dot(F.s, u), fd = dot(F.f, u);
  const ws = Math.max(0, 1 - sd * sd), wf = 1 - ws;   // ws: how square the side axis is to the bone
  for (let k = 0; k < 3; k++) ax[k] = (F.s[k] - u[k] * sd) * ws + (F.f[k] - u[k] * fd) * wf * Math.sign(sd || 1);
  norm(ax); return ax}
 // how far each limit is broken right now (radians; 0 = held), for the tests
 limitError() {const P = this.p; pelvisFrame(P, this.Fp); chestFrame(P, this.Fc); let worst = 0; const A = v3(), d = v3(), u = v3(), v = v3(), x = v3();
  for (const [b, c, fr, ax, cs] of this.cones) {const F = fr === 'p' ? this.Fp : this.Fc; for (let k = 0; k < 3; k++) A[k] = F.f[k] * ax[0] + F.u[k] * ax[1] + F.s[k] * ax[2]; norm(A);
   sub(d, P, c, b); norm(d); worst = Math.max(worst, Math.acos(Math.max(-1, Math.min(1, dot(d, A)))) - Math.acos(cs))}
  for (const [a, b, c, fr, lo, hi] of this.hinges) {const ax = this.hingeAxis(fr === 'p' ? this.Fp : this.Fc, P, a, b, u); sub(v, P, c, b); norm(v);
   const va = dot(v, ax); for (let k = 0; k < 3; k++) v[k] -= ax[k] * va; if (norm(v) < 1e-6) continue;
   const ph = Math.atan2(dot(cross(x, u, v), ax), dot(u, v)); worst = Math.max(worst, lo - ph, ph - hi)}
  return worst}
 // the worst bone length error, in world units (the pelvis bones are 0.2 long, so a fraction overstates a 1 cm stretch)
 lengthError() {let w = 0; for (const [a, b, lo, hi] of this.dist.slice(0, BONES.length)) {const P = this.p, d = Math.hypot(P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]); w = Math.max(w, lo - d, d - hi)} return w}}

/* ---- the shield a shield-bearer drops (UC-SBF31 3): a rigid disc of 6 points, every pair linked ----
   0 centre, 1-4 the rim at 0/90/180/270 degrees, 5 the grip behind the centre. Built from a centre, the disc's normal (its face)
   and one in-plane axis. */
export class Shield extends Verlet {
 constructor(c, nrm, ax, R = .7, opt = {}) {const b = [nrm[1] * ax[2] - nrm[2] * ax[1], nrm[2] * ax[0] - nrm[0] * ax[2], nrm[0] * ax[1] - nrm[1] * ax[0]];
  const p = [c[0], c[1], c[2]]; for (const [s, t] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) p.push(c[0] + (ax[0] * s + b[0] * t) * R, c[1] + (ax[1] * s + b[1] * t) * R, c[2] + (ax[2] * s + b[2] * t) * R);
  p.push(c[0] - nrm[0] * .18, c[1] - nrm[1] * .18, c[2] - nrm[2] * .18);
  super(p, [.06, .05, .05, .05, .05, .07], {fric: .7, ...opt}); this.R = R;
  for (let a = 0; a < 6; a++) for (let b2 = a + 1; b2 < 6; b2++) this.link(a, b2)}
 // the disc's frame for drawing: centre, normal (the face), in-plane axis
 pose(o = {c: v3(), n: v3(), a: v3()}) {const P = this.p; this.pt(0, o.c); sub(o.a, P, 1, 0); norm(o.a); for (let k = 0; k < 3; k++) o.n[k] = P[k] - P[15 + k]; norm(o.n); return o}}
