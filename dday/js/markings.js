// National markings on the modelled aircraft, projected onto their skins. German aircraft carry the straight cross on wings and
// fuselage only; nothing is ever painted on a tail fin.
import * as THREE from 'three';
import {DecalGeometry} from 'three/addons/geometries/DecalGeometry.js';

function texture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const star = () => texture(512, 256, (g) => {
  g.fillStyle = '#1b2c57';
  g.fillRect(8, 70, 496, 116);
  g.beginPath(); g.arc(256, 128, 124, 0, 7); g.fill();
  g.fillStyle = '#e6e3d6';
  g.fillRect(24, 88, 130, 80); g.fillRect(358, 88, 130, 80);
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? 45 : 116; g.lineTo(256 + Math.sin(a) * r, 128 - Math.cos(a) * r); }
  g.fill();
});
const cross = () => texture(256, 256, (g) => {
  const bar = (w, l, color) => { g.fillStyle = color; g.fillRect(128 - l / 2, 128 - w / 2, l, w); g.fillRect(128 - w / 2, 128 - l / 2, w, l); };
  bar(104, 244, '#e6e3d6'); bar(56, 232, '#121314');
});
const roundel = () => texture(256, 256, (g) => {
  for (const [r, c] of [[124, '#23386e'], [84, '#e6e3d6'], [42, '#a8322b']]) { g.fillStyle = c; g.beginPath(); g.arc(128, 128, r, 0, 7); g.fill(); }
});
const stripes = () => texture(512, 64, (g) => {
  for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#e6e3d6' : '#141517'; g.fillRect(i * 512 / 5, 0, 512 / 5 + 1, 64); }
});

const TOP = new THREE.Euler(-Math.PI / 2, 0, 0), BOTTOM = new THREE.Euler(Math.PI / 2, 0, 0);
const SIDE = {1: new THREE.Euler(0, Math.PI / 2, 0), '-1': new THREE.Euler(0, -Math.PI / 2, 0)};

// Parts of one mesh, by where its triangles are in the world. The rays and the decals below only ever concern a thin strip or a small box of the aeroplane, and went through all of it
// every time: 17 of the 27 s before START. A part keeps the triangles' own order and the mesh's own numbers, so the marks come out the same to the last bit (tests/markings.py).
function makeParts(skin) {
  const g = skin.geometry, pos = g.attributes.position, n = g.index ? g.index.count : pos.count, at = (i) => (g.index ? g.index.getX(i) : i);
  const W = new Float64Array(pos.count * 3), v = new THREE.Vector3(), box = new Float64Array(n * 2);   // six numbers a triangle: low x y z, high x y z
  for (let i = 0; i < pos.count; i++) v.fromBufferAttribute(pos, i).applyMatrix4(skin.matrixWorld).toArray(W, i * 3);
  for (let i = 0; i + 2 < n; i += 3) for (let k = 0; k < 3; k++) {
    const a = W[at(i) * 3 + k], b = W[at(i + 1) * 3 + k], c = W[at(i + 2) * 3 + k];
    box[i * 2 + k] = Math.min(a, b, c); box[i * 2 + 3 + k] = Math.max(a, b, c);
  }
  if (!g.boundingSphere) g.computeBoundingSphere();
  // the triangles that reach into the box lo..hi (null: no limit that way), as a mesh in the same place
  return (lo, hi) => {
    const keep = [], e = 1e-3;
    for (let i = 0; i + 2 < n; i += 3) {
      let ok = true;
      for (let k = 0; k < 3 && ok; k++) ok = (hi[k] === null || box[i * 2 + k] <= hi[k] + e) && (lo[k] === null || box[i * 2 + 3 + k] >= lo[k] - e);
      if (ok) keep.push(at(i), at(i + 1), at(i + 2));
    }
    const geo = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(g.attributes)) geo.setAttribute(k, a);
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1)); geo.boundingSphere = g.boundingSphere;
    const m = new THREE.Mesh(geo, skin.material); m.matrixAutoUpdate = false; m.matrixWorld.copy(skin.matrixWorld);
    return m;
  };
}

