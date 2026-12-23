// The Wobble Tower stage, built for play: the beach building site of the still, a crane whose head climbs the mast with the tower, a voxel driver who reacts,
// two loose rows of coloured, jumping spectators, a sky that goes beach -> clouds -> stars with altitude, dust, splash and flying hats. Core is synchronous
// (PLAY never waits for models); the Saltwater Slam models arrive later through S.modelsReady.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { Vox, voxelMaterial } from '../../kit/voxel.js';
import { makeCrate, CW, CH } from './scene.js';
export { CW, CH };
const V = new URL('../../volley/', import.meta.url).href, SHORE = -13, MX = -5.1, CZ = -1, MASTH = 110, U = 0.2;
const rnd = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(11), pick = (a) => a[(rnd() * a.length) | 0];
const cTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.NearestFilter; return t; };
const mats = {}; const mat = (c, o = {}) => (mats[c + JSON.stringify(o)] ||= new T.MeshLambertMaterial({ color: c, ...o }));
const box = (p, w, h, d, x, y, z, c, sh = true) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), typeof c === 'number' ? mat(c) : c); m.position.set(x, y, z); m.castShadow = sh; m.receiveShadow = true; p.add(m); return m; };
const lerp = (a, b, u) => a + (b - a) * u, hex = (c) => new T.Color(c);
export function createStage(canvas, W, H) {
  const renderer = new T.WebGLRenderer({ antialias: true, canvas, preserveDrawingBuffer: true }); renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(26, W / H, 1, 600), world = new T.Group(); scene.add(world);
  // ---- sky: gradient dome + painted cloud board + stars + voxel clouds; all driven by altitude
  const dome = new T.Mesh(new T.SphereGeometry(300, 20, 14), new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false })), dg = dome.geometry, dn = dg.attributes.position.count; dg.setAttribute('color', new T.BufferAttribute(new Float32Array(dn * 3), 3)); scene.add(dome);
  const SKY = [{ top: '#2f9ae8', bot: '#bfe9f6' }, { top: '#5a4fb0', bot: '#ffb070' }, { top: '#0a1030', bot: '#2c3270' }], c1 = new T.Color(), c2 = new T.Color();
  const board = new T.Mesh(new T.PlaneGeometry(520, 150), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false })); board.position.set(0, 60, -250); scene.add(board);
  new T.TextureLoader().load(V + 'art/sky-with-clouds.webp', (t) => { t.colorSpace = T.SRGBColorSpace; board.material.map = t; board.material.needsUpdate = true; });
  const starG = new T.BufferGeometry(), sp = []; for (let i = 0; i < 380; i++) { const a = rnd() * 6.283, e = 0.05 + rnd() * 1.2, r = 280; sp.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r * -1); } starG.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
  const stars = new T.Points(starG, new T.PointsMaterial({ color: 0xfff6d8, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false })); scene.add(stars);
  const clouds = new T.Group(); world.add(clouds); const cloudMat = new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x666a70, transparent: true, opacity: 0.93 });
  for (let i = 0; i < 16; i++) { const g = new T.Group(), n = 7 + ((rnd() * 5) | 0); for (let j = 0; j < n; j++) { const r = 1.8 + rnd() * 2.6, m = new T.Mesh(new T.BoxGeometry(r * 1.7, r, r * 1.4), cloudMat); m.position.set((j - n / 2) * 2.1 + rnd(), Math.sin(j / n * 3.14) * 2.2 + rnd() * 0.8, rnd() * 2.5); m.rotation.y = rnd() * 0.8; g.add(m); } g.position.set(-50 + rnd() * 100, 16 + i * 3.4 + rnd() * 3, -18 - rnd() * 40); g.userData.sp = 0.4 + rnd() * 0.6; clouds.add(g); }
  let lastU = -1; const fogC = new T.Color('#cdeefa'); scene.fog = new T.Fog(fogC, 70, 230);
  const skyAt = (alt) => { const u = alt < 6 ? 0 : alt < 20 ? (alt - 6) / 28 : alt < 32 ? 0.5 + (alt - 20) / 24 : 1; if (Math.abs(u - lastU) < 0.004) return u; lastU = u; const k = u < 0.5 ? u * 2 : (u - 0.5) * 2, A = SKY[u < 0.5 ? 0 : 1], B = SKY[u < 0.5 ? 1 : 2], p = dg.attributes.position, col = dg.attributes.color;
    for (let i = 0; i < dn; i++) { const t = Math.max(0, Math.min(1, (p.getY(i) / 300 + 0.15) / 0.85)); c1.set(A.bot).lerp(c2.set(B.bot), k); const bot = c1.clone(); c1.set(A.top).lerp(c2.set(B.top), k); bot.lerp(c1, t); col.setXYZ(i, bot.r, bot.g, bot.b); } col.needsUpdate = true;
    c1.set(A.bot).lerp(c2.set(B.bot), k); fogC.copy(c1); board.material.opacity = Math.max(0, 1 - u * 3.2); stars.material.opacity = Math.max(0, Math.min(1, (u - 0.72) * 4));
    const ev = Math.max(0, 1 - Math.abs(u - 0.5) * 3.2), night = Math.max(0, (u - 0.62) * 2.6);   // evening glow around u .5, dim light at night
    sun.color.set(0xfff0c8).lerp(c2.set(0xff9a5a), ev).lerp(c2.set(0x8a9ad8), Math.min(1, night)); sun.intensity = 2.4 - night * 1.2; hemi.intensity = 1.5 - night * 0.55; return u; };
  const hemi = new T.HemisphereLight(0xdff4ff, 0xf1d9a0, 1.5); scene.add(hemi);
  const sun = new T.DirectionalLight(0xfff0c8, 2.4); sun.position.set(-14, 46, 20); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 26, bottom: -14, near: 5, far: 170 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; scene.add(sun, sun.target);
  skyAt(0.0001); lastU = -1;
  // ---- ground (as in the still)
  const sandM = new T.MeshLambertMaterial({ color: 0xf6e2b0 }); new T.TextureLoader().load(V + 'art/sand.webp', (t) => { t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(20, 14); t.anisotropy = 8; sandM.map = t; sandM.needsUpdate = true; });
  const sand = new T.Mesh(new T.PlaneGeometry(120, 44), sandM); sand.rotation.x = -Math.PI / 2; sand.position.set(SHORE + 60, 0, 6); sand.receiveShadow = true; world.add(sand);
  const slabTex = cTex(128, 128, (g) => { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { g.fillStyle = pick(['#bdbab0', '#b3b0a6', '#c6c3b9', '#b8b5ab']); g.fillRect(x * 4, y * 4, 4, 4); } g.fillStyle = '#8a877d'; g.fillRect(62, 0, 4, 128); g.fillRect(0, 62, 128, 4); }); slabTex.wrapS = slabTex.wrapT = T.RepeatWrapping; slabTex.repeat.set(3, 2);
  box(world, 17, 0.7, 11, 0, 0.35, 0, new T.MeshLambertMaterial({ map: slabTex }));
  for (const sz of [-1, 1]) for (let i = 0; i < 8; i++) box(world, 1.4, 0.04, 0.45, -7.4 + i * 2.1, 0.72, sz * 5.1, i % 2 ? 0x2a2a2a : 0xf2c230, false);
  for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) box(world, 0.45, 0.04, 1.2, sx * 8.0, 0.72, -3.4 + i * 1.7, i % 2 ? 0x2a2a2a : 0xf2c230, false);
  for (let i = 0; i < 9; i++) box(world, 1.0 + rnd() * 1.6, 0.05, 0.8 + rnd() * 1.4, -7 + rnd() * 14, 0.73, -4 + rnd() * 8, 0xe9d49a, false);
  for (const sx of [-1, 1]) for (const z of [-5.2, 5.2]) box(world, 0.5, 1.4, 0.5, sx * 8.2, 0.7, z, 0xf2c230);
  for (let i = 0; i < 6; i++) box(world, 1.1, 0.35, 0.9, -6.5 + i * 2.6, 0.95, 5.7, i % 2 ? 0xe63946 : 0xfffdf4);
  const CUBE = new T.BoxGeometry(1, 1, 1), SC = 2.4, SN = 30, SR = 30, sea = new T.InstancedMesh(CUBE, new T.MeshLambertMaterial(), SN * SR), seaD = [], col = new T.Color(); new T.TextureLoader().load(V + 'art/sea.webp', (t) => { t.colorSpace = T.SRGBColorSpace; sea.material.map = t; sea.material.needsUpdate = true; });
  for (let j = 0; j < SR; j++) for (let i = 0; i < SN; i++) { seaD.push({ x: SHORE - 1.2 - i * SC, z: 24 - j * SC, k: j * 0.5 + i * 0.2 }); sea.setColorAt(j * SN + i, col.set(pick([0x2aaecb, 0x2fb4d0, 0x27a8c6]))); } sea.frustumCulled = false; world.add(sea);
  const foam = new T.InstancedMesh(CUBE, new T.MeshLambertMaterial({ color: 0xffffff }), SR * 2), foamD = []; for (let j = 0; j < SR; j++) for (let q = 0; q < 2; q++) foamD.push({ x: SHORE + q * 0.7 - 0.2, z: 24 - j * SC, k: j * 0.7 + q }); foam.frustumCulled = false; world.add(foam);
  const seaM = new T.Matrix4(); const waves = (t) => { seaD.forEach((d, n) => { seaM.makeScale(SC, 1, SC).setPosition(d.x, -0.52 + Math.sin(t * 1.1 + d.k) * 0.05, d.z); sea.setMatrixAt(n, seaM); }); sea.instanceMatrix.needsUpdate = true; foamD.forEach((d, n) => { const w = 0.5 + 0.2 * Math.sin(t * 1.6 + d.k); seaM.makeScale(w + 0.4, 0.14, 1.3).setPosition(d.x + Math.sin(t * 1.3 + d.k) * 0.25, 0.04, d.z); foam.setMatrixAt(n, seaM); }); foam.instanceMatrix.needsUpdate = true; }; waves(0);
  const pave = cTex(64, 64, (g) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.fillStyle = pick(['#8e8a8a', '#9a9696', '#868282']); g.fillRect(x * 4, y * 4, 4, 4); } g.fillStyle = '#6e6a6a'; g.fillRect(0, 30, 64, 3); g.fillRect(30, 0, 3, 64); }); pave.wrapS = pave.wrapT = T.RepeatWrapping; pave.repeat.set(28, 12);
  const town = new T.Mesh(new T.PlaneGeometry(130, 40), new T.MeshLambertMaterial({ map: pave })); town.rotation.x = -Math.PI / 2; town.position.set(SHORE + 65, 0.02, -34); town.receiveShadow = true; world.add(town);
  const plank = cTex(64, 16, (g) => { for (let i = 0; i < 4; i++) { g.fillStyle = pick(['#a8703a', '#b87c42', '#9c6532']); g.fillRect(i * 16, 0, 15, 16); } }); plank.wrapS = plank.wrapT = T.RepeatWrapping; plank.repeat.set(40, 3);
  box(world, 120, 0.5, 4.5, SHORE + 60, 0.25, -9.5, new T.MeshLambertMaterial({ map: plank })); box(world, 120, 1.0, 0.4, SHORE + 60, 0.7, -11.9, 0x8a5a2a); box(world, 0.5, 1.6, 4.9, SHORE + 0.25, 0.5, -9.5, 0xfffdf4);
  // plaza life: puddles, a food cart, benches (umbrellas, lamps and palms come with the models)
  for (const [x, z, r] of [[9, -4.6, 1.2], [-5, -14.5, 1.6], [12, -17, 2.0], [3, -19, 1.4]]) { const p = new T.Mesh(new T.CircleGeometry(r, 18), new T.MeshBasicMaterial({ color: 0xcfe9f6, transparent: true, opacity: 0.55, depthWrite: false })); p.rotation.x = -Math.PI / 2; p.scale.y = 0.6; p.position.set(x, 0.045, z); world.add(p); }
  { const cart = new Vox(); cart.box(0, 0, 0, 13, 7, 8, 0xe5412d); cart.box(0, 8, 0, 13, 9, 8, 0xfffdf4); cart.box(1, 10, 0, 12, 10, 8, 0xe5412d); cart.box(3, 3, 8, 10, 6, 8, 0xffd23a); cart.box(0, -3, 1, 1, -1, 2, 0x222222); cart.box(12, -3, 1, 13, -1, 2, 0x222222);
    const m = new T.Mesh(cart.geometry(T, { size: 0.2, jitter: 0.05, seed: 9 }), voxelMaterial(T)); m.position.set(5.5, 0.8, -7.2); m.rotation.y = -0.3; m.castShadow = m.receiveShadow = true; world.add(m);
    for (const [x, z] of [[-3, -7.6], [8.5, -6.8]]) { const b = new Vox(); b.box(0, 3, 0, 11, 4, 3, 0xb07a3f); b.box(0, 5, 3, 11, 8, 3, 0xb07a3f); b.box(1, 0, 0, 2, 2, 3, 0x333333); b.box(9, 0, 0, 10, 2, 3, 0x333333); const bm = new T.Mesh(b.geometry(T, { size: 0.16, jitter: 0.05, seed: 3 }), voxelMaterial(T)); bm.position.set(x, 0.5, z); bm.castShadow = true; world.add(bm); } }
  // ---- the crane: static mast + a head (jib, counterweight, cab, trolley) that climbs it
  const crane = new T.Group(); world.add(crane); const Y = 0xf2b522, R = 0xe5412d, G = 0x6a6a72, D = 0x44444c;
  const vi = (w) => Math.round(w / U), cbox = (C, cx, cy, cz, w, h, d, c) => C.box(vi(cx - w / 2), vi(cy - h / 2), vi(cz - d / 2), vi(cx + w / 2) - 1, vi(cy + h / 2) - 1, vi(cz + d / 2) - 1, c);
  const diag = (C, x0, y0, x1, y1, z, c, t = 0.4) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / (U * 0.7))); for (let i = 0; i <= n; i++) cbox(C, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, z, t, t, t, c); };
  const CHK = 8, MVs = []; const mv = (y) => (MVs[Math.max(0, Math.floor(y / CHK))] ||= new Vox());   // the mast in 8-unit chunks, so the camera only draws the chunks it sees
  cbox(mv(1), MX, 1.3, CZ, 4.2, 1.2, 4.2, G); cbox(mv(2), MX, 2.2, CZ, 3.4, 0.6, 3.4, D);
  for (let y0 = 0; y0 < MASTH; y0 += CHK) for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cbox(mv(y0 + 1), MX + sx * 0.8, y0 + CHK / 2 + 0.7, CZ + sz * 0.8, 0.5, CHK, 0.5, Y);
  for (let y = 2.4; y < MASTH; y += 2.6) { const C = mv(y + 0.7); for (const sz of [-1, 1]) { cbox(C, MX, y + 0.7, CZ + sz * 0.8, 1.6, 0.3, 0.3, Y); diag(C, MX - 0.8, y + 0.7, MX + 0.8, y + 0.7 + 2.6, CZ + sz * 0.8, Y, 0.3); } for (const sx of [-1, 1]) cbox(C, MX + sx * 0.8, y + 0.7, CZ, 0.3, 0.3, 1.6, Y); }
  for (let y = 5; y < MASTH; y += 6) cbox(mv(y), MX, y, CZ, 1.9, 0.6, 1.9, R);
  MVs.forEach((v, i) => { if (!v) return; const m = new T.Mesh(v.geometry(T, { size: U, jitter: 0.05, seed: 4 + i, center: false }), voxelMaterial(T)); m.castShadow = m.receiveShadow = true; crane.add(m); });
  const head = new T.Group(); crane.add(head); const HV = new Vox(), hb = (cx, cy, cz, w, h, d, c) => cbox(HV, cx, cy, cz, w, h, d, c);   // local y = 0 at the jib centre line
  hb(MX + 8.2, 0.55, CZ - 0.7, 26, 0.5, 0.5, Y); hb(MX + 8.2, 0.55, CZ + 0.7, 26, 0.5, 0.5, Y); hb(MX + 8.2, -0.5, CZ, 26, 0.4, 1.9, Y);
  for (let x = MX - 2; x < MX + 20.5; x += 2.2) for (const sz of [-1, 1]) { diag(HV, x, -0.4, x + 1.1, 0.55, CZ + sz * 0.7, R, 0.3); diag(HV, x + 1.1, 0.55, x + 2.2, -0.4, CZ + sz * 0.7, R, 0.3); }
  hb(MX - 4.6, 0.1, CZ, 7, 1.0, 1.7, G); for (let i = 0; i < 3; i++) hb(MX - 6.4 + i * 1.9, 1.2, CZ, 1.7, 1.3, 1.6, i % 2 ? 0x8a8a92 : 0x7a7a82); hb(MX, 2.6, CZ, 0.6, 4, 0.6, R); diag(HV, MX, 4.4, MX + 9, 0.8, CZ, 0x2a2a2a, 0.15); diag(HV, MX, 4.4, MX - 6, 1.0, CZ, 0x2a2a2a, 0.15);
  // cab: floor, roof, window frame, a roof lamp, a back wall, open front for the driver
  const CX = MX + 3.0, CY = -2.6, CZc = 1.9;
  hb(CX, CY - 1.6, CZc, 4.0, 0.35, 3.2, D); hb(CX, CY + 1.7, CZc, 4.4, 0.45, 3.6, R); for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) hb(CX + sx * 1.9, CY, CZc + sz * 1.5, 0.4, 3.2, 0.4, Y); hb(CX, CY - 1.0, CZc + 1.5, 4.0, 1.1, 0.3, Y); hb(CX, CY, CZc - 1.5, 4.0, 3.2, 0.3, Y); hb(CX + 1.9, CY, CZc, 0.3, 3.2, 3.0, Y); hb(CX, CY + 1.95, CZc, 3.0, 0.3, 2.0, 0xf8f0d0);
  for (const [a, b] of [[-1.5, 0.9], [1.5, 0.9]]) hb(CX + a, CY + 0.7, CZc + 1.5, 0.25, 1.5, 0.25, 0xfff8d8); hb(CX, CY + 1.4, CZc + 1.5, 3.8, 0.25, 0.25, 0xfff8d8);   // window frame (cream)
  hb(MX + 1.1, -2.4, CZ + 0.9, 1.8, 0.3, 1.6, D); hb(CX, CY - 0.2, CZc - 1.6, 0.4, 0.4, 0.4, 0x222222);
  const headMesh = new T.Mesh(HV.geometry(T, { size: U, jitter: 0.05, seed: 5, center: false }), voxelMaterial(T)); headMesh.castShadow = headMesh.receiveShadow = true; head.add(headMesh);
  const lamp = new T.Mesh(new T.BoxGeometry(0.5, 0.4, 0.5), new T.MeshBasicMaterial({ color: 0xff3b2a })); lamp.position.set(CX, CY + 2.15, CZc); head.add(lamp);
  const sign = new T.Mesh(new T.PlaneGeometry(3.4, 0.9), new T.MeshBasicMaterial({ map: cTex(256, 64, (g) => { g.fillStyle = '#fffdf4'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#e5412d'; g.fillRect(0, 0, 256, 8); g.fillRect(0, 56, 256, 8); g.fillStyle = '#26160e'; g.font = '700 38px Impact'; g.textAlign = 'center'; g.fillText('WOBBLE CO', 128, 47); }) })); sign.position.set(CX, CY - 0.95, CZc + 1.68); head.add(sign);
  // the driver: voxel parts on pivots so arms can work, cheer, cover his eyes
  const drv = (() => { const g = new T.Group(); g.position.set(CX - 0.2, CY - 1.4, CZc - 0.1); head.add(g); const S = 0.12, mk = (v, seed) => { const m = new T.Mesh(v.geometry(T, { size: S, jitter: 0.04, seed, center: 'bottom' }), voxelMaterial(T)); m.castShadow = true; return m; };
    const torso = new Vox().box(0, 0, 0, 9, 9, 5, 0xe8553a), tm = mk(torso, 1); tm.position.y = 0.9; g.add(tm);
    const headV = new Vox().box(0, 0, 0, 7, 7, 7, 0xf0b98a); headV.box(1, 2, 7, 2, 3, 7, 0x14100c); headV.box(5, 2, 7, 6, 3, 7, 0x14100c); headV.box(2, 0, 7, 5, 0, 7, 0xb8503a); headV.box(-1, 6, -1, 8, 8, 8, 0xf2c230); headV.box(-1, 5, 7, 8, 6, 9, 0xf2c230);   // face front is +z: eyes, mouth, hard hat with a brim
    const hm = mk(headV, 2); hm.position.y = 2.0; g.add(hm); const pivH = new T.Group(); pivH.position.set(0, 2.0, 0); g.add(pivH); pivH.add(hm); hm.position.y = 0;
    const armV = new Vox().box(0, 0, 0, 2, 7, 2, 0xe8553a); armV.box(0, -2, 0, 2, -1, 2, 0xf0b98a); const arms = [-1, 1].map((s) => { const p = new T.Group(); p.position.set(s * 0.65, 1.95, 0.2); g.add(p); const am = mk(armV, 3); am.position.set(-0.18, -0.95, -0.18); p.add(am); return p; });
    const legV = new Vox().box(0, 0, 0, 3, 3, 6, 0x35517a); for (const s of [-1, 1]) { const lm = mk(legV, 4); lm.position.set(s * 0.32 - 0.22, 0.55, 0.15); g.add(lm); }
    return { g, torso: tm, head: pivH, arms }; })();
  let mood = 'work', moodT = 0; const setMood = (m, secs = 1) => { mood = m; moodT = secs; };
  const driverUpdate = (t, dt, lookX, lever) => { if (moodT > 0 && (moodT -= dt) <= 0) mood = 'work'; const [al, ar] = drv.arms; let hy = 0.0, hx = 0, a1 = 0, a2 = 0, b1 = 0, b2 = 0, z1 = 0, z2 = 0, sh = 0;
    if (mood === 'work') { a1 = -1.2 + Math.sin(t * 2) * 0.04 + lever * 0.35; a2 = -1.2 + Math.sin(t * 2 + 1) * 0.04 - lever * 0.2; hy = Math.max(-0.7, Math.min(0.7, lookX * 0.12)); hx = 0.12; }
    else if (mood === 'cheer') { a1 = -2.9 + Math.sin(t * 14) * 0.35; a2 = -2.9 + Math.cos(t * 14) * 0.35; z1 = -0.25; z2 = 0.25; hx = -0.2; drv.g.position.y = CY - 1.4 + Math.abs(Math.sin(t * 12)) * 0.25; }
    else if (mood === 'cover') { a1 = -2.2; a2 = -2.2; z1 = 0.55; z2 = -0.55; hx = 0.35; sh = Math.sin(t * 30) * 0.03; }
    else if (mood === 'nervous') { a1 = -1.0 + Math.sin(t * 22) * 0.12; a2 = -1.0 + Math.cos(t * 22) * 0.12; hy = Math.sin(t * 9) * 0.5; hx = 0.1; sh = Math.sin(t * 40) * 0.015; }
    if (mood !== 'cheer') drv.g.position.y = CY - 1.4; drv.g.position.x = CX - 0.2 + sh; al.rotation.set(a1, 0, z1); ar.rotation.set(a2, 0, z2); drv.head.rotation.set(hx, hy, 0); };
  // trolley + hook
  const trolley = new T.Group(); world.add(trolley); const TV = new Vox(); TV.box(-4, -2, -4, 3, 1, 3, 0x44444c); TV.box(-4, 2, -4, 3, 3, 3, 0xe5412d); TV.box(-1, -6, -1, 0, -3, 0, 0x222222); const tm = new T.Mesh(TV.geometry(T, { size: 0.2, jitter: 0.05, seed: 6, center: false }), voxelMaterial(T)); tm.castShadow = true; trolley.add(tm);
  const cableGeo = new Vox().box(0, 0, 0, 0, 9, 0, 0x2a2a2a).geometry(T, { size: 0.12, jitter: 0, center: false }), cable = [0, 1].map(() => { const m = new T.Mesh(cableGeo, voxelMaterial(T)); trolley.add(m); return m; });
  // landing marker + hand crate + tower pool + tumbling bodies
  const marker = new T.Group(); world.add(marker); { const mm = new T.Mesh(new T.PlaneGeometry(CW, CW), new T.MeshBasicMaterial({ color: 0x120a24, transparent: true, opacity: 0.5, depthWrite: false })); mm.rotation.x = -Math.PI / 2; marker.add(mm); const fm = new T.MeshBasicMaterial({ color: 0xffd23a }); for (const [w, d, x, z] of [[CW * 1.06, 0.1, 0, CW / 2 + 0.03], [CW * 1.06, 0.1, 0, -CW / 2 - 0.03], [0.1, CW * 1.06, CW / 2 + 0.03, 0], [0.1, CW * 1.06, -CW / 2 - 0.03, 0]]) { const b = new T.Mesh(new T.BoxGeometry(w, 0.04, d), fm); b.position.set(x, 0.03, z); marker.add(b); } }
  const pool = {}, tower = new T.Group(); world.add(tower); const crate = (kind) => { (pool[kind] ||= []); const m = pool[kind].pop() || makeCrate(kind); return m; }, free = (m) => { (pool[m.userData.kind] ||= []).push(m); };
  const hand = { mesh: null, kind: null }, towerMeshes = [], bodies = [];
  function setTower(kinds) { while (towerMeshes.length > kinds.length) { const m = towerMeshes.pop(); tower.remove(m); free(m); } for (let i = 0; i < kinds.length; i++) { if (towerMeshes[i] && towerMeshes[i].userData.kind !== kinds[i]) { tower.remove(towerMeshes[i]); free(towerMeshes[i]); towerMeshes[i] = null; } if (!towerMeshes[i]) { const m = crate(kinds[i]); tower.add(m); towerMeshes[i] = m; } } return towerMeshes; }
  function setHand(kind) { if (!kind) { if (hand.mesh) { world.remove(hand.mesh); free(hand.mesh); hand.mesh = null; } return null; } if (hand.mesh && hand.kind !== kind) { world.remove(hand.mesh); free(hand.mesh); hand.mesh = null; } if (!hand.mesh) { hand.mesh = crate(kind); hand.kind = kind; world.add(hand.mesh); } return hand.mesh; }
  // ---- particles: dust, splash, hats
  const PN = 120, pm = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ color: 0xffffff }), PN), P = Array.from({ length: PN }, () => ({ life: 0 })), dm = new T.Matrix4(), dq = new T.Quaternion(), dc = new T.Color(); pm.frustumCulled = false; scene.add(pm); for (let i = 0; i < PN; i++) pm.setColorAt(i, dc.set(0xffffff)); let pi = 0;
  const burst = (x, y, z, n, { color = 0xe6d4b0, speed = 3, up = 2, grav = 9, life = 0.9, size = 0.16, spread = 1 } = {}) => { for (let k = 0; k < n; k++) { const p = P[pi++ % PN], a = rnd() * 6.283; Object.assign(p, { x, y, z, vx: Math.cos(a) * speed * rnd() * spread, vy: up * (0.4 + rnd()), vz: Math.sin(a) * speed * rnd() * spread * 0.6, g: grav, life: life * (0.6 + rnd() * 0.6), l0: life, s: size * (0.6 + rnd() * 0.8), c: color }); } };
  const hats = []; const hat = () => { const m = new T.Mesh(new T.BoxGeometry(0.7, 0.3, 0.7), mat(0xf2c230)); scene.add(m); hats.push({ m, vx: 0, vy: 0, vz: 0, w: 0, life: 0 }); return hats[hats.length - 1]; };
  const flyHats = (x, y, z, n = 4) => { for (let i = 0; i < n; i++) { const h = hats[i] || hat(); h.m.visible = true; h.m.position.set(x + (i - 1.5) * 0.4, y, z); h.vx = (i - 1.5) * 1.6; h.vy = 7 + rnd() * 3; h.vz = rnd() * 2; h.w = 6 * (rnd() - 0.5); h.life = 2.4; } };
  let crowd = [], wave = 0, gulls = [], models = null;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), load = (n) => loader.loadAsync(V + 'models/' + n + '.glb').then((g) => g.scene);
  const place = (n, x, y, z, ry = 0, fit = 0, tint = null) => { if (!models[n]) return null; const o = cloneSkinned(models[n]); o.traverse((c) => { if (c.isMesh) { c.castShadow = c.receiveShadow = true; if (tint != null) { c.material = c.material.clone(); c.material.color.set(tint); c.material.emissive = new T.Color(tint).multiplyScalar(0.2); } } }); if (fit) { const b = new T.Box3().setFromObject(o); o.scale.setScalar(fit / (b.max.y - b.min.y)); } o.rotation.y = ry; o.userData.tag = n; const b = new T.Box3().setFromObject(o); o.position.set(x, y - b.min.y, z); world.add(o); return o; };
  const modelsReady = (async () => { models = {}; await Promise.all(['palm-tree', 'boardwalk-lamp-post', 'rooftop-skyscraper-a', 'rooftop-skyscraper-b', 'spectator-man', 'spectator-woman', 'seagull', 'cooler', 'parasol'].map(async (n) => { try { models[n] = await load(n); } catch (e) { console.warn('model', n, e.message); } }));
    for (const [x, z, s] of [[15.5, -7.5, 10], [25, -6.5, 9], [35, -7.5, 10]]) place('palm-tree', x, 0.5, z, rnd() * 6, s);
    for (const x of [-9.5, 4.5, 9.5, 18, 26]) place('boardwalk-lamp-post', x, 0.5, -11.2, 0, 6.2);
    for (const [x, z] of [[-4, -15], [11, -14.5], [16, -17], [2, -18]]) place('parasol', x, 0.05, z, rnd() * 6, 3.4); for (const [x, z, f] of [[-12 + 20, 7, 1.1]]) place('cooler', x - 12, 0.7, z - 2.8, 0.5, f); place('cooler', -5.5, 0.7, 4.8, -0.4, 1.1);
    place('rooftop-skyscraper-a', 15, 0.02, -34, -0.1, 30);
    const winTex = cTex(64, 128, (g) => { g.fillStyle = '#3a4a78'; g.fillRect(0, 0, 64, 128); for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { g.fillStyle = rnd() < 0.55 ? pick(['#ffd96a', '#ffe9a0', '#ffc24a']) : '#26305a'; g.fillRect(x * 8 + 1, y * 8 + 1, 5, 5); } }); winTex.wrapS = winTex.wrapT = T.RepeatWrapping;
    for (const [x, z, w, h, d] of [[24, -36, 6, 22, 6], [32, -33, 7, 28, 6], [41, -37, 6, 20, 7], [-4, -48, 8, 30, 7], [8, -52, 7, 24, 6], [48, -34, 6, 26, 6]]) { const t = winTex.clone(); t.needsUpdate = true; t.repeat.set(w / 6, h / 12); const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshLambertMaterial({ map: t })); m.position.set(x, h / 2, z); m.castShadow = true; world.add(m); box(world, w + 0.6, 0.8, d + 0.6, x, h + 0.4, z, 0x5a4a6a); }
    // the crowd: two loose rows along the promenade, many shirt colours, a jumping wave
    const shirts = [0xff5a5a, 0xffd23a, 0x4fa8ff, 0xff8ad8, 0xffffff, 0x7dffb0, 0xffa24a, 0xb48cff, 0x3ad6d6, 0xe8553a], names = ['spectator-man', 'spectator-woman'];
    for (let r = 0; r < 2; r++) { let x = -9.5 + rnd() * 1.2; while (x < 18) { const o = place(names[(rnd() * 2) | 0], x, 0.5, -7.5 - r * 1.7 + (rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.5, 2.55 + rnd() * 0.3, pick(shirts)); if (o) crowd.push({ o, y: o.position.y, k: x * 0.55 + r }); x += 1.35 + rnd() * 0.9; } }
    for (const [x, y, z] of [[3, 12, -4], [-9, 15, -2], [12, 10, -10]]) { const o = place('seagull', x, y, z, 0.4, 1.8); if (o) gulls.push({ o, x, y, z, k: rnd() * 6 }); } })();
  // ---- frame + camera
  const cam = { y: 8, x: 0, dist: 30 }; let shakeA = 0;
  function fit(Wp, Hp) { renderer.setSize(Wp, Hp, false); camera.aspect = Wp / Hp; camera.updateProjectionMatrix(); }
  function follow(topY, handY, dt, { shake = 0 } = {}) {   // keeps hook, hanging crate, marker and at least three crates in view; tower at a third of the width when it is sideways
    const aspect = camera.aspect, land = aspect > 1.2, tf = Math.tan(T.MathUtils.degToRad(camera.fov / 2)), lo = topY - 3.4 * CH - 0.8, hi = Math.max(handY + 2.6, topY + 5.5), halfH = Math.max((hi - lo) / 2, land ? 6.3 : 9.5), halfW = land ? halfH * aspect : 5.9;
    const dist = Math.max(halfH / tf, halfW / (tf * aspect)), fy = land ? (lo + hi) / 2 : lo + halfH * 0.9, k = Math.abs(fy - cam.y) > 7 ? 1 : Math.min(1, dt * 3);
    cam.y += (fy - cam.y) * k; cam.dist += (dist - cam.dist) * k; const yaw = 0.3, pitch = land ? 0.17 : 0.21, shiftX = land ? (halfH * aspect) / 3 : 0; cam.x += (shiftX - cam.x) * k; shakeA = Math.max(shakeA * Math.exp(-9 * dt), shake);
    const sx = (Math.random() - 0.5) * shakeA, sy = (Math.random() - 0.5) * shakeA * 0.7;
    camera.position.set(cam.x + Math.sin(yaw) * Math.cos(pitch) * cam.dist + sx, cam.y + Math.sin(pitch) * cam.dist + sy, Math.cos(yaw) * Math.cos(pitch) * cam.dist); camera.lookAt(cam.x, cam.y, 0); sun.target.position.set(0, cam.y - 2, 0); sun.position.set(-14, cam.y + 40, 20); sun.shadow.camera.top = land ? 14 : 20; sun.shadow.camera.bottom = land ? -10 : -14; sun.shadow.camera.updateProjectionMatrix(); }
  const shake = (a) => { shakeA = Math.max(shakeA, a); };
  let slowMs = 0, halved = false; const stats = () => { const out = {}; world.traverse((o) => { if (o.isMesh && o.visible) { const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); const tag = o.userData.tag || (o.parent && o.parent.userData.tag) || o.geometry.type; out[tag] = (out[tag] || 0) + n; } }); return out; };
  function frame(t, dt, { headY = 20, handX = 0, lookX = 0, lever = 0 } = {}) {
    slowMs = slowMs * 0.97 + dt * 1000 * 0.03; if (!halved && t > 3 && slowMs > 20) { halved = true; crowd.forEach((c, i) => { if (i % 2) c.o.visible = false; }); }   // fallback: half the crowd when frames run over 20 ms
    waves(t); head.position.y += (headY - head.position.y) * Math.min(1, dt * 4); trolley.position.set(handX, head.position.y - 1.1, CZ); sky: { const u = skyAt(cam.y); clouds.children.forEach((c) => { c.position.x += c.userData.sp * dt; if (c.position.x > 85) c.position.x = -85; }); } dome.position.set(camera.position.x, camera.position.y, camera.position.z); stars.position.copy(dome.position); board.position.set(camera.position.x, camera.position.y + 10, camera.position.z - 250);
    driverUpdate(t, dt, lookX, lever); crowd.forEach((c) => { c.o.position.y = c.y + Math.max(0, Math.sin(t * 5 - c.k)) * (0.25 + wave * 0.8); }); wave = Math.max(0, wave - dt * 0.7); gulls.forEach((g) => { g.o.position.set(g.x + Math.sin(t * 0.4 + g.k) * 6, g.y + Math.sin(t * 1.2 + g.k) * 0.5, g.z); g.o.rotation.y = Math.cos(t * 0.4 + g.k) > 0 ? 1.5 : -1.5; });
    for (let i = 0; i < PN; i++) { const p = P[i]; if (p.life > 0) { p.life -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.75 && p.x > SHORE) { p.y = 0.75; p.vy = 0; p.vx *= 0.8; } const s = p.s * Math.max(0, Math.min(1, p.life / p.l0 * 1.6)); dm.compose(new T.Vector3(p.x, p.y, p.z), dq, new T.Vector3(s, s, s)); pm.setMatrixAt(i, dm); pm.setColorAt(i, dc.set(p.c)); } else { dm.makeScale(0, 0, 0); pm.setMatrixAt(i, dm); } } pm.instanceMatrix.needsUpdate = true; if (pm.instanceColor) pm.instanceColor.needsUpdate = true;
    for (const h of hats) if (h.life > 0) { h.life -= dt; h.vy -= 12 * dt; h.m.position.x += h.vx * dt; h.m.position.y += h.vy * dt; h.m.position.z += h.vz * dt; h.m.rotation.x += h.w * dt; h.m.rotation.z += h.w * dt * 0.7; if (h.life <= 0) h.m.visible = false; }
    renderer.render(scene, camera); }
  return { stats, renderer, scene, camera, world, tower, setTower, setHand, hand, marker, trolley, cable, head, drv, setMood, get mood() { return mood; }, burst, flyHats, shake, wave: (a = 1) => { wave = Math.max(wave, a); }, fit, follow, frame, makeCrate, modelsReady, crate, free, bodies, SHORE, MX, CZ, sun, skyAt, get cam() { return cam; } };
}
