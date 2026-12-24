// core/cloth/three.js: draws a Cloth with three.js. It is given THREE rather than importing it, so it works with whichever
// three.js the game already loads (r128 as a global, 0.175 or 0.182 as a module). It only uses what r128 has.
//
//   import {Cloth} from '../core/cloth/cloth.js';
//   import {makeClothMesh} from '../core/cloth/three.js';
//   const cloth = new Cloth({cols: 12, rows: 16, width: 0.6, height: 0.9});
//   const cape = makeClothMesh(THREE, cloth, new THREE.MeshStandardMaterial({map, side: THREE.DoubleSide}));
//   scene.add(cape);
//   // every frame, after pins and colliders have moved:  cloth.step(dt); cape.update();
//   // when it is no longer needed:                          cape.dispose();

export function makeClothMesh(THREE, cloth, material) {
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(cloth.positions, 3);   // the cloth's own drawing copy: no copy each frame
  const normal = new THREE.BufferAttribute(new Float32Array(cloth.count * 3), 3);
  if (THREE.DynamicDrawUsage !== undefined) { position.setUsage(THREE.DynamicDrawUsage); normal.setUsage(THREE.DynamicDrawUsage); }
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', normal);
  geometry.setAttribute('uv', new THREE.BufferAttribute(cloth.uvs(), 2));
  geometry.setIndex(new THREE.BufferAttribute(cloth.indices(), 1));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;   // the box it started in is wrong the moment it moves
  mesh.update = () => {
    cloth.sync();
    cloth.computeNormals(normal.array);
    position.needsUpdate = true; normal.needsUpdate = true;
  };
  mesh.dispose = () => geometry.dispose();
  mesh.update();
  return mesh;
}

import {skeletonCapsules} from '../skeleton/capsules.js';

// ---------------------------------------------------------------------------------------------------------------------
// Strands (strands.js). Three helpers: draw them as tubes, make the body's colliders from its skeleton, or drive bones.

