// core/cloth/strands.js: hanging strands on a moving rigged body. Dreadlocks, braids, ponytails, ropes, bead curtains.
// Same family as cloth.js (plain ES module, no imports, typed arrays, seeded, fixed steps, capsule and sphere colliders from cloth.js's format).
// A strand is a chain of points. The first is nailed to the body (the scalp). The rest follow it: each point is pulled back toward
// where the hairstyle wants it (stiff at the root, loose at the tip), pushed by gravity and wind, kept at its length, and kept out of the body.
//
// Sizes are in "units" (the height of the head, from the head bone to the top of the skull, about 0.22 m on a person), so the same
// hairstyle fits a tall character and a short one. Gravity and wind are in real metres per second.

const mulberry32 = (a) => () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export const STEP = 1 / 60;

// One settings object per hairstyle. Everything a designer would turn is here.
export const STYLES = {
  dreadlocks: {count: 22, joints: 6, length: 1.8, radius: 0.105, taper: 0.2,    // radius and length in head units; taper 0.2: the tip is 80% as thick as the root (blunt)
    rows: 3, from: 60, to: 300, lat: [6, 26, 46],                              // roots on the scalp: rows, degrees round the head (0 = face), latitude of each row
    droop: 1.4, out: 0.25,                                                       // how fast the rest shape bends down, how far out it leaves the scalp
    stiffRoot: 0.14, stiffTip: 0.003, weight: [1.6, 2.6], damping: 0.94, drag: 1.0, jitter: 0.06,
    bendRoot: 22, bendTip: 40,                                                  // most the lock may bend at a joint, in degrees: stiffer at the root
    varyLength: 0.18, varyRadius: 0.2,                                          // each lock a little different (a fraction of the size, seeded)
    rootSink: 0.06},                                                            // the root starts this far inside the scalp, so it comes out from under hair, a cap or a band
  braid: {count: 1, joints: 9, length: 2.6, radius: 0.12, taper: 0.7, rows: 1, from: 175, to: 185, lat: [-5],
    droop: 0.2, out: 0.3, stiffRoot: 0.35, stiffTip: 0.03, weight: [1, 1.2], damping: 0.97, drag: 1.5, jitter: 0},
  ponytail: {count: 1, joints: 8, length: 2.2, radius: 0.28, taper: 0.8, rows: 1, from: 178, to: 182, lat: [25],
    droop: 0.35, out: 1.0, stiffRoot: 0.3, stiffTip: 0.02, weight: [1, 1.3], damping: 0.965, drag: 1.8, jitter: 0},
  rope: {count: 1, joints: 8, length: 3, radius: 0.06, taper: 0, rows: 1, from: 0, to: 0, lat: [0],
    droop: 0, out: 0, stiffRoot: 0, stiffTip: 0, weight: [1, 1], damping: 0.985, drag: 0.4, jitter: 0},
  beads: {count: 12, joints: 7, length: 3, radius: 0.04, taper: 0, rows: 1, from: 0, to: 0, lat: [0],
    droop: 0, out: 0, stiffRoot: 0, stiffTip: 0.004, weight: [1, 1], damping: 0.98, drag: 0.6, jitter: 0},
};

const rotate = (q, x, y, z) => {   // vector by unit quaternion (qx, qy, qz, qw)
  const ix = q[3] * x + q[1] * z - q[2] * y, iy = q[3] * y + q[2] * x - q[0] * z, iz = q[3] * z + q[0] * y - q[1] * x, iw = -q[0] * x - q[1] * y - q[2] * z;
  return [ix * q[3] + iw * -q[0] + iy * -q[2] - iz * -q[1], iy * q[3] + iw * -q[1] + iz * -q[0] - ix * -q[2], iz * q[3] + iw * -q[2] + ix * -q[1] - iy * -q[0]];
};

