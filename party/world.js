// Party Room's one shared world: the Saltwater Slam beach festival (volley/ art + models) behind every minigame.
// Three moods from the same set, by light: day, sunset, night (spotlights, glowing lamps, stars).
//   const W = await loadWorld(loader)   once;   const w = W.build(S)   after S.clear(): adds the set to S.root, uses S.fit, S.mood, S.title
//   w.tick(t, dt, cheer)                every frame (sea, crowd jump, gulls, spotlights)
import * as T from 'three';

const U = (p) => new URL('../volley/' + p, import.meta.url).href;
const HI = new URLSearchParams(location.search).get('hi') === '1';
const CUBE = new T.BoxGeometry(1, 1, 1);
const CLOTH = ['smoothstep(1.15, 1.5, max(c.g, c.b) / max(c.r, 0.004))', 'smoothstep(0.55, 0.65, c.g / max(c.r, 0.004)) * (1.0 - smoothstep(0.25, 0.4, c.b / max(c.g, 0.004)))'];
export const MOODS = {
  day: { sky: ['#6fcdf0', '#c4eef0', '#fff0c4'], sand: 0xffffff, sea: [0xeafffb, 0xbff3ee, 0x2fb8cf, 0x25a9c4, 0x3ec6d6, 0x1e9bbb], hemi: [0xfff3d6, 0xe8b978, 1.5], sun: [0xfff0c8, 2.2], fog: 0xc4eef0 },
  sunset: { sky: ['#8a6ab8', '#f6a08a', '#ffe0a0'], sand: 0xffe2b0, sea: [0xfff0d0, 0xffe0b0, 0x6fb8c8, 0x5aa8c0, 0x86c4cc, 0x4a98b8], hemi: [0xffe8cc, 0xe8b88a, 1.45], sun: [0xffd8a0, 2.4], sunPos: [14, 5.2, 7], fog: 0xf6b090 },
  night: { sky: ['#0d1238', '#232a66', '#4a4490'], sand: 0x3a56c0, sea: [0x8b96c8, 0x6f7ab2, 0x1b4690, 0x173d86, 0x22508f, 0x12397a], hemi: [0xc8d0ff, 0x6a64b0, 1.35], sun: [0xc8d4ff, 1.3], fog: 0x232a66, lamps: true, spots: true },
};
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
function meshOf(src) {
  let mesh = null; src.scene.updateMatrixWorld(true); src.scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
  const geo = mesh.geometry.clone(); geo.applyMatrix4(mesh.matrixWorld); return { geo, material: mesh.material };
}
const ctex = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };

export async function loadWorld(loader) {
  const tl = new T.TextureLoader(), tex = (p, rep) => new Promise((ok) => tl.load(U(p), (t) => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = T.RepeatWrapping; ok(t); }, undefined, () => ok(null)));
  const names = ['bleachers', 'palm-tree', 'parasol', 'cooler', 'seagull', 'boardwalk-lamp-post', 'scoreboard-frame', 'spectator-man', 'spectator-woman'];
  const [sand, sea, sheet] = await Promise.all([tex('art/sand.webp'), tex('art/sea.webp'), tex('art/sponsor-boards-6-on-one-sheet.webp')]);
  const M = {}; let fp = null; const full = () => fp || (fp = Promise.all(names.map((n) => (HI ? Promise.reject() : loader.loadAsync(new URL('shared/models/lo/w-' + n + '.glb', import.meta.url).href)).catch(() => loader.loadAsync(U('models/' + n + '.glb'))).catch(() => null))).then((g) => { names.forEach((n, i) => { M[n] = g[i] && meshOf(g[i]); });
  // the bleachers without their awning
  if (M.bleachers) { const flat = M.bleachers.geo.clone().rotateY(-Math.PI / 2).toNonIndexed(), pos = flat.attributes.position, keep = [];
    for (let t = 0; t < pos.count; t += 3) if ((pos.getY(t) + pos.getY(t + 1) + pos.getY(t + 2)) / 3 < 0.745) keep.push(t, t + 1, t + 2);
    const seats = new T.BufferGeometry(); for (const [nm, a] of Object.entries(flat.attributes)) { const out = new Float32Array(keep.length * a.itemSize); keep.forEach((v, i) => { for (let j = 0; j < a.itemSize; j++) out[i * a.itemSize + j] = a.array[v * a.itemSize + j]; }); seats.setAttribute(nm, new T.BufferAttribute(out, a.itemSize)); }
    M.seats = { geo: seats, material: M.bleachers.material }; }
  return true; }));   // the props are fetched on the first full() call, after the menu is usable
  return { sand, sea, sheet, M, full, build: (S) => build(S, { sand, sea, sheet, M }) };
}

