// Suds & Thunder: ?ragdoll=core. A knocked-down fighter falls by core/ragdoll (15 points, real knee and elbow limits) instead of the anim/ Actor's own ragdoll.
// The core solver runs in WORLD metres; each frame its points are turned back into bone rotations on the mocap skeleton (a bone is pointed along its segment).
// view.js calls CoreFall once per fighter while state is down/ko and drops it when the fighter gets up. three.js is the page's global (r128); the Mixamo bone names are the rig's.
import {Ragdoll} from '../core/ragdoll/ragdoll.js';
import {HUMAN, JN} from '../core/ragdoll/human.js';

const norm = (n) => n.replace(/^mixamorig\d*[:_]?/, '').replace(/^.*:/, '');
// ragdoll point -> bone whose world position it is
const POINT_BONE = {pel: 'Hips', chs: 'Neck', hed: 'Head', shL: 'LeftArm', elL: 'LeftForeArm', haL: 'LeftHand', shR: 'RightArm', elR: 'RightForeArm', haR: 'RightHand',
  hpL: 'LeftUpLeg', knL: 'LeftLeg', ftL: 'LeftFoot', hpR: 'RightUpLeg', knR: 'RightLeg', ftR: 'RightFoot'};
// bone, the point it starts at, the point it points to
export const BLEND = 0.35;
const CHAIN_ROOT = new Set(['hpL', 'hpR', 'shL', 'shR', 'chs']);
const SEGMENTS = [['LeftUpLeg', 'hpL', 'knL'], ['LeftLeg', 'knL', 'ftL'], ['RightUpLeg', 'hpR', 'knR'], ['RightLeg', 'knR', 'ftR'],
  ['LeftArm', 'shL', 'elL'], ['LeftForeArm', 'elL', 'haL'], ['RightArm', 'shR', 'elR'], ['RightForeArm', 'elR', 'haR'], ['Neck', 'chs', 'hed']];

export class CoreFall {
  constructor(T, root, vel, {g = 18, floor = () => 0} = {}) {
    this.T = T; this.root = root; this.bones = {};
    root.traverse((o) => { if (o.isBone || o.name) { const n = norm(o.name || ''); if (n && !(n in this.bones)) this.bones[n] = o; } });
    root.updateMatrixWorld(true);
    const P = new Float64Array(JN.length * 3), v = new T.Vector3();
    JN.forEach((n, i) => { const b = this.bones[POINT_BONE[n]]; b.getWorldPosition(v); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; });
    // the model's own size: the standing height over the ragdoll's 2.6 tall figure; the radii follow
    const hgt = Math.max(0.5, P[2 * 3 + 1] - Math.min(P[11 * 3 + 1], P[14 * 3 + 1])), s = hgt / 2.1;
    this.r = new Ragdoll(HUMAN, P, {scale: s, g, floor, box: [-1e3, 1e3, -6, 6], maxSpeed: 14});
    this.r.setVel(vel.x, vel.y, vel.z); this.r.hardSteps = 18;
    this.q0 = {}; for (const n in this.bones) this.q0[n] = this.bones[n].getWorldQuaternion(new T.Quaternion());
    this.f0 = this.frames(P);   // the pelvis and chest frames at the start: a bone turns by how far the frame has turned
    this._a = new T.Vector3(); this._b = new T.Vector3(); this._q = new T.Quaternion(); this._pq = new T.Quaternion(); this.t = 0;
  }
  // a frame (pelvis, chest) as a quaternion from the solver's own frames
  frames(P) {
    const T = this.T, r = this.r, save = r.p; r.p = P; const fp = r.pelvisFrame(), fc = r.chestFrame(), out = [];
    for (const F of [fp, fc]) { const m = new T.Matrix4().makeBasis(new T.Vector3(...F.f), new T.Vector3(...F.u), new T.Vector3(...F.s)); out.push(new T.Quaternion().setFromRotationMatrix(m)); }
    r.p = save; return out;
  }
  worldQ(b, q) { const T = this.T; if (b.parent) { b.parent.getWorldQuaternion(this._pq); this._pq.invert(); b.quaternion.copy(this._pq).multiply(q); } else b.quaternion.copy(q); b.updateMatrixWorld(true); }