export class Strands {
  /**
   * style: a STYLES entry or your own. headRadius: scalp radius in units (default 0.5). All geometry is laid out in an aligned frame:
   * x to the character's left, y up, z forward, origin at the head bone. Call bindFrame() if the bone's own axes are turned.
   */
  constructor(style = STYLES.dreadlocks, {seed = 1, gravity = -9.8, headRadius = 0.5, headCenterY = 0.5} = {}) {
    const s = this.style = {...style};
    this.count = s.count; this.joints = s.joints; this.seed = seed; this.gravity = gravity;
    const J = this.J = s.joints + 1, n = this.n = s.count * J;               // points per strand, points in all (point 0 of each strand is the root)
    this.rootLocal = new Float64Array(s.count * 3);                           // where each strand starts, in head units
    this.restLocal = new Float64Array(n * 3);                                 // where every point wants to be, in head units
    this.pos = new Float64Array(n * 3); this.prev = new Float64Array(n * 3);
    this.rest = new Float64Array(n * 3);                                      // rest this step, in the world
    this.last = new Float64Array(n * 3);                                      // the state one step ago, for smooth drawing
    this.positions = new Float32Array(n * 3);                                 // what to draw (blended between steps)
    this.swS = new Float64Array(n).map((_, i) => Math.sin(i * 1.3)); this.swC = new Float64Array(n).map((_, i) => Math.cos(i * 1.3));
    this.lenScale = new Float64Array(s.count).fill(1); this.radScale = new Float64Array(s.count).fill(1);
    this.segLen = new Float64Array(n); this.stiff = new Float64Array(n); this.wt = new Float64Array(n); this.rad = new Float32Array(n);
    this.colliders = [];
    this.frame = {p: [0, 0, 0], q: [0, 0, 0, 1], unit: 0.22}; this.framed = false;
    this.from = {p: [0, 0, 0], q: [0, 0, 0, 1]};                              // where the head was at the end of the last update(), to glide to the new one
    this.wind = [0, 0, 0]; this.gust = 0; this.time = 0; this.acc = 0; this.lod = 0; this.skip = 0; this.steps = 0;
    this.bendRoot = s.bendRoot || 0; this.bendTip = s.bendTip || s.bendRoot || 0;
    this.maxJump = 0.6;                                                       // a root that moves more than this in one update is a teleport: snap
    const rand = mulberry32(seed); this.phase = Array.from({length: 4}, () => rand() * 6.283);
    this.headRadius = headRadius; this.headCenterY = headCenterY;
    this._layout(rand, headRadius, headCenterY);
  }

  _layout(rand, Rh, cy) {
    const s = this.style, J = this.J, C = this.count, rows = Math.max(1, s.rows);
    for (let i = 0; i < C; i++) {
      const row = i % rows, per = Math.ceil(C / rows), col = (i / rows) | 0;
      const t = per > 1 ? col / (per - 1) : 0.5, th = (s.from + (s.to - s.from) * t + (row % 2 ? 0.5 : 0) * (s.to - s.from) / Math.max(per, 1) + (rand() - 0.5) * s.jitter * 100 * 0.25) * Math.PI / 180;
      const lat = (s.lat[row % s.lat.length] + (rand() - 0.5) * s.jitter * 100 * 0.2) * Math.PI / 180;
      const nx = Math.cos(lat) * Math.sin(th), ny = Math.sin(lat), nz = Math.cos(lat) * Math.cos(th);   // outward normal at the scalp
      const sink = s.rootSink || 0, lenK = this.lenScale[i] = 1 + (rand() - 0.5) * 2 * (s.varyLength || 0), radK = this.radScale[i] = 1 + (rand() - 0.5) * 2 * (s.varyRadius || 0);
      this.rootLocal.set([nx * (Rh - sink), cy + ny * (Rh - sink), nz * (Rh - sink)], i * 3);
      // march the rest shape: leaves the scalp outward and down, then bends toward straight down
      let dx = nx * s.out * (s.out ? 1 : 0), dy = ny * s.out - 1 + (s.out ? 0.4 : 0), dz = nz * s.out; if (!s.out) { dx = 0; dy = -1; dz = 0; }
      let l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
      let x = nx * Rh, y = cy + ny * Rh, z = nz * Rh; const seg = s.length * lenK / s.joints;
      this.restLocal.set([nx * (Rh - sink), cy + ny * (Rh - sink), nz * (Rh - sink)], i * J * 3);
      for (let k = 1; k < J; k++) {
        const o = i * J + k;
        x += dx * seg; y += dy * seg; z += dz * seg;
        this.restLocal.set([x, y, z], o * 3);
        dy -= s.droop; l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
        const u = (k - 1) / Math.max(1, J - 2);
        this.stiff[o] = s.stiffRoot + (s.stiffTip - s.stiffRoot) * u;
        this.wt[o] = s.weight[0] + (s.weight[1] - s.weight[0]) * u;
        this.segLen[o] = k === 1 ? Math.hypot(x - nx * (Rh - sink), y - (cy + ny * (Rh - sink)), z - nz * (Rh - sink)) : seg;
      }
      for (let k = 0; k < J; k++) this.rad[i * J + k] = s.radius * radK * (1 - s.taper * (k / (J - 1)));
    }
  }

