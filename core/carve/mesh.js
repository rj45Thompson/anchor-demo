// core/carve/mesh.js: turns cells into triangles: only faces that touch air, ambient shade at every corner, a little unevenness in colour. Pure arrays, no three.js.
// meshChunk(rock, id) for a chunk of a rock, meshRegion(get, ...) for any set of cells (a loose piece).
import {CHUNK, GEM} from './carve.js';

export const PALETTE = [0, 0x7a7165, 0x6b6358, 0x38b6ff, 0x4be08a, 0xffc93a, 0xff5d8a];   // kind -> colour: 1 and 2 rock, 3 blue, 4 green, 5 gold, 6 pink
const AO = [0.5, 0.68, 0.84, 1];
const hashU = (x, y, z) => { let h = Math.imul(x | 0, 0x85EBCA6B) ^ Math.imul(y | 0, 0xC2B2AE35) ^ Math.imul(z | 0, 0x27D4EB2F); h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 13; return (h >>> 0) / 4294967296; };

// working arrays, reused by every call so a remesh makes no garbage; they grow when a region needs more
let CAP = 0, POS, NOR, COL, IDX;
const ensure = (verts, indices) => {
  if (verts <= CAP) return;
  CAP = Math.max(verts, CAP * 2, 12288); POS = new Float32Array(CAP * 3); NOR = new Float32Array(CAP * 3); COL = new Float32Array(CAP * 3); IDX = new Uint32Array(CAP * 3 / 2);
  void indices;
};
const TP = new Int32Array(3), TQ = new Int32Array(3), TN = new Int32Array(3), AOC = new Int32Array(4), ORD_P = [[0, 0], [1, 0], [1, 1], [0, 1]], ORD_N = [[0, 0], [0, 1], [1, 1], [1, 0]];

/**
 * Mesh the cells in [x0, x1) x [y0, y1) x [z0, z1). get(x, y, z) gives the kind (0 = air). Positions are (cell + offset) * cell size.
 * opts: {cell: 0.2, offset: [x, y, z] in cells, jitter: 0.08, palette}. Returns {position, normal, color, index, faces, verts, indices}: typed-array VIEWS
 * of arrays that are reused, valid until the next call (copy them if you keep them: meshPiece does).
 */
export function meshRegion(get, x0, y0, z0, x1, y1, z1, {cell = 0.2, offset = [0, 0, 0], jitter = 0.08, palette = PALETTE} = {}) {
  ensure(Math.max(0, (x1 - x0) * (y1 - y0) * (z1 - z0)) * 24, 0);
  let nv = 0, ni = 0, faces = 0;
  const ox = offset[0], oy = offset[1], oz = offset[2];
  for (let z = z0; z < z1; z++) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const k = get(x, y, z); if (!k) continue;
    const c = palette[k] ?? 0xff00ff, j = 1 + (hashU(x, y, z) - 0.5) * 2 * jitter, br = ((c >> 16) & 255) / 255 * j, bg = ((c >> 8) & 255) / 255 * j, bb = (c & 255) / 255 * j, glow = k >= GEM ? 1.15 : 1;
    for (let A = 0; A < 3; A++) for (let sgn = -1; sgn <= 1; sgn += 2) {
      TN[0] = TN[1] = TN[2] = 0; TN[A] = sgn;
      if (get(x + TN[0], y + TN[1], z + TN[2])) continue;
      const U = (A + 1) % 3, V = (A + 2) % 3, order = sgn > 0 ? ORD_P : ORD_N, b0 = nv;
      for (let ci = 0; ci < 4; ci++) {
        const cu = order[ci][0], cv = order[ci][1], su = cu ? 1 : -1, sv = cv ? 1 : -1;
        TP[0] = x; TP[1] = y; TP[2] = z; TP[A] += sgn > 0 ? 1 : 0; TP[U] += cu; TP[V] += cv;
        TQ[0] = x + TN[0]; TQ[1] = y + TN[1]; TQ[2] = z + TN[2];
        const q0 = TQ[0], q1 = TQ[1], q2 = TQ[2];
        TQ[U] = (U === 0 ? q0 : U === 1 ? q1 : q2) + su; const s1 = get(TQ[0], TQ[1], TQ[2]) ? 1 : 0;
        TQ[0] = q0; TQ[1] = q1; TQ[2] = q2; TQ[V] += sv; const s2 = get(TQ[0], TQ[1], TQ[2]) ? 1 : 0;
        TQ[U] += su; const s3 = get(TQ[0], TQ[1], TQ[2]) ? 1 : 0;
        const o = (s1 && s2) ? 0 : 3 - (s1 + s2 + s3); AOC[ci] = o;
        const v3 = nv * 3; POS[v3] = (TP[0] + ox) * cell; POS[v3 + 1] = (TP[1] + oy) * cell; POS[v3 + 2] = (TP[2] + oz) * cell; NOR[v3] = TN[0]; NOR[v3 + 1] = TN[1]; NOR[v3 + 2] = TN[2];
        const f = AO[o] * glow; COL[v3] = Math.min(1, br * f); COL[v3 + 1] = Math.min(1, bg * f); COL[v3 + 2] = Math.min(1, bb * f); nv++;
      }
      if (AOC[0] + AOC[2] > AOC[1] + AOC[3]) { IDX[ni++] = b0; IDX[ni++] = b0 + 1; IDX[ni++] = b0 + 2; IDX[ni++] = b0; IDX[ni++] = b0 + 2; IDX[ni++] = b0 + 3; }
      else { IDX[ni++] = b0 + 1; IDX[ni++] = b0 + 2; IDX[ni++] = b0 + 3; IDX[ni++] = b0 + 1; IDX[ni++] = b0 + 3; IDX[ni++] = b0; }   // split along the quad diagonal that hides the AO seam
      faces++;
    }
  }
  return {position: POS.subarray(0, nv * 3), normal: NOR.subarray(0, nv * 3), color: COL.subarray(0, nv * 3), index: IDX.subarray(0, ni), faces, verts: nv, indices: ni};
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
  const r = meshRegion((x, y, z) => m.get(x + ',' + y + ',' + z) || 0, x0, y0, z0, x1 + 1, y1 + 1, z1 + 1, o);
  return {position: r.position.slice(), normal: r.normal.slice(), color: r.color.slice(), index: (r.verts > 65535 ? new Uint32Array(r.index) : new Uint16Array(r.index)), faces: r.faces, verts: r.verts, indices: r.indices};   // a piece keeps its mesh: copies
}
