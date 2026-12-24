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

/**
 * A tube per strand, one mesh for all of them, in world space (add it to the scene, not to the character). Call mesh.update() after strands.step().
 * Ends are rounded and thin, there are uvs (u round, v along, so a rope texture twists along the lock), and vertex colours: dark at the root
 * (it sits in the shadow of the hair), lighter toward the tip, a little different per lock. Use a material with vertexColors: true
 * (makeStrandMaterial does).
 */
export function makeStrandMesh(THREE, strands, material, {sides = 5, rings = 9} = {}) {
  // `rings` rings along each lock are placed on a smooth Catmull-Rom curve through the simulated points, then four that round off the tip
  const J = strands.J, C = strands.count, R = rings + 4, per = R * sides, nv = C * per;
  const position = new THREE.BufferAttribute(new Float32Array(nv * 3), 3), normal = new THREE.BufferAttribute(new Float32Array(nv * 3), 3);
  const uv = new THREE.BufferAttribute(new Float32Array(nv * 2), 2), color = new THREE.BufferAttribute(new Float32Array(nv * 3), 3);
  if (THREE.DynamicDrawUsage !== undefined) { position.setUsage(THREE.DynamicDrawUsage); normal.setUsage(THREE.DynamicDrawUsage); }
  const idx = [];
  for (let c = 0; c < C; c++) for (let k = 0; k < R - 1; k++) for (let s = 0; s < sides; s++) {
    const a = c * per + k * sides + s, b = c * per + k * sides + (s + 1) % sides, d = a + sides, e = b + sides;
    idx.push(a, d, b, b, d, e);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', position); geometry.setAttribute('normal', normal); geometry.setAttribute('uv', uv); geometry.setAttribute('color', color); geometry.setIndex(idx);
  const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false;
  const cs = [], sn = [];
  for (let s = 0; s < sides; s++) { cs.push(Math.cos(s / sides * 6.2832)); sn.push(Math.sin(s / sides * 6.2832)); }
  const CAP = [[0.2, 0.9], [0.55, 0.72], [0.85, 0.42], [1.0, 0.0]];   // along the tangent in radii, radius factor: a blunt round tip
  const tint = Array.from({length: C}, (_, c) => 0.9 + 0.2 * (Math.sin(c * 12.9898 + 4.1) * 0.5 + 0.5));   // each lock a little lighter or darker
  // Catmull-Rom between joint seg and seg + 1: the weights for each ring are the same every frame, so they are worked out once
  const BP = [], BT = [], SEG = [], TT = [];
  for (let k = 0; k < rings; k++) {
    const f = k / (rings - 1) * (J - 1), seg = Math.min(J - 2, Math.floor(f)), t = f - seg, t2 = t * t, t3 = t2 * t; SEG.push(seg); TT.push(t);
    BP.push([0.5 * (-t + 2 * t2 - t3), 0.5 * (2 - 5 * t2 + 3 * t3), 0.5 * (t + 4 * t2 - 3 * t3), 0.5 * (-t2 + t3)]);   // weights of p0..p3 for the point
    BT.push([0.5 * (-1 + 4 * t - 3 * t2), 0.5 * (-10 * t + 9 * t2), 0.5 * (1 + 8 * t - 9 * t2), 0.5 * (-2 * t + 3 * t2)]);   // and for the direction
  }
  for (let c = 0; c < C; c++) for (let k = 0; k < R; k++) for (let sd = 0; sd < sides; sd++) {   // colour and uv do not change as the lock moves
    const vi = c * per + k * sides + sd, shade = (0.3 + 0.7 * Math.min(1, k / (R - 1) * 3.2)) * tint[c];
    color.array[vi * 3] = color.array[vi * 3 + 1] = color.array[vi * 3 + 2] = shade; uv.array[vi * 2] = sd / sides;
    uv.array[vi * 2 + 1] = Math.min(k, rings - 1) / (rings - 1) * strands.style.length / (strands.rad[c * J] * 2 * Math.PI * 4 || 1) * (strands.lenScale[c] || 1) * 0.22;   // along the lock, one tile is four circumferences
  }
  color.needsUpdate = true; uv.needsUpdate = true;
  mesh.update = () => {
    const P = strands.positions, u = strands.frame.unit, pa = position.array, na = normal.array, rad = strands.rad;
    for (let c = 0; c < C; c++) {
      let tx = 0, ty = -1, tz = 0; const base = c * J;
      for (let k = 0; k < R; k++) {
        const body = k < rings ? k : rings - 1, seg = SEG[body], t = TT[body], w = BP[body], d = BT[body];
        const i1 = (base + seg) * 3, i0 = (base + (seg > 0 ? seg - 1 : 0)) * 3, i2 = i1 + 3, i3 = (base + (seg + 2 < J ? seg + 2 : J - 1)) * 3;
        let cx = w[0] * P[i0] + w[1] * P[i1] + w[2] * P[i2] + w[3] * P[i3], cy = w[0] * P[i0 + 1] + w[1] * P[i1 + 1] + w[2] * P[i2 + 1] + w[3] * P[i3 + 1], cz = w[0] * P[i0 + 2] + w[1] * P[i1 + 2] + w[2] * P[i2 + 2] + w[3] * P[i3 + 2];
        const rr = (rad[base + seg] + (rad[base + seg + 1] - rad[base + seg]) * t) * u;
        if (k < rings) {
          const gx = d[0] * P[i0] + d[1] * P[i1] + d[2] * P[i2] + d[3] * P[i3], gy = d[0] * P[i0 + 1] + d[1] * P[i1 + 1] + d[2] * P[i2 + 1] + d[3] * P[i3 + 1], gz = d[0] * P[i0 + 2] + d[1] * P[i1 + 2] + d[2] * P[i2 + 2] + d[3] * P[i3 + 2];
          const tl = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1; tx = gx / tl; ty = gy / tl; tz = gz / tl;
        }
        let r = rr;
        if (k >= rings) { const cap = CAP[k - rings]; cx += tx * rr * cap[0]; cy += ty * rr * cap[0]; cz += tz * rr * cap[0]; r = rr * cap[1]; }
        let sx = ty, sy = -tx, sz = 0, sl = Math.sqrt(sx * sx + sy * sy); if (sl < 1e-3) { sx = 1; sy = 0; sl = 1; } sx /= sl; sy /= sl;   // a side vector that does not turn with the lock
        const ux = ty * sz - tz * sy, uy = tz * sx - tx * sz, uz = tx * sy - ty * sx;
        for (let s = 0; s < sides; s++) {
          const nx = sx * cs[s] + ux * sn[s], ny = sy * cs[s] + uy * sn[s], nz = sz * cs[s] + uz * sn[s], v = (c * per + k * sides + s) * 3;
          pa[v] = cx + nx * r; pa[v + 1] = cy + ny * r; pa[v + 2] = cz + nz * r; na[v] = nx; na[v + 1] = ny; na[v + 2] = nz;
        }
      }
    }
    position.needsUpdate = true; normal.needsUpdate = true;
  };
  mesh.dispose = () => geometry.dispose();
  mesh.update();
  return mesh;
}

/** The rope textures that ship in tex/ (a twisted three-ply lock with fuzz, made by tools/make_rope_tex.py). */
export function loadRopeTextures(THREE, base = new URL('./tex/', import.meta.url)) {
  const L = new THREE.TextureLoader(), set = (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const map = set(L.load(new URL('rope-albedo.png', base).href)), normalMap = set(L.load(new URL('rope-normal.png', base).href));
  if (THREE.SRGBColorSpace !== undefined) map.colorSpace = THREE.SRGBColorSpace; else if (THREE.sRGBEncoding !== undefined) map.encoding = THREE.sRGBEncoding;
  return {map, normalMap};
}
/** A material for the tube: rope texture and normal map, tinted by `color`, vertex colours on (darker at the root). */
export function makeStrandMaterial(THREE, {color = 0x2a1a10, roughness = 0.85} = {}) {
  const {map, normalMap} = loadRopeTextures(THREE);
  return new THREE.MeshStandardMaterial({color, map, normalMap, normalScale: new THREE.Vector2(1.1, 1.1), roughness, metalness: 0, vertexColors: true});
}

/** Beads on the locks, as one instanced mesh. {every: a bead set on every n-th lock, at: [fractions along the lock], size: bead radius in lock radii, material}. Call mesh.update() after strands.step(). */
export function makeBeads(THREE, strands, {every = 2, at = [0.55, 0.82], size = 1.3, material = null} = {}) {
  const J = strands.J, locks = []; for (let c = 0; c < strands.count; c += every) locks.push(c);
  const geo = new THREE.SphereGeometry(1, 10, 8);
  const mat = material || new THREE.MeshStandardMaterial({color: 0xd9ab3c, metalness: 0.85, roughness: 0.32, emissive: 0x2a1c00});
  const mesh = new THREE.InstancedMesh(geo, mat, locks.length * at.length); mesh.frustumCulled = false;
  const m = new THREE.Matrix4(), s = new THREE.Vector3(), q = new THREE.Quaternion(), p = new THREE.Vector3();
  mesh.update = () => {
    const P = strands.positions, u = strands.frame.unit; let n = 0;
    for (const c of locks) for (const f of at) {
      const x = f * (J - 1), k = Math.min(J - 2, Math.floor(x)), t = x - k, a = (c * J + k) * 3, b = a + 3;
      p.set(P[a] + (P[b] - P[a]) * t, P[a + 1] + (P[b + 1] - P[a + 1]) * t, P[a + 2] + (P[b + 2] - P[a + 2]) * t);
      s.setScalar(strands.rad[c * J + k] * u * size); m.compose(p, q, s); mesh.setMatrixAt(n++, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  mesh.update();
  return mesh;
}

/** A band round the head that covers the roots of the locks, following the head. {latitude: degrees above the equator of the head, thickness in head heights}. mesh.update() each frame. */
export function makeBand(THREE, strands, material, {latitude = 22, thickness = 0.11} = {}) {
  const Rh = strands.headRadius, cy = strands.headCenterY, lat = latitude * Math.PI / 180;
  const geo = new THREE.TorusGeometry(Rh * Math.cos(lat) + thickness * 0.1, thickness, 8, 28); geo.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, material), local = new THREE.Vector3(0, cy + Rh * Math.sin(lat), 0), q = new THREE.Quaternion();
  const bq = new THREE.Quaternion(...(strands.bindQ || [0, 0, 0, 1])), pos = new THREE.Vector3();   // the layout was turned into the bone's axes by bindFrame: turn the band the same way
  mesh.update = () => { const f = strands.frame; q.set(f.q[0], f.q[1], f.q[2], f.q[3]).multiply(bq); mesh.quaternion.copy(q); mesh.position.copy(local).multiplyScalar(f.unit).applyQuaternion(q).add(pos.set(f.p[0], f.p[1], f.p[2])); mesh.scale.setScalar(f.unit); };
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
