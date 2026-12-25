// core/carve/carve.js: rocks made of cubes that can really be cut. Plain ES module, no imports, no three.js, no DOM.
//
// A rock is a grid of cells (size x size x size bytes: 0 empty, 1-2 rock, 3 and up gems). Everything is integer or + - * / sqrt arithmetic, so the same seed
// makes the same rock and the same hit makes the same hole on every device. A hit is five small integers: it can be sent as a message.
//   const rock = makeRock({seed: 7, size: 24, radius: 9, gems: 6});
//   const r = rock.hit(x8, y8, z8, r8);     // position and radius in eighths of a cell; returns what was removed, what came loose, which gems showed
//   rock.takeDirty()                        // the chunks that need a new mesh (one pass per frame)
// Pieces that no longer hang on come loose (flood fill over the 6-neighbours; the biggest piece stays the rock). Removed cells are listed so the game can fly them as chips.

export const CHUNK = 8;
export const EMPTY = 0, ROCK = 1, ROCK2 = 2, GEM = 3;   // gem kinds are GEM, GEM + 1, GEM + 2 ...

// ---- integer hash and noise (no sin, no pow: those can differ between devices) ----
export function hash3(seed, x, y, z) {
  let h = Math.imul(seed | 0, 0x9E3779B1) ^ Math.imul(x | 0, 0x85EBCA6B) ^ Math.imul(y | 0, 0xC2B2AE35) ^ Math.imul(z | 0, 0x27D4EB2F);
  h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; h = Math.imul(h, 0x297A2D39); h ^= h >>> 15;
  return h >>> 0;
}
const f01 = (h) => h / 4294967296;
const smooth = (t) => t * t * (3 - 2 * t);
function vnoise(seed, x, y, z, s) {   // value noise on a lattice of spacing s
  const gx = Math.floor(x / s), gy = Math.floor(y / s), gz = Math.floor(z / s), tx = smooth(x / s - gx), ty = smooth(y / s - gy), tz = smooth(z / s - gz);
  const v = (i, j, k) => f01(hash3(seed, gx + i, gy + j, gz + k));
  const a = (v(0, 0, 0) * (1 - tx) + v(1, 0, 0) * tx), b = (v(0, 1, 0) * (1 - tx) + v(1, 1, 0) * tx), c = (v(0, 0, 1) * (1 - tx) + v(1, 0, 1) * tx), d = (v(0, 1, 1) * (1 - tx) + v(1, 1, 1) * tx);
  return (a * (1 - ty) + b * ty) * (1 - tz) + (c * (1 - ty) + d * ty) * tz;
}

const SCRATCH = new Map();
export class Rock {
  constructor(size, cells = null, seed = 0) {
    this.size = size; this.n = size * size * size; this.seed = seed;
    this.cells = cells || new Uint8Array(this.n);
    this.seq = 0;                                   // hits applied so far (see apply())
    this.log = [];                                  // every hit as [x8, y8, z8, r8], for snapshots
    this.params = null;                             // what makeRock was given, for snapshots
    this.count = 0; for (let i = 0; i < this.n; i++) if (this.cells[i]) this.count++;
    this.chunks = Math.ceil(size / CHUNK); this.dirty = new Set();
    const sc = SCRATCH.get(this.n) || (SCRATCH.set(this.n, {label: new Int32Array(this.n), queue: new Int32Array(this.n)}), SCRATCH.get(this.n));
    this._label = sc.label; this._queue = sc.queue;   // the flood fill's working arrays are shared by all rocks of this size (it runs on one thread)
    this.exposed = new Uint8Array(this.n);          // gem cells already reported as showing
    this._markAll();
  }
  index(x, y, z) { return (z * this.size + y) * this.size + x; }
  inside(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.size && y < this.size && z < this.size; }
  get(x, y, z) { return this.inside(x, y, z) ? this.cells[(z * this.size + y) * this.size + x] : 0; }
  chunkId(cx, cy, cz) { return (cz * this.chunks + cy) * this.chunks + cx; }
  _markAll() { for (let i = 0; i < this.chunks ** 3; i++) this.dirty.add(i); }
  _markCell(x, y, z) {   // a changed cell changes the faces and shading of every cell next to it, which can be in the next chunk
    const c = this.chunks, lo = (v) => Math.max(0, Math.floor((v - 1) / CHUNK)), hi = (v) => Math.min(c - 1, Math.floor((v + 1) / CHUNK));
    for (let cz = lo(z); cz <= hi(z); cz++) for (let cy = lo(y); cy <= hi(y); cy++) for (let cx = lo(x); cx <= hi(x); cx++) this.dirty.add(this.chunkId(cx, cy, cz));
  }
  /** The chunk ids to remesh now; clears the list. A game calls this once per frame, so one remesh pass however many hits landed. */
  takeDirty() { const d = [...this.dirty].sort((a, b) => a - b); this.dirty.clear(); return d; }

