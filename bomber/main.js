// Bakudan Bash: level 1 of a Bomberman-style game. core.js holds the rules, models.js the look, net.js the online part.
import * as THREE from 'three';
import {shake as camShake} from '../camkit/camkit.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { pass } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { makeGame, step, botInput, W, H, DT, FUSE, NAMES, ROUND, setRound, blastCells, castFor, MAPS, SPIRAL, warnCells, LOB } from './core.js';
import { COLORS, CSS, loadModels, make, hasModel } from './models.js';
import { createPunch } from '../core/punch/punch.js';
import { First, Hand } from '../core/first/first.js';
import { startAudio, sfx, toggleMusic, musicLabel, duck, sfxLabel, toggleSfx } from './audio.js';

const $ = (id) => document.getElementById(id);
let canvas = $('view'), menu = $('menu'), hud = $('hud'), banner = $('banner');
const KEY_NAME = ['tanuki', 'kitsune', 'neko', 'usagi'];
const WORLD = (x, y) => new THREE.Vector3(x - (W - 1) / 2, 0, y - (H - 1) / 2);

/* ---------------------------------------------------------------------------------------- renderer + scene */
// WebGPU first; with no adapter (an older browser, a locked-down GPU) three's WebGL 2 backend draws the same scene, and the menu says so.
const adapter = navigator.gpu ? await navigator.gpu.requestAdapter().catch(() => null) : null;
const makeRenderer = (force) => new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: force, powerPreference: 'high-performance' });
let renderer;   // the device can fail after an adapter was found: one more try on a fresh canvas with WebGL 2, then a plain message
try { renderer = makeRenderer(!adapter); await renderer.init(); } catch (e1) {
  try { const c2 = canvas.cloneNode(false); canvas.replaceWith(c2); canvas = c2; renderer = makeRenderer(true); await renderer.init(); } catch (e2) {
    const b = document.getElementById('boot'); if (b) b.textContent = 'This phone or browser cannot show Bakudan Bash (it needs WebGL 2). Try another browser or device.'; throw e2; } }
const BACKEND = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2';
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2b1840); scene.fog = new THREE.Fog(0x2b1840, 28, 60);
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 120);
const scenePass = pass(scene, camera), sceneColor = scenePass.getTextureNode('output');
const post = new THREE.PostProcessing(renderer); post.outputNode = sceneColor.add(bloom(sceneColor, BACKEND === 'WebGPU' ? 0.14 : 0.36, 0.3, BACKEND === 'WebGPU' ? 0.97 : 0.88));
let shake = 0;
const NEAR = 1.28, NEAR_UP = 1.46, shot = { k: 0, z: 0, x: 0, last: '' };   // held upright the board has room above and below: there it is the columns that roll by, and all the rows stay
function follow(dt) {   // see resize()
  const me = view?.players[cfg.online ? mySlot : 0], on = !!shot.near && mode === 'play' && !cfg.couch && !!me?.alive && view.winner === null, n = shot.near, wall = mode === 'play' && !!view?.players.some((p) => p.rim && !p.alive);
  document.body.classList.toggle('near', on); if (!shot.all || (!n && !wall && !shot.w)) return;
  const e = (s) => 1 - Math.exp(-dt / s), all = shot.all, z = on ? Math.max(Math.min(n.z0, n.z1), Math.min(Math.max(n.z0, n.z1), me.y - (H - 1) / 2 + 0.6)) : all.lz; shot.w = (shot.w || 0) + ((wall ? 1 : 0) - (shot.w || 0)) * e(0.4); if (shot.w < 0.001) shot.w = 0;
  shot.k += ((on ? 1 : 0) - shot.k) * e(0.35); shot.z += (z - shot.z) * e(0.3); if (shot.k < 0.001) { shot.k = 0; shot.z = z; }
  const fx = on ? Math.max(-n.x, Math.min(n.x, me.x - (W - 1) / 2)) : 0; shot.x += (fx - shot.x) * e(0.3);
  const d = all.d + ((n ? n.d : all.d) - all.d) * shot.k + (shot.rim.d - all.d) * shot.w, lz = all.lz + (shot.z - all.lz) * Math.min(1, shot.k * 1.02) + (shot.rim.lz - all.lz) * shot.w;
  const cx = shot.x * Math.min(1, shot.k * 1.02); camera.userData.base.set(cx, shot.sy * d, shot.cz * d + lz); camera.userData.look.set(cx, 0, lz);
}
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
  // stand as close as the board allows: all of it inside the screen below the HUD, centred in that space
  const upright = h > w * 1.2, pitch = THREE.MathUtils.degToRad(upright ? 78 : 67), sy = Math.sin(pitch), cz = Math.cos(pitch);   // held upright: look more from above, so the board uses the height
  const halfW = upright ? W / 2 - 0.8 : W / 2 - 0.45, edgeX = upright ? 0.995 : 0.985;   // and let the outer wall run off the sides
  const touch = matchMedia('(pointer:coarse)').matches, side = !upright && h <= 520, top = 1 - 2 * Math.min(0.3, (touch ? (h > w ? 178 : 30) : h <= 520 ? 30 : w > 1000 ? 82 : w >= 800 ? 158 : 205) / h), bot = touch && upright ? -1 + 2 * 196 / h : side ? -1 : -0.97;   // sideways: the player chips live in the side margins, so only the clock is reserved at the top; upright: the stick and the bomb sit entirely UNDER the board
  camera.updateProjectionMatrix();
  const v = new THREE.Vector3(), place = (d, lz) => {
    camera.position.set(0, sy * d, cz * d + lz); camera.lookAt(0, 0, lz); camera.updateMatrixWorld();
    let x = 0, y0 = 9, y1 = -9;
    for (const px of [-halfW, halfW]) for (const pz of [-H / 2, H / 2]) for (const py of [0, 0.85]) { v.set(px, py, pz).project(camera); x = Math.max(x, Math.abs(v.x)); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    return { x, y0, y1 };
  };
  let lo = 8, hi = 120, d = hi, lz = 0;
  for (let i = 0; i < 26; i++) {
    const m = (lo + hi) / 2; let zl = -12, zh = 12, r;
    for (let j = 0; j < 22; j++) { const z = (zl + zh) / 2; r = place(m, z); if (r.y0 + r.y1 > top + bot) zh = z; else zl = z; }
    if (r.x <= edgeX && r.y1 - r.y0 <= top - bot) { hi = d = m; lz = (zl + zh) / 2; } else lo = m;
  }
  { const r = place(d, lz); document.documentElement.style.setProperty('--bw', Math.round(r.x * w) + 'px'); document.documentElement.style.setProperty('--bh', Math.round((r.y1 - r.y0) / 2 * h) + 'px'); document.documentElement.style.setProperty('--bmid', Math.round((2 - r.y0 - r.y1) / 4 * h) + 'px'); window.__bbBoard = {w: r.x * w, h: (r.y1 - r.y0) / 2 * h, x0: w / 2 - r.x * w / 2, y0: (1 - r.y1) / 2 * h}; }   // how wide the board stands on the screen: the side margins (cards, how-to) are sized from it
  scene.fog.near = d + 8; scene.fog.far = d + 42;   // fog starts behind the board however far back the camera must stand
  // sideways on a phone a fighter was only about 25 px high: while you play, the camera stands closer and rolls up and down with you (all the columns stay in the picture). Knocked out, at the round's end and with two on one screen it shows the whole board.
  const all = { d, lz }, solve = (dd, want) => { let a = -12, b = 12; for (let j = 0; j < 22; j++) { const z = (a + b) / 2; if (want(place(dd, z))) b = z; else a = z; } return (a + b) / 2; }, nd = d / (side ? NEAR : NEAR_UP), room = (top - bot) / (top - bot - (side ? 100 / h : 0)), rd = side ? d * room : upright ? d * (W / 2 + 0.25) / halfW : d;   // rim: a little further off, so somebody on the far wall has their head in the picture
  Object.assign(shot, { sy, cz, all, side, rim: { d: rd, lz: solve(rd, (r) => (side ? r.y0 > bot : r.y0 + r.y1 > top + bot)) }, near: side ? { d: nd, z0: solve(nd, (r) => r.y1 > top), z1: solve(nd, (r) => r.y0 > bot), x: 0 } : upright && touch ? (() => { const c = solve(nd, (r) => r.y0 + r.y1 > top + bot); return { d: nd, z0: c, z1: c, x: Math.max(0, halfW - halfW / place(nd, c).x) }; })() : null });
  camera.userData.base = new THREE.Vector3(0, sy * d, cz * d + lz); camera.userData.look = new THREE.Vector3(0, 0, lz); shot.last = '';
}
addEventListener('resize', resize); resize();

scene.add(new THREE.HemisphereLight(0xffd9ee, 0x2a1a50, 0.9));
const sun = new THREE.DirectionalLight(0xfff0d8, 2.3); sun.position.set(-6, 14, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 10, bottom: -10, near: 1, far: 40 }); scene.add(sun);
const warm = new THREE.PointLight(0xff9a50, 26, 26); warm.position.set(0, 8, 2); scene.add(warm);

function tex(draw, w = 512, h = 512) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const floorTex = tex((g, w, h) => {
  const s = 64; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    g.fillStyle = (x + y) % 2 ? '#b9c98a' : '#a9bb7a'; g.fillRect(x * s, y * s, s, s);
    g.strokeStyle = 'rgba(70,90,40,.35)'; g.lineWidth = 1; for (let k = 0; k < s; k += 5) { g.beginPath(); g.moveTo(x * s, y * s + k); g.lineTo(x * s + s, y * s + k); g.stroke(); }
    g.strokeStyle = '#4a3a22'; g.lineWidth = 3; g.strokeRect(x * s + 1.5, y * s + 1.5, s - 3, s - 3);
  }
}, W * 64, H * 64);
{ const im = new Image();   // spring grass with fallen petals (art/SOURCES.txt), under the same squares and lines
  im.onload = () => {
    const g = floorTex.image.getContext('2d'), s = 64;
    for (let y = 0; y < H * s; y += 256) for (let x = 0; x < W * s; x += 256) g.drawImage(im, x, y, 256, 256);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!((x + y) % 2)) { g.fillStyle = 'rgba(40,70,10,.11)'; g.fillRect(x * s, y * s, s, s); }
      g.strokeStyle = 'rgba(74,58,34,.55)'; g.lineWidth = 2; g.strokeRect(x * s + 1, y * s + 1, s - 2, s - 2);
    }
    floorTex.needsUpdate = true;
  };
  im.src = new URL('./art/arena-floor.webp', import.meta.url).href; }
