// voxel.js - VOXEL_UC.md UC-V1: every model as cubes, and the castle built of the walls' own stones.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { wallStoneGeometry, wallCapGeometry } from './look.js';

// each face: its normal, then its four corners (counter-clockwise seen from outside) in half-cell steps
const FACES = [
  [[1, 0, 0], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]]], [[-1, 0, 0], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]],
  [[0, 1, 0], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]], [[0, -1, 0], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]],
  [[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]], [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]],
];

/** An indexed mesh geometry as the cubes of side `cell` its surface passes through (UC-V1 step 4). A cube takes every attribute
 *  but position and normal (uv, colour, skin) from one surface point in it, so textures, tints and skeletons keep working; only the
 *  faces with no cube beside them are made. */
export function voxelize(src, cell) {
  const pos = src.attributes.position, ix = src.index.array, keep = Object.keys(src.attributes).filter((k) => k !== 'position' && k !== 'normal' && k !== 'tangent');
  const cells = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3();
  for (let t = 0; t < ix.length; t += 3) {
    const i = ix[t], j = ix[t + 1], k = ix[t + 2];
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, j); c.fromBufferAttribute(pos, k);
    const n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / (cell * 0.6)));
    for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
      const wa = 1 - (u + v) / n, wb = u / n, wc = v / n;
      p.set(0, 0, 0).addScaledVector(a, wa).addScaledVector(b, wb).addScaledVector(c, wc);
      const x = Math.round(p.x / cell), y = Math.round(p.y / cell), z = Math.round(p.z / cell), key = x + ',' + y + ',' + z;
      if (!cells.has(key)) cells.set(key, [x, y, z, wa >= wb && wa >= wc ? i : wb >= wc ? j : k]);
    }
  }
  const P = [], N = [], I = [], from = [], h = cell / 2;
  for (const [x, y, z, at] of cells.values()) for (const [n, corners] of FACES) {
    if (cells.has((x + n[0]) + ',' + (y + n[1]) + ',' + (z + n[2]))) continue;
    const base = from.length;
    for (const q of corners) { P.push(x * cell + q[0] * h, y * cell + q[1] * h, z * cell + q[2] * h); N.push(...n); from.push(at); }
    I.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  for (const name of keep) {
    const s = src.attributes[name], out = new s.array.constructor(from.length * s.itemSize), get = ['getX', 'getY', 'getZ', 'getW'];
    const to = new THREE.BufferAttribute(out, s.itemSize, s.normalized), set = ['setX', 'setY', 'setZ', 'setW'];
    from.forEach((v, n) => { for (let q = 0; q < s.itemSize; q++) to[set[q]](n, s[get[q]](v)); });
    g.setAttribute(name, to);
  }
  g.setIndex(I);
  return g;
}

/** Turns every mesh of a loaded model into cubes, `res` of them along the model's longest side. */
export function voxelizeScene(scene, res) {
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene), size = box.getSize(new THREE.Vector3()), s = new THREE.Vector3();
  const cell = Math.max(size.x, size.y, size.z) / res, done = new Map();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    o.getWorldScale(s);
    // a skinned mesh's vertices are in bind space, not the node's: measure its own box
    let local = cell / Math.abs(s.x || 1);
    if (o.isSkinnedMesh) { o.geometry.computeBoundingBox(); const q = o.geometry.boundingBox.getSize(new THREE.Vector3()); local = Math.max(q.x, q.y, q.z) / res; }
    const key = o.geometry.uuid + ':' + local;
    if (!done.has(key)) done.set(key, voxelize(o.geometry, local));
    o.geometry = done.get(key);
    o.material.normalMap = null;                         // a cube face is flat
  });
}

/** One stone: a box of the given size at (x, y, z), its vertices coloured, lighter on top and darker underneath. */
export function stone(sx, sy, sz, colour, x, y, z) {
  const g = new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z), n = g.attributes.normal, c = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) {
    const k = 1 + 0.16 * Math.max(0, n.getY(i)) - 0.22 * Math.max(0, -n.getY(i));
    c[i * 3] = colour.r * k; c[i * 3 + 1] = colour.g * k; c[i * 3 + 2] = colour.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  return g;
}

/** The castle (VOXEL_UC.md UC-V3 step 1): the wall's own block (look.js wallStoneGeometry + its coping), stacked at a little over half
 *  size - four towers, a curtain with a gate toward +z and a keep. 1.9 across and about 1.67 tall, centred, as the model it replaces
 *  was (render/units.js sizes itself from it). */
