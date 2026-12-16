// voxkit.js - POLISH_UC.md UC-PL23 step 2: models authored on a voxel grid. A VoxGrid is a box of cells, each empty or holding one
// colour; geometry() makes only the faces that can be seen, with the occlusion of each corner baked into its vertex colour (so
// corners stay dark on the low quality setting too) and faces turned down pulled cool, faces turned up pulled warm.
import * as THREE from 'three/webgpu';

const FACES = [   // normal, the two in-plane axes (u x v = normal)
  [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
  [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
];
const AO = [0.5, 0.68, 0.84, 1];                                  // AUTHORED: a corner's light with 3, 2, 1, 0 cubes over it

export class VoxGrid {
  constructor(nx, ny, nz) {
    this.nx = nx; this.ny = ny; this.nz = nz;
    this.cells = new Array(nx * ny * nz).fill(null);
  }
  at(x, y, z) { return x < 0 || y < 0 || z < 0 || x >= this.nx || y >= this.ny || z >= this.nz ? null : this.cells[(y * this.nz + z) * this.nx + x]; }
  /** Cells x0..x1-1, y0..y1-1, z0..z1-1 become colour (a THREE.Color, or f(x, y, z) giving one), or empty with null. */
  box(x0, y0, z0, x1, y1, z1, colour) {
    if (x0 < 0 || y0 < 0 || z0 < 0 || x1 > this.nx || y1 > this.ny || z1 > this.nz) throw new Error('voxkit.js: box ' + [x0, y0, z0, x1, y1, z1] + ' leaves the grid ' + [this.nx, this.ny, this.nz]);
    for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++)
      this.cells[(y * this.nz + z) * this.nx + x] = typeof colour === 'function' ? colour(x, y, z) : colour;
    return this;
  }
  /** The visible faces, cells of side s, centred on x and z, the grid's floor at y = y0. No faces on the floor's underside. */
  geometry(s, y0 = 0) {
    const P = [], N = [], C = [], solid = (x, y, z) => this.at(x, y, z) !== null;
    for (let y = 0; y < this.ny; y++) for (let z = 0; z < this.nz; z++) for (let x = 0; x < this.nx; x++) {
      const col = this.at(x, y, z);
      if (col === null) continue;
      for (const [n, u, v] of FACES) {
        if (solid(x + n[0], y + n[1], z + n[2]) || (y === 0 && n[1] < 0)) continue;
        const q = [], ao = [];
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const ox = x + n[0], oy = y + n[1], oz = z + n[2];
          const s1 = solid(ox + a * u[0], oy + a * u[1], oz + a * u[2]), s2 = solid(ox + b * v[0], oy + b * v[1], oz + b * v[2]);
          const c = solid(ox + a * u[0] + b * v[0], oy + a * u[1] + b * v[1], oz + a * u[2] + b * v[2]);
          ao.push(AO[s1 && s2 ? 0 : 3 - s1 - s2 - c]);
          q.push([0, 1, 2].map((i) => [x, y, z][i] + 0.5 + (n[i] + a * u[i] + b * v[i]) / 2));
        }
        const order = ao[0] + ao[2] >= ao[1] + ao[3] ? [0, 1, 2, 0, 2, 3] : [1, 2, 3, 1, 3, 0];   // split along the lighter diagonal
        for (const i of order) {
          const p = q[i], k = ao[i], cool = 1 - k;
          P.push((p[0] - this.nx / 2) * s, y0 + p[1] * s, (p[2] - this.nz / 2) * s); N.push(...n);
          const warm = n[1] > 0 ? 1.08 : n[1] < 0 ? 0.8 : 1;
          C.push(col.r * k * warm * (1 - 0.18 * cool), col.g * k * warm * (1 - 0.08 * cool), col.b * k * (n[1] > 0 ? 1.0 : warm) * (1 + 0.14 * cool));
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    return g;
  }
}

/** Ashlar: a painter for dressed stone in courses `course` cells tall, stones `len` long, each course offset by half a stone; every
 *  stone is one flat shade of `base` out of four (no per-cube speckle). */
export function ashlar(base, course = 2, len = 4) {
  const tones = [[1, 1, 1], [0.91, 0.92, 0.95], [1.07, 1.05, 1.0], [0.96, 0.95, 0.91]].map(([r, g, b]) => new THREE.Color(base.r * r, base.g * g, base.b * b));
  return (x, y, z) => {
    const row = Math.floor(y / course), run = Math.floor((x + z + (row & 1) * (len >> 1)) / len);
    return tones[((run * 7 + row * 5 + ((run * row) & 3)) & 0x7fffffff) & 3];
  };
}
