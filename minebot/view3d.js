// Minebot's 3D look: a voxel asteroid, a squat diving-bell bot with one big eye, pirates, turrets and a home dome.
// The rules (game.js) stay in world units (640 x 400); this file only draws them. createView(canvas) -> view; index.html calls view.update(world, dt, now, running) every frame.
import * as THREE from 'three';
import { Vox, voxelMaterial } from '../kit/voxel.js';
import { createBigView } from './view-base.js';
import { REST } from './robot.js';

const FW = 640, FH = 400, U = 0.0185;                      // world units -> 3D units
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const hash = (x, z, s = 0) => { let h = (x * 374761393 + z * 668265263 + s * 2147483) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const sm = (t) => t * t * (3 - 2 * t);
const vnoise = (x, z, s) => { const ix = Math.floor(x), iz = Math.floor(z), fx = sm(x - ix), fz = sm(z - iz); const a = hash(ix, iz, s), b = hash(ix + 1, iz, s), c = hash(ix, iz + 1, s), d = hash(ix + 1, iz + 1, s); return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz; };
const wrap = (a) => { while (a > Math.PI) a -= 6.2832; while (a < -Math.PI) a += 6.2832; return a; };
const solid = (v, size, seed, jitter = 0.04) => { const m = new THREE.Mesh(v.geometry(THREE, { size, jitter, seed, center: false }), voxelMaterial(THREE)); m.castShadow = true; m.receiveShadow = true; return m; };
const lit = (v, size, seed = 1) => new THREE.Mesh(v.geometry(THREE, { size, jitter: 0, seed, center: false }), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }));
const radial = (stops, size = 64) => { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), gr = g.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2); stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, size, size); return new THREE.CanvasTexture(c); };
const glowTex = radial([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,.5)'], [1, 'rgba(255,255,255,0)']]);
const dustTex = radial([[0, 'rgba(214,170,140,.9)'], [0.6, 'rgba(190,140,118,.5)'], [1, 'rgba(180,130,110,0)']]);

/* ---------- the voxel models ---------- */
const BOT = { S: 0.11, CX: 12, CY: 11, CZ: 12, RX: 10, RY: 9, RZ: 10, SC: 0.85 };
const TEAL = 0x1cc9c2, TEAL2 = 0x12a6a8, CREAM = 0xfff0c8, DARK = 0x242a44, STEEL = 0xaab6cc, HELM = 0xf0a020, HELM2 = 0xc87810, LEG = 0x3a4468;
function botBody() {
  const { CX, CY, CZ, RX, RY, RZ } = BOT, v = new Vox();
  for (let x = 0; x <= 24; x++) for (let y = 0; y <= 22; y++) for (let z = 0; z <= 24; z++) {
    const d = ((x + 0.5 - CX) / RX) ** 2 + ((y + 0.5 - CY) / RY) ** 2 + ((z + 0.5 - CZ) / RZ) ** 2; if (d > 1) continue;
    const dy = y + 0.5 - (CY + 1.5), dz = z + 0.5 - CZ; if (x > CX + 2 && dy * dy + dz * dz < 5.4 * 5.4) continue;     // the porthole is a hole in the shell
    v.set(x, y, z, y >= CY - 7 && y <= CY - 5 ? CREAM : (y < CY - 7 ? TEAL2 : TEAL));
  }
  for (let x = 0; x <= 24; x++) for (let y = CY + 4; y <= CY + 16; y++) for (let z = 0; z <= 24; z++) {                    // helmet
    const d = ((x + 0.5 - CX + 0.5) / 6.8) ** 2 + ((y + 0.5 - (CY + RY - 3)) / 6.4) ** 2 + ((z + 0.5 - CZ) / 6.8) ** 2; if (d <= 1 && y >= CY + RY - 3) v.set(x, y, z, y > CY + RY + 1 && (z === CZ || z === CZ - 1) ? HELM2 : HELM);
  }
  for (let x = 0; x <= 24; x++) for (let z = 0; z <= 24; z++) { const d = Math.hypot(x + 0.5 - CX + 0.5, z + 0.5 - CZ); if (d <= 8.4 && d > 6.2) v.set(x, CY + RY - 3, z, HELM2); }
  v.box(CX + 5, CY + RY - 1, CZ - 2, CX + 8, CY + RY + 1, CZ + 1, STEEL); v.box(CX + 3, CY + RY + 3, CZ - 1, CX + 4, CY + RY + 5, CZ, 0xd8442a);
  v.box(CX + 2, CY - 9, CZ + RZ - 1, CX + 7, CY - 4, CZ + RZ + 1, STEEL);                                             // shoulder pad where the drill arm hangs
  return v;
}
function botLeg() { const v = new Vox(); v.box(0, 1, 0, 3, 4, 3, LEG); v.box(0, 0, 0, 3, 0, 3, 0xe8892a); v.box(0, 0, 3, 3, 0, 3, 0xe8892a); return v; }
function botDrill() {                                                                                                 // a cone on its own axis (x), two clear colour bands
  const v = new Vox(), L = 12, R = 3.5;
  for (let x = 0; x < L; x++) { const r = R * (1 - x / (L + 1)); for (let y = -5; y <= 4; y++) for (let z = -5; z <= 4; z++) { if (Math.hypot(y + 0.5, z + 0.5) > r) continue; const band = Math.floor((x + (Math.atan2(z + 0.5, y + 0.5) / 6.2832 + 0.5) * 6) / 3) % 2 === 0; v.set(x, y, z, band ? 0xf08a22 : 0xeaf0fa); } }
  v.set(L, 0, 0, 0xffd166); return v;
}
function botBasket(n) {                                                                                               // the ore basket: wicker box on the back, ore piles up with the cargo
  const v = new Vox(), L = new Vox(), { CX, CY, CZ, RX } = BOT, x0 = CX - RX - 6, y0 = CY - 1, z0 = CZ - 5;
  v.hollow(x0, y0, z0 + 1, x0 + 5, y0 + 6, z0 + 9, 0x8a5a2a); for (let y = y0 + 1; y <= y0 + 5; y += 2) for (let z = z0 + 1; z <= z0 + 9; z++) if (z % 2) v.set(x0, y, z, 0xb4803f);
  v.box(x0, y0 + 6, z0 + 1, x0 + 5, y0 + 6, z0 + 9, STEEL); v.box(x0 + 1, y0 + 1, z0 + 2, x0 + 4, y0 + 5, z0 + 8, 0x3a2a1c);
  for (let i = 0; i < n; i++) { const col = i % 5, row = (i / 5) | 0, x = x0 + 1 + row * 2, z = z0 + 2 + col * 1.4 | 0, y = y0 + 5 + (i % 3 === 0 ? 1 : 0), c = i % 2 ? 0x0d8ce6 : 0xf08c05; L.box(x, y, z, x + 1, y + 1 + (i % 2) + 1, z + 1, c); L.set(x, y + 3, z, 0x66d9ff); }
  return [v, L];
}
function pirateVox(armour) {
  const v = new Vox(), L = new Vox(), R = 0x8a2230, R2 = 0x5c1626;
  v.box(0, 1, 0, 9, 3, 6, R); v.box(10, 1, 1, 12, 3, 5, R2); v.box(13, 2, 2, 14, 2, 4, R2); v.box(2, 4, 2, 6, 5, 4, R2);
  v.box(2, 2, -3, 6, 2, -1, R2); v.box(2, 2, 7, 6, 2, 9, R2); v.box(-2, 1, 1, -1, 3, 2, 0x39384a); v.box(-2, 1, 4, -1, 3, 5, 0x39384a);
  v.box(4, 6, 3, 4, 11, 3, 0x6a5a4a); v.box(5, 9, 3, 8, 11, 3, 0x161824);                                              // mast and flag
  L.box(11, 2, 1, 11, 3, 2, 0xffd166); L.box(11, 2, 4, 11, 3, 5, 0xffd166); L.set(5, 10, 3, 0xffffff); L.set(7, 10, 3, 0xffffff); L.box(-3, 2, 1, -3, 2, 2, 0xff7a40); L.box(-3, 2, 4, -3, 2, 5, 0xff7a40);
  if (armour) { v.box(1, 4, 0, 9, 4, 6, 0xdfe6f5); v.box(10, 4, 1, 12, 4, 5, 0xdfe6f5); v.box(2, 2, -3, 6, 3, -3, 0xdfe6f5); v.box(2, 2, 9, 6, 3, 9, 0xdfe6f5); }
  return [v, L];
}
function turretVox(lv) {
  const up = lv >= 1, elite = lv >= 2;
  const v = new Vox(), h = new Vox(), L = new Vox();
  v.box(0, 0, 0, 7, 2, 7, 0x6a7a9a); v.box(1, 3, 1, 6, 3, 6, 0x4a5878); v.box(0, 0, 0, 7, 0, 0, up ? 0xffd166 : 0x39e75f); v.box(0, 0, 7, 7, 0, 7, up ? 0xffd166 : 0x39e75f);
  h.box(0, 0, 0, 5, 3, 5, 0x1fb8b0); h.box(1, 4, 1, 4, 4, 4, 0x12a6a8); h.box(6, 1, 2, 12, 2, 3, 0x2a3050); h.box(13, 1, 2, 13, 2, 3, up ? 0xffd166 : 0xffffff); if (up) h.box(0, 0, 0, 5, 0, 0, 0xffd166);
  L.box(5, 3, 2, 5, 3, 3, up ? 0xffd166 : 0x66ff88);
  if (elite) {   // the third step: a taller column, a double barrel, glowing orange (built from the same parts, recoloured)
    v.box(2, 4, 2, 5, 9, 5, 0x5a6a90); v.box(1, 10, 1, 6, 10, 6, 0xff7a2a); v.box(0, 0, 0, 7, 0, 0, 0xff7a2a); v.box(0, 0, 7, 7, 0, 7, 0xff7a2a);
    h.box(6, 0, -1, 14, 2, 1, 0xffa23a); h.box(6, 0, 4, 14, 2, 6, 0xffa23a); h.box(15, 0, -1, 16, 2, 1, 0xffe08a); h.box(15, 0, 4, 16, 2, 6, 0xffe08a); h.box(0, 4, 0, 5, 4, 5, 0xff7a2a);
    L.box(2, 6, 2, 5, 6, 2, 0xffe08a); L.box(2, 8, 5, 5, 8, 5, 0xffe08a); L.box(17, 0, -1, 17, 2, 1, 0xff5a1a); L.box(17, 0, 4, 17, 2, 6, 0xff5a1a); L.box(1, 5, 1, 4, 5, 1, 0xffcf70);
  }
  return [v, h, L];
}
function domeVox() {
  const v = new Vox(), L = new Vox(), r = 13;
  for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) for (let y = 0; y <= r; y++) { const d = Math.hypot(x, y, z); if (d <= r + 0.3 && d > r - 2) v.set(x, y, z, y % 5 === 4 ? 0x8a96b8 : ((x * 3 + z) % 9 === 0 ? 0xaab6d4 : 0xdfe6f5)); }
  for (let a = 0; a < 6.28; a += 0.5) for (let y = 3; y < 8; y += 2) L.set(Math.round(Math.cos(a) * 12.2), y, Math.round(Math.sin(a) * 12.2), 0xffe39a);
  v.box(-3, 0, r, 3, 5, r + 3, 0x7885a8); L.box(-1, 1, r + 3, 1, 3, r + 3, 0xffe39a);
  for (const [x, z] of [[-17, 0], [17, 2], [0, -17]]) { v.box(x, 0, z, x, 9, z, 0x7885a8); L.box(x - 1, 10, z - 1, x + 1, 11, z + 1, 0xfff2c0); }
  v.box(0, r + 1, 0, 0, r + 9, 0, 0x7885a8); L.box(-1, r + 10, -1, 1, r + 12, 1, 0xff7a66);
  return [v, L];
}
function crystalVox(c1, c2, h) { const v = new Vox(); for (let y = 0; y < h; y++) { const w = Math.max(0, Math.round((h - y) / 4)); v.box(-w, y, -w, w, y, w, y % 3 === 0 ? c2 : c1); } v.box(3, 0, 1, 3, 3, 1, c1); v.box(-3, 0, -2, -3, 2, -2, c2); return v; }

