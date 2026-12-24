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
 * Feet that stand on the ground. One FootPlanter per foot. Each frame, after the animation has posed the body:
 *   update(dt, animFoot, floorY, ground)  ->  {target: [x,y,z] where the ankle should be, planted: 0..1, delta: height the ground is above the animation's floor}
 * animFoot = where the animation put the ankle (world), floorY = the height the animation thinks the floor is at (the character's root y),
 * ground(x, z) = height of the real ground. The foot counts as down while the animated ankle is within `down` metres (plus ankle height) of the animation's floor.
 * While down it is held where it first touched: no sliding, however the root moves. When the animation lifts it, the hold fades and the foot
 * follows the animation again, raised by the step height so it clears a stair.
 */
export class FootPlanter {
  constructor({ankle = 0.09, down = 0.045, leave = 0.05, fadeIn = 14, fadeOut = 10} = {}) {
    Object.assign(this, {ankle, down, leave, fadeIn, fadeOut});
    this.w = 0; this.plant = [0, 0, 0]; this.animAt = [0, 0, 0]; this.prev = [0, 0, 0]; this.on = false; this.target = [0, 0, 0]; this.delta = 0;
  }
  update(dt, animFoot, floorY, ground) {
    const height = animFoot[1] - (floorY + this.ankle);
    // down: low enough, and (once planted) the animated ankle has not walked away from the plant: a foot that starts to swing forward low over the floor is released
    const isDown = height <= this.down && (!this.on || Math.hypot(animFoot[0] - this.animAt[0], animFoot[2] - this.animAt[2]) < this.leave);
    const gy = ground(animFoot[0], animFoot[2]) + this.ankle;                        // where the ankle must be to stand on the real ground right here
    this.delta = gy - (floorY + this.ankle);
    if (isDown && !this.on) { this.on = true; this.plant = [animFoot[0], gy, animFoot[2]]; this.animAt = [animFoot[0], animFoot[1], animFoot[2]]; }   // touchdown: stay here
    else if (!isDown && this.on) this.on = false;
    if (this.on) this.plant[1] = ground(this.plant[0], this.plant[2]) + this.ankle;   // follows the ground it stands on (a moving platform)
    const goal = this.on ? 1 : 0, rate = this.on ? this.fadeIn : this.fadeOut;
    this.w += (goal - this.w) * Math.min(1, rate * dt);
    // in the air: the animation's own ankle, lifted by the step so it clears the tread, that lift fading as the foot rises above the floor
    // it also looks ahead along where the foot is going, so a swinging foot rises before it reaches a riser, not after
    if (!this.started) { this.started = true; this.prev = [animFoot[0], animFoot[1], animFoot[2]]; this.w = 0; }
    const vx = dt > 0 ? (animFoot[0] - this.prev[0]) / dt : 0, vz = dt > 0 ? (animFoot[2] - this.prev[2]) / dt : 0;
    const ahead = ground(animFoot[0] + vx * 0.15, animFoot[2] + vz * 0.15) - floorY, fade = clamp((0.5 - height) / 0.38, 0, 1);   // full strength up to 12 cm above the floor (a normal swing), none by 50 cm (a kick)
    const lift = Math.max(0, this.delta, ahead) * fade;
    const free = [animFoot[0], animFoot[1] + lift + Math.min(0, this.delta) * fade, animFoot[2]];
    this.prev[0] = animFoot[0]; this.prev[1] = animFoot[1]; this.prev[2] = animFoot[2];
    const w = this.w;
    this.target[0] = free[0] + (this.plant[0] - free[0]) * w; this.target[1] = free[1] + (this.plant[1] - free[1]) * w; this.target[2] = free[2] + (this.plant[2] - free[2]) * w;
    this.target[1] = Math.max(this.target[1], ground(this.target[0], this.target[2]) + this.ankle);   // whatever the blending did, the ankle is never below the ground it is over
    return this;
  }
  /** The ground normal under the foot, from three samples of the ground height, for tilting the foot to the slope. */
  normal(ground, x, z, e = 0.12) { const hx = ground(x + e, z) - ground(x - e, z), hz = ground(x, z + e) - ground(x, z - e); return norm([-hx / (2 * e), 1, -hz / (2 * e)]); }
}

/**
 * Two feet and a hip. Call once per frame: biped.update(dt, {left: animAnkle, right: animAnkle}, floorY, ground) then move the whole body down by
 * biped.drop (a negative number: how far the hips go down, smoothed) and solve each leg to biped.left.target / biped.right.target.
 * The hips drop by most of what the lowest planted foot needs (one foot on a lower step), and never rise.
 */
export class Biped {
  constructor(opts = {}) { this.left = new FootPlanter(opts); this.right = new FootPlanter(opts); this.drop = 0; this.share = opts.share ?? 0.4; this.rate = opts.dropRate ?? 9; }
  update(dt, feet, floorY, ground) {
    this.left.update(dt, feet.left, floorY, ground); this.right.update(dt, feet.right, floorY, ground);
    let need = 0;
    for (const f of [this.left, this.right]) if (f.w > 0.5) need = Math.min(need, f.delta);   // only feet that are down count, only steps lower than the animation's floor
    this.drop += (need * this.share - this.drop) * Math.min(1, this.rate * dt);
    return this;
  }
}