  /** If the head bone's own axes are not (x left, y up, z forward) in the bind pose, give the rotation (qx,qy,qz,qw) that takes the aligned frame to the bone's frame. Call once, before the first update. */
  bindFrame(q) {
    this.bindQ = q.slice();   // kept so a band or a cap can sit in the same frame
    for (const arr of [this.rootLocal, this.restLocal]) for (let i = 0; i < arr.length; i += 3) { const r = rotate(q, arr[i], arr[i + 1], arr[i + 2]); arr[i] = r[0]; arr[i + 1] = r[1]; arr[i + 2] = r[2]; }
    return this;
  }

  // ---- the body ----
  /** Every frame, before step(): where the head is. p = bone world position, q = bone world quaternion (x,y,z,w), unit = head height in metres (bone to top of skull). */
  setFrame(px, py, pz, qx, qy, qz, qw, unit) {
    const f = this.frame, jump = this.framed ? Math.hypot(px - f.p[0], py - f.p[1], pz - f.p[2]) : Infinity;
    if (jump > this.maxJump) { f.p[0] = px; f.p[1] = py; f.p[2] = pz; f.q[0] = qx; f.q[1] = qy; f.q[2] = qz; f.q[3] = qw; if (unit) f.unit = unit; this.reset(); this._sync(); this.framed = true; return; }
    f.p[0] = px; f.p[1] = py; f.p[2] = pz; f.q[0] = qx; f.q[1] = qy; f.q[2] = qz; f.q[3] = qw; if (unit) f.unit = unit;   // a teleport, a respawn, the first frame: do not stretch from the old place
    this.framed = true;
  }
  // colliders glide with the head: remember their numbers (x,y,z,r or ax..bz,r) and blend between the old and the new
  _snap(out) {
    const cs = this.colliders; let n = 0;
    for (const o of cs) n += o.type === 'sphere' ? 3 : 6;
    if (!out || out.length !== n) out = new Float64Array(n);
    let i = 0;
    for (const o of cs) { if (o.type === 'sphere') { out[i++] = o.x; out[i++] = o.y; out[i++] = o.z; } else { out[i++] = o.ax; out[i++] = o.ay; out[i++] = o.az; out[i++] = o.bx; out[i++] = o.by; out[i++] = o.bz; } }
    return out;
  }
  _put(src, from, a) {   // colliders = from + (src - from) * a
    const cs = this.colliders; let i = 0;
    for (const o of cs) {
      if (o.type === 'sphere') { o.x = from[i] + (src[i] - from[i]) * a; o.y = from[i + 1] + (src[i + 1] - from[i + 1]) * a; o.z = from[i + 2] + (src[i + 2] - from[i + 2]) * a; i += 3; }
      else { o.ax = from[i] + (src[i] - from[i]) * a; o.ay = from[i + 1] + (src[i + 1] - from[i + 1]) * a; o.az = from[i + 2] + (src[i + 2] - from[i + 2]) * a; o.bx = from[i + 3] + (src[i + 3] - from[i + 3]) * a; o.by = from[i + 4] + (src[i + 4] - from[i + 4]) * a; o.bz = from[i + 5] + (src[i + 5] - from[i + 5]) * a; i += 6; }
    }
  }
  _sync() { const f = this.frame, g = this.from; g.p[0] = f.p[0]; g.p[1] = f.p[1]; g.p[2] = f.p[2]; g.q[0] = f.q[0]; g.q[1] = f.q[1]; g.q[2] = f.q[2]; g.q[3] = f.q[3]; }
  /** Put every strand at its rest shape on the head, at rest. */
  reset() {
    if (!this.framed) { this._pendingReset = true; return; }
    this._restWorld(); this._sync(); this._collFrom = Float64Array.from(this._snap());
    this.pos.set(this.rest); this.prev.set(this.rest); this.last.set(this.rest); this.positions.set(this.rest); this.acc = 0; this._pendingReset = false;
  }
  addSphere(x, y, z, r) { const c = {type: 'sphere', x, y, z, r}; this.colliders.push(c); return c; }
  addCapsule(ax, ay, az, bx, by, bz, r) { const c = {type: 'capsule', ax, ay, az, bx, by, bz, r}; this.colliders.push(c); return c; }
  clearColliders() { this.colliders.length = 0; }
  setWind(x, y, z, gust = 0) { this.wind[0] = x; this.wind[1] = y; this.wind[2] = z; this.gust = gust; }

