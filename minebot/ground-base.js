// The ground of the big rock: a height field of blocks cut into pieces (what is behind the camera is not drawn), coloured by place, with stones, small
// crystals and the four landmarks on it. Where anybody walks or fights the ground is flat; the hills and craters lie between and around.
import * as THREE from 'three';
import {Vox} from '../kit/voxel.js';
import {BASE} from './game.js';
import {BOUNDS, LEVELS} from './base.js';
import {hash, freighter, spires, geodes, rift} from './models-base.js';

export const U = 0.0185, C = 0.4;
export const X = (x) => (x - 320) * U, Z = (y) => (y - 200) * U;
const sm = (t) => t * t * (3 - 2 * t);
const noise = (x, z, s) => { const ix = Math.floor(x), iz = Math.floor(z), fx = sm(x - ix), fz = sm(z - iz), a = hash(ix, iz, s), b = hash(ix + 1, iz, s), c = hash(ix, iz + 1, s), d = hash(ix + 1, iz + 1, s); return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz; };
const mix = (a, b, t) => { const f = (s) => { const p = (a >> s) & 255, q = (b >> s) & 255; return Math.round(p + (q - p) * t) << s; }; return f(16) | f(8) | f(0); };
export const LOOK = [
  {base: [0x6a3c40, 0x8a5640, 0xa87048], dark: 0x3a2234, fog: 0x2a2250, fogD: 0.019, sun: 2.5, bg: 1, zones: {silver: [0x6d7a94, 0x8c9bb4], geode: [0x3f6a66, 0x5b8a7c], wreck: [0x57504a, 0x7a6e60], ruby: [0x35182c, 0x511f38], home: [0x92603f, 0xb07a4c]}},
  {base: [0x2f3c5e, 0x43557c, 0x5a6f96], dark: 0x1a2140, fog: 0x141c3c, fogD: 0.026, sun: 1.3, bg: 0.6, zones: {silver: [0x74839f, 0x98a9c4], geode: [0x2f6a70, 0x47908e], wreck: [0x4a4a58, 0x666678], ruby: [0x3a1632, 0x5a2042], home: [0x4d6088, 0x6379a2]}},
];
const X0 = X(BOUNDS.x0) - 5, X1 = X(BOUNDS.x1) + 5, Z0 = Z(BOUNDS.y0) - 13, Z1 = Z(BOUNDS.y1) + 3.5;
const groundMat = new THREE.MeshLambertMaterial({vertexColors: true});

