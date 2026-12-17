// A new body for a band member, moved by the old one. The band's playing animations (and the instruments in their
// hands) belong to the models already on stage; a puppet is another Mixamo-rigged model that copies that skeleton's
// pose every frame, joint by joint, so the new player plays the same part on the same beat.
import * as THREE from "three/webgpu";

const key = (name) => name.replace(/^mixamorig:?/, "").replace(/_\d+$/, "");

function skinOf(root) {
  let skin = null;
  root.traverse((o) => { if (!skin && o.isSkinnedMesh) skin = o; });
  if (!skin) throw new Error("no skinned mesh in the model");
  return skin;
}

// `source` is the animated model on stage (its root, already fitted), `body` the loaded glTF scene of the new player.
// Both must face the same way at rest. Returns { root, update() }: add root beside source, call update after the mixer.
export function createPuppet(source, body) {
  const src = skinOf(source), dst = skinOf(body);
  const frame = source.parent;
  if (!frame) throw new Error("the source model must be in its holder first");
  const root = new THREE.Group();
  root.add(body);
  frame.add(root);
  body.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });

  // Rest poses (both files store their T-pose as the nodes' own transforms), measured in the shared holder's space. Call before the mixer has run.
  const holderInv = new THREE.Matrix4();
  const measure = (bone) => {
    bone.updateWorldMatrix(true, false);
    const m = new THREE.Matrix4().multiplyMatrices(holderInv, bone.matrixWorld);
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    m.decompose(p, q, s);
    return { p, q };
  };
  frame.updateWorldMatrix(true, true);
  holderInv.copy(frame.matrixWorld).invert();
  const byKey = new Map(src.skeleton.bones.map((b) => [key(b.name), b]));
  const srcHips = byKey.get("Hips"), srcHead = byKey.get("Head");
  const dstHips = dst.skeleton.bones.find((b) => key(b.name) === "Hips"), dstHead = dst.skeleton.bones.find((b) => key(b.name) === "Head");
  if (!srcHips || !srcHead || !dstHips || !dstHead) throw new Error("both models need Mixamo Hips and Head bones");
  // Turned to face the way the player being replaced faces: the line from shoulder to shoulder says which way that is.
  const across = (find) => { const l = measure(find("LeftArm")).p, r = measure(find("RightArm")).p; return Math.atan2(l.x - r.x, l.z - r.z); };
  const dstFind = (k) => dst.skeleton.bones.find((b) => key(b.name) === k);
  root.rotation.y = across((k) => byKey.get(k)) - across(dstFind);
  frame.updateWorldMatrix(true, true);
  // Same hip height as the player being replaced, standing on the same spot.
  const scale = measure(srcHips).p.y / measure(dstHips).p.y;
  root.scale.setScalar(scale);
  frame.updateWorldMatrix(true, true);
  const offset = measure(srcHips).p.clone().sub(measure(dstHips).p);
  root.position.add(offset);
  frame.updateWorldMatrix(true, true);

  const pairs = [];
  const walk = (o) => {             // parents before children
    if (o.isBone && byKey.has(key(o.name))) {
      const s = byKey.get(key(o.name));
      pairs.push({ s, d: o, correct: measure(s).q.invert().multiply(measure(o).q) });
    }
    o.children.forEach(walk);
  };
  walk(body);
  if (pairs.length < 40) throw new Error(`only ${pairs.length} bones matched`);
  const srcRest = measure(srcHips).p.clone(), dstRest = measure(dstHips).p.clone();

  const q = new THREE.Quaternion(), pq = new THREE.Quaternion(), m = new THREE.Matrix4(), v = new THREE.Vector3(), t = new THREE.Vector3(), sc = new THREE.Vector3();
  return {
    root,
    matched: pairs.length,
    update() {
      frame.updateWorldMatrix(true, false);
      holderInv.copy(frame.matrixWorld).invert();
      source.updateWorldMatrix(true, true);
      for (const { s, d, correct } of pairs) {
        m.multiplyMatrices(holderInv, s.matrixWorld).decompose(v, q, sc);
        q.multiply(correct);                                    // the new bone's rotation, in the holder's space
        d.parent.updateWorldMatrix(true, false);
        m.multiplyMatrices(holderInv, d.parent.matrixWorld).decompose(t, pq, sc);
        d.quaternion.copy(pq.invert().multiply(q));
        if (d === dstHips) {
          m.multiplyMatrices(holderInv, s.matrixWorld);
          t.setFromMatrixPosition(m).sub(srcRest).add(dstRest);
          t.applyMatrix4(frame.matrixWorld).applyMatrix4(m.copy(d.parent.matrixWorld).invert());
          d.position.copy(t);
        }
        d.updateMatrix();
      }
    },
  };
}
