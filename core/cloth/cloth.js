// core/cloth: a small spring cloth for capes, flags, nets and torn shirts. See README.md.
// Plain ES module: no imports, no three.js, no DOM. Points on a grid, held together by distance links, pushed by wind and gravity,
// stopped by spheres and capsules. Everything that is random comes from the seed, so the same inputs give the same cloth.

const mulberry32 = (a) => () => {
  a = (a + 0x6D2B79F5) >>> 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const STEP = 1 / 60;   // the simulation always advances in these; step(dt) catches up in whole steps

export class Cloth {
  /**
   * cols x rows points. width and height are the size of the cloth at rest, in metres.
   * plane 'xy' hangs down from y = 0 (a cape, a flag); 'xz' lies flat at y = 0 (a net, a tablecloth). origin is the middle of the top edge.
   * stiffness 0..1 for stretch, bend 0..1 for how much it resists folding (0 is silk, 1 is a stiff banner).
   */
  constructor({cols = 12, rows = 16, width = 1, height = 1.3, plane = 'xy', origin = [0, 0, 0], seed = 1,
    gravity = -9.8, damping = 0.985, iterations = 2, substeps = 1, stiffness = 1, bend = 0, shear = 0,
    thickness = 0.02, friction = 0.5, floorY = null} = {}) {
    if (cols < 2 || rows < 2) throw new Error('cloth: needs at least 2 x 2 points');
    Object.assign(this, {cols, rows, width, height, plane, seed, gravity, damping, iterations, substeps, thickness, friction, floorY});
    const n = this.count = cols * rows;
    this.pos = new Float64Array(n * 3);                    // the simulation works in doubles: faster on a phone than converting
    this.prev = new Float64Array(n * 3);
    this.positions = new Float32Array(n * 3);              // a copy for drawing, refreshed by step() and sync()
    this.w = new Float64Array(n * 3).fill(1);              // per component so the solver can index it with the same number as pos: 1 free, 0 pinned
    this.acc = new Float64Array(n * 3);                    // wind push
    this.normals = new Float32Array(n * 3);
    this.tornV = new Uint8Array(n); this.tornH = new Uint8Array(n);   // links the stretch limiter must leave alone
    this.colliders = [];
    this.rand = mulberry32(seed);
    this.phase = [this.rand() * 6.283, this.rand() * 6.283, this.rand() * 6.283];
    this.wind = [0, 0, 0]; this.gust = 0; this.ripple = 0.25; this.drag = 0.6; this.time = 0; this.acc_t = 0; this.tick = 0; this.flips = 0; this.tick2 = 0; this.big = false;
    this.rippleSin = new Float64Array(n).map((_, i) => Math.sin(i * 0.9)); this.rippleCos = new Float64Array(n).map((_, i) => Math.cos(i * 0.9));
    this.limit = 0.04;                                      // no link is allowed more than this much past its length (4%)
    this._build(origin, stiffness, bend, shear);
  }

  _build(origin, stiffness, bend, shear) {
    const {cols, rows, width, height, plane} = this, dx = width / (cols - 1), dy = height / (rows - 1);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = (r * cols + c) * 3, jitter = (this.rand() - 0.5) * 0.002;   // a hair of noise so a perfectly flat cloth can fold
      this.pos[i] = origin[0] + (c * dx - width / 2);
      if (plane === 'xz') { this.pos[i + 1] = origin[1] + jitter; this.pos[i + 2] = origin[2] + r * dy; }
      else { this.pos[i + 1] = origin[1] - r * dy; this.pos[i + 2] = origin[2] + jitter; }
    }
    this.prev.set(this.pos);
    this.dx = dx; this.dy = dy;
    // the stretch links come first and are solved on every pass; shear and bend links after them, once per substep
    const A = [], B = [], K = [];
    const link = (a, b, k) => { if (k > 0) { A.push(a); B.push(b); K.push(k); } };
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (c + 1 < cols) link(i, i + 1, stiffness);
      if (r + 1 < rows) link(i, i + cols, stiffness);
    }
    this.strong = A.length;                                 // how many of the links are the stretch ones
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (c + 1 < cols && r + 1 < rows) { link(i, i + cols + 1, stiffness * shear); link(i + 1, i + cols, stiffness * shear); }
      if (c + 2 < cols) link(i, i + 2, bend * 0.5);
      if (r + 2 < rows) link(i, i + 2 * cols, bend * 0.5);
    }
    this.links = A.length;
    this.la = Uint16Array.from(A); this.lb = Uint16Array.from(B); this.lk = Float64Array.from(K);
    this.ia = Uint16Array.from(A, (a) => a * 3); this.ib = Uint16Array.from(B, (b) => b * 3);   // where the points sit in pos
    this.lrest = new Float64Array(A.length);
    for (let j = 0; j < A.length; j++) this.lrest[j] = this._dist(A[j], B[j]);
    this.lstructural = Uint8Array.from(A.map((a, j) => (j < this.strong ? 1 : 0)));
    this.sync();
  }

  _dist(a, b) {
    const p = this.pos, dx = p[a * 3] - p[b * 3], dy = p[a * 3 + 1] - p[b * 3 + 1], dz = p[a * 3 + 2] - p[b * 3 + 2];
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  // ---- what the cloth is attached to ----
  /** Fix point i at a place. Call it every frame to move it (a cape follows the shoulders). */
  pin(i, x, y, z) {
    const p = this.pos, q = this.prev, k = i * 3;
    this.w[k] = this.w[k + 1] = this.w[k + 2] = 0; p[k] = q[k] = x; p[k + 1] = q[k + 1] = y; p[k + 2] = q[k + 2] = z;
  }
  unpin(i) { const k = i * 3; this.w[k] = this.w[k + 1] = this.w[k + 2] = 1; }
  isPinned(i) { return this.w[i * 3] === 0; }
  index(col, row) { return row * this.cols + col; }
  /** Pin the whole top row along a straight edge from (ax, ay, az) to (bx, by, bz). */
  pinTopEdge(ax, ay, az, bx, by, bz) {
    for (let c = 0; c < this.cols; c++) { const t = c / (this.cols - 1); this.pin(c, ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t); }
  }
  /** Pin the whole left column along an edge (a flag on a pole). */
  pinLeftEdge(ax, ay, az, bx, by, bz) {
    for (let r = 0; r < this.rows; r++) { const t = r / (this.rows - 1); this.pin(r * this.cols, ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t); }
  }
  /** Tear: remove every link between point i and point j (they must be neighbours). Returns how many were cut. */
  cut(i, j) {
    let n = 0;
    for (let q = 0; q < this.links; q++) if ((this.la[q] === i && this.lb[q] === j) || (this.la[q] === j && this.lb[q] === i)) { this.lk[q] = 0; this._tore(q); n++; }
    return n;
  }
  _tore(q) {   // a cut stretch link also switches the stretch limiter off for that pair
    if (!this.lstructural[q]) return;
    const a = this.la[q], b = this.lb[q];
    if (b - a === 1) this.tornH[b] = 1; else this.tornV[b] = 1;
  }
  /** Tear a whole rectangle of points away from the rest (a torn shirt): cuts every link that leaves the box. */
  cutBox(c0, r0, c1, r1) {
    let n = 0;
    const inside = (i) => { const c = i % this.cols, r = (i / this.cols) | 0; return c >= c0 && c <= c1 && r >= r0 && r <= r1; };
    for (let q = 0; q < this.links; q++) if (this.lk[q] > 0 && inside(this.la[q]) !== inside(this.lb[q])) { this.lk[q] = 0; this._tore(q); n++; }
    return n;
  }

  // ---- what pushes on it ----
  /** Steady wind in metres per second, plus gusts (0 none, 1 strong swings of strength). */
  setWind(x, y, z, gust = 0) { this.wind[0] = x; this.wind[1] = y; this.wind[2] = z; this.gust = gust; }
  addSphere(x, y, z, r) { const c = {type: 'sphere', x, y, z, r}; this.colliders.push(c); return c; }
  addCapsule(ax, ay, az, bx, by, bz, r) { const c = {type: 'capsule', ax, ay, az, bx, by, bz, r}; this.colliders.push(c); return c; }
  removeCollider(c) { const i = this.colliders.indexOf(c); if (i >= 0) this.colliders.splice(i, 1); }
  clearColliders() { this.colliders.length = 0; }
  moveSphere(c, x, y, z) { c.x = x; c.y = y; c.z = z; }
  moveCapsule(c, ax, ay, az, bx, by, bz) { c.ax = ax; c.ay = ay; c.az = az; c.bx = bx; c.by = by; c.bz = bz; }

  // ---- time ----
  /** Advance by dt seconds (any size; it is cut into fixed steps, and a long frame is capped). */
  step(dt) {
    this.acc_t += Math.min(dt, 0.1);
    while (this.acc_t >= STEP) { this._advance(); this.acc_t -= STEP; }
    this.sync();
  }
  /** Copy the points into `positions` (Float32) for drawing. step() does this; call it yourself after pin() if you draw without stepping. */
  sync() { const p = this.pos, o = this.positions; for (let i = 0; i < p.length; i++) o[i] = p[i]; }

  _advance() {
    this.time += STEP; this.flips++;
    this._wind();
    const h = STEP / this.substeps;
    for (let s = 0; s < this.substeps; s++) { this._integrate(h); this._solve(); this._limit(); this._collide(); }
  }

  // wind pushes on the face it meets: a cloth edge-on to the wind barely moves, one face-on balloons
  _wind() {
    const {acc, count, wind, gust, time, phase, ripple, drag} = this;
    if (!wind[0] && !wind[1] && !wind[2]) { acc.fill(0); return; }
    if ((this.tick++ & 1) === 0) this.computeNormals(this.normals);   // the surface turns slowly: every other step is plenty
    const nrm = this.normals;
    const g = 1 + gust * (Math.sin(time * 1.7 + phase[0]) * 0.5 + Math.sin(time * 0.63 + phase[1]) * 0.5);
    const sa = Math.sin(time * 3.1 + phase[2]), ca = Math.cos(time * 3.1 + phase[2]), rs = this.rippleSin, rc = this.rippleCos, rg = ripple * gust;
    for (let i = 0; i < count; i++) {
      const k = i * 3, wob = 1 + rg * (sa * rc[i] + ca * rs[i]);   // sin(time + i * 0.9) without a sin per point
      const vx = wind[0] * g * wob, vy = wind[1] * g * wob, vz = wind[2] * g * wob;
      const along = vx * nrm[k] + vy * nrm[k + 1] + vz * nrm[k + 2];
      acc[k] = along * nrm[k] * 3.2 + vx * drag * 0.5;
      acc[k + 1] = along * nrm[k + 1] * 3.2 + vy * drag * 0.5;
      acc[k + 2] = along * nrm[k + 2] * 3.2 + vz * drag * 0.5;
    }
  }

  _integrate(h) {
    const {pos, prev, w, acc, count, damping, gravity} = this, hh = h * h, d = Math.pow(damping, h / STEP);
    for (let i = 0; i < count; i++) {
      const k = i * 3;
      if (w[k] === 0) continue;
      const x = pos[k], y = pos[k + 1], z = pos[k + 2];
      pos[k] = x + (x - prev[k]) * d + acc[k] * hh;
      pos[k + 1] = y + (y - prev[k + 1]) * d + (gravity + acc[k + 1]) * hh;
      pos[k + 2] = z + (z - prev[k + 2]) * d + acc[k + 2] * hh;
      prev[k] = x; prev[k + 1] = y; prev[k + 2] = z;
    }
  }

  _solve() {
    const {pos, w, ia, ib, lk, lrest, links, strong, iterations} = this;
    for (let it = 0; it < iterations; it++) {
      const end = it === 0 ? links : strong;   // shear and bend links only on the first pass
      const flip = 0;   // alternate the order so the solver does not drag the cloth one way
      for (let n = 0; n < end; n++) {
        const j = flip ? end - 1 - n : n, k = lk[j];
        if (k === 0) continue;
        const a = ia[j], b = ib[j];
        const dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const wa = w[a], wb = w[b], ws = wa + wb;
        if (ws === 0 || d < 1e-9) continue;
        const s = ((d - lrest[j]) / d) * k / ws;
        pos[a] += dx * s * wa; pos[a + 1] += dy * s * wa; pos[a + 2] += dz * s * wa;
        pos[b] -= dx * s * wb; pos[b + 1] -= dy * s * wb; pos[b + 2] -= dz * s * wb;
      }
    }
  }

  // One sweep along every row and then down every column: a point may not be further than its length (plus a little) from the one before it.
  // The sweep carries the correction all the way along in one go, so a pin that is dragged fast cannot stretch the cloth out.
  _limit() {
    const {pos, w, cols, rows, dx, dy, tornV, tornH} = this, tol = 1 + this.limit, maxV = dy * tol, maxH = dx * tol, maxV2 = maxV * maxV, maxH2 = maxH * maxH;
    for (let pass = 0; pass < 2; pass++) {
    for (let r = 0; r < rows; r++) for (let c = 1; c < cols; c++) {
      const i = r * cols + c, k = i * 3, u = k - 3;
      if (w[k] === 0 || tornH[i]) continue;
      const ex = pos[k] - pos[u], ey = pos[k + 1] - pos[u + 1], ez = pos[k + 2] - pos[u + 2], d2 = ex * ex + ey * ey + ez * ez;
      if (d2 > maxH2) { const f = maxH / Math.sqrt(d2); pos[k] = pos[u] + ex * f; pos[k + 1] = pos[u + 1] + ey * f; pos[k + 2] = pos[u + 2] + ez * f; }
    }
    for (let r = 1; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c, k = i * 3, u = k - cols * 3;
      if (w[k] === 0 || tornV[i]) continue;
      const ex = pos[k] - pos[u], ey = pos[k + 1] - pos[u + 1], ez = pos[k + 2] - pos[u + 2], d2 = ex * ex + ey * ey + ez * ez;
      if (d2 > maxV2) { const f = maxV / Math.sqrt(d2); pos[k] = pos[u] + ex * f; pos[k + 1] = pos[u + 1] + ey * f; pos[k + 2] = pos[u + 2] + ez * f; }
    }
    }
  }

  _collide() {
    const {pos, prev, w, count, colliders, thickness, friction, floorY} = this;
    const keep = 1 - friction;
    for (let i = 0; i < count; i++) {
      const k = i * 3;
      if (w[k] === 0) continue;
      for (let c = 0; c < colliders.length; c++) {
        const o = colliders[c];
        let cx, cy, cz;
        if (o.type === 'sphere') { cx = o.x; cy = o.y; cz = o.z; }
        else {   // the nearest point on the capsule's spine
          const abx = o.bx - o.ax, aby = o.by - o.ay, abz = o.bz - o.az;
          const len2 = abx * abx + aby * aby + abz * abz;
          let t = len2 > 0 ? ((pos[k] - o.ax) * abx + (pos[k + 1] - o.ay) * aby + (pos[k + 2] - o.az) * abz) / len2 : 0;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          cx = o.ax + abx * t; cy = o.ay + aby * t; cz = o.az + abz * t;
        }
        const dx = pos[k] - cx, dy = pos[k + 1] - cy, dz = pos[k + 2] - cz, r = o.r + thickness, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= r * r) continue;
        const d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d, nz = dz / d, push = r - d;
        pos[k] += nx * push; pos[k + 1] += ny * push; pos[k + 2] += nz * push;
        this._slide(k, nx, ny, nz, keep);
      }
      if (floorY !== null && pos[k + 1] < floorY + thickness) { pos[k + 1] = floorY + thickness; this._slide(k, 0, 1, 0, keep); }
    }
  }

  // after a push-out: drop the velocity going into the surface, and rub off some of the sideways speed
  _slide(k, nx, ny, nz, keep) {
    const {pos, prev} = this;
    const vx = pos[k] - prev[k], vy = pos[k + 1] - prev[k + 1], vz = pos[k + 2] - prev[k + 2];
    const into = vx * nx + vy * ny + vz * nz;
    const ox = into < 0 ? vx - nx * into : vx, oy = into < 0 ? vy - ny * into : vy, oz = into < 0 ? vz - nz * into : vz;
    prev[k] = pos[k] - ox * keep; prev[k + 1] = pos[k + 1] - oy * keep; prev[k + 2] = pos[k + 2] - oz * keep;
  }

  // ---- reading it back ----
  /** Unit normals per point, written into out (3 floats per point). Central differences, so it is cheap and smooth. */
  computeNormals(out) {
    const {pos, cols, rows} = this;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = (r * cols + c) * 3;
      const l = (r * cols + Math.max(c - 1, 0)) * 3, rr = (r * cols + Math.min(c + 1, cols - 1)) * 3;
      const u = (Math.max(r - 1, 0) * cols + c) * 3, dn = (Math.min(r + 1, rows - 1) * cols + c) * 3;
      const ax = pos[rr] - pos[l], ay = pos[rr + 1] - pos[l + 1], az = pos[rr + 2] - pos[l + 2];
      const bx = pos[dn] - pos[u], by = pos[dn + 1] - pos[u + 1], bz = pos[dn + 2] - pos[u + 2];
      let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax;   // (down) x (across): faces the same way as the triangles are wound
      const m = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      out[i] = nx / m; out[i + 1] = ny / m; out[i + 2] = nz / m;
    }
    return out;
  }
  /** The most any link is stretched past its rest length, as a ratio (0.05 = 5% too long). For tests and for tuning. */
  maxStretch() {
    let worst = 0;
    for (let j = 0; j < this.links; j++) {
      if (!this.lk[j] || !this.lstructural[j]) continue;
      const s = this._dist(this.la[j], this.lb[j]) / this.lrest[j] - 1;
      if (s > worst) worst = s;
    }
    return worst;
  }
  /** The fastest any point is moving, in metres per second (0 means it has settled). */
  maxSpeed() {
    let worst = 0;
    for (let i = 0; i < this.count * 3; i += 3) {
      const dx = this.pos[i] - this.prev[i], dy = this.pos[i + 1] - this.prev[i + 1], dz = this.pos[i + 2] - this.prev[i + 2];
      const v = Math.sqrt(dx * dx + dy * dy + dz * dz) / STEP * this.substeps;
      if (v > worst) worst = v;
    }
    return worst;
  }
  /** Triangle indices for drawing: two per quad. */
  indices() {
    const {cols, rows} = this, out = new (this.count > 65535 ? Uint32Array : Uint16Array)((cols - 1) * (rows - 1) * 6);
    let n = 0;
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1;
      out[n++] = a; out[n++] = d; out[n++] = b; out[n++] = b; out[n++] = d; out[n++] = e;
    }
    return out;
  }
  /** Texture coordinates, u along the width and v up the height. */
  uvs() {
    const out = new Float32Array(this.count * 2);
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) { const i = (r * this.cols + c) * 2; out[i] = c / (this.cols - 1); out[i + 1] = 1 - r / (this.rows - 1); }
    return out;
  }
}
