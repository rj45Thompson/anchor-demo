// crowd.js - grandstands with a crowd along the strip (12-23: "stands with people and phone flashes"). Made in code, no models:
// two tiers of wooden steps outside the light poles on both sides, a few hundred fans (a box for the body, a small octahedron for the head,
// colours per fan through instanceColor, two draw calls a side), and white phone flashes that blink (points, three blink groups).
// stands(THREE, parent, { poleY, from, to, rows, phone }) -> { tick(now) }
export function buildStands(THREE, parent, o = {}) {
  const poleY = o.poleY ?? 15.8, from = o.from ?? 6, to = o.to ?? (o.phone ? 110 : 170), rows = o.rows ?? (o.phone ? 3 : 4), step = o.phone ? 1.5 : 1.15;
  let seed = 31; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const shirts = [0xff7a24, 0xf4ead2, 0x2f49c8, 0xe2402a, 0x3f9c4c, 0x8a4cc0, 0xe86a9c, 0x25a3a0, 0xffd23c, 0x222a38].map((c) => new THREE.Color(c));
  const skins = [0xf1c9a5, 0xd9a577, 0xb67d52, 0x8a5a3a, 0x5c3b27].map((c) => new THREE.Color(c));
  const bodyG = new THREE.BoxGeometry(0.46, 0.62, 0.3); bodyG.translate(0, 0.31, 0);
  const headG = new THREE.OctahedronGeometry(0.14, 0); headG.translate(0, 0.78, 0);
  const wood = new THREE.MeshStandardNodeMaterial({ color: 0x6b4a2e, roughness: 0.9 }), rail = new THREE.MeshStandardNodeMaterial({ color: 0x2b2f38, roughness: 0.6, metalness: 0.4 });
  const spots = []; const fans = [];
  for (const side of [1]) {   // the far side only: the film camera stands 24 m out on the other side (drag_cam.js STAND) and must not end up behind a stand
    for (let r = 0; r < rows; r++) {
      const z = side * (poleY + 3.2 + r * 0.95), y = 0.42 * (r + 1);
      const stepM = new THREE.Mesh(new THREE.BoxGeometry(to - from, y, 0.95), wood); stepM.position.set((from + to) / 2, y / 2, z); stepM.castShadow = false; parent.add(stepM);
      for (let x = from; x < to; x += step) { if (rnd() < 0.12) continue; fans.push({ x: x + (rnd() - 0.5) * 0.3, y: y + (rnd() - 0.5) * 0.02, z: z + (rnd() - 0.5) * 0.1, side }); }
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(to - from, 3.2, 0.3), rail); back.position.set((from + to) / 2, 0.42 * rows + 1.6, side * (poleY + 3.2 + rows * 0.95 + 0.2)); parent.add(back);
  }
  const bodies = new THREE.InstancedMesh(bodyG, new THREE.MeshStandardNodeMaterial({ roughness: 0.8 }), fans.length), heads = new THREE.InstancedMesh(headG, new THREE.MeshStandardNodeMaterial({ roughness: 0.7 }), fans.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  fans.forEach((f, i) => {
    q.setFromEuler(new THREE.Euler(0, f.side > 0 ? Math.PI : 0, 0));   // the stands on +z face -z, the others +z
    m.compose(new THREE.Vector3(f.x, f.y, f.z), q, new THREE.Vector3(1, 0.9 + rnd() * 0.25, 1)); bodies.setMatrixAt(i, m); heads.setMatrixAt(i, m);
    bodies.setColorAt(i, shirts[(rnd() * shirts.length) | 0]); heads.setColorAt(i, skins[(rnd() * skins.length) | 0]);
    if (rnd() < 0.22) spots.push([f.x, f.y + 0.95, f.z - f.side * 0.1]);
  });
  bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true; bodies.frustumCulled = heads.frustumCulled = false; bodies.name = heads.name = 'crowd';
  parent.add(bodies, heads);
  const groups = [0, 1, 2].map(() => { const pos = []; return { pos }; }); spots.forEach((p, i) => groups[i % 3].pos.push(...p));
  const flashes = groups.map((gp) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(gp.pos, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: o.phone ? 0.5 : 0.42, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); pts.frustumCulled = false; pts.name = 'crowd-flash'; parent.add(pts); return pts; });
  return { fans: fans.length, keep: [bodies, heads, ...flashes], tick(now) { flashes.forEach((p, i) => { const ph = (now * (0.55 + i * 0.23) + i * 1.7) % 1; p.material.opacity = ph > 0.93 ? 1 : ph > 0.9 ? 0.5 : 0; }); } };
}