  _restWorld() {
    const f = this.frame, u = f.unit, q = f.q, restL = this.restLocal, rest = this.rest, qx = q[0], qy = q[1], qz = q[2], qw = q[3], px = f.p[0], py = f.p[1], pz = f.p[2];
    for (let i = 0; i < this.n; i++) {
      const k = i * 3, x = restL[k] * u, y = restL[k + 1] * u, z = restL[k + 2] * u;
      // v + 2 * cross(q.xyz, cross(q.xyz, v) + qw * v)
      const tx = qy * z - qz * y + qw * x, ty = qz * x - qx * z + qw * y, tz = qx * y - qy * x + qw * z;
      rest[k] = px + x + 2 * (qy * tz - qz * ty); rest[k + 1] = py + y + 2 * (qz * tx - qx * tz); rest[k + 2] = pz + z + 2 * (qx * ty - qy * tx);
    }
  }

  // ---- time ----
  /** Advance by dt seconds of real time. Fixed 1/60 s steps inside, drawing is blended between them, so 30, 60 and 120 fps look the same. A long frame is capped. */
  step(dt) {
    if (!this.framed) return;
    if (this._pendingReset) this.reset();
    if (dt > 0.25) { this.reset(); return; }                  // came back after a long pause (a tab change): settle, do not fast-forward
    this.acc += Math.min(dt, 0.1);
    const f = this.frame, g = this.from, due = Math.min(6, Math.floor(this.acc / STEP + 1e-9));
    const fp = this._fp || (this._fp = [0, 0, 0]), fq = this._fq || (this._fq = [0, 0, 0, 0]);
    fp[0] = f.p[0]; fp[1] = f.p[1]; fp[2] = f.p[2]; fq[0] = f.q[0]; fq[1] = f.q[1]; fq[2] = f.q[2]; fq[3] = f.q[3];
    const cNow = this._cNow = this._snap(this._cNow), cOld = this._collFrom && this._collFrom.length === cNow.length ? this._collFrom : cNow;
    for (let j = 1; j <= due; j++) {   // the head glides from where it was to where it is now over the steps, so the frame rate does not change the picture
      const a = j / due; for (let c = 0; c < 3; c++) f.p[c] = g.p[c] + (fp[c] - g.p[c]) * a;
      let d = g.q[0] * fq[0] + g.q[1] * fq[1] + g.q[2] * fq[2] + g.q[3] * fq[3], sg = d < 0 ? -1 : 1, l = 0;
      for (let c = 0; c < 4; c++) { f.q[c] = g.q[c] + (fq[c] * sg - g.q[c]) * a; l += f.q[c] * f.q[c]; } l = Math.sqrt(l) || 1; for (let c = 0; c < 4; c++) f.q[c] /= l;
      this._put(cNow, cOld, a);
      this.acc -= STEP; this.last.set(this.pos); this._advance();
    }
    this._put(cNow, cNow, 0);
    for (let c = 0; c < 3; c++) f.p[c] = fp[c]; for (let c = 0; c < 4; c++) f.q[c] = fq[c];
    if (this.acc >= STEP) this.acc = 0;                      // more than six steps owed: drop the rest
    if (due > 0) { this._sync(); if (!this._collFrom || this._collFrom.length !== cNow.length) this._collFrom = new Float64Array(cNow.length); this._collFrom.set(cNow); }   // the glide starts from here next time; with no step due (120 fps) it keeps its older start so no motion is lost
    // blend for drawing; the roots follow the body exactly (they are nailed to it), the rest is blended between the last two steps
    this._restWorld();
    const a = this.acc / STEP, p = this.pos, l = this.last, o = this.positions, J = this.J, rest = this.rest;
    for (let i = 0; i < this.n; i++) {
      const k = i * 3;
      if (i % J === 0) { o[k] = rest[k]; o[k + 1] = rest[k + 1]; o[k + 2] = rest[k + 2]; }
      else { o[k] = l[k] + (p[k] - l[k]) * a; o[k + 1] = l[k + 1] + (p[k + 1] - l[k + 1]) * a; o[k + 2] = l[k + 2] + (p[k + 2] - l[k + 2]) * a; }
    }
  }