const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.95 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 48), new THREE.MeshStandardMaterial({ color: 0x20381f, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; scene.add(ground);
new THREE.TextureLoader().load(new URL('./art/outer-ground.webp', import.meta.url).href, (t) => {   // the garden floor round the board (art/SOURCES.txt); each map's ground colour tints it
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(17, 17); t.anisotropy = 8;
  ground.material.map = t; ground.material.needsUpdate = true; ground.material.color.set(theme.ground).multiplyScalar(2.6);
});
const wallMat = new THREE.MeshStandardMaterial({ map: tex((g, w, h) => { g.fillStyle = '#5a4a5e'; g.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#6a5a70' : '#4e4054'; g.fillRect(x * 64, y * 64 + 24, 62, 62); } }, 256, 256), roughness: 0.85 });
const capMat = new THREE.MeshStandardMaterial({ color: 0xc0302a, roughness: 0.4 });
const statics = new THREE.Group(); scene.add(statics);
function buildStatics() {   // the border walls stand ON the grid's solid edge tiles; two instanced draws for all of them
  if (statics.children.length || wallSet) return;
  const cells = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!x || !y || x === W - 1 || y === H - 1) cells.push([x, y]);
  if (hasModel('wall')) { wallSet = tileSet('wall', cells.length); wallSet.set(cells, () => 0); return; }
  const edge = cells.map(([x, y]) => WORLD(x, y));
  const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.7, 1), wallMat, edge.length), caps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.08, 0.62), capMat, edge.length), m = new THREE.Matrix4();
  edge.forEach((p, i) => { walls.setMatrixAt(i, m.makeTranslation(p.x, 0.35, p.z)); caps.setMatrixAt(i, m.makeTranslation(p.x, 0.74, p.z)); });
  walls.castShadow = walls.receiveShadow = caps.castShadow = true; walls.frustumCulled = caps.frustumCulled = false; statics.add(walls, caps);
}
const THEMES = [   // one look per map: sky, grass, floor tint, foliage, falling petals or snow
  { sky: 0x2b1840, ground: 0x20381f, floor: 0xffffff, tree: 0xffffff, petals: [0xff86b3, 0xffabc9] },
  { sky: 0x10282a, ground: 0x1c3a1c, floor: 0xcfe8b0, tree: 0xffffff, petals: [0xa6e06a, 0xd9f7a0] },
  { sky: 0x1b2442, ground: 0xaab9cf, floor: 0xd4e2f6, tree: 0xffffff, petals: [0xffffff, 0xdcecff] },
  { sky: 0x2a1208, ground: 0x3a2412, floor: 0xffd9a8, tree: 0xffb070, petals: [0xff9a3d, 0xffc46a] },
  { sky: 0x080c24, ground: 0x16203f, floor: 0xb9c4ea, tree: 0xb0a2ff, petals: [0xb9a8ff, 0xded4ff] },
  { sky: 0x2a0a04, ground: 0x2a1410, floor: 0xff9f7a, tree: 0xff6a3a, petals: [0xff5a14, 0xffb040] },   // Ember Foundry: ash-dark outside, hot floor, embers drifting
  { sky: 0x0a1626, ground: 0x13222f, floor: 0x9db4c8, tree: 0x6f8aa6, petals: [0x8cc4ff, 0xd8ecff] },   // Storm Pier: slate sea, cold floor, rain
];
let theme = THEMES[0];
const treeMats = new Set();
const groves = {};   // one set of trees per kind; the map decides which is showing
const tintTrees = () => { for (const m of treeMats) m.color.set(theme.tree); const kind = theme === THEMES[1] ? 'bamboo' : theme === THEMES[2] ? 'snow' : 'tree'; for (const k in groves) groves[k].visible = k === kind; };
function applyTheme(map) {
  theme = THEMES[map] || THEMES[0];
  scene.background.set(theme.sky); scene.fog.color.set(theme.sky); ground.material.color.set(theme.ground).multiplyScalar(ground.material.map ? 2.6 : 1); floor.material.color.set(theme.floor);
  tintTrees(); stormPier();
}
/* Storm Pier is a pier: sea, rain and wet boards (pier.js, core/gfx), fetched the first time that map is shown. ?pier=0: the old ground, to compare */
const gates = [], TREES = [[-11, -5], [11.5, -2], [-12, 5], [12, 7], [-7, -11], [8, -11]]; let pier = null, pierAsked = new URLSearchParams(location.search).get('pier') === '0';
function stormPier() {
  const on = theme === THEMES[6]; if (pier) return pier.show(on); if (!on || pierAsked) return; pierAsked = true;
  let store = null; try { store = localStorage; } catch { /* storage blocked */ }
  import('./pier.js').then((m) => { pier = m.makePier({ scene, W, H, floor, ground, gates, trees: TREES, store }); pier.show(theme === THEMES[6]); }).catch((e) => console.warn('Storm Pier keeps its plain ground:', e));
}
(function buildSet() {   // torii gates and cherry trees around the board
  // the cherry trees are a Tripo model (models/tree.glb), tinted per map
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  loader.load(new URL('./models/torii.glb', import.meta.url).href, (gltf) => {   // the gates behind the board, also from Tripo
    const box = new THREE.Box3().setFromObject(gltf.scene), size = box.getSize(new THREE.Vector3()), turn = size.z > size.x ? Math.PI / 2 : 0;
    gltf.scene.traverse((o) => { if (!o.isMesh) return; o.castShadow = true; const m = o.material; m.metalness = 0; m.metalnessMap = null; m.normalMap = null; });
    for (const [x, z, sc] of [[-12, -13, 1.3], [0, -17, 1.8], [13, -12, 1.2]]) {
      const t = gltf.scene.clone(), k = 5.3 * sc / size.y; t.scale.setScalar(k); t.position.set(x, -box.min.y * k, z); t.rotation.y = turn; scene.add(t); gates.push(t); if (pier?.group.visible) t.position.y += pier.gateDrop;
    }
  }, undefined, (e) => console.error('torii.glb', e));
  for (const [kind, file, tall] of [['tree', 'tree', 6.4], ['bamboo', 'tree-bamboo', 6.2], ['snow', 'tree-snow', 6.4]]) loader.load(new URL(`./models/${file}.glb`, import.meta.url).href, (gltf) => {
    const box = new THREE.Box3().setFromObject(gltf.scene), k = tall / (box.max.y - box.min.y), grove = groves[kind] = new THREE.Group();
    gltf.scene.traverse((o) => { if (!o.isMesh) return; o.castShadow = true; const m = o.material; m.metalness = 0; m.metalnessMap = null; m.normalMap = null; if (kind === 'tree') treeMats.add(m); });
    TREES.forEach(([x, z], i) => {
      const t = gltf.scene.clone(); t.scale.setScalar(k * (0.9 + (i % 3) * 0.12)); t.position.set(x, -box.min.y * k, z); t.rotation.y = i * 2.1; grove.add(t);
    });
    scene.add(grove); tintTrees();
  }, undefined, (e) => console.error(file + '.glb', e));
})();

/* ---------------------------------------------------------------------------------------- particles */
const dotTex = tex((g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, '#fff'); r.addColorStop(0.4, '#fffa'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, w, h); }, 64, 64);
const GLOW = BACKEND === 'WebGPU' ? 0.3 : 1;   // WebGPU adds light in linear space: the same additive fire reads far brighter there
const petalTex = tex((g, w, h) => {   // one petal: a notched teardrop
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(32, 60); g.bezierCurveTo(2, 40, 6, 6, 25, 6); g.lineTo(32, 16); g.lineTo(39, 6); g.bezierCurveTo(58, 6, 62, 40, 32, 60); g.fill();
}, 64, 64);
class Particles {   // instanced quads turned to the camera (WebGPU draws a point as one pixel; SpriteNodeMaterial ignores an instance's position)
  constructor(n, blending, size, map = dotTex) {
    this.spin = map === petalTex; this.q = new THREE.Quaternion(); this.z = new THREE.Vector3(0, 0, 1);
    this.n = n; this.size = size; this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n); this.grav = new Float32Array(n); this.i = 0;
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending, opacity: blending === THREE.AdditiveBlending ? GLOW : 1 }), n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.m = new THREE.Matrix4(); this.c = new THREE.Color(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(); scene.add(this.mesh);
    for (let k = 0; k < n; k++) { this.pos[k * 3 + 1] = -99; this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(k, this.m); this.mesh.setColorAt(k, this.c); }
  }
  emit(x, y, z, vx, vy, vz, life, c, grav = 6) { const k = this.i++ % this.n; this.pos.set([x, y, z], k * 3); this.vel.set([vx, vy, vz], k * 3); this.col.set([(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255], k * 3); this.life[k] = this.max[k] = life; this.grav[k] = grav; this.dirtyC = true; }
  update(dt) {
    for (let k = 0; k < this.n; k++) {
      if (this.life[k] <= 0) { if (this.pos[k * 3 + 1] !== -99) { this.pos[k * 3 + 1] = -99; this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(k, this.m); } continue; } this.life[k] -= dt;
      this.vel[k * 3 + 1] -= this.grav[k] * dt; for (let a = 0; a < 3; a++) this.pos[k * 3 + a] += this.vel[k * 3 + a] * dt;
      if (this.pos[k * 3 + 1] < 0.02 && this.grav[k] > 0.5) { this.pos[k * 3 + 1] = 0.02; this.vel[k * 3 + 1] *= -0.3; this.vel[k * 3] *= 0.8; this.vel[k * 3 + 2] *= 0.8; }
      const f = Math.min(1, Math.max(0, this.life[k] / this.max[k] * 2.2)), sz = this.size * 2.4 * (0.3 + 0.7 * f);   // shrink as it dies
      this.m.compose(this.p.fromArray(this.pos, k * 3), this.spin ? this.q.setFromAxisAngle(this.z, this.life[k] * (k % 2 ? 2.2 : -1.7) + k).premultiply(camera.quaternion) : camera.quaternion, this.s.setScalar(sz)); this.mesh.setMatrixAt(k, this.m);
      if (this.dirtyC) this.mesh.setColorAt(k, this.c.setRGB(this.col[k * 3], this.col[k * 3 + 1], this.col[k * 3 + 2]));
    }
    this.dirtyC = false; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
const fuseSparks = new Particles(240, THREE.NormalBlending, 0.05), sparks = new Particles(1400, THREE.AdditiveBlending, 0.34), debris = new Particles(500, THREE.NormalBlending, 0.22), petals = new Particles(90, THREE.NormalBlending, 0.13, petalTex), snow = new Particles(160, THREE.NormalBlending, 0.075);
function petalTick(dt) {   // they fall beside and behind the board, never over the tiles you are reading
  const side = Math.random() < 0.7, sx = Math.random() < 0.5 ? -1 : 1;
  const snowing = theme === THEMES[2];   // Snow Shrine gets round flakes, the others get petals
  if (Math.random() < dt * (snowing ? 26 : 14)) (snowing ? snow : petals).emit(side ? sx * (9 + Math.random() * 6) : (Math.random() - 0.5) * 30, 5 + Math.random() * 3, side ? (Math.random() - 0.6) * 18 : -9 - Math.random() * 6, (Math.random() - 0.5) * 0.3, -0.5 - Math.random() * 0.4, (Math.random() - 0.5) * 0.4, 12, theme.petals[Math.random() < 0.5 ? 0 : 1], 0.05); }
/* the baked effects from the purchased packs (vfx/lib); until they arrive, or if they never do, the plain sparks stand in */
let fx = null;
import('../vfx/lib/fx.js').then((m) => m.loadFx(THREE, scene, ['fire', 'impact', 'reward'])).then((x) => { fx = x; flameMats.forEach((m, i) => { m.opacity *= [0.55, 0.3, 0.08][i]; }); /* the fireballs carry the blast now; the old glow only tints under them */ }).catch((e) => console.warn('effects', e));
const fxAt = (name, x, y, z, scale, gain = 1) => { if (fx && safe < 2 && !window.__bbNoDraw) fx.play(name, { position: new THREE.Vector3(x, y, z), scale, gain }); };
function boomFx(x, z) { playSheet('explosion', x, 0.95, z, 3.4, 0.62); fxAt('explosion', x, 0.6, z, 1.15, 0.45); for (let i = 0; i < (fx ? 14 : 40); i++) { const a = Math.random() * 6.283, s = 2 + Math.random() * 5; sparks.emit(x, 0.4, z, Math.cos(a) * s, 2 + Math.random() * 4, Math.sin(a) * s, 0.5 + Math.random() * 0.5, [0xfff2b0, 0xffb040, 0xff6020][i % 3], 9); } shake = Math.min(0.75, shake + 0.35 * (1 - shake)); ringAt(x, z, 0xffb347, false); scorchAt(x, z); for (let i = 0; i < 12; i++) debris.emit(x + (Math.random() - 0.5) * 0.5, 0.4, z + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 7, 3 + Math.random() * 5, (Math.random() - 0.5) * 7, 1.2, [0x3a2a22, 0x6a5040, 0x8a7060][i % 3], 10); }   /* a chain of bangs builds up; it does not slam to the limit */
function crateFx(x, z) { for (let i = 0; i < 16; i++) debris.emit(x + (Math.random() - 0.5) * 0.6, 0.5, z + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 5, 2 + Math.random() * 4, (Math.random() - 0.5) * 5, 1.1, [0xb8803c, 0x8a5a24, 0xd8483c][i % 3], 12); }
function puff(x, z, c) {   // coloured flecks, no glow: additive ones stacked into a white cloud that hid whoever was standing there
  for (let i = 0; i < 14; i++) { const a = Math.random() * 6.283; debris.emit(x, 0.6, z, Math.cos(a) * 3, 1.5 + Math.random() * 3.5, Math.sin(a) * 3, 0.8, c, 9); }
}

/* ---------------------------------------------------------------------------------------- dynamic objects */
// three's renderer keeps a RenderObject for every mesh it has drawn (and with it the mesh, its skeleton, its bones) until that mesh's MATERIAL is disposed. A figure that is only
// scene.remove()d therefore stays in memory for good: this leaked about 1 MB a minute over matches (B149). So what comes and goes is either reused (bombs, charms: pools)
// or owns its materials and gives them back (the fighters' rings, names, shields: release). The shadow pass keeps its RenderObjects even then (one shared override material that is
// never disposed), so the fighters' models are reused round after round too, not made anew. Shared geometry and shared materials are never disposed.
const pooled = new Map(), pTake = (key, build) => { const a = pooled.get(key); return (a && a.pop()) || build(); }, pGive = (key, o) => { let a = pooled.get(key); if (!a) pooled.set(key, a = []); a.push(o); };
const release = (root) => root.traverse((o) => { if (o.userData.ownMat && o.material) o.material.dispose(); if (o.userData.ownMap && o.material && o.material.map) o.material.map.dispose(); if (o.userData.ownGeo && o.geometry) o.geometry.dispose(); if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); });
const dyn = { crates: new Map(), stones: new Map(), bombs: new Map(), flames: new Map(), items: new Map(), players: [] };
let crateSet = null, pillarSet = null, stoneSet = null, wallSet = null;
// an explosion cell is three additive shells (red rim, orange body, white-hot core) and a flash on the floor
const fire = (color, opacity) => new THREE.MeshBasicMaterial({ color, opacity: opacity * GLOW, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
const flameGeo = new THREE.IcosahedronGeometry(0.5, 2), flashGeo = new THREE.PlaneGeometry(0.96, 0.96);
const flameMats = [fire(0xd8200c, 0.42), fire(0xff8a18, 0.6), fire(BACKEND === 'WebGPU' ? 0xff9a20 : 0xfff4c0, 0.8)];
const ringGeo = new THREE.RingGeometry(0.38, 0.48, 28);
function nameSprite(txt, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.font = '900 34px Chakra Petch,sans-serif'; g.textAlign = 'center'; g.lineWidth = 7; g.strokeStyle = '#1a0f24'; g.strokeText(txt, 128, 44); g.fillStyle = color; g.fillText(txt, 128, 44);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); s.scale.set(1.2, 0.3, 1); s.renderOrder = 10; s.userData.text = txt; return s;
}
// An instanced mesh here always keeps its full count and parks unused slots at size 0: r175 compiles the count in on first draw.
const PARKED = new THREE.Matrix4().makeScale(0, 0, 0);
// Crates and lanterns: one instanced draw per mesh of the model, however many tiles hold one.
function tileSet(key, max) {
  const t = make(key).obj; t.updateMatrixWorld(true);
  const parts = [], tile = new THREE.Matrix4(), rot = new THREE.Matrix4(), out = new THREE.Matrix4();
  t.traverse((o) => { if (!o.isMesh) return; const im = new THREE.InstancedMesh(o.geometry, o.material, max); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; for (let i = 0; i < max; i++) im.setMatrixAt(i, PARKED); scene.add(im); parts.push({ im, local: o.matrixWorld.clone() }); });
  return {
    set(cells, turn) {
      cells.forEach(([x, y, up = 0], i) => { const p = WORLD(x, y); tile.makeTranslation(p.x, up, p.z).multiply(rot.makeRotationY(turn(x, y))); for (const q of parts) q.im.setMatrixAt(i, out.multiplyMatrices(tile, q.local)); });
      for (const q of parts) { for (let i = cells.length; i < max; i++) q.im.setMatrixAt(i, PARKED); q.im.instanceMatrix.needsUpdate = true; }
    },
  };
}
/* drawn over the props: the camera is tilted, and a crate or lantern in front of a tile would otherwise hide that it is about to explode */
const warnTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.beginPath(); x.roundRect(4, 4, 56, 56, 12); x.fillStyle = 'rgba(255,255,255,.3)'; x.fill(); x.lineWidth = 6; x.strokeStyle = '#fff'; x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const warn = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.92, 0.92).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff2414, map: warnTex, transparent: true, opacity: 0.6, depthWrite: false, depthTest: false }), W * H);
warn.renderOrder = 6;
warn.frustumCulled = false; for (let i = 0; i < W * H; i++) warn.setMatrixAt(i, PARKED); scene.add(warn);
const warnM = new THREE.Matrix4();
let lastDanger = new Set();   // the tiles marked red this frame (names keep off them)
function drawWarn(v, now) {
  const seen = new Set(); lastDanger = seen;
  for (const b of v.bombs) if (b.range) for (const [x, y] of blastCells(v.grid, b)) seen.add(y * W + x);
  for (const f of v.flames) seen.add(f.y * W + f.x);   // and the tiles that are on fire right now
  if (v.winner === null && (v.t || 0) > ROUND - 1.5) {   // and where the next sudden-death stones will land
    let n = 0; for (const [x, y] of SPIRAL) { if (v.grid[y][x] === 3 || v.grid[y][x] === 1) continue; seen.add(y * W + x); if (++n === 3) break; }
  }
  let i = 0; for (const k of seen) { const p = WORLD(k % W, Math.floor(k / W)); warn.setMatrixAt(i++, warnM.makeTranslation(p.x, 0.03, p.z)); }
  for (let j = i; j < W * H; j++) warn.setMatrixAt(j, PARKED);
  warn.visible = i > 0; warn.instanceMatrix.needsUpdate = true; warn.material.opacity = 0.5 + Math.sin(now * 7) * 0.15;
}
/* hazards: vents are drawn on the floor all round, a warned tile glows amber (vents) or electric blue (storm), faster as it nears */
const hazWarn = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.92, 0.92).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, map: warnTex, transparent: true, opacity: 0.85, depthWrite: false, depthTest: false }), W * H);
hazWarn.renderOrder = 7; hazWarn.frustumCulled = false; for (let i = 0; i < W * H; i++) hazWarn.setMatrixAt(i, PARKED); hazWarn.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(W * H * 3), 3); scene.add(hazWarn);
const ventGroup = new THREE.Group(); scene.add(ventGroup);
function buildVents(map) {
  while (ventGroup.children.length) { const c = ventGroup.children.pop(); c.geometry?.dispose(); }
  for (const [x, y] of MAPS[map]?.vents || []) {
    const p = WORLD(x, y), grate = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.44, 0.06, 22), new THREE.MeshStandardMaterial({ color: 0x1b0d08, roughness: 0.8, metalness: 0.5 }));
    const glow = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.34, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.8, depthWrite: false }));
    grate.position.set(p.x, 0.03, p.z); glow.position.set(p.x, 0.075, p.z); glow.userData.vent = true; ventGroup.add(grate, glow);
  }
}
const hazCol = new THREE.Color();
function drawHaz(v, now) {
  let i = 0, ember = 0;
  for (const w of v.warns || []) { const k = Math.max(0, w.t) / 1.25, pulse = 0.55 + 0.45 * Math.sin(now * (8 + (1 - k) * 22)); hazCol.set(MAPS[v.map]?.hazard === 'storm' ? 0x6ad0ff : 0xffa21a).multiplyScalar(0.55 + pulse * 0.9); ember = Math.max(ember, 1 - k);
    for (const [x, y] of warnCells(v, w)) { const p = WORLD(x, y); hazWarn.setMatrixAt(i, warnM.makeTranslation(p.x, 0.05, p.z)); hazWarn.setColorAt(i, hazCol); i++; } }
  for (let j = i; j < W * H; j++) hazWarn.setMatrixAt(j, PARKED);
  hazWarn.visible = i > 0; hazWarn.instanceMatrix.needsUpdate = true; if (hazWarn.instanceColor) hazWarn.instanceColor.needsUpdate = true;
  for (const c of ventGroup.children) if (c.userData.vent) { c.material.opacity = 0.35 + ember * 0.65 + Math.sin(now * 5) * 0.08; c.material.color.setHex(ember > 0.5 ? 0xffe27a : 0xff6a14); }
}
/* painted fire: sprite sheets made with SDXL (art/vfx-*.webp, black background, drawn additively), played frame by frame on billboards */
const texL = new THREE.TextureLoader();
const SHEET = { explosion: { f: 'vfx-explosion', c: 4, r: 2 }, flame: { f: 'vfx-flame', c: 3, r: 2 }, fuse: { f: 'vfx-fuse', c: 4, r: 1 } };
for (const k in SHEET) { const t = texL.load(`art/${SHEET[k].f}.webp`); t.colorSpace = THREE.SRGBColorSpace; SHEET[k].tex = t; }
function frameSprite(k, size, y = 0) {
  const sh = SHEET[k];
  if (!sh.tex.image) { const none = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, opacity: 0, depthWrite: false })); none.userData.set = () => {}; none.position.y = y; return none; }   // the sheet has not arrived yet (slow net, first bomb): no effect this time, never a clone of an empty picture
  const map = sh.tex.clone(); map.needsUpdate = true; map.repeat.set(1 / sh.c, 1 / sh.r); map.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 1 })); spr.scale.set(size, size, 1); spr.position.y = y; spr.renderOrder = 8;
  spr.userData.set = (i) => { i = Math.max(0, Math.min(sh.c * sh.r - 1, Math.floor(i))); map.offset.set((i % sh.c) / sh.c, 1 - (Math.floor(i / sh.c) + 1) / sh.r); };
  spr.userData.set(0); return spr;
}
const anims = [];   // one-shot sheets: the blast fireball
function playSheet(k, x, y, z, size, life) { const s = frameSprite(k, size, 0); s.position.set(x, y, z); scene.add(s); anims.push({ s, k, t: 0, life, size }); }
/* chain juice: a shockwave ring and a scorch mark per blast, a white flash and a hit-stop when bombs set each other off */
const rings = [], scorch = [], bolts = [];
const ringMesh = new THREE.RingGeometry(0.55, 0.7, 40).rotateX(-Math.PI / 2), scorchMesh = new THREE.CircleGeometry(0.5, 20).rotateX(-Math.PI / 2), boltGeo = new THREE.CylinderGeometry(0.16, 0.34, 14, 8);
function ringAt(x, z, col, big) { const m = new THREE.Mesh(ringMesh, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(x, 0.12, z); scene.add(m); rings.push({ m, t: 0, big }); }
function scorchAt(x, z) { if (scorch.length > 70) { const o = scorch.shift(); scene.remove(o.m); o.m.material.dispose(); } const m = new THREE.Mesh(scorchMesh, new THREE.MeshBasicMaterial({ color: 0x050302, transparent: true, opacity: 0.55, depthWrite: false })); m.position.set(x, 0.02, z); m.scale.setScalar(0.8 + Math.random() * 0.35); scene.add(m); scorch.push({ m, t: 0 }); }
function boltAt(x, z) { const m = new THREE.Mesh(boltGeo, new THREE.MeshBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(x, 7, z); scene.add(m); bolts.push({ m, t: 0 }); }
function juiceTick(dt) {
  for (let i = anims.length - 1; i >= 0; i--) { const a = anims[i]; a.t += dt; const u = a.t / a.life, n = SHEET[a.k].c * SHEET[a.k].r; a.s.userData.set(u * n); a.s.scale.setScalar(a.size * (0.75 + 0.45 * Math.min(1, u * 1.6))); a.s.material.opacity = Math.min(1, (1 - u) * 2.2); if (u >= 1) { scene.remove(a.s); a.s.material.map.dispose(); a.s.material.dispose(); anims.splice(i, 1); } }
  for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.t += dt; const k = r.t / 0.42; r.m.scale.setScalar(0.4 + k * (r.big ? 5.2 : 3.2)); r.m.material.opacity = 0.9 * (1 - k); if (k >= 1) { scene.remove(r.m); r.m.material.dispose(); rings.splice(i, 1); } }
  for (let i = scorch.length - 1; i >= 0; i--) { const s = scorch[i]; s.t += dt; if (s.t > 5) s.m.material.opacity = Math.max(0, 0.55 - (s.t - 5) * 0.2); if (s.t > 7.6) { scene.remove(s.m); s.m.material.dispose(); scorch.splice(i, 1); } }
  for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; b.t += dt; b.m.material.opacity = Math.max(0, 1 - b.t / 0.22); b.m.scale.x = b.m.scale.z = 1 + b.t * 3; if (b.t > 0.22) { scene.remove(b.m); b.m.material.dispose(); bolts.splice(i, 1); } }
  flashA = Math.max(0, flashA - dt * 4.5); $('bflash').style.opacity = flashA;
}
let flashA = 0, chainN = 0, chainMine = false, chainT = 0, hitHold = 0;
const flash = (a, col = '#fff') => { flashA = Math.max(flashA, a); $('bflash').style.background = col; };
// The name of a charm, popping up over whoever just took it.
const CHARM = { bomb: ['爆 +1 Bomb', '#ff8a5a'], fire: ['炎 Longer flame', '#ffb23c'], speed: ['速 Speed up', '#5ad6ff'], kick: ['蹴 Kick bombs', '#b9adff'], shield: ['守 Shield', '#ffe08a'], megafire: ['極 MEGA FLAME', '#ff5a7a'] };
const nameV = new THREE.Vector3();
const pops = [], charmTex = {}, popV = new THREE.Vector3(), popV2 = new THREE.Vector3(), popR = new THREE.Vector3();
function popCharm(id, type) { const c = CHARM[type]; if (!c || (!humans().includes(id) && !(cfg.online && id === mySlot) && mode === 'play')) return; popWord(id, type, c); }   // what a CPU took is seen on its card: words are for people
function popWord(id, type, c) {   // one word over a fighter at a time: the new one takes the old one's place
  const d = dyn.players[id]; if (!d) return; for (const q of pops) if (q.d === d) q.t = 9;
  charmTex[type] ??= tex((g, w, h) => { g.font = '900 54px Chakra Petch,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = '#1a0f24'; g.strokeText(c[0], w / 2, h / 2, w - 16); g.fillStyle = c[1]; g.fillText(c[0], w / 2, h / 2, w - 16); }, 512, 96);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: charmTex[type], transparent: true, depthTest: false })); s.renderOrder = 11; scene.add(s); pops.push({ s, d, t: 0 }); d.wordUntil = performance.now() + 1400;
}
window.__bbTest = { rim: () => ({ rings: aimRings.map((r) => r.visible), flying: lobObj.size }), kill0: () => { g.players[0].alive = false; g.players[0].dead = g.t; }, feed: (t) => feedLine(t, '#fff'), popCharm: (i, t) => popCharm(i, t), dyn: () => dyn, pops, camera, THREE };   // (test hook: the checks drop a charm name at the board's edge and measure it)
function popTick(dt) {
  for (let i = pops.length - 1; i >= 0; i--) {
    const q = pops[i]; q.t += dt;
    if (q.t > 1.4 || !dyn.players.includes(q.d)) { scene.remove(q.s); q.s.material.dispose(); pops.splice(i, 1); continue; }
    const k = 1 - (1 - Math.min(1, q.t / 0.25)) ** 3, p = q.d.root.position;
    q.s.position.set(p.x, 2.5 + q.t * 0.7, p.z);
    popV.copy(q.s.position).project(camera); popR.set(1, 0, 0).applyQuaternion(camera.quaternion); popV2.copy(q.s.position).add(popR).project(camera);
    const ppu = Math.abs(popV2.x - popV.x) * innerWidth / 2 || 20, pw = Math.min(9, Math.max(3.4, 150 / ppu));   // wide enough that the name is at least about 15 px high on this screen (B10)
    q.s.scale.set(pw * k, pw * 0.188 * k, 1); q.s.material.opacity = Math.min(1, (1.4 - q.t) * 2.5);
    { // the name never runs off the side of the screen: shift it back along the camera's right
      popV.copy(q.s.position).project(camera); const nx = popV.x; popR.set(1, 0, 0).applyQuaternion(camera.quaternion).multiplyScalar(pw / 2 * k); popV2.copy(q.s.position).add(popR).project(camera);
      const hw = Math.abs(popV2.x - nx) || 0.1, over = Math.abs(nx) + hw - 0.97; if (over > 0) { const sgn = Math.sign(nx), shift = over / hw * (pw / 2) * k; popR.set(1, 0, 0).applyQuaternion(camera.quaternion).multiplyScalar(-sgn * shift); q.s.position.add(popR); }
      { popV.copy(q.s.position).project(camera); const sx = (popV.x + 1) / 2 * innerWidth, sy = (1 - popV.y) / 2 * innerHeight, hh = pw * 0.188 * k * ppu / 2, hw2 = pw * k * ppu / 2;
        q.tab ??= [...document.body.querySelectorAll('*')].map((e) => ({ e, r: e.getBoundingClientRect() })).filter(({ e, r }) => r.top < 70 && r.width > 14 && r.width < 80 && r.height < 80 && !['pauseBtn', 'kofeed'].includes(e.id) && e.id !== 'hud' && getComputedStyle(e).position === 'fixed' && !e.closest('#hud,#menu,#touch'))[0]?.r || false;   /* the lobby's back tab sits at the top: the name never covers it */
        const t = q.tab; if (t && sx + hw2 > t.left - 4 && sx - hw2 < t.right + 4 && sy - hh < t.bottom + 4) { popR.set(0, 1, 0).applyQuaternion(camera.quaternion).multiplyScalar(-(t.bottom + 6 + hh - sy) / ppu); q.s.position.add(popR); } }
    }
  }
}
function clearDyn() {
  for (const o of dyn.flames.values()) { scene.remove(o); o.userData.flash.material.dispose(); o.userData.tongue.material.map.dispose(); o.userData.tongue.material.dispose(); } dyn.flames.clear();
  for (const o of dyn.items.values()) { scene.remove(o); pGive(o.userData.key, o); } dyn.items.clear();
  for (const o of dyn.bombs.values()) { scene.remove(o.obj); pGive('bomb', o); } dyn.bombs.clear();
  for (const p of dyn.players) { scene.remove(p.root); p.root.remove(p.m.obj); release(p.root); for (const l of p.limbs) l.b.quaternion.copy(l.rest); const o = p.m.obj; o.visible = true; o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.position.set(0, 0, 0); if (p.m.walk) { p.m.walk.paused = true; p.m.walk.time = 0; } pGive('m_' + p.key, p.m); } dyn.players = []; dyn.crates.clear(); dyn.stones.clear(); stoneSet?.set([], () => 0); warn.visible = false; crateSet?.set([], () => 0); pillarSet?.set([], () => 0);
}
const BODY = 2.1;   // how big a fighter stands on its tile
function buildLevel(v) {
  clearDyn(); buildStatics(); applyTheme(v.map || 0); buildVents(v.map || 0);
  crateSet ??= tileSet('crate', W * H); pillarSet ??= tileSet('pillar', W * H); stoneSet ??= tileSet('pillar', W * H);
  const stonework = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (v.grid[y][x] === 1) stonework.push([x, y]);
  pillarSet.set(stonework, () => 0);
  for (let i = 0; i < 4; i++) {
    const key = KEY_NAME[cast[i]], m = pTake('m_' + key, () => make(key)), root = new THREE.Group(); root.add(m.obj); root.scale.setScalar(BODY);
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: teamed(v) ? TEAM_COLOR[v.teams[i]] : COLORS[cast[i]], transparent: true, opacity: 0.9, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; ring.scale.setScalar(1.75 / BODY); ring.userData.ownMat = true; root.add(ring);
    // the same ring again, faint and drawn through everything, so a fighter behind a lantern or a crate is never lost
    const ghost = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: ring.material.color, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthTest: false, depthWrite: false })); ghost.rotation.x = -Math.PI / 2; ghost.position.y = 0.035; ghost.renderOrder = 9; ghost.userData.ownMat = true; root.add(ghost);
    const me = cfg.online ? mySlot : 0, mate = teamed(v) && i !== me && v.teams[i] === v.teams[me];
    const label = nameSprite(mate ? `★ ${NAMES[cast[i]]}` : NAMES[cast[i]], CSS[cast[i]]); label.position.set(0, 1.78, -0.62); label.scale.set(0.9, 0.225, 1); label.userData.ownMat = label.userData.ownMap = true; root.add(label);
    const shield = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.035, 8, 36).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.95, depthWrite: false })); shield.position.y = 0.4;   /* a gold band round the fighter: the old cream bubble hid who was in it */ shield.visible = false; shield.userData.ownMat = shield.userData.ownGeo = true; root.add(shield);
    const you = i === me ? nameSprite('▲ YOU', '#ffd166') : null; if (you) { you.userData.ownMat = you.userData.ownMap = true; root.add(you); }
    const limbs = [];   /* the fighters are rigged: legs (and arms, except the tanuki, whose bomb is part of its hand) swing as they walk */
    m.obj.traverse((o) => { if (!o.isBone) return; const n = o.name.replace(/^mixamorig:?/i, ''), k = { LeftUpLeg: 0.75, RightUpLeg: -0.75, LeftArm: -0.5, RightArm: 0.5 }[n]; if (k && !(cast[i] === 0 && /Arm/.test(n))) limbs.push({ b: o, k, rest: o.quaternion.clone() }); });
    scene.add(root); dyn.players.push({ root, m, key, ring, ghost, label, you, shield, limbs, stride: 0, ko: 0, dx: v.players[i].x, dy: v.players[i].y, face: 0, bob: Math.random() * 6, alive: true });
    m.obj.traverse((o) => { if (o.name === 'band' && o.material) { if (!o.userData.bandOwn) { o.material = o.material.clone(); o.userData.bandOwn = true; } o.material.color.setHex(COLORS[cast[i]]); } });   // one material of its own per model, repainted each round
  }
}
const swingQ = new THREE.Quaternion(), swingX = new THREE.Vector3(1, 0, 0);
function sync(v, dt, now) {
  let cratesMoved = false, stonesMoving = false;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = x + ',' + y, has = v.grid[y][x] === 2, o = dyn.crates.has(k);
    if (has && !o) { dyn.crates.set(k, [x, y]); cratesMoved = true; }
    if (!has && o) { dyn.crates.delete(k); cratesMoved = true; const p = WORLD(x, y); crateFx(p.x, p.z); }
    if (v.grid[y][x] === 3) {   // a sudden-death stone drops in from above: the same Meshy lantern as the ones that were always there
      let q = dyn.stones.get(k);
      if (!q) { q = [x, y, 7]; dyn.stones.set(k, q); stonesMoving = true; }
      if (q[2] > 0) { stonesMoving = true; q[2] = Math.max(0, q[2] - dt * 26); if (q[2] === 0) { const p = WORLD(x, y); puff(p.x, p.z, 0xcbb8a0); fxAt('dust', p.x, 0.3, p.z, 0.6); shake = Math.min(1, shake + 0.2); } }
    }
  }
  if (stonesMoving) stoneSet.set([...dyn.stones.values()], () => 0);
  drawWarn(v, now); drawHaz(v, now); drawRim(v, now);
  if (cratesMoved) crateSet.set([...dyn.crates.values()], (x, y) => ((x * 7 + y * 13) % 4) * 0.04 - 0.06);
  const seen = new Set();
  for (const b of v.bombs) {
    seen.add(b.id); let o = dyn.bombs.get(b.id); if (!o) { o = pTake('bomb', () => make('bomb')); scene.add(o.obj); dyn.bombs.set(b.id, o); }
    const p = WORLD(b.x, b.y), left = Math.max(0, b.t), pulse = 1 + Math.sin(now * (6 + (FUSE - left) * 9)) * (0.05 + (FUSE - left) * 0.03);
    o.obj.position.set(p.x, 0, p.z); o.obj.scale.setScalar(pulse); const sp = o.obj.getObjectByName('spark');
    { if (!o.halo) { o.halo = new THREE.Mesh(new THREE.CircleGeometry(0.62, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff2a10, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); o.halo.position.y = 0.06; o.obj.add(o.halo); } const hot = 1 - Math.min(1, left / FUSE); o.halo.material.opacity = (0.12 + hot * 0.55) * (0.6 + 0.4 * Math.sin(now * (8 + hot * 30))); o.halo.scale.setScalar(0.8 + hot * 0.7); }
    { if (!o.fuse) { o.fuse = frameSprite('fuse', 0.5, 1.12); o.fuse.position.x = 0.12; o.obj.add(o.fuse); } o.fuse.userData.set(Math.floor(now * 16 + b.id) % 4); o.fuse.scale.setScalar(0.4 + 0.25 * Math.random() + (1 - Math.min(1, left / FUSE)) * 0.25); }
    if (sp) sp.scale.setScalar(0.12 + Math.random() * 0.1); if (Math.random() < 0.35) fuseSparks.emit(p.x + 0.12, 1.08, p.z, (Math.random() - 0.5) * 1.4, 0.8 + Math.random(), (Math.random() - 0.5) * 1.4, 0.28, Math.random() < 0.5 ? 0xff8a10 : 0xffc21a, 6);   // small and unlit: the bomb has to stay readable under them
  }
  for (const [id, o] of dyn.bombs) if (!seen.has(id)) { scene.remove(o.obj); pGive('bomb', o); dyn.bombs.delete(id); }
  const fseen = new Set();
  for (const f of v.flames) {
    const k = f.x + ',' + f.y; fseen.add(k); let o = dyn.flames.get(k);
    if (!o) {
      { const p = WORLD(f.x, f.y); fxAt('explosion-small', p.x, 0.5, p.z, 0.6, 0.6); playSheet('explosion', p.x, 0.75, p.z, 1.9, 0.38); }   // every burning tile gets its own painted burst, so the blast reads as fire along the whole arm
      o = new THREE.Group(); o.userData.parts = flameMats.map((mat) => { const q = new THREE.Mesh(flameGeo, mat); q.visible = false; o.add(q); return q; });
      o.userData.tongue = frameSprite('flame', 1.7, 0.85); o.userData.tongue.material.color.setHex(0xff6a30); o.add(o.userData.tongue);
      const fl = new THREE.Mesh(flashGeo, new THREE.MeshBasicMaterial({ color: 0xc8440c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); fl.rotation.x = -Math.PI / 2; fl.position.y = -0.4; o.add(fl); o.userData.flash = fl;
      const p = WORLD(f.x, f.y); o.position.set(p.x, 0.45, p.z); scene.add(o); dyn.flames.set(k, o);
    }
    const s = Math.min(1, f.t / 0.5), [rim, body, core] = o.userData.parts, wob = (q) => 1 + Math.sin(now * q + f.x * 2 + f.y) * 0.12;
    rim.scale.set(0.9 * s * wob(23), 1.15 * s * wob(31), 0.9 * s * wob(27)); body.scale.set(0.7 * s * wob(37), 0.95 * s * wob(29), 0.7 * s * wob(41)); core.scale.setScalar(0.42 * s * s * wob(47));
    { const tg = o.userData.tongue, fr = f.t < 0.13 ? 5 : (Math.floor(now * 13 + f.x * 3 + f.y * 5) % 5); tg.userData.set(fr); tg.scale.set(2.0 * (0.6 + 0.4 * s), 2.5 * (0.6 + 0.4 * s), 1); tg.material.opacity = Math.min(1, f.t / 0.2 + 0.4); }
    body.position.y = 0.12 * s; core.position.y = 0.2 * s; rim.rotation.y = now * 3; body.rotation.y = -now * 4; o.userData.flash.material.opacity = 0.3 * GLOW * s;
    if (Math.random() < 0.4) { const p = WORLD(f.x, f.y); sparks.emit(p.x, 0.5, p.z, (Math.random() - 0.5) * 2, 2 + Math.random() * 2, (Math.random() - 0.5) * 2, 0.5, 0xffa040, 4); }
  }
  for (const [k, o] of dyn.flames) if (!fseen.has(k)) { scene.remove(o); o.userData.flash.material.dispose(); o.userData.tongue.material.map.dispose(); o.userData.tongue.material.dispose(); dyn.flames.delete(k); }
  const iseen = new Set();
  for (const it of v.items) {
    const k = it.x + ',' + it.y; iseen.add(k); let o = dyn.items.get(k);
    if (!o) { o = pTake('i_' + it.type, () => { const q = make('i_' + it.type).obj; q.userData.key = 'i_' + it.type; return q; }); o.position.copy(WORLD(it.x, it.y)); o.userData.sc = 0; scene.add(o); dyn.items.set(k, o); }
    o.userData.sc = Math.min(1, o.userData.sc + dt * 4); o.position.y = 0.12 + Math.sin(now * 3 + it.x) * 0.1; o.rotation.y = now * 2; o.scale.setScalar(o.userData.sc * 1.9);
    if (Math.random() < 0.08) { const p = WORLD(it.x, it.y); sparks.emit(p.x + (Math.random() - 0.5) * 0.5, 0.2, p.z + (Math.random() - 0.5) * 0.5, 0, 1, 0, 0.8, 0xffe08a, 0); }
  }
  for (const [k, o] of dyn.items) if (!iseen.has(k)) {
    scene.remove(o); pGive(o.userData.key, o); dyn.items.delete(k);
    if (v.flames.some((f) => f.x + ',' + f.y === k)) for (let n = 0; n < 16; n++) debris.emit(o.position.x, 0.5, o.position.z, (Math.random() - 0.5) * 3, 2 + Math.random() * 3, (Math.random() - 0.5) * 3, 0.9, [0xff7a20, 0xffb030, 0x4a3430][n % 3], 7);   // a charm caught in a blast burns up
  }
  v.players.forEach((pl, i) => {
    const d = dyn.players[i]; if (!d) return; const k = Math.min(1, dt * 16); d.dx += (pl.x - d.dx) * k; d.dy += (pl.y - d.dy) * k;
    if (Math.abs(pl.x - d.dx) > 2 || Math.abs(pl.y - d.dy) > 2) { d.dx = pl.x; d.dy = pl.y; }
    const p = WORLD(d.dx, d.dy); d.root.position.set(p.x, 0, p.z); d.root.visible = pl.alive;
    const target = [Math.PI, -Math.PI / 2, 0, Math.PI / 2][pl.dir]; let df = target - d.face; df = Math.atan2(Math.sin(df), Math.cos(df)); d.face += df * Math.min(1, dt * 14); d.m.obj.rotation.set(-0.5, d.face, 0, 'XYZ');   // leaned back so the high camera sees faces, not hats
    d.bob += dt * (pl.moving ? 14 : 2.4); const sq = pl.moving ? Math.sin(d.bob * 2) : 0; d.m.obj.position.y = pl.moving ? Math.abs(Math.sin(d.bob)) * 0.12 : Math.sin(d.bob) * 0.02; d.m.obj.scale.set(1 + sq * 0.03, 1 - sq * 0.04, 1 + sq * 0.03);
    if (d.m.mixer) { d.m.mixer.update(dt); if (d.m.walk) d.m.walk.paused = !pl.moving; }
    const tail = d.m.obj.getObjectByName('tail'); if (tail) tail.rotation.y = Math.sin(now * 6) * 0.4;
    let under = 0; for (let j = 0; j < i; j++) { const o = v.players[j]; if (o.alive && Math.abs(o.x - pl.x) < 1.1 && Math.abs(o.y - pl.y) < 0.6) under++; }
    if (pl.y < 2.5) d.label.position.set(0, 0.2 - under * 0.27, 1.0); else d.label.position.set(0, 1.78 + under * 0.27, -0.62);   /* the far rows are under the player cards: names go below the fighter there */
    if (d.you && pl.y < 2.5 && d.you.visible) d.label.position.z = 1.75;
    for (const sp of [d.label, d.you]) if (sp && (sp === d.label || sp.visible !== false)) {   // a name on the board is never under 11 px, and never runs off the side of the screen
      sp.position.x = 0; sp.getWorldPosition(nameV); const dist = camera.position.distanceTo(nameV), tn = Math.tan(camera.fov * Math.PI / 360), ppu = innerHeight / 2 / (tn * dist), sy = Math.max(sp === d.label ? 0.225 : 0.3, 20.7 / ppu); sp.scale.set(sy * 4, sy, 1);
      nameV.project(camera); if (sp === d.label) d.labelOut = Math.abs(nameV.y) > 0.94 || Math.abs(nameV.x) > 1.02; const hw = sy * 2 * ppu / (innerWidth / 2), over = Math.abs(nameV.x) + hw * 0.62 - 0.985; if (over > 0) sp.position.x = -Math.sign(nameV.x) * over * tn * camera.aspect * dist;
    }
    if (d.you) { d.you.visible = pl.alive && (v.t || 0) < 3 && mode === 'play'; d.you.position.set(0, 0.3, 0.6 + Math.abs(Math.sin(now * 5)) * 0.12); /* below them: above is under the player cards at the top spawns */ d.you.scale.set(2.1, 0.525, 1); }   // fighters on one tile: their names stack instead of printing over each other
    d.ghost.visible = v.grid[Math.round(pl.y) + 1]?.[Math.round(pl.x)] !== 0;   // only when something stands between them and the camera
    d.stride += ((pl.alive && pl.moving ? 1 : 0) - d.stride) * Math.min(1, dt * 10);
    for (const q of d.limbs) q.b.quaternion.copy(q.rest).multiply(swingQ.setFromAxisAngle(swingX, Math.sin(d.bob) * q.k * d.stride));
    d.shield.visible = pl.shield > 0; d.shield.rotation.set(Math.sin(now * 3) * 0.3, 0, Math.cos(now * 3) * 0.3); d.ring.material.opacity = 0.6 + Math.sin(now * 5) * 0.3;
    d.m.obj.visible = pl.hurtCool > 0 ? Math.floor(now * 20) % 2 === 0 : true;
    if (d.alive && !pl.alive) { puff(p.x, p.z, COLORS[cast[i]]); fxAt('dust', p.x, 0.4, p.z, 0.75); d.ko = 1e-4; }
    d.alive = pl.alive; if (pl.alive) d.ko = 0;
    if (pl.alive && v.winner !== null && v.winner >= 0 && (v.teams ? v.teams[i] === v.teams[v.winner] : i === v.winner)) {   // the winners hop until the next round
      const hop = Math.abs(Math.sin(now * 5.5 + i)); d.root.position.y = hop * 0.8; d.m.obj.scale.set(1.08 - hop * 0.14, 0.9 + hop * 0.22, 1.08 - hop * 0.14); d.m.obj.rotation.set(-0.5, Math.sin(now * 2.7 + i) * 0.5, 0, 'XYZ');
    }
    const KO = 1.1, out = d.ko > 0 && d.ko < KO;   // knocked out: popped into the air, spinning, gone by the top of the arc
    if (out) { d.ko += dt; const u = Math.min(1, d.ko / KO); d.root.visible = true; d.root.position.y = 3.4 * Math.sin(u * 2.2); d.m.obj.rotation.set(-0.5, d.face + u * 16, u * 2.4, 'XYZ'); d.m.obj.scale.setScalar(1 - u * u * 0.85); d.m.obj.visible = true; d.shield.visible = false; }
    d.ring.visible = pl.alive || (!!pl.rim && !out);
    if (pl.rim && !pl.alive && !out && v.winner === null) {   // up on the wall: dropped in from above, and on its feet again
      if (!d.rimT) { d.rimT = 1e-4; puff(p.x, p.z, COLORS[cast[i]]); } d.rimT += dt; const u = Math.min(1, d.rimT / 0.35), y = WALL + 5 * (1 - u) * (1 - u); d.root.visible = true; d.root.position.y = y; d.m.obj.visible = true;
      d.m.obj.scale.setScalar(1); d.m.obj.rotation.set(-0.5, d.face, 0, 'XYZ');
    } else if (pl.alive) d.rimT = 0;
    { const ly = pl.y < 2.5 ? pl.y + 1 : pl.y - 0.62, tiles = [[pl.x, pl.y], [pl.x, ly]], hot = tiles.some(([tx, ty]) => lastDanger.has(Math.round(ty) * W + Math.round(tx)) || v.bombs.some((b) => b.x === Math.round(tx) && b.y === Math.round(ty))), show = (v.t || 0) < 3 || performance.now() < (d.showUntil || 0) || (v.winner !== null && (v.over || 0) < 1);   // a name is a hint: the first 3 s, 1 s after a charm or a win, never over a red tile or a bomb
      d.label.visible = pl.alive && show && !hot && !d.labelOut && !(d.you && d.you.visible) && !(performance.now() < (d.wordUntil || 0)); } if (!pl.alive) d.ghost.visible = false;
  });
}

/* knocked out, but not done: bombs lobbed from the wall fly in an arc, and your own next landing place is ringed */
const WALL = 0.95, lobObj = new Map(), aimRings = [0, 1].map(() => { const r = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.5, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false })); r.renderOrder = 9; r.visible = false; scene.add(r); return r; });
function drawRim(v, now) {
  const seen = new Set(); for (const l of v.lobs || []) { seen.add(l.id); let o = lobObj.get(l.id); if (!o) { o = pTake('bomb', () => make('bomb')); scene.add(o.obj); lobObj.set(l.id, o); } const u = 1 - Math.max(0, l.t) / LOB, a = WORLD(l.x0, l.y0), b = WORLD(l.x, l.y); o.obj.scale.setScalar(1); o.obj.position.set(a.x + (b.x - a.x) * u, WALL * (1 - u) + 5 * u * (1 - u) * 1.3, a.z + (b.z - a.z) * u); }
  for (const [id, o] of lobObj) if (!seen.has(id)) { scene.remove(o.obj); pGive('bomb', o); lobObj.delete(id); }
  for (const [i, aimRing] of aimRings.entries()) { const me = v.players[cfg.online ? (i ? -1 : mySlot) : i], on = mode === 'play' && (!i || cfg.couch) && v.winner === null && me && !me.alive && me.rim && me.aim; aimRing.visible = !!on; if (!on) continue;
    const p = WORLD(me.aim[0], me.aim[1]), ready = !(me.rimCool > 0); aimRing.position.set(p.x, 0.08, p.z); aimRing.scale.setScalar(ready ? 1 + 0.12 * Math.sin(now * 9) : 0.6); aimRing.material.opacity = ready ? 0.95 : 0.35; }
}

