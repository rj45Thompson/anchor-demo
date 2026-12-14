// voxel.js - VOXEL_UC.md UC-V1: every model as cubes, and the castle built of the walls' own stones.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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

/** The castle (UC-V1 step 3): the walls' stones, stacked - a keep, four corner towers, a curtain with battlements and a gate toward
 *  +z. 1.9 across and 1.67 tall, centred, as the model it replaces was (render/units.js and rise.js size themselves from it). */
export function voxelCastle(side, top) {
  const u = 1.9 / 12, parts = [], shades = [1, 0.9, 1.08, 0.95], y0 = -0.835, dark = new THREE.Color(0.06, 0.04, 0.03);
  const put = (i, j, k, col) => parts.push(stone(u * 0.94, u * 0.94, u * 0.94,
    col ?? side.clone().multiplyScalar(shades[(i * 7 + j * 3 + k * 5) & 3]), (i - 5.5) * u, y0 + (j + 0.5) * u, (k - 5.5) * u));
  for (let i = 0; i < 12; i++) for (let k = 0; k < 12; k++) {
    const tower = (i < 3 || i > 8) && (k < 3 || k > 8), wall = i === 0 || i === 11 || k === 0 || k === 11 || (tower && (i === 2 || i === 9 || k === 2 || k === 9));
    const keep = i >= 3 && i <= 8 && k >= 3 && k <= 8, keepWall = keep && (i === 3 || i === 8 || k === 3 || k === 8);
    put(i, 0, k, top.clone().multiplyScalar(0.55));
    const gate = k === 11 && i >= 5 && i <= 6;
    const h = tower ? 7 : wall ? 4 : 0;
    for (let j = 1; j <= h; j++) if (wall || j === h) put(i, j, k, gate && j <= 3 ? dark : undefined);
    if (tower && ((i + k) & 1) === 0) put(i, h + 1, k, top);
    else if (!tower && wall && ((i + k) & 1) === 0) put(i, h + 1, k, top);
    if (keep) {
      if (keepWall) for (let j = 1; j <= 8; j++) put(i, j, k, j === 6 && ((i + k) & 1) === 1 ? dark : undefined);
      put(i, 9, k, top);
    }
  }
  const g = mergeGeometries(parts, false);
  if (!g) throw new Error('voxel.js: the castle stones would not merge');
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }));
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
