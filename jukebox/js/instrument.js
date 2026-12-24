// Puts an instrument in a player's hands. The bass model came with a player and no bass, so the guitar the guitarist
// holds is copied, made longer and a different colour, and placed each frame where the player's own two hands are.
// The grip (where the two hands sit on the instrument) is read off the guitarist, who already holds it right.
import * as THREE from "three/webgpu";
import { reach } from "./drummer.js";
import { leanToward } from "../../core/ik/three.js";
import { makeHand } from "./hands.js";

const bone = (model, side) => {
  const re = new RegExp(`^(mixamorig:?)?${side}Hand(_\\d+)?$`);
  let found = null;
  model.traverse((o) => { if (!found && re.test(o.name)) found = o; });
  if (!found) throw new Error(`no ${side} hand bone`);
  return found;
};
const at = (o) => o.getWorldPosition(new THREE.Vector3());

// An orthonormal frame: x along the neck, z out of the face.
function frame(neck, face) {
  const x = neck.clone().normalize();
  const z = face.clone().addScaledVector(x, -face.dot(x)).normalize();
  return new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z);
}

// A rotation that lifts a neck (pointing along `neck` from `pivot`) to rise `elev` radians above the horizon, keeping the way it points sideways.
const UP = new THREE.Vector3(0, 1, 0);
function lifted(pivot, neck, elev) {
  const n = neck.clone().normalize(), h = new THREE.Vector3(n.x, 0, n.z);
  if (h.lengthSq() < 1e-6) return new THREE.Matrix4();
  h.normalize();
  const axis = new THREE.Vector3().crossVectors(h, UP).normalize();
  const turn = new THREE.Matrix4().makeRotationAxis(axis, elev - Math.asin(THREE.MathUtils.clamp(n.y, -1, 1)));
  return new THREE.Matrix4().makeTranslation(pivot.x, pivot.y, pivot.z).multiply(turn).multiply(new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z));
}
const NECK_RISE = 0.44;   // about 25 degrees up and out

// `donor` is a fitted, animated character holding an instrument as a separate mesh; `player` one holding nothing.
export function createHeldCopy(donor, player, { tint = 0x6fa8ff } = {}) {
  let held = null;
  donor.model.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) held = o; });
  if (!held) throw new Error("the donor holds no instrument");
  donor.holder.updateMatrixWorld(true);
  held.matrixAutoUpdate = false; held.updateMatrix();
  const heldLocal = held.matrix.clone();

  // the grip, in the instrument's own coordinates, averaged over the donor's loop
  const hands = [bone(donor.model, "Left"), bone(donor.model, "Right")];
  const grip = [new THREE.Vector3(), new THREE.Vector3()];
  const body = new THREE.Vector3();
  const samples = 12;
  for (let i = 0; i < samples; i++) {
    donor.action.time = (donor.clip.duration * i) / samples;
    donor.mixer.update(0);
    donor.holder.updateMatrixWorld(true);
    hands.forEach((h, k) => grip[k].add(held.worldToLocal(at(h))));
    body.add(held.worldToLocal(donor.holder.localToWorld(new THREE.Vector3(0, donor.spec.height * 0.6, 0))));
  }
  grip.forEach((v) => v.divideScalar(samples));
  body.divideScalar(samples);
  const worldScale = held.getWorldScale(new THREE.Vector3()).x;
  const neck = grip[0].clone().sub(grip[1]);
  // the face points away from the player's middle
  held.geometry.computeBoundingBox();
  const face = held.geometry.boundingBox.getCenter(new THREE.Vector3()).sub(body);
  const local = frame(neck, face).invert();

  const material = held.material.clone();
  material.color = new THREE.Color(tint);
  const copy = new THREE.Mesh(held.geometry, material);
  copy.matrixAutoUpdate = false;
  copy.frustumCulled = false;
  copy.castShadow = true;

  const [left, right] = [bone(player.model, "Left"), bone(player.model, "Right")];
  // long enough to reach from the player's plucking hand to the fretting hand, within what a bass can be
  let span = 0;
  for (let i = 0; i < samples; i++) {
    player.action.time = (player.clip.duration * i) / samples;
    player.mixer.update(0);
    player.holder.updateMatrixWorld(true);
    span += at(left).distanceTo(at(right)) / samples;
  }
  const scale = worldScale * Math.max(0.95, Math.min(1.45, span / (neck.length() * worldScale)));
  return {
    mesh: copy,
    // call after the player's animation has moved
    update() {
      player.holder.updateMatrixWorld(true);
      const [l, r] = [at(left), at(right)];
      const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(player.holder.quaternion);
      const turn = frame(l.clone().sub(r), forward).multiply(local);
      // the plucking hand stays on the body where the donor's does, a touch in front of the strings
      const offset = grip[1].clone().multiplyScalar(scale).applyMatrix4(turn);
      const where = r.clone().sub(offset).addScaledVector(forward, -0.02);
      copy.matrix.copy(turn).scale(new THREE.Vector3(scale, scale, scale)).setPosition(where);
      copy.matrix.premultiply(lifted(r, l.clone().sub(r), NECK_RISE));
      copy.matrixWorldNeedsUpdate = true;
    },
    // where the two grips are on the donor's own instrument and on the copy, in the world, and which way each one faces (for holdInstrument)
    donorGrip() {
      // the guitar hangs with its neck rising out to the player's left, about 25 degrees (the loop has it pointing at the floor)
      held.matrix.copy(heldLocal); held.updateWorldMatrix(true, false);
      const a0 = grip.map((g) => g.clone().applyMatrix4(held.matrixWorld));
      const adj = lifted(a0[1], a0[0].clone().sub(a0[1]), NECK_RISE);
      held.matrix.copy(held.parent.matrixWorld.clone().invert().multiply(adj).multiply(held.parent.matrixWorld).multiply(heldLocal));
      held.updateWorldMatrix(true, false);
      return { anchors: grip.map((g) => g.clone().applyMatrix4(held.matrixWorld)), face: face.clone().transformDirection(held.matrixWorld) };
    },
    copyGrip() {
      return { anchors: grip.map((g) => g.clone().applyMatrix4(copy.matrix)), face: face.clone().transformDirection(copy.matrix) };
    },
    // how far each hand is from its grip, in highway units (for the browser test)
    reach() {
      copy.updateMatrixWorld(true);
      return [left, right].map((h, k) => at(h).distanceTo(grip[k].clone().applyMatrix4(copy.matrixWorld)));
    },
  };
}

