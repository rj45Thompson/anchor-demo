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
/** A bad evening for the tracker, to be used on what body() gives: every joint a little wrong all the time (7 % of a shoulder width), the phone up to some degrees askew, arms that come forward and so look shorter sideways. */
export function rough(r, u, asp = 4 / 3) {
  const off = Array.from({ length: 33 }, () => [gauss(r) * 0.07 * u, gauss(r) * 0.07 * u]), roll = gauss(r) * 3 / 57.3, c = Math.cos(roll), s = Math.sin(roll), fwd = [0.7 + 0.3 * r(), 0.7 + 0.3 * r()];
  return (L) => { const o = L.map((q) => ({ ...q })); for (const [i, k] of [[12, 0], [11, 1]]) for (const j of [i + 2, i + 4, i + 8]) o[j].x = L[i].x + (L[j].x - L[i].x) * fwd[k]; return o.map((q, i) => { const x = (q.x - 0.5) * asp + off[i][0], y = q.y - 0.5 + off[i][1]; return { ...q, x: 0.5 + (x * c - y * s) / asp, y: 0.5 + x * s + y * c }; }); };
}
/** Elbows for body({ lw, rw }): an arm of this whole length (u) bends when the hand is near, it does not get shorter. Without them body() puts the elbow half way, and whoever measures arms (motion.js) learns too short a one. */
export function bent(lw, rw, arm = 1.55) { const o = { lw, rw }, A = arm * 0.52, B = arm * 0.48; for (const [k, s, w] of [['l', -1, lw], ['r', 1, rw]]) { const dx = w[0] - s * 0.5, dy = w[1], d = Math.max(0.05, Math.min(arm - 0.001, Math.hypot(dx, dy))), a = Math.max(0, (A * A - B * B + d * d) / (2 * d)), h = Math.sqrt(Math.max(0, A * A - a * a)), n = Math.hypot(dx, dy) || 1, x = dx / n, y = dy / n, P = [[-y, x], [y, -x]].map((q) => [s * 0.5 + x * a + q[0] * h, y * a + q[1] * h]); o['e' + k] = P.sort((p, q) => q[1] + s * q[0] * 0.5 - p[1] - s * p[0] * 0.5)[0]; } return o; }
