// Puts an instrument in a player's hands. The bass model came with a player and no bass, so the guitar the guitarist
// holds is copied, made longer and a different colour, and placed each frame where the player's own two hands are.
// The grip (where the two hands sit on the instrument) is read off the guitarist, who already holds it right.
import * as THREE from "three/webgpu";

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

// `donor` is a fitted, animated character holding an instrument as a separate mesh; `player` one holding nothing.
export function createHeldCopy(donor, player, { tint = 0x6fa8ff } = {}) {
  let held = null;
  donor.model.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) held = o; });
  if (!held) throw new Error("the donor holds no instrument");
  donor.holder.updateMatrixWorld(true);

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
      copy.matrixWorldNeedsUpdate = true;
    },
    // how far each hand is from its grip, in highway units (for the browser test)
    reach() {
      copy.updateMatrixWorld(true);
      return [left, right].map((h, k) => at(h).distanceTo(grip[k].clone().applyMatrix4(copy.matrixWorld)));
    },
  };
}