/** A tube per strand, one mesh for all of them, in world space (add it to the scene, not to the character). Call mesh.update() after strands.step(). */
export function makeStrandMesh(THREE, strands, material, {sides = 5} = {}) {
  const J = strands.J, C = strands.count, per = J * sides, nv = C * per;
  const position = new THREE.BufferAttribute(new Float32Array(nv * 3), 3), normal = new THREE.BufferAttribute(new Float32Array(nv * 3), 3);
  if (THREE.DynamicDrawUsage !== undefined) { position.setUsage(THREE.DynamicDrawUsage); normal.setUsage(THREE.DynamicDrawUsage); }
  const idx = [];
  for (let c = 0; c < C; c++) for (let k = 0; k < J - 1; k++) for (let s = 0; s < sides; s++) {
    const a = c * per + k * sides + s, b = c * per + k * sides + (s + 1) % sides, d = a + sides, e = b + sides;
    idx.push(a, d, b, b, d, e);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', position); geometry.setAttribute('normal', normal); geometry.setIndex(idx);
  const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false;
  const cs = [], sn = [];
  for (let s = 0; s < sides; s++) { cs.push(Math.cos(s / sides * 6.2832)); sn.push(Math.sin(s / sides * 6.2832)); }
  mesh.update = () => {
    const P = strands.positions, u = strands.frame.unit, pa = position.array, na = normal.array;
    for (let c = 0; c < C; c++) for (let k = 0; k < J; k++) {
      const i = c * J + k, o = i * 3, a = (k === 0 ? i : i - 1) * 3, b = (k === J - 1 ? i : i + 1) * 3;
      let tx = P[b] - P[a], ty = P[b + 1] - P[a + 1], tz = P[b + 2] - P[a + 2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      // a side vector that does not turn with the strand: across the tangent and world z (x when it points that way)
      let sx = ty * 1 - tz * 0, sy = tz * 0 - tx * 1, sz = 0; let sl = Math.hypot(sx, sy, sz); if (sl < 1e-3) { sx = 1; sy = 0; sz = 0; sl = 1; } sx /= sl; sy /= sl; sz /= sl;
      const ux = ty * sz - tz * sy, uy = tz * sx - tx * sz, uz = tx * sy - ty * sx, r = strands.rad[i] * u;
      for (let s = 0; s < sides; s++) {
        const nx = sx * cs[s] + ux * sn[s], ny = sy * cs[s] + uy * sn[s], nz = sz * cs[s] + uz * sn[s], v = (c * per + k * sides + s) * 3;
        pa[v] = P[o] + nx * r; pa[v + 1] = P[o + 1] + ny * r; pa[v + 2] = P[o + 2] + nz * r; na[v] = nx; na[v + 1] = ny; na[v + 2] = nz;
      }
    }
    position.needsUpdate = true; normal.needsUpdate = true;
  };
  mesh.dispose = () => geometry.dispose();
  mesh.update();
  return mesh;
}

const findBone = (root, names) => {
  let found = null;
  root.traverse((o) => { if (found || !o.isBone && o.type !== 'Bone' && !o.name) return; for (const n of names) if (o.name === n || o.name.endsWith(':' + n) || o.name.replace(/^mixamorig\d*[:_]?/, '') === n) { found = o; return; } });
  return found;
};

/**
 * Colliders made from a humanoid skeleton (Mixamo names, with or without the "mixamorig:" prefix): head, neck, upper back, shoulders, arms.
 * Sizes come from the head height, so there is nothing to measure by hand. strands.colliders is filled; call body.update() every frame
 * after the animation has run. Returns {head, unit, update(), debug: [{a,b,r}]}. radiusScale fattens or slims all of them.
 */
export function bodyColliders(THREE, root, strands, {radiusScale = 1, set = 'upper'} = {}) {
  const sk = skeletonCapsules(root, {set, radiusScale});   // core/skeleton/capsules.js: the one place that knows the body shape
  for (const c of sk.colliders) strands.colliders.push(c);
  const head = sk.bones.Head;
  return {head, unit: sk.unit, sk, parts: sk.parts, update: () => sk.update()};
}

const _q = (THREE) => new THREE.Quaternion();
/**
 * Feed the head bone's pose to the strands. Call after the animation, before strands.step(dt).
 * Needs the head bone and the head height from bodyColliders (body.unit). The first call also binds the layout to the bone's own axes
 * so the hairstyle stands on the head the right way up whatever the rig's local axes are: pass the model's bind-pose with the root unrotated.
 */
export function followHead(THREE, strands, headBone, unit, bindPose = null) {
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), bind = new THREE.Quaternion();
  if (bindPose) bind.copy(bindPose); else { headBone.updateWorldMatrix(true, false); headBone.getWorldQuaternion(bind); }   // pass the first call's feed.bind to rebuild later, in any pose   // once, at set-up
  strands.bindFrame([-bind.x, -bind.y, -bind.z, bind.w]);       // aligned layout (x left, y up, z forward) -> head-bone axes in the bind pose
  const s = new THREE.Vector3();
  const feed = () => { headBone.matrixWorld.decompose(p, q, s); strands.setFrame(p.x, p.y, p.z, q.x, q.y, q.z, q.w, unit); };
  feed.bind = bind.clone();
  return feed;   // call after root.updateMatrixWorld(true)
}

/**
 * For models whose locks are real bones: turn each bone in a chain so it points along the simulated strand.
 * chain = [bone0 (child of the head), bone1, ...]; strand i of `strands`. The last bone aims along the last segment.
 */
export function aimChain(THREE, strands, i, chain) {
  const wp = new THREE.Vector3(), cur = new THREE.Vector3(), want = new THREE.Vector3(), dq = new THREE.Quaternion(), pq = new THREE.Quaternion(), tmp = [0, 0, 0], tmp2 = [0, 0, 0];
  for (let k = 0; k < chain.length; k++) {
    const bone = chain[k], child = chain[k + 1] || null;
    bone.updateWorldMatrix(true, false);
    strands.point(i, k, tmp); strands.point(i, k + 1, tmp2);
    want.set(tmp2[0] - tmp[0], tmp2[1] - tmp[1], tmp2[2] - tmp[2]).normalize();
    if (child) { child.updateWorldMatrix(true, false); bone.getWorldPosition(wp); child.getWorldPosition(cur); cur.sub(wp).normalize(); }
    else { cur.set(0, 1, 0).applyQuaternion(bone.getWorldQuaternion(dq)); }
    dq.setFromUnitVectors(cur, want);
    bone.getWorldQuaternion(pq); pq.premultiply(dq);
    if (bone.parent) { const par = new THREE.Quaternion(); bone.parent.getWorldQuaternion(par); pq.premultiply(par.invert()); }
    bone.quaternion.copy(pq); bone.updateWorldMatrix(false, true);
  }
}
void _q;