  _advance() {
    this.time += STEP; this.steps++;
    if (this.lod >= 2) return;                                // far away and still
    if (this.lod === 1 && (this.steps & 1)) return;           // far away: every second step
    const {pos, prev, rest, J, n, wt, stiff, segLen, style: s, frame: f} = this, h = STEP * (this.lod === 1 ? 2 : 1), hh = h * h;
    this._restWorld();
    const g = this.gravity, d = Math.pow(s.damping, h / STEP), unit = f.unit;
    const wind = this.wind, gust = 1 + this.gust * (Math.sin(this.time * 1.9 + this.phase[0]) * 0.5 + Math.sin(this.time * 0.7 + this.phase[1]) * 0.5);
    const gs = this.gust * 0.5, sa = Math.sin(this.time * 3.3 + this.phase[2]), ca = Math.cos(this.time * 3.3 + this.phase[2]);
    for (let c = 0; c < this.count; c++) {
      const i0 = c * J, k0 = i0 * 3;
      pos[k0] = prev[k0] = rest[k0]; pos[k0 + 1] = prev[k0 + 1] = rest[k0 + 1]; pos[k0 + 2] = prev[k0 + 2] = rest[k0 + 2];
      for (let i = i0 + 1; i < i0 + J; i++) {
        const k = i * 3, sway = 1 + gs * (sa * this.swC[i] + ca * this.swS[i]), dr = s.drag * gust * sway;   // sin(time * 3.3 + i * 1.3 + phase) without a sin per point
        const ax = wind[0] * dr, ay = g * wt[i] + wind[1] * dr, az = wind[2] * dr;
        const x = pos[k], y = pos[k + 1], z = pos[k + 2];
        let nx = x + (x - prev[k]) * d + ax * hh, ny = y + (y - prev[k + 1]) * d + ay * hh, nz = z + (z - prev[k + 2]) * d + az * hh;
        prev[k] = x; prev[k + 1] = y; prev[k + 2] = z;
        const sp = stiff[i];
        pos[k] = nx + (rest[k] - nx) * sp; pos[k + 1] = ny + (rest[k + 1] - ny) * sp; pos[k + 2] = nz + (rest[k + 2] - nz) * sp;
      }
    }
    this._boxes(unit);
    this._chain(unit);
    // nothing may be NaN or far from its root: if it is, snap that strand back (an explosion cannot outlive one step)
    for (let i = 0; i < this.count; i++) {
      const b = i * J * 3; let bad = false;
      const reach = s.length * unit * 1.5 + 0.05;
      for (let k = 1; k < J && !bad; k++) {
        const o = b + k * 3;
        if (!(Math.abs(pos[o]) < 1e7) || !(Math.abs(pos[o + 1]) < 1e7) || !(Math.abs(pos[o + 2]) < 1e7)) bad = true;
        else if (Math.hypot(pos[o] - pos[b], pos[o + 1] - pos[b + 1], pos[o + 2] - pos[b + 2]) > reach) bad = true;
      }
      if (bad) for (let k = 0; k < J * 3; k++) { pos[b + k] = prev[b + k] = rest[b + k]; }
    }
  }