// root: the aircraft in its flying frame (nose -z, span on x, metres). Adds the decals to it.
export function paintMarkings(kind, root, span) {
  root.updateMatrixWorld(true);
  const meshes = [];
  root.traverse((n) => { if (n.isMesh) meshes.push(n); });
  const skin = meshes[0], box = new THREE.Box3().setFromObject(root), ray = new THREE.Raycaster();
  const part = makeParts(skin), cast = (from, dir, among) => { ray.set(from, dir); return ray.intersectObject(among, false)[0] || null; };
  const strip = (k, at) => { const l = [null, null, null]; l[k] = at; return part(l, l); };   // what a ray lying in the plane x (0) or z (2) = at can meet
  const down = new THREE.Vector3(0, -1, 0), up = new THREE.Vector3(0, 1, 0);
  // the middle of the wing's chord at a spanwise station, found by probing the skin
  const chord = (x, among) => {
    let lo = null, hi = null;
    for (let z = box.min.z; z <= box.max.z; z += span / 160) if (cast(new THREE.Vector3(x, box.max.y + 1, z), down, among)) { lo ??= z; hi = z; }
    return lo === null ? null : {z: (lo + hi) / 2, len: hi - lo};
  };
  const out = [];
  const put = (map, hit, rot, size) => {
    if (!hit) return;
    const mat = new THREE.MeshStandardMaterial({map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 0.62, metalness: 0.2});
    const reach = size.length() / 2, p = hit.point, near = part([p.x - reach, p.y - reach, p.z - reach], [p.x + reach, p.y + reach, p.z + reach]);
    // only on the skin that faces the brush: a star on top of the wing came out underneath as well, in pieces
    const g = new DecalGeometry(near, p, rot, size), nor = g.attributes.normal, to = new THREE.Vector3(0, 0, 1).applyEuler(rot), keep = [];
    for (let i = 0; i < nor.count; i += 3) if ((nor.getX(i) + nor.getX(i + 1) + nor.getX(i + 2)) * to.x + (nor.getY(i) + nor.getY(i + 1) + nor.getY(i + 2)) * to.y + (nor.getZ(i) + nor.getZ(i + 1) + nor.getZ(i + 2)) * to.z > 0.6) keep.push(i, i + 1, i + 2);
    g.setIndex(keep); out.push(new THREE.Mesh(g, mat));
  };
  const wing = (map, frac, side, above, w, h, rot) => {
    const x = side * span * frac, among = strip(0, x), c = chord(x, among);
    if (!c) return;
    const hit = cast(new THREE.Vector3(x, above ? box.max.y + 1 : box.min.y - 1, c.z), above ? down : up, among);
    put(map, hit, rot || (above ? TOP : BOTTOM), new THREE.Vector3(w(c), h(c), span * 0.035));
  };
  const flank = (map, w, h, at = 0.4) => {
    const z = box.min.z + (box.max.z - box.min.z) * 0.68, ys = [], among = strip(2, z);
    for (let y = box.min.y; y <= box.max.y; y += (box.max.y - box.min.y) / 60) {
      const hit = cast(new THREE.Vector3(span, y, z), new THREE.Vector3(-1, 0, 0), among);
      if (hit && hit.point.x > 0 && hit.point.x < span * 0.09 && hit.point.x > span * 0.025) ys.push(y);
    }
    if (!ys.length) return;
    const y = ys[Math.floor(ys.length * at)];
    for (const s of [1, -1]) put(map, cast(new THREE.Vector3(s * span, y, z), new THREE.Vector3(-s, 0, 0), among), SIDE[s], new THREE.Vector3(w, h, span * 0.06));
  };
  if (kind === 'bf109' || kind === 'fw190') {
    const map = cross();
    for (const side of [-1, 1]) for (const above of [true, false]) wing(map, 0.35, side, above, (c) => c.len * 0.5, (c) => c.len * 0.5);
    flank(map, span * 0.06, span * 0.06, 0.52);   // whole on the side: a taller one went round under the belly and broke into a crooked figure there
  } else if (kind !== 'spitfire') {   // the Spitfire's roundels are already in its paint
    const map = star(), k = (kind === 'b17' || kind === 'b24') ? 0.5 : 0.56;
    wing(map, 0.35, -1, true, (c) => c.len * k * 2, (c) => c.len * k);
    wing(map, 0.35, 1, false, (c) => c.len * k * 2, (c) => c.len * k);
    flank(map, span * ((kind === 'b17' || kind === 'b24') ? 0.11 : 0.16), span * ((kind === 'b17' || kind === 'b24') ? 0.055 : 0.08));
    if (kind === 'p47') {
      const band = stripes();
      for (const side of [-1, 1]) for (const above of [true, false]) wing(band, 0.215, side, above, () => span * 0.16, (c) => c.len * 1.15);
    }
  }
  if (out.length) root.add(...out);
  return out.length;
}