export function makeGround(li, {solid, lit, glow}) {
  const g = new THREE.Group(), LL = LEVELS[li], P = LOOK[li], NX = Math.ceil((X1 - X0) / C), NZ = Math.ceil((Z1 - Z0) / C), H = new Float32Array((NX + 2) * (NZ + 2)), I = (i, j) => (j + 1) * (NX + 2) + i + 1;
  const zs = Object.entries(LL.zones).map(([k, z]) => ({k, x: X(z.x), z: Z(z.y), r: z.r * U})), xa = X(BOUNDS.x0), xb = X(BOUNDS.x1), za = Z(BOUNDS.y0), zb = Z(BOUNDS.y1), bx = X(BASE.x), bz = Z(BASE.y);
  const near = (x, z) => { let m = 9, b = null; for (const q of zs) if (q.k !== 'home') { const d = Math.hypot(x - q.x, z - q.z) / q.r; if (d < m) { m = d; b = q; } } return [m, b]; };
  // how far a point lies from where anybody walks: the field round the base, the lines to each place, the places themselves
  const calm = (x, z) => { let d = Math.hypot(x - bx, z - bz) - 11.6; for (const q of zs) { if (q.k === 'home') continue; const dx = q.x - bx, dz = q.z - bz, t = Math.max(0, Math.min(1, ((x - bx) * dx + (z - bz) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(x - bx - dx * t, z - bz - dz * t) - 1.4, Math.hypot(x - q.x, z - q.z) - q.r * 1.12 - 0.3); } return d; };
  for (let j = -1; j <= NZ; j++) for (let i = -1; i <= NX; i++) {
    const x = X0 + (i + 0.5) * C, z = Z0 + (j + 0.5) * C, out = Math.max(xa - x, x - xb, za - z, z - zb), c = calm(x, z); let h = 0;
    if (c > 0) h = Math.min(1, c / 2.4) * (noise(x * 0.3, z * 0.3, 3 + li) * 3.2 - 0.7 + noise(x * 0.8, z * 0.8, 4) * 1.1);
    if (out > -1) h += Math.max(0, Math.min(1, (out + 1) / 5)) * (2 + noise(x * 0.16, z * 0.16, 9) * 7) + Math.max(0, za - z - 3) * 0.55;
    if (z > zb - 1.5) h = Math.min(h, 1);
    for (const [cx, cz, cr] of [[-13, -8.5, 1.9], [6.5, 6.4, 2.1], [16, -9.5, 2.6], [-5, 9, 1.8], [-1, -12, 2.4]]) { const d = Math.hypot(x - cx, z - cz) / cr; if (d < 1.35 && c > 0.2) h = d < 0.9 ? -2.4 * (1 - d * d * 0.8) : h + 1.2; }
    H[I(i, j)] = Math.round(Math.max(-3, h)) * C * 0.75;
  }
  const CX = 4, CZ = 3, colr = new THREE.Color(), sideC = new THREE.Color();
  for (let cj = 0; cj < CZ; cj++) for (let ci = 0; ci < CX; ci++) {
    const i0 = Math.floor(ci * NX / CX), i1 = Math.floor((ci + 1) * NX / CX), j0 = Math.floor(cj * NZ / CZ), j1 = Math.floor((cj + 1) * NZ / CZ), pos = [], nor = [], cl = [], idx = [];
    const quad = (a, b, c2, d, n, cs) => { const k = pos.length / 3; pos.push(...a, ...b, ...c2, ...d); for (let q = 0; q < 4; q++) { nor.push(...n); cl.push(cs[q].r, cs[q].g, cs[q].b); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      const x = X0 + i * C, z = Z0 + j * C, h = H[I(i, j)], mx = x + C / 2, mz = z + C / 2, [dn, q] = near(mx, mz), n1 = noise(mx * 0.42, mz * 0.42, 2) * 0.75 + noise(mx * 1.3, mz * 1.3, 6) * 0.35, hd = Math.hypot(mx - bx, mz - bz);
      let c = P.base[Math.min(2, Math.floor(n1 * 2.6))];
      if (hd < 6.2) c = mix(c, P.zones.home[n1 > 0.5 ? 1 : 0], Math.min(1, (6.2 - hd) / 1.6));
      if (q && dn < 1.5) c = mix(c, P.zones[q.k][n1 > 0.52 ? 1 : 0], Math.min(1, (1.5 - dn) / 0.45));
      if (hd < 3.15 && Math.abs(h) < 0.01) {   // the plates round the dome, with a lighter seam between the four sides
        c = hd > 2.95 || (hd > 1.28 && hd < 1.5) ? 0x6d7ba0 : (i + j) % 2 ? 0x414c6c : 0x4a567a; if (hd < 1.28) c = 0x2f3857;
        if (Math.abs(Math.abs(mx - bx) - Math.abs(mz - bz)) < 0.32 && hd > 1.5 && hd < 2.95) c = 0x59658a;
      }
      colr.setHex(c).multiplyScalar(0.94 + hash(i, j, 8) * 0.12);
      const oc = (a, b, e) => { let o = 0; for (const [di, dj] of [a, b, e]) if (H[I(i + di, j + dj)] > h + 0.01) o++; return colr.clone().multiplyScalar([1, 0.8, 0.66, 0.55][o]); };
      quad([x, h, z + C], [x + C, h, z + C], [x + C, h, z], [x, h, z], [0, 1, 0], [oc([-1, 0], [0, 1], [-1, 1]), oc([1, 0], [0, 1], [1, 1]), oc([1, 0], [0, -1], [1, -1]), oc([-1, 0], [0, -1], [-1, -1])]);
      sideC.setHex(mix(c, P.dark, 0.55)); const lo = sideC.clone().multiplyScalar(0.7), sc = sideC.clone();
      const sd = (h2, a, b, n) => { if (h2 < h - 0.01) quad([a[0], h2, a[1]], [b[0], h2, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], n, [lo, lo, sc, sc]); };
      sd(H[I(i, j + 1)], [x, z + C], [x + C, z + C], [0, 0, 1]); sd(H[I(i + 1, j)], [x + C, z + C], [x + C, z], [1, 0, 0]); sd(H[I(i - 1, j)], [x, z], [x, z + C], [-1, 0, 0]);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); geo.setIndex(idx);
    const m = new THREE.Mesh(geo, groundMat); m.receiveShadow = true; m.matrixAutoUpdate = false; g.add(m);
  }
  // stones and small crystals over the whole map: no walk without something beside it. One pair of draws per quarter of the map
  const zoneCol = {silver: [0xb9c8e0, 0x8fa2c0], geode: [0x3a4a46, 0x2a9c8a], wreck: [0x7a7068, 0x5a504a], ruby: [0x35203a, 0x4a2a44]}, gem = {silver: 0xe9f6ff, geode: 0x4df0d0, wreck: 0xffb347, ruby: 0xff2a50, home: 0xffb030};
  for (let half = 0; half < 4; half++) {
    const st = new Vox(), cr = new Vox();
    for (let i = half; i < 520; i += 4) {
      const x = xa + ((half & 1 ? 0.5 : 0) + hash(i, 31) * 0.5) * (xb - xa), z = za + ((half & 2 ? 0.5 : 0) + hash(i, 32) * 0.5) * (zb - za), hd = Math.hypot(x - bx, z - bz); if (hd < 4.3) continue;
      const [dn, q] = near(x, z), k = q && dn < 1.35 ? q.k : 'home', h = H[I(Math.floor((x - X0) / C), Math.floor((z - Z0) / C))], u = 0.1, y0 = Math.round(h / u), px = Math.round(x / u), pz = Math.round(z / u);
      if (hash(i, 35) > 0.72) { const hh = 3 + (hash(i, 36) * 6 | 0); for (let y = 0; y < hh; y++) { const ww = y < hh * 0.55 ? 1 : 0; cr.box(px, y0 + y, pz, px + ww, y0 + y, pz + ww, gem[k]); } }
      else { const s = 1 + (hash(i, 33) * (hd > 10 ? 4 : 2) | 0), cc = (zoneCol[k] || [0x7a5a6a, 0x946a5a])[i % 2]; st.box(px, y0, pz, px + s, y0 + Math.max(0, s - 1), pz + s, li ? mix(cc, 0x3a4a78, 0.4) : cc); }
    }
    const a = solid(st, 0.1, 21, 0.09), b = lit(cr, 0.1, 22);
    a.castShadow = false; for (const m of [a, b]) { m.matrixAutoUpdate = false; g.add(m); }
  }
  /* the places */
  const put = (k, [v, L], size, dx, dz, ry = 0) => { const z = LL.zones[k]; if (!z) return; const q = new THREE.Group(); q.add(solid(v, size, 9, 0.05), lit(L, size, 9)); q.position.set(X(z.x) + dx, -0.02, Z(z.y) + dz); q.rotation.y = ry; g.add(q); };
  put('wreck', freighter(), 0.105, 0.4, -1.5, 0.12); put('silver', spires(), 0.095, 0, -1.7); put('geode', geodes(), 0.095, 0, -1.2); put('ruby', rift(), 0.1, 0, 0);
  for (const [k, c, s, o] of [['ruby', 0xff2040, 7, 0.42], ['geode', 0x30e0c0, 4.5, 0.24], ['wreck', 0x40e8ff, 3, 0.24], ['silver', 0xcfe4ff, 4.5, 0.24]]) { const z = LL.zones[k]; if (z) glow(X(z.x), 1.1, Z(z.y) - 1.6, c, s, o, g); }
  return g;
}
