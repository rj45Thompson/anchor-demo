// VOXEL builder: small coloured cubes merged into ONE mesh with ambient shade per corner and slightly uneven colours (the look of volley's models).
//   const v = new Vox(); v.box(0,0,0, 15,10,15, 0xc98a4a); v.set(3,4,15, 0x6a3f1c); v.text(['..##','.##.'], { '#': 0x888888 }, x, y, z);   // text layers: one string array per y slice (top to bottom of z rows)
//   const geo = v.geometry({ size: 0.125, jitter: 0.05, seed: 3 });  const mesh = new THREE.Mesh(geo, voxelMaterial());
// Pure maths (geometry arrays) so it can be tested in node: voxelArrays() returns { position, normal, color, index }.
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
// for each face: the four corners (in cube space 0/1) in winding order, plus the two in-plane axes used for the AO lookups
const FACES = [
  { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], u: [0, 0, -1], v: [0, 1, 0] },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], u: [1, 0, 0], v: [0, 0, -1] },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], u: [1, 0, 0], v: [0, 0, 1] },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], u: [1, 0, 0], v: [0, 1, 0] },
  { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], u: [-1, 0, 0], v: [0, 1, 0] },
];
const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
export class Vox {
  constructor() { this.m = new Map(); }
  key(x, y, z) { return x + ',' + y + ',' + z; }
  set(x, y, z, c) { this.m.set(this.key(x, y, z), c); return this; }
  has(x, y, z) { return this.m.has(this.key(x, y, z)); }
  clear(x, y, z) { this.m.delete(this.key(x, y, z)); return this; }
  box(x0, y0, z0, x1, y1, z1, c) { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) this.set(x, y, z, typeof c === 'function' ? c(x, y, z) : c); return this; }
  hollow(x0, y0, z0, x1, y1, z1, c) { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) if (x === x0 || x === x1 || y === y0 || y === y1 || z === z0 || z === z1) this.set(x, y, z, c); return this; }
  /** text layers: layers[y] is an array of rows (z), each row a string (x); palette maps a character to a colour ('.' and ' ' are empty) */
  text(layers, palette, ox = 0, oy = 0, oz = 0) { layers.forEach((rows, y) => rows.forEach((row, z) => [...row].forEach((ch, x) => { if (palette[ch] !== undefined) this.set(ox + x, oy + y, oz + z, palette[ch]); }))); return this; }
  get count() { return this.m.size; }
  bounds() { let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const k of this.m.keys()) { const p = k.split(',').map(Number); for (let i = 0; i < 3; i++) { a[i] = Math.min(a[i], p[i]); b[i] = Math.max(b[i], p[i]); } } return { min: a, max: b }; }
  /** merged geometry arrays; only faces with an empty neighbour are made; AO per corner: 0..3 occluders -> 1, .84, .68, .52 */
  arrays({ size = 0.125, jitter = 0.05, seed = 1, center = 'bottom' } = {}) {
    const r = rng(seed * 7919 + 13), pos = [], nor = [], col = [], idx = [], AO = [1, 0.84, 0.68, 0.52], b = this.bounds();
    const ox = center ? -(b.min[0] + b.max[0] + 1) / 2 : 0, oy = center === 'bottom' ? -b.min[1] : center ? -(b.min[1] + b.max[1] + 1) / 2 : 0, oz = center ? -(b.min[2] + b.max[2] + 1) / 2 : 0;
    for (const [k, c] of this.m) {
      const [x, y, z] = k.split(',').map(Number); const j = 1 + (r() - 0.5) * 2 * jitter, cr = ((c >> 16) & 255) / 255 * j, cg = ((c >> 8) & 255) / 255 * j, cb = (c & 255) / 255 * j;
      for (const F of FACES) {
        if (this.has(x + F.n[0], y + F.n[1], z + F.n[2])) continue; const base = pos.length / 3;
        for (const q of F.c) {
          // the corner sits on the +/- side of each in-plane axis: look at the two side cells and the diagonal cell one step out along the normal
          const su = (q[0] * 2 - 1) * Math.abs(F.u[0]) + (q[1] * 2 - 1) * Math.abs(F.u[1]) + (q[2] * 2 - 1) * Math.abs(F.u[2]), sv = (q[0] * 2 - 1) * Math.abs(F.v[0]) + (q[1] * 2 - 1) * Math.abs(F.v[1]) + (q[2] * 2 - 1) * Math.abs(F.v[2]);
          const ax = (a, s) => [Math.abs(a[0]) * s, Math.abs(a[1]) * s, Math.abs(a[2]) * s];
          const du = ax(F.u, su), dv = ax(F.v, sv), px = x + F.n[0], py = y + F.n[1], pz = z + F.n[2];
          const s1 = this.has(px + du[0], py + du[1], pz + du[2]), s2 = this.has(px + dv[0], py + dv[1], pz + dv[2]), cc = this.has(px + du[0] + dv[0], py + du[1] + dv[1], pz + du[2] + dv[2]);
          const o = s1 && s2 ? 3 : (s1 ? 1 : 0) + (s2 ? 1 : 0) + (cc ? 1 : 0), a = AO[o];
          pos.push((x + q[0] + ox) * size, (y + q[1] + oy) * size, (z + q[2] + oz) * size); nor.push(...F.n); col.push(cr * a, cg * a, cb * a);
        }
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    return { position: pos, normal: nor, color: col, index: idx };
  }
  geometry(THREE, opts) { const a = this.arrays(opts), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a.position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(a.normal, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(a.color, 3)); g.setIndex(a.index); g.computeBoundingSphere(); return g; }
}
export const voxelMaterial = (THREE, o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
