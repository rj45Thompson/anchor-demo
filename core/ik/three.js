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
    this.legs = ['Left', 'Right'].map((s) => ({upper: find(root, s + 'UpLeg'), lower: find(root, s + 'Leg'), foot: find(root, s + 'Foot')}));
    if (this.legs.some((l) => !l.upper || !l.lower || !l.foot)) throw new Error('FigureIK: needs UpLeg, Leg and Foot bones');
    this.biped = new Biped({ankle: opts.ankle ?? 0.09 * (opts.scale ?? 1), ...opts});
    this.tilt = opts.tilt ?? 0.8; this.stats = {slide: 0, planted: 0};
    this._v = new THREE.Vector3(); this._prevAnkle = [null, null];
  }
  update(dt, floorY) {
    const T = this.T, root = this.root, v = this._v;
    const feet = this.legs.map((l) => v.setFromMatrixPosition(l.foot.matrixWorld).toArray());
    this.biped.update(dt, {left: feet[0], right: feet[1]}, floorY, this.ground);
    if (!this.enabled) return this;
    this.applied = this.biped.drop; root.position.y = floorY + this.applied; root.updateMatrixWorld(true);   // the game sets root.position.y = floorY each frame before the animation; the hip drop goes on top
    const planters = [this.biped.left, this.biped.right];
    this.legs.forEach((l, i) => {
      const knee = v.setFromMatrixPosition(l.lower.matrixWorld).toArray();
      aimTwoBone(T, l.upper, l.lower, l.foot, planters[i].target, knee);   // the animated knee is the pole: the knee keeps bending the way the animation bent it
      if (this.tilt && planters[i].w > 0.05) {   // the foot follows the slope under it
        const n = planters[i].normal(this.ground, planters[i].target[0], planters[i].target[2]), q = this._q || (this._q = new T.Quaternion()), qi = this._qi || (this._qi = new T.Quaternion()), up = this._up || (this._up = new T.Vector3(0, 1, 0)), nv = this._nv || (this._nv = new T.Vector3());
        q.setFromUnitVectors(up, nv.set(n[0], n[1], n[2])); q.slerp(qi.identity(), 1 - this.tilt * planters[i].w);
        const w = this._w || (this._w = new T.Quaternion()), par = this._par || (this._par = new T.Quaternion()), sc = this._sc || (this._sc = new T.Vector3()), tp = this._tp || (this._tp = new T.Vector3());
        l.foot.matrixWorld.decompose(tp, w, sc); w.premultiply(q); l.foot.parent.matrixWorld.decompose(tp, par, sc);
        l.foot.quaternion.copy(w.premultiply(par.invert())); l.foot.updateWorldMatrix(false, true);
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
