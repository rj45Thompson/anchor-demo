// Suds & Thunder: floppy bodies, no DOM and no three.js. Points joined by sticks, stepped with Verlet; they fall, bend and come to rest on the pavement.
const GRAV = 22;
const H = 1 / 120;

export class Ragdoll {
  // points: [[x, y, z, radius], ...]  sticks: [[a, b], ...]  kick(i) -> [vx, vy, vz], the speed point i starts with
  constructor(points, sticks, kick) {
    this.n = points.length;
    this.p = new Float32Array(this.n * 3); this.q = new Float32Array(this.n * 3); this.r = new Float32Array(this.n);
    points.forEach(([x, y, z, r], i) => {
      const v = kick(i);
      this.p.set([x, y, z], i * 3); this.q.set([x - v[0] * H, y - v[1] * H, z - v[2] * H], i * 3); this.r[i] = r;
    });
    this.sticks = sticks.map(([a, b]) => [a, b, Math.hypot(points[a][0] - points[b][0], points[a][1] - points[b][1], points[a][2] - points[b][2])]);
    this.t = 0; this.acc = 0; this.still = 0; this.asleep = false;
  }
  step(dt) {
    if (this.asleep) return false;
    this.acc = Math.min(this.acc + dt, 0.1);
    while (this.acc >= H) { this.acc -= H; this.tick(); }
    return true;
  }
  tick() {
    const {p, q, r} = this;
    let fastest = 0;
    for (let i = 0; i < this.n; i++) {
      const a = i * 3;
      for (let k = 0; k < 3; k++) {
        const v = (p[a + k] - q[a + k]) * 0.994;
        q[a + k] = p[a + k]; p[a + k] += v - (k === 1 ? GRAV * H * H : 0);
        fastest = Math.max(fastest, Math.abs(v));
      }
    }
    for (let it = 0; it < 6; it++) {
      for (const [a, b, len] of this.sticks) {
        const i = a * 3, j = b * 3, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2];
        const d = Math.hypot(dx, dy, dz) || 1e-9, k = (d - len) / d * 0.5;
        p[i] += dx * k; p[i + 1] += dy * k; p[i + 2] += dz * k;
        p[j] -= dx * k; p[j + 1] -= dy * k; p[j + 2] -= dz * k;
      }
      for (let i = 0; i < this.n; i++) {
        const a = i * 3;
        if (p[a + 1] < r[i]) { p[a + 1] = r[i]; q[a] += (p[a] - q[a]) * 0.12; q[a + 2] += (p[a + 2] - q[a + 2]) * 0.12; }   // the pavement, and its grip
        if (p[a + 2] < -0.3 + r[i]) p[a + 2] = -0.3 + r[i];   // the shop fronts
      }
    }
    this.t += H;
    this.still = fastest < 0.0016 ? this.still + H : 0;
    if (this.still > 0.5 || this.t > 6) this.asleep = true;
  }
}

// a whole fighter: hips 0, neck 1, crown 2, shoulders 3 4, elbows 5 6, hands 7 8, hip joints 9 10, knees 11 12, feet 13 14 (right before left)
export const BODY_STICKS = [[0, 1], [1, 2], [1, 3], [1, 4], [3, 4], [0, 3], [0, 4], [3, 5], [5, 7], [4, 6], [6, 8], [0, 9], [0, 10], [9, 10], [1, 9], [1, 10], [9, 11], [11, 13], [10, 12], [12, 14]];
// which two points carry each voxel part, and which way the part hangs from the first (+1 up its own y, -1 down it)
export const BODY_PARTS = {hips: [0, 1, 1], torso: [0, 1, 1], head: [1, 2, 1], upperR: [3, 5, -1], foreR: [5, 7, -1], upperL: [4, 6, -1], foreL: [6, 8, -1], thighR: [9, 11, -1], shinR: [11, 13, -1], thighL: [10, 12, -1], shinL: [12, 14, -1]};
export const LIMB_STICKS = [[0, 1], [1, 2]];
