// Made-up people for tests and pages without a camera: 33 points like the body tracker gives, as FakeSource wants them.
// body({ x, y, u, asp, lw: [x, y, z], rw, crouch, jump, lean, dx, sit, hide }) x, y = between the shoulders when standing (selfie view, 0..1), u = shoulder width in picture heights, everything else in u.
export const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const gauss = (r) => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(6.28318 * r());
/** From rest to rest, as an arm moves: 0..1, fastest in the middle. */
export const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * k * (10 - 15 * k + 6 * k * k));
export function body(o = {}) {
  const asp = o.asp ?? 4 / 3, u = o.u ?? 0.18, L = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0 })), lean = (o.lean || 0) / 57.2958, X = (o.x ?? 0.5) * asp + (o.dx || 0) * u, Y = o.y ?? 0.35;
  const up = (o.jump || 0), down = o.crouch || 0, hipY = Y + (1.4 + down * 0.9 - up) * u, sh = [X + Math.sin(lean) * 1.4 * u, hipY - Math.cos(lean) * 1.4 * u];
  const set = (i, x, y, z = 0, v = 0.98) => { L[i] = { x: 1 - x / asp, y, z: z * u / asp, visibility: v }; }, side = (a) => [sh[0] + Math.cos(lean) * a * u, sh[1] + Math.sin(lean) * a * u];
  set(0, sh[0] + Math.sin(lean) * 0.8 * u, sh[1] - 0.8 * u, -0.4); const S = { l: side(-0.5), r: side(0.5) }, W = { l: o.lw || [-0.75, 1.45, 0], r: o.rw || [0.75, 1.45, 0] };
  for (const [k, i, s] of [['l', 12, -1], ['r', 11, 1]]) { const w = W[k], wx = sh[0] + w[0] * u, wy = sh[1] + w[1] * u, hid = (o.hide || '').includes(k) ? 0.1 : 0.95; set(i, ...S[k]); set(i + 4, wx, wy, w[2] || 0, hid); set(i + 8, wx, wy - 0.02 * u, w[2] || 0, hid);
    const e = o['e' + k] ? [sh[0] + o['e' + k][0] * u, sh[1] + o['e' + k][1] * u] : [(S[k][0] + wx) / 2 + s * 0.12 * u, (S[k][1] + wy) / 2 + 0.12 * u]; set(i + 2, ...e, (w[2] || 0) / 2);
    const v = o.sit ? 0.1 : 0.95, hx = X + s * 0.32 * u, foot = Y + (4.3 - up) * u; set(i + 12, hx, hipY, 0, v); set(i + 14, hx + s * down * 0.3 * u, (hipY + foot) / 2, 0, v); set(i + 16, hx, foot, 0, foot > 1.02 ? 0.1 : v); }
  return L;
}
/** The tracker's trembling: s for the body, hands twice as much, now and then one point that jumps. */
export function tremble(L, r, u, s = 0.014, asp = 4 / 3, jumps = 0.004) { return L.map((p, i) => { const h = i >= 13 && i <= 22, k = (h ? 2 : 1) * s * u, j = h && r() < jumps ? 12 : 1; return { ...p, x: p.x + gauss(r) * k * j / asp, y: p.y + gauss(r) * k * j, z: p.z + gauss(r) * k * 2 / asp }; }); }
/** Arms for body() out of a pose in degrees (see poseOf in motion.js). arm: lengths of upper arm and forearm in u. */
export function arms(w, arm = [0.8, 0.75]) { const n = (w.lean || 0) / 57.2958, o = { lean: w.lean || 0 }; for (const [k, s] of [['l', -1], ['r', 1]]) { const q = [s * 0.5 * Math.cos(n), s * 0.5 * Math.sin(n)], d = (a, m) => [s * Math.sin(a / 57.2958) * m, Math.cos(a / 57.2958) * m], a = d(w[k][0], arm[0]), b = d(w[k][1], arm[1]), e = [q[0] + a[0], q[1] + a[1]]; o['e' + k] = e; o[k + 'w'] = [e[0] + b[0], e[1] + b[1], 0]; } return o; }
