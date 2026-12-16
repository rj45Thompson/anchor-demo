// voxel.js - VOXEL_UC.md UC-V1: every model as cubes, and the castle built of the walls' own stones.
import * as THREE from 'three/webgpu';
import { VoxGrid, ashlar } from './voxkit.js';

export const ROOF_FREE = 0x66788f;   // AUTHORED: the roofs of a castle no one holds, slate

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

/** The castle (POLISH_UC.md UC-PL23 step 1), authored on a 26-cell grid: four corner towers with corbelled heads and pointed roofs, a
 *  crenellated curtain, an arched gate with a portcullis toward +z and a taller keep with lit windows. Two meshes: the stone, and the
 *  roofs (named 'roof', white with their tile rows in the vertex colours: render/units.js gives them the owner's colour). 1.9 across,
 *  centred, as the model it replaces was (units.js sizes itself from it). */
export function voxelCastle() {
  const W = 26, body = new VoxGrid(W, 36, W), roofs = new VoxGrid(W, 36, W);
  const col = (h) => new THREE.Color(h);
  const stoneC = ashlar(col(0xc9bda6)), keepC = ashlar(col(0xd6cab1)), base = ashlar(col(0x8d8778), 2, 5), trim = col(0xe8ddc4);
  const dark = col(0x2b2730), iron = col(0x4b5160), lit = col(0xffc560), door = col(0x6b4326);
  const merlons = (x0, x1, y, z0, z1) => {
    for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
      const edgeX = z === z0 || z === z1 - 1, edgeZ = x === x0 || x === x1 - 1;
      if ((edgeX && ((x - x0) % 3) < 2) || (edgeZ && ((z - z0) % 3) < 2)) body.box(x, y, z, x + 1, y + 2, z + 1, trim);
    }
  };
  body.box(1, 0, 1, 25, 2, 25, base);                                               // plinth
  // the curtain: two cells thick round a court, a string course under its merlons
  body.box(4, 2, 2, 22, 10, 24, stoneC).box(6, 2, 4, 20, 10, 22, null);
  body.box(2, 2, 4, 24, 10, 22, stoneC).box(4, 2, 6, 22, 10, 20, null);
  body.box(6, 2, 4, 20, 10, 22, null);
  body.box(6, 2, 4, 20, 3, 22, base);
  for (let x = 7; x < 19; x++) if ((x - 7) % 3 < 2) { body.box(x, 10, 23, x + 1, 12, 24, trim); body.box(x, 10, 2, x + 1, 12, 3, trim); }
  for (let z = 7; z < 19; z++) if ((z - 7) % 3 < 2) { body.box(2, 10, z, 3, 12, z + 1, trim); body.box(23, 10, z, 24, 12, z + 1, trim); }
  // the gatehouse: a raised block proud of the front curtain, an arch cut through it, a door behind a portcullis
  body.box(8, 2, 21, 18, 13, 26, stoneC);
  merlons(8, 18, 13, 21, 26);
  body.box(10, 2, 23, 16, 8, 26, null).box(11, 8, 23, 15, 9, 26, null).box(12, 9, 23, 14, 10, 26, null);
  body.box(10, 2, 22, 16, 10, 23, door).box(10, 2, 23, 16, 3, 26, base);
  for (const x of [10, 12, 14]) body.box(x + (x === 14 ? 1 : 0), 3, 24, x + (x === 14 ? 2 : 1), x === 12 ? 10 : 8, 25, iron);
  body.box(10, 6, 24, 16, 7, 25, iron);
  // the four towers
  for (const tx of [0, 19]) for (const tz of [0, 19]) {
    body.box(tx, 0, tz, tx + 7, 2, tz + 7, base);
    body.box(tx, 2, tz + 1, tx + 7, 12, tz + 6, stoneC).box(tx + 1, 2, tz, tx + 6, 12, tz + 7, stoneC);
    body.box(tx, 12, tz, tx + 7, 14, tz + 7, trim);
    const fz = tz ? tz + 6 : tz, fx = tx ? tx + 6 : tx;
    body.box(tx + 3, 6, fz, tx + 4, 10, fz + 1, dark).box(fx, 6, tz + 3, fx + 1, 10, tz + 4, dark);
    [[0, 7], [1, 5], [2, 3], [3, 1]].forEach(([i], n) => roofs.box(tx + i, 14 + n * 2, tz + i, tx + 7 - i, 16 + n * 2, tz + 7 - i,
      (x, y) => (y & 1 ? col(0xffffff) : col(0xc8c8c8))));
  }
  // the keep
  body.box(8, 2, 7, 18, 17, 17, keepC);
  body.box(7, 16, 6, 19, 18, 18, trim);
  for (const x of [10, 14]) { body.box(x, 12, 16, x + 2, 15, 17, lit); body.box(x, 12, 7, x + 2, 15, 8, dark); }
  for (const z of [9, 13]) { body.box(8, 11, z, 9, 14, z + 2, lit); body.box(17, 11, z, 18, 14, z + 2, lit); }
  [18, 20, 22, 23, 24, 25, 26].slice(0, 6).forEach((y, i, ys) => roofs.box(7 + i, y, 6 + i, 19 - i, [20, 22, 23, 24, 25, 26][i], 18 - i, (x, y) => (y & 1 ? col(0xffffff) : col(0xc8c8c8))));
  for (const [x, y, z] of [[3, 22, 3], [22, 22, 3], [3, 22, 22], [22, 22, 22]]) body.box(x, y, z, x + 1, y + 2, z + 1, lit);   // gilded finials
  const s = 1.9 / W, group = new THREE.Group();
  const add = (grid, name, colour) => {
    const mesh = new THREE.Mesh(grid.geometry(s, -0.835), new THREE.MeshStandardMaterial({ vertexColors: true, color: colour, roughness: 0.9, metalness: 0 }));
    mesh.name = name; mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
  };
  add(body, 'stone', new THREE.Color(1, 1, 1));
  add(roofs, 'roof', new THREE.Color(ROOF_FREE));
  return group;
}

