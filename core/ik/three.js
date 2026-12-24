// core/ik/three.js: turns ik.js answers into bone rotations on a Mixamo-named rig (any three.js version). Call after the animation has posed the body.
import {solveTwoBone, Biped} from './ik.js';

// scratch objects, made once per three.js version (nothing is allocated per frame after the first call)
let S = null;
const scratch = (THREE) => S && S.THREE === THREE ? S : (S = {THREE, a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3(), e: new THREE.Vector3(), sc: new THREE.Vector3(), tp: new THREE.Vector3(),
  q1: new THREE.Quaternion(), q2: new THREE.Quaternion(), wu: new THREE.Quaternion(), wl: new THREE.Quaternion(), pu: new THREE.Quaternion(), nu: new THREE.Quaternion(), nl: new THREE.Quaternion()});

/**
 * Aim `upper` and `lower` so the end bone lands where solveTwoBone says. Bone lengths come from the current pose.
 * pole = a world point the joint leans toward ([x, y, z]). Needs current world matrices (root.updateMatrixWorld(true) after the animation).
 * The two rotations are worked out together and the chain is refreshed once.
 */
export function aimTwoBone(THREE, upper, lower, end, target, pole, weight = 1) {
  const s = scratch(THREE), a = s.a.setFromMatrixPosition(upper.matrixWorld), b = s.b.setFromMatrixPosition(lower.matrixWorld), c = s.c.setFromMatrixPosition(end.matrixWorld);
  const l1 = a.distanceTo(b), l2 = b.distanceTo(c);
  const goal = weight >= 1 ? target : [c.x + (target[0] - c.x) * weight, c.y + (target[1] - c.y) * weight, c.z + (target[2] - c.z) * weight];
  const sol = solveTwoBone([a.x, a.y, a.z], goal, l1, l2, pole);
  // upper: turn the line to the knee onto the solved knee
  s.d.subVectors(b, a).normalize(); s.e.set(sol.mid[0] - a.x, sol.mid[1] - a.y, sol.mid[2] - a.z).normalize();
  s.q1.setFromUnitVectors(s.d, s.e);
  upper.matrixWorld.decompose(s.tp, s.wu, s.sc); lower.matrixWorld.decompose(s.tp, s.wl, s.sc);
  s.nu.copy(s.wu).premultiply(s.q1);                                   // the upper bone's new world rotation
  // lower: the whole lower chain turned with it; now turn the line to the foot onto the solved foot
  s.d.subVectors(c, b).applyQuaternion(s.q1).normalize(); s.e.set(sol.end[0] - sol.mid[0], sol.end[1] - sol.mid[1], sol.end[2] - sol.mid[2]).normalize();
  s.q2.setFromUnitVectors(s.d, s.e);
  s.nl.copy(s.wl).premultiply(s.q1).premultiply(s.q2);
  if (upper.parent) { upper.parent.matrixWorld.decompose(s.tp, s.pu, s.sc); s.pu.invert(); upper.quaternion.copy(s.nu).premultiply(s.pu); } else upper.quaternion.copy(s.nu);
  lower.quaternion.copy(s.nl).premultiply(s.nu.invert());              // relative to its parent's new world rotation
  upper.updateWorldMatrix(false, true);
  return sol;
}
const find = (root, name) => { let f = null; root.traverse((o) => { if (!f && o.name && (o.name === name || o.name.replace(/^mixamorig\d*[:_]?/, '') === name)) f = o; }); return f; };

/**
 * Feet on the ground for a character. fig = new FigureIK(THREE, root, ground), then every frame, AFTER the animation and root.updateMatrixWorld(true):
 *   fig.update(dt, floorY)   // floorY = the height your game thinks the character stands at (root.position.y without the hip drop)
 * Your game sets root.position.y = floorY every frame as usual, before the animation. This then lowers `root.position.y` by the hip drop, plants both feet, solves both legs and tilts the feet to the slope. fig.enabled = false turns it off.
 */
