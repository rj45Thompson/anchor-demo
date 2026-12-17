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

// root: the aircraft in its flying frame (nose -z, span on x, metres). Adds the decals to it.
export function paintMarkings(kind, root, span) {
  root.updateMatrixWorld(true);
  const meshes = [];
  root.traverse((n) => { if (n.isMesh) meshes.push(n); });
  const skin = meshes[0], box = new THREE.Box3().setFromObject(root), ray = new THREE.Raycaster();
  const cast = (from, dir) => { ray.set(from, dir); return ray.intersectObject(skin, false)[0] || null; };
  const down = new THREE.Vector3(0, -1, 0), up = new THREE.Vector3(0, 1, 0);
  // the middle of the wing's chord at a spanwise station, found by probing the skin
  const chord = (x) => {
    let lo = null, hi = null;
    for (let z = box.min.z; z <= box.max.z; z += span / 160) if (cast(new THREE.Vector3(x, box.max.y + 1, z), down)) { lo ??= z; hi = z; }
    return lo === null ? null : {z: (lo + hi) / 2, len: hi - lo};
  };
  const out = [];
  const put = (map, hit, rot, size) => {
    if (!hit) return;
    const mat = new THREE.MeshStandardMaterial({map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 0.62, metalness: 0.2});
    out.push(new THREE.Mesh(new DecalGeometry(skin, hit.point, rot, size), mat));
  };
  const wing = (map, frac, side, above, w, h, rot) => {
    const x = side * span * frac, c = chord(x);
    if (!c) return;
    const hit = cast(new THREE.Vector3(x, above ? box.max.y + 1 : box.min.y - 1, c.z), above ? down : up);
    put(map, hit, rot || (above ? TOP : BOTTOM), new THREE.Vector3(w(c), h(c), span * 0.035));
  };
  const flank = (map, w, h) => {
    const z = box.min.z + (box.max.z - box.min.z) * 0.68, ys = [];
    for (let y = box.min.y; y <= box.max.y; y += (box.max.y - box.min.y) / 60) {
      const hit = cast(new THREE.Vector3(span, y, z), new THREE.Vector3(-1, 0, 0));
      if (hit && hit.point.x > 0 && hit.point.x < span * 0.09 && hit.point.x > span * 0.025) ys.push(y);
    }
    if (!ys.length) return;
    const y = ys[Math.floor(ys.length * 0.4)];
    for (const s of [1, -1]) put(map, cast(new THREE.Vector3(s * span, y, z), new THREE.Vector3(-s, 0, 0)), SIDE[s], new THREE.Vector3(w, h, span * 0.06));
  };
  if (kind === 'bf109' || kind === 'fw190') {
    const map = cross();
    for (const side of [-1, 1]) for (const above of [true, false]) wing(map, 0.35, side, above, (c) => c.len * 0.5, (c) => c.len * 0.5);
    flank(map, span * 0.085, span * 0.085);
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