/* ---------------------------------------------------------------------------------------- input */
const held = new Set(), vkeys = new Set();
const tapped = [false, false], remoteTap = {};   // a bomb press is kept until a game step has seen it: a quick tap is shorter than a step
const P1 = { u: ['KeyW', 'ArrowUp'], d: ['KeyS', 'ArrowDown'], l: ['KeyA', 'ArrowLeft'], r: ['KeyD', 'ArrowRight'], b: ['Space', 'Enter', 'KeyE', 'KeyJ', 'KeyZ'] };
const C1 = { u: ['KeyW'], d: ['KeyS'], l: ['KeyA'], r: ['KeyD'], b: ['Space', 'KeyE'] }, C2 = { u: ['ArrowUp'], d: ['ArrowDown'], l: ['ArrowLeft'], r: ['ArrowRight'], b: ['Enter', 'Slash', 'Numpad0'] };
const readKeys = (m) => ({ u: +m.u.some((k) => held.has(k)), d: +m.d.some((k) => held.has(k)), l: +m.l.some((k) => held.has(k)), r: +m.r.some((k) => held.has(k)), b: +m.b.some((k) => held.has(k)) });
function readPad(i) { const p = navigator.getGamepads?.()[i]; if (!p) return null; const x = p.axes[0] || 0, y = p.axes[1] || 0; return { u: +(y < -0.4 || !!p.buttons[12]?.pressed), d: +(y > 0.4 || !!p.buttons[13]?.pressed), l: +(x < -0.4 || !!p.buttons[14]?.pressed), r: +(x > 0.4 || !!p.buttons[15]?.pressed), b: +(!!p.buttons[0]?.pressed || !!p.buttons[2]?.pressed) }; }
const or = (a, b) => (b ? { u: a.u | b.u, d: a.d | b.d, l: a.l | b.l, r: a.r | b.r, b: a.b | b.b } : a);
const calm = [false, false];   // the press that closed a menu is not a bomb: that button counts again once it has been let go
const hush = () => { calm.fill(true); tapped.fill(false); };
function localInput(i) { const r = rawInput(i); if (calm[i]) { if (r.b) r.b = 0; else calm[i] = false; } return r; }
function rawInput(i) {
  if (cfg.couch) return or(readKeys(i ? C2 : C1), readPad(i));
  return or(or(readKeys(P1), { u: +vkeys.has('u'), d: +vkeys.has('d'), l: +vkeys.has('l'), r: +vkeys.has('r'), b: +vkeys.has('b') }), readPad(0));
}
addEventListener('keydown', (e) => {
  startAudio(); if (e.code === 'Escape') { if (mode === 'play') togglePause(); return; }
  if (!e.repeat && e.target.tagName !== 'INPUT' && mode === 'play' && !paused) { if ((cfg.couch ? C1 : P1).b.includes(e.code)) tapped[0] = true; else if (cfg.couch && C2.b.includes(e.code)) tapped[1] = true; }
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (e.target.tagName !== 'INPUT') held.add(e.code);
});
addEventListener('keyup', (e) => held.delete(e.code)); addEventListener('blur', () => held.clear());
$('touch').addEventListener('pointerdown', (e) => { const t = e.target.closest('[data-k]'); if (!t) return; startAudio(); vkeys.add(t.dataset.k); t.classList.add('on'); e.preventDefault(); }, true);
$('pauseBtn').addEventListener('click', () => { if (mode === 'play') togglePause(); });
const bombBtn = $('bombBtn'), bombUp = () => { vkeys.delete('b'); bombBtn.classList.remove('on'); };   // the bomb finger never touches the stick's state
bombBtn.addEventListener('pointerdown', (e) => { if (mode === 'play' && !paused) tapped[0] = true; try { bombBtn.setPointerCapture(e.pointerId); } catch { /* already gone */ } });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) bombBtn.addEventListener(t, bombUp);
(() => {   // a floating thumbstick: it appears under the thumb, follows it, and a slide changes direction without lifting
  const zone = $('stickZone'), stick = $('stick'), knob = stick.firstElementChild, REACH = 52, DEAD = 10;
  let id = null, ox = 0, oy = 0, axis = null;
  const dirs = (k) => { for (const d of 'udlr') vkeys.delete(d); if (k) vkeys.add(k); };
  const end = (e) => { if (e && e.pointerId !== id) return; id = null; axis = null; dirs(null); stick.classList.remove('on'); stick.style.left = stick.style.top = ''; knob.style.transform = ''; };
  const place = () => { stick.style.left = ox + 'px'; stick.style.top = oy + 'px'; };
  zone.addEventListener('pointerdown', (e) => {
    if (id !== null) return;
    startAudio(); id = e.pointerId;
    // a press on the pad where it is drawn is a d-pad press (it used to do nothing until the thumb slid); anywhere else the stick comes to the thumb
    const r = stick.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, on = Math.hypot(e.clientX - cx, e.clientY - cy) < r.width * .62;
    ox = on ? cx : e.clientX; oy = on ? cy : e.clientY;
    place(); stick.classList.add('on'); try { zone.setPointerCapture(id); } catch { /* already gone */ } e.preventDefault();
    if (on) aim(e);
  });
  zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) aim(e); });
  function aim(e) {
    let dx = e.clientX - ox, dy = e.clientY - oy; const len = Math.hypot(dx, dy);
    if (len > REACH) { ox += dx * (1 - REACH / len); oy += dy * (1 - REACH / len); dx *= REACH / len; dy *= REACH / len; place(); }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    if (len < DEAD) { axis = null; dirs(null); return; }
    const ax = Math.abs(dx), ay = Math.abs(dy);
    if (axis === 'x' ? ay > ax * 1.2 : axis === 'y' ? ax > ay * 1.2 : true) axis = ax >= ay ? 'x' : 'y';   // no flicker on the diagonal
    dirs(axis === 'x' ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u'));
  }
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(t, end);
  addEventListener('blur', () => { end(); bombUp(); });
  addEventListener('pagehide', () => { end(); bombUp(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { end(); bombUp(); } });   // an app switch may fire no pointercancel: let go here too
})();
if ('ontouchstart' in window || navigator.maxTouchPoints > 1) $('touch').hidden = false;

