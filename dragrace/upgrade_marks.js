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
// 12-24 real parts (lobby: "a plain black box and a bare blue cylinder is below our bar"): all made in code, nothing downloaded
// scoop: a wedge with a rounded top (bevelled extrusion), an open mouth with a chrome frame, mesh and two butterfly valves; its base sinks a little into whatever it sits on. +x is the nose, base at y = 0
function makeScoop(THREE, sz, mats) {
  const g = new THREE.Group(), L = 0.62 * sz, H = 0.17 * sz, W = 0.42 * sz, b = 0.02 * sz;
  const sh = new THREE.Shape(); sh.moveTo(-L / 2, -0.06); sh.lineTo(L / 2, -0.06); sh.lineTo(L / 2, H); sh.lineTo(L / 2 - 0.1 * sz, H); sh.lineTo(-L / 2 + 0.04 * sz, 0.4 * H); sh.lineTo(-L / 2, 0.3 * H); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: W - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 6 }); geo.translate(0, 0, -(W - 2 * b) / 2);
  const body = new THREE.Mesh(geo, mats.body); g.add(body);
  const mh = H * 0.78, mw = W * 0.84, mx = L / 2 + b + 0.002;   // the mouth
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.01, mh, mw), mats.dark); back.position.set(mx - 0.004, H * 0.5, 0); g.add(back);
  for (const [dy, bh, bw] of [[mh / 2, 0.016 * sz, mw + 0.03], [-mh / 2, 0.016 * sz, mw + 0.03]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.03, bh, bw), mats.chrome); f.position.set(mx, H * 0.5 + dy, 0); g.add(f); }   // the metal rim: top and bottom
  for (const dz of [-mw / 2, mw / 2]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.03, mh + 0.016 * sz, 0.016 * sz), mats.chrome); f.position.set(mx, H * 0.5, dz); g.add(f); }   // and the two sides
  for (let i = 1; i < 4; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.011 * sz, mw), mats.chrome); r.position.set(mx + 0.004, H * 0.5 - mh / 2 + i * mh / 4, 0); g.add(r); }   // the mesh: bars across
  for (let i = 1; i < 5; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.014, mh, 0.01 * sz), mats.chrome); r.position.set(mx + 0.004, H * 0.5, -mw / 2 + i * mw / 5); g.add(r); }   // and up and down
  for (const dz of [-mw / 4, mw / 4]) { const v = new THREE.Mesh(new THREE.CylinderGeometry(mh * 0.3, mh * 0.3, 0.008, 20), mats.steel); v.rotation.z = Math.PI / 2; v.rotation.y = 0.5; v.position.set(mx - 0.02, H * 0.5, dz); g.add(v); }   // two butterflies inside
  return g;
}
// the nitrous bottle: domed ends (a lathe), a brass valve with a knob, two straps, a label band that says NITROUS, a black hose to the body. Lies across the car (axis z)
function makeBottle(THREE, R, Lb, mats, labelTex) {
  const g = new THREE.Group(), pts = [], half = Lb / 2 - R;
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * R, -half - Math.cos(a) * R)); }
  for (let i = 8; i >= 0; i--) { const a = (i / 8) * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * R, half + Math.cos(a) * R)); }
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), mats.bottle); body.rotation.x = Math.PI / 2; g.add(body);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.008, R * 1.008, Lb * 0.34, 28, 1, true), new THREE.MeshStandardNodeMaterial({ map: labelTex, roughness: 0.5, metalness: 0.1 })); band.rotation.x = Math.PI / 2; g.add(band);
  for (const z of [-Lb * 0.3, Lb * 0.3]) { const st = new THREE.Mesh(new THREE.TorusGeometry(R * 1.04, 0.011 * R / 0.075, 8, 28), mats.steel); st.position.z = z; g.add(st); }   // the straps
  const vz = Lb / 2 + R * 0.25;   // the valve on the end dome
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.28, R * 0.34, R * 0.55, 16), mats.brass); neck.rotation.x = Math.PI / 2; neck.position.z = vz; g.add(neck);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(R * 0.3, 14, 10), mats.brass); knob.position.z = vz + R * 0.42; g.add(knob);
  const side = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.1, R * 0.1, R * 0.8, 10), mats.brass); side.position.set(R * 0.4, 0, vz); side.rotation.z = Math.PI / 2; g.add(side);   // the outlet
  const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(R * 0.8, 0, vz), new THREE.Vector3(R * 1.8, -R * 0.2, vz + R * 0.2), new THREE.Vector3(R * 2.2, -R * 1.3, vz - R * 0.2), new THREE.Vector3(R * 2.2, -R * 2.4, vz - R * 0.6)]), 20, R * 0.09, 8), mats.rubber); g.add(hose);
  for (const z of [-Lb * 0.3, Lb * 0.3]) { const br = new THREE.Mesh(new THREE.BoxGeometry(R * 1.6, R * 0.35, R * 0.3), mats.steel); br.position.set(0, -R * 1.05, z); g.add(br); }   // the brackets under it
  return g;
}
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
  const lbl = document.createElement('canvas'); lbl.width = 512; lbl.height = 256; { const c = lbl.getContext('2d'); c.fillStyle = '#1f6fd0'; c.fillRect(0, 0, 512, 256); c.fillStyle = '#eef1f5'; c.fillRect(176, 10, 160, 236); c.fillStyle = '#0d1218'; c.font = '800 46px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(256, 128); c.rotate(-Math.PI / 2); c.fillText('NITROUS', 0, 2); c.restore(); }   // the word runs along the bottle, on the side that faces up
  const labelTex = new THREE.CanvasTexture(lbl); labelTex.colorSpace = THREE.SRGBColorSpace; labelTex.wrapS = THREE.RepeatWrapping;
  const pm = { body: std(0x6b7480, 0.2, 0.85), dark: std(0x2a2d33, 0.6, 0.3), chrome, steel, brass: std(0xc9a227, 0.3, 1), bottle: std(0x1f6fd0, 0.22, 0.85), rubber: std(0x0b0b0c, 0.9, 0) };
  const e = upg.engine | 0, t = upg.turbo | 0, w = upg.weight | 0, n = upg.nitrous | 0, ty = upg.tyres | 0;
  if (hoodY !== null && (e || t)) {
    const s = (0.78 + 0.16 * Math.max(e, 1)) * K;
    const onBlower = e >= 3;   // with the blower the scoop sits on it, not on the hood
    // 12-25 (lobby: the blower stood above the bonnet): it is seated by the LOWEST point of the bonnet under its footprint (0.5 long across the car), so the bonnet hides its base from every side
    let bY = null; if (onBlower) { const bTops = []; for (const dx of [-0.1, 0.1]) for (const dz of [-0.26, 0, 0.26]) { const y = top(hoodX - 0.02 + dx, dz); if (y !== null) bTops.push(y); } bY = Math.min(...bTops, hoodY) + 0.115 * K * 0.35; }
    { const sc = makeScoop(THREE, s * (onBlower ? 0.62 : 1), pm); sc.traverse((o) => { o.userData.mark = true; o.castShadow = true; }); add(sc, hoodX - 0.02, onBlower ? bY + 0.1 * K : hoodY, 0); }   // the scoop
    if (e >= 2) for (const z of [-0.26, 0.26]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.045 * K, 0.055 * K, 0.26 * K, 12), chrome), hoodX - 0.15, hoodY + 0.12 * K, z * 1.1 * K);   // two stacks
    if (e >= 3) {
      // the blower lies ACROSS the car (axis z), smaller: its two ends face the sides, each a chrome lip round a dark disc with six blades; the scoop sits on top of it, the engine in front of it stays in view (12-24: a flat disc in front of the scoop hid the engine)
      const bw = new THREE.Group(), bR = 0.115 * K, bL = 0.5 * K; bw.userData.mark = true;
      const bcase = new THREE.Mesh(new THREE.CylinderGeometry(bR, bR, bL, 24), chrome); bcase.rotation.x = Math.PI / 2; bw.add(bcase);
      for (const sd of [-1, 1]) {
        const lip = new THREE.Mesh(new THREE.TorusGeometry(bR * 0.92, bR * 0.09, 8, 28), chrome); lip.position.z = sd * bL / 2; bw.add(lip);
        const disc = new THREE.Mesh(new THREE.CircleGeometry(bR * 0.86, 24), pm.dark); disc.position.z = sd * (bL / 2 + 0.004); disc.rotation.y = sd > 0 ? 0 : Math.PI; bw.add(disc);
        for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(bR * 0.8, bR * 0.17, 0.006 * K), steel); bl.position.z = sd * (bL / 2 + 0.01); bl.rotation.z = k * Math.PI / 6; bw.add(bl); }
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(bR * 0.16, bR * 0.16, 0.02 * K, 12), chrome); hub.rotation.x = Math.PI / 2; hub.position.z = sd * (bL / 2 + 0.014); bw.add(hub);
      }
      bw.traverse((o) => { o.userData.mark = true; o.castShadow = true; }); add(bw, hoodX - 0.02, bY, 0);
      for (const z of [-0.3, 0.3]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 8), steel), hoodX - 0.02, hoodY + 0.12, z);
    }
    for (let i = 0; i < t; i++) { const r = add(new THREE.Mesh(new THREE.TorusGeometry((0.13 + 0.05 * i) * K, 0.022 * K, 10, 28), glow(0x3ab8ff, 3.2)), hoodX + 0.34 + 0.04 * i, hoodY + 0.07, 0); r.rotation.y = Math.PI / 2; r.visible = false; (M.userData.turboRings || (M.userData.turboRings = [])).push(r); }   // the turbo's blue ring: shown only while the nitrous fires (app.js) and in the turbo's own close-up, never over the scoop
  }
  // 12-25 (lobby: a flat dark plate hovered over the bonnet and a loose rectangle over the roof): a carbon patch is a grid whose every point is laid on the body's own height (top), so it follows the curve; a point with no body under it joins the nearest one that has
  const carbonMat = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(0x141416), roughness: 0.28, metalness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const carbonPatch = (cx, cz, wx, wz) => {
    const g = new THREE.PlaneGeometry(wx, wz, 10, 8), pos = g.attributes.position, ys = []; let lo = Infinity;
    for (let i = 0; i < pos.count; i++) { const y = top(cx + pos.getX(i), cz - pos.getY(i)); ys.push(y); if (y !== null && y < lo) lo = y; }
    for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i), ys[i] !== null ? ys[i] + 0.006 : lo - 0.4, -pos.getY(i));   // a point with no body under it sinks inside the body, out of sight (not hovering past the edge)
    g.computeVertexNormals(); return new THREE.Mesh(g, carbonMat);
  };
  // the Weight parts, as carbon panels laid on the body (a debug run showed the two hood patches beside the blower cut across the paint stripes and read as plates; one over the Hot Rod's open cowl read as a wall): the roof panel grows with the level (60, 100 %), the boot lid gets one from level 2 (70, 100 %)
  if (w >= 1 && roofY !== null) { const x = c - 0.05 * L, f = w === 1 ? 0.6 : 1, p = carbonPatch(x, 0, 0.9 * f, ey * 0.9 * f); add(p, x, 0, 0); }
  if (w >= 2 && deckY !== null) { const x = c - 0.36 * L, f = w === 2 ? 0.7 : 1, p = carbonPatch(x, 0, 0.55 * f, ey * 0.8 * f); add(p, x, 0, 0); }
  if (n && deckY !== null) for (let i = 0; i < n; i++) {
    const R = 0.075 * K, Lb = (0.5 + 0.1 * n) * K * 0.8;
    const bt = makeBottle(THREE, R, Lb, pm, labelTex); bt.traverse((o) => { o.userData.mark = true; o.castShadow = true; }); add(bt, deckX + (n === 1 ? 0 : (i ? 0.2 : -0.2)), deckY + R * 1.7, 0);   // lying across the deck (axis along the car's width)
  }
  if (ty && wi && WHEELS[wi.key]) {   // a slick, a coloured sidewall line that turns, a rim: on each of the model's four wheels
    const WH = WHEELS[wi.key], lineCol = [0xff7a1a, 0xffd23a, 0xfff3d0][ty - 1], rimMat = std(ty === 1 ? 0xdfe4e8 : 0xffc247, 0.18, 1), spinners = [];
    // rubber with a tread: a canvas of blocks and grooves round the circumference (12-24: "rubber with tread and a side line instead of the dashed ring")
    const tc = document.createElement('canvas'); tc.width = 256; tc.height = 64; { const c = tc.getContext('2d'); c.fillStyle = '#121214'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#050506'; for (let x = 0; x < 256; x += 16) { c.save(); c.translate(x, 0); c.transform(1, 0, 0.5, 1, 0, 0); c.fillRect(0, 0, 3, 64); c.restore(); } c.fillRect(0, 30, 256, 4); c.fillStyle = '#1c1c20'; c.fillRect(0, 0, 256, 3); c.fillRect(0, 61, 256, 3); }
    const treadTex = new THREE.CanvasTexture(tc); treadTex.wrapS = treadTex.wrapT = THREE.RepeatWrapping; treadTex.repeat.set(2, 1); treadTex.colorSpace = THREE.SRGBColorSpace;
    const slick = new THREE.MeshStandardNodeMaterial({ map: treadTex, roughness: 0.9, metalness: 0 }), wallM = std(0x0b0b0c, 0.85, 0);
    for (const [xu, yu, ru, zu] of WH.w) for (const sd of [-1, 1]) {
      const rear = xu < 0;   // 12-25 (lobby: a wider coloured band is not a wider tyre): the REAR tyres get broader across (+15, +30, +45 %) and thicker rubber (+3, +5, +7 % of the radius), only a slim painted line
      const r = ru * sc, x = wi.cx + xu * sc, y = wi.ground + (yu - WH.ymin) * sc, zo = sd * zu * sc, baseW = 0.75 * r, wide = rear ? baseW * (1 + [0.15, 0.3, 0.45][ty - 1]) : (0.5 + 0.12 * ty) * r, rr = r * (rear ? 1.01 + [0.02, 0.04, 0.06][ty - 1] : 1.01), out = rear ? 0.02 * r + 0.6 * (wide - baseW) : 0;
      const G = new THREE.Group(); G.position.set(x, y, zo); G.userData.mark = true; M.add(G);
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, wide, 48), [slick, wallM, wallM]); tyre.rotation.x = Math.PI / 2; tyre.position.z = rear ? sd * (out - wide / 2) : -sd * wide * 0.42; tyre.userData.mark = true; G.add(tyre);   // the wider slick: stands a little proud of the baked tyre
      const sp = new THREE.Group(); sp.position.z = rear ? sd * (out + 0.006) : sd * 0.05; sp.userData.mark = true; G.add(sp); spinners.push(sp);
      const lineM = std(lineCol, 0.55, 0);   // painted: lit by the scene, no glow
      { const bw = r * 0.04; lineM.side = THREE.DoubleSide;   // a slim flat painted line on the tyre's outer face
        const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.8 - bw / 2, r * 0.8 + bw / 2, 64), lineM); ring.position.z = rear ? 0 : sd * 0.004; ring.userData.mark = true; sp.add(ring);   // the coloured band round the sidewall
        for (const a of [0, Math.PI]) { const tick = new THREE.Mesh(new THREE.BoxGeometry(r * 0.05, r * 0.14, r * 0.02), std(0xf2f2f2, 0.55, 0)); tick.position.set(Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68, 0); tick.rotation.z = a + Math.PI / 2; tick.userData.mark = true; sp.add(tick); } }   // and a white tick on two sides: they show the turning
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.5, r * 0.06, 8, 32), rimMat); rim.position.z = rear ? sd * (out + 0.012) : sd * 0.03; rim.userData.mark = true; G.add(rim);
      if (rear) { const face = new THREE.Mesh(new THREE.CircleGeometry(r * 0.5, 32), std(0x2a2d33, 0.35, 0.8)); face.position.z = sd * (out + 0.006); face.rotation.y = sd > 0 ? 0 : Math.PI; face.userData.mark = true; G.add(face); }   // the wheel's face in front of the broader tyre's cap
    }
    { const [xu, yu, ru, zu] = WH.w[0]; M.userData.anchor.tyres = [wi.cx + xu * sc, wi.ground + (yu - WH.ymin) * sc, zu * sc]; }   // the rear-left... the first wheel of the table, on its outer face
    M.userData.tick = (dt, speed) => { const w = speed / (WH.w[0][2] * sc); for (const sp of spinners) sp.rotation.z -= w * dt; };   // the dashes go round at the road's speed
  }
  M.userData.anchor.engine = M.userData.anchor.turbo = hoodY !== null ? [hoodX + (e >= 3 ? 0.3 : 0.25), hoodY + (e >= 3 ? 0.4 : 0.1) * (e >= 3 ? K : 1), 0] : null; M.userData.anchor.weight = roofY !== null ? [c - 0.05 * L, roofY, 0] : null; M.userData.anchor.nitrous = deckY !== null ? [deckX, deckY + 0.1, 0] : null;
  group.add(M);
  return M;
}
