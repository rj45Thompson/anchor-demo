// The keyboard player. The old one is a robot made of rigid parts, so there is no pose to copy: the keyboard stays,
// the robot is hidden, and the new player stands behind it with their hands placed on the keys each frame.
import * as THREE from "three/webgpu";
import { reach } from "./drummer.js";
import { leanToward } from "../../core/ik/three.js";
import { makeHand } from "./hands.js";

const KEYS_MESH = /^Teclado/;

// `source` is the fitted robot model in its holder, `body` the loaded glTF scene of the new player.
export function createKeyist(source, body, height) {
  const holder = source.parent;
  holder.updateMatrixWorld(true);
  const inv = holder.matrixWorld.clone().invert();
  const board = new THREE.Box3();
  const rest = [], keyMeshes = [];
  source.traverse((o) => {
    if (!o.isMesh) return;
    if (KEYS_MESH.test(o.name) || KEYS_MESH.test(o.parent.name)) {
      board.union(new THREE.Box3().setFromObject(o, true).applyMatrix4(inv));
      keyMeshes.push(o);
    } else rest.push(o);
  });
  if (board.isEmpty()) throw new Error("the keyboard player has no keyboard");
  // the keyboard in the holder's frame: it lies along x (the keys), its depth is z, and the keys are its top face (the model includes the stand,
  // so the board's own axes cannot be told apart from the box: measured, the box is axis-aligned and 1.7 long, 0.63 deep)
  const keyAxis = new THREE.Vector3(1, 0, 0), thick = new THREE.Vector3(0, 1, 0), depth = new THREE.Vector3(0, 0, 1);
  // The key surface, found by dropping a ray on the keyboard at a grid of points: the box around the model also holds the stand and the
  // display block at one end, so its top is not the keys. The keys are where most rays land at the same height.
  const ray = new THREE.Raycaster(), size3 = board.getSize(new THREE.Vector3());
  const hits = [];
  for (let xi = 0; xi < 11; xi++) for (let zi = 0; zi < 9; zi++) {
    const x = board.min.x + (size3.x * (xi + 0.5)) / 11, z = board.min.z + (size3.z * (zi + 0.5)) / 9;
    ray.set(holder.localToWorld(new THREE.Vector3(x, board.max.y + 1, z)), new THREE.Vector3(0, -1, 0).transformDirection(holder.matrixWorld));
    const hit = ray.intersectObjects(keyMeshes, false)[0];
    if (hit) { const p = holder.worldToLocal(hit.point.clone()); hits.push(p); }
  }
  if (hits.length < 10) throw new Error("the keyboard has no surface to land the hands on");
  const ys = hits.map((p) => p.y).sort((a, b) => a - b), keyTop = ys[Math.floor(ys.length / 2)];
  const onKeys = hits.filter((p) => Math.abs(p.y - keyTop) < 0.04);
  const kb = new THREE.Box3().setFromPoints(onKeys);
  const L = kb.max.x - kb.min.x, D = kb.max.z - kb.min.z, T = 0;
  const mid = kb.getCenter(new THREE.Vector3()); mid.y = keyTop;       // the middle of the key surface
  const bones = new Map();
  body.traverse((o) => {
    if (o.isBone) bones.set(o.name.replace(/^mixamorig:?/, "").replace(/_\d+$/, ""), o);
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
  });
  const need = (name) => { const b = bones.get(name); if (!b) throw new Error(`the keyboard player has no ${name} bone`); return b; };
  const arms = ["Left", "Right"].map((s) => ({ upper: need(`${s}Arm`), lower: need(`${s}ForeArm`), hand: need(`${s}Hand`) }));
  const grips = ["Left", "Right"].map((side) => makeHand(body, side));
  const hips = need("Hips"), spine = need("Spine"), neck = need("Neck"), top = need("HeadTop_End");

  const root = new THREE.Group();
  root.add(body);
  holder.add(root);
  const where = (o) => o.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
  holder.updateMatrixWorld(true);
  const l = where(arms[0].upper), r = where(arms[1].upper);
  root.rotation.y = -Math.atan2(-(l.z - r.z), l.x - r.x);        // facing the holder's +z, over the keys
  { const f0 = new THREE.Vector3(Math.sin(root.rotation.y), 0, Math.cos(root.rotation.y)); if (depth.dot(f0) < 0) depth.negate(); depth.y = 0; depth.normalize(); }
  root.rotation.y = Math.atan2(depth.x, depth.z);                 // square to the keyboard
  root.scale.setScalar((height * 0.88) / where(top).y);   // a little shorter than the others: the keys are at the belt and the arms must reach them
  holder.updateMatrixWorld(true);
  const h = where(hips);
  { const front = mid.clone().addScaledVector(depth, -D / 2 - 0.14); root.position.set(front.x - h.x, 0, front.z - h.z); }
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
      spine.quaternion.multiply(q.setFromAxisAngle(X, 0.3 + 0.05 * Math.sin(beat * Math.PI)));
      neck.quaternion.multiply(q.setFromAxisAngle(X, 0.18 + 0.12 * Math.abs(Math.sin(beat * Math.PI))));
      holder.updateMatrixWorld(true);
      const turn = holder.getWorldQuaternion(new THREE.Quaternion());
      arms.forEach((arm, i) => {
        const side = i ? -1 : 1;
        const run = 0.09 * Math.sin(beat * Math.PI * (i ? 0.5 : 0.25) + i * 2);
        const up = 0.07 * Math.abs(Math.sin((beat + i * 0.5) * Math.PI));
        // the wrists level just above the front edge, the fingertips reaching the middle of the keys; the hands walk along them
        const along = (side * 0.21 + run) * L;
        const top = mid.clone().addScaledVector(thick, 0.045 + up);
        const goal = holder.localToWorld(top.addScaledVector(keyAxis, along).addScaledVector(depth, -D * 0.45));
        const pole = new THREE.Vector3(side * 0.8, -0.6, -0.5).applyQuaternion(turn);
        leanToward(THREE, body, i ? "Right" : "Left", goal.toArray(), { max: 0.3 });
        reach(arm.upper, arm.lower, arm.hand, goal, pole);
        // palms down, wrists level just above the front edge, the fingers curved with their tips on the keys
        grips[i].orient(new THREE.Vector3(depth.x, -0.2, depth.z).applyQuaternion(turn), new THREE.Vector3(0, -1, 0));
        grips[i].curl(0.45, 0.25);
        miss[i] = arm.hand.getWorldPosition(new THREE.Vector3()).distanceTo(goal);
      });
    },
    miss: () => miss.slice(),
    debug: () => ({ mid: mid.toArray(), L, D, T, depth: depth.toArray(), keyAxis: keyAxis.toArray(), thick: thick.toArray(), board: [board.min.toArray(), board.max.toArray()], root: root.position.toArray(), rotY: root.rotation.y, hips: where(hips).toArray(), meshes: keyMeshes.map((m) => m.name) }),
  };
}