/* ---------------------------------------------------------------------------------------- game flow */
let startHold = 0, mode = 'menu', paused = false, g = null, view = null, net = null, isHost = true, acc = 0, round = 0, mySlot = 0, pendingEv = [];
const cfg = { couch: false, online: false, map: 0, rules: 'ffa', target: 3, cpu: 'normal', lights: 'on', rivals: '3' };
try {   // the last map, mode and tournament length you picked
  if (!localStorage.getItem('bakudan.match') && !localStorage.getItem('bakudan.seen')) localStorage.setItem('bakudan.match', JSON.stringify({ cpu: 'easy' }));   // a first visit starts against Easy CPUs
  const s = JSON.parse(localStorage.getItem('bakudan.match') || '{}');
  if (Number.isInteger(s.map) && s.map >= -1 && s.map < MAPS.length) cfg.map = s.map;
  if (['ffa', 'coop', 'teams'].includes(s.rules)) cfg.rules = s.rules;
  if ([1, 3, 5].includes(s.target)) cfg.target = s.target;
  if (['easy', 'normal'].includes(s.cpu)) cfg.cpu = s.cpu;
  { const w = +new URLSearchParams(location.search).get('win'); if ([1, 3, 5].includes(w)) cfg.target = w; }   // ?win=1 plays a one-round match: a quick way to the champion screen
  if (['0', '1', '2', '3'].includes(String(s.rivals))) cfg.rivals = String(s.rivals); else if (s.rivals === 'off') cfg.rivals = '0';
  if (['on', 'out'].includes(s.lights)) cfg.lights = s.lights;
} catch { /* nothing saved, or storage blocked */ }
const TEAMS = { ffa: [0, 1, 2, 3], coop: [0, 0, 1, 1], teams: [0, 1, 1, 0] };
const RULES = { ffa: 'Free for all', coop: 'Co-op', teams: 'Team battle' }, TEAM_COLOR = [0xff5a7a, 0x4aa8ff], TEAM_CSS = ['#ff5a7a', '#4aa8ff'], TEAM_NAME = ['Red team', 'Blue team'];
function teamed(v) { return !!v.teams && new Set(v.teams).size < 4; }
const remote = {}, remoteAt = {}, memos = [0, 1, 2, 3].map(() => ({ cool: 0, hunt: 0 })), wins = [0, 0, 0, 0];

