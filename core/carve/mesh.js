// core/carve/mesh.js: turns cells into triangles: only faces that touch air, ambient shade at every corner, a little unevenness in colour. Pure arrays, no three.js.
// meshChunk(rock, id) for a chunk of a rock, meshRegion(get, ...) for any set of cells (a loose piece).
import {CHUNK, GEM} from './carve.js';

export const PALETTE = [0, 0x7a7165, 0x6b6358, 0x38b6ff, 0x4be08a, 0xffc93a, 0xff5d8a];   // kind -> colour: 1 and 2 rock, 3 blue, 4 green, 5 gold, 6 pink
const AO = [0.5, 0.68, 0.84, 1];
const hashU = (x, y, z) => { let h = Math.imul(x | 0, 0x85EBCA6B) ^ Math.imul(y | 0, 0xC2B2AE35) ^ Math.imul(z | 0, 0x27D4EB2F); h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 13; return (h >>> 0) / 4294967296; };

/**
 * Mesh the cells in [x0, x1) x [y0, y1) x [z0, z1). get(x, y, z) gives the kind (0 = air). Positions are (cell + offset) * cell size.
 * opts: {cell: 0.2, offset: [x, y, z] in cells, jitter: 0.08, palette}. Returns {position, normal, color, index, faces}.
 */
export function meshRegion(get, x0, y0, z0, x1, y1, z1, {cell = 0.2, offset = [0, 0, 0], jitter = 0.08, palette = PALETTE} = {}) {
  const pos = [], nor = [], col = [], idx = []; let faces = 0;
  for (let z = z0; z < z1; z++) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const k = get(x, y, z); if (!k) continue;
    const c = palette[k] ?? 0xff00ff, j = 1 + (hashU(x, y, z) - 0.5) * 2 * jitter, base = [((c >> 16) & 255) / 255 * j, ((c >> 8) & 255) / 255 * j, (c & 255) / 255 * j];
    for (let A = 0; A < 3; A++) for (let sgn = -1; sgn <= 1; sgn += 2) {
      const n = [0, 0, 0]; n[A] = sgn;
      if (get(x + n[0], y + n[1], z + n[2])) continue;
      const U = (A + 1) % 3, V = (A + 2) % 3, order = sgn > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]], b0 = pos.length / 3, ao = [];
      for (const [cu, cv] of order) {
        const p = [x, y, z]; p[A] += sgn > 0 ? 1 : 0; p[U] += cu; p[V] += cv;
        const su = cu ? 1 : -1, sv = cv ? 1 : -1, q = [x + n[0], y + n[1], z + n[2]], a = q.slice(), b = q.slice(), d = q.slice(); a[U] += su; b[V] += sv; d[U] += su; d[V] += sv;
        const s1 = get(a[0], a[1], a[2]) ? 1 : 0, s2 = get(b[0], b[1], b[2]) ? 1 : 0, s3 = get(d[0], d[1], d[2]) ? 1 : 0, o = (s1 && s2) ? 0 : 3 - (s1 + s2 + s3);
        ao.push(o);
        pos.push((p[0] + offset[0]) * cell, (p[1] + offset[1]) * cell, (p[2] + offset[2]) * cell); nor.push(n[0], n[1], n[2]);
        const glow = k >= GEM ? 1.15 : 1, f = AO[o] * glow; col.push(Math.min(1, base[0] * f), Math.min(1, base[1] * f), Math.min(1, base[2] * f));
      }
      if (ao[0] + ao[2] > ao[1] + ao[3]) idx.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3); else idx.push(b0 + 1, b0 + 2, b0 + 3, b0 + 1, b0 + 3, b0);   // split along the quad diagonal that hides the AO seam
      faces++;
    }
  }
  return {position: new Float32Array(pos), normal: new Float32Array(nor), color: new Float32Array(col), index: pos.length / 3 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), faces};
}
/** One chunk of a rock (CHUNK^3 cells). id from rock.takeDirty(). */
export function meshChunk(rock, id, opts = {}) {
  const c = rock.chunks, cx = id % c, cy = ((id / c) | 0) % c, cz = (id / (c * c)) | 0, S = rock.size;
  const cells = rock.cells, get = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= S || y >= S || z >= S ? 0 : cells[(z * S + y) * S + x]);
  const o = {offset: [-S / 2, -S / 2, -S / 2], ...opts};
  return meshRegion(get, cx * CHUNK, cy * CHUNK, cz * CHUNK, Math.min(S, cx * CHUNK + CHUNK), Math.min(S, cy * CHUNK + CHUNK), Math.min(S, cz * CHUNK + CHUNK), o);
}
/** A loose piece (from rock.hit().pieces) as its own small mesh around its centre of mass: positions are relative to piece.centre. */
export function meshPiece(piece, opts = {}) {
  const m = new Map(); let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (const [x, y, z, k] of piece.cells) { m.set(x + ',' + y + ',' + z, k); x0 = Math.min(x0, x); y0 = Math.min(y0, y); z0 = Math.min(z0, z); x1 = Math.max(x1, x); y1 = Math.max(y1, y); z1 = Math.max(z1, z); }
  const c = piece.centre, o = {offset: [-c[0], -c[1], -c[2]], ...opts};
  return meshRegion((x, y, z) => m.get(x + ',' + y + ',' + z) || 0, x0, y0, z0, x1 + 1, y1 + 1, z1 + 1, o);
}
