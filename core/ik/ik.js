// core/ik/ik.js: two-bone IK (a leg, an arm) and foot planting on uneven ground and stairs. Pure mathematics: arrays of 3 numbers, no three.js,
// no DOM, no allocation per call when you pass `out`. Works in world space; three.js.js turns the answers into bone rotations.

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]), norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);

/**
 * Two bones, one joint: put the end of the chain (foot, hand) on `target` as nearly as the bones allow.
 *   root = hip or shoulder, l1 = upper bone length, l2 = lower bone length, pole = a point the joint (knee, elbow) leans toward.
 * Returns {mid, end, reach}: the joint and end positions; reach is 1 when the target was reachable, below 1 when it was too far
 * (the chain is then stretched straight toward it) and above 1 never. Bone lengths are always kept.
 */
export function solveTwoBone(root, target, l1, l2, pole, out = {}) {
  let d = sub(target, root), D = len(d);
  const maxD = (l1 + l2) * 0.9999, minD = Math.abs(l1 - l2) * 1.0001 + 1e-6;
  let reach = 1;
  if (D > maxD) { reach = maxD / D; D = maxD; } else if (D < minD) { D = minD; }
  const dir = D > 1e-9 && len(d) > 1e-9 ? norm(d) : [0, -1, 0];
  const end = add(root, mul(dir, D));
  // the joint sits on a circle round the root-end line; the pole says which side
  const a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  let pv = sub(pole, root); pv = sub(pv, mul(dir, dot(pv, dir)));   // the pole's direction perpendicular to the line
  if (len(pv) < 1e-6) { pv = cross(dir, Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]); }   // pole on the line: any side
  const side = norm(pv);
  out.mid = add(add(root, mul(dir, a)), mul(side, h)); out.end = end; out.reach = reach;
  return out;
}

/**
 * The whole sole, not just the ankle. A foot is a heel, a ball and a toe in a line along the way it points (fx, fz, a unit vector on the floor):
 * HEEL behind the ankle, BALL in front of it, TOE the tip, and a toe CAP 5 cm above the tip that is what pokes into a riser.
 * footPose(ground, x, z, fx, fz) says how that foot sits when its ankle is over (x, z): the ankle height, the pitch of the sole (heel to ball,
 * positive = toe up) and how far the toe has to bend up or down so its tip follows the ground, plus `uneven` (how different the three heights are).
 */
export const SOLE = {heel: -0.07, ball: 0.13, toe: 0.21, cap: 0.05, ankle: 0.09, scale: 1};
export function footPose(ground, x, z, fx, fz, out = {}, sole = SOLE) {
  const k = sole.scale, h = sole.heel * k, bl = sole.ball * k, t = sole.toe * k;
  const gh = ground(x + fx * h, z + fz * h), gb = ground(x + fx * bl, z + fz * bl), gt = ground(x + fx * t, z + fz * t), gc = ground(x + fx * (t + 0.06 * k), z + fz * (t + 0.06 * k));   // a hand's breadth ahead of the toe: a foot stops short of a riser by that much
  const pitch = clamp(Math.atan2(gb - gh, bl - h), -0.55, 0.55), slope = Math.tan(pitch);
  let y = gh + (0 - h) * slope;                                 // the sole line, through the heel and the ball, at the ankle
  const lineBall = gh + (bl - h) * slope; if (gb > lineBall) y += gb - lineBall;   // (the clamp on pitch can leave the ball above the line)
  const tipLine = y + t * slope, bend = clamp(Math.atan2(Math.max(gt, gc - sole.cap * 0.2) - tipLine, t - bl), -0.9, 0.9);   // toe up when the ground ahead is higher
  out.y = y + sole.ankle * k / Math.cos(pitch); out.pitch = pitch; out.toe = bend;
  out.uneven = Math.max(gh, gb, gt, gc) - Math.min(gh, gb, gt, gc); out.gh = gh; out.gb = gb; out.gt = gt; out.gc = gc;
  return out;
}