  // ---- getting up: from the lying pose as it is into the get-up clip, bone by bone over BLEND seconds, no jump ----
  // The Actor's own getUp reads ITS ragdoll, which is not ours, so this does the same three jobs from our pose: pick the clip (chest up -> getup_back),
  // put the root where the hips lie and turned the way the body points, and blend. Returns {clip, yaw, off: {x, z}} for view.js (it sets the yaw spring and the sideways offset).
  getUp(a, rootXZ, name = null) {
    const T = this.T, B = this.bones, root = this.root, v = new T.Vector3(), w = new T.Vector3();
    root.updateMatrixWorld(true);
    this.lying = {}; for (const n in B) this.lying[n] = {q: B[n].quaternion.clone(), p: B[n].position.clone()};
    const hipsW = B.Hips.getWorldPosition(new T.Vector3()), hipsQ = B.Hips.getWorldQuaternion(new T.Quaternion()), neckW = B.Neck.getWorldPosition(new T.Vector3());
    const clip = name || (this.r.chestFrame().f[1] > 0 ? 'getup_back' : 'getup_front');
    // leave the Actor's own physics, as its getUp does at its end
    a.state = 'anim'; a.physics = false; a._haveTargets = false; a.loose && a.loose.fill(0); a.settled = false; a.tracks.length = 0; a._motionReset && a._motionReset();
    const spine = neckW.clone().sub(hipsW); spine.y = 0;
    // the clip's own first frame at yaw 0 tells how its spine lies; turn the root so the two spines point the same way
    const at = (yaw, x, z) => { root.rotation.y = yaw; root.position.set(x, root.position.y, z); a.play(clip, {fade: 0, speed: 1.9}); a.update(0); root.updateMatrixWorld(true); };
    at(0, rootXZ.x, rootXZ.z); B.Neck.getWorldPosition(v); B.Hips.getWorldPosition(w); v.sub(w); v.y = 0;
    const yaw = Math.atan2(spine.x, spine.z) - Math.atan2(v.x, v.z);
    at(yaw, rootXZ.x, rootXZ.z); B.Hips.getWorldPosition(w);
    const x = rootXZ.x + hipsW.x - w.x, z = rootXZ.z + hipsW.z - w.z;   // the root moves so the clip's hips lie where ours lie
    root.position.set(x, root.position.y, z); root.updateMatrixWorld(true);
    // the lying hips, re-expressed in the turned and moved root
    const par = B.Hips.parent; par.updateMatrixWorld(true); const pq = par.getWorldQuaternion(new T.Quaternion()).invert();
    this.lying.Hips = {q: pq.multiply(hipsQ), p: par.worldToLocal(hipsW.clone())};
    this.blendT = 0; this.blending = true;
    return {clip, yaw, off: {x: x - rootXZ.x, z: z - rootXZ.z}};
  }
  // after a.update each frame while blending: every bone from the lying pose into what the clip says now
  blend(dt) {
    if (!this.blending) return; this.blendT += dt; const u = Math.min(1, this.blendT / BLEND), k = u, B = this.bones;   // linear: the steepest part of a smoothstep moves 1.5x as far in a frame, and the 5 cm bar is per frame
    for (const n in B) { const l = this.lying[n]; if (!l) continue; const cur = B[n].quaternion.clone(), cp = B[n].position.clone(); B[n].quaternion.copy(l.q).slerp(cur, k); B[n].position.copy(l.p).lerp(cp, k); }
    this.root.updateMatrixWorld(true); if (u >= 1) this.blending = false;
  }
  update(dt) {
    const T = this.T, r = this.r, B = this.bones; this.t += dt; if (dt > 0) r.update(dt);
    const cur = this.frames(r.p), d0 = cur[0].clone().multiply(this.f0[0].clone().invert()), d1 = cur[1].clone().multiply(this.f0[1].clone().invert());
    // the hips: where the pelvis point is, turned as the pelvis frame turned
    const hips = B.Hips; this._a.set(r.p[0], r.p[1], r.p[2]);
    if (hips.parent) { hips.parent.updateMatrixWorld(true); hips.parent.worldToLocal(this._a); }
    hips.position.copy(this._a); this.worldQ(hips, this._q.copy(d0).multiply(this.q0.Hips));
    // the spine takes the chest's turn a third, two thirds and all the way
    [['Spine', 1 / 3], ['Spine1', 2 / 3], ['Spine2', 1]].forEach(([n, k]) => { if (B[n]) this.worldQ(B[n], this._q.copy(d0).slerp(d1, k).multiply(this.q0[n])); });
    for (const [bn, a, b] of SEGMENTS) {
      const bone = B[bn]; if (!bone) continue; const ia = JN.indexOf(a), ib = JN.indexOf(b);
      if (CHAIN_ROOT.has(a) && bone.parent) { bone.parent.updateMatrixWorld(true); this._b.set(r.p[ia * 3], r.p[ia * 3 + 1], r.p[ia * 3 + 2]); bone.parent.worldToLocal(this._b); bone.position.copy(this._b); }   // the limb starts exactly where the solver has its joint (a few cm of drift otherwise, and a hand 12 cm through the floor)
      // the segment's direction now, from the solver; the bone's direction now, from its child
      this._a.set(r.p[ib * 3] - r.p[ia * 3], r.p[ib * 3 + 1] - r.p[ia * 3 + 1], r.p[ib * 3 + 2] - r.p[ia * 3 + 2]).normalize();
      const child = bone.children.find((c) => c.isBone) || bone.children[0]; if (!child) continue;
      bone.updateMatrixWorld(true); child.getWorldPosition(this._b); const here = bone.getWorldPosition(this._c ||= new T.Vector3()); this._b.sub(here).normalize();
      bone.getWorldQuaternion(this._pq); this._q.setFromUnitVectors(this._b, this._a).multiply(this._pq); this.worldQ(bone, this._q);
    }
    this.root.updateMatrixWorld(true);
  }
}
