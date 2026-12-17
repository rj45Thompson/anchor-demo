// The keyboard player. The old one is a robot made of rigid parts, so there is no pose to copy: the keyboard stays,
// the robot is hidden, and the new player stands behind it with their hands placed on the keys each frame.
import * as THREE from "three/webgpu";
import { reach } from "./drummer.js";

const KEYS_MESH = /^Teclado/;

// `source` is the fitted robot model in its holder, `body` the loaded glTF scene of the new player.
export function createKeyist(source, body, height) {
  const holder = source.parent;
  holder.updateMatrixWorld(true);
  const inv = holder.matrixWorld.clone().invert();
  const board = new THREE.Box3();
  const rest = [];
  source.traverse((o) => {
    if (!o.isMesh) return;
    if (KEYS_MESH.test(o.name) || KEYS_MESH.test(o.parent.name)) {
      board.union(new THREE.Box3().setFromObject(o, true).applyMatrix4(inv));
    } else rest.push(o);
  });
  if (board.isEmpty()) throw new Error("the keyboard player has no keyboard");

  const bones = new Map();
  body.traverse((o) => {
    if (o.isBone) bones.set(o.name.replace(/^mixamorig:?/, "").replace(/_\d+$/, ""), o);
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
  });
  const need = (name) => { const b = bones.get(name); if (!b) throw new Error(`the keyboard player has no ${name} bone`); return b; };
  const arms = ["Left", "Right"].map((s) => ({ upper: need(`${s}Arm`), lower: need(`${s}ForeArm`), hand: need(`${s}Hand`) }));
  const hips = need("Hips"), spine = need("Spine"), neck = need("Neck"), top = need("HeadTop_End");

  const root = new THREE.Group();
  root.add(body);
  holder.add(root);
  const where = (o) => o.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
  holder.updateMatrixWorld(true);
  const l = where(arms[0].upper), r = where(arms[1].upper);
  root.rotation.y = -Math.atan2(-(l.z - r.z), l.x - r.x);        // facing the holder's +z, over the keys
  root.scale.setScalar(height / where(top).y);
  holder.updateMatrixWorld(true);
  const size = board.getSize(new THREE.Vector3()), mid = board.getCenter(new THREE.Vector3());
  const h = where(hips);
  root.position.set(mid.x - h.x, 0, board.min.z - 0.2 - h.z);
  holder.updateMatrixWorld(true);
  for (const o of rest) o.visible = false;

  const moved = [spine, neck, ...arms.flatMap((a) => [a.upper, a.lower, a.hand])].map((b) => [b, b.quaternion.clone()]);
  const q = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0);
  const miss = [0, 0];
  return {
    root,
    update(now, bpm) {
      for (const [b, rot] of moved) b.quaternion.copy(rot);
      const beat = (now * bpm) / 60;
      spine.quaternion.multiply(q.setFromAxisAngle(X, 0.22 + 0.05 * Math.sin(beat * Math.PI)));
      neck.quaternion.multiply(q.setFromAxisAngle(X, 0.18 + 0.12 * Math.abs(Math.sin(beat * Math.PI))));
      holder.updateMatrixWorld(true);
      const turn = holder.getWorldQuaternion(new THREE.Quaternion());
      arms.forEach((arm, i) => {
        const side = i ? -1 : 1;
        const run = 0.09 * Math.sin(beat * Math.PI * (i ? 0.5 : 0.25) + i * 2);
        const up = 0.07 * Math.abs(Math.sin((beat + i * 0.5) * Math.PI));
        const goal = holder.localToWorld(new THREE.Vector3(mid.x + size.x * (side * 0.21 + run), board.max.y + 0.03 + up, board.min.z + size.z * 0.35));
        const pole = new THREE.Vector3(side * 0.8, -0.6, -0.5).applyQuaternion(turn);
        reach(arm.upper, arm.lower, arm.hand, goal, pole);
        miss[i] = arm.hand.getWorldPosition(new THREE.Vector3()).distanceTo(goal);
      });
    },
    miss: () => miss.slice(),
  };
}
