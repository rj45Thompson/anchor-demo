// Suds & Thunder: ragdolls, no DOM and no three.js.
// Method: particles joined by distance constraints and stepped with Verlet (Jakobsen, "Advanced Character Physics", GDC 2001), with mass per particle and
// small substeps with few solver passes (Macklin et al., "Small Steps in Physics Simulation", 2019). Elbows, knees, neck and spine are held in human range
// by one-sided distance limits. Notes and sources: RAGDOLL.md.
const GRAV = 19;
const H = 1 / 240;

export class Ragdoll {
  // points: [[x, y, z, radius], ...]   sticks: [[a, b], ...]   kick(i) -> [vx, vy, vz], the speed point i starts with
  // opts.mass: weight per point. opts.limits: [[a, b, min, max]] in shares of the points' starting reach (see bodyLimits)
  constructor(points, sticks, kick, opts = {}) {
    this.n = points.length;
    this.p = new Float32Array(this.n * 3); this.q = new Float32Array(this.n * 3); this.r = new Float32Array(this.n); this.w = new Float32Array(this.n);
    points.forEach(([x, y, z, r], i) => {
      const v = kick(i);
      this.p.set([x, y, z], i * 3); this.q.set([x - v[0] * H, y - v[1] * H, z - v[2] * H], i * 3); this.r[i] = r; this.w[i] = 1 / (opts.mass?.[i] ?? 1);
    });
    this.sticks = sticks.map(([a, b]) => [a, b, Math.hypot(points[a][0] - points[b][0], points[a][1] - points[b][1], points[a][2] - points[b][2])]);
    this.limits = opts.limits || [];
    this.t = 0; this.acc = 0; this.still = 0; this.asleep = false;
  }
  step(dt) {
    if (this.asleep) return false;
    this.acc = Math.min(this.acc + dt, 0.06);
    while (this.acc >= H) { this.acc -= H; this.tick(); }
    return true;
  }
  // slides the whole body along the pavement, without giving it speed
  shift(dx, dz) { for (let i = 0; i < this.n; i++) { this.p[i * 3] += dx; this.q[i * 3] += dx; this.p[i * 3 + 2] += dz; this.q[i * 3 + 2] += dz; } }
  solve(a, b, min, max) {
    const {p, w} = this, i = a * 3, j = b * 3, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2];
    const d = Math.hypot(dx, dy, dz) || 1e-9, want = d < min ? min : d > max ? max : d;
    if (want === d) return;
    const k = (d - want) / d / (w[a] + w[b]);
    p[i] += dx * k * w[a]; p[i + 1] += dy * k * w[a]; p[i + 2] += dz * k * w[a];
    p[j] -= dx * k * w[b]; p[j + 1] -= dy * k * w[b]; p[j + 2] -= dz * k * w[b];
  }
  tick() {
    const {p, q, r} = this;
    let fastest = 0;
    for (let i = 0; i < this.n; i++) {
      const a = i * 3;
      for (let k = 0; k < 3; k++) {
        const v = (p[a + k] - q[a + k]) * 0.9985;
        q[a + k] = p[a + k]; p[a + k] += v - (k === 1 ? GRAV * H * H : 0);
        fastest = Math.max(fastest, Math.abs(v));
      }
    }
    for (let it = 0; it < 3; it++) {
      for (const [a, b, min, max] of this.limits) this.solve(a, b, min, max);
      for (const [a, b, len] of this.sticks) this.solve(a, b, len, len);
      for (let i = 0; i < this.n; i++) {
        const a = i * 3;
        if (p[a + 1] < r[i]) {
          const vy = p[a + 1] - q[a + 1];
          p[a + 1] = r[i];
          if (it === 0 && vy < -0.008) q[a + 1] = p[a + 1] + vy * 0.22;   // a hard landing bounces a little
          q[a] += (p[a] - q[a]) * 0.035; q[a + 2] += (p[a + 2] - q[a + 2]) * 0.035;   // friction
        }
        if (p[a + 2] < -0.3 + r[i]) p[a + 2] = -0.3 + r[i];   // the shop fronts
      }
    }
    this.t += H;
    this.still = fastest < 0.0011 ? this.still + H : 0;
    if (this.still > 0.6 || this.t > 8) this.asleep = true;
  }
}

// a whole fighter: hips 0, neck 1, crown 2, shoulders 3 4, elbows 5 6, hands 7 8, hip joints 9 10, knees 11 12, feet 13 14 (right before left)
export const BODY_STICKS = [[0, 1], [1, 2], [1, 3], [1, 4], [3, 4], [0, 3], [0, 4], [3, 5], [5, 7], [4, 6], [6, 8], [0, 9], [0, 10], [9, 10], [1, 9], [1, 10], [9, 11], [11, 13], [10, 12], [12, 14]];
export const BODY_MASS = [5, 4, 2.4, 2, 2, 1, 1, 0.7, 0.7, 2.5, 2.5, 1.6, 1.6, 1, 1];
// human range: an arm folds to about a third of its length, a leg to about 0.45, the neck bends about 55 degrees, knees do not cross
export function bodyLimits(points) {
  const d = (a, b) => Math.hypot(points[a][0] - points[b][0], points[a][1] - points[b][1], points[a][2] - points[b][2]);
  const out = [], add = (a, b, c, lo) => { const L = d(a, b) + d(b, c); out.push([a, c, L * lo, L]); };
  add(3, 5, 7, 0.36); add(4, 6, 8, 0.36);
  add(9, 11, 13, 0.46); add(10, 12, 14, 0.46);
  add(0, 1, 2, 0.88);
  add(1, 9, 11, 0.5); add(1, 10, 12, 0.5);
  out.push([11, 12, 0.16, 1.1], [13, 14, 0.14, 1.6], [7, 0, 0.2, 9], [8, 0, 0.2, 9], [2, 0, 0.55, 9]);
  return out;
}
// which two points carry each voxel part
export const BODY_PARTS = {hips: [0, 1], torso: [0, 1], head: [1, 2], upperR: [3, 5], foreR: [5, 7], upperL: [4, 6], foreL: [6, 8], thighR: [9, 11], shinR: [11, 13], thighL: [10, 12], shinL: [12, 14]};
export const LIMB_STICKS = [[0, 1], [1, 2]];