function pickMap() {   // -1 is Random: a different stage every round
  if (cfg.map >= 0) return cfg.map;
  let m; do { m = Math.floor(Math.random() * MAPS.length); } while (g && m === g.map); return m;
}
const readyBanner = (v) => { startAudio(); setTimeout(() => sfx.round(), 650); const m = MAPS[v.map || 0]; showBanner('はじめ！', `${m.jp} · ${m.name}`, '#ffd166', 1300); };
const compactHow = () => matchMedia('(max-height:520px) and (orientation:landscape)').matches || matchMedia('(orientation:portrait) and (pointer:coarse)').matches;
const howToLines = () => compactHow() && matchMedia('(orientation:landscape) and (max-width:760px)').matches ? '<p>Stick moves · Bomb drops</p><p>Red = blast · Last one wins</p>' : compactHow() ? ['<p>' + (matchMedia('(pointer:coarse)').matches ? 'Stick moves. Bomb drops one.' : 'WASD / arrows move. Space bombs.') + '</p><p>Red tiles = blast. Get clear!</p><p>Smash crates for charms. Last one standing wins.</p>'][0] : [matchMedia('(pointer:coarse)').matches ? 'Drag the stick to move. Tap the bomb to drop one.' : 'WASD or arrows to move. Space drops a bomb.', 'Get clear: red tiles are where it will explode.', 'Break crates for charms. Last one standing wins.'].map((t) => `<p>${t}</p>`).join('');
const howLine = () => matchMedia('(pointer:coarse)').matches ? 'Drag to move, tap the bomb. Red tiles burn!' : cfg.couch ? 'P1 WASD + Space, P2 arrows + Enter. Red tiles burn!' : 'WASD or arrows move, Space drops a bomb. Red tiles burn!';
const howDone = () => { clearTimeout(howTo.t); $('howto').hidden = true; };
function howTo(asked = false) {   // the first round anyone plays here: one line off the board (upright above it, sideways on its lower wall) from GO until you have walked or dropped a bomb. The pause menu has the longer text
  if (!asked) try { if (localStorage.getItem('bakudan.seen')) return; localStorage.setItem('bakudan.seen', '1'); } catch { return; }
  const el = $('howto'); el.textContent = howLine(); el.hidden = true; clearTimeout(howTo.t);
  howTo.t = setTimeout(() => { el.hidden = false; const t0 = performance.now(), d = dyn?.players[cfg.online ? mySlot : 0], p0 = d && d.root.position.clone(); const look = () => { const t = performance.now() - t0; if (t > 8000 || (t > 2500 && d && d.root.position.distanceTo(p0) > 0.6)) return howDone(); howTo.t = setTimeout(look, 200); }; howTo.t = setTimeout(look, 200); }, 1300);   // after the map's name has gone
}
let lastT = 0;
function bell(v) {   // the moment the clock runs out, for the host and for guests alike
  const t = v?.t || 0;
  if (mode === 'play' && v && v.winner === null && lastT < ROUND && t >= ROUND) { showBanner('突然死', 'SUDDEN DEATH', '#ff5a7a', 2200); sfx.gong(); shake = 0.7; }
  lastT = t;
}
/* who is playing which fighter: cast[seat] = fighter. Settled when a match starts and kept until the next one. */
let cast = [0, 1, 2, 3], here = [0];
const picks = {};
const humans = () => (cfg.online ? here : cfg.couch ? [0, 1] : [0]);
function newRound() {
  if (round === 0) cast = castFor(picks, humans());
  tapped.fill(false); startHold = performance.now() + 1200; round++; g = makeGame((Math.random() * 1e9) | 0, 4, { map: pickMap(), teams: TEAMS[cfg.rules], rim: humans() }); g.target = cfg.target; g.champ = false; if (!cfg.online && !cfg.couch && cfg.rules === 'ffa' && +cfg.rivals < 3) { const n = +cfg.rivals; g.practice = n === 0; g.players.forEach((p, i) => { if (i > n) p.alive = false; }); }   // solo: 0 to 3 CPU rivals; with none you win by clearing every crate
  g.dark = cfg.lights === 'out'; g.players.forEach((p, i) => { p.wins = wins[i]; });
  memos.forEach((m) => { m.cool = Math.random(); m.hunt = Math.random() < 0.5 ? 1 : 0; });
  first.start(); help = !cfg.online && !cfg.couch && !first.known; rimQuiet = 0; if (help) { const me = g.players[0]; me.shield = 1; if (cfg.cpu === 'easy') { me.patient = 6; for (const p of g.players) if (p.team !== me.team) { p.speed = 2; memos[p.id].cool += 8; } } }   /* and against Easy the rivals wake up slowly, and an own bomb waits up to 6 s while you still stand in its fire: a clumsy robot died of its own bombs in 94 of 100 first rounds */   // a newcomer's first rounds begin with the shield charm: the first own bomb is a lesson, not the end
  buildLevel(g); view = g; readyBanner(g); howTo();
}
/* the first minute: a hand on the thumbstick or on the bomb shows the next good move (what a careful CPU would do in your place), the clock runs slower while you stand in a red lane, until a crate of yours has burned and you are still there three times */
const first = new First({ key: 'bomber', idle: 2.5, wins: 3, pace: 0.55 }), hand = new Hand({ size: 60 }), tip = { cool: 0, hunt: 0, easy: true, t: 0, k: '' }; let help = false, rimQuiet = 0, crates0 = 0;
function wallTip(me) {   // from the wall: walk until a rival stands in your lane, then throw
  if (!me.rim) return {}; const f = g.players.filter((q) => q.alive && q.team !== me.team), flat = me.y === 0 || me.y === H - 1, off = f.map((q) => (flat ? q.x - me.x : q.y - me.y)).sort((a, b) => Math.abs(a) - Math.abs(b))[0] ?? 0;
  if (Math.abs(off) > 1.2) return flat ? { l: off < 0, r: off > 0 } : { u: off < 0, d: off > 0 }; return { b: !(me.rimCool > 0) && !!me.aim };
}
function firstTick(dt) {
  const me = g?.players[0], on = help && mode === 'play' && !paused && me && g.winner === null && performance.now() > startHold; if (!on) { hand.show(null); tip.k = ''; return; }
  first.tick(dt); if (held.size || vkeys.size) first.touch(); first.slow(me.alive && lastDanger.has(Math.round(me.y) * W + Math.round(me.x)));
  tip.t -= dt; if (tip.t <= 0) { tip.t = 0.12; tip.cool -= 0.12; const q = me.alive ? botInput(g, me, tip) : wallTip(me); tip.k = q.b ? 'b' : q.u ? 'u' : q.d ? 'd' : q.l ? 'l' : q.r ? 'r' : ''; }
  const show = tip.k && !$('touch').hidden && !held.size && !vkeys.size && (first.show || (!first.done && first.won < 1) || (!me.alive && (g.rimLobs || 0) < 2)); if (!show) { hand.show(null); return; }
  const r = $(tip.k === 'b' ? 'bombBtn' : 'stick').getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, D = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }[tip.k];
  hand.show(tip.k === 'b' ? { kind: 'tap', at: [x, y + 8] } : { kind: 'stroke', path: [[x, y], [x + D[0] * 46, y + D[1] * 46]], period: 1.4, from: 'right' }, dt);   /* from the free ground beside the stick, and away while a finger is on it */
}
const punch = createPunch({ seed: 7, vibrate: (p) => { if (matchMedia('(pointer:coarse)').matches) navigator.vibrate?.(p); }, juice: { shake: (px) => { shake = Math.min(1, Math.max(shake, px * 0.036)); }, flash: (a) => flash(a * 0.6), pop: (s, x, y, o) => popWord(o.id ?? punchAt, 'w' + s, [s, o.color]) } }); let punchAt = 0;
const slam = (id, power, text, color, vib) => { punchAt = id; const r = punch({ x: 0, y: 0, power, text, color, vib }); hitHold = Math.max(hitHold, r.stop); };
function showBanner(big, small, color, ms, edge = false) { banner.classList.toggle('edge', edge); banner.style.setProperty('--bc', color); banner.innerHTML = `${big}<small>${small}</small>`; banner.classList.add('on'); clearTimeout(showBanner.t); if (ms) showBanner.t = setTimeout(() => banner.classList.remove('on'), ms); }
function simStep() {
  const inp = {};
  for (const p of g.players) {
    const s = p.id;
    if (s === 0) inp[s] = localInput(0);
    else if (!cfg.online && cfg.couch && s === 1) inp[s] = localInput(1);
    else if (cfg.online && remote[s] && performance.now() - remoteAt[s] < 1500) inp[s] = remote[s];
    else { memos[s].cool -= help && cfg.cpu === 'easy' ? DT * 0.4 : DT; memos[s].easy = cfg.cpu === 'easy' && p.team !== g.players[0].team /* your CPU partner always plays properly */; inp[s] = botInput(g, p, memos[s]); }
    const local = s === 0 ? 0 : !cfg.online && cfg.couch && s === 1 ? 1 : -1;
    if (local >= 0 && tapped[local]) { inp[s] = { ...inp[s], b: 1 }; tapped[local] = false; }
    if (cfg.online && remoteTap[s]) { inp[s] = { ...inp[s], b: 1 }; remoteTap[s] = false; }
  }
  if (inp[0]?.b || (cfg.couch && inp[1]?.b)) howDone();
  for (const p of g.players) if (p.rim && inp[p.id] && (inp[p.id].u || inp[p.id].d || inp[p.id].l || inp[p.id].r || inp[p.id].b)) rimQuiet = 0;
  step(g, inp); handleEvents(g.events); if (net) pendingEv.push(...g.events);
  if (g.winner !== null && !g.scored) { g.scored = true; onRoundEnd(); }   // once per round, however many frames the end lasts
  if (g.winner !== null && g.over > 4.2 && !g.champ) newRound();
}
function onRoundEnd() {
  const w = g.winner;
  if (w >= 0) { const team = g.players[w].team; for (const p of g.players) if (p.team === team) { wins[p.id]++; p.wins = wins[p.id]; } if (wins[w] >= cfg.target) g.champ = true; }
  sfx.win();
}
// Between rounds: the standings. At the end of the tournament: the champion, with rematch for whoever runs the game.
let shownEnd = '', champGuard = 0;   // champGuard: until then a controller's A (the bomb button) does not press Rematch
function showStandings(v) {
  const over = mode === 'play' && v && v.winner !== null && v.winner !== undefined, champ = over && v.champ;
  const key = over ? `${round}:${champ}` : '';
  if (key === shownEnd) return;
  const wasChamp = shownEnd.endsWith(':true'); shownEnd = key;
  const board = $('board'); board.hidden = !over || champ;
  if (wasChamp && !champ && mode === 'play') menu.innerHTML = '';
  if (!over) return;
  banner.classList.remove('on');
  const w = v.winner, team = teamed(v), target = v.target || 3;
  const who = w < 0 ? 'Draw' : team ? TEAM_NAME[v.teams[w]] : NAMES[cast[w]], col = w < 0 ? '#ffffff' : team ? TEAM_CSS[v.teams[w]] : CSS[cast[w]];
  const sides = team ? [0, 1].map((t) => ({ ids: [0, 1, 2, 3].filter((i) => v.teams[i] === t), name: TEAM_NAME[t], c: TEAM_CSS[t] })) : [0, 1, 2, 3].map((i) => ({ ids: [i], name: NAMES[cast[i]], c: CSS[cast[i]] }));
  const rows = sides.map((s) => { const n = v.players[s.ids[0]].wins || 0; return `<div class="rank${w >= 0 && s.ids.includes(w) ? ' won' : ''}" style="--c:${s.c}"><span class="faces">${s.ids.map((i) => `<i data-f="${cast[i]}">${'狸狐猫兎'[cast[i]]}</i>`).join('')}</span><b>${s.name}</b><span class="cups">${Array.from({ length: target }, (_, k) => `<em class="${k < n ? 'on' : ''}"></em>`).join('')}</span></div>`; }).join('');
  if (!champ) { board.innerHTML = `<div class="panel board"><h2 style="color:${col}">${w < 0 ? '引き分け' : who + ' の勝ち!'}<small>${w < 0 ? 'Draw - everyone went boom' : who + ' takes the round'}</small></h2>${rows}<p${target > 1 && sides.some((q) => (v.players[q.ids[0]].wins || 0) === target - 1) ? ' class="point">Match point: ' + sides.filter((q) => (v.players[q.ids[0]].wins || 0) === target - 1).map((q) => q.name).join(' & ') : '>First to ' + target}</p></div>`; return; }
  const best = Math.max(...kos), stat = best ? `<p>Most knockouts: ${kos.map((n, i) => (n === best ? NAMES[cast[i]] : '')).filter(Boolean).join(' & ')} (${best})</p>` : '';
  const harder = isHost && !cfg.online && cfg.cpu === 'easy' ? `<button class="b alt" id="cHard">Try Normal CPUs</button>` : '';
  const mine = isHost ? `<button class="b" id="cAgain">Rematch</button>${harder}<button class="b ghost" id="cMenu">Menu</button>` : `<div class="pill">Waiting for the host…</div><button class="b ghost" id="cMenu">Leave to menu</button>`;
  menu.innerHTML = `<div class="panel board"><h2 style="color:${col}">優勝!<small>${who} wins the tournament</small></h2>${rows}${stat}<div class="btns" style="margin-top:18px">${mine}</div></div>`;
  champGuard = performance.now() + 1000;
  const again = () => { shownEnd = ''; wins.fill(0); kos.fill(0); menu.innerHTML = ''; newRound(); };
  if ($('cAgain')) $('cAgain').onclick = again;
  if ($('cHard')) $('cHard').onclick = () => { cfg.cpu = 'normal'; again(); };
  $('cMenu').onclick = () => { leaveNet(); clearDyn(); mainMenu(); };
}
// Who got whom, said the moment it happens.
const kos = [0, 0, 0, 0];   // knockouts of others, this tournament
function koLine(e) {
  if (e.by >= 0 && e.by !== e.id) kos[e.by]++;
  const me = cfg.online ? mySlot : 0, n = (i) => (i === me ? 'You' : NAMES[cast[i]]);
  const text = e.by === undefined ? '' : e.by < 0 ? `${n(e.id)} got crushed` : e.by === e.id ? (e.id === me ? 'Your own bomb got you' : `${NAMES[cast[e.id]]} blew themself up`) : e.id === me ? `${NAMES[cast[e.by]]}'s bomb got you` : e.by === me ? `You got ${NAMES[cast[e.id]]}!` : `${NAMES[cast[e.by]]} got ${NAMES[cast[e.id]]}`;
  if (text) feedLine(text, e.id === me ? '#ff5a7a' : '#ffd166');
}
function feedLine(text, color) {
  const feed = $('kofeed'), line = document.createElement('div'); line.textContent = text; line.style.color = color;
  feed.appendChild(line); while (feed.children.length > 3) feed.firstChild.remove(); setTimeout(() => line.remove(), 3500);
}
const loudness = (e) => { const ear = view?.players[cfg.online ? mySlot : 0]; return ear?.alive ? Math.max(0.35, 1 - Math.hypot(ear.x - e.x, ear.y - e.y) / 16) : 0.7; };
function handleEvents(evs) {
  for (const e of evs || []) {
    if (e.e === 'drop') { sfx.drop(); sfx.fuse(); } else if (e.e === 'boom') { const p = WORLD(e.x, e.y); boomFx(p.x, p.z); sfx.boom(loudness(e)); sfx.blast(loudness(e)); const n = performance.now(); chainN = n - chainT < 380 ? chainN + 1 : 1; chainT = n; { const own = e.by === (cfg.online ? mySlot : 0) || (cfg.couch && e.by === 1); chainMine = chainN === 1 ? own : chainMine || own; if (own) { slam(e.by, crates0 ? 0.45 : 0.3, crates0 ? `+${crates0}` : undefined, '#ffd166'); if (crates0 && view?.players[e.by]?.alive) first.win(); } crates0 = 0; }
      if (chainN >= 2) { shake = Math.min(1, shake + 0.12 * chainN); flash(Math.min(0.55, 0.18 * chainN)); ringAt(p.x, p.z, 0xfff2c0, true); if (chainN >= 3) { hitHold = Math.max(hitHold, 0.05 + 0.01 * Math.min(chainN, 6)); sfx.gong?.(0.35); } if (chainMine && (chainN === 3 || chainN === 5)) showBanner(`連鎖 x${chainN}`, 'CHAIN REACTION', '#ffb347', 900, true);   /* only a chain with a bomb of yours in it */ } }
    else if (e.e === 'warn') { sfx.stone?.(0.5); }
    else if (e.e === 'zap') { const p = WORLD(e.x, e.y); boomFx(p.x, p.z); sfx.boom(loudness(e) * 0.8); shake = Math.min(1, shake + 0.3); if (e.k === 'storm') { boltAt(p.x, p.z); flash(0.5, '#cfe6ff'); } else { flash(0.15, '#ffb060'); ringAt(p.x, p.z, 0xff7a1a, true); } }
    else if (e.e === 'crate') { crates0++; sfx.crate(loudness(e)); } else if (e.e === 'item') { sfx.item(); sfx.pickup(); popCharm(e.id, e.type); const d = dyn.players[e.id]; if (d) { d.showUntil = performance.now() + 1000; puff(d.root.position.x, d.root.position.z, 0xffe08a); fxAt('pickup', d.root.position.x, 0.6, d.root.position.z, 0.7); } }
    else if (e.e === 'stone') sfx.stone();
    else if (e.e === 'kick') sfx.kick(); else if (e.e === 'shield') { sfx.shield(); if (e.id === (cfg.online ? mySlot : 0)) { slam(e.id, 0.7, 'SHIELD!', '#ffe08a'); first.miss('own'); } feedLine(e.id === (cfg.online ? mySlot : 0) ? 'Your shield saved you' : `${NAMES[cast[e.id]]}'s shield broke`, '#ffe08a'); } else if (e.e === 'die') { const me = cfg.online ? mySlot : 0; sfx.die(); shake = 1; koLine(e); if (e.id === me) { slam(e.id, 1); first.miss('own'); } else if (e.by === me) slam(e.id, 0.95, 'KO!', '#ffd166'); else slam(e.id, 0.4, undefined, undefined, false); }
    else if (e.e === 'rim') { sfx.kick(); if (e.id === (cfg.online ? mySlot : 0)) feedLine('Up on the wall! Throw bombs in', '#ffd166'); } else if (e.e === 'lob') { sfx.kick(); if (e.id === 0 && g) g.rimLobs = (g.rimLobs || 0) + 1; }
  }
}
const encode = () => ({ r: round, cs: cast.join(''), m: g.map, tm: g.teams.join(''), tg: g.target, ch: +!!g.champ, dk: +!!g.dark, t: +g.t.toFixed(1), w: g.grid.map((r) => r.join('')).join(''),
  p: g.players.map((p) => [+p.x.toFixed(2), +p.y.toFixed(2), +p.alive, p.dir, +p.moving, p.shield, p.maxBombs, p.range, +p.speed.toFixed(1), +p.kick, +p.mega, wins[p.id], p.kills, +(p.hurtCool > 0), +!!p.rim, p.aim ? p.aim[1] * W + p.aim[0] : -1, +(p.rimCool > 0)]), lb: g.lobs.map((l) => [l.id, +l.x0.toFixed(1), +l.y0.toFixed(1), l.x, l.y, +l.t.toFixed(2)]),
  b: g.bombs.map((b) => [b.id, +b.x.toFixed(2), +b.y.toFixed(2), +b.t.toFixed(2), b.range]), f: g.flames.map((f) => [f.x, f.y, +f.t.toFixed(2)]), wz: (g.warns || []).map((w) => [w.x, w.y, +w.t.toFixed(2), w.r]), i: g.items.map((i) => [i.x, i.y, i.type]), win: g.winner, ev: pendingEv.splice(0) });