/**
 * Feet that stand on the ground. One FootPlanter per foot. Each frame, after the animation has posed the body:
 *   update(dt, animFoot, floorY, ground, fwd)  ->  {target: [x,y,z] where the ankle should be, pitch, toe, planted: 0..1, delta}
 * animFoot = where the animation put the ankle (world), floorY = the height the animation thinks the floor is at (the character's root y),
 * ground(x, z) = height of the real ground, fwd = [fx, fz] the way the foot points. The foot counts as down while the animated ankle is within
 * `down` metres (plus ankle height) of the animation's floor. At touchdown the whole sole is placed: if the foot would straddle a riser it is
 * slid back (it stops short) or forward (it steps up fully), whichever is less, so heel, ball and toe all lie on one tread. It is then held
 * there: no sliding, however the root moves. When the animation lifts it, the hold fades and the foot follows the animation again, raised so
 * its toe clears the tread ahead.
 */
export class FootPlanter {
  constructor({ankle = 0.09, down = 0.045, leave = 0.05, fadeIn = 14, fadeOut = 10, scale = 1, maxShift = 0.24, heel, ball, toe} = {}) {
    Object.assign(this, {ankle, down, leave, fadeIn, fadeOut, maxShift});
    // ankle, heel, ball, toe: metres of THIS foot (FigureIK measures them from the rig); the defaults are a 1.75 m person
    this.sole = {...SOLE, ankle, scale, ...(heel !== undefined && {heel}), ...(ball !== undefined && {ball}), ...(toe !== undefined && {toe})};
    this.w = 0; this.plant = [0, 0, 0]; this.animAt = [0, 0, 0]; this.prev = [0, 0, 0]; this.on = false; this.target = [0, 0, 0]; this.delta = 0;
    this.pitch = 0; this.toe = 0; this.fwd = [0, 1]; this._p = {};
  }
  // slide along the foot's own line to the nearest place where heel, ball and toe are on one level
  _place(ground, x, z, fx, fz) {
    let best = 0, bestScore = 1e9; const p = this._p;
    for (let i = 0; i <= 48; i++) {
      const d = ((i & 1) ? 1 : -1) * Math.ceil(i / 2) * 0.01;            // 0, +1, -1, +2, -2 ... cm: nearest first
      if (Math.abs(d) > this.maxShift) break;
      footPose(ground, x + fx * d, z + fz * d, fx, fz, p, this.sole);
      const score = p.uneven + Math.abs(d) * 0.02;
      if (score < bestScore) { bestScore = score; best = d; }
      if (p.uneven < 0.012) { best = d; break; }
    }
    return best;
  }
  update(dt, animFoot, floorY, ground, fwd = null, hip = null, reach = 0) {
    if (fwd) { const l = Math.hypot(fwd[0], fwd[1]) || 1; this.fwd[0] = fwd[0] / l; this.fwd[1] = fwd[1] / l; }
    const fx = this.fwd[0], fz = this.fwd[1], p = this._p;
    const height = animFoot[1] - (floorY + this.ankle);
    // down: low enough, and (once planted) the animated ankle has not walked away from the plant: a foot that starts to swing forward low over the floor is released
    const isDown = height <= this.down && (!this.on || Math.hypot(animFoot[0] - this.animAt[0], animFoot[2] - this.animAt[2]) < this.leave);
    footPose(ground, animFoot[0], animFoot[2], fx, fz, p, this.sole);
    this.delta = p.y - (floorY + this.ankle);
    if (isDown && !this.on) {
      this.on = true; this.animAt = [animFoot[0], animFoot[1], animFoot[2]];
      const d = this._place(ground, animFoot[0], animFoot[2], fx, fz);
      this.plant = [animFoot[0] + fx * d, 0, animFoot[2] + fz * d];
    } else if (!isDown && this.on) this.on = false;
    if (this.on) { footPose(ground, this.plant[0], this.plant[2], fx, fz, p, this.sole); this.plant[1] = p.y; this.plantPitch = p.pitch; this.plantToe = p.toe; }   // follows the ground it stands on
    const goal = this.on ? 1 : 0, rate = this.on ? this.fadeIn : this.fadeOut;
    this.w += (goal - this.w) * Math.min(1, rate * dt);
    // in the air: the animation's own ankle, lifted so the sole and the toe clear the tread, looking ahead along where the foot is going
    if (!this.started) { this.started = true; this.prev = [animFoot[0], animFoot[1], animFoot[2]]; this.w = 0; }
    const vx = dt > 0 ? (animFoot[0] - this.prev[0]) / dt : 0, vz = dt > 0 ? (animFoot[2] - this.prev[2]) / dt : 0;
    const q = {}; footPose(ground, animFoot[0] + vx * 0.15, animFoot[2] + vz * 0.15, fx, fz, q, this.sole);
    const fade = clamp((0.5 - height) / 0.38, 0, 1);
    const need = Math.max(this.delta, q.y - (floorY + this.ankle)), lift = Math.max(0, need) * fade;
    const free = [animFoot[0], animFoot[1] + lift + Math.min(0, this.delta) * fade, animFoot[2]];
    this.prev[0] = animFoot[0]; this.prev[1] = animFoot[1]; this.prev[2] = animFoot[2];
    const w = this.w;
    // a hold that the leg can no longer reach is let go (the body has walked on): the foot then follows the animation and is never asked for more than the leg can do
    if (hip && reach && this.on && Math.hypot(this.plant[0] - hip[0], this.plant[1] - hip[1], this.plant[2] - hip[2]) > reach * 0.96) this.on = false;
    this.target[0] = free[0] + (this.plant[0] - free[0]) * w; this.target[1] = free[1] + (this.plant[1] - free[1]) * w; this.target[2] = free[2] + (this.plant[2] - free[2]) * w;
    // whatever the blending did, the whole sole is above the ground it is over
    footPose(ground, this.target[0], this.target[2], fx, fz, p, this.sole);
    if (this.target[1] < p.y) this.target[1] = p.y;
    const k = clamp(1 - (this.target[1] - p.y) / 0.3, 0, 1);   // the sole follows the ground while the foot is near it, and relaxes when the foot is well above it
    this.pitch = p.pitch * k; this.toe = p.toe * k;
    {   // with the pitch and toe bend actually applied, the toe tip must still be above the ground ahead of it: if not, the whole foot goes up the difference
      const so = this.sole, K = so.scale, bl = so.ball * K, t = so.toe * K, tipNow = this.target[1] - so.ankle * K / Math.cos(this.pitch) + bl * Math.tan(this.pitch) + (t - bl) * Math.tan(this.pitch + this.toe);
      const tipNeed = Math.max(p.gt, p.gc - so.cap * 0.2 * K);
      if (tipNow < tipNeed) this.target[1] += tipNeed - tipNow;
    }
    if (hip && reach) {   // and never beyond the leg's reach
      const dx = this.target[0] - hip[0], dy = this.target[1] - hip[1], dz = this.target[2] - hip[2], d = Math.hypot(dx, dy, dz), max = reach * 0.985;
      if (d > max) { const f = max / d; this.target[0] = hip[0] + dx * f; this.target[1] = hip[1] + dy * f; this.target[2] = hip[2] + dz * f; }
    }
    return this;
  }
  /** The ground normal under the foot, from three samples of the ground height. */
  normal(ground, x, z, e = 0.12) { const hx = ground(x + e, z) - ground(x - e, z), hz = ground(x, z + e) - ground(x, z - e); return norm([-hx / (2 * e), 1, -hz / (2 * e)]); }
}

