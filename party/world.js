// Party Room's one shared world: the Saltwater Slam beach festival (volley/ art + models) behind every minigame.
// Three moods from the same set, by light: day, sunset, night (spotlights, glowing lamps, stars).
//   const W = await loadWorld(loader)   once;   const w = W.build(S)   after S.clear(): adds the set to S.root, uses S.fit, S.mood, S.title
//   w.tick(t, dt, cheer)                every frame (sea, crowd jump, gulls, spotlights)
import * as T from 'three';
import { makeFans, settle } from '../kit/fans.js';
import { PLACES, placeLoader, buildPlace } from './places.js';

const U = (p) => new URL('../volley/' + p, import.meta.url).href;
const HI = new URLSearchParams(location.search).get('hi') === '1';
const CUBE = new T.BoxGeometry(1, 1, 1);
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
  const names = ['bleachers', 'palm-tree', 'parasol', 'cooler', 'seagull', 'boardwalk-lamp-post', 'scoreboard-frame'];
  const [sand, sea, sheet] = await Promise.all([tex('art/sand.webp'), tex('art/sea.webp'), tex('art/sponsor-boards-6-on-one-sheet.webp')]);
  const M = {}; let fp = null; const full = () => fp || (fp = Promise.all(names.map((n) => (HI ? Promise.reject() : loader.loadAsync(new URL('shared/models/lo/w-' + n + '.glb', import.meta.url).href)).catch(() => loader.loadAsync(U('models/' + n + '.glb'))).catch(() => null))).then((g) => { names.forEach((n, i) => { M[n] = g[i] && meshOf(g[i]); });
  // the bleachers without their awning
  if (M.bleachers) { const flat = M.bleachers.geo.clone().rotateY(-Math.PI / 2).toNonIndexed(), pos = flat.attributes.position, keep = [];
    for (let t = 0; t < pos.count; t += 3) if ((pos.getY(t) + pos.getY(t + 1) + pos.getY(t + 2)) / 3 < 0.745) keep.push(t, t + 1, t + 2);
    const seats = new T.BufferGeometry(); for (const [nm, a] of Object.entries(flat.attributes)) { const out = new Float32Array(keep.length * a.itemSize); keep.forEach((v, i) => { for (let j = 0; j < a.itemSize; j++) out[i * a.itemSize + j] = a.getComponent(v, j); }); seats.setAttribute(nm, new T.BufferAttribute(out, a.itemSize)); }
    M.seats = { geo: seats, material: M.bleachers.material }; }
  return true; }));   // the props are fetched on the first full() call, after the menu is usable
  const places = placeLoader(loader, meshOf);
  return { sand, sea, sheet, M, full: (where) => (PLACES[where] ? places.load(where) : full()), shared: () => [sand, sea, sheet, ...places.all, ...Object.values(M).flatMap((m) => (m ? [m.geo, m.material] : []))], build: (S) => build(S, { sand, sea, sheet, M, places }) };
}

