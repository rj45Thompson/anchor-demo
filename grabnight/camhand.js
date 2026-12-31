// Grab Night by camera: the higher hand leads the claw (up = to the back of the case), and dropping it quickly sends the claw down, at the place where the hand was before the drop. Pure.
//   const H = camHands(); H.read(claw, [[x, y] | null, [x, y] | null], dt) -> { x, z, tap } | null; places as core/motion/plane.js gives them (x -1..1, y 0.1..1.7)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), MID = 1.05, K = 1.6, FAST = 2.2, BACK = 0.22, REST = 0.7;
export function camHands() {
  const S = [];
  const H = { zOf: (y) => clamp((MID - y) * K, -1, 1), back: (x, z) => [x, MID - z / K],
    read(i, hands, dt) { const L = hands.filter(Boolean); if (!L.length) { S[i] = null; return null; } const p = L.reduce((a, b) => (a[1] >= b[1] ? a : b)), s = S[i] ||= { L: [], t: 0, rest: REST }; s.t += dt; s.L.push([s.t, p[0], p[1]]); while (s.L.length > 2 && s.L[0][0] < s.t - BACK) s.L.shift();
      s.rest = Math.max(0, s.rest - dt); const f = s.L[0], n = s.L.length, fall = n > 2 ? (s.L[Math.max(0, n - 3)][2] - p[1]) / Math.max(0.01, s.t - s.L[Math.max(0, n - 3)][0]) : 0; if (fall > FAST && !s.rest && f[2] - p[1] > 0.2) { s.rest = REST; s.keep = { x: f[1], z: H.zOf(f[2]) }; return { ...s.keep, tap: true }; }
      if (s.keep && s.rest > 0) return { ...s.keep, tap: false }; s.keep = null; if (fall > FAST * 0.6) return { x: f[1], z: H.zOf(f[2]), tap: false }; return { x: p[0], z: H.zOf(p[1]), tap: false }; } };
  return H;
}