export class FigureIK {
  constructor(THREE, root, ground, opts = {}) {
    this.T = THREE; this.root = root; this.ground = ground; this.enabled = true; this.applied = 0;
    this.legs = ['Left', 'Right'].map((s) => ({upper: find(root, s + 'UpLeg'), lower: find(root, s + 'Leg'), foot: find(root, s + 'Foot'), toe: find(root, s + 'ToeBase')}));
    if (this.legs.some((l) => !l.upper || !l.lower || !l.foot)) throw new Error('FigureIK: needs UpLeg, Leg and Foot bones');
    // measure this rig's foot in the pose it has now (stand it on its floor, T-pose or idle, before creating this): ankle height above the floor, and
    // how far ahead of the ankle the ball of the foot and the toe tip are on the floor
    root.updateMatrixWorld(true);
    const wp = (b) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld), floor = wp(root).y, l0 = this.legs[0], A = wp(l0.foot), B = l0.toe ? wp(l0.toe) : null;
    let toeEnd = null; root.traverse((o) => { if (!toeEnd && o.name && /LeftToe_?End$/.test(o.name)) toeEnd = o; });
    const T = toeEnd ? wp(toeEnd) : null, hz = (P) => Math.hypot(P.x - A.x, P.z - A.z);
    const measured = {ankle: A.y - floor, ...(B && {ball: hz(B)}), ...(T && {toe: hz(T)})};
    this.measured = measured;
    this.toeEnd = ['Left', 'Right'].map((side) => { let f = null; root.traverse((o) => { if (!f && o.name && new RegExp(side + 'Toe_?End$').test(o.name)) f = o; }); return f; });
    // the angle of the foot (ankle to ball) and of the toe (ball to tip) against the floor in this pose; a planted foot is set to these plus the pitch the ground asks for
    this.footAngle0 = B ? Math.atan2(B.y - A.y, hz(B)) : 0; this.toeAngle0 = B && T ? Math.atan2(T.y - B.y, Math.hypot(T.x - B.x, T.z - B.z)) : 0;
    this.biped = new Biped({scale: 1, ...measured, ...opts});
    this.sole = opts.sole ?? 1;   // 0 turns the sole off (pitch and toe bend): ankles only
    this._v = new THREE.Vector3(); this._u = new THREE.Vector3(); this._fwd = [[0, 1], [0, 1]];
    this._q = new THREE.Quaternion(); this._w = new THREE.Quaternion(); this._par = new THREE.Quaternion(); this._sc = new THREE.Vector3(); this._tp = new THREE.Vector3(); this._ax = new THREE.Vector3(); this._up = new THREE.Vector3(0, 1, 0);
  }
  _rotate(bone, axis, angle) {   // turn a bone about a world axis through its own position
    const q = this._q.setFromAxisAngle(axis, angle), w = this._w, par = this._par;
    bone.matrixWorld.decompose(this._tp, w, this._sc); w.premultiply(q);
    if (bone.parent) { bone.parent.matrixWorld.decompose(this._tp, par, this._sc); w.premultiply(par.invert()); }
    bone.quaternion.copy(w); bone.updateWorldMatrix(false, true);
  }
  update(dt, floorY) {
    const root = this.root, v = this._v, u = this._u;
    const feet = this.legs.map((l) => v.setFromMatrixPosition(l.foot.matrixWorld).toArray());
    // which way each foot points on the floor: from the ankle to the ball of the foot
    this.legs.forEach((l, i) => { if (l.toe) { u.setFromMatrixPosition(l.toe.matrixWorld); const dx = u.x - feet[i][0], dz = u.z - feet[i][2]; if (Math.hypot(dx, dz) > 1e-4) { this._fwd[i][0] = dx; this._fwd[i][1] = dz; } } });
    const hips = this.legs.map((l) => v.setFromMatrixPosition(l.upper.matrixWorld).toArray()), reach = this.legs.map((l) => { const h = u.setFromMatrixPosition(l.upper.matrixWorld), k = v.setFromMatrixPosition(l.lower.matrixWorld), f = new this.T.Vector3().setFromMatrixPosition(l.foot.matrixWorld); return h.distanceTo(k) + k.distanceTo(f); });
    this.biped.update(dt, {left: feet[0], right: feet[1]}, floorY, this.ground, {left: this._fwd[0], right: this._fwd[1]}, {left: hips[0], right: hips[1]}, {left: reach[0], right: reach[1]});
    if (!this.enabled) return this;
    this.applied = this.biped.drop; root.position.y = floorY + this.applied; root.updateMatrixWorld(true);   // the game sets root.position.y = floorY each frame before the animation; the hip drop goes on top
    const planters = [this.biped.left, this.biped.right];
    this.legs.forEach((l, i) => {
      const knee = v.setFromMatrixPosition(l.lower.matrixWorld).toArray();
      aimTwoBone(this.T, l.upper, l.lower, l.foot, planters[i].target, knee);   // the animated knee is the pole: the knee keeps bending the way the animation bent it
      if (this.sole && l.toe) {
        const f = planters[i].fwd, ax = this._ax.set(f[1], 0, -f[0]).normalize();   // the sideways axis of the foot
        const A = v.setFromMatrixPosition(l.foot.matrixWorld), B = u.setFromMatrixPosition(l.toe.matrixWorld);
        const now = Math.atan2(B.y - A.y, Math.hypot(B.x - A.x, B.z - A.z));
        this._rotate(l.foot, ax, -(this.footAngle0 + planters[i].pitch - now));          // the sole lies on the ground line: parallel to it, whatever the animation was doing with the foot
        if (this.toeEnd[i]) {
          const B2 = u.setFromMatrixPosition(l.toe.matrixWorld), T = v.setFromMatrixPosition(this.toeEnd[i].matrixWorld), nowT = Math.atan2(T.y - B2.y, Math.hypot(T.x - B2.x, T.z - B2.z));
          this._rotate(l.toe, ax, -(this.toeAngle0 + planters[i].pitch + planters[i].toe - nowT));   // and the toe bends up or down so its tip follows the edge
        }
      }
    });
    return this;
  }
}