// the words on the title sign: a picture that can be repainted (setSign), k the size of its frame, fz where it hangs
function signFace(S, root, mood, k, fz, fy = S.cam.aspect < 1 ? 4.6 : 5.15) { let setSign = null;
    const paint = (txt, big, col, sub) => (x, w, h) => { x.fillStyle = '#17203a'; x.fillRect(0, 0, w, h); x.fillStyle = col || (mood.spots ? '#7fe6ff' : '#ffd23a'); x.font = (big ? '700 200px' : '700 76px') + ' "PartyFace",Impact,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; if (txt.includes('\n')) { const L = txt.split('\n'); x.font = '700 80px "PartyFace",Impact,sans-serif'; L.forEach((ln, k) => x.fillText(ln, w / 2, h / 2 + (k - (L.length - 1) / 2) * 96, w - 40)); } else if (sub) { x.font = '700 38px "PartyFace",Impact,sans-serif'; x.fillStyle = '#fff1c4'; x.fillText(sub, w / 2, h - 34, w - 30); x.fillStyle = col || '#ffd23a'; x.font = '700 150px "PartyFace",Impact,sans-serif'; x.fillText(txt, w / 2, h / 2 - 22, w - 40); } else x.fillText(txt, w / 2, h / 2 + (big ? 10 : 0), w - 40); }, label = ctex(512, 256, paint(S.title || 'PARTY ROOM')); setSign = (txt, col, sub) => { const c = label.image, x = c.getContext('2d'); paint(txt || S.title || 'PARTY ROOM', !!txt, col, sub)(x, c.width, c.height); label.needsUpdate = true; };
    const face = new T.Mesh(new T.PlaneGeometry(5.05 * k / 6.8, 2.2 * k / 6.8), new T.MeshBasicMaterial({ map: label, toneMapped: false })); face.position.set(0, fy, fz + 0.62 * k / 6.8); root.add(face);
  return setSign; }

function build(S, A) {
  const pl = PLACES[S.where], mood = pl ? pl.mood : MOODS[S.mood] || MOODS.day, M = A.M, f = S.fit, turn = !!S.turn, LW = turn ? (f.h || 8) : (f.w || 14), Hz = (turn ? (f.w || 14) : (f.h || 8)) / 2 + 0.7, root = new T.Group(); S.root.add(root); root.rotation.y = turn ? -Math.PI / 2 : 0;
  seed = 11;
  // light
  S.hemi.color.set(mood.hemi[0]); S.hemi.groundColor.set(mood.hemi[1]); S.hemi.intensity = mood.hemi[2];
  S.sun.color.set(mood.sun[0]); S.sun.intensity = mood.sun[1]; S.sun.position.set(...(mood.sunPos || [7, 15, 10]));
  // sky and far fog
  const sky = ctex(512, 256, (x, w, h) => { const g2 = x.createLinearGradient(0, 0, 0, h); mood.sky.forEach((c, i) => g2.addColorStop([0, 0.55, 1][i], c)); x.fillStyle = g2; x.fillRect(0, 0, w, h);
    if (mood.spots) { for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.6})`; x.fillRect(rnd() * w, rnd() * h * 0.6, 1 + (rnd() < 0.15), 1 + (rnd() < 0.15)); } x.fillStyle = '#f4f1d0'; x.beginPath(); x.arc(w * 0.78, h * 0.2, 14, 0, 7); x.fill(); }
    else if (S.mood === 'sunset') { x.fillStyle = '#fff1b0'; x.beginPath(); x.arc(w * 0.3, h * 0.62, 26, 0, 7); x.fill(); } });
  S.scene.background = sky; S.scene.fog = new T.Fog(mood.fog, 34, 100);
  if (pl) {   // a place of its own instead of the beach (places.js), with the same title sign in another frame
    const D = Hz, w = buildPlace(T, S, A, S.where, root, { D, LW, rnd, ctex, makeFans, haze: [mood.fog, 0.05] }), up = S.cam.aspect < 1, k = up ? 7.2 : 6.8, y = up ? pl.signUp || 4.6 : 5.15, fz = -D - (pl.signZ || 5.2); let setSign = null, on = false, at = 0, last = 0;
    if (S.title !== ' ') { w.frame(5.05 * k / 6.8, 2.2 * k / 6.8, y, fz); S.signTop = new T.Vector3(0, y + 1.1 * k / 6.8 + 0.34, fz); setSign = signFace(S, root, mood, k, fz - 0.5, y); }
    return { root, setSign: (txt, col, hold, sub) => { if (!setSign) return; setSign(txt, col, sub); on = !!txt && !hold; at = last; }, tick(t, dt, cheer) { last = t; if (on && t - at > 0.85) { setSign(''); on = false; } w.tick && w.tick(t, dt, cheer || 0); } }; }
  // sand
  const sm = new T.MeshLambertMaterial({ color: mood.sand, map: A.sand }); if (A.sand) { A.sand.repeat.set(36, 15); }
  const sand = new T.Mesh(new T.PlaneGeometry(130, 51), sm); sand.rotation.x = -Math.PI / 2; sand.position.set(0, -0.6, -Hz - 12 + 25.5); sand.receiveShadow = true; root.add(sand);
  // the sea: cubes that bob, foam on the first row
  const cols = Math.ceil(120 / 3.2), rows = 22, cell = 3.2, water = new T.InstancedMesh(CUBE, new T.MeshLambertMaterial({ map: A.sea }), cols * rows), wd = [], c = new T.Color();
  water.frustumCulled = false; const SEAB = new T.Color();
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { wd.push({ x: (i - cols / 2) * cell, z: -Hz - 12 - j * cell, k: rnd() * 6 }); const k = rnd() * 4 | 0; water.setColorAt(j * cols + i, c.set(mood.sea[2 + k]).lerp(SEAB.set(mood.sea[j ? 3 : 4]), 0.65)); if (mood.spots && Math.abs(wd[j * cols + i].x - 10) < 2.6 + j * 0.12 && j > 0) water.setColorAt(j * cols + i, c.set(j % 2 ? 0xf2f6ff : 0xbcd0ff)); }
  root.add(water);
  // where it meets the beach: wet sand, and a thin line of foam that runs up and back
  const foamT = ctex(512, 64, (x) => { x.clearRect(0, 0, 512, 64); for (const [y0, a, col] of [[30, 9, 'rgba(255,255,255,.45)'], [42, 7, 'rgba(255,255,255,.95)']]) { x.fillStyle = col; x.beginPath(); x.moveTo(0, 0); x.lineTo(512, 0); for (let i = 512; i >= 0; i -= 8) x.lineTo(i, y0 + a * Math.sin(i / 512 * 6.2832 * 3) + a * 0.5 * Math.sin(i / 512 * 6.2832 * 7 + 1)); x.fill(); } x.globalCompositeOperation = 'destination-out'; const g = x.createLinearGradient(0, 0, 0, 34); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 512, 34); }); foamT.wrapS = T.RepeatWrapping; foamT.repeat.set(9, 1);
  const wetM = new T.MeshLambertMaterial({ color: 0x9a7a52, transparent: true, opacity: 0.42, depthWrite: false }), wet = new T.Mesh(new T.PlaneGeometry(130, 1.5), wetM); wet.rotation.x = -Math.PI / 2; wet.position.set(0, -0.594, -Hz - 11.25); root.add(wet);
  const foam = new T.Mesh(new T.PlaneGeometry(130, 2.4), new T.MeshLambertMaterial({ map: foamT, color: mood.sea[0], transparent: true, depthWrite: false })); foam.rotation.x = -Math.PI / 2; foam.position.set(0, -0.585, -Hz - 12); foam.renderOrder = 1; root.add(foam);
  // bleachers, crowd, boards
  const D = Hz, stands = new T.Group(), span = Math.max(24, LW * 1.7); root.add(stands);
  const PP = []; const crowd = [], taken = []; let sticks = null;

  if (M.seats) { const n = Math.ceil(span / 4.75), w = span / n, sc = w / 0.9; for (let i = 0; i < n; i++) { const o = new T.Mesh(M.seats.geo, M.seats.material); o.position.set(-span / 2 + w * (i + 0.5), -0.6, -D - 3.25); o.scale.setScalar(sc); o.scale.y = sc * 0.68; o.receiveShadow = true; stands.add(o); } }
  stands.updateMatrixWorld(true);
  const per = Math.round(span / 1.15), nrows = 3;
  for (let row = 0; row < nrows; row++) for (let j = 0; j < per; j++) { if (rnd() > [0.88, 0.6, 0.95][row]) continue; const q = { x: (j - per / 2) * 1.07 + (row % 2) * 0.5 + (rnd() - 0.5) * 0.36, row, y: 0, z: -D - 3.25 + [0.66, 0.28, -0.12][row], k: rnd() * 6, hop: 0.6 + rnd() * 0.7, s: 1.42, ry: (rnd() - 0.5) * 0.3, sit: rnd() < [0.65, 0.6, 0.45][row] * (mood.spots ? 0.5 : 1) }; taken.push(q); }
  const seatsTaken = M.seats ? settle(T, stands, taken) : taken.map((q) => ({ ...q, y: -0.6, sit: false })), fans = makeFans(T, seatsTaken, { haze: mood.spots ? null : [mood.fog, 0.05] }); root.add(fans.mesh); crowd.push([fans.mesh, seatsTaken]);
  if (mood.spots) { const all = seatsTaken.filter((q) => q.k < 2.4), n = all.length, st = new T.InstancedMesh(new T.BoxGeometry(0.09, 0.55, 0.09), new T.MeshBasicMaterial({ toneMapped: false }), n), pal = [0xff3a8a, 0x3affd0, 0xffe03a, 0x6a8aff, 0xff7a2a]; all.forEach((q, i) => { st.setColorAt(i, c.set(pal[i % 5])); }); st.frustumCulled = false; root.add(st); sticks = [st, all]; }
  // ad boards along the front of the stands
  if (A.sheet) for (let i = 0; i < 6; i++) { const t = A.sheet.clone(); t.repeat.set(1, 1 / 6); t.offset.set(0, (5 - i) / 6); t.needsUpdate = true; const b = new T.Mesh(new T.PlaneGeometry(4.2, 0.95), new T.MeshBasicMaterial({ map: t })); b.position.set((i - 2.5) * 4.35, -0.1, -D - 1.6); root.add(b); }
  // the title sign on the scoreboard frame
  let setSign = null;
  if (M['scoreboard-frame'] && S.title !== ' ') { const fr = M['scoreboard-frame'], geo = fr.geo.clone().rotateY(-Math.PI / 2), k = S.cam.aspect < 1 ? 7.2 : 6.8, fz = -D - 5.4, fy = (S.cam.aspect < 1 ? 4.6 : 5.15) - 0.45 * k; const o = new T.Mesh(geo, fr.material); o.position.set(0, fy, fz); o.scale.setScalar(k); root.add(o); geo.computeBoundingBox(); S.signTop = new T.Vector3(0, fy + geo.boundingBox.max.y * k, fz);
    setSign = signFace(S, root, mood, k, fz); }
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
    foam.position.z = -Hz - 11.9 + Math.sin(t * 0.7) * 0.35; wetM.opacity = 0.42 - 0.1 * Math.sin(t * 0.7 - 0.6);
    wd.forEach((q, i) => { dm.position.set(q.x, -1.4 + Math.sin(t * 1.5 + q.k + q.z * 0.3) * (i < cols ? 0.02 : 0.09), q.z); dm.scale.set(3.2, 1.4, 3.2); dm.updateMatrix(); water.setMatrixAt(i, dm.matrix); }); water.instanceMatrix.needsUpdate = true;
    fans.tick(t, dt, Math.min(1, cheer || 0), { x: Math.sin(t * 0.37) * LW * 0.35, z: 2 }); dm.rotation.set(0, 0, 0);
    if (sticks) { sticks[1].forEach((q, i) => { const bob = Math.abs(Math.sin(t * (cheer > 0 ? 7 : 1.8) * q.hop + q.k)) * (cheer > 0 ? 0.5 : 0.07); dm.position.set(q.x + 0.28, q.y + bob + 1.05, q.z + 0.1); dm.rotation.set(0, 0, Math.sin(t * 3 + q.k) * 0.5); dm.scale.setScalar(1); dm.updateMatrix(); sticks[0].setMatrixAt(i, dm.matrix); }); sticks[0].instanceMatrix.needsUpdate = true; dm.rotation.set(0, 0, 0); }
    gulls.forEach((g, i) => { g.position.set(((t * (2.5 + i) + i * 22) % 60) - 30, 8 + i * 1.2 + Math.sin(t * 1.7 + i) * 0.4, -15 - i * 4); g.rotation.set(0, -Math.PI / 2, Math.sin(t * 2.2 + i * 2) * 0.18); });
    cones.forEach((m, k) => { m.rotation.z = Math.sin(t * 0.7 + k * 2) * 0.35; m.rotation.x = Math.cos(t * 0.5 + k) * 0.15; });
  } };
}
