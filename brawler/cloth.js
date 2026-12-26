// Cheap cloth: loose strips (the headband tails) as verlet chains, drawn as ONE merged ribbon mesh. View only: the sim never sees it.
//   strips are pinned at a point on a bone, hang under gravity, blow a little in the street wind, whip when the pin moves fast (kick, spin, fall),
//   are pushed out of two body spheres (head, chest) so they do not go through the body, step at a fixed 1/60 (catch-up max 3), reset on a teleport,
//   and switch themselves off when the frame rate falls under 45 (cloth.ms is the measured cost per frame, for the play log).
const SEG = 6, MAX_STRIPS = 12, H = 1 / 60;

export class Cloth {
  constructor(T) {
    this.T = T; this.state = new Map(); this.ms = 0; this.on = true; this.fps = 60; this.slow = 0; this.fast = 0; this.t = 0;
    const nv = MAX_STRIPS * (SEG + 1) * 2, ni = MAX_STRIPS * SEG * 6;
    const g = new T.BufferGeometry(); this.pos = new Float32Array(nv * 3); this.col = new Float32Array(nv * 3);
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('color', new T.BufferAttribute(this.col, 3).setUsage(T.DynamicDrawUsage));
    const idx = new Uint16Array(ni); let k = 0;
    for (let s = 0; s < MAX_STRIPS; s++) for (let i = 0; i < SEG; i++) { const a = (s * (SEG + 1) + i) * 2; idx.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], k); k += 6; }
    g.setIndex(new T.BufferAttribute(idx, 1));
    this.mesh = new T.Mesh(g, new T.MeshBasicMaterial({vertexColors: true, side: T.DoubleSide, fog: false}));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.visible = false;
  }
  // entries: [{key, anchor: Vector3 (world), right: Vector3 (world unit), len, w, color: [r,g,b], spheres: [[x,y,z,r], ...], wind: [x,z]}]
  update(dt, entries) {
    const t0 = performance.now();
    // frame rate watch: slow for 1.5 s -> off; fast again for 3 s -> on
    const inst = 1 / Math.max(dt, 1e-3); this.fps += (inst - this.fps) * Math.min(1, dt * 2);
    if (this.fps < 45) { this.slow += dt; this.fast = 0; } else if (this.fps > 55) { this.fast += dt; this.slow = 0; }
    if (this.force) { this.on = true; this.slow = 0; } else if (this.on && this.slow > 1.5) this.on = false; else if (!this.on && this.fast > 3) this.on = true;
    this.mesh.visible = this.on && entries.length > 0;
    if (!this.on) { this.ms = 0; return; }
    this.acc = Math.min((this.acc || 0) + dt, 3 * H); let steps = 0;
    while (this.acc >= H) { this.acc -= H; steps++; this.t += H; for (const e of entries) this.step(e); }
    this.pos.fill(0, entries.length * (SEG + 1) * 6);
    entries.slice(0, MAX_STRIPS).forEach((e, s) => this.write(e, s));
    const gm = this.mesh.geometry; gm.attributes.position.needsUpdate = true; gm.attributes.color.needsUpdate = true;
    this.ms += (performance.now() - t0 - this.ms) * 0.1;
  }
  get(e) {
    let st = this.state.get(e.key);
    if (!st) { st = {p: new Float32Array((SEG + 1) * 3), q: new Float32Array((SEG + 1) * 3), a: [0, 0, 0], init: false}; this.state.set(e.key, st); }
    return st;
  }
  step(e) {
    const st = this.get(e), p = st.p, q = st.q, A = e.anchor, L = e.len / SEG;
    if (!st.init || Math.hypot(A.x - st.a[0], A.y - st.a[1], A.z - st.a[2]) > 1.6) {   // first frame or a teleport: hang straight down from the pin
      for (let i = 0; i <= SEG; i++) { p[i * 3] = q[i * 3] = A.x; p[i * 3 + 1] = q[i * 3 + 1] = A.y - i * L; p[i * 3 + 2] = q[i * 3 + 2] = A.z; }
      st.init = true;
    }
    st.a[0] = A.x; st.a[1] = A.y; st.a[2] = A.z;
    p[0] = A.x; p[1] = A.y; p[2] = A.z; q[0] = A.x; q[1] = A.y; q[2] = A.z;   // the pin is exact
    const gust = 0.5 + 0.5 * Math.sin(this.t * 0.9 + e.key.length), wx = e.wind[0] * (0.4 + gust) + (e.pull ? e.pull[0] : 0), wz = e.wind[1] * (0.4 + gust) + (e.pull ? e.pull[1] : 0);   // wind plus a soft pull backwards (away from the face)
    for (let i = 1; i <= SEG; i++) {
      const o = i * 3, vx = (p[o] - q[o]) * 0.955, vy = (p[o + 1] - q[o + 1]) * 0.955, vz = (p[o + 2] - q[o + 2]) * 0.955;
      q[o] = p[o]; q[o + 1] = p[o + 1]; q[o + 2] = p[o + 2];
      p[o] += vx + wx * H * H; p[o + 1] += vy - 7.5 * H * H; p[o + 2] += vz + wz * H * H;
    }
    for (let it = 0; it < 4; it++) {
      for (let i = 0; i < SEG; i++) {   // keep every piece its length; the first point does not move
        const a = i * 3, b = a + 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.hypot(dx, dy, dz) || 1e-6, k = (d - L) / d, ka = i === 0 ? 0 : 0.5, kb = i === 0 ? 1 : 0.5;
        p[a] += dx * k * ka; p[a + 1] += dy * k * ka; p[a + 2] += dz * k * ka; p[b] -= dx * k * kb; p[b + 1] -= dy * k * kb; p[b + 2] -= dz * k * kb;
      }
      if (e.face) for (let i = 1; i <= SEG; i++) { const o = i * 3; if ((p[o] - e.hx) * e.face > -0.012) { p[o] = e.hx - 0.012 * e.face; q[o] = p[o]; } }   // the tail never crosses the plane of the head (it lies over cheek and throat, a red scarf in the face)
      for (let i = 1; i <= SEG; i++) for (const cp of e.capsules || []) {   // neck and shoulders: a capsule a-b of radius r
        const o = i * 3, abx = cp[3] - cp[0], aby = cp[4] - cp[1], abz = cp[5] - cp[2], l2 = abx * abx + aby * aby + abz * abz || 1e-6;
        let t = ((p[o] - cp[0]) * abx + (p[o + 1] - cp[1]) * aby + (p[o + 2] - cp[2]) * abz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const cx = cp[0] + abx * t, cy = cp[1] + aby * t, cz = cp[2] + abz * t, dx = p[o] - cx, dy = p[o + 1] - cy, dz = p[o + 2] - cz, d = Math.hypot(dx, dy, dz);
        if (d < cp[6]) { const k = (cp[6] - d) / (d || 1e-6); p[o] += dx * k; p[o + 1] += dy * k; p[o + 2] += dz * k; }
      }
      for (let i = 1; i <= SEG; i++) for (const s of e.spheres) {   // not through the body
        const o = i * 3, dx = p[o] - s[0], dy = p[o + 1] - s[1], dz = p[o + 2] - s[2], d = Math.hypot(dx, dy, dz);
        if (d < s[3]) { const k = (s[3] - d) / (d || 1e-6); p[o] += dx * k; p[o + 1] += dy * k; p[o + 2] += dz * k; }
      }
    }
  }
  write(e, s) {
    const st = this.get(e), p = st.p, R = e.right, base = s * (SEG + 1) * 2;
    for (let i = 0; i <= SEG; i++) {
      const w = e.w * (1 - 0.45 * i / SEG) * 0.5, c = 1 - 0.28 * i / SEG, v = (base + i * 2) * 3;
      this.pos[v] = p[i * 3] - R.x * w; this.pos[v + 1] = p[i * 3 + 1] - R.y * w; this.pos[v + 2] = p[i * 3 + 2] - R.z * w;
      this.pos[v + 3] = p[i * 3] + R.x * w; this.pos[v + 4] = p[i * 3 + 1] + R.y * w; this.pos[v + 5] = p[i * 3 + 2] + R.z * w;
      for (let j = 0; j < 2; j++) { this.col[v + j * 3] = e.color[0] * c; this.col[v + j * 3 + 1] = e.color[1] * c; this.col[v + j * 3 + 2] = e.color[2] * c; }
    }
  }
}
