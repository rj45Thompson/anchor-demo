// upgrade_marks.js - what the garage's money looks like on the car (RJ 12-24: "visible upgrades"). Plain shapes on the car's own group, found by rays onto its body, so they
// follow any strip car; each upgrade has its own mark and each level a bigger one:
//   engine 1-3  a hood scoop; two chrome stacks; a chrome blower with its black intake
//   turbo 1-2   a blue-lit ring round the scoop's mouth (the second one doubled)
//   weight 1-3  carbon patches on the hood (one, two, and the roof)
//   nitrous 1-2 blue bottles on the rear deck (one, two), their valves lit
//   tyres 1-3   a wider slick on each wheel with a coloured sidewall line (orange, yellow, white: turning with the road speed) and a chrome, gold, gold-and-lit rim
// car.group: the strip car's group (+x forward, +y up, as simBody builds it); B: carJson.bounds_cm.value ({ origin, box_extent } in cm); upg: the level of each upgrade;
// wi: { key, cx, ground } the car's key, the wheels' mean x and the road's height in the group (m), as simBody has them: the wheel marks sit on the MODEL's wheels (measured on the meshes, WHEELS below), not on the sim's bones (which are not where the baked wheels are: the rear ring was cut in half)
// Returns the Group of marks (already added), or null when the car has no upgrades.
// the baked wheels of each Tripo car in its mesh units (x forward, y up, z across; the model is 65534 units long and its lowest point is ymin): [centre x, centre y, radius, outer face z]
const WHEELS = {
  tripo_muscle: { ymin: -9937, w: [[-16670, -4520, 5300, 13073], [20000, -4620, 5250, 12925]] },
  tripo_hotrod: { ymin: -14725, w: [[-21652, -6762, 7823, 16337], [25518, -7637, 6568, 15433]] },
};
const K = 1.33;   // the marks a third larger than first: the strip's cameras are far (lobby 12-24)
// 12-24 (lobby: "the car seems to hover"): a dark blot under every tyre's contact patch and a tight one under the body, on the car's own group, day and night. The tyres are found where
// the marks found them (WHEELS: the baked wheels, measured on the meshes) and, for a car without that table, at the sim's wheel bones.
// wi: { key, cx, ground, bones? (the sim's wheel centres [x, z-across] in m, in the group) }
let blotTex = null;
export function addTyreShadows(THREE, group, B, wi) {
  if (!wi) return null;
  if (!blotTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.5, 'rgba(0,0,0,.9)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); blotTex = new THREE.CanvasTexture(c);
  }
  const ex = B.box_extent[0] / 100, ey = B.box_extent[1] / 100, L = 2 * ex, sc = L / 65534, WH = WHEELS[wi.key];
  const spots = WH ? WH.w.flatMap(([xu, , ru, zu]) => [-1, 1].map((sd) => [wi.cx + xu * sc, sd * (zu * sc - ru * sc * 0.35), ru * sc])) : (wi.bones || []);
  const S = new THREE.Group(); S.name = 'tyre-shadows'; S.userData.mark = true;
  const mat = new THREE.MeshBasicNodeMaterial({ map: blotTex, transparent: true, opacity: 0.95, depthWrite: false, color: 0x000000 });
  const add = (x, z, l, w) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(l, w), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, wi.ground + 0.02, z); m.renderOrder = 3; m.userData.mark = true; S.add(m); };
  for (const [x, z, r] of spots) add(x, z, r * 3.1, r * 1.5);                                   // under each tyre: long as the patch plus its shadow, wide as the tyre
  add(B.origin[0] / 100, 0, L * 0.9, ey * 2 * 0.86);                                            // under the body: tight, so the sill and the gap under the car are dark
  group.add(S); return S;
}
export function addUpgradeMarks(THREE, group, B, upg, wi = null) {
  if (!upg || !['tyres', 'weight', 'engine', 'turbo', 'nitrous'].some((k) => upg[k])) return null;
  const ex = B.box_extent[0] / 100, ey = B.box_extent[1] / 100, c = B.origin[0] / 100, L = 2 * ex, sc = L / 65534;
  group.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(), meshes = [];
  group.traverse((o) => { if (o.isMesh && !(o.userData && o.userData.mark)) meshes.push(o); });
  const top = (x, z) => { ray.set(new THREE.Vector3(x, 4, z).applyMatrix4(group.matrixWorld), new THREE.Vector3(0, -1, 0)); const h = ray.intersectObjects(meshes, false)[0]; return h ? group.worldToLocal(h.point.clone()).y : null; };
  const M = new THREE.Group(); M.name = 'upgrade-marks'; M.userData.mark = true;
  M.userData.anchor = {};   // where each upgrade's mark sits in the car's group (m), for the garage's close-up after a purchase (app.js partCam)
  const std = (color, rough, metal) => new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(color), roughness: rough, metalness: metal });
  const glow = (color, k) => new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(color).multiplyScalar(k), fog: false });
  const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); mesh.userData.mark = true; mesh.castShadow = true; M.add(mesh); return mesh; };
  const hoodX = c + 0.27 * L, hoodY = top(hoodX, 0), deckX = c - 0.37 * L, deckY = top(deckX, 0), roofY = top(c - 0.05 * L, 0);
  const black = std(0x0b0b0d, 0.5, 0.1), chrome = std(0xd8dde2, 0.12, 1), carbon = std(0x141416, 0.28, 0.6), steel = std(0x9aa3ab, 0.25, 0.9);
  const e = upg.engine | 0, t = upg.turbo | 0, w = upg.weight | 0, n = upg.nitrous | 0, ty = upg.tyres | 0;
  if (hoodY !== null && (e || t)) {
    const s = (0.78 + 0.16 * Math.max(e, 1)) * K;
    add(new THREE.Mesh(new THREE.BoxGeometry(0.62 * s, 0.13 * s, 0.4 * s), black), hoodX, hoodY + 0.06 * s, 0);                       // the scoop
    add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1 * s, 0.34 * s), chrome), hoodX + 0.31 * s, hoodY + 0.06 * s, 0);                 // its lip, nose end
    if (e >= 2) for (const z of [-0.26, 0.26]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.045 * K, 0.055 * K, 0.26 * K, 12), chrome), hoodX - 0.15, hoodY + 0.12 * K, z * 1.1 * K);   // two stacks
    if (e >= 3) {
      const blower = add(new THREE.Mesh(new THREE.CylinderGeometry(0.16 * K, 0.16 * K, 0.62 * K, 18), chrome), hoodX - 0.02, hoodY + 0.2 * K, 0); blower.rotation.x = Math.PI / 2; blower.rotation.z = Math.PI / 2;
      add(new THREE.Mesh(new THREE.BoxGeometry(0.5 * K, 0.1 * K, 0.34 * K), black), hoodX - 0.02, hoodY + 0.4 * K, 0);
      for (const z of [-0.3, 0.3]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 8), steel), hoodX - 0.02, hoodY + 0.12, z);
    }
    for (let i = 0; i < t; i++) { const r = add(new THREE.Mesh(new THREE.TorusGeometry((0.13 + 0.05 * i) * K, 0.022 * K, 10, 28), glow(0x3ab8ff, 3.2)), hoodX + 0.34 + 0.04 * i, hoodY + 0.07, 0); r.rotation.y = Math.PI / 2; }   // the turbo's blue ring
  }
  if (hoodY !== null && w) for (let i = 0; i < Math.min(w, 2); i++) {   // carbon patches either side of the scoop
    const x = c + 0.2 * L, z = i ? 0.46 : -0.46, y = top(x, z); if (y !== null) add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.012, 0.36), carbon), x, y + 0.012, z);
  }
  if (w >= 3 && roofY !== null) add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.012, ey * 0.9), carbon), c - 0.05 * L, roofY + 0.012, 0);
  if (n && deckY !== null) for (let i = 0; i < n; i++) {
    const z = (i ? 1 : -1) * 0.22, bottle = add(new THREE.Mesh(new THREE.CylinderGeometry(0.075 * K, 0.075 * K, (0.5 + 0.1 * n) * K, 16), std(0x1f6fd0, 0.25, 0.85)), deckX, deckY + 0.1, z * (n === 1 ? 0 : 1)); bottle.rotation.x = Math.PI / 2; bottle.rotation.z = Math.PI / 2;
    add(new THREE.Mesh(new THREE.SphereGeometry(0.05 * K, 12, 8), glow(0x6fd3ff, 3.5)), deckX + 0.28 + 0.05 * n, deckY + 0.1, z * (n === 1 ? 0 : 1));
  }
  if (ty && wi && WHEELS[wi.key]) {   // a slick, a coloured sidewall line that turns, a rim: on each of the model's four wheels
    const WH = WHEELS[wi.key], lineCol = [0xff7a1a, 0xffd23a, 0xfff3d0][ty - 1], rimMat = std(ty === 1 ? 0xdfe4e8 : 0xffc247, 0.18, 1), slick = std(0x0c0c0e, 0.85, 0), spinners = [];
    for (const [xu, yu, ru, zu] of WH.w) for (const sd of [-1, 1]) {
      const r = ru * sc, x = wi.cx + xu * sc, y = wi.ground + (yu - WH.ymin) * sc, zo = sd * zu * sc, wide = (0.5 + 0.12 * ty) * r;
      const G = new THREE.Group(); G.position.set(x, y, zo); G.userData.mark = true; M.add(G);
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, wide, 28), slick); tyre.rotation.x = Math.PI / 2; tyre.position.z = -sd * wide * 0.42; tyre.userData.mark = true; G.add(tyre);   // the wider slick: stands a little proud of the baked tyre
      const sp = new THREE.Group(); sp.position.z = sd * 0.05; sp.userData.mark = true; G.add(sp); spinners.push(sp);
      const lineM = glow(lineCol, 2.4 + 0.6 * ty);
      for (let k = 0; k < 10; k++) { const seg = new THREE.Mesh(new THREE.TorusGeometry(r * 0.74, r * 0.055, 8, 10, Math.PI * 2 * 0.075), lineM); seg.rotation.z = k * Math.PI * 2 / 10; seg.userData.mark = true; sp.add(seg); }   // ten dashes: they show the turning
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.5, r * 0.06, 8, 32), rimMat); rim.position.z = sd * 0.03; rim.userData.mark = true; G.add(rim);
      if (ty >= 3) { const lit = new THREE.Mesh(new THREE.TorusGeometry(r * 0.5, r * 0.018, 6, 32), glow(0xffe08a, 1.6)); lit.position.z = sd * 0.04; lit.userData.mark = true; G.add(lit); }   // softly lit rim
    }
    { const [xu, yu, ru, zu] = WH.w[0]; M.userData.anchor.tyres = [wi.cx + xu * sc, wi.ground + (yu - WH.ymin) * sc, zu * sc]; }   // the rear-left... the first wheel of the table, on its outer face
    M.userData.tick = (dt, speed) => { const w = speed / (WH.w[0][2] * sc); for (const sp of spinners) sp.rotation.z -= w * dt; };   // the dashes go round at the road's speed
  }
  M.userData.anchor.engine = M.userData.anchor.turbo = hoodY !== null ? [hoodX, hoodY + 0.15, 0] : null; M.userData.anchor.weight = hoodY !== null ? [c + 0.2 * L, hoodY, 0] : null; M.userData.anchor.nitrous = deckY !== null ? [deckX, deckY + 0.1, 0] : null;
  group.add(M);
  return M;
}