function decode(s) {
  const grid = []; for (let y = 0; y < H; y++) grid.push([...s.w.slice(y * W, y * W + W)].map(Number));
  return { grid, t: s.t, map: s.m, teams: [...s.tm].map(Number), target: s.tg, champ: !!s.ch, dark: !!s.dk, players: s.p.map((a, i) => ({ id: i, x: a[0], y: a[1], alive: !!a[2], dir: a[3], moving: !!a[4], shield: a[5], maxBombs: a[6], range: a[7], speed: a[8], kick: !!a[9], mega: !!a[10], wins: a[11], kills: a[12], hurtCool: a[13] ? 1 : 0, rim: !!a[14], aim: a[15] >= 0 ? [a[15] % W, Math.floor(a[15] / W)] : null, rimCool: a[16] || 0 })), lobs: (s.lb || []).map((a) => ({ id: a[0], x0: a[1], y0: a[2], x: a[3], y: a[4], t: a[5] })),
    bombs: s.b.map((a) => ({ id: a[0], x: a[1], y: a[2], t: a[3], range: a[4] })), flames: s.f.map((a) => ({ x: a[0], y: a[1], t: a[2] })), warns: (s.wz || []).map((a) => ({ x: a[0], y: a[1], t: a[2], r: a[3] })), items: s.i.map((a) => ({ x: a[0], y: a[1], type: a[2] })), winner: s.win };
}
let lastSnap = 0;
function onSnap(s) {
  lastSnap = performance.now();
  if (mode !== 'play') { mode = 'play'; paused = false; menu.innerHTML = ''; }
  if (s.cs) cast = [...s.cs].map(Number);
  const v = decode(s); if (s.r !== round) { round = s.r; buildLevel(v); readyBanner(v); howTo(); }
  const prev = view?.winner; view = v; handleEvents(s.ev);
  if (v.winner !== null && prev === null) { sfx.win(); sfx.champion(); }
}

