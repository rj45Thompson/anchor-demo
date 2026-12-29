// Wobble Tower in 3D: a blocky beach-town building site by the sea, in the house style of Saltwater Slam (volley/).
// buildScene(opts) -> { scene, camera, render(), set(state) , ready } ; state = { crates:[{x,z,kind,tilt}], hand:{x,y,kind}, climb }
// Uses volley/ assets (models, sky painting, sand, sea) by relative path; nothing is copied.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { Vox, voxelMaterial } from '../../kit/voxel.js';
import { useGull } from '../../kit/gull.js';
const V = new URL('../../volley/', import.meta.url).href;
export const CW = 2, CH = 1.4;                       // crate width/depth and height in world units
const rnd = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(7);
const pick = (a) => a[(rnd() * a.length) | 0];
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.NearestFilter; return t; }
// pixel-art faces for the four crate kinds (chunky, nearest filtered, like the voxel kids)
function crateTex(kind) {
  return canvasTex(64, 64, (g, w, h) => {
    const px = (x, y, c, s = 4) => { g.fillStyle = c; g.fillRect(x, y, s, s); };
    if (kind === 'wood') { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(x * 4, y * 4, pick(['#c98a4a', '#bd7d40', '#d49755', '#b87439'])); g.fillStyle = '#6a3f1c'; for (const y of [0, 20, 40, 60]) g.fillRect(0, y, 64, 4); g.fillRect(0, 0, 4, 64); g.fillRect(60, 0, 4, 64); g.fillRect(28, 0, 8, 64); }
    else if (kind === 'steel') { g.fillStyle = '#8c98a6'; g.fillRect(0, 0, w, h); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (rnd() < 0.3) px(x * 4, y * 4, pick(['#9aa6b4', '#7d8996'])); g.fillStyle = '#f2c230'; for (let i = -64; i < 64; i += 16) { g.beginPath(); g.moveTo(i, 64); g.lineTo(i + 8, 64); g.lineTo(i + 40, 40); g.lineTo(i + 32, 40); g.fill(); } g.fillStyle = '#3e4852'; g.fillRect(0, 0, 64, 4); g.fillRect(0, 60, 64, 4); g.fillRect(0, 0, 4, 64); g.fillRect(60, 0, 4, 64); for (const [x, y] of [[8, 8], [52, 8], [8, 52], [52, 52]]) px(x, y, '#d8e0ea'); }
    else if (kind === 'stone') { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(x * 4, y * 4, pick(['#a8a398', '#b8b3a6', '#9a958a', '#aaa59a'])); g.fillStyle = '#6c675c'; g.fillRect(0, 0, 64, 4); g.fillRect(0, 60, 64, 4); g.fillRect(0, 0, 4, 64); g.fillRect(60, 0, 4, 64); g.fillRect(0, 30, 64, 3); g.fillRect(30, 0, 3, 30); g.fillRect(46, 33, 3, 27); }
    else { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(x * 4, y * 4, pick(['#a9e4f6', '#97d8ee', '#bdeefb', '#8fd0ea'])); g.fillStyle = '#e8fbff'; g.fillRect(8, 8, 12, 4); g.fillRect(8, 8, 4, 16); g.fillRect(40, 44, 14, 4); g.fillStyle = '#5da8c8'; g.fillRect(0, 0, 64, 4); g.fillRect(0, 60, 64, 4); g.fillRect(0, 0, 4, 64); g.fillRect(60, 0, 4, 64); }
  });
}
const matCache = {}; const mat = (c, o = {}) => (matCache[c + JSON.stringify(o)] ||= new T.MeshLambertMaterial({ color: c, ...o }));
function box(parent, w, h, d, x, y, z, c, shadow = true) { const m = new T.Mesh(new T.BoxGeometry(w, h, d), typeof c === 'number' ? mat(c) : c); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m; }
const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = (h ^ (h >> 13)) * 1274126177 | 0; return ((h ^ (h >> 16)) >>> 0) / 4294967296; };
const crateVox = {}; const CV = 0.125, VX = 16, VY = 11;   // a crate is 16 x 11 x 16 voxels of 0.125
function buildCrateVox(kind) {
  const v = new Vox(), P = { wood: { a: 0xd98030, b: 0xc46f26, d: 0x6a3414, e: 0xe8a050 }, steel: { a: 0x424a55, b: 0x383f49, d: 0x1c2026, e: 0xb8c4d2, y: 0xf2c230 }, stone: { a: 0xb2ada0, b: 0xa29d90, d: 0x5c584e, e: 0xcfcabc }, ice: { a: 0x48a8e8, b: 0x3c98dc, d: 0x1d6cb0, e: 0xe8fbff } }[kind];
  v.box(0, 0, 0, VX - 1, VY - 1, VX - 1, (x, y, z) => (hash(x, y, z) < 0.3 ? P.b : P.a));
  const edge = (x, y, z) => ((x < 2 || x > VX - 3) + (z < 2 || z > VX - 3) + (y < 1 || y > VY - 2)) >= 2;
  for (let x = 0; x < VX; x++) for (let y = 0; y < VY; y++) for (let z = 0; z < VX; z++) { if (edge(x, y, z)) v.set(x, y, z, P.d);
    if (kind === 'wood') { if ((z === 0 || z === VX - 1) && (x === y + 2 || x === VX - 3 - y) && x > 1 && x < VX - 2 && y > 0 && y < VY - 1) v.set(x, y, z, P.d); if ((x === 0 || x === VX - 1 || z === 0 || z === VX - 1) && y % 4 === 2 && !edge(x, y, z)) v.set(x, y, z, 0x8a5a2a); }
    if (kind === 'steel') { if ((z === 0 || z === VX - 1 || x === 0 || x === VX - 1) && y >= 4 && y <= 6 && !edge(x, y, z) && ((x + z + y) % 4 < 2)) v.set(x, y, z, P.y); if (edge(x, y, z) && (x === 1 || x === VX - 2) && (z === 1 || z === VX - 2) && y % 4 === 1) v.set(x, y, z, P.e); }
    if (kind === 'stone') { if ((y === 5 || (x + z) % 7 === 0 && y % 5 < 2) && !edge(x, y, z) && hash(x, y, z) < 0.5) v.set(x, y, z, P.d); }
    if (kind === 'ice' && !edge(x, y, z) && hash(x, y, z) > 0.88) v.set(x, y, z, P.e);
  }
  if (kind === 'ice') for (let k = 0; k < 4; k++) v.set(3 + k, VY - 1 - (k % 2), 0 + 0, P.e);
  return v;
}
const crateMat = {};   // one for the solid crates, one for ice: twenty crates are twenty draws, but not twenty changes of material
export function makeCrate(kind) {
  const g = new T.Group(); const geo = (crateVox[kind] ||= buildCrateVox(kind).geometry(T, { size: CV, jitter: 0.045, seed: kind.length * 3 }));
  const m = new T.Mesh(geo, crateMat[kind === 'ice'] ||= voxelMaterial(T, kind === 'ice' ? { transparent: true, opacity: 0.82 } : {})); m.castShadow = true; m.receiveShadow = true; g.add(m); m.position.y = -CH / 2; g.userData.kind = kind; return g;
}
export async function buildScene({ w = 390, h = 844, canvas, crateCount = 12 } = {}) {
  const renderer = new T.WebGLRenderer({ antialias: true, canvas, preserveDrawingBuffer: true }); renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(w, h, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(26, w / h, 1, 400); const world = new T.Group(); scene.add(world);
  // sky: the painted summer sky from Saltwater Slam under a gradient
  const sky = canvasTex(1024, 512, (g) => { const s = g.createLinearGradient(0, 0, 0, 512); s.addColorStop(0, '#6fcdf0'); s.addColorStop(0.55, '#c4eef0'); s.addColorStop(1, '#fff0c4'); g.fillStyle = s; g.fillRect(0, 0, 1024, 512); }); sky.magFilter = T.LinearFilter; scene.background = sky;
  const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); const s = g.createLinearGradient(0, 0, 0, 512); s.addColorStop(0, '#6fcdf0'); s.addColorStop(0.55, '#c4eef0'); s.addColorStop(1, '#fff0c4'); g.fillStyle = s; g.fillRect(0, 0, 1024, 512); const band = document.createElement('canvas'); band.width = 1024; band.height = 200; const b = band.getContext('2d'); b.drawImage(img, 0, img.height * 0.12, img.width, img.height * 0.66, 0, 0, 1024, 200); b.globalCompositeOperation = 'destination-in'; const f = b.createLinearGradient(0, 0, 0, 200); f.addColorStop(0, '#000'); f.addColorStop(0.7, '#000'); f.addColorStop(1, 'rgba(0,0,0,0)'); b.fillStyle = f; b.fillRect(0, 0, 1024, 200); g.drawImage(band, 0, 40); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; scene.background = t; }; img.src = V + 'art/sky-with-clouds.webp';
  // light: warm sun from the upper left front, soft sky fill
  scene.add(new T.HemisphereLight(0xdff4ff, 0xf1d9a0, 1.5));
  const sun = new T.DirectionalLight(0xfff0c8, 2.4); sun.position.set(-14, 46, 20); sun.target.position.set(0, 8, 0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 34, bottom: -10, near: 5, far: 140 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; scene.add(sun, sun.target);
  // ground: beach sand, a building-site slab with yellow marks, the sea on the LEFT only with a clean shoreline and a foam row, a town strip with a promenade behind
  const SHORE = -13;                                  // x of the waterline: water to the left, sand to the right
  const sandT = new T.TextureLoader().load(V + 'art/sand.webp', (t) => { t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(20, 14); t.anisotropy = 8; sandM.needsUpdate = true; }), sandM = new T.MeshLambertMaterial({ map: sandT, color: 0xf6e2b0 });
  const sand = new T.Mesh(new T.PlaneGeometry(120, 44), sandM); sand.rotation.x = -Math.PI / 2; sand.position.set(SHORE + 60, 0, 6); sand.receiveShadow = true; world.add(sand);
  const slabTex = canvasTex(128, 128, (g) => { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { g.fillStyle = pick(['#bdbab0', '#b3b0a6', '#c6c3b9', '#b8b5ab']); g.fillRect(x * 4, y * 4, 4, 4); } g.fillStyle = '#8a877d'; g.fillRect(62, 0, 4, 128); g.fillRect(0, 62, 128, 4); }); slabTex.wrapS = slabTex.wrapT = T.RepeatWrapping; slabTex.repeat.set(3, 2);
  box(world, 17, 0.7, 11, 0, 0.35, 0, new T.MeshLambertMaterial({ map: slabTex }));
  for (const sz of [-1, 1]) for (let i = 0; i < 8; i++) box(world, 1.4, 0.04, 0.45, -7.4 + i * 2.1, 0.72, sz * 5.1, i % 2 ? 0x2a2a2a : 0xf2c230, false);      // yellow and black edge marks
  for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) box(world, 0.45, 0.04, 1.2, sx * 8.0, 0.72, -3.4 + i * 1.7, i % 2 ? 0x2a2a2a : 0xf2c230, false);
  for (let i = 0; i < 9; i++) box(world, 1.0 + rnd() * 1.6, 0.05, 0.8 + rnd() * 1.4, -7 + rnd() * 14, 0.73, -4 + rnd() * 8, 0xe9d49a, false);                     // sand blown onto the slab
  for (const sx of [-1, 1]) for (const z of [-5.2, 5.2]) box(world, 0.5, 1.4, 0.5, sx * 8.2, 0.7, z, 0xf2c230);
  for (let i = 0; i < 6; i++) box(world, 1.1, 0.35, 0.9, -6.5 + i * 2.6, 0.95, 5.7, i % 2 ? 0xe63946 : 0xfffdf4);
  // the sea: one level, light movement, a foam row at the waterline
  const CUBE = new T.BoxGeometry(1, 1, 1), SC = 2.4, SN = 14, SR = 24, sea = new T.InstancedMesh(CUBE, new T.MeshLambertMaterial(), SN * SR), seaD = [], col = new T.Color();
  new T.TextureLoader().load(V + 'art/sea.webp', (t) => { t.colorSpace = T.SRGBColorSpace; sea.material.map = t; sea.material.needsUpdate = true; });
  for (let j = 0; j < SR; j++) for (let i = 0; i < SN; i++) { seaD.push({ x: SHORE - 1.2 - i * SC, z: 24 - j * SC, k: j * 0.5 + i * 0.2 }); sea.setColorAt(j * SN + i, col.set(pick([0x2aaecb, 0x2fb4d0, 0x27a8c6]))); } sea.frustumCulled = false; sea.receiveShadow = true; world.add(sea);
  const foam = new T.InstancedMesh(CUBE, new T.MeshLambertMaterial({ color: 0xffffff }), SR * 2), foamD = []; for (let j = 0; j < SR; j++) for (let q = 0; q < 2; q++) foamD.push({ x: SHORE + q * 0.7 - 0.2, z: 24 - j * SC, k: j * 0.7 + q }); foam.frustumCulled = false; world.add(foam);
  const seaM = new T.Matrix4(); const waves = (t) => { seaD.forEach((d, n) => { seaM.makeScale(SC, 1, SC).setPosition(d.x, -0.52 + Math.sin(t * 1.1 + d.k) * 0.05, d.z); sea.setMatrixAt(n, seaM); }); sea.instanceMatrix.needsUpdate = true; foamD.forEach((d, n) => { const w = 0.5 + 0.2 * Math.sin(t * 1.6 + d.k); seaM.makeScale(w + 0.4, 0.14, 1.3).setPosition(d.x + Math.sin(t * 1.3 + d.k) * 0.25, 0.04, d.z); foam.setMatrixAt(n, seaM); }); foam.instanceMatrix.needsUpdate = true; }; waves(0);
  // the town strip: paving, a promenade along the back of the beach, then the skyline on a street level
  const pave = canvasTex(64, 64, (g) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.fillStyle = pick(['#8e8a8a', '#9a9696', '#868282']); g.fillRect(x * 4, y * 4, 4, 4); } g.fillStyle = '#6e6a6a'; g.fillRect(0, 30, 64, 3); g.fillRect(30, 0, 3, 64); }); pave.wrapS = pave.wrapT = T.RepeatWrapping; pave.repeat.set(28, 12);
  const town = new T.Mesh(new T.PlaneGeometry(130, 40), new T.MeshLambertMaterial({ map: pave })); town.rotation.x = -Math.PI / 2; town.position.set(SHORE + 65, 0.02, -34); town.receiveShadow = true; world.add(town);
  const plank = canvasTex(64, 16, (g) => { for (let i = 0; i < 4; i++) { g.fillStyle = pick(['#a8703a', '#b87c42', '#9c6532']); g.fillRect(i * 16, 0, 15, 16); } }); plank.wrapS = plank.wrapT = T.RepeatWrapping; plank.repeat.set(40, 3);
  box(world, 120, 0.5, 4.5, SHORE + 60, 0.25, -9.5, new T.MeshLambertMaterial({ map: plank })); box(world, 120, 1.0, 0.4, SHORE + 60, 0.7, -11.9, 0x8a5a2a); box(world, 0.5, 1.6, 4.9, SHORE + 0.25, 0.5, -9.5, 0xfffdf4);
  // crane: one merged voxel mesh (0.2 units a voxel) for the fixed steel, one small one for the trolley
  const crane = new T.Group(); world.add(crane); const MX = -7.3, HC = 17, CZ = -1, U = 0.2, Y = 0xf2b522, R = 0xe5412d, G = 0x6a6a72, D = 0x44444c;
  const C = new Vox(), vi = (w) => Math.round(w / U), cbox = (cx, cy, cz, w, h, d, c) => C.box(vi(cx - w / 2), vi(cy - h / 2), vi(cz - d / 2), vi(cx + w / 2) - 1, vi(cy + h / 2) - 1, vi(cz + d / 2) - 1, c);
  const diag = (x0, y0, x1, y1, z, c, t = 0.4) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / (U * 0.7))); for (let i = 0; i <= n; i++) cbox(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, z, t, t, t, c); };
  cbox(MX, 0.7 + 0.6, CZ, 4.2, 1.2, 4.2, G); cbox(MX, 0.7 + 1.5, CZ, 3.4, 0.6, 3.4, D);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cbox(MX + sx * 0.8, HC / 2 + 0.7, CZ + sz * 0.8, 0.6, HC, 0.6, Y);
  for (let y = 2.4; y < HC; y += 2.6) { for (const sz of [-1, 1]) { cbox(MX, y + 0.7, CZ + sz * 0.8, 1.6, 0.3, 0.3, Y); diag(MX - 0.8, y + 0.7, MX + 0.8, y + 0.7 + 2.6, CZ + sz * 0.8, Y, 0.3); } for (const sx of [-1, 1]) cbox(MX + sx * 0.8, y + 0.7, CZ, 0.3, 0.3, 1.6, Y); }
  for (let y = 5; y < HC; y += 6) cbox(MX, y, CZ, 2.0, 0.7, 2.0, R);
  const JY = HC + 1.2;
  cbox(MX + 8.2, JY + 0.55, CZ - 0.7, 26, 0.5, 0.5, Y); cbox(MX + 8.2, JY + 0.55, CZ + 0.7, 26, 0.5, 0.5, Y); cbox(MX + 8.2, JY - 0.5, CZ, 26, 0.4, 1.9, Y);
  for (let x = MX - 2; x < MX + 20.5; x += 2.2) for (const sz of [-1, 1]) diag(x, JY - 0.4, x + 1.1, JY + 0.55, CZ + sz * 0.7, R, 0.3), diag(x + 1.1, JY + 0.55, x + 2.2, JY - 0.4, CZ + sz * 0.7, R, 0.3);
  cbox(MX - 4.6, JY + 0.1, CZ, 7, 1.0, 1.7, G); for (let i = 0; i < 3; i++) cbox(MX - 6.4 + i * 1.9, JY + 1.2, CZ, 1.7, 1.3, 1.6, i % 2 ? 0x8a8a92 : 0x7a7a82);
  cbox(MX, JY + 2.6, CZ, 0.6, 4, 0.6, R); diag(MX, JY + 4.4, MX + 9, JY + 0.8, CZ, 0x2a2a2a, 0.15); diag(MX, JY + 4.4, MX - 6, JY + 1.0, CZ, 0x2a2a2a, 0.15);
  // the cab: open front so the driver shows
  const CX = MX + 3.0, CY = HC - 1.4, CZc = 1.9;
  cbox(CX, CY - 1.6, CZc, 4.0, 0.35, 3.2, D); cbox(CX, CY + 1.7, CZc, 4.4, 0.45, 3.6, R); for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cbox(CX + sx * 1.9, CY, CZc + sz * 1.5, 0.4, 3.2, 0.4, Y); cbox(CX, CY - 1.0, CZc + 1.5, 4.0, 1.3, 0.3, Y); cbox(CX, CY, CZc - 1.5, 4.0, 3.2, 0.3, Y); cbox(CX + 1.9, CY, CZc, 0.3, 3.2, 3.0, Y); cbox(CX, CY + 1.95, CZc, 3.0, 0.3, 2.0, 0xf8f0d0);
  cbox(MX + 1.1, HC - 1.0, CZ + 0.9, 1.8, 0.3, 1.6, D);   // the platform that carries the cab off the mast
  const craneMesh = new T.Mesh(C.geometry(T, { size: U, jitter: 0.05, seed: 4, center: false }), voxelMaterial(T)); craneMesh.castShadow = true; craneMesh.receiveShadow = true; crane.add(craneMesh);
  const cab = new T.Group(); cab.position.set(CX, CY, CZc); crane.add(cab);
  const TV = new Vox(); TV.box(-4, -2, -4, 3, 1, 3, 0x44444c); TV.box(-4, 2, -4, 3, 3, 3, 0xe5412d); TV.box(-1, -6, -1, 0, -3, 0, 0x222222);
  const trolley = new T.Group(); const tm = new T.Mesh(TV.geometry(T, { size: 0.2, jitter: 0.05, seed: 6, center: false }), voxelMaterial(T)); tm.castShadow = true; trolley.add(tm); world.add(trolley); const hookY = JY - 1.1; trolley.position.set(0, hookY, CZ);
  const CB = new Vox().box(0, 0, 0, 0, 9, 0, 0x2a2a2a), cableGeo = CB.geometry(T, { size: 0.12, jitter: 0, center: false }); const cable = [0, 1].map(() => { const m = new T.Mesh(cableGeo, voxelMaterial(T)); m.castShadow = false; trolley.add(m); return m; });
  const hand = new T.Group(); world.add(hand); const marker = new T.Group(); world.add(marker); { const mm = new T.Mesh(new T.PlaneGeometry(CW * 1.0, CW * 1.0), new T.MeshBasicMaterial({ color: 0x120a24, transparent: true, opacity: 0.5, depthWrite: false })); mm.rotation.x = -Math.PI / 2; marker.add(mm); const fm = new T.MeshBasicMaterial({ color: 0xffd23a }); for (const [w, d, x, z] of [[CW * 1.06, 0.1, 0, CW / 2 + 0.03], [CW * 1.06, 0.1, 0, -CW / 2 - 0.03], [0.1, CW * 1.06, CW / 2 + 0.03, 0], [0.1, CW * 1.06, -CW / 2 - 0.03, 0]]) { const b = new T.Mesh(new T.BoxGeometry(w, 0.04, d), fm); b.position.set(x, 0.03, z); marker.add(b); } }
  // tower of crates
  const tower = new T.Group(); world.add(tower); const crates = [];
  function setCrates(list) { tower.clear(); crates.length = 0; list.forEach((c, i) => { const m = makeCrate(c.kind); m.position.set(c.x, 0.7 + CH / 2 + i * CH, c.z || 0); m.rotation.z = c.tilt || 0; m.rotation.y = c.yaw || 0; tower.add(m); crates.push(m); }); }
  const heightPole = new T.Group(); world.add(heightPole); box(heightPole, 0.35, 34, 0.35, 0xfffdf4, 6.6, 17.7, 3.2); for (let k = 5; k <= 30; k += 5) { box(heightPole, 1.4, 0.5, 0.5, k % 10 ? 0xe63946 : 0x1d6fb8, 6.6, 0.7 + k * CH, 3.2); }
  // models from Saltwater Slam
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), load = (n) => loader.loadAsync(V + 'models/' + n + '.glb').then((g) => g.scene);
  const M = {}; await Promise.all(['palm-tree', 'boardwalk-lamp-post', 'rooftop-skyscraper-a', 'rooftop-skyscraper-b', 'boy', 'girl', 'spectator-man', 'spectator-woman', 'seagull', 'cooler', 'parasol', 'bleachers'].map(async (n) => { try { M[n] = await load(n); } catch (e) { console.warn('model', n, e.message); } }));
  const place = (n, x, y, z, s = 1, ry = 0, fit = 0) => { if (!M[n]) return null; const o = cloneSkinned(M[n]); o.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); if (fit) { const b = new T.Box3().setFromObject(o), hh = b.max.y - b.min.y; o.scale.setScalar(fit / hh); } else o.scale.setScalar(s); o.rotation.y = ry; const b = new T.Box3().setFromObject(o); o.position.set(x, y - b.min.y, z); world.add(o); return o; };
  for (const [x, z, s] of [[-9.5, -7.6, 9], [-9, 7.5, 8], [14.5, -7.5, 10], [13.5, 6.8, 7.5], [24, 3, 9]]) place('palm-tree', x, 0.5, z, 1, rnd() * 6, s);
  for (const x of [-9.5, 9.5, 18, 26]) place('boardwalk-lamp-post', x, 0.5, -11.2, 1, 0, 6.2);
  place('rooftop-skyscraper-a', 13, 0.02, -26, 1, -0.1, 30); place('rooftop-skyscraper-b', 22, 0.02, -29, 1, 0, 24); place('rooftop-skyscraper-a', 31, 0.02, -27, 1, -0.2, 27); place('rooftop-skyscraper-b', 41, 0.02, -25, 1, 0.2, 21); place('rooftop-skyscraper-b', 51, 0.02, -30, 1, 0, 28); place('rooftop-skyscraper-b', -6, 0.02, -46, 1, 0, 26);
  place('cooler', 7.2, 0.7, 4.2, 1, 0.5, 1.1); place('parasol', -6.5, 0.5, 8, 1, 0.2, 5.5); place('cooler', -5.5, 0.7, 4.8, 1, -0.4, 1.1);
  // two stands of cheering spectators beside the site: one on the right facing the slab, one on the promenade behind it facing the camera
  const crowd = []; const names = ['spectator-man', 'spectator-woman', 'boy', 'girl'];
  function stand(cx, cy, cz, face, along, modules) {   // a row of bleacher modules side by side; two rows of people on them, facing `face`
    let first = null; for (let m = 0; m < modules; m++) { const st = place('bleachers', cx, cy, cz, 1, along === 'z' ? Math.PI / 2 : 0, 3.2); if (!st) return; const b = new T.Box3().setFromObject(st), w = along === 'x' ? b.max.x - b.min.x : b.max.z - b.min.z; if (m === 0) first = w; st.position[along] += (m - (modules - 1) / 2) * (first - 0.05); st.updateMatrixWorld(true);
      const bb = new T.Box3().setFromObject(st), H = bb.max.y - bb.min.y, n = Math.max(3, Math.floor(first / 1.0));
      for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, back = 0.3 + r * 0.32, px = along === 'x' ? bb.min.x + (bb.max.x - bb.min.x) * f : bb.min.x + (bb.max.x - bb.min.x) * (face > 0 ? 1 - back : back), pz = along === 'z' ? bb.min.z + (bb.max.z - bb.min.z) * f : bb.min.z + (bb.max.z - bb.min.z) * (1 - back);
        const o = place(names[(i + r + m) % 4], px, bb.min.y + H * (0.36 + r * 0.34), pz, 1, face, 2.0 + rnd() * 0.25); if (o) crowd.push({ o, y: o.position.y, k: rnd() * 6 }); } }
  }
  stand(13.4, 0.5, 0.2, -Math.PI / 2, 'z', 2); stand(3.0, 0.5, -9.2, 0, 'x', 3);
  const gulls = []; for (const [x, y, z] of [[3, 24, -4], [-9, 29, -2], [12, 20, -10], [-3, 34, -12]]) { const o = place('seagull', x, y, z, 1, 0.4, 1.8); if (o) gulls.push(useGull(T, o, { cx: x * 0.4, cy: y, cz: z - 2, rx: 7, rz: 3, speed: 0.28, phase: x, seed: 31 + gulls.length })); }
  // the driver: a kid in the cab with a yellow hard hat
  let driver = M['boy'] ? place('boy', CX - 0.3, CY - 1.45, CZc, 1, 0.15, 2.5) : null; if (driver) { cab.parent.worldToLocal; const b = new T.Box3().setFromObject(driver); box(world, 1.1, 0.4, 1.1, 0xf2c230, (b.min.x + b.max.x) / 2, b.max.y + 0.05, (b.min.z + b.max.z) / 2); }
  // the API
  const state = { crates: [], hand: null, climb: 0, t: 0 };
  const set = (s) => { Object.assign(state, s); if (s.crates) setCrates(s.crates); if (s.hand) { hand.clear(); const c = makeCrate(s.hand.kind); hand.add(c); hand.position.set(s.hand.x, s.hand.y, 0); trolley.position.set(s.hand.x, hookY, CZ); const len = hookY - (s.hand.y + CH / 2); cable.forEach((b, i) => { b.scale.y = len / 1.2; b.position.set(0, -len, 0); b.rotation.z = (i ? -1 : 1) * Math.atan(0.6 / len); b.updateMatrix(); }); const top = crates.length ? 0.7 + CH + (crates.length - 1) * CH : 0.7; marker.position.set(s.hand.x, top + 0.02, 0); } };
  const frame = (t = 0) => { state.t = t; waves(t); crowd.forEach((c) => { c.o.position.y = c.y + Math.abs(Math.sin(t * 5 + c.k)) * 0.35; }); gulls.forEach((g) => { const dt = g.lastT === undefined ? 1 / 60 : Math.max(1 / 240, t - g.lastT); g.lastT = t; g.update(t, dt); }); renderer.render(scene, camera); };
  const fit = (W, H, focusY = 14, halfH = 17, halfW = 12, yaw = 0.34, pitch = 0.5) => { renderer.setSize(W, H, false); camera.aspect = W / H; const tf = Math.tan(T.MathUtils.degToRad(camera.fov / 2)), dist = Math.max(halfH / tf, halfW / (tf * camera.aspect)); camera.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, focusY + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist); camera.lookAt(0, focusY, 0); camera.updateProjectionMatrix(); };
  return { scene, camera, renderer, set, frame, fit, world, tower, makeCrate, parts: { crane, cab, trolley, hand, crowd, gulls } };
}