/**
 * Two feet and a hip. Call once per frame: biped.update(dt, {left: animAnkle, right: animAnkle}, floorY, ground) then move the whole body down by
 * biped.drop (a negative number: how far the hips go down, smoothed) and solve each leg to biped.left.target / biped.right.target.
 * The hips drop by most of what the lowest planted foot needs (one foot on a lower step), and never rise.
 */
export class Biped {
  constructor(opts = {}) { this.left = new FootPlanter(opts); this.right = new FootPlanter(opts); this.drop = 0; this.share = opts.share ?? 0.4; this.rate = opts.dropRate ?? 9; }
  update(dt, feet, floorY, ground, fwd = null, hips = null, reach = null) {   // fwd: {left: [fx, fz], right: [fx, fz]} or one [fx, fz] for both; hips: {left, right} hip joint positions; reach: {left, right} leg length
    const fl = fwd && fwd.left ? fwd.left : fwd, fr = fwd && fwd.right ? fwd.right : fwd;
    this.left.update(dt, feet.left, floorY, ground, fl, hips && hips.left, reach && reach.left); this.right.update(dt, feet.right, floorY, ground, fr, hips && hips.right, reach && reach.right);
    let need = 0;
    for (const f of [this.left, this.right]) if (f.w > 0.5) need = Math.min(need, f.delta);   // only feet that are down count, only steps lower than the animation's floor
    this.drop += (need * this.share - this.drop) * Math.min(1, this.rate * dt);
    return this;
  }
}