// the ore: each kind has its own colour AND its own shape. copper = a stubby orange lump, silver = a fan of pale spikes, ruby = a tall red gem, plain = a grey rock nobody has looked into yet
const ORE_KINDS = ['copper', 'silver', 'ruby', 'plain'];
function oreVox(kind, i) {
  const v = new Vox(), h = 6 + i * 3;
  if (kind === 'copper') return crystalVox(0xf08c05, 0xffd24d, h);
  if (kind === 'silver') { for (const [dx, dz, k, lean] of [[0, 0, 1, 0], [-3, 1, 0.7, -1], [3, -1, 0.75, 1], [0, 3, 0.55, 0]]) for (let y = 0; y < h * k; y++) { const s = lean * Math.floor(y / 3), w = y < h * k - 2 ? 1 : 0; v.box(dx + s, y, dz, dx + s + w, y, dz + w, y % 4 === 3 ? 0x8fb8dc : 0xe6f4ff); } return v; }
  if (kind === 'ruby') { const H = h + 3; for (let y = 0; y < H; y++) { const w = Math.max(0, Math.round(y < H * 0.4 ? 1 + y * 0.45 : (H - y) * 0.5)); v.box(-w, y, -w, w, y, w, y % 4 === 1 ? 0xff2b42 : y % 2 ? 0x700007 : 0xb6020b); } return v; }
  const r = 3 + i; for (let x = -r; x <= r; x++) for (let y = 0; y <= r; y++) for (let z = -r; z <= r; z++) if (Math.hypot(x, y * 1.2, z) <= r + 0.2) v.set(x, y, z, (x * 7 + y * 5 + z * 3 + 90) % 11 === 0 ? 0xb98a40 : y > r * 0.55 ? 0x3a2e38 : y > 0 ? 0x231a26 : 0x120c15); return v;
}