/** A rock (POLISH_UC.md UC-PL24 step 3): a few big boulders of cubes, lighter on their shoulders, moss on their tops. `large` adds a
 *  third boulder. Indexed, with vertex colours (render/models.js parts() bakes it). */
export function voxelRock(large) {
  const g = new VoxGrid(12, 9, 12), col = (h) => new THREE.Color(h), lo = col(0x8b8478), hi = col(0xa79f90), moss = col(0x6f9a3c);
  const boulder = (x, z, w, h, d) => {
    g.box(x + 1, 0, z, x + w - 1, h, z + d, lo).box(x, 0, z + 1, x + w, h - 1, z + d - 1, lo);
    g.box(x + 1, h - 1, z + 1, x + w - 1, h, z + d - 1, hi).box(x + 2, h, z + 2, x + w - 2, h + 1, z + d - 2, hi);
    g.box(x + 1, h - 1, z + d - 3, x + 3, h, z + d - 1, moss).box(x + 2, h, z + 2, x + 4, h + 1, z + 3, moss);   // moss in two uneven patches
  };
  boulder(1, 2, 7, large ? 6 : 4, 7); boulder(6, 5, 6, 3, 6);
  if (large) boulder(6, 0, 5, 4, 5);
  const geo = g.geometry(0.1);
  geo.setIndex([...Array(geo.attributes.position.count).keys()]);
  return new THREE.Group().add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 })));
}

/** The scenery in cubes (POLISH_UC.md UC-PL25): a tree, a bush, two houses and a lighthouse, each one indexed mesh with vertex
 *  colours, as render/models.js parts() bakes them (parts() sizes and places them, so only the proportions are here). */
