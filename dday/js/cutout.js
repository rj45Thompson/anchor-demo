// The cut-out's sight line against our own ship. The ship and the gunners' eyes never move against each other, so every triangle of her is written down once per gun as the cone of
// directions it covers, seen from that eye; a sight line then looks closely only at the few it can touch. The answers are the raycaster's own (tests/cutout.py), which went through
// the whole model for every shot: 20 ms of a 23 ms step while the guns fired near our own ship.
export function triangles(THREE, root) {
  root.updateMatrixWorld(true);
  const out = [], v = new THREE.Vector3();
  root.traverse((n) => {
    if (!n.isMesh) return;
    const g = n.geometry, pos = g.attributes.position, idx = g.index, flip = n.matrixWorld.determinant() < 0, side = (Array.isArray(n.material) ? n.material[0] : n.material).side;
    for (let i = 0, count = idx ? idx.count : pos.count; i + 2 < count; i += 3) {
      const t = [];
      for (let k = 0; k < 3; k++) { v.fromBufferAttribute(pos, idx ? idx.getX(i + k) : i + k).applyMatrix4(n.matrixWorld); t.push(v.x, v.y, v.z); }
      if (flip !== (side === THREE.BackSide)) for (let k = 0; k < 3; k++) [t[3 + k], t[6 + k]] = [t[6 + k], t[3 + k]];
      out.push([t, side === THREE.DoubleSide]);
    }
  });
  return out;
}
export function makeCutout(tris, eye, near, far) {
  const n = tris.length, cone = new Float32Array(n * 4), P = new Float64Array(n * 9), both = new Uint8Array(n);
  tris.forEach(([t, two], i) => {
    const u = []; both[i] = two ? 1 : 0;
    for (let k = 0; k < 9; k++) P[i * 9 + k] = t[k] - eye[k % 3];
    for (let k = 0; k < 9; k += 3) { const l = Math.hypot(P[i * 9 + k], P[i * 9 + k + 1], P[i * 9 + k + 2]) || 1; for (let c = 0; c < 3; c++) u.push(P[i * 9 + k + c] / l); }
    const a = [0, 1, 2].map((c) => u[c] + u[3 + c] + u[6 + c]), l = Math.hypot(...a);
    let low = -2;   // a triangle all round the eye has no cone: it is always looked at
    if (l > 1e-6) { for (let c = 0; c < 3; c++) a[c] /= l; low = Math.min(...[0, 3, 6].map((k) => a[0] * u[k] + a[1] * u[k + 1] + a[2] * u[k + 2])); if (low <= 0.01) low = -2; }
    cone.set([a[0], a[1], a[2], low - 1e-5], i * 4);
  });
  return (d) => {
    const [x, y, z] = d;
    for (let i = 0, q = 0; i < n; i++, q += 4) {
      if (cone[q] * x + cone[q + 1] * y + cone[q + 2] * z < cone[q + 3]) continue;
      const o = i * 9, ax = P[o], ay = P[o + 1], az = P[o + 2], ex = P[o + 3] - ax, ey = P[o + 4] - ay, ez = P[o + 5] - az, fx = P[o + 6] - ax, fy = P[o + 7] - ay, fz = P[o + 8] - az;
      const px = y * fz - z * fy, py = z * fx - x * fz, pz = x * fy - y * fx, det = ex * px + ey * py + ez * pz;
      if (det === 0 || (det < 0 && !both[i])) continue;
      const u = -(ax * px + ay * py + az * pz) / det; if (u < 0 || u > 1) continue;
      const qx = -(ay * ez - az * ey), qy = -(az * ex - ax * ez), qz = -(ax * ey - ay * ex), w = (x * qx + y * qy + z * qz) / det; if (w < 0 || u + w > 1) continue;
      const t = (fx * qx + fy * qy + fz * qz) / det;
      if (t >= near && t <= far) return true;
    }
    return false;
  };
}