/* ---------- the view ---------- */
export function createView(canvas, opts = {}) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.debug.checkShaderErrors = false;   // the live build does not read every program's info log
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 0.98;
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x2a2250, 0.03);
  const cam = new THREE.PerspectiveCamera(46, 2, 0.1, 400);
  let rot = false, sw = 2, sh = 1; const BASE = opts.base || { x: 320, y: 200 }, follow = { x: 0, z: 0 };
  const pos = (x, y, h = 0) => rot ? new THREE.Vector3(-(y - FH / 2) * U, h, (x - FW / 2) * U) : new THREE.Vector3((x - FW / 2) * U, h, (y - FH / 2) * U);
  const glow = (x, y, z, color, size, op, parent = scene) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.position.set(x, y, z); s.scale.set(size, size, 1); parent.add(s); return s; };

  scene.add(new THREE.HemisphereLight(0x7a6cc8, 0x9a6244, 0.55));
  const sun = new THREE.DirectionalLight(0xffd2a0, 2.5); sun.position.set(-4.5, 9, 9); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
  const rimL = new THREE.DirectionalLight(0x6fe6ff, 1.0); rimL.position.set(6, 4, -8); scene.add(rimL);

  /* sky */
  const bg = new THREE.TextureLoader().load('art/space-backdrop.webp'); bg.colorSpace = THREE.SRGBColorSpace; scene.background = bg;
  const planetG = new THREE.Group(); scene.add(planetG);
  { const pc = document.createElement('canvas'); pc.width = 512; pc.height = 256; const g = pc.getContext('2d'), bands = ['#e8a36a', '#d9784f', '#f2c58b', '#c25a55', '#e9b07a', '#b8486a', '#f0c9a0'];
    bands.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * 256 / bands.length, 512, 256 / bands.length + 1); });
    for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(${hash(i, 1) > 0.5 ? '255,236,200' : '120,40,70'},${0.12 + hash(i, 2) * 0.2})`; g.beginPath(); g.ellipse(hash(i, 3) * 512, hash(i, 4) * 256, 18 + hash(i, 5) * 60, 3 + hash(i, 6) * 7, 0, 0, 7); g.fill(); }
    const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace;
    const pl = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshLambertMaterial({ map: pt, emissive: 0x401a20, emissiveMap: pt, fog: false })); pl.rotation.z = 0.0; planetG.add(pl);
    const atm = new THREE.Mesh(new THREE.SphereGeometry(1.07, 32, 24), new THREE.ShaderMaterial({ transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: 'varying vec3 n;void main(){n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 n;void main(){float a=pow(clamp(.62-dot(n,vec3(0.,0.,1.)),0.,1.),2.2);gl_FragColor=vec4(1.,.55,.3,1.)*a*1.6;}' })); planetG.add(atm);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.3, 1.65, 80), new THREE.MeshBasicMaterial({ color: 0xffd9b0, transparent: true, opacity: 0.4, side: THREE.DoubleSide, fog: false, depthWrite: false, forceSinglePass: true }))   // a transparent two-sided material is drawn twice and flips needsUpdate each frame unless it is single pass; ring.rotation.set(1.35, 0.0, 0.12); planetG.add(ring);
    const moon = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshLambertMaterial({ color: 0xb9c6e8, emissive: 0x1a2038, fog: false })); moon.position.set(-0.9, 0.55, 0.3); moon.scale.setScalar(0.16); planetG.add(moon);
    const sp = []; for (let i = 0; i < 260; i++) { const a = hash(i, 9) * 6.283, e = 0.03 + hash(i, 8) * 0.9, r = 120; sp.push(Math.cos(a) * r * Math.cos(e), Math.sin(e) * r * 0.9 + 4, -Math.abs(Math.sin(a)) * r * Math.cos(e) - 20); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 }))); }

  let big = null, smallG = null;   // the small rock's ground is made when it is first played; the big rock (view-base.js) has its own
  function makeSmall() { if (smallG) return; smallG = new THREE.Group(); scene.add(smallG);
  /* ground: blocky terrain, flat under the field, hills and craters beyond */
  { const C = 0.3, NX = 130, NZ = 150, X0 = -65, Z0 = -112;
    const flat = (x, z) => { const t = Math.min(1, Math.max(0, Math.max(Math.abs(x) / 7.4, Math.abs(z) / 7.2) - 1) / 1.1); return t * t; };
    const hh = (ix, iz) => { const x = (X0 + ix) * C, z = (Z0 + iz) * C, f = flat(x, z); let h = (vnoise(x * 0.22, z * 0.22, 3) * 2.4 + vnoise(x * 0.6, z * 0.6, 4) * 0.9 + vnoise(x * 0.07, z * 0.07, 5) * 4) * f;
      for (const [cx, cz, cr] of [[-10, -4, 2.2], [11, -7, 2.6], [-14, -12, 4.2], [8, -17, 4.8], [16, -9, 2.8], [-4, -21, 4.6], [-12, 6, 2.4]]) { const d = Math.hypot(x - cx, z - cz) / cr; if (d < 1.5) h += d < 0.95 ? -2 * (1 - d * d) : 1.3 * Math.exp(-((d - 1.1) ** 2) * 18); }
      const far = Math.min(1, Math.max(0, (-z - 11) / 14)); h += far * (vnoise(x * 0.09, z * 0.09, 9) * 2.6 + vnoise(x * 0.25, z * 0.25, 10) * 0.8) + Math.max(0, -z - 20) * 0.2;
      return Math.max(-3, Math.round(h * 1.0)); };
    const ground = new Vox(), ore = new Vox(), cols = [0x5e3646, 0x84503a, 0xa06a46], dark = 0x3a2234;
    const veins = new Set(); for (const p of [[[-7.4, 2.6], [-6, 4], [-4.2, 4.4]], [[6.4, 4.6], [7.4, 3], [8.4, 1]], [[-8, -2], [-9, -5]], [[9, -4], [8, -6.5]], [[-2, -3.4], [0, -2.6], [2.4, -3.2], [4.4, -2.4]], [[-5, 1.8], [-3, 2.8], [-0.6, 2.4], [1.6, 3.4]], [[2, 0.4], [4.2, 0.9], [6.6, 0.2]], [[-6.5, -3.2], [-4.2, -2.2], [-2.8, -0.2]]]) for (let i = 0; i < p.length - 1; i++) for (let t = 0; t < 1; t += 0.08) { const ix = Math.round((p[i][0] + (p[i + 1][0] - p[i][0]) * t) / C) - X0, iz = Math.round((p[i][1] + (p[i + 1][1] - p[i][1]) * t) / C) - Z0; veins.add(ix + ',' + iz); veins.add((ix + 1) + ',' + iz); }
    const izN0 = Math.round(-9 / C) - Z0;   // beyond z = -9 the hills are built from blocks twice as big
    for (let ix = 0; ix < NX; ix++) for (let iz = izN0; iz < NZ; iz++) { const h = hh(ix, iz), top = cols[Math.min(2, Math.floor((vnoise(ix * 0.05, iz * 0.05, 2) * 0.75 + vnoise(ix * 0.16, iz * 0.16, 6) * 0.35) * 2.2))]; for (let y = h - 2; y <= h; y++) ground.set(ix, y, iz, y === h ? top : dark);
      if (veins.has(ix + ',' + iz) && h <= 1) { ground.clear(ix, h, iz); ore.set(ix, h, iz, hash(ix, iz, 5) > 0.45 ? 0x0d8ce6 : 0xf08c05); } }
    { const far = new Vox(), C2 = C * 2; for (let ix = 0; ix < NX / 2; ix++) for (let iz = 0; iz < Math.ceil(izN0 / 2); iz++) { const h = Math.round(hh(ix * 2, iz * 2) / 2), top = cols[Math.min(2, Math.floor((vnoise(ix * 0.1, iz * 0.1, 2) * 0.75 + vnoise(ix * 0.32, iz * 0.32, 6) * 0.35) * 2.2))]; for (let y = h - 2; y <= h; y++) far.set(ix, y, iz, y === h ? top : dark); }
      const fm = solid(far, C2, 13, 0.025); fm.position.set(X0 * C, -C2 * 0.5 - C * 0.5, Z0 * C); fm.userData.grp = 'terrain'; fm.updateMatrix(); fm.matrixAutoUpdate = false; smallG.add(fm); }
    const gm = solid(ground, C, 11, 0.025); gm.position.set(X0 * C, -C, Z0 * C); gm.userData.grp = 'terrain'; gm.updateMatrix(); gm.matrixAutoUpdate = false; smallG.add(gm); const om = lit(ore, C, 12); om.userData.grp = 'terrain'; om.position.copy(gm.position); om.updateMatrix(); om.matrixAutoUpdate = false; smallG.add(om);
    const crs = new Vox(); const crystal = (x, z, h, a, b) => { const bx = Math.round(x / 0.1), bz = Math.round(z / 0.1); for (let y = 0; y < h; y++) { const w = Math.max(0, Math.round((h - y) / 4)); crs.box(bx - w, y, bz - w, bx + w, y, bz + w, y % 3 === 0 ? b : a); } };
    crystal(-8.4, 4.8, 18, 0x0d8ce6, 0x66d9ff); crystal(-7.7, 5.1, 10, 0x0a74d0, 0x4cc8ff); crystal(8.6, 5.2, 14, 0xf08c05, 0xffd24d); crystal(9.3, 4.8, 8, 0xe07a00, 0xffc030);
    { const cm = lit(crs, 0.1, 22); cm.userData.grp = 'terrain'; cm.updateMatrix(); cm.matrixAutoUpdate = false; smallG.add(cm); } glow(-8.3, 0.9, 4.9, 0x1fb8e8, 3, 0.4, smallG); glow(8.7, 0.7, 5.2, 0xe89a20, 2.6, 0.3, smallG); }

  { const bo = new Vox(); for (let i = 0; i < 90; i++) { const x = (hash(i, 31) - 0.5) * 17, z = (hash(i, 32) - 0.5) * 14; if (Math.abs(x) < 2.6 && Math.abs(z) < 2.2) continue; const sz = 1 + ((hash(i, 33) * 2) | 0), bx = Math.round(x / 0.1), bz = Math.round(z / 0.1); bo.box(bx, 0, bz, bx + sz, sz - 1 + (hash(i, 34) > 0.6 ? 1 : 0), bz + sz, [0x7a5a6a, 0x946a5a, 0x6a4c60][i % 3]); } const bm = solid(bo, 0.1, 21, 0.09); bm.castShadow = false; bm.userData.grp = 'terrain'; bm.updateMatrix(); bm.matrixAutoUpdate = false; smallG.add(bm); }
  }
  /* home base, turrets, ore, pirates, the bot: groups made on demand */
  const baseG = new THREE.Group(); { const [v, L] = domeVox(); baseG.add(solid(v, 0.12, 81, 0.03), lit(L, 0.12, 82)); baseG.scale.setScalar(0.62); glow(0, 0.9, 1.4, 0xffe6a0, 2.4, 0.45, baseG); scene.add(baseG); }
  const baseLight = new THREE.PointLight(0xffd9a0, 2.6, 6); scene.add(baseLight);
  const oreInst = [0, 1, 2].map((i) => ORE_KINDS.map((k) => oreVox(k, i)).map((v) => { const m = new THREE.InstancedMesh(v.geometry(THREE, { size: 0.05, jitter: 0, seed: 3, center: 'bottom' }), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), 24); m.frustumCulled = false; m.count = 0; scene.add(m); return m; }));
  const oreDummy = new THREE.Object3D(), oreCount = new Array(12).fill(0);
  const scanRing = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0cff50, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); scanRing.visible = false; scanRing.renderOrder = 2; scene.add(scanRing); const scanS = { at: -1, n: 0, x: 0, y: 0, next: 0 };
  const pirMap = new Map(), turMap = new Map(), instD = new THREE.Object3D(), instM = new THREE.Matrix4();
  const instMesh = (geo, mat, cast) => { const m = new THREE.InstancedMesh(geo, mat, 16); m.frustumCulled = false; m.count = 0; m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m; };
  const litMat = () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false });
  const pirParts = [false, true].map((arm) => { const [v, L] = pirateVox(arm), lm = voxelMaterial(THREE); lm.fog = false; return { mS: instMesh(v.geometry(THREE, { size: 0.1, jitter: 0.04, seed: 4, center: false }), lm, true), mL: instMesh(L.geometry(THREE, { size: 0.1, jitter: 0, seed: 4, center: false }), litMat(), false) }; });
  const pirOff = new THREE.Matrix4().makeTranslation(-0.6, 0, -0.3);
  const flashes = Array.from({ length: 16 }, () => { const f = glow(0, 0, 0, 0xffc060, 0.9, 1); f.visible = false; return f; });
  const turParts = [0, 1, 2].map((up) => { const [v, h, L] = turretVox(up), lm = voxelMaterial(THREE); lm.fog = false; return { base: instMesh(v.geometry(THREE, { size: 0.09, jitter: 0.04, seed: 31, center: false }), lm, true), head: instMesh(h.geometry(THREE, { size: 0.09, jitter: 0.04, seed: 32, center: false }), lm, true), lit: instMesh(L.geometry(THREE, { size: 0.09, jitter: 0, seed: 33, center: false }), litMat(), false) }; });
  const turBaseOff = new THREE.Matrix4().makeTranslation(-3.5 * 0.09, 0, -3.5 * 0.09), turHeadOff = new THREE.Matrix4().makeTranslation(-2.5 * 0.09, 0, -2.5 * 0.09);
  const mats = { pirate: null };
  // soft round shadows under everything that stands on the ground: one instanced draw, used when the real shadow map is switched off on a slow phone
  const smallOnly = scene.children.filter((o) => o.isInstancedMesh);   // the small rock's ore and pirates: not even looked at while a big rock is shown
  const blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(0,0,0,.6)'], [0.55, 'rgba(0,0,0,.32)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false, fog: false }), 64);
  blobs.frustumCulled = false; blobs.count = 0; blobs.visible = false; blobs.renderOrder = 1; scene.add(blobs); const blobD = new THREE.Object3D();
  // the big rock's fixed things and the robot's basket share their materials: far less for the renderer to set up between two draws
  const same = (make, mat) => (...a) => { const m = make(...a); m.material.dispose(); m.material = mat; return m; }, rockSolid = same(solid, voxelMaterial(THREE)), rockLit = same(lit, litMat()), oreSolid = same(solid, voxelMaterial(THREE, { fog: false })), oreLit = same(lit, litMat());
  const mk = (parts, size, seed) => { const g = new THREE.Group(); for (const [v, kind] of parts) { const m = kind === 'lit' ? lit(v, size, seed) : solid(v, size, seed); g.add(m); } return g; };

  let bot2 = null, eye2 = null; const st2 = { x: 0, z: 0, yaw: 0, look: new THREE.Vector3(1, 0, 0), blinkT: 0 }; let trT = 0; const trail = [], trailS = Array.from({ length: 9 }, () => { const f = glow(0, 0, 0, 0xff9a40, 1, 0.7); f.visible = false; return f; });
  /* the bot */
  const bot = (() => {
    const { S, CX, CY, CZ, RX, SC } = BOT, root = new THREE.Group(), rig = new THREE.Group(), body = new THREE.Group(), OFF = new THREE.Vector3(-CX * S, 0, -CZ * S);
    const bm = solid(botBody(), S, 5, 0.03); bm.position.copy(OFF); body.add(bm); rig.rotation.order = 'YXZ'; root.add(rig); rig.add(body);
    const legs = [[-5, -5], [5, -5], [-5, 5], [5, 5]].map(([dx, dz]) => { const p = new THREE.Group(), lm = solid(botLeg(), S, 7, 0.02); lm.position.set(-2 * S, -4 * S, -2 * S); p.add(lm); p.position.set((dx) * S, 4 * S, dz * S); rig.add(p); return p; });
    const arm = new THREE.Group(), dm = solid(botDrill(), S, 9, 0.02); dm.position.set(0, -0.5 * S, -0.5 * S); arm.add(dm); arm.position.set((CX + 8 - CX) * S, (CY - 5 + 0.5) * S, (BOT.RZ + 3.2) * S); body.add(arm);
    const tip = new THREE.Object3D(); tip.position.set(13 * S, 0, 0); arm.add(tip);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.2 * S, 2 * S, 2.4 * S), new THREE.MeshBasicMaterial({ color: 0xfffbe0, toneMapped: false })); lamp.position.set(9.2 * S, (CY + BOT.RY) * S, 0); body.add(lamp);
    const lampGlow = glow(lamp.position.x, lamp.position.y, 0, 0xfff0c0, 0.5, 0.5, body);
    // the face: ring, dark backing, one big eye, two metal lids
    const eye = new THREE.Group(), ex = (RX - 0.1) * S, ey = (CY + 1.5) * S, ER = 4.5 * S; body.add(eye);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(5.5 * S, 0.9 * S, 10, 36), new THREE.MeshStandardMaterial({ color: 0xe8d6a0, roughness: 0.4, metalness: 0.3 })); ring.rotation.y = Math.PI / 2; ring.position.set(ex - 0.7 * S, ey, 0); eye.add(ring);
    const back = new THREE.Mesh(new THREE.CircleGeometry(5.6 * S, 28), new THREE.MeshBasicMaterial({ color: 0x072636 })); back.rotation.y = Math.PI / 2; back.position.set((RX - 4.6) * S, ey, 0); eye.add(back);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(ER, 24, 18), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xc8d4e0 })); ball.position.set((RX - 3.6) * S, ey, 0); eye.add(ball);
    const flat = (r, col, off) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshBasicMaterial({ color: col })); m.userData.off = off; eye.add(m); return m; };
    const dome = (r, R, col, off) => { const m = flat(r, col, off); m.geometry.dispose(); m.geometry = new THREE.SphereGeometry(R, 22, 5, 0, 6.2832, 0, Math.asin(r / R)).rotateX(Math.PI / 2).translate(0, 0, -R); return m; }, iris = dome(ER * 0.6, ER * 1.03, 0x7fd4ff, 1.03), pupil = dome(ER * 0.3, ER * 1.05, 0x000000, 1.05);   // bent like the ball, so the lids close over them
          // iris light blue, pupil black, both laid on the white ball
    const glass = new THREE.Mesh(new THREE.CircleGeometry(5.0 * S, 24), new THREE.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.1, depthWrite: false })); glass.rotation.y = Math.PI / 2; glass.position.set((RX + 1.0) * S, ey, 0); eye.add(glass);
    // two half shells in front of the ball, in the body's colour: they only cover from above (upper) and from below (lower)
    const lidMat = new THREE.MeshLambertMaterial({ color: 0x1cc9c2, emissive: 0x0a4a50, side: THREE.DoubleSide });
    const mkLid = (down) => { const pv = new THREE.Group(); pv.position.copy(ball.position); const m = new THREE.Mesh(new THREE.SphereGeometry(ER * 1.1, 24, 10, 0, 6.2832, 0, 1.5708), lidMat); if (down) m.rotation.x = Math.PI; pv.add(m); eye.add(pv); pv.userData.m = m; return pv; };
    const lidU = mkLid(false), lidL = mkLid(true);
    const setLids = (cu, cl, tilt) => { lidU.userData.m.position.y = ER * (1 - 2 * cu); lidU.visible = cu > 0.01; lidU.rotation.x = tilt; lidL.userData.m.position.y = -ER * (1 - 2 * cl); lidL.visible = cl > 0.01; };
    setLids(0, 0, 0);
    const lampL = new THREE.Object3D(); body.add(lampL);
    const ore = new THREE.Group(); body.add(ore); let oreN = -1;
    let oreMade = [];
    const setOre = (n) => { if (n === oreN) return; oreN = n; ore.clear(); for (const m of oreMade) { m.geometry.dispose(); } oreMade = [];   // the old basket's geometry (and their own materials: solid and lit each make a new one) go back to the graphics card: each cargo change used to leave 6 buffers behind
      const [v, L] = botBasket(n); const a = oreSolid(v, S, 6, 0.04), b = oreLit(L, S, 6); oreMade = [a, b]; [a, b].forEach((m) => { m.position.copy(OFF); ore.add(m); }); };
    setOre(0);
    root.scale.setScalar(SC); scene.add(root);
    return { root, rig, lampGlow, body, legs, arm, tip, eye, ore, setLids, iris, pupil, ball, setOre, lampL, lamp, ER, OFF, ex, ey, S };
  })();
  const mkSign = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 96; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false })); sp.scale.set(0.55, 0.55, 1); sp.visible = false; sp.renderOrder = 9; scene.add(sp); return sp; };
  const inkText = (g, txt, x, y, size, col) => { g.font = `700 ${size}px Chakra, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = '#06101f'; g.strokeText(txt, x, y); g.fillStyle = col; g.fillText(txt, x, y); };
  const signsRef = {};
  const signs = (() => { const zzz = mkSign((g) => { inkText(g, 'Z', 26, 66, 44, '#9fb0ff'); inkText(g, 'z', 52, 44, 36, '#b9c6ff'); inkText(g, 'z', 74, 24, 28, '#d6defe'); }),
    bang = mkSign((g) => { g.fillStyle = '#ff4a3a'; g.strokeStyle = '#06101f'; g.lineWidth = 7; g.beginPath(); g.arc(48, 48, 34, 0, 7); g.fill(); g.stroke(); inkText(g, '!', 48, 50, 56, '#ffffff'); }),
    drop = mkSign((g) => { g.fillStyle = '#6fd8ff'; g.strokeStyle = '#06101f'; g.lineWidth = 7; g.beginPath(); g.moveTo(48, 10); g.bezierCurveTo(78, 46, 76, 80, 48, 84); g.bezierCurveTo(20, 80, 18, 46, 48, 10); g.fill(); g.stroke(); g.fillStyle = '#ffffffcc'; g.beginPath(); g.ellipse(38, 56, 5, 10, 0.4, 0, 7); g.fill(); });
    const heart = mkSign((g) => { g.fillStyle = '#ff5a8a'; g.strokeStyle = '#06101f'; g.lineWidth = 7; g.beginPath(); g.moveTo(48, 82); g.bezierCurveTo(8, 54, 6, 18, 28, 14); g.bezierCurveTo(40, 12, 48, 24, 48, 30); g.bezierCurveTo(48, 24, 56, 12, 68, 14); g.bezierCurveTo(90, 18, 88, 54, 48, 82); g.fill(); g.stroke(); g.fillStyle = '#ffffffcc'; g.beginPath(); g.ellipse(29, 32, 6, 9, 0.6, 0, 7); g.fill(); }), hearts = [0, 1, 2].map(() => { const s = heart.clone(); s.material = heart.material.clone(); s.visible = false; scene.add(s); return s; });
    signsRef.zzz = zzz; signsRef.bang = bang; signsRef.drop = drop; signsRef.heart = heart; hearts.forEach((s, i) => { signsRef['h' + i] = s; });
    return (mood, T, P, act, at) => { const big1 = bot.root.scale.x / BOT.SC;
      heart.visible = P.sign === 'heart'; if (heart.visible) heart.position.set(bot.root.position.x, bot.root.position.y + 2.55 * big1 + Math.abs(Math.sin(T * 5.2)) * 0.1, bot.root.position.z);
      const love = act === 'pat' || act === 'tickle'; hearts.forEach((s, i) => { const u = love ? (at - i * 0.12) / 0.95 : -1; s.visible = u > 0 && u < 1; if (!s.visible) return; s.position.set(bot.root.position.x + ((i - 1) * 0.75 + Math.sin(u * 7 + i) * 0.12) * big1, bot.root.position.y + (1.6 + u * 1.7) * big1, bot.root.position.z + 0.3); s.material.opacity = Math.min(1, (1 - u) * 3); });
      if (P.sign === 'heart' || love) mood = 'happy'; else if (P.sign === 'bang') mood = 'scared'; else if (act && mood === 'tired') mood = 'happy'; const p = bot.root.position, bob = Math.sin(T * 5) * 0.04; zzz.visible = mood === 'tired'; bang.visible = mood === 'scared'; drop.visible = mood === 'scared';
      const q = bot.root.scale.x / BOT.SC; zzz.position.set(p.x + 0.55 * q, p.y + 2.05 * q + bob + (Math.sin(T * 1.5) * 0.06), p.z); bang.position.set(p.x - 0.25 * q, p.y + 2.15 * q + bob, p.z); drop.position.set(p.x + 0.5 * q, p.y + (1.75 - ((T * 1.4) % 1) * 0.25) * q, p.z); drop.material.opacity = 1 - ((T * 1.4) % 1) * 0.6; }; })();
  // dust: ten puffs in ONE points draw (rgba per puff), instead of ten sprites
  bot.root.traverse((o) => { if (o.material && o.material.fog !== undefined) o.material.fog = false; }); baseG.traverse((o) => { if (o.material && o.material.fog !== undefined) o.material.fog = false; });
  for (const row of oreInst) for (const m of row) m.material.fog = false;
  const dust = Array.from({ length: 10 }, () => ({ p: new THREE.Vector3(), t: 9, v: new THREE.Vector3() })), dustPos = new Float32Array(30), dustCol = new Float32Array(40);
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3)); dustGeo.setAttribute('color', new THREE.BufferAttribute(dustCol, 4));
  const dustPts = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: dustTex, size: 1.0, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, fog: false })); dustPts.frustumCulled = false; scene.add(dustPts);
  const sparks = new THREE.Group(); { const sp = new Vox(); for (let i = 0; i < 14; i++) { const a = hash(i, 61) * 6.283, r = 1 + hash(i, 62) * 4; sp.set(Math.round(Math.cos(a) * r), Math.round(hash(i, 63) * 6), Math.round(Math.sin(a) * r), [0xffcf5a, 0xf08c05, 0x66d9ff][i % 3]); } sparks.add(lit(sp, 0.035, 64)); sparks.visible = false; scene.add(sparks); }

  /* camera framing: low enough to see the horizon and the planet, high enough to read the whole field */
  function frame() {
    if (big && big.on) { const m = big.camera(bigDt, bot.root.position.x, bot.root.position.z, sw, sh); bigDt = 0; nTgt.set(m[3], m[4], m[5]); planetG.position.set(cam.position.x + 9, 14, cam.position.z - 60); planetG.scale.setScalar(6.2); return; }
    const asp = sw / sh;
    if (rot) { cam.fov = 68; cam.position.set(0, 5.0, 9.0 + follow.z); cam.lookAt(0, -0.3, follow.z + 0.6); planetG.position.set(3, 11.5, -52); planetG.scale.setScalar(6.0); }
    else { cam.fov = 50; cam.position.set(follow.x, 2.8, 8.4 * Math.min(1, 2.1 / asp) + 0.3); cam.lookAt(follow.x, 1.55, 0); planetG.position.set(9, 13.2, -52); planetG.scale.setScalar(6.2); }
    cam.aspect = asp; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); nTgt.set(rot ? 0 : follow.x, rot ? -0.3 : 1.55, rot ? follow.z + 0.6 : 0);
  }
  // the look: after a purchase the camera eases to the new thing until it fills about a third of the picture height, then back
  let bigDt = 0, shOdd = false;
  let lookFn = null, lookH = 1.5, lookHide = 0, lookWid = 2.4, lookFace = null, lookBias = 0, lookExtra = null, lookAz = 0, lookAzSet = false, lookSolo = null, hidden = false, hiddenDome = false, lk = 0, lastQ = { x: 0, y: 0 }; const nTgt = new THREE.Vector3(), lkP = new THREE.Vector3(), lkT = new THREE.Vector3();
  const partGlow = new Map();
  const partAim = (part) => { const bx = partBoxOf(part); return bx.isEmpty() ? null : bx.getCenter(new THREE.Vector3()); };   // the middle of the new part's own box
  const partBoxOf = (part) => { const bx = new THREE.Box3(); if (part === 'legs') { const q = new THREE.Vector3(); for (const l of bot.legs) { l.getWorldPosition(q); for (const dx of [-0.3, 0.3]) for (const dz of [-0.3, 0.3]) { bx.expandByPoint(new THREE.Vector3(q.x + dx, 0, q.z + dz)); bx.expandByPoint(new THREE.Vector3(q.x + dx, q.y + 0.1, q.z + dz)); } } } else if (part === 'tip') { const q = bot.tip.getWorldPosition(new THREE.Vector3()); bx.expandByPoint(new THREE.Vector3(q.x - 0.45, q.y - 0.45, q.z - 0.45)); bx.expandByPoint(new THREE.Vector3(q.x + 0.45, q.y + 0.45, q.z + 0.45)); } else { const o = bot.box2; if (o) bx.copy(meshBox(o)); } return bx; };   // the drill: its tip with the gold ring
  const meshBox = (o) => { const bx = new THREE.Box3(); o.updateMatrixWorld(true); o.traverse((m) => { if (m.isMesh) bx.expandByObject(m, false); }); return bx; };   // the model's own meshes: not the glow sprites, which would inflate it
  function lookStep(dt) {
    lk += ((lookFn ? 1 : 0) - lk) * (1 - Math.exp(-7 * dt));
    const hide = lk > 0.1 && !!lookHide, mk = hide ? lookHide : 0;   // what is hidden follows the CURRENT look's mask every frame (a queued look must not inherit the last one's)
    bot.root.visible = !(mk & 1); if ((mk & 2) && bot2) bot2.visible = false; baseG.visible = !(mk & 16);
    lookSolo = hide ? (lookHide & 8 ? 'all' : lookHide & 4 ? lastQ : null) : null;   // the other turrets step out (read by the next frame's turret loop)   // what stands between the camera and the new thing steps out of the picture
    for (const [k, s] of partGlow) s.material.opacity = (lookExtra && lookExtra.part === k && lookFn && lk > 0.4) ? 0.55 + 0.35 * Math.sin(performance.now() / 90) : 0;   // the new part pulses during its look
    if (lookExtra && lookExtra.part && lookFn && !partGlow.has(lookExtra.part)) { const o = lookExtra.part === 'tip' ? bot.tip : lookExtra.part === 'box' ? bot.box2 : bot.legs[0]; if (o) partGlow.set(lookExtra.part, glow(0, 0, 0, 0xffe08a, 0.9, 0, o)); }
    if (lk < 0.004) { lk = 0; frame(); return; }
    frame(); if (lookFn) lastQ = lookFn() || lastQ; const p = pos(lastQ.x, lastQ.y), h = lookH, gT = lookBias && turMap.get(lastQ); if (gT) { p.x += Math.cos(gT.yaw) * lookBias; p.z -= Math.sin(gT.yaw) * lookBias; }   // a barrel pokes out one side: aim at the middle of the whole turret
    let hh = h, ww = lookWid; const tn = Math.tan(cam.fov * Math.PI / 360);
    if (lookExtra && lookExtra.auto) { const o = lookExtra.kind === 'drone' ? bot2 : bot.root; if (o) { const bx = meshBox(o); hh = Math.max(0.6, bx.max.y - bx.min.y); ww = hh * (lookExtra.kind === 'drill' ? 1.7 : lookExtra.part ? 1.6 : 1.25); } }
    // height from the model; width as a round-ish body with its arm (it turns, so no box width) }   // robots are sized by the real model: it fills 40% of the picture height
    const tall = lookExtra && lookExtra.auto ? 0.43 : 0.45, d = Math.max(hh / (2 * tn * tall), (ww * 1.1) / (2 * tn * cam.aspect));   // the whole thing fits: its height as set, or the width with a margin, whichever needs more room   // the whole thing fits, height a third of the picture or the width with a margin, whichever needs more room
    if (!lookAzSet && lookFn) { lookAzSet = true; if (lookHide & 4) { const pk = pickSide(pos(lastQ.x, lastQ.y), h, d); lookAz = pk.az; if (pk.n < 4) lookHide |= 16; } else lookAz = 0; }   // a turret is shown from the side where it stands in front of the dome; one inside the dome's outline cannot be seen past it from any side, so then the dome steps out like the robot does
    const fx = Math.sin(lookAz), fz = Math.cos(lookAz), sg = 1;   // robots are turned to face the camera instead (the way the player's robot turns to the camera)
    let cx = p.x, cy = hh * 0.5, cz = p.z, dd = d;
    if (lookExtra && lookExtra.auto && lookExtra.mid) { const a = partAim(lookExtra.part); if (a) { cx = (p.x + a.x) / 2; cz = (p.z + a.z) / 2; } }   // the drill sticks out to one side: aim between the robot and its tip
    if (lookExtra && lookExtra.auto && lookExtra.aim) { const a = partAim(lookExtra.part); if (a) { cx = a.x; cy = a.y; cz = a.z; dd = d * (lookExtra.zoom || 1); const pb = partBoxOf(lookExtra.part), lw = Math.max(pb.max.x - pb.min.x, pb.max.z - pb.min.z), lh = pb.max.y - pb.min.y; dd = Math.max(dd, (lw * 1.7) / (2 * tn * cam.aspect), (lh * 1.5) / (2 * tn * 0.5)); } }   // never closer than the whole part (width and height) with a margin   // a robot upgrade: aim at the new part, closer for the small ones
    const shift = lookExtra && lookExtra.cy != null ? 2.17 * (0.5 - lookExtra.cy) * dd * tn : 0;   // the picture's free part above the caption: the thing sits in the middle of it
    lkP.set(cx + sg * fx * 0.92 * dd, cy + 0.4 * dd - shift, cz + sg * fz * 0.92 * dd); lkT.set(cx, cy - shift, cz); cam.position.lerp(lkP, lk); nTgt.lerp(lkT, lk); cam.lookAt(nTgt); cam.updateMatrixWorld();
  }
  // five points on the thing just bought; the camera side with the most of them free of the dome wins (ties: the nearest to the game's own side)
  const domeR = 1.15;
  function pickSide(p, h, d) {
    const rc = new THREE.Raycaster(); rc.camera = cam; baseG.updateMatrixWorld(true); const bp = baseG.position, pts = [[0, 0.5], [0, 0.3], [0, 0.85], [0.7, 0.45], [0.35, 0.45]], dir = (turMap.get(lastQ) || { yaw: 0 }).yaw; let best = 0, bestN = -1;
    const out = Math.atan2(p.x - bp.x, p.z - bp.z);   // straight out from the dome through the thing: the side from which it surely stands in front
    const cands = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.2, -2.2, 3.1, out, out + 0.4, out - 0.4, out + 0.8, out - 0.8].map((q) => Math.atan2(Math.sin(q), Math.cos(q))).sort((x, y) => Math.abs(x) - Math.abs(y));
    for (const az of cands) {
      const cx = p.x + Math.sin(az) * 0.92 * d, cy = h * 0.5 + 0.4 * d, cz = p.z + Math.cos(az) * 0.92 * d; let n = 0;
      for (const [off, hf] of pts) { const v = new THREE.Vector3(p.x + Math.cos(dir) * off, h * hf, p.z - Math.sin(dir) * off), dv = v.clone().sub(new THREE.Vector3(cx, cy, cz)); rc.set(new THREE.Vector3(cx, cy, cz), dv.clone().normalize()); rc.far = dv.length() - 0.05; if (!rc.intersectObject(baseG, true).filter((q) => q.object.isMesh).length) n++; }
      if (n > bestN) { bestN = n; best = az; }
    }
    return { az: best, n: bestN };
  }
  let fx0 = 0, fz0 = 0, dprIn = 1, ql = 1, ovS = null, ovC = null; const tmp = new THREE.Vector3(), tmpV = new THREE.Vector3();
  const view = {
    get rot() { return rot; },
    resize(w, h, dpr, r) { sw = w; sh = h; rot = r; dprIn = dpr; this.setQuality(ql); },
    get quality() { return ql; },
    setQuality(n) { ql = n; sun.castShadow = n < 2; blobs.visible = n >= 2; R.setPixelRatio(Math.min(dprIn, [1.75, 1.25, 1.25, 1, 0.75][n])); R.setSize(sw, sh, false); frame(); },
    project(x, y, hgt = 0) { tmp.copy(pos(x, y, hgt)).project(cam); return [(tmp.x + 1) / 2 * sw, (1 - tmp.y) / 2 * sh, tmp.z > 1 ? -1 : 1]; },
    pxPerUnit() { if (big && big.on) return Math.max(0.5, Math.min(1.5, sh / 560)); const a = this.project(FW / 2, FH / 2), b = this.project(FW / 2 + 40, FH / 2); return Math.max(0.4, Math.hypot(a[0] - b[0], a[1] - b[1]) / 40); },
    botScreen() { const p = bot.root.position, v = new THREE.Vector3(p.x, p.y + 0.6, p.z).project(cam); return [(v.x + 1) / 2 * sw, (1 - v.y) / 2 * sh]; },
    lampScreen() { bot.lamp.getWorldPosition(tmp); tmp.project(cam); return [(tmp.x + 1) / 2 * sw, (1 - tmp.y) / 2 * sh]; },
    tipScreen() { bot.tip.getWorldPosition(tmp); tmp.project(cam); return [(tmp.x + 1) / 2 * sw, (1 - tmp.y) / 2 * sh]; },
    setOverlay(sc, c) { ovS = sc; ovC = c; }, overlayOn: false,
    headScreen() { const q = bot.root.position; tmp.set(q.x, q.y + 3.0 * (bot.root.scale.x / 0.85) * 0.95, q.z).project(cam); return [(tmp.x + 1) / 2 * sw, (1 - tmp.y) / 2 * sh]; },
    setLook(fn, h, hideMask, wid, face, bias, extra) { lookFn = fn; lookH = h || 1.5; if (fn) { lookHide = hideMask || 0; lookWid = wid || 2.4; lookFace = face || null; lookBias = bias || 0; lookExtra = extra || null; lookAzSet = false; lookAz = 0; } },
    get looking() { return lk > 0.5 && !!lookFn; },
    lookProbe() { const q = lastQ, p = pos(q.x, q.y), v = new THREE.Vector3(p.x, lookH * 0.5, p.z).project(cam); return { k: +lk.toFixed(2), sx: +((v.x + 1) / 2).toFixed(3), sy: +((1 - v.y) / 2).toFixed(3), botShown: bot.root.visible, bot2Shown: !!(bot2 && bot2.visible), turretsShown: lookSolo === null ? 'all' : lookSolo === 'all' ? 'none' : 'target only' }; },
    lookFreeRays() {   // for the check: five rays from the camera to points on the thing just bought, against the real dome meshes
      const q = lastQ, p = pos(q.x, q.y), g = turMap.get(q), dir = g ? g.yaw : 0, h = lookH, rc = new THREE.Raycaster(); rc.camera = cam; let free = 0; baseG.updateMatrixWorld(true);
      for (const [off, hf] of [[0, 0.5], [0, 0.3], [0, 0.85], [0.7, 0.45], [0.35, 0.45]]) { const v = new THREE.Vector3(p.x + Math.cos(dir) * off, h * hf, p.z - Math.sin(dir) * off), dv = v.clone().sub(cam.position); rc.set(cam.position, dv.clone().normalize()); rc.far = dv.length() - 0.05; if (!baseG.visible || !rc.intersectObject(baseG, true).filter((q) => q.object.isMesh).length) free++; }
      return { free, total: 5, az: +lookAz.toFixed(2) };
    },
    lookPartRect() {   // for the check: where the new part is on the picture, in 0..1 of the canvas (null for things without a part)
      if (!lookExtra) return null; let bx;
      if (lookExtra.part) bx = partBoxOf(lookExtra.part);
      else if (lookExtra.kind === 'drone') { bx = bot2 ? meshBox(bot2) : null; if (bx) { const c = bx.getCenter(new THREE.Vector3()), tp = new THREE.Vector3(c.x, bx.max.y, c.z).project(cam), bt = new THREE.Vector3(c.x, bx.min.y, c.z).project(cam); return { x0: 0.4, x1: 0.6, y0: (1 - tp.y) / 2, y1: (1 - bt.y) / 2 }; } }
      else { const q = lastQ, p = pos(q.x, q.y), g = turMap.get(q), dir = g ? g.yaw : 0; bx = new THREE.Box3(); for (const [off, hf] of [[0, 0.0], [0, 1.0]]) bx.expandByPoint(new THREE.Vector3(p.x + Math.cos(dir) * off, lookH * hf, p.z - Math.sin(dir) * off)); }   // the turret's own height on the picture (a barrel pointing at the camera would overstate it)
      if (!bx || bx.isEmpty()) return null; let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const x of [bx.min.x, bx.max.x]) for (const y of [bx.min.y, bx.max.y]) for (const z of [bx.min.z, bx.max.z]) { const v = new THREE.Vector3(x, y, z).project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      return { x0: (x0 + 1) / 2, x1: (x1 + 1) / 2, y0: (1 - y1) / 2, y1: (1 - y0) / 2 };
    },
    lookBoxFrac() {   // for the check: the robot (or second drone) being looked at, projected: height as a share of the picture, and whether it is all inside
      const o = lookExtra && lookExtra.kind === 'drone' ? bot2 : bot.root; if (!o) return null; const bx = meshBox(o), c = bx.getCenter(new THREE.Vector3()); let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const x of [bx.min.x, bx.max.x]) for (const y of [bx.min.y, bx.max.y]) for (const z of [bx.min.z, bx.max.z]) { const v = new THREE.Vector3(x, y, z).project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      const top = new THREE.Vector3(c.x, bx.max.y, c.z).project(cam), bot_ = new THREE.Vector3(c.x, bx.min.y, c.z).project(cam);
      return { heightFrac: +(Math.abs(top.y - bot_.y) / 2).toFixed(2), widthFrac: +((x1 - x0) / 2).toFixed(2), inside: top.y < 0.95 && bot_.y > -0.95 && Math.abs(c.x) < 99 };
    },
    parts() { return { baseG, bot: bot.root, bot2, cam, legs: bot.legs }; },
    focusOf(kind) { if (kind === 'drone') return bot2 && bot2.visible ? { x: bot2.position.x, z: bot2.position.z } : null; for (const [t, g] of turMap) if (t.lvl > 1) return { x: g.x, z: g.z, yaw: g.yaw }; return null; },
    render() { if (this.camHold) this.camHold(cam); R.render(scene, cam); if (ovS && this.overlayOn) { R.autoClear = false; R.clearDepth(); R.render(ovS, ovC); R.autoClear = true; } },
    dispose() { R.dispose(); },
  };

  // which rock is shown: null = the small one, 0.. = a big one (base.js LEVELS)
  view.setWorld = function (li) {
    const on = li != null; if (on && !big) big = createBigView({ scene, cam, glow, solid: rockSolid, lit: rockLit, voxelMaterial, glowTex, oreGeo: (k) => oreInst[1][ORE_KINDS.indexOf(k)].geometry });
    if (!on) makeSmall(); if (smallG) smallG.visible = !on; for (const m of smallOnly) m.visible = !on; if (big) big.show(on); view.big = on ? big : null;
    const L = on ? big.make(li) : null; scene.fog.color.setHex(L ? L.fog : 0x2a2250); scene.fog.density = L ? L.fogD : 0.03; sun.intensity = L ? L.sun : 2.5; scene.backgroundIntensity = L ? L.bg : 1;
    bot.root.scale.setScalar(on ? 0.44 : BOT.SC); baseG.scale.setScalar(on ? 0.6 : 0.62); st.x = null; rot = on ? false : rot; if (!on) { sun.position.set(-4.5, 9, 9); sun.target.position.set(0, 0, 0); fx0 = 99; }
    for (const s of Object.values(signsRef)) s.scale.set(on ? 0.4 : 0.55, on ? 0.4 : 0.55, 1); dustPts.material.size = on ? 0.6 : 1; sparks.scale.setScalar(1); frame();
  };
  /* ---------- per frame ---------- */
  const st = { x: null, z: 0, yaw: 0, ph: 0, mine: 0, spin: 0, blink: 3, blinkT: 0, a: 0.3, c: 0.2, pup: 0.28, hurt: 0, last: 0, speed: 0, look: new THREE.Vector3(1, 0, 0), dustT: 0, cargo: -1 };
  const smooth = (cur, to, dt, k) => cur + (to - cur) * (1 - Math.exp(-k * dt));
  view.mood = 'happy';
  // how it feels (robot.js): a pose laid over walking and digging
  view.soul = null; let P = REST; const isOn = () => !!(big && big.on);
  // the robot's own improvements, on the robot: a bigger drill with a gold collar, a second ore box on its back, tracks with a glowing strip
  const fitted = {drill: false, cargo: false, tracks: false, scan: 0};
  function fitParts(b) {
    if (!b) return;
    const sl = (b.scan ? 1 : 0) + (b.deep ? 1 : 0) + (b.far ? 1 : 0);
    if (sl !== fitted.scan) { fitted.scan = sl; if (bot.dish) { bot.body.remove(bot.dish); bot.dish.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); bot.dish = null; } if (sl) { const v = new Vox(), L = new Vox(), top = 3 + sl * 2; v.box(0, 0, 0, 0, top, 0, STEEL); for (let a = -4; a <= 4; a++) for (let c = -4; c <= 4; c++) { const q = Math.hypot(a, c); if (q < 4.4) v.set(q > 3 ? 2 : q > 1.5 ? 1 : 0, top + 4 + c, a, q > 3.3 ? 0xf08a22 : 0xeaf0fa); } L.box(2, top + 4, 0, 4, top + 4, 0, 0x7dffb0); if (sl > 1) { L.box(0, top - 2, -2, 0, top - 2, 2, 0x7dffb0); } if (sl > 2) { L.box(-1, top + 9, 0, -1, top + 12, 0, 0xffd166); v.box(-1, top + 4, 0, -1, top + 8, 0, STEEL); }
      const g = new THREE.Group(); g.add(solid(v, bot.S, 41, 0.02), lit(L, bot.S, 42)); g.position.set(-1.5 * bot.S, (BOT.CY + BOT.RY + 2.5) * bot.S, 0); bot.body.add(g); bot.dish = g; } }
    if (b.drill && !fitted.drill) { fitted.drill = true; bot.arm.scale.setScalar(1.4); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2 * bot.S * 10, 0.045 * bot.S * 10, 8, 20), new THREE.MeshBasicMaterial({ color: 0xffd166 })); ring.rotation.y = Math.PI / 2; bot.tip.add(ring); }
    if (b.cargo && !fitted.cargo) { fitted.cargo = true; const box2 = bot.ore.clone(true); box2.position.z += 0.0; box2.position.y += 0.34 * bot.S * 10; box2.scale.setScalar(0.85); bot.body.add(box2); bot.box2 = box2; }
    if (b.tracks && !fitted.tracks) { fitted.tracks = true; for (const l of bot.legs) { l.scale.x *= 1.3; l.scale.z *= 1.3; const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05 * bot.S * 10, 0.9 * bot.S * 10, 0.05 * bot.S * 10), new THREE.MeshBasicMaterial({ color: 0xffb347 })); strip.position.y = -0.2 * bot.S * 10; l.add(strip); } }
  }
  view.update = function (w, dt, now, running) {
    const d = w.drone, T = now / 1000, act = running ? d.act : 'IDLE'; const soul = isOn() ? view.soul : null; P = soul ? soul.tick(dt) : REST;
    if (bot.dish) bot.dish.rotation.y = T * 1.6;
    // -- the scanner: a ring runs out from the robot when a scanner is fitted, then again every five seconds; the first ring lights the rocks up as it passes them
    const sn = (w.bot.scan ? 1 : 0) + (w.bot.deep ? 1 : 0) + (w.bot.far ? 1 : 0); if (sn !== scanS.n) { if (sn > scanS.n) { scanS.at = T; scanS.x = d.x; scanS.y = d.y; scanS.first = sn === 1; scanS.next = T + 5; } scanS.n = sn; if (!sn) scanRing.visible = false; }
    if (sn && T > scanS.next) { scanS.at = T; scanS.x = d.x; scanS.y = d.y; scanS.first = false; scanS.next = T + 5; }
    const sweep = sn ? (T - scanS.at) * 260 : 0, reach = 260 + 90 * sn; if (sn) { scanRing.visible = sweep < reach; if (scanRing.visible) { const c = pos(scanS.x, scanS.y); scanRing.position.set(c.x, 0.12, c.z); scanRing.scale.setScalar(Math.max(0.01, sweep * U)); scanRing.material.opacity = 0.75 * (1 - sweep / reach); } }
    // -- ore: instanced meshes (size class x kind); a rock nobody has looked into is a plain grey one
    oreCount.fill(0);
    const NONE = [], isBig = !!(big && big.on);
    for (const o of isBig ? NONE : w.ore) { const cls = o.amt < 27 ? 0 : o.amt < 36 ? 1 : 2, known = o.seen || (w.bot.scan && (!scanS.first || Math.hypot(o.x - scanS.x, o.y - scanS.y) < sweep)), col = known ? ORE_KINDS.indexOf(o.kind || 'copper') : 3, idx = cls * 4 + col, m = oreInst[cls][col], n = oreCount[idx]; if (n >= 24) continue; oreCount[idx]++;
      if (rot) oreDummy.position.set(-(o.y - FH / 2) * U, 0.02 + Math.sin(T * 1.2 + o.x) * 0.015, (o.x - FW / 2) * U); else oreDummy.position.set((o.x - FW / 2) * U, 0.02 + Math.sin(T * 1.2 + o.x) * 0.015, (o.y - FH / 2) * U);
      oreDummy.rotation.y = o.x; { const age = o.found == null ? 9 : w.t - o.found; oreDummy.scale.setScalar((0.7 + o.amt / 60) * (age < 0.5 ? 0.2 + 2.2 * age + 0.6 * Math.sin(age * 6.283) : 1)); } oreDummy.updateMatrix(); m.setMatrixAt(n, oreDummy.matrix); }
    for (let c = 0; c < 3; c++) for (let k2 = 0; k2 < 4; k2++) { const m = oreInst[c][k2]; m.count = oreCount[c * 4 + k2]; if (m.count) m.instanceMatrix.needsUpdate = true; }
    // -- pirates and turrets: every figure of a kind is one instance of one mesh (4 + 6 draws, however many there are)
    for (const pp of pirParts) { pp.mS.count = 0; pp.mL.count = 0; }
    const ps = new Set(w.pirates);
    for (const p of isBig ? NONE : w.pirates) {
      let g = pirMap.get(p); const pp0 = pos(p.x, p.y);
      if (!g) { g = { px: pp0.x, pz: pp0.z, ry: 0, arm: p.armour ? 1 : 0 }; pirMap.set(p, g); }
      const target = Math.hypot(p.x - d.x, p.y - d.y) < Math.hypot(p.x - BASE.x, p.y - BASE.y) - 10 ? d : BASE, tp = pos(target.x, target.y);
      g.px = smooth(g.px, pp0.x, dt, 16); g.pz = smooth(g.pz, pp0.z, dt, 16);
      const yaw = Math.atan2(-(tp.z - pp0.z), tp.x - pp0.x); g.ry = g.ry + wrap(yaw - g.ry) * (1 - Math.exp(-8 * dt));
      if (!view.dbg.enemies) continue;
      const part = pirParts[g.arm], n = part.mS.count; if (n >= 16) continue;
      instD.position.set(g.px, 0.55 + Math.sin(T * 3 + p.x) * 0.06, g.pz); instD.rotation.set(0, g.ry, Math.sin(T * 2 + p.y) * 0.05); instD.scale.setScalar(p.armour ? 1.15 : 1); instD.updateMatrix();
      instM.copy(instD.matrix).multiply(pirOff); part.mS.setMatrixAt(n, instM); part.mL.setMatrixAt(n, instM); part.mS.count = part.mL.count = n + 1;
    }
    for (const pp of pirParts) if (pp.mS.count) { pp.mS.instanceMatrix.needsUpdate = true; pp.mL.instanceMatrix.needsUpdate = true; }
    for (const p of pirMap.keys()) if (!ps.has(p)) pirMap.delete(p);
    for (const tv of turParts) { tv.base.count = tv.head.count = tv.lit.count = 0; }
    const ts = new Set(w.turrets);
    for (const t of w.turrets) {
      if (lookSolo && (lookSolo === 'all' || t !== lookSolo)) { if (!turMap.has(t)) turMap.set(t, { x: pos(t.x, t.y).x, z: pos(t.x, t.y).z, yaw: 0 }); continue; }
      let g = turMap.get(t); const tpz = pos(t.x, t.y); if (!g) { g = { x: tpz.x, z: tpz.z, yaw: 0 }; turMap.set(t, g); }
      const tg = t.fire ? t.fire : (w.pirates.length ? w.pirates.reduce((a, b) => (Math.hypot(a.x - t.x, a.y - t.y) < Math.hypot(b.x - t.x, b.y - t.y) ? a : b)) : null);
      if (tg) { const bb = pos(tg.x, tg.y), yaw = Math.atan2(-(bb.z - tpz.z), bb.x - tpz.x); g.yaw += wrap(yaw - g.yaw) * (1 - Math.exp(-10 * dt)); }
      const lvl = t.lvl > 1 ? 2 : t.up ? 1 : 0, tv = turParts[lvl], n = tv.base.count; if (n >= 8) continue;
      const es = lvl > 1 ? 1.35 : 1; instD.position.set(tpz.x, 0, tpz.z); instD.rotation.set(0, 0, 0); instD.scale.setScalar(es); instD.updateMatrix(); instM.copy(instD.matrix).multiply(turBaseOff); tv.base.setMatrixAt(n, instM);
      instD.position.set(tpz.x, lvl > 1 ? 1.1 : 0.3, tpz.z); instD.rotation.set(0, g.yaw, 0); instD.scale.setScalar(es); instD.updateMatrix(); instM.copy(instD.matrix).multiply(turHeadOff); tv.head.setMatrixAt(n, instM); tv.lit.setMatrixAt(n, instM);
      tv.base.count = tv.head.count = tv.lit.count = n + 1;
    }
    { let fi = 0; for (const t of w.turrets) { if (t.lvl > 1 && t.fire && Math.sin(T * 34) > -0.2) { const g = turMap.get(t); if (!g) continue; const cy = Math.cos(g.yaw), sy = -Math.sin(g.yaw); for (const sd of [-1, 1]) { const f = flashes[fi++]; if (!f) break; f.visible = true; f.position.set(g.x + cy * 2.1 + sy * 0.0 + Math.sin(g.yaw) * 0.3 * sd * -1 * -1, 1.28, g.z + sy * 2.1 + Math.cos(g.yaw) * 0.3 * sd); f.scale.setScalar(0.9 + Math.random() * 0.4); } } } for (; fi < flashes.length; fi++) flashes[fi].visible = false; }
    for (const tv of turParts) if (tv.base.count) { tv.base.instanceMatrix.needsUpdate = true; tv.head.instanceMatrix.needsUpdate = true; tv.lit.instanceMatrix.needsUpdate = true; }
    for (const t of turMap.keys()) if (!ts.has(t)) turMap.delete(t);
    // -- base
    const bp = pos(BASE.x, BASE.y); baseG.position.set(bp.x, 0.0, isBig ? bp.z : bp.z - 0.95); baseLight.position.set(bp.x, 1.2, bp.z + 1.2);
    // -- the bot
    const dp = pos(d.x, d.y);
    if (st.x == null) { st.x = dp.x; st.z = dp.z; }
    const px = st.x, pz = st.z; st.x = smooth(st.x, dp.x, dt, 14); st.z = smooth(st.z, dp.z, dt, 14);
    const mv = Math.hypot(st.x - px, st.z - pz) / Math.max(dt, 1e-3); st.speed = smooth(st.speed, mv, dt, 10);
    const moving = st.speed > 0.35;
    // what he is dealing with
    let target = null;
    if (act === 'MINE' || act === 'RICH') { let best = 1e9; for (const o of w.ore) { const q = Math.hypot(o.x - d.x, o.y - d.y); if (q < best) { best = q; target = o; } } if (best > 30) target = null; }
    else if (act === 'SHOOT' || (act === 'GUARD' && w.pirates.length)) { let best = 1e9; for (const p of w.pirates) { const q = Math.hypot(p.x - d.x, p.y - d.y); if (q < best) { best = q; target = p; } } }
    else if (act === 'SELL' || act === 'REPAIR' || act === 'FLEE' || act === 'BUILD' || act === 'UPGRADE') target = { x: BASE.x, y: BASE.y };
    const camAng = Math.atan2(-(cam.position.z - st.z), cam.position.x - st.x);
    let heading = st.yaw; const working = target && Math.hypot(target.x - d.x, target.y - d.y) < (act === 'SHOOT' || act === 'GUARD' ? 120 : 44);
    if (moving) heading = Math.atan2(-(st.z - pz), st.x - px); else if (working) { const tp = pos(target.x, target.y); heading = Math.atan2(-(tp.z - st.z), tp.x - st.x); }
    let wantYaw = heading + Math.max(-1.5, Math.min(1.5, wrap(camAng - heading))) * (working ? 0.85 : 0.8); if (P.face) wantYaw += wrap(camAng - wantYaw) * P.face;
    if (lookExtra && lookExtra.yaw != null && lookFn && lookExtra.kind !== 'drone') st.yaw += wrap(lookExtra.yaw - st.yaw) * (1 - Math.exp(-8 * dt)); else
    st.yaw = view.forceYaw != null ? view.forceYaw : st.yaw + wrap(wantYaw - st.yaw) * (1 - Math.exp(-7 * dt));
    st.mine = smooth(st.mine, (act === 'MINE' || act === 'RICH') && working && !moving ? 1 : 0, dt, 8);
    const R_ = bot.root; R_.position.set(st.x, 0.04, st.z); R_.position.x -= Math.cos(st.yaw) * 0.0; R_.rotation.y = st.yaw;
    st.ph += dt * (moving ? 11 : 0) * Math.min(1.4, 0.6 + st.speed * 0.25);
    const wob = moving ? 1 : 0.0; bot.body.rotation.z = smooth(bot.body.rotation.z, Math.sin(st.ph) * 0.09 * wob, dt, 18); bot.body.rotation.x = Math.sin(st.ph * 0.5) * 0.02 * wob;
    bot.body.position.y = (moving ? Math.abs(Math.sin(st.ph)) * 0.05 : Math.sin(T * 2) * 0.012) + 0.0 + st.mine * Math.sin(T * 38) * 0.01;
    bot.legs.forEach((l, i) => { const sgn = (i === 0 || i === 3) ? 1 : -1; l.rotation.z = moving ? Math.sin(st.ph) * 0.65 * sgn : smooth(l.rotation.z, 0, dt, 12); l.rotation.x = moving ? Math.cos(st.ph) * 0.18 * sgn : smooth(l.rotation.x, 0, dt, 12); });
    {   // the pose: squash, jump, lean, somersault about its middle; at the drill it leans in and works with its whole body
      const f = P.flip * 6.2832, cy = BOT.CY * BOT.S, g = bot.rig, wide = 1 / Math.sqrt(P.sy), dig = isOn() ? st.mine : 0; g.scale.set(wide, P.sy * (1 - dig * 0.035 * (1 + Math.sin(T * 11))), wide); g.rotation.set(P.roll, P.yaw, P.pitch + f - dig * (0.07 + 0.05 * Math.sin(T * 11))); g.position.set(Math.sin(f) * cy, P.y / 0.44 + cy - Math.cos(f) * cy, 0); bot.lampGlow.visible = P.lamp !== 0; }
    st.spin += dt * (P.lamp === 0 ? 0 : st.mine > 0.5 ? 16 : act === 'SHOOT' ? 5 : moving ? 2 : 0.6); bot.arm.rotation.x = st.spin; bot.arm.rotation.z = -0.05 - st.mine * 0.12;
    fitParts(w.bot);
    // -- the second drone: the same robot in orange, on its own route (bought for $900)
    if (w.drone2) {
      const d2 = w.drone2, q = pos(d2.x, d2.y);
      if (!bot2) { bot.setLids(0, 0.25, 0); bot.rig.position.set(0, 0, 0); bot.rig.rotation.set(0, 0, 0); bot.rig.scale.setScalar(1); bot2 = bot.root.clone(true);   // the clone keeps the lids as they were: cloned with open eyes it always looks awake
        bot2.traverse((o) => { if (o.material) { o.material = o.material.clone(); if (o.material.color) o.material.color.setHSL(0.07, 0.95, 0.72); } }); glow(0, 0.7, 0, 0xff9a40, 2.6, 0.4, bot2); 
      { const pairs = new Map(); const walk = (a, b) => { pairs.set(a, b); a.children.forEach((c, i) => walk(c, b.children[i])); }; walk(bot.root, bot2); eye2 = { ball: pairs.get(bot.ball), iris: pairs.get(bot.iris), pupil: pairs.get(bot.pupil) }; eye2.ball.material.color.setHex(0xffffff); eye2.iris.material.color.setHex(0x7fd4ff); eye2.pupil.material.color.setHex(0x000000); }   // the orange tint is for the body, not the eye   // the clone gets its own iris and pupil to move
      scene.add(bot2); st2.x = q.x; st2.z = q.z; }
      const px2 = st2.x, pz2 = st2.z; st2.x = smooth(st2.x, q.x, dt, 14); st2.z = smooth(st2.z, q.z, dt, 14);
      const mv2 = Math.hypot(st2.x - px2, st2.z - pz2) / Math.max(dt, 1e-3);
      if (!(mv2 > 0.35) && lookFn && lookFace === 'd2' && lk > 0.05) st2.yaw += wrap(-Math.PI / 2 - st2.yaw) * (1 - Math.exp(-8 * dt));
      if (mv2 > 0.35) { const h2 = Math.atan2(-(st2.z - pz2), st2.x - px2); st2.yaw += wrap(h2 - st2.yaw) * (1 - Math.exp(-7 * dt)); }
      bot2.scale.setScalar(bot.root.scale.x * 1.1); bot2.visible = true; bot2.position.set(st2.x, 0.04 + (mv2 > 0.35 ? Math.abs(Math.sin(T * 11)) * 0.05 : Math.sin(T * 2) * 0.012), st2.z); bot2.rotation.y = st2.yaw;
      { // the eye: straight ahead in play, at the camera during its look, big pupil, one blink (the pupil closes and opens) during the look
        const toCam = lookFn && lookFace === 'd2' && lk > 0.3; let tx = 1, ty = 0.05, tz = 0;
        if (toCam) { const ddx = cam.position.x - st2.x, ddz = cam.position.z - st2.z, c2 = Math.cos(-st2.yaw), s2 = Math.sin(-st2.yaw), lx = ddx * c2 + ddz * s2, lz = -ddx * s2 + ddz * c2, n = Math.hypot(lx, 1.5, lz) || 1; tx = Math.max(0.7, lx / n); ty = 1.5 / n * 0.5; tz = lz / n * 0.7; }
        tmpV.set(tx, ty, tz).normalize(); st2.look.lerp(tmpV, 1 - Math.exp(-9 * dt)); st2.look.normalize();
        st2.blinkT = toCam ? st2.blinkT + dt : 0; const bl = st2.blinkT > 0.35 && st2.blinkT < 0.55 ? 0.1 : 1;   // a blink 0.35 s into the look
        const bc2 = eye2.ball.position, ER2 = bot.ER;
        for (const m of [eye2.iris, eye2.pupil]) { m.position.copy(bc2).addScaledVector(st2.look, ER2 * m.userData.off); m.quaternion.setFromUnitVectors(Z_AXIS, st2.look); }
        eye2.pupil.scale.setScalar((toCam ? 1.0 : 0.8) * bl);
      }
      trT -= dt; if (trT <= 0) { trT = 0.07; trail.unshift({ x: st2.x, z: st2.z }); trail.length = Math.min(trail.length, trailS.length); }
      trailS.forEach((sp, i) => { const q2 = trail[i]; sp.visible = !!q2; if (q2) { sp.position.set(q2.x, 0.35, q2.z); sp.scale.setScalar(1.1 * (1 - i / trailS.length) + 0.15); sp.material.opacity = 0.75 * (1 - i / trailS.length); } });
    } else if (bot2) { bot2.visible = false; trailS.forEach((sp) => { sp.visible = false; }); }
    bot.setOre(Math.max(0, Math.min(10, Math.round(d.cargo * 10 / ((opts.cap || 10) + (w.bot && w.bot.cargo ? 14 : 0))))));
    // the face: mood = what he is doing and how he is
    const hurt = d.hull < 40, mood = view.forceMood || (act === 'FLEE' || hurt ? 'scared' : act === 'SHOOT' || act === 'GUARD' ? 'fierce' : act === 'IDLE' ? 'tired' : 'happy'), M = { happy: [0, 0.25, 0, 1], fierce: [0.35, 0, 0.5, 1], scared: [0, 0, 0, 0.4], tired: [0.55, 0, 0, 1] }[mood]; view.mood = mood;
    const own = P.lidU != null || P.lidL != null || P.pup != null; st.a = smooth(st.a, P.lidU ?? M[0], dt, own ? 34 : 12); st.c = smooth(st.c, P.lidL ?? (M[1] && isOn() ? M[1] + st.mine * 0.14 : M[1]), dt, own ? 34 : 12); st.tilt = smooth(st.tilt || 0, M[2], dt, 12); st.pup = smooth(st.pup, P.pup ?? M[3], dt, own ? 26 : 12);
    st.blink -= dt; if (st.blink < 0) { st.blinkT = 0.17; st.blink = 2.2 + Math.random() * 3.4; } st.blinkT = Math.max(0, st.blinkT - dt);
    const bl = st.blinkT > 0 ? Math.sin((1 - st.blinkT / 0.17) * Math.PI) : 0;
    bot.setLids(Math.min(1.15, st.a + bl * 1.1), st.c, st.tilt);
    const trem = mood === 'scared' ? Math.sin(T * 70) * 0.012 : 0; bot.eye.position.z = trem; bot.eye.position.y = mood === 'scared' ? Math.sin(T * 83) * 0.006 : 0;
    const lampCol = P.lamp === 0 ? 0x2a2a30 : mood === 'fierce' ? 0xff3a2a : 0xfffbe0; if (bot.lamp.material.color.getHex() !== lampCol) bot.lamp.material.color.setHex(lampCol);
    signs(mood, T, P, soul && soul.act, soul ? soul.time : 0);
    // where he looks: at the thing he works on, with a pull toward the camera
    const lookW = new THREE.Vector3(Math.cos(camAng), 0.1, -Math.sin(camAng)); if (target) { const tp = pos(target.x, target.y); lookW.lerp(new THREE.Vector3(tp.x - st.x, -0.1, tp.z - st.z).normalize(), 0.5); }
    const c = Math.cos(-st.yaw), s = Math.sin(-st.yaw); let lx = lookW.x * c + lookW.z * s, lz = -lookW.x * s + lookW.z * c; const L = new THREE.Vector3(Math.max(0.7, lx), lookW.y * 0.5, lz * 0.7).normalize(); if (P.gw) { L.lerp(tmpV.set(1, P.gy, P.gx), P.gw).normalize(); } st.look.lerp(L, 1 - Math.exp(-(P.gw ? 20 : 9) * dt));
    const bc = bot.ball.position, ER = bot.ER;
    for (const m of [bot.iris, bot.pupil]) { m.position.copy(bc).addScaledVector(st.look, ER * m.userData.off); m.quaternion.setFromUnitVectors(Z_AXIS, st.look); }
    bot.pupil.scale.set(st.pup, st.pup, st.pup * st.pup);
    // dust behind his feet while he walks
    st.dustT -= dt; if (moving && st.dustT <= 0) { st.dustT = 0.09; const dd = dust.find((x) => x.t > 0.6); if (dd) { dd.t = 0; dd.p.set(st.x - Math.cos(st.yaw) * 0.5, 0.12, st.z + Math.sin(st.yaw) * 0.5); dd.v.set(-Math.cos(st.yaw) * 0.25 + (Math.random() - 0.5) * 0.2, 0.3, Math.sin(st.yaw) * 0.25 + (Math.random() - 0.5) * 0.2); } }
    dust.forEach((dd, i) => { if (dd.t <= 0.6) { dd.t += dt; dd.p.addScaledVector(dd.v, dt); } const a = dd.t > 0.6 ? 0 : 0.55 * (1 - dd.t / 0.6); dustPos[i * 3] = dd.p.x; dustPos[i * 3 + 1] = dd.p.y; dustPos[i * 3 + 2] = dd.p.z; dustCol[i * 4] = 0.9; dustCol[i * 4 + 1] = 0.76; dustCol[i * 4 + 2] = 0.66; dustCol[i * 4 + 3] = a; });
    dustGeo.attributes.position.needsUpdate = true; dustGeo.attributes.color.needsUpdate = true;
    // sparks at the drill tip while mining
    sparks.visible = st.mine > 0.5; if (sparks.visible) { bot.tip.getWorldPosition(sparks.position); sparks.rotation.y += dt * 9; sparks.scale.setScalar((0.7 + Math.random() * 0.5) * (isBig ? 0.6 : 1)); }
    if (rot) follow.z += (Math.max(-3.2, Math.min(3.2, st.z * 0.6)) - follow.z) * (1 - Math.exp(-1.6 * dt)); else follow.x += (Math.max(-2.6, Math.min(2.6, st.x * 0.45)) - follow.x) * (1 - Math.exp(-1.6 * dt));
    blobs.visible = ql >= 2 || isBig;
    if (blobs.visible) {   // soft shadows: the bot, the pirates and the turrets
      let n = 0; const put = (x, z, sx, sz) => { if (n >= 64) return; blobD.position.set(x, 0.025, z); blobD.scale.set(sx, 1, sz); blobD.updateMatrix(); blobs.setMatrixAt(n++, blobD.matrix); };
      if (ql >= 2) { const hi = 1 - Math.min(0.6, P.y * 0.6); put(st.x, st.z, (isBig ? 1.15 : 2.1) * hi, (isBig ? 1 : 1.8) * hi); }
      if (isBig) big.shadows(put, w, ql >= 2);
      for (const g of pirMap.values()) put(g.px, g.pz, 1.15, 0.9);
      for (const g of turMap.values()) put(g.x, g.z, 1.0, 1.0);
      blobs.count = n; blobs.instanceMatrix.needsUpdate = true;
    }
    bigDt = dt;
    R.shadowMap.autoUpdate = !isBig; if (isBig) R.shadowMap.needsUpdate = shOdd = !shOdd;   // the big rock renews its shadows on every other frame
    if (isBig) { big.update(w, dt, T); const [fx2, fz2] = big.focus(), sx = Math.round(fx2 * 2) / 2, sz = Math.round(fz2 * 2) / 2; sun.position.set(sx - 4.5, 9, sz + 9); sun.target.position.set(sx, 0, sz); }
    if (lookFn || lk > 0) lookStep(dt); else if (isBig) frame(); else if (Math.abs(follow.x - fx0) + Math.abs(follow.z - fz0) > 0.004) { fx0 = follow.x; fz0 = follow.z; frame(); }
  };

  /* ---------- pictures of his own cast, for the rule cards ---------- */
  view.icons = function () {
    const size = 128, rt = new THREE.WebGLRenderTarget(size, size, { samples: 4 }), sc = new THREE.Scene(), c2 = new THREE.PerspectiveCamera(30, 1, 0.1, 50), out = {}, buf = new Uint8Array(size * size * 4), cv2 = document.createElement('canvas'); cv2.width = cv2.height = size;
    sc.add(new THREE.HemisphereLight(0xbfc8ff, 0x7a5a4a, 1.7)); const dl = new THREE.DirectionalLight(0xfff0d0, 2.6); dl.position.set(2, 3, 3); sc.add(dl);
    const shot = (obj, yaw, dist, lift = 0.3) => { const g = new THREE.Group(); g.add(obj); sc.add(g); const bb = new THREE.Box3().setFromObject(g), ctr = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()); obj.position.sub(ctr); g.rotation.y = yaw; const dd = Math.max(sz.x, sz.y, sz.z) * dist; c2.position.set(0, dd * lift, dd); c2.lookAt(0, 0, 0);
      const oc = R.getClearColor(new THREE.Color()), oa = R.getClearAlpha(); R.setClearColor(0x000000, 0); const ob = sc.background; sc.background = null; R.setRenderTarget(rt); R.clear(); R.render(sc, c2); R.setRenderTarget(null); R.setClearColor(oc, oa); sc.background = ob;
      R.readRenderTargetPixels(rt, 0, 0, size, size, buf); const id = new ImageData(new Uint8ClampedArray(buf), size, size), t = document.createElement('canvas'); t.width = t.height = size; t.getContext('2d').putImageData(id, 0, 0); const f = cv2.getContext('2d'); f.clearRect(0, 0, size, size); f.save(); f.translate(0, size); f.scale(1, -1); f.drawImage(t, 0, 0); f.restore(); sc.remove(g); return cv2.toDataURL(); };
    const botIcon = () => { const g = new THREE.Group(), body = bot.root.clone(true); body.scale.setScalar(1); body.position.set(0, 0, 0); body.rotation.y = 0; g.add(body); return g; };
    out.drone = shot(botIcon(), -0.55, 2.2, 0.25);
    { const [v, L] = pirateVox(false), g = mk([[v], [L, 'lit']], 0.1, 4); out.pirate = shot(g, 0.5, 2.0, 0.45); }
    { const [v, h, L] = turretVox(false), g = new THREE.Group(); g.add(solid(v, 0.09, 31)); const hm = solid(h, 0.09, 32); hm.position.set(0, 0.3, 0); g.add(hm, lit(L, 0.09, 33)); out.turret = shot(g, 0.6, 2.2, 0.4); }
    { const [v, L] = domeVox(), g = new THREE.Group(); g.add(solid(v, 0.12, 81), lit(L, 0.12, 82)); out.base = shot(g, 0.3, 2.0, 0.25); }
    if (big) Object.assign(out, big.icons(shot));
    { const g = new THREE.Group(); const mA = new THREE.Mesh(oreInst[2][0].geometry, oreInst[2][0].material), mB = new THREE.Mesh(oreInst[1][1].geometry, oreInst[1][1].material); mB.position.x = 0.35; g.add(mA, mB); out.rock = shot(g, 0.4, 2.2, 0.5); }
    rt.dispose(); return out;
  };
  view.stateText = () => ({ mood: view.mood, ore: bot.root ? 1 : 0 });
  view.warm = function () {   // first use of a model or shader would otherwise cost a long frame in the middle of a wave
    const tmpObjs = []; const add = (o) => { o.position.set(0, -50, 0); scene.add(o); tmpObjs.push(o); };
    for (const arm of [false, true]) { const [v, L] = pirateVox(arm); add(mk([[v], [L, 'lit']], 0.1, 4)); }
    for (const up of [0, 1, 2]) { const [v, h, L] = turretVox(up); const g = new THREE.Group(); g.add(solid(v, 0.09, 31), solid(h, 0.09, 32), lit(L, 0.09, 33)); add(g); }
    for (const sg of [signsRef.zzz, signsRef.bang, signsRef.drop]) if (sg) { sg.visible = true; sg.position.set(0, -50, 0); }
    const undo = big ? big.warm() : null, seen = smallOnly.map((m) => m.visible); for (const m of smallOnly) m.visible = true; R.compile(scene, cam); R.render(scene, cam); if (undo) undo(); smallOnly.forEach((m, i) => { m.visible = seen[i]; });
    for (const o of tmpObjs) scene.remove(o); for (const sg of [signsRef.zzz, signsRef.bang, signsRef.drop]) if (sg) sg.visible = false;
  };
  view.dbg = { enemies: true };   // measuring only: hide a group and read the frame time
  view.hide = function (what, on) {
    const vis = !on;
    if (what === 'terrain') scene.traverse((o) => { if (o.userData.grp === 'terrain') o.visible = vis; });
    else if (what === 'sprites') scene.traverse((o) => { if (o.isSprite) o.material.visible = vis; });
    else if (what === 'bot') bot.root.visible = vis;
    else if (what === 'enemies') view.dbg.enemies = vis;
    else if (what === 'lights') scene.traverse((o) => { if (o.isPointLight || o.isSpotLight) o.visible = vis; });
    else if (what === 'sky') planetG.visible = vis;
  };
  view.bot = bot; view.scene = scene; view.camera = cam; view.renderer = R;
  return view;
}