// Both hands of a player's visible body on an instrument: the fretting hand wraps the neck from below, fingers over the strings; the
// plucking hand lies over the strings, forearm toward the body. `grip()` gives { anchors: [fretting, plucking] world points, face }.
// Call after the body's pose is written and the instrument is placed. `body` is the loaded player model (Mixamo bones).
export function holdInstrument(body, grip) {
  const bones = new Map();
  body.traverse((o) => { if (o.isBone) bones.set(o.name.replace(/^mixamorig:?/, "").replace(/_\d+$/, ""), o); });
  const need = (n) => { const b = bones.get(n); if (!b) throw new Error(`no ${n} bone`); return b; };
  const arms = ["Left", "Right"].map((s) => ({ upper: need(`${s}Arm`), lower: need(`${s}ForeArm`), hand: need(`${s}Hand`) }));
  const hands = ["Left", "Right"].map((s) => makeHand(body, s));
  const miss = [0, 0], up = new THREE.Vector3(0, 1, 0);
  return {
    update() {
      const { anchors, face } = grip();
      anchors[1].addScaledVector(face.clone().normalize(), 0.07);   // the strumming hand lies in front of the strings, not behind the body
      anchors[0].lerp(anchors[1], 0.2);   // the fretting hand sits a few frets in from the nut, not at the very end of the neck
      const fz = face.clone().normalize();
      const perp = (v) => v.clone().addScaledVector(fz, -v.dot(fz)).normalize();
      arms.forEach((arm, i) => {
        const pole = new THREE.Vector3(i ? 0.8 : -0.8, -0.8, 0.2);
        leanToward(THREE, body, i ? "Right" : "Left", anchors[i].toArray(), { max: 0.3 });
        reach(arm.upper, arm.lower, arm.hand, anchors[i], pole);
        miss[i] = arm.hand.getWorldPosition(new THREE.Vector3()).distanceTo(anchors[i]);
      });
      // fretting hand (the donor's first grip): fingers go across the neck toward the audience, palm up under the neck
      const neck = anchors[0].clone().sub(anchors[1]).normalize();
      const across = fz.clone().addScaledVector(neck, -fz.dot(neck)).normalize();     // over the neck toward the audience
      const under = new THREE.Vector3().crossVectors(neck, across).normalize();        // the palm faces the neck from below
      if (under.y < 0) under.negate();
      hands[0].orient(across, under);
      hands[0].curl(0.7, 0.45);
      // plucking hand: over the strings, fingers pointing down the body, palm to the strings
      hands[1].orient(perp(new THREE.Vector3(0, -1, 0)), fz.clone().negate());
      hands[1].curl(0.35, 0.3);
    },
    miss: () => miss.slice(),
  };
}