/* ---------------------------------------------------------------------------------------- HUD */
const labelFor = (i, v) => {
  const me = cfg.online ? mySlot : 0;
  if (teamed(v) && i !== me && v.teams[i] === v.teams[me]) return ' · partner';   // say who is on your side
  return cfg.online ? (i === mySlot ? ' (you)' : '') : i === 0 ? ' (P1)' : i === 1 && cfg.couch ? ' (P2)' : ' CPU';
};
const ic = (k, label) => `<img class="ic" src="ui/ic-${k}.svg" alt="${label}" title="${label}">`;
function drawHud() {
  const v = view; if (!v) return;
  if (hud.dataset.n !== String(round)) { hud.dataset.n = round; hud.innerHTML = [0, 1, 2, 3].map((i) => `<div class="card${i === (cfg.online ? mySlot : 0) ? ' me' : ''}${teamed(v) ? ' team' + v.teams[i] : ''}" data-f="${cast[i]}" id="c${i}" style="--c:${teamed(v) ? TEAM_CSS[v.teams[i]] : CSS[cast[i]]}"><div class="badge">${'狸狐猫兎'[cast[i]]}</div><div><div class="n">${NAMES[cast[i]]}<small class="lb">${labelFor(i, v)}</small></div><div class="s"></div></div><div class="w"></div></div>`).join('') + '<div id="clock"></div>'; }
  const left = Math.ceil(ROUND - (v.t || 0)), ck = $('clock'); ck.textContent = left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '突然死  SUDDEN DEATH'; ck.classList.toggle('hot', left <= 15);
  v.players.forEach((p, i) => { const c = $('c' + i); if (!c) return; c.classList.toggle('dead', !p.alive); const stats = `${ic('bomb', 'Bombs')}${p.maxBombs}${ic('fire', 'Flame length')}${p.mega ? 'MAX' : p.range}${ic('speed', 'Speed')}${Math.round((p.speed - 3.6) / 0.6) + 1}${p.kick ? ic('kick', 'Can kick bombs') : ''}${p.shield ? ic('shield', 'Shield') : ''}`, se = c.querySelector('.s'); if (se.dataset.v !== stats) { se.dataset.v = stats; se.innerHTML = stats; } const won = p.wins || 0, stars = Array.from({ length: v.target || 3 }, (_, n) => `<img src="ui/star-${n < won ? 'on' : 'off'}.svg" alt="${n < won ? 'won' : 'to win'}">`).join(''), we = c.querySelector('.w'); if (we.dataset.v !== stars) { we.dataset.v = stars; we.innerHTML = stars; } });
}

/* ---------------------------------------------------------------------------------------- menus */
function mainMenu() {
  kos.fill(0); mode = 'menu'; paused = false; banner.classList.remove('on'); hud.innerHTML = ''; hud.dataset.n = '';
  menu.innerHTML = `<div class="panel"><div class="title">爆弾バッシュ<small>BAKUDAN BASH</small></div>
  <div class="sub">Smash crates. Grab omamori charms. Be the last one standing.</div>
  <div class="btns"><button class="b" id="mSolo">Solo - you vs 3 CPU</button><button class="b alt2" id="mCouch">Couch - 2 players + 2 CPU</button><button class="b alt" id="mOnline">Online - play with friends</button><button class="b ghost" id="mSound">${musicLabel()}</button><button class="b ghost" id="mSfx">${sfxLabel()}</button></div>
  <div class="legend">${[['爆', '#ff8a5a', 'More bombs'], ['炎', '#ffb23c', 'Longer flame'], ['速', '#5ad6ff', 'Speed up'], ['蹴', '#9a8aff', 'Kick bombs'], ['守', '#ffe08a', 'Shield'], ['極', '#ff5a7a', 'Mega flame']].map(([k, c, t]) => `<div><i style="--k:${c}">${k}</i>${t}</div>`).join('')}</div>
  <div class="keys"><b>WASD</b> / <b>arrows</b> move · <b>Space</b> / <b>Enter</b> bomb · <b>Esc</b> pause<br>Couch: P1 <b>WASD + Space</b> · P2 <b>arrows + Enter</b> · gamepads and phone buttons work</div>
  <div class="foot" style="justify-content:center"><span>An original game · Anchor Demo Arcade</span></div></div>`;
$('mSolo').onclick = () => setupMenu({ couch: false, online: false }); $('mCouch').onclick = () => setupMenu({ couch: true, online: false }); $('mOnline').onclick = onlineMenu; $('mSfx').onclick = (e) => { startAudio(); toggleSfx(); e.currentTarget.textContent = sfxLabel(); };
  $('mSound').onclick = (e) => { startAudio(); toggleMusic(); e.currentTarget.textContent = musicLabel(); };
}
const optLine = (solo) => [solo && cfg.rules === 'ffa' ? (+cfg.rivals ? `${cfg.rivals} CPU` : 'No rivals') : '', cfg.map < 0 ? 'Random map' : MAPS[cfg.map].name, RULES[cfg.rules], cfg.target === 1 ? '1 round' : `First to ${cfg.target}`, cfg.cpu === 'easy' ? 'Easy' : 'Normal', cfg.lights === 'out' ? 'Lights out' : ''].filter(Boolean).join(', ');
const roomy = () => innerHeight >= 1000 && !matchMedia('(pointer:coarse)').matches;   // the whole list fits: no need to fold it
function optionsHtml(solo = false) {
  const seg = (key, items) => `<div class="seg" data-key="${key}">${items.map(([v, t]) => `<button type="button" data-v="${v}" class="${String(cfg[key]) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  return `<button type="button" class="b ghost" id="optFold" data-solo="${solo ? 1 : ''}" aria-expanded="${roomy()}"><span>Match options</span><small>${optLine(solo)}</small></button><div class="opts"${roomy() ? '' : ' hidden'}>${solo ? `<label>CPU rivals</label>${seg('rivals', [['0', 'None<small>clear the crates</small>'], ['1', '1'], ['2', '2'], ['3', '3']])}` : ''}<label>Map</label>${seg('map', [...MAPS.map((x, i) => [i, `${x.jp}<small>${x.name}</small>`]), [-1, 'おまかせ<small>Random</small>']])}<label>Mode</label>${seg('rules', Object.entries(RULES))}<label>Tournament</label>${seg('target', [[1, '1 round'], [3, 'First to 3'], [5, 'First to 5']])}<label>CPUs</label>${seg('cpu', [['easy', 'Easy'], ['normal', 'Normal']])}<label>Lights</label>${seg('lights', [['on', 'Lights on'], ['out', 'Lights out']])}</div>`;
}
function wireOptions() {
  const fold = $('optFold'), opts = menu.querySelector('.opts');
  if (fold) fold.onclick = () => { opts.hidden = !opts.hidden; fold.setAttribute('aria-expanded', String(!opts.hidden)); if (!opts.hidden) fold.scrollIntoView({ block: 'start' }); };
  menu.querySelectorAll('.seg button').forEach((b) => { b.onclick = () => {
    const k = b.parentElement.dataset.key; cfg[k] = k === 'rules' || k === 'cpu' || k === 'lights' || k === 'rivals' ? b.dataset.v : +b.dataset.v;
    try { localStorage.setItem('bakudan.match', JSON.stringify({ map: cfg.map, rules: cfg.rules, target: cfg.target, cpu: cfg.cpu, lights: cfg.lights, rivals: cfg.rivals })); } catch { /* storage blocked */ }
    b.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    if (fold) fold.lastElementChild.textContent = optLine(!!fold.dataset.solo);
    if (k === 'map' && mode === 'menu') { g = makeGame(7, 0, { map: Math.max(0, cfg.map) }); buildLevel(g); view = g; }
  }; });
}
function setupMenu(o) {
  menu.innerHTML = `<div class="panel setup"><div class="title" style="font-size:40px">${o.couch ? 'COUCH' : 'SOLO'}<small>SET UP THE MATCH</small></div><div id="sPick"></div>${optionsHtml(!o.couch)}
  <div class="sub hint">Co-op: ${o.couch ? 'both players' : 'you and a CPU partner'} against two CPUs. Team battle: ${o.couch ? 'P1 and P2 on opposite sides, each with a CPU' : 'two against two, you with a CPU partner'}.</div>
  <div class="btns"><button class="b" id="sGo">Start</button><button class="b ghost" id="sBack">Back</button></div></div>`;
  wireOptions(); $('sGo').onclick = () => start(o); $('sBack').onclick = mainMenu;
  const draw = () => {
    const c = castFor(picks, o.couch ? [0, 1] : [0]);
    $('sPick').innerHTML = o.couch ? pickHtml('Player 1', 0, c, [0, 1]) + pickHtml('Player 2', 1, c, [0, 1]) : pickHtml('Pick your fighter', 0, c, [0]);
    wirePick($('sPick'), (seat, f) => { picks[seat] = f; if (o.couch) picks[1 - seat] = castFor(picks, [seat, 1 - seat])[1 - seat]; savePicks(); draw(); });
  };
  draw();
}
try { const q = JSON.parse(localStorage.getItem('bakudan.pick')) || {}; for (const k of [0, 1]) if ([0, 1, 2, 3].includes(q[k])) picks[k] = q[k]; } catch { /* storage blocked */ }
const savePicks = () => { if (cfg.online) return; try { localStorage.setItem('bakudan.pick', JSON.stringify(picks)); } catch { /* storage blocked */ } };
function pickHtml(label, seat, c, people) {   // the four fighters; one somebody else is already playing is greyed out
  return `<label class="picklabel">${label}</label><div class="dudes">${NAMES.map((n, f) => { const owner = people.find((x) => x !== seat && c[x] === f);
    return `<button type="button" data-seat="${seat}" data-f="${f}" class="${c[seat] === f ? 'on' : ''}" ${owner !== undefined ? 'disabled' : ''}><img src="ui/face-${f}.png" alt=""><span>${n}</span></button>`; }).join('')}</div>`;
}
function wirePick(el, fn) { el.querySelectorAll('.dudes button').forEach((b) => { b.onclick = () => { sfx.place?.(); fn(+b.dataset.seat, +b.dataset.f); }; }); }
function lobbyChanged() {   // host: settle who has whom, show it, tell the friends
  const c = castFor(picks, here); showRoster(here, c);
  const el = $('lPick'); if (el) { el.innerHTML = pickHtml('Pick your fighter', 0, c, here); wirePick(el, (seat, f) => { picks[0] = f; lobbyChanged(); }); }
  net?.sendLobby?.({ c, here });
}
function guestLobby(d) {
  const el = $('oPick'); if (!el || !d) return;
  el.innerHTML = pickHtml('Pick your fighter', mySlot, d.c, d.here);
  wirePick(el, (seat, f) => net?.sendPick(f));
  $('oMsg').textContent = `Joined as ${NAMES[d.c[mySlot]]}. Waiting for the host to start…`;
}
function start(o) { startAudio(); leaveNet(); Object.assign(cfg, o); wins.fill(0); round = 0; mySlot = 0; menu.innerHTML = ''; mode = 'play'; isHost = true; paused = false; newRound(); }
function togglePause() {
  if (view?.champ && view.winner !== null) return;
  if (net && !isHost) {   // a guest cannot pause the host's game, but can leave it
    if (menu.innerHTML) { menu.innerHTML = ''; return; }
    menu.innerHTML = `<div class="panel"><div class="title" style="font-size:44px">退出<small>LEAVE THE MATCH?</small></div><div class="btns" style="margin-top:22px"><button class="b" id="gStay">Keep playing</button><button class="b ghost" id="gLeave">Leave to menu</button></div></div>`;
    $('gStay').onclick = () => { hush(); menu.innerHTML = ''; }; $('gLeave').onclick = () => { leaveNet(); clearDyn(); mainMenu(); };
    return;
  }
  paused = !paused; if (!paused) { hush(); menu.innerHTML = ''; return; }
  menu.innerHTML = `<div class="panel"><div class="title" style="font-size:54px">一時停止<small>PAUSED</small></div><div class="btns" style="margin-top:22px"><button class="b" id="pR">Resume</button><button class="b alt" id="pH">How to play</button><button class="b ghost" id="pM">${musicLabel()}</button><button class="b ghost" id="pS">${sfxLabel()}</button><button class="b ghost" id="pG">Can't see the level?</button><button class="b ghost" id="pQ">Quit to menu</button></div></div>`;
  $('pM').onclick = (e) => { toggleMusic(); e.currentTarget.textContent = musicLabel(); };
  $('pS').onclick = (e) => { toggleSfx(); e.currentTarget.textContent = sfxLabel(); };
  $('pG').onclick = (e) => { setSafe((safe + 1) % 3); if (safe === 0) { e.currentTarget.textContent = 'Full graphics - reloading'; location.reload(); } else e.currentTarget.textContent = safe === 1 ? 'Effects off (tap again if still dark)' : 'Simple graphics on'; };
  $('pH').onclick = () => {   /* read it paused: the round waits until you come back */
    menu.innerHTML = `<div class="panel"><div class="title" style="font-size:34px">遊び方<small>HOW TO PLAY</small></div><div class="helplines">${howToLines()}</div><div class="btns" style="margin-top:14px"><button class="b" id="hOk">Got it</button></div></div>`;
    $('hOk').onclick = () => { paused = false; togglePause(); };
  };
  $('pR').onclick = togglePause; $('pQ').onclick = () => { leaveNet(); clearDyn(); mainMenu(); };
}
/* The page's BACK button (arcade/fit.js) leaves at once. During a match a stray tap must not end the game: pause and ask first. */
let leaving = false;
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('#fsBack'); if (!b || leaving || mode !== 'play') return;
  e.stopPropagation(); e.preventDefault();
  if (!paused && !(net && !isHost)) paused = true;
  menu.innerHTML = `<div class="panel"><div class="title" style="font-size:44px">退出<small>LEAVE THE MATCH?</small></div><div class="btns" style="margin-top:22px"><button class="b" id="xStay">Keep playing</button><button class="b ghost" id="xLeave">Leave</button></div></div>`;
  $('xStay').onclick = () => { hush(); paused = false; menu.innerHTML = ''; shownEnd = ''; };   // shownEnd: a champion screen this question covered is drawn again
  $('xLeave').onclick = () => { leaving = true; leaveNet(); b.click(); setTimeout(() => { leaving = false; clearDyn(); mainMenu(); }, 700); };
}, true);
function leaveNet() { if (cfg.online) { for (const k of Object.keys(picks)) delete picks[k]; try { Object.assign(picks, JSON.parse(localStorage.getItem('bakudan.pick')) || {}); } catch { /* storage blocked */ } } netTry++; try { if (net) netGone = Promise.race([net.leave(), new Promise((r) => setTimeout(r, 1500))]); } catch { /* already gone */ } net = null; cfg.online = false; for (const k of Object.keys(remote)) delete remote[k]; }
let netTry = 0, netGone = null;   // netTry: every room we open or leave gets a new number, and an old room's late answers are ignored. netGone: the last goodbye, waited for before the next room opens
function onlineMenu() {
  menu.innerHTML = `<div class="panel"><div class="title" style="font-size:52px">オンライン<small>ONLINE</small></div><div class="sub">No server: browsers connect directly. One person hosts and shares the 4-letter code.</div>
  <div class="btns"><button class="b" id="oHost">Host a room</button><input class="code" id="oCode" maxlength="4" placeholder="CODE"><button class="b alt" id="oJoin">Join with code</button><button class="b ghost" id="oBack">Back</button></div><div class="sub" id="oMsg"></div><div id="oPick"></div></div>`;
  $('oBack').onclick = () => { leaveNet(); mainMenu(); }; $('oHost').onclick = hostRoom; $('oJoin').onclick = () => joinRoom($('oCode').value.trim().toUpperCase());
}
async function hostRoom() {
  const msg = $('oMsg'); msg.textContent = 'Opening a room…'; startAudio(); leaveNet(); const mine = netTry, live = () => mine === netTry;
  try {
    const { openRoom, newCode } = await import('./net.js'); await netGone; if (!live()) return; const code = newCode();
    for (const k of Object.keys(picks)) if (k !== '0') delete picks[k];
    const room = await openRoom(code, true, { onRoster: (r) => { if (!live()) return; for (const k of Object.keys(picks)) if (!r.includes(+k)) delete picks[k]; here = r; lobbyChanged(); }, onPick: (seat, f) => { if (mode === 'play' || here.some((x) => x !== seat && picks[x] === f)) return; picks[seat] = f; lobbyChanged(); }, onInput: (s, d) => { if (d.b && !remote[s]?.b) remoteTap[s] = true; remote[s] = d; remoteAt[s] = performance.now(); }, onLeave: (s) => { delete remote[s]; } });
    if (!live()) { room.leave(); return; } net = room;
    cfg.online = true; cfg.couch = false; isHost = true; mySlot = 0;
    const sheet = !!navigator.share && matchMedia('(pointer:coarse)').matches;   // a phone opens its own share sheet, everything else copies the link: the button says which
    menu.innerHTML = `<div class="panel setup room"><div class="title" style="font-size:44px">ROOM<small>SHARE THIS CODE</small></div><div class="roomcode">${code}</div><button class="b alt" id="lLink">${sheet ? 'Send invite link' : 'Copy invite link'}</button><div class="pill roster" id="lobbyRoster"></div><div id="lPick"></div>
    <div class="sub">Friends choose Online, then Join, and type the code. Co-op puts you and the first friend on one team.</div>${optionsHtml()}<div class="btns"><button class="b" id="lGo">Start match</button><button class="b ghost" id="lBack">Cancel</button></div></div>`;
    here = [0]; lobbyChanged();
    $('lLink').onclick = async (e) => {
      const b = e.currentTarget, url = `${location.origin}${location.pathname}?join=${code}`;
      try { if (sheet) { b.textContent = 'Pick who to send it to'; await navigator.share({ title: 'Bakudan Bash', url }); b.textContent = 'Send it again'; return; } await navigator.clipboard.writeText(url); b.textContent = 'Link copied - send it to a friend'; }
      catch (err) { b.textContent = err?.name === 'AbortError' ? 'Send invite link' : url; }
    };
    wireOptions(); $('lGo').onclick = () => { wins.fill(0); round = 0; menu.innerHTML = ''; mode = 'play'; newRound(); }; $('lBack').onclick = () => { leaveNet(); mainMenu(); };
  } catch (e) { if (!live()) return; msg.textContent = 'Could not open a room (' + (e.message || e) + '). Check your connection.'; net = null; }
}
function showRoster(here, c = cast) {   // who is in the room: a lit badge per person, a faded one per seat a CPU will take
  const el = $('lobbyRoster'); if (!el) return;
  el.innerHTML = `${[0, 1, 2, 3].map((i) => `<img src="ui/badge-${c[i]}.svg" alt="${NAMES[c[i]]}${here.includes(i) ? '' : ' (CPU)'}" class="${here.includes(i) ? 'in' : ''}">`).join('')}<span>${here.length} of 4 here: ${here.map((i) => (i ? NAMES[c[i]] : 'You')).join(', ')}</span>`;
}
async function joinRoom(code, invited = false) {
  const msg = $('oMsg'); if (code.length !== 4) { msg.textContent = 'Type the 4-letter code.'; return; } msg.textContent = 'Looking for the room…'; startAudio(); leaveNet(); const mine = netTry, live = () => mine === netTry;
  try {
    const { openRoom } = await import('./net.js'); await netGone; if (!live()) return; let done = false;
    const room = await openRoom(code, false, { onWelcome: (s) => { if (!live()) return; done = true; mySlot = s; cfg.online = true; isHost = false; msg.textContent = `Joined as ${NAMES[cast[s]]}. Waiting for the host to start…`; }, onFull: () => { if (live()) { done = true; msg.textContent = 'That room is full.'; } }, onSnap: (s) => { if (live()) onSnap(s); }, onLobby: (d) => { if (live()) guestLobby(d); }, onHostGone: () => { if (!live()) return; leaveNet(); clearDyn(); mainMenu(); showBanner('接続終了', 'The host left the game', '#ffffff', 4000); } });
    if (!live()) { room.leave(); return; } net = room;
    setTimeout(() => { if (!done && live()) { msg.textContent = invited ? 'That game may have ended. Ask your friend for a new link, or host one yourself.' : 'No room answered to that code. Check it and try again.'; leaveNet(); } }, 15000);
  } catch (e) { if (!live()) return; msg.textContent = 'Could not connect (' + (e.message || e) + ').'; net = null; }
}