export function voxelCastle() {
  const u = 1.9 / 4, h = 0.42, y0 = -0.835, W = 0.9, H = 0.8, parts = [];
  const block = [wallStoneGeometry(W, H), wallCapGeometry(W, H)];
  const put = (i, k, j, dim = 1) => {
    for (const g of block) {
      const b = (g.index ? g.toNonIndexed() : g.clone()).scale(u / W * 0.98, h / H, u / W * 0.98).translate((i - 1.5) * u, y0 + j * h, (k - 1.5) * u);
      for (const k of Object.keys(b.attributes)) if (!['position', 'normal', 'color'].includes(k)) b.deleteAttribute(k);
      if (dim !== 1) { const c = b.attributes.color; for (let n = 0; n < c.count; n++) c.setXYZ(n, c.getX(n) * dim, c.getY(n) * dim, c.getZ(n) * dim); }
      parts.push(b);
    }
  };
  for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) {
    const corner = (i === 0 || i === 3) && (k === 0 || k === 3), edge = i === 0 || i === 3 || k === 0 || k === 3;
    const height = corner ? 3 : edge ? 1 : 4;                                  // towers, curtain, keep
    for (let j = 0; j < height; j++) put(i, k, j, k === 3 && !corner && edge ? 0.3 : 1);   // the gate: dark
  }
  // red stepped roofs on the towers and the keep
  const red = new THREE.Color(0xd8483a), roof = (x, z, w, j) => [[w, 0], [w * 0.68, 1], [w * 0.36, 2]].forEach(([s, n]) =>
    parts.push(stone(s, 0.11, s, red, x, y0 + j * h + 0.055 + n * 0.11, z).toNonIndexed()));
  for (const x of [-1.5 * u, 1.5 * u]) for (const z of [-1.5 * u, 1.5 * u]) roof(x, z, u * 1.05, 3);
  roof(0, 0, u * 2.05, 4);
  const g = mergeGeometries(parts, false);
  if (!g) throw new Error('voxel.js: the castle blocks would not merge');
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, color: new THREE.Color(1.35, 1.28, 1.15), roughness: 0.9, metalness: 0 }));
  mesh.castShadow = true; mesh.receiveShadow = true;
  return new THREE.Group().add(mesh);
}

/** The cannon (POLISH_UC.md UC-PL4): a ship's gun in blocks - long iron barrel with two brass bands and a dark mouth, on a wooden
 *  carriage with four wheels. The voxelized model read from above as a black lump with no barrel. Muzzle toward -x, about
 *  1.9 across, centred on x and z (render/units.js turns it to aim). */
export function voxelCannon() {
  const iron = new THREE.Color(0x6b7585), brass = new THREE.Color(0xffc53d), wood = new THREE.Color(0xb06a32),
    rim = new THREE.Color(0x3a2616), mouth = new THREE.Color(0x0b0807);
  const parts = [], put = (sx, sy, sz, col, x, y, z) => parts.push(stone(sx, sy, sz, col, x, y, z));
  for (const z of [-0.44, 0.44]) {
    put(1.2, 0.3, 0.16, wood, 0.22, 0.42, z * 0.82);                              // the carriage's two cheeks, stepped
    put(0.62, 0.22, 0.16, wood, 0.44, 0.68, z * 0.82);
    for (const x of [-0.22, 0.66]) { put(0.46, 0.46, 0.16, rim, x, 0.23, z * 1.18); put(0.16, 0.16, 0.06, brass, x, 0.23, z * 1.4); }
  }
  put(0.5, 0.16, 0.6, wood, 0.55, 0.34, 0);                                       // the bed
  put(1.25, 0.46, 0.46, iron, 0.02, 0.74, 0);                                     // breech and barrel
  put(0.55, 0.38, 0.38, iron, -0.66, 0.74, 0);
  for (const x of [-0.3, 0.42]) put(0.13, 0.52, 0.52, brass, x, 0.74, 0);
  put(0.16, 0.5, 0.5, brass, -0.9, 0.74, 0);                                      // the muzzle ring
  put(0.02, 0.24, 0.24, mouth, -0.99, 0.74, 0);
  put(0.18, 0.24, 0.24, brass, 0.73, 0.74, 0);                                    // the cascabel
  const g = mergeGeometries(parts, false);
  if (!g) throw new Error('voxel.js: the cannon stones would not merge');
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 }));
  mesh.castShadow = true; mesh.receiveShadow = true;
  return new THREE.Group().add(mesh);
}