  /**
   * Cut: remove every cell whose centre is within r8 of (x8, y8, z8), all in eighths of a cell (a cell centre is at i * 8 + 4). Integer arithmetic, so exact.
   * Returns {removed: [[x,y,z,kind]...], pieces: [{cells: [[x,y,z,kind]...], mass, centre: [x,y,z]}...], exposed: [[x,y,z,kind]...], gems: [kinds of gems removed]}.
   */
  hit(x8, y8, z8, r8) {
    const S = this.size, cells = this.cells, out = {removed: [], pieces: [], exposed: [], gems: []};
    this.log.push([x8, y8, z8, r8]);
    const r2 = r8 * r8, x0 = Math.max(0, Math.floor((x8 - r8) / 8)), x1 = Math.min(S - 1, Math.floor((x8 + r8) / 8)), y0 = Math.max(0, Math.floor((y8 - r8) / 8)), y1 = Math.min(S - 1, Math.floor((y8 + r8) / 8)), z0 = Math.max(0, Math.floor((z8 - r8) / 8)), z1 = Math.min(S - 1, Math.floor((z8 + r8) / 8));
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = (z * S + y) * S + x, k = cells[i]; if (!k) continue;
      const dx = x * 8 + 4 - x8, dy = y * 8 + 4 - y8, dz = z * 8 + 4 - z8;
      if (dx * dx + dy * dy + dz * dz > r2) continue;
      cells[i] = 0; this.count--; out.removed.push([x, y, z, k]); if (k >= GEM) out.gems.push(k);
    }
    if (!out.removed.length) return out;
    for (const [x, y, z] of out.removed) this._markCell(x, y, z);
    // gems that now touch air for the first time
    for (const [x, y, z] of out.removed) for (const [dx, dy, dz] of DIRS) {
      const nx = x + dx, ny = y + dy, nz = z + dz; if (!this.inside(nx, ny, nz)) continue;
      const j = (nz * S + ny) * S + nx, k = cells[j]; if (k >= GEM && !this.exposed[j]) { this.exposed[j] = 1; out.exposed.push([nx, ny, nz, k]); }
    }
    this._cutLoose(out);
    return out;
  }

  // label every solid cell by connected piece (6-neighbours); the biggest piece (the lowest cell wins a tie) stays the rock, the others come loose.
  // A piece of one or two cells is just chips. Whole-grid, so it is exact; about 0.1 ms for 5,000 cells.
  _cutLoose(out) {
    const S = this.size, N = this.n, cells = this.cells, label = this._label, q = this._queue; label.fill(0);
    const sizes = [0], first = [0]; let next = 0;
    for (let s = 0; s < N; s++) {
      if (!cells[s] || label[s]) continue;
      const id = ++next; let h = 0, t = 0; q[t++] = s; label[s] = id;
      while (h < t) {
        const c = q[h++], x = c % S, y = ((c / S) | 0) % S, z = (c / (S * S)) | 0;
        if (x + 1 < S) { const j = c + 1; if (cells[j] && !label[j]) { label[j] = id; q[t++] = j; } }
        if (x > 0) { const j = c - 1; if (cells[j] && !label[j]) { label[j] = id; q[t++] = j; } }
        if (y + 1 < S) { const j = c + S; if (cells[j] && !label[j]) { label[j] = id; q[t++] = j; } }
        if (y > 0) { const j = c - S; if (cells[j] && !label[j]) { label[j] = id; q[t++] = j; } }
        if (z + 1 < S) { const j = c + S * S; if (cells[j] && !label[j]) { label[j] = id; q[t++] = j; } }
        if (z > 0) { const j = c - S * S; if (cells[j] && !label[j]) { label[j] = id; q[t++] = j; } }
      }
      sizes[id] = t; first[id] = s;
    }
    if (next <= 1) return;
    let main = 1; for (let id = 2; id <= next; id++) if (sizes[id] > sizes[main]) main = id;
    const pieces = new Map(); for (let id = 1; id <= next; id++) if (id !== main) pieces.set(id, {cells: [], mass: 0, centre: [0, 0, 0]});
    for (let i = 0; i < N; i++) {
      const id = label[i], p = id && pieces.get(id); if (!p) continue;
      const x = i % S, y = ((i / S) | 0) % S, z = (i / (S * S)) | 0; p.cells.push([x, y, z, cells[i]]); p.centre[0] += x + 0.5; p.centre[1] += y + 0.5; p.centre[2] += z + 0.5;
    }
    for (const p of pieces.values()) {
      p.mass = p.cells.length; p.centre = p.centre.map((v) => v / p.mass);
      for (const [x, y, z] of p.cells) { cells[(z * S + y) * S + x] = 0; this.count--; this._markCell(x, y, z); }
      if (p.mass <= 2) { for (const c of p.cells) { out.removed.push(c); if (c[3] >= GEM) out.gems.push(c[3]); } } else out.pieces.push(p);
    }
  }

  /** A hit as a message and back. [seq, x8, y8, z8, r8]: five small integers, in order. */
  static encodeHit(seq, x8, y8, z8, r8) { return [seq, x8, y8, z8, r8]; }
  /** Apply a hit message if it is the next one; returns the result, null for one already applied, or false if one is missing before it (ask for a resend). */
  apply(msg) {
    const [seq, x8, y8, z8, r8] = msg;
    if (seq <= this.seq) return null;
    if (seq !== this.seq + 1) return false;
    this.seq = seq; return this.hit(x8, y8, z8, r8);
  }

  /**
   * A snapshot for someone who joins late, as bytes. Two forms, whichever is smaller: the recipe (seed, size, radius, ... and every hit, 4 bytes each:
   * grows with the number of hits) or the cells run-length coded (grows with how ragged the rock is). Rock.fromBytes(bytes) gives the same rock, same hash.
   * Layout: [version 1, form 0|1, seq (u16), size, then form 0: seed u32, radius*10, lumpy*100, gems, gemKinds, n hits u16, hits...; form 1: runs of (kind, length u8)...].
   * `form` forces one. A rock that was not made by makeRock() can only use form 1.
   */
  toBytes(form = null) {
    const S = this.size, hit = [1, 0, this.seq & 255, this.seq >> 8, S];
    let a = null, b = null;
    if (this.params && this.log.length < 65536 && S * 8 < 256) {
      const P = this.params, n = this.log.length; a = new Uint8Array(5 + 4 + 5 + 2 + n * 4); a.set(hit);
      const dv = new DataView(a.buffer); dv.setUint32(5, P.seed >>> 0); a[9] = Math.round(P.radius * 10); a[10] = Math.round(P.lumpy * 100); a[11] = P.gems; a[12] = P.gemKinds; a[13] = 0; dv.setUint16(14, n);
      let o = 16; for (const [x, y, z, r] of this.log) { a[o++] = x; a[o++] = y; a[o++] = z; a[o++] = r; }
      a = a.subarray(0, o);
    }
    { const out = [1, 1, this.seq & 255, this.seq >> 8, S]; const c = this.cells; let i = 0;
      while (i < this.n) { let j = i; while (j < this.n && c[j] === c[i] && j - i < 255) j++; out.push(c[i], j - i); i = j; }
      b = Uint8Array.from(out); }
    if (form === 0 && a) return a; if (form === 1 || !a) return b;
    return a.length <= b.length ? a : b;
  }
  static fromBytes(u8) {
    if (u8[0] !== 1) throw new Error('carve: unknown snapshot version ' + u8[0]);
    const seq = u8[2] | (u8[3] << 8), S = u8[4];
    if (u8[1] === 0) {
      const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), params = {seed: dv.getUint32(5), size: S, radius: u8[9] / 10, lumpy: u8[10] / 100, gems: u8[11], gemKinds: u8[12]}, n = dv.getUint16(14);
      const rock = makeRock(params); let o = 16; for (let i = 0; i < n; i++, o += 4) rock.hit(u8[o], u8[o + 1], u8[o + 2], u8[o + 3]);
      rock.seq = seq; return rock;
    }
    const cells = new Uint8Array(S * S * S); let i = 0; for (let o = 5; o + 1 < u8.length; o += 2) { cells.fill(u8[o], i, i + u8[o + 1]); i += u8[o + 1]; }
    const rock = new Rock(S, cells); rock.seq = seq;
    // a gem counts as showing if it touches air now (a gem that came to light only because a loose piece left may be reported as showing here and not on the device that saw it go: cosmetic)
    for (let z = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = cells[(z * S + y) * S + x]; if (k >= GEM && !deep(rock, x, y, z, 1)) rock.exposed[(z * S + y) * S + x] = 1; }
    return rock;
  }

  /** First solid cell along a ray (origin and direction in cell units, cell (i,j,k) spans i..i+1): {x, y, z, nx, ny, nz, t} or null. Grid walk, no sqrt. */
  raycast(ox, oy, oz, dx, dy, dz, maxT = 1e9) {
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const tdx = dx !== 0 ? Math.abs(1 / dx) : Infinity, tdy = dy !== 0 ? Math.abs(1 / dy) : Infinity, tdz = dz !== 0 ? Math.abs(1 / dz) : Infinity;
    let tx = dx !== 0 ? ((dx > 0 ? x + 1 - ox : ox - x) * tdx) : Infinity, ty = dy !== 0 ? ((dy > 0 ? y + 1 - oy : oy - y) * tdy) : Infinity, tz = dz !== 0 ? ((dz > 0 ? z + 1 - oz : oz - z) * tdz) : Infinity;
    let nx = 0, ny = 0, nz = 0, t = 0;
    for (let i = 0; i < 4 * this.size + 8 && t <= maxT; i++) {
      if (this.get(x, y, z)) return {x, y, z, nx, ny, nz, t};
      if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; nx = -sx; ny = 0; nz = 0; } else if (ty < tz) { y += sy; t = ty; ty += tdy; nx = 0; ny = -sy; nz = 0; } else { z += sz; t = tz; tz += tdz; nx = 0; ny = 0; nz = -sz; }
    }
    return null;
  }
  /** A number that changes if any cell changes (FNV-1a over the bytes): for tests and for checking two devices agree. */
  hash() { let h = 0x811C9DC5; const c = this.cells; for (let i = 0; i < this.n; i++) { h ^= c[i]; h = Math.imul(h, 0x01000193); } return h >>> 0; }
  /** What one rock costs in memory, in bytes (arrays, not counting the meshes): see README for the meshes. */
  memory() { return {cells: this.n, exposed: this.n, sharedScratch: this.n * 8, total: this.n * 2}; }   // per rock: two byte arrays; the 8 bytes a cell of scratch are shared
}
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