  // a box round each collider, grown by the thickest lock: a point outside it cannot touch (most points, most of the time)
  _boxes(unit) {
    const cs = this.colliders, nc = cs.length; if (!this.bb || this.bb.length < nc * 6) this.bb = new Float64Array(nc * 6 + 6);
    const m = this.style.radius * unit * 0.6, bb = this.bb;
    for (let c = 0; c < nc; c++) {
      const o = cs[c], r = o.r + m, k = c * 6;
      if (o.type === 'sphere') { bb[k] = o.x - r; bb[k + 1] = o.y - r; bb[k + 2] = o.z - r; bb[k + 3] = o.x + r; bb[k + 4] = o.y + r; bb[k + 5] = o.z + r; }
      else { bb[k] = Math.min(o.ax, o.bx) - r; bb[k + 1] = Math.min(o.ay, o.by) - r; bb[k + 2] = Math.min(o.az, o.bz) - r; bb[k + 3] = Math.max(o.ax, o.bx) + r; bb[k + 4] = Math.max(o.ay, o.by) + r; bb[k + 5] = Math.max(o.az, o.bz) + r; }
    }
  }
  // Follow the leader: each point is put its segment length from the one before it (so a strand cannot stretch), and then pushed out of the
  // body. The next point follows the pushed one, so a lock that hits the shoulder bends round it instead of tearing.
  _chain(unit) {
    const {pos, J, n, segLen, colliders, rad} = this, nc = colliders.length;
    for (let i = 0; i < n; i++) {
      if (i % J === 0) continue;
      const k = i * 3, a = k - 3, L = segLen[i] * unit;
      const dx = pos[k] - pos[a], dy = pos[k + 1] - pos[a + 1], dz = pos[k + 2] - pos[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < 1e-9) pos[k + 1] = pos[a + 1] - L;
      else { const f = L / d; pos[k] = pos[a] + dx * f; pos[k + 1] = pos[a + 1] + dy * f; pos[k + 2] = pos[a + 2] + dz * f; }
      const jk = i % J;
      if (jk >= 2 && this.bendRoot) {   // bending stiffness: the new piece may turn only so far from the piece before it (stiffer at the root)
        const pk = k - 3, pp = k - 6, ux = pos[pk] - pos[pp], uy = pos[pk + 1] - pos[pp + 1], uz = pos[pk + 2] - pos[pp + 2], ul = Math.hypot(ux, uy, uz) || 1;
        let vx = pos[k] - pos[pk], vy = pos[k + 1] - pos[pk + 1], vz = pos[k + 2] - pos[pk + 2]; const vl = Math.hypot(vx, vy, vz) || 1;
        const cosA = (ux * vx + uy * vy + uz * vz) / (ul * vl), lim = Math.cos((this.bendRoot + (this.bendTip - this.bendRoot) * ((jk - 2) / Math.max(1, J - 3))) * Math.PI / 180);
        if (cosA < lim) {   // turn v toward u until the angle is the limit: v' = cos(l) u + sin(l) w, w = unit part of v perpendicular to u
          const ex = ux / ul, ey = uy / ul, ez = uz / ul, d = vx * ex + vy * ey + vz * ez;
          let wx = vx - d * ex, wy = vy - d * ey, wz = vz - d * ez; const wl = Math.hypot(wx, wy, wz) || 1; wx /= wl; wy /= wl; wz /= wl;
          const sn = Math.sqrt(Math.max(0, 1 - lim * lim)), L = segLen[i] * unit;
          pos[k] = pos[pk] + (ex * lim + wx * sn) * L; pos[k + 1] = pos[pk + 1] + (ey * lim + wy * sn) * L; pos[k + 2] = pos[pk + 2] + (ez * lim + wz * sn) * L;
        }
      }
      if (!nc) continue;
      const kk = i % J, r0 = rad[i] * unit * 0.6 * (kk > 3 ? 1 : (kk - 1) / 3);   // the first joints may sit right on the scalp: no thickness there
      const bb = this.bb;
      for (let c = 0; c < nc; c++) {
        const b6 = c * 6;
        if (pos[k] < bb[b6] || pos[k] > bb[b6 + 3] || pos[k + 1] < bb[b6 + 1] || pos[k + 1] > bb[b6 + 4] || pos[k + 2] < bb[b6 + 2] || pos[k + 2] > bb[b6 + 5]) continue;
        const o = colliders[c]; let cx, cy, cz;
        if (o.type === 'sphere') { cx = o.x; cy = o.y; cz = o.z; }
        else {
          const abx = o.bx - o.ax, aby = o.by - o.ay, abz = o.bz - o.az, l2 = abx * abx + aby * aby + abz * abz;
          let t = l2 > 0 ? ((pos[k] - o.ax) * abx + (pos[k + 1] - o.ay) * aby + (pos[k + 2] - o.az) * abz) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
          cx = o.ax + abx * t; cy = o.ay + aby * t; cz = o.az + abz * t;
        }
        const ex = pos[k] - cx, ey = pos[k + 1] - cy, ez = pos[k + 2] - cz, r = o.r + r0, d2 = ex * ex + ey * ey + ez * ez;
        if (d2 >= r * r) continue;
        const e = Math.sqrt(d2) || 1e-6, push = (r - e) / e;
        pos[k] += ex * push; pos[k + 1] += ey * push; pos[k + 2] += ez * push;
      }
    }
  }

