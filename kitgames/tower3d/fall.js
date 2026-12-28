// How the crates fall when the tower goes (pure, tested by fall.test.mjs): blocks that turn in the air, hit the floor, the crane, the cool boxes, the standing crates and each other,
// slide off what they only half stand on and come to rest flat. A crate never ends inside anything.
// Friction starts where a crate has landed: two crates that touch in the air slip along each other, and on a standing crate (a box with .slick) one hardly holds, so no tower builds itself again.
//   body {x, y, z, vx, vy, vz, wx, wy, wz, q: [x, y, z, w], hx, hy, hz}     box [x0, y0, z0, x1, y1, z1]
const rot = (q) => { const [x, y, z, w] = q; return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]; };
const turn = (b, x, y, z) => { const a = Math.hypot(x, y, z); if (a < 1e-7) return; const s = Math.sin(a / 2) / a, c = Math.cos(a / 2), X = x * s, Y = y * s, Z = z * s, [p, q, r, w] = b.q; const n = [c * p + X * w + Y * r - Z * q, c * q - X * r + Y * w + Z * p, c * r + X * q - Y * p + Z * w, c * w - X * p - Y * q - Z * r], l = Math.hypot(...n); b.q = n.map((v) => v / l); };
/** half the room a crate takes up along x, y, z the way it is turned now */
export const room = (b) => { const m = rot(b.q); return [0, 3, 6].map((i) => Math.abs(m[i]) * b.hx + Math.abs(m[i + 1]) * b.hy + Math.abs(m[i + 2]) * b.hz); };
// towards the nearest flat position: every side of the crate along an axis of the world
const flatten = (b, k) => { const m = rot(b.q); let vx = 0, vy = 0, vz = 0; for (let c = 0; c < 3; c++) { const a = [m[c], m[3 + c], m[6 + c]], i = a.map(Math.abs).indexOf(Math.max(...a.map(Math.abs))), t = [0, 0, 0]; t[i] = Math.sign(a[i]); vx += a[1] * t[2] - a[2] * t[1]; vy += a[2] * t[0] - a[0] * t[2]; vz += a[0] * t[1] - a[1] * t[0]; } turn(b, vx / 2 * k, vy / 2 * k, vz / 2 * k); return Math.hypot(vx, vy, vz); };
const EPS = 0.002;
export function step(bodies, boxes, dt, { ground = () => 0, hit = null } = {}) {
  const N = Math.max(1, Math.ceil(dt / 0.012)), d = dt / N;
  for (let s = 0; s < N; s++) {
    for (const b of bodies) { b.vy -= 18 * d; b.x += b.vx * d; b.y += b.vy * d; b.z += b.vz * d; turn(b, b.wx * d, b.wy * d, b.wz * d); b.on = []; b.sx = b.sz = 0; b.touch = b.slick = false; if (b.was) flatten(b, 1 - Math.exp(-9 * d)); b.e = room(b); }
    for (let k = 0; k < 6; k++) {
      for (const b of bodies) for (const o of boxes) if (b.y - 2 < o[4] && b.y + 2 > o[1] && b.x - 2.2 < o[3] && b.x + 2.2 > o[0]) part(b, o, null, hit);
      for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) { const a = bodies[i], b = bodies[j]; if (Math.abs(a.y - b.y) < 4 && Math.abs(a.x - b.x) < 6) { const up = a.y > b.y ? a : b, low = up === a ? b : a; part(up, null, low, hit); } }
      for (const b of bodies) { const g = ground(b), e = b.e; if (g != null && b.y - e[1] < g) { b.y = g + e[1]; if (b.vy < -3) hit?.(b, -b.vy, 'floor'); if (b.vy < 0) b.vy *= -0.2; if (Math.abs(b.vy) < 0.6) b.vy = 0; b.touch = true; b.floor = true; } else if (k === 0) b.floor = false; }
    }
    for (const b of bodies) { b.slid = b.slick && !b.floor; if (b.touch) b.age = (b.age || 0) + d; b.was = b.touch && (!b.slid || b.age > 0.8); if (!b.touch) continue; const f = Math.exp(-(b.slid && b.age < 3 ? 0.6 : 5 + Math.min(12, b.age * 2)) * d); b.vx *= f; b.vz *= f; const w = Math.exp(-9 * d); b.wx *= w; b.wy *= w; b.wz *= w;
      if (!b.floor && b.on.length) { const L = Math.min(...b.on.map((o) => o[0])), R = Math.max(...b.on.map((o) => o[2])), F = Math.min(...b.on.map((o) => o[1])), K = Math.max(...b.on.map((o) => o[3]));   // held up under its middle, or it slides off
        const px = b.x < L ? -1 : b.x > R ? 1 : 0, pz = b.z < F ? -1 : b.z > K ? 1 : 0; if (px && b.sx !== -px) b.vx += px * 14 * d; else if (px) b.vz += 9 * d;   // stuck between two things: out to the front
         if (pz && b.sz !== -pz) b.vz += pz * 14 * d; } }
  }
}
function part(b, o, low, hit) {
  const e = b.e, l = low && low.e, B = o || [low.x - l[0], low.y - l[1], low.z - l[2], low.x + l[0], low.y + l[1], low.z + l[2]];
  const L = b.x + e[0] - B[0], R = B[3] - (b.x - e[0]), D = b.y + e[1] - B[1], U = B[4] - (b.y - e[1]), F = b.z + e[2] - B[2], K = B[5] - (b.z - e[2]); const m = Math.min(L, R, D, U, F, K); if (m <= EPS) return;
  const go = (axis, dir) => { const p = 'xyz'[axis], v = 'v' + p, both = low && axis !== 1, vr = b[v] - (low ? low[v] : 0); b[p] += dir * (both ? m / 2 : m); if (both) low[p] -= dir * m / 2; if (axis === 0) b.sx = dir; else if (axis === 2) b.sz = dir; if (both) { if (axis === 0) low.sx = -dir; else low.sz = -dir; } if (vr * dir < 0) { if (Math.abs(vr) > 3) hit?.(b, Math.abs(vr), 'thing'); const j = -vr * 1.2; b[v] += j * (both ? 0.5 : 1); if (both) low[v] -= j * 0.5; if (axis === 1 && Math.abs(b[v]) < 0.6) b[v] = 0; } };
  if (m === U || (U < 0.1 && b.vy <= 0.5)) { const m0 = U; b.y += m0; const vr = b.vy - (low ? low.vy : 0); if (vr < 0) { if (vr < -3) hit?.(b, -vr, 'thing'); b.vy -= vr * (low ? 0.6 : 1.2); if (low) low.vy += vr * 0.6; if (Math.abs(b.vy) < 0.6) b.vy = 0; } if (o || low.was) b.touch = true; if (o ? o.slick : low.slid) b.slick = true; b.on.push([B[0], B[2], B[3], B[5]]); return; }
  if (m === L) go(0, -1); else if (m === R) go(0, 1); else if (m === F) go(2, -1); else if (m === K) go(2, 1); else go(1, -1);
}
/** how deep a crate is inside a box or another crate (0 = only touching) */
export const depth = (b, o) => { const e = room(b), B = Array.isArray(o) ? o : (() => { const l = room(o); return [o.x - l[0], o.y - l[1], o.z - l[2], o.x + l[0], o.y + l[1], o.z + l[2]]; })(); return Math.max(0, Math.min(b.x + e[0] - B[0], B[3] - b.x + e[0], b.y + e[1] - B[1], B[4] - b.y + e[1], b.z + e[2] - B[2], B[5] - b.z + e[2])); };
