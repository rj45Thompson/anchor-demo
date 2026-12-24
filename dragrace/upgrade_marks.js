// upgrade_marks.js - what the garage's money looks like on the car (RJ 12-24: "visible upgrades"). Plain shapes on the car's own group, found by rays onto its body, so they
// follow any strip car; each upgrade has its own mark and each level a bigger one:
//   engine 1-3  a hood scoop; two chrome stacks; a chrome blower with its black intake
//   turbo 1-2   a blue-lit ring round the scoop's mouth (the second one doubled)
//   weight 1-3  carbon patches on the hood (one, two, and the roof)
//   nitrous 1-2 blue bottles on the rear deck (one, two), their valves lit
//   tyres 1-3   an orange ring of light round each wheel's rim (the grip that was bought)
// car.group: the strip car's group (+x forward, +y up, as simBody builds it); B: carJson.bounds_cm.value ({ origin, box_extent } in cm); upg: the level of each upgrade.
// Returns the Group of marks (already added), or null when the car has no upgrades.
export function addUpgradeMarks(THREE, group, B, upg, wheelPivots = []) {
  if (!upg || !['tyres', 'weight', 'engine', 'turbo', 'nitrous'].some((k) => upg[k])) return null;
  const ex = B.box_extent[0] / 100, ey = B.box_extent[1] / 100, c = B.origin[0] / 100, L = 2 * ex;
  group.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(), meshes = [];
  group.traverse((o) => { if (o.isMesh && !(o.userData && o.userData.mark)) meshes.push(o); });
  const top = (x, z) => { ray.set(new THREE.Vector3(x, 4, z).applyMatrix4(group.matrixWorld), new THREE.Vector3(0, -1, 0)); const h = ray.intersectObjects(meshes, false)[0]; return h ? group.worldToLocal(h.point.clone()).y : null; };
  const M = new THREE.Group(); M.name = 'upgrade-marks'; M.userData.mark = true;
  const std = (color, rough, metal) => new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(color), roughness: rough, metalness: metal });
  const glow = (color, k) => new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(color).multiplyScalar(k), fog: false });
  const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); mesh.userData.mark = true; mesh.castShadow = true; M.add(mesh); return mesh; };
  const hoodX = c + 0.27 * L, hoodY = top(hoodX, 0), deckX = c - 0.37 * L, deckY = top(deckX, 0), roofY = top(c - 0.05 * L, 0);
  const black = std(0x0b0b0d, 0.5, 0.1), chrome = std(0xd8dde2, 0.12, 1), carbon = std(0x141416, 0.28, 0.6), steel = std(0x9aa3ab, 0.25, 0.9);
  const e = upg.engine | 0, t = upg.turbo | 0, w = upg.weight | 0, n = upg.nitrous | 0, ty = upg.tyres | 0;
  if (hoodY !== null && (e || t)) {
    const s = 0.78 + 0.16 * Math.max(e, 1);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.62 * s, 0.13 * s, 0.4 * s), black), hoodX, hoodY + 0.06 * s, 0);                       // the scoop
    add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1 * s, 0.34 * s), chrome), hoodX + 0.31 * s, hoodY + 0.06 * s, 0);                 // its lip, nose end
    if (e >= 2) for (const z of [-0.26, 0.26]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.26, 12), chrome), hoodX - 0.15, hoodY + 0.12, z * 1.1);   // two stacks
    if (e >= 3) {
      const blower = add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.62, 18), chrome), hoodX - 0.02, hoodY + 0.2, 0); blower.rotation.x = Math.PI / 2; blower.rotation.z = Math.PI / 2;
      add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.34), black), hoodX - 0.02, hoodY + 0.4, 0);
      for (const z of [-0.3, 0.3]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 8), steel), hoodX - 0.02, hoodY + 0.12, z);
    }
    for (let i = 0; i < t; i++) { const r = add(new THREE.Mesh(new THREE.TorusGeometry(0.13 + 0.05 * i, 0.022, 10, 28), glow(0x3ab8ff, 3.2)), hoodX + 0.34 + 0.04 * i, hoodY + 0.07, 0); r.rotation.y = Math.PI / 2; }   // the turbo's blue ring
  }
  if (hoodY !== null && w) for (let i = 0; i < Math.min(w, 2); i++) {   // carbon patches either side of the scoop
    const x = c + 0.2 * L, z = i ? 0.46 : -0.46, y = top(x, z); if (y !== null) add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.012, 0.36), carbon), x, y + 0.012, z);
  }
  if (w >= 3 && roofY !== null) add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.012, ey * 0.9), carbon), c - 0.05 * L, roofY + 0.012, 0);
  if (n && deckY !== null) for (let i = 0; i < n; i++) {
    const z = (i ? 1 : -1) * 0.22, bottle = add(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.5 + 0.1 * n, 16), std(0x1f6fd0, 0.25, 0.85)), deckX, deckY + 0.1, z * (n === 1 ? 0 : 1)); bottle.rotation.x = Math.PI / 2; bottle.rotation.z = Math.PI / 2;
    add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), glow(0x6fd3ff, 3.5)), deckX + 0.28 + 0.05 * n, deckY + 0.1, z * (n === 1 ? 0 : 1));
  }
  if (ty) for (const p of wheelPivots) {   // a ring of light just outside each wheel: p = { x, y, z, r } in the car group (the wheel's centre and radius, m)
    const ring = add(new THREE.Mesh(new THREE.TorusGeometry(p.r * 0.62, 0.012 + 0.006 * ty, 8, 36), glow(0xff8a2a, 1.4 + 0.5 * ty)), p.x, p.y, p.z + Math.sign(p.z || 1) * 0.2); ring.userData.wheelRing = true;
  }
  group.add(M);
  return M;
}