export function voxelProp(kind) {
  const col = (h) => new THREE.Color(h);
  const leaves = [col(0x35702f), col(0x4c9238), col(0x72b142)], trunk = col(0x6e4529);
  let g;
  const clump = (x0, y0, z0, x1, y1, z1, c) => { g.box(x0 + 1, y0, z0, x1 - 1, y1, z1, c).box(x0, y0, z0 + 1, x1, y1, z1 - 1, c); };
  if (kind === 'oak') {
    g = new VoxGrid(13, 17, 13);
    g.box(5, 0, 5, 8, 7, 8, trunk);
    clump(1, 5, 1, 12, 9, 12, leaves[0]); clump(0, 7, 3, 8, 11, 11, leaves[1]); clump(5, 8, 1, 13, 12, 9, leaves[1]);
    clump(2, 11, 2, 11, 15, 11, leaves[2]); clump(4, 15, 4, 9, 17, 9, leaves[2]);
  } else if (kind === 'bush') {
    g = new VoxGrid(9, 6, 9);
    clump(0, 0, 0, 9, 3, 9, leaves[0]); clump(1, 2, 1, 7, 5, 7, leaves[1]); clump(3, 4, 3, 7, 6, 7, leaves[2]);
  } else if (kind === 'houseA' || kind === 'houseB') {
    const a = kind === 'houseA', w = a ? 12 : 10, h = a ? 7 : 10, d = 10;
    g = new VoxGrid(w + 2, h + 8, d + 2);
    const plaster = col(a ? 0xeadfc4 : 0xd9e0d6), beam = col(0x5b3a22), glass = col(0xffc560);
    const tile = a ? [col(0xb5452f), col(0xd35f3f)] : [col(0x3f5f7a), col(0x5a7f9b)];
    g.box(1, 0, 1, w + 1, 1, d + 1, col(0x8d8778)).box(1, 1, 1, w + 1, h, d + 1, plaster);
    for (const x of [1, w]) for (const z of [1, d]) g.box(x, 1, z, x + 1, h, z + 1, beam);
    g.box(1, h - 1, 1, w + 1, h, d + 1, beam);
    g.box(w / 2, 1, d, w / 2 + 2, 5, d + 1, beam);                                   // the door
    for (const y of a ? [3] : [3, 7]) for (const x of [3, w - 2]) g.box(x, y, d, x + 1, y + 2, d + 1, glass).box(x, y, 1, x + 1, y + 2, 2, glass);
    for (let i = 0; i * 2 < d + 2 && i < 7; i++) g.box(0, h + i, i, w + 2, h + i + 1, d + 2 - i, tile[i & 1]);
    g.box(w - 2, h, 3, w, h + 7, 5, col(0x9f9686));                                  // the chimney
  } else if (kind === 'tower') {
    g = new VoxGrid(13, 34, 13);
    const stoneC = ashlar(col(0xc9bda6)), red = [col(0xb5452f), col(0xd35f3f)], trim = col(0xe8ddc4);
    const shaft = (i, y0, y1, c) => { g.box(i + 1, y0, i, 12 - i, y1, 13 - i, c).box(i, y0, i + 1, 13 - i, y1, 12 - i, c); };
    shaft(0, 0, 4, ashlar(col(0x8d8778), 2, 5)); shaft(1, 4, 14, stoneC); shaft(2, 14, 23, stoneC);
    g.box(6, 4, 11, 7, 8, 12, col(0x2b2730)).box(6, 16, 10, 7, 19, 11, col(0x2b2730));
    g.box(0, 23, 0, 13, 25, 13, trim);
    g.box(3, 25, 3, 10, 29, 10, col(0xffc560));
    for (const x of [3, 9]) for (const z of [3, 9]) g.box(x, 25, z, x + 1, 29, z + 1, trunk);
    for (let i = 0; i < 5; i++) g.box(1 + i, 29 + i, 1 + i, 12 - i, 30 + i, 12 - i, red[i & 1]);
  } else throw new Error('voxel.js: there is no prop "' + kind + '"');
  const geo = g.geometry(0.1);
  geo.setIndex([...Array(geo.attributes.position.count).keys()]);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }));
  mesh.castShadow = true; mesh.receiveShadow = true;
  return new THREE.Group().add(mesh);
}

/** The cannon (POLISH_UC.md UC-PL4, UC-PL23): a ship's gun on the castle's own cube size - a stepped iron barrel with brass bands and a
 *  dark mouth, on a wooden carriage with four round wheels. Muzzle toward -x, centred on x and z (render/units.js turns it to aim). */
export function voxelCannon() {
  const col = (h) => new THREE.Color(h);
  const iron = col(0x5d6778), ironHi = col(0x7b8798), brass = col(0xf2b632), wood = col(0xa5612d), woodHi = col(0xc07b3c),
    rim = col(0x3a2616), mouth = col(0x0b0807);
  const g = new VoxGrid(20, 12, 13);
  for (const [z, hub] of [[0, 0], [11, 12]]) for (const x of [7, 14]) {           // four wheels: a cross of cells, a brass hub
    g.box(x, 1, z, x + 5, 4, z + 2, rim).box(x + 1, 0, z, x + 4, 5, z + 2, rim);
    g.box(x + 2, 2, hub, x + 3, 3, hub + 1, brass);
  }
  g.box(8, 2, 2, 19, 5, 4, wood).box(8, 2, 9, 19, 5, 11, wood);                    // cheeks, stepped up to the trunnions
  g.box(9, 5, 2, 16, 7, 4, woodHi).box(9, 5, 9, 16, 7, 11, woodHi);
  g.box(12, 2, 4, 18, 4, 9, wood);
  g.box(2, 6, 5, 18, 11, 8, iron).box(2, 7, 4, 18, 10, 9, iron);                   // the barrel: a cross section with its corners off
  g.box(2, 10, 5, 18, 11, 8, ironHi);
  g.box(9, 5, 4, 18, 12, 9, iron).box(9, 6, 3, 18, 11, 10, iron).box(9, 11, 4, 18, 12, 9, ironHi);
  for (const x of [8, 15]) g.box(x, 5, 4, x + 1, 12, 9, brass).box(x, 6, 3, x + 1, 11, 10, brass);
  g.box(0, 5, 4, 2, 12, 9, iron).box(0, 6, 3, 2, 11, 10, iron);                    // the muzzle's swell, a brass band behind it
  g.box(2, 6, 4, 3, 11, 9, brass);
  g.box(0, 7, 5, 1, 10, 8, mouth);
  g.box(18, 7, 5, 20, 10, 8, brass);                                               // the cascabel
  const mesh = new THREE.Mesh(g.geometry(0.1), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.12 }));
  mesh.castShadow = true; mesh.receiveShadow = true;
  return new THREE.Group().add(mesh);
}
