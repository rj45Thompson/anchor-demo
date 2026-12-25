// Hands that hold things. A Mixamo hand bone with its fingers: where the fingers point and which way the palm faces are read off the
// bones themselves (no rest pose needed), so a hand can be turned to any grip and its fingers closed round what it holds.
import * as THREE from "three/webgpu";
import { leanToward } from "../../core/ik/three.js";

const FINGERS = ["Index", "Middle", "Ring", "Pinky"];
const find = (model, name) => {
  const re = new RegExp(`^(mixamorig:?)?${name}(_\\d+)?$`);
  let found = null;
  model.traverse((o) => { if (!found && re.test(o.name)) found = o; });
  return found;
};
const wp = (o) => o.getWorldPosition(new THREE.Vector3());
const wq = (o) => o.getWorldQuaternion(new THREE.Quaternion());
// PALM_SIGN: which way the palm faces, in the hand bone's own frame, is across x fingers for the left hand and the opposite for the right.
// (measured against the character: see tools/hands.py; flip here if a fist closes the wrong way)
const T1 = new THREE.Vector3(), T2 = new THREE.Vector3(), fw = new THREE.Vector3(), nw = new THREE.Vector3(), ft = new THREE.Vector3(), nt = new THREE.Vector3();
const Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), cur = new THREE.Matrix4(), tar = new THREE.Matrix4();
const PALM_SIGN = { Left: -1, Right: 1 };

export function makeHand(model, side) {
  const hand = find(model, `${side}Hand`);
  if (!hand) throw new Error(`no ${side} hand bone`);
  const mid1 = find(model, `${side}Hand${"Middle"}1`), idx1 = find(model, `${side}HandIndex1`), pin1 = find(model, `${side}HandPinky1`);
  if (!mid1 || !idx1 || !pin1) throw new Error(`the ${side} hand has no finger bones`);
  const local = (o) => hand.worldToLocal(wp(o));
  hand.updateWorldMatrix(true, true);
  const finger = local(mid1).normalize();                         // fingers point this way, in the hand bone's frame
  const across = local(idx1).sub(local(pin1)).normalize();
  const palm = new THREE.Vector3().crossVectors(across, finger).normalize().multiplyScalar(PALM_SIGN[side] * (globalThis.__palmFlip || 1));
  const chains = FINGERS.map((f) => [1, 2, 3].map((k) => find(model, `${side}Hand${f}${k}`)).filter(Boolean));
  const thumb = [1, 2, 3].map((k) => find(model, `${side}HandThumb${k}`)).filter(Boolean);
  // curl axes: for each joint, the finger's own direction x the palm normal, in the joint's own frame
  const axisOf = (chain) => chain.map((b, i) => {
    const next = chain[i + 1], prev = chain[i - 1];
    const dir = next ? b.worldToLocal(wp(next)) : prev ? b.worldToLocal(wp(b).multiplyScalar(2).sub(wp(prev))) : new THREE.Vector3(0, 1, 0);
    const n = b.worldToLocal(wp(b).add(palm.clone().transformDirection(hand.matrixWorld)));
    n.sub(b.worldToLocal(wp(b)));
    return dir.normalize().cross(n.normalize()).normalize();
  });
  const axes = chains.map(axisOf), thumbAxes = axisOf(thumb);
  const q = new THREE.Quaternion();
  const bend = (chain, ax, amount, spread = 1) => chain.forEach((b, i) => { b.quaternion.multiply(q.setFromAxisAngle(ax[i], amount * (i === 0 ? 0.7 : 1) * spread)); });
  return {
    hand, finger, palm,
    // call after the pose is written: close the fingers (0 open .. 1 a fist), thumb a little less
    curl(amount, thumbAmount = amount * 0.6) { chains.forEach((c, k) => bend(c, axes[k], amount * 1.15)); bend(thumb, thumbAxes, thumbAmount); },
    // turn the hand so its fingers point along `f` and its palm faces `n` (world directions)
    orient(f, n) {
      hand.updateWorldMatrix(true, false);
      hand.matrixWorld.decompose(T1, Q1, T2);
      fw.copy(finger).applyQuaternion(Q1); nw.copy(palm).applyQuaternion(Q1);
      nw.addScaledVector(fw, -nw.dot(fw)).normalize();
      ft.copy(f).normalize(); nt.copy(n).addScaledVector(ft, -n.dot(ft)).normalize();
      cur.makeBasis(fw, nw, T1.crossVectors(fw, nw));
      tar.makeBasis(ft, nt, T2.crossVectors(ft, nt));
      Q2.setFromRotationMatrix(tar.multiply(cur.invert()));
      hand.parent.matrixWorld.decompose(T1, Q3, T2);
      hand.quaternion.copy(Q3.invert().multiply(Q2.multiply(Q1)));
      hand.updateWorldMatrix(false, true);
    },
    pos: () => wp(hand),
    // where the closed fist is (the middle of the palm), in the world
    fist() { return wp(hand).addScaledVector(finger.clone().transformDirection(hand.matrixWorld), 0.09).addScaledVector(palm.clone().transformDirection(hand.matrixWorld), 0.022); },
    fingerWorld: () => finger.clone().transformDirection(hand.matrixWorld),
    palmWorld: () => palm.clone().transformDirection(hand.matrixWorld),
  };
}

// Lean the body toward `target` only when the arm cannot reach it (leanToward refreshes the whole skeleton's matrices, so do not call it for nothing).
export function leanIfShort(root, side, arm, target, max = 0.3) {
  const sh = arm.upper.getWorldPosition(new THREE.Vector3());
  const reach = (sh.distanceTo(arm.lower.getWorldPosition(new THREE.Vector3())) + arm.lower.getWorldPosition(new THREE.Vector3()).distanceTo(arm.hand.getWorldPosition(new THREE.Vector3()))) * 0.97;
  if (sh.distanceTo(target) <= reach) return 0;
  return leanToward(THREE, root, side, target.toArray(), { max });
}