function build(S, A) {
  const mood = MOODS[S.mood] || MOODS.day, M = A.M, f = S.fit, turn = !!S.turn, LW = turn ? (f.h || 8) : (f.w || 14), Hz = (turn ? (f.w || 14) : (f.h || 8)) / 2 + 0.7, root = new T.Group(); S.root.add(root); root.rotation.y = turn ? -Math.PI / 2 : 0;
  seed = 11;
  // light
  S.hemi.color.set(mood.hemi[0]); S.hemi.groundColor.set(mood.hemi[1]); S.hemi.intensity = mood.hemi[2];
  S.sun.color.set(mood.sun[0]); S.sun.intensity = mood.sun[1]; S.sun.position.set(...(mood.sunPos || [7, 15, 10]));
  // sky and far fog
  const sky = ctex(512, 256, (x, w, h) => { const g2 = x.createLinearGradient(0, 0, 0, h); mood.sky.forEach((c, i) => g2.addColorStop([0, 0.55, 1][i], c)); x.fillStyle = g2; x.fillRect(0, 0, w, h);
    if (mood.spots) { for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.6})`; x.fillRect(rnd() * w, rnd() * h * 0.6, 1 + (rnd() < 0.15), 1 + (rnd() < 0.15)); } x.fillStyle = '#f4f1d0'; x.beginPath(); x.arc(w * 0.78, h * 0.2, 14, 0, 7); x.fill(); }
    else if (S.mood === 'sunset') { x.fillStyle = '#fff1b0'; x.beginPath(); x.arc(w * 0.3, h * 0.62, 26, 0, 7); x.fill(); } });
  S.scene.background = sky; S.scene.fog = new T.Fog(mood.fog, 34, 100);
  // sand
  const sm = new T.MeshLambertMaterial({ color: mood.sand, map: A.sand }); if (A.sand) { A.sand.repeat.set(26, 9); }
  const sand = new T.Mesh(new T.PlaneGeometry(130, 46), sm); sand.rotation.x = -Math.PI / 2; sand.position.set(0, -0.6, -Hz - 7 + 23); sand.receiveShadow = true; root.add(sand);
  // the sea: cubes that bob, foam on the first row
  const cols = Math.ceil(120 / 3.2), rows = 22, cell = 3.2, water = new T.InstancedMesh(CUBE, new T.MeshLambertMaterial({ map: A.sea }), cols * rows), wd = [], c = new T.Color();
  water.frustumCulled = false; const SEAB = new T.Color();
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { wd.push({ x: (i - cols / 2) * cell, z: -Hz - 12 - j * cell, k: rnd() * 6 }); const k = rnd() * 4 | 0; water.setColorAt(j * cols + i, c.set(mood.sea[j === 0 ? k % 2 : 2 + k]).lerp(SEAB.set(mood.sea[3]), j === 0 ? 0 : 0.65)); if (mood.spots && Math.abs(wd[j * cols + i].x - 10) < 2.6 + j * 0.12 && j > 0) water.setColorAt(j * cols + i, c.set(j % 2 ? 0xf2f6ff : 0xbcd0ff)); }
  root.add(water);
  // bleachers, crowd, boards
  const D = Hz, stands = new T.Group(), span = Math.max(24, LW * 1.7); root.add(stands);
  const PP = []; const crowd = [], crowdData = [[], []]; let sticks = null;

  if (M.seats) { const n = Math.ceil(span / 4.75), w = span / n, sc = w / 0.9; for (let i = 0; i < n; i++) { const o = new T.Mesh(M.seats.geo, M.seats.material); o.position.set(-span / 2 + w * (i + 0.5), 0, -D - 3.25); o.scale.setScalar(sc); o.scale.y = sc * 0.68; o.receiveShadow = true; stands.add(o); } }
  stands.updateMatrixWorld(true);
  const ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0), per = Math.round(span / 1.15), nrows = 2;
  for (let row = 0; row < nrows; row++) for (let j = 0; j < per; j++) { const q = { x: (j - per / 2) * 1.07 + (row % 2) * 0.5, y: 0.6 + row * 0.75, z: -D - 2.3 - row * 0.95, k: rnd() * 6, hop: 0.6 + rnd() * 0.7, size: 1.32 + rnd() * 0.22, turn: (rnd() - 0.5) * 0.7 }; ray.set(new T.Vector3(q.x, 9, q.z), down); const h = ray.intersectObject(stands, true)[0]; if (h) q.y = h.point.y; crowdData[rnd() < 0.5 ? 0 : 1].push(q); }
  ['spectator-man', 'spectator-woman'].forEach((nm, n) => { const m = M[nm]; if (!m || !crowdData[n].length) return; const geo = m.geo.clone().rotateY(-Math.PI / 2), mat = m.material.clone();
    mat.onBeforeCompile = (sh) => { sh.vertexShader = 'attribute float aHue;\nvarying float vHue;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHue = aHue;');
      sh.fragmentShader = 'varying float vHue;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n{ vec3 c = diffuseColor.rgb; float cloth = ${CLOTH[n]}; vec3 ax = vec3(0.57735); vec3 turned = c * cos(vHue) + cross(ax, c) * sin(vHue) + ax * dot(ax, c) * (1.0 - cos(vHue)); diffuseColor.rgb = mix(c, max(turned, vec3(0.0)), cloth); }`); };
    mat.customProgramCacheKey = () => 'pcrowd' + n; geo.setAttribute('aHue', new T.InstancedBufferAttribute(Float32Array.from(crowdData[n], () => rnd() * Math.PI * 2), 1));
    const im = new T.InstancedMesh(geo, mat, crowdData[n].length); im.frustumCulled = false; root.add(im); crowd.push([im, crowdData[n]]); });
  if (mood.spots) { const n = crowdData[0].length + crowdData[1].length, st = new T.InstancedMesh(new T.BoxGeometry(0.09, 0.55, 0.09), new T.MeshBasicMaterial({ toneMapped: false }), n), all = [...crowdData[0], ...crowdData[1]], pal = [0xff3a8a, 0x3affd0, 0xffe03a, 0x6a8aff, 0xff7a2a]; all.forEach((q, i) => { st.setColorAt(i, c.set(pal[i % 5])); }); st.frustumCulled = false; root.add(st); sticks = [st, all]; }
  // ad boards along the front of the stands
  if (A.sheet) for (let i = 0; i < 6; i++) { const t = A.sheet.clone(); t.repeat.set(1, 1 / 6); t.offset.set(0, (5 - i) / 6); t.needsUpdate = true; const b = new T.Mesh(new T.PlaneGeometry(4.2, 0.95), new T.MeshBasicMaterial({ map: t })); b.position.set((i - 2.5) * 4.35, 0.5, -D - 1.6); root.add(b); }
  // the title sign on the scoreboard frame
  let setSign = null;
  if (M['scoreboard-frame'] && S.title !== ' ') { const fr = M['scoreboard-frame'], geo = fr.geo.clone().rotateY(-Math.PI / 2), k = S.cam.aspect < 1 ? 7.2 : 6.8, fz = -D - 5.4, fy = (S.cam.aspect < 1 ? 4.6 : 5.15) - 0.45 * k; const o = new T.Mesh(geo, fr.material); o.position.set(0, fy, fz); o.scale.setScalar(k); root.add(o); geo.computeBoundingBox(); S.signTop = new T.Vector3(0, fy + geo.boundingBox.max.y * k, fz);
    const paint = (txt, big, col, sub) => (x, w, h) => { x.fillStyle = '#17203a'; x.fillRect(0, 0, w, h); x.fillStyle = col || (mood.spots ? '#7fe6ff' : '#ffd23a'); x.font = (big ? '700 200px' : '700 76px') + ' "PartyFace",Impact,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; if (txt.includes('\n')) { const L = txt.split('\n'); x.font = '700 80px "PartyFace",Impact,sans-serif'; L.forEach((ln, k) => x.fillText(ln, w / 2, h / 2 + (k - (L.length - 1) / 2) * 96, w - 40)); } else if (sub) { x.font = '700 38px "PartyFace",Impact,sans-serif'; x.fillStyle = '#fff1c4'; x.fillText(sub, w / 2, h - 34, w - 30); x.fillStyle = col || '#ffd23a'; x.font = '700 150px "PartyFace",Impact,sans-serif'; x.fillText(txt, w / 2, h / 2 - 22, w - 40); } else x.fillText(txt, w / 2, h / 2 + (big ? 10 : 0), w - 40); }, label = ctex(512, 256, paint(S.title || 'PARTY ROOM')); setSign = (txt, col, sub) => { const c = label.image, x = c.getContext('2d'); paint(txt || S.title || 'PARTY ROOM', !!txt, col, sub)(x, c.width, c.height); label.needsUpdate = true; };
    const face = new T.Mesh(new T.PlaneGeometry(5.05 * k / 6.8, 2.2 * k / 6.8), new T.MeshBasicMaterial({ map: label, toneMapped: false })); face.position.set(0, S.cam.aspect < 1 ? 4.6 : 5.15, fz + 0.62 * k / 6.8); root.add(face); }
  // palms, parasols, cooler, lamps with string lights, gulls
  const place = (m, parent, x, y, z, s, turn = 0) => { if (!m) return null; const o = new T.Mesh(m.geo, m.material); o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.y = turn; o.receiveShadow = true; parent.add(o); return o; };
  const sx = LW / 2 + 2.2;
  for (const [x, z, h, t] of [[-sx, -D - 0.6, 6.6, 0.4], [sx, -D - 0.9, 7.2, 2.5]]) place(M['palm-tree'], root, x, -0.6, z, h, t);
  for (const [x, z, t] of [[sx + 1.5, -2.6, 2.4]]) place(M.parasol, root, x, -0.95, z, 3.5, t);
  const lampM = M['boardwalk-lamp-post'], lampX = [-9, 9];
  if (lampM) { const glow = lampM.material.clone(); if (mood.lamps) { glow.emissive = new T.Color(0xffffff); glow.emissiveMap = glow.map; glow.emissiveIntensity = 1.1; } for (const x of lampX) place({ geo: lampM.geo, material: glow }, root, x, -0.6, -D - 6.3, 7.6, x * 0.1); }
  // string lights and bunting between the lamp posts
  const bulbs = new T.InstancedMesh(new T.SphereGeometry(0.13, 8, 6), new T.MeshBasicMaterial({ toneMapped: false }), 90), flags = new T.InstancedMesh(new T.ConeGeometry(0.26, 0.55, 3).rotateX(Math.PI), new T.MeshLambertMaterial(), 60), d3 = new T.Object3D(), cc = [0xff5a3c, 0x2f9bff, 0xffd23a, 0x3ddc84, 0xff9ad0];
  const zr = -D - 6.6; let nb = 0, nf = 0;   // the bunting hangs BEHIND the scoreboard, never across its text
  for (let s = 0; s < 3; s++) for (let i = 0; i < 30; i++) { const t = i / 29, x = -span / 2 + t * span, y = 4.9 - Math.sin(t * Math.PI) * 0.0 - 0.55 * Math.sin(((t * 4) % 1) * Math.PI) - s * 0.0; if (s === 0) { d3.position.set(x, y + 3.4, zr + 0.2); d3.scale.setScalar(1); d3.updateMatrix(); bulbs.setMatrixAt(nb, d3.matrix); bulbs.setColorAt(nb++, c.set(mood.spots ? 0xffb84a : cc[i % 5])); }
    else if (s === 1 && nf < 60) { d3.position.set(x, y + 3.1, zr + 0.2); d3.rotation.set(0, 0, 0); d3.updateMatrix(); flags.setMatrixAt(nf, d3.matrix); flags.setColorAt(nf++, c.set(cc[i % 5])); } }
  bulbs.count = nb; flags.count = nf; root.add(bulbs, flags);
  // beach props along the back strip: towels, a beach ball, a bucket and spade, a surfboard, a cooler stays by the palm
  { const pz = -Hz + 0.15, P = (g, x, z, ry = 0) => { g.position.set(x, -0.6, z); g.rotation.y = ry; root.add(g); PP.push([g, z]); return g; }, lam = (c) => new T.MeshLambertMaterial({ color: c });
    const towel = (x, z, c1, c2, ry) => { const g = new T.Group(); for (let k = 0; k < 5; k++) { const m = new T.Mesh(new T.BoxGeometry(1.7, 0.06, 0.32), lam(k % 2 ? c1 : c2)); m.position.set(0, 0.03, (k - 2) * 0.32); g.add(m); } return P(g, x, z, ry); };
    const ball = (x, z) => { const bt = ctex(128, 64, (x2, w2, h2) => { const cs = ['#ff5a3c', '#fff', '#2f9bff', '#fff', '#ffd23a', '#fff']; cs.forEach((c3, k) => { x2.fillStyle = c3; x2.fillRect(k * w2 / 6, 0, w2 / 6 + 1, h2); }); }); const m = new T.Mesh(new T.SphereGeometry(0.42, 14, 10), new T.MeshLambertMaterial({ map: bt })); m.position.y = 0.42; const g = new T.Group(); g.add(m); return P(g, x, z); };
    const bucket = (x, z) => { const g = new T.Group(), b = new T.Mesh(new T.CylinderGeometry(0.3, 0.22, 0.4, 12), lam(0xff5a8a)); b.position.y = 0.2; const sp = new T.Mesh(new T.BoxGeometry(0.1, 0.05, 0.55), lam(0x2f9bff)); sp.position.set(0.55, 0.05, 0.1); sp.rotation.y = 0.5; g.add(b, sp); return P(g, x, z); };
    const board = (x, z, c) => { const g = new T.Group(), b = new T.Mesh(new T.CapsuleGeometry(0.28, 2.6, 4, 10), lam(c)); b.scale.set(1, 1, 0.22); b.position.y = 1.5; b.rotation.z = 0.12; const st = new T.Mesh(new T.BoxGeometry(0.1, 2.9, 0.05), lam(0xffffff)); st.position.set(0, 1.5, 0.08); st.rotation.z = 0.12; g.add(b, st); return P(g, x, z, 0.2); };
    const cols = [[0xff5a3c, 0xfff1c4], [0x2f9bff, 0xffffff], [0xffd23a, 0xff7a2a]], L2 = LW / 2;
    towel(-L2 * 0.72, pz, cols[0][0], cols[0][1], 0.1); ball(-L2 * 0.42, pz + 0.1); bucket(-L2 * 0.12, pz); towel(L2 * 0.3, pz, cols[1][0], cols[1][1], -0.12); board(L2 + 2.0, pz - 0.3, 0xff9ad0); towel(L2 * 0.95, pz, cols[2][0], cols[2][1], 0.2); }
  // gulls
  const gulls = []; if (M.seagull) for (let i = 0; i < 1; i++) { const o = place(M.seagull, root, 0, 8, -15, 1.3); o.castShadow = false; gulls.push(o); }
  // night: three spotlight cones over the field
  const cones = []; if (mood.spots) for (let k = 0; k < 3; k++) { const m = new T.Mesh(new T.ConeGeometry(1.7, 11, 20, 1, true), new T.MeshBasicMaterial({ color: k === 1 ? 0xfff2c8 : 0x9ad8ff, transparent: true, opacity: 0.07, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); m.position.set((k - 1) * 5, 5.5, -1); root.add(m); cones.push(m); }
  const dm = new T.Object3D(); let signOn = false, signAt = 0, lastT = 0;
  // props that arrive after the menu rise out of the sand, far ones first (S.fadeProps)
  const rise = []; if (S.fadeProps) { const z0 = -Hz - 8, zs = 2 * Hz + 16; [stands, ...crowd.map((c) => c[0]), ...PP.map((q) => q[0])].forEach((o, n) => { const z = n < 1 + crowd.length ? -Hz : PP[n - 1 - crowd.length][1]; o.userData.sy = o.scale.y; o.scale.y = 0.001; rise.push([o, Math.max(0, Math.min(1, (z - z0) / zs)) * 0.7]); }); }
  let riseT = 0;
  return { root, setSign: (txt, col, hold, sub) => { if (!setSign) return; setSign(txt, col, sub); signOn = !!txt && !hold; signAt = lastT; }, tick(t, dt, cheer) { lastT = t; if (rise.length) { riseT += dt; let live = 0; for (const [o, d] of rise) { const k = Math.max(0, Math.min(1, (riseT - d) / 0.5)); o.scale.y = o.userData.sy * Math.max(0.001, 1 - (1 - k) * (1 - k)); if (k < 1) live++; } if (!live) rise.length = 0; } if (signOn && t - signAt > 0.85) { setSign(''); signOn = false; }
    wd.forEach((q, i) => { dm.position.set(q.x, -0.75 + Math.sin(t * 1.5 + q.k + q.z * 0.3) * 0.2, q.z); dm.scale.set(3.2, 1.4, 3.2); dm.updateMatrix(); water.setMatrixAt(i, dm.matrix); }); water.instanceMatrix.needsUpdate = true;
    crowd.forEach(([im, list]) => { list.forEach((q, i) => { const bob = Math.abs(Math.sin(t * (cheer > 0 ? 7 : 1.8) * q.hop + q.k)) * (cheer > 0 ? 0.5 : 0.07); dm.position.set(q.x, q.y + bob, q.z); dm.rotation.set(0, q.turn, 0); dm.scale.setScalar(q.size); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); }); im.instanceMatrix.needsUpdate = true; }); dm.rotation.set(0, 0, 0);
    if (sticks) { sticks[1].forEach((q, i) => { const bob = Math.abs(Math.sin(t * (cheer > 0 ? 7 : 1.8) * q.hop + q.k)) * (cheer > 0 ? 0.5 : 0.07); dm.position.set(q.x + 0.28, q.y + bob + 1.05, q.z + 0.1); dm.rotation.set(0, 0, Math.sin(t * 3 + q.k) * 0.5); dm.scale.setScalar(1); dm.updateMatrix(); sticks[0].setMatrixAt(i, dm.matrix); }); sticks[0].instanceMatrix.needsUpdate = true; dm.rotation.set(0, 0, 0); }
    gulls.forEach((g, i) => { g.position.set(((t * (2.5 + i) + i * 22) % 60) - 30, 8 + i * 1.2 + Math.sin(t * 1.7 + i) * 0.4, -15 - i * 4); g.rotation.set(0, -Math.PI / 2, Math.sin(t * 2.2 + i * 2) * 0.18); });
    cones.forEach((m, k) => { m.rotation.z = Math.sin(t * 0.7 + k * 2) * 0.35; m.rotation.x = Math.cos(t * 0.5 + k) * 0.15; });
  } };
}