/* ------------------------------------------------------------------- a controller in the menus: D-pad or stick picks, A presses, Start pauses */
const padWas = {};
function padMenu() {
  const p = navigator.getGamepads?.()[0]; if (!p) return;
  const y = p.axes[1] || 0, now = { up: !!p.buttons[12]?.pressed || y < -0.6, down: !!p.buttons[13]?.pressed || y > 0.6, a: !!p.buttons[0]?.pressed, start: !!p.buttons[9]?.pressed };
  const hit = (k) => now[k] && !padWas[k];
  if (hit('start') && mode === 'play') togglePause();
  else if (menu.innerHTML) {
    const bs = [...menu.querySelectorAll('button')].filter((b) => b.offsetParent && !b.disabled), at = bs.indexOf(document.activeElement);
    if (bs.length) {
      if (hit('down') || hit('up')) bs[(at + (hit('down') ? 1 : bs.length - (at < 0 ? 0 : 1))) % bs.length].focus();
      else if (hit('a')) { const n = performance.now(); if (n < champGuard) champGuard = Math.max(champGuard, n + 500); else (at < 0 ? bs[0] : bs[at]).click(); }   // still tapping the bomb: wait until the tapping stops
    }
  }
  Object.assign(padWas, now);
}

/* ---- if the level draws black on this GPU: 0 = full graphics, 1 = no shadows or post effects, 2 = unlit materials. Found by looking at our own picture. */
let safe = 0, darkLooks = 0, lookAt_ = 0;
try { safe = Math.min(2, +localStorage.getItem('bakudan.safe') || 0); } catch { /* storage blocked */ }
const unlit = new Map();
function makeUnlit() {
  scene.traverse((o) => {
    const m = o.material; if (!o.isMesh || !m || Array.isArray(m) || !m.isMeshStandardMaterial) return;
    let b = unlit.get(m.uuid);
    if (!b) { b = new THREE.MeshBasicMaterial({ map: m.map, color: m.color, transparent: m.transparent, opacity: m.opacity, side: m.side }); unlit.set(m.uuid, b); }
    o.material = b;
  });
}
function setSafe(n) {
  safe = n; darkLooks = 0;
  try { localStorage.setItem('bakudan.safe', String(n)); } catch { /* storage blocked */ }
  renderer.shadowMap.enabled = n === 0; sun.castShadow = n === 0;
  scene.traverse((o) => { if (o.material && !Array.isArray(o.material)) o.material.needsUpdate = true; });
}
if (safe) setSafe(safe);
const probe = document.createElement('canvas'); probe.width = 48; probe.height = 32;
const probeCtx = probe.getContext('2d', { willReadFrequently: true });
function lookAtPicture(nowMs) {   // right after a frame is drawn: is the middle of the board nearly all black?
  if (safe >= 2 || mode !== 'play' || menu.innerHTML || nowMs < lookAt_ || window.__bbNoDraw) return;
  lookAt_ = nowMs + 900;
  try {
    probeCtx.drawImage(canvas, canvas.width * 0.28, canvas.height * 0.38, canvas.width * 0.44, canvas.height * 0.4, 0, 0, 48, 32);
    const d = probeCtx.getImageData(0, 0, 48, 32).data; let dark = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 75) dark++;
    darkLooks = dark > 48 * 32 * 0.72 ? darkLooks + 1 : 0;
  } catch { return; }
  if (darkLooks >= 2) { setSafe(safe + 1); lookAt_ = nowMs + 1800; feedLine(safe === 1 ? 'The level was drawing dark. Turning effects off.' : 'Switched to simple graphics so you can see.', '#ffd166'); }
}
// Lights out: after a few seconds the lights go off for a while, come back, and go again. You play it from memory.
function lights(v) {
  let b = 1;
  if (v && v.dark && mode === 'play' && v.winner === null && !paused) {
    const t = (v.t || 0) - 6, u = t % 11;
    if (t >= 0 && u < 5.5) b = u < 0.5 ? (Math.floor(u * 14) % 2 ? 0.7 : 0.12) : u > 5 ? (Math.floor(u * 14) % 2 ? 0.6 : 0.1) : 0.045;
  }
  const f = b === 1 ? '' : `brightness(${b})`; if (canvas.style.filter !== f) canvas.style.filter = f;
}

/* ---------------------------------------------------------------------------------------- main loop */
let last = performance.now(), hudT = 0, sendT = 0, inT = 0, lastInp = '';
function frame(nowMs) {
  requestAnimationFrame(frame);   // first, so one throw in a frame (a missing model, a bad snapshot) costs one frame, not the whole game
  const dt = Math.min(0.1, (nowMs - last) / 1000); last = nowMs; const now = nowMs / 1000;
  if (mode === 'play' && !paused && g && isHost) {
    const out = !cfg.online && g.winner === null && !g.players[0].alive && !(cfg.couch && g.players[1].alive), bored = out && (g.practice || rimQuiet > 6), speed = bored ? 3 : help ? first.k : 1; if (out && g.players[0].rim) rimQuiet += dt;   // from the wall you play on; only somebody who has put the phone down gets the fast forward
    { const kf = $('kofeed'); let feedOn = false; if (bored && kf.children.length) { const cs = getComputedStyle(kf); feedOn = cs.display !== 'none' && cs.visibility !== 'hidden'; } $('ff').hidden = !bored || feedOn; }   // one place, one message at a time: the KO line waits while a feed line shows (B56)
    if (hitHold > 0) { hitHold -= dt; acc = 0; } else if (nowMs < startHold) acc = 0; else acc += dt * speed;   // nobody moves until GO
    let n = 0; while (acc >= DT && n++ < 6 * speed) { simStep(); acc -= DT; } if (net) { sendT += dt; if (sendT > 0.045) { sendT = 0; net.sendSnap(encode()); } } }
  if (mode === 'play' && net && !isHost) { inT += dt; const i = localInput(0); if (tapped[0]) { i.b = 1; tapped[0] = false; } if (i.b) howDone(); const s = JSON.stringify(i); if (s !== lastInp || inT > 0.25) { lastInp = s; inT = 0; net.sendInput(i); } }
  $('netwait').hidden = !(mode === 'play' && net && !isHost && nowMs - lastSnap > 2500);   // the host paused, hid their tab or lost their line
  padMenu(); duck(paused); $('pauseBtn').hidden = mode !== 'play'; showStandings(view); bell(view); if (mode !== 'play') $('ff').hidden = true;
  firstTick(dt); follow(dt);
  if (view) { sync(view, dt, now); hudT += dt; if (hudT > 0.15 && mode === 'play') { hudT = 0; drawHud(); } }
  fx?.update(dt, camera);
  popTick(dt); juiceTick(dt); sparks.update(dt); fuseSparks.update(dt); debris.update(dt); petals.update(dt); snow.update(dt); petalTick(dt);
  shake = Math.max(0, shake - dt * 2.2); const b = camera.userData.base, sh = shake * shake * 0.35;
  const sk = camShake(sh / 2, 0.14); camera.position.set(b.x + sk[0], b.y + sk[1], b.z + sk[2]); camera.lookAt(camera.userData.look);
  pier?.update(dt, dt * 1000, mode === 'play' && !paused, camera);
  warm.intensity = 26 + Math.sin(now * 3) * 3;
  if (safe === 2) makeUnlit();
  if (!window.__bbNoDraw) { if (safe) renderer.render(scene, camera); else post.render(); lookAtPicture(nowMs); }   /* the online test runs three games at once and skips the drawing */
  lights(view);
}
(async () => {   // the title screen shows the level behind the menu
  try { await loadModels(); } catch { /* stand-ins */ }
  g = makeGame(7, 0); g.players.forEach((p) => { p.alive = true; }); buildLevel(g); view = g; g.items.push({ x: 3, y: 1, type: 'kick', born: 0 }, { x: 11, y: 11, type: 'fire', born: 0 });
  mainMenu(); document.body.classList.remove('booting'); requestAnimationFrame(frame);
  if (new URLSearchParams(location.search).get('short') === '1') { setRound(12); start({ couch: false, online: false, map: 0, rules: 'ffa', target: 1, cpu: 'easy', rivals: '1' }); }   // ?short=1: straight into a one-round match against one CPU that ends within a minute (sudden death at 12 s), with the real result screen and rematch
  const invite = (new URLSearchParams(location.search).get('join') || '').toUpperCase();   // opened from a friend's invite link
  if (/^[A-Z]{4}$/.test(invite)) { history.replaceState(null, '', location.pathname); onlineMenu(); $('oCode').value = invite; joinRoom(invite, true); }   // used once: a refresh is a normal visit
})();
window.__bb = { get tip() { return hand.last ? tip.k : ''; }, first, get fx() { return fx; }, get pier() { return pier; }, backend: BACKEND, start, renderer, get g() { return g; }, get view() { return view; }, hasModel, cfg, wins, mainMenu };

/* the start card never runs off the screen (B48): if it is taller than the room, it is zoomed down to fit; it is measured again whenever the menu changes or the screen turns */
{ const mnu = document.getElementById('menu'), fitCard = () => { const pn = mnu.querySelector('.panel'); if (!pn) return; pn.style.zoom = ''; const h = pn.getBoundingClientRect().height, room = innerHeight - 40; if (h > room) pn.style.zoom = Math.max(0.4, room / h).toFixed(3); };
  new MutationObserver(fitCard).observe(mnu, { childList: true }); addEventListener('resize', fitCard); addEventListener('orientationchange', () => setTimeout(fitCard, 200)); fitCard(); }