/**
 * Make a rock from a seed. size: the grid is size^3 (24 gives 1,500 to 6,000 cells with radius 7 to 10), radius in cells, lumpy: 0..1.
 * gems: how many gem clusters hide inside. The same arguments give the same rock on every device.
 */
export function makeRock({seed = 1, size = 24, radius = 9, lumpy = 0.55, gems = 6, gemKinds = 3} = {}) {
  const rock = new Rock(size, null, seed); rock.params = {seed, size, radius: Math.round(radius * 10) / 10, lumpy: Math.round(lumpy * 100) / 100, gems, gemKinds}; radius = rock.params.radius; lumpy = rock.params.lumpy;
  const cells = rock.cells, c = size / 2, R2 = radius * radius;
  const sc = [0.85 + 0.35 * f01(hash3(seed, 1, 0, 0)), 0.85 + 0.35 * f01(hash3(seed, 2, 0, 0)), 0.85 + 0.35 * f01(hash3(seed, 3, 0, 0))];   // not a ball
  for (let z = 0; z < size; z++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (x + 0.5 - c) / sc[0], dy = (y + 0.5 - c) / sc[1], dz = (z + 0.5 - c) / sc[2], d = 1 - (dx * dx + dy * dy + dz * dz) / R2;
    const n = vnoise(seed, x + 100, y + 100, z + 100, 5) * 0.65 + vnoise(seed + 1, x + 50, y + 50, z + 50, 2.5) * 0.35;
    if (d + (n - 0.5) * lumpy * 1.4 > 0) cells[(z * size + y) * size + x] = hash3(seed, x, y, z) & 1 ? ROCK : ROCK2;
  }
  rock.count = 0; for (let i = 0; i < rock.n; i++) if (cells[i]) rock.count++;
  keepBiggest(rock);
  // gem clusters: small random walks started inside the rock, away from the surface
  for (let g = 0; g < gems; g++) {
    let x = 0, y = 0, z = 0, tries = 0;
    do { x = Math.floor(f01(hash3(seed, 10 + g, 1, tries)) * size); y = Math.floor(f01(hash3(seed, 10 + g, 2, tries)) * size); z = Math.floor(f01(hash3(seed, 10 + g, 3, tries)) * size); tries++; }
    while (tries < 200 && !(deep(rock, x, y, z, 3)));
    const kind = GEM + (g % gemKinds), len = 4 + (hash3(seed, 20 + g, 0, 0) % 4);
    for (let s = 0; s < len; s++) {
      if (rock.get(x, y, z)) cells[(z * size + y) * size + x] = kind;
      const d = DIRS[hash3(seed, 30 + g, s, 0) % 6]; x += d[0]; y += d[1]; z += d[2];
      if (!rock.inside(x, y, z)) break;
    }
  }
  rock.count = 0; for (let i = 0; i < rock.n; i++) if (cells[i]) rock.count++;
  rock.dirty.clear(); rock._markAll(); rock.exposed.fill(0);
  for (let z = 0; z < size; z++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (cells[(z * size + y) * size + x] >= GEM && !deep(rock, x, y, z, 1)) rock.exposed[(z * size + y) * size + x] = 1;   // a gem that starts on the surface is already showing
  return rock;
}
function deep(rock, x, y, z, r) {   // the cell and everything within r cells in the 6 directions is solid
  if (!rock.get(x, y, z)) return false;
  for (const [dx, dy, dz] of DIRS) for (let s = 1; s <= r; s++) if (!rock.get(x + dx * s, y + dy * s, z + dz * s)) return false;
  return true;
}
function keepBiggest(rock) {   // remove everything but the biggest piece of the freshly made rock
  const S = rock.size, cells = rock.cells, label = rock._label, q = rock._queue; label.fill(0);
  let best = 0, bestSize = 0, id = 0;
  for (let s = 0; s < rock.n; s++) {
    if (!cells[s] || label[s]) continue;
    id++; let h = 0, t = 0; q[t++] = s; label[s] = id;
    while (h < t) {
      const c = q[h++], x = c % S, y = ((c / S) | 0) % S, z = (c / (S * S)) | 0;
      for (const [dx, dy, dz] of DIRS) { const nx = x + dx, ny = y + dy, nz = z + dz; if (nx < 0 || ny < 0 || nz < 0 || nx >= S || ny >= S || nz >= S) continue; const j = (nz * S + ny) * S + nx; if (cells[j] && !label[j]) { label[j] = id; q[t++] = j; } }
    }
    if (t > bestSize) { bestSize = t; best = id; }
  }
  for (let i = 0; i < rock.n; i++) if (cells[i] && label[i] !== best) cells[i] = 0;
  rock.count = bestSize;
}