  // ---- reading it back ----
  /** Point `k` (0 = root) of strand `i` into out[0..2], drawing position. */
  point(i, k, out = [0, 0, 0]) { const o = (i * this.J + k) * 3; out[0] = this.positions[o]; out[1] = this.positions[o + 1]; out[2] = this.positions[o + 2]; return out; }
  /** Longest any strand has stretched past its length, as a ratio (for tests). */
  maxStretch() {
    let w = 0; const u = this.frame.unit;
    for (let i = 0; i < this.n; i++) { if (i % this.J === 0) continue; const k = i * 3, a = k - 3, d = Math.hypot(this.pos[k] - this.pos[a], this.pos[k + 1] - this.pos[a + 1], this.pos[k + 2] - this.pos[a + 2]); w = Math.max(w, d / (this.segLen[i] * u) - 1); }
    return w;
  }
  /** Deepest any point is inside any collider, in metres (for tests and for the checker). */
  deepest() {
    let w = 0; const u = this.frame.unit;
    for (let i = 0; i < this.n; i++) {
      if (i % this.J === 0) continue; const k = i * 3, px = this.pos[k], py = this.pos[k + 1], pz = this.pos[k + 2];
      for (const o of this.colliders) {
        let cx, cy, cz;
        if (o.type === 'sphere') { cx = o.x; cy = o.y; cz = o.z; } else {
          const abx = o.bx - o.ax, aby = o.by - o.ay, abz = o.bz - o.az, l2 = abx * abx + aby * aby + abz * abz; let t = l2 > 0 ? ((px - o.ax) * abx + (py - o.ay) * aby + (pz - o.az) * abz) / l2 : 0; t = Math.min(1, Math.max(0, t));
          cx = o.ax + abx * t; cy = o.ay + aby * t; cz = o.az + abz * t;
        }
        w = Math.max(w, o.r + this.rad[i] * u * 0.6 * ((i % this.J) > 3 ? 1 : ((i % this.J) - 1) / 3) - Math.hypot(px - cx, py - cy, pz - cz));
      }
    }
    return w;
  }
}