/** Hand to a point: door handle, stick, glass. arm = 'Left' or 'Right'. weight 0..1 blends from the animation's own hand to the target. pole: where the elbow leans (default: down and back). */
export function reachHand(THREE, root, arm, target, weight = 1, pole = null) {
  const up = find(root, arm + 'Arm'), fore = find(root, arm + 'ForeArm'), hand = find(root, arm + 'Hand');
  if (!up || !fore || !hand) throw new Error('reachHand: needs Arm, ForeArm and Hand bones');
  const e = fore.matrixWorld.elements, elbow = pole || [e[12], e[13] - 0.15, e[14]];
  return aimTwoBone(THREE, up, fore, hand, target, elbow, weight);
}

/**
 * Lean the body toward a target the arm cannot reach: bends Spine, Spine1 and Spine2 so the shoulder moves toward `target` by up to
 * the shortfall (how far the target is beyond the arm's straight reach), at most `max` metres. Call BEFORE reachHand (it refreshes the matrices).
 * Returns the shortfall that is left (0 = the arm can now reach). arm = 'Left' or 'Right'.
 */
export function leanToward(THREE, root, arm, target, {max = 0.35, bones = ['Spine', 'Spine1', 'Spine2']} = {}) {
  const up = find(root, arm + 'Arm'), fore = find(root, arm + 'ForeArm'), hand = find(root, arm + 'Hand'), chain = bones.map((n) => find(root, n)).filter(Boolean);
  if (!up || !fore || !hand || !chain.length) return 0;
  root.updateMatrixWorld(true);
  const sh = new THREE.Vector3().setFromMatrixPosition(up.matrixWorld), el = new THREE.Vector3().setFromMatrixPosition(fore.matrixWorld), ha = new THREE.Vector3().setFromMatrixPosition(hand.matrixWorld);
  const reach = (sh.distanceTo(el) + el.distanceTo(ha)) * 0.97, to = new THREE.Vector3(target[0], target[1], target[2]).sub(sh), short = to.length() - reach;
  if (short <= 0) return 0;
  const shift = Math.min(short, max), base = new THREE.Vector3().setFromMatrixPosition(chain[0].matrixWorld), lever = Math.max(0.2, sh.distanceTo(base));
  const dir = to.clone().normalize(), q = new THREE.Quaternion(), w = new THREE.Quaternion(), par = new THREE.Quaternion(), sc = new THREE.Vector3(), tp = new THREE.Vector3(), axis = new THREE.Vector3();
  const angle = Math.asin(Math.min(1, shift / lever)) / chain.length;   // every spine bone takes an equal share of the bend
  chain.forEach((bone) => {
    const bp = new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld), arm2 = sh.clone().sub(bp);   // from this bone to the shoulder (the shoulder moves as the bones above it turn)
    axis.crossVectors(arm2, dir); if (axis.lengthSq() < 1e-12) return; axis.normalize();
    q.setFromAxisAngle(axis, angle);
    bone.matrixWorld.decompose(tp, w, sc); w.premultiply(q);
    if (bone.parent) { bone.parent.matrixWorld.decompose(tp, par, sc); w.premultiply(par.invert()); }
    bone.quaternion.copy(w); bone.updateWorldMatrix(false, true);
    sh.setFromMatrixPosition(up.matrixWorld);
  });
  return Math.max(0, new THREE.Vector3(target[0], target[1], target[2]).distanceTo(new THREE.Vector3().setFromMatrixPosition(up.matrixWorld)) - reach);
}
