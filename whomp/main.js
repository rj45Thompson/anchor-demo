import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CamSetup, FakeSource, cursor, plate } from '../gameui/camsetup.js';
import { beep, noise, jingle, thunk, cue, music } from '../audio/arcade/api.js';
import { shake, damp, fitFov, distToFit } from '../camkit/camkit.js';
import { farm, groundTex } from './farm.js';
import { helpLine } from '../gameui/helpline.js';
import { friend } from '../gameui/friend.js';
import { again, pauseMenu } from '../gameui/again.js';
import { CountIn } from '../gameui/countin.js';
import { Lane, ROUND, HOLES, level, waveOf, resting } from './core.js';
import { endStage } from '../gameui/endstage.js';
const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search);
for (const [k, v] of [['--plate', plate('#e8dcc0', '#14100c', '#8a7d63')], ['--platedn', plate('#cdbf9d', '#14100c', '#8a7d63')], ['--plateq', plate('#3a3026', '#e8dcc0', '#b3441f')]]) document.documentElement.style.setProperty(k, v);
import { rivals, lanesFor, nameOf, wobble, rivalButton, winner } from '../gameui/cpu.js'; import { fewer } from '../gameui/fewer.js'; import { leaving } from '../core/leave/leave.js'; import { Sound } from '../audio/sound.js'; import { title } from '../gameui/title.js';
const r = new T.WebGLRenderer({ canvas: $('c'), antialias: true }), hud = $('h'), g = hud.getContext('2d');
const out = leaving({ renderer: r, sounds: [() => Sound.all] });   // left: loop and sound stop, the graphics memory is given back; put aside by Back: the round waits
r.toneMapping = T.ACESFilmicToneMapping; r.setScissorTest(true); r.debug.checkShaderErrors = false;   /* asking for the shader log stops the picture */ r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(); { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#4f98d8'); gr.addColorStop(.55, '#a9d6f0'); gr.addColorStop(1, '#f6ecc8'); x.fillStyle = gr; x.fillRect(0, 0, 4, 256); const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; scene.background = tx; }
scene.fog = new T.Fog(0xcfe6ee, 12, 40);
scene.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5;
const sun = new T.DirectionalLight(0xfff1d0, 2.6); sun.position.set(-3, 7, 4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -7, near: 1, far: 30 }); sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.06; scene.add(sun.target);
scene.add(sun, new T.HemisphereLight(0xbfe2ff, 0x4a6a2a, 0.6));
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const names = ['burrow-hole', 'mole-normal', 'mole-golden', 'mole-helmet', 'mole-bomb', 'mallet', 'prize-star', 'farm-scarecrow', 'hill-meadow', 'broadleaf-trees', 'bushes-and-mushrooms', 'stump-and-log', 'barrel'];
const GL = Object.fromEntries(await Promise.all(names.map(async (n) => [n, (await loader.loadAsync(`models/${n}.glb`)).scene])));
const GROUND = new T.Plane(new T.Vector3(0, 1, 0), 0.02);   // keeps everything above the lawn: a mole only shows once it is out of the hole
function fit(src, size, byHeight = true, clip = false) {
  const m = src.clone(true), b = new T.Box3().setFromObject(m), s = b.getSize(new T.Vector3()), k = size / (byHeight ? s.y : Math.max(s.x, s.z));
  m.scale.multiplyScalar(k); m.position.set(-(b.max.x + b.min.x) / 2 * k, -b.min.y * k, -(b.max.z + b.min.z) / 2 * k);
  m.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; } });
  const o = new T.Group(); o.add(m); o.userData.size = s.multiplyScalar(k); return o;
}
const SPACE = 40, HX = 0.95, HZ = [-2.05, 0, 2.05], MOLE_H = 1.3;
// tall pictures: two holes across, three deep. Wide pictures: three across, two deep, so the lawn is full
const holePos = (k, i = 0) => rigs[i]?.wide ? new T.Vector3(HZ[Math.floor(k / 2)], 0, k % 2 ? 0.95 : -1.05) : new T.Vector3((k % 2 ? 1 : -1) * HX, 0, HZ[Math.floor(k / 2)]);
const KINDS = ['mole', 'gold', 'helmet', 'decoy'], SRC = { mole: 'mole-normal', gold: 'mole-golden', helmet: 'mole-helmet', decoy: 'mole-bomb' };
const rigs = [];
const YAW = 1.14, REACH = 1.55, FACE = 0.54;   // the hammer: the handle comes from the player's side, a little from the right; from the hand to the middle of the head; from there to its flat face
const crumbG = new T.DodecahedronGeometry(0.07), crumbM = [0x6b4226, 0x8a5a34].map((c) => new T.MeshStandardMaterial({ color: c, roughness: 1 })), dustG = new T.RingGeometry(0.62, 1, 40);
const lawnMat = [false, true].map((w) => new T.MeshStandardMaterial({ map: groundTex(w, (k) => [w ? HZ[Math.floor(k / 2)] : (k % 2 ? 1 : -1) * HX, w ? (k % 2 ? 0.95 : -1.05) : HZ[Math.floor(k / 2)]]), roughness: 1 }));
for (let i = 0; i < 4; i++) {
  const X = i * SPACE, root = new T.Group(); root.position.x = X; scene.add(root);
  const lawn = new T.Mesh(new T.PlaneGeometry(40, 40), lawnMat[0]); lawn.rotation.x = -Math.PI / 2; lawn.receiveShadow = true; root.add(lawn);
  const set3 = farm(root, GL, fit);   // the farm round the holes
  const moles = [], holes = [];
  for (let k = 0; k < HOLES; k++) {
    const hp = holePos(k), hole = fit(GL['burrow-hole'], 1.4, false); hole.position.copy(hp); root.add(hole); holes.push(hole);
    const set = {}; for (const kd of KINDS) { const m = fit(GL[SRC[kd]], MOLE_H * (kd === 'gold' ? 0.95 : 1), true, true); m.position.copy(hp); m.visible = false; root.add(m); set[kd] = m; }
    moles.push(set);
  }
  const crumbs = Array.from({ length: 24 }, (_, j) => { const m = new T.Mesh(crumbG, crumbM[j % 2]); m.visible = false; root.add(m); return { m, v: new T.Vector3(), life: 0 }; }), dust = [0, 1, 2].map(() => { const m = new T.Mesh(dustG, new T.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, depthWrite: false, side: T.DoubleSide })); m.rotation.x = -Math.PI / 2; m.visible = false; root.add(m); return { m, t: 9 }; });
  const mallet = fit(GL.mallet, 1.9, false); mallet.visible = false; const pivot = new T.Group(); pivot.add(mallet); pivot.rotation.order = 'YXZ'; pivot.rotation.y = -YAW; mallet.rotation.x = Math.PI / 2; mallet.position.set(-0.95, 0, -0.345); root.add(pivot);   // the model lies on its cheek: a quarter turn about the handle puts a flat face down
  const stars = []; for (let s = 0; s < 14; s++) { const st = fit(GL['prize-star'], 0.28, false); st.visible = false; root.add(st); stars.push({ m: st, v: new T.Vector3(), life: 0 }); }
  rigs.push({ lawn, set3, crumbs, dust, ko: [], seen: [], wide: false, X, root, moles, holes, mallet, pivot, swing: null, stars, cam: new T.PerspectiveCamera(48, 1, 0.1, 100), shake: 0, flash: 0, hp: Array.from({ length: HOLES }, () => ({ rise: 0, sink: 0, squash: 0 })) });
}
let hitLog = [], W = 0, H = 0, mode = 'menu', n = 1, lanes = [], t = 0, hub = null, lock = null, cur = [], fx = [], cells = [], over = null;
let best = +localStorage.getItem('whomp-best') || 0; $('best').textContent = best ? `BEST LANE: ${best}` : '';
function size() { const d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; r.setPixelRatio(d); r.setSize(W, H, false); hud.width = W * d; hud.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); layout(); }
function layout() {
  const cols = n === 1 ? 1 : n === 2 ? (W > H ? 2 : 1) : n === 3 ? (W > H ? 3 : 2) : (W > H ? 4 : 2), rows = Math.ceil(n / cols), cw = W / cols, ch = H / rows; cells = [];
  for (let i = 0; i < n; i++) cells.push({ x: (i % cols) * cw, y: Math.floor(i / cols) * ch, w: cw, h: ch });
  for (let i = 0; i < cells.length; i++) placeCam(i, 0);
}
// the end of a round: the farm in full light, one podium, the moles you hit dizzy in a heap, the best of them with its points
const END = await endStage(scene, loader, { base: '../', renderer: r, free: () => mode !== 'play' || ci.on || resting(t) || lanes.every((L) => L.holes.every((h) => !h)), ball: () => { const o = new T.Group(), k = new T.Group(), a = fit(GL.mallet, 0.62, false); a.position.x = -0.24; k.add(a); k.rotation.z = -Math.PI / 2; o.add(k); o.traverse((e) => { e.castShadow = false; }); o.userData.held = true; return o; } });
const NAMES = { mole: 'MOLE', gold: 'GOLDEN MOLE', helmet: 'HELMET MOLE' };
function heapUp() {
  const top = hitLog.reduce((a, q) => (q.pts > (a?.pts ?? 0) ? q : a), null); if (!top) return null; const pick = [top], n0 = { gold: 0, helmet: 0, mole: 0 }; for (const q of hitLog) n0[q.kind]++; n0[top.kind]--;
  for (const kd of ['mole', 'helmet', 'gold', 'mole', 'helmet', 'mole', 'mole', 'gold', 'helmet', 'mole']) if (n0[kd]-- > 0) pick.push({ kind: kd });
  return { top, tag: `BEST HIT +${top.pts}`, col: lanes.length > 1 ? P[top.i] : '#ffe27a', made: pick.slice(0, 6).map((q) => { const o = fit(GL[SRC[q.kind]], 1); o.traverse((e) => { e.castShadow = false; }); return o; }), star: () => { const q = fit(GL['prize-star'], 0.09, false); q.traverse((e) => { if (e.isMesh) { e.castShadow = false; e.material = starMat(e.material, 0xffd24a); } }); return q; } };
}
function placeCam(i, now) {
  const c = cells[i], rg = rigs[i], cam = rg.cam, asp = c.w / c.h, wide = asp > 1.25; cam.aspect = asp; cam.fov = fitFov(46, asp, 40, 78); cam.updateProjectionMatrix();
  if (wide !== rg.wide || !rg.laid) { rg.wide = wide; rg.laid = true; rg.lawn.material = lawnMat[+wide]; rg.fresh = true; rg.set3.layout(wide, Array.from({ length: HOLES }, (_, k) => holePos(k, i))); for (let k = 0; k < HOLES; k++) { const p = holePos(k, i); rg.holes[k].position.copy(p); for (const kd of KINDS) rg.moles[k][kd].position.copy(p); } }
  const el = wide ? 0.57 : 0.66, tan = Math.tan(cam.fov * Math.PI / 360), d = wide ? Math.max(distToFit(2.95, cam.fov, asp), 2.4 / tan) : Math.max(distToFit(1.8, cam.fov, asp) + 2.1, 4.6, 2.75 / tan)   /* the front holes stand 2 m nearer than the middle: they set the distance */, [sx, sy] = shake(rg.shake, 0.18, now / 1000 + i * 3);
  cam.position.set(rg.X + sx, Math.sin(el) * d + sy, Math.cos(el) * d); cam.lookAt(rg.X + sx * 0.5, wide ? 1.12 : 0.8, wide ? -0.1 : 0); cam.updateMatrixWorld(true);
}
addEventListener('resize', size); size();
// where a hole is on its player's screen cell, in pixels from the cell corner, and how big
const v3 = new T.Vector3();
function holeXY(i, k) {
  const c = cells[i], cam = rigs[i].cam, p = holePos(k, i); v3.set(rigs[i].X + p.x, 0.15, p.z).project(cam);
  const x = (v3.x * 0.5 + 0.5) * c.w, y = (-v3.y * 0.5 + 0.5) * c.h; v3.set(rigs[i].X + p.x + 0.7, 0.15, p.z).project(cam);
  return { x: c.x + x, y: c.y + y, r: Math.abs((v3.x * 0.5 + 0.5) * c.w - x) };
}
const pal = friend('whomp', 'Whomp Hollow'); let seed = 1;
let humans = 1, bots = [], demoT = 0, ci = new CountIn(q.get('demo') || q.get('seed'));
function start(players, h, l) {
  music('play'); again(false); END.close(); hitLog = [];
  humans = players; n = lanesFor(players); bots = Array.from({ length: n }, (_, i) => ({ t: 0.6 + Math.random() * 0.6, k: i - humans })); hub = h; lock = l; setup.round(h); mode = 'play'; t = 0; over = null; fx = []; ci.start();
  seed = +q.get('seed') || pal.seed(1 + ((Math.random() * 1e9) | 0)); lanes = Array.from({ length: n }, () => new Lane(seed));
  cur = Array.from({ length: n }, () => ({ l: { x: .5, y: .5, px: .5, py: .5, v: 0 }, r: { x: .5, y: .5, px: .5, py: .5, v: 0 } }));
  for (const rg of rigs) { rg.hp.forEach((h) => { h.rise = 0; h.sink = 0; h.squash = 0; }); rg.shake = 0; rg.flash = 0; rg.ko = []; rg.seen = []; rg.swing = null; rg.mallet.visible = false; }
  for (const rg of rigs) for (const h of rg.holes) h.visible = true;
  if (!thin) for (const rg of rigs) rg.set3.cast(n < 3);   // three or four small lanes: only what moves throws a shadow
  $('menu').hidden = true; $('pause').hidden = false; layout();
  window.__whomp = { end: END, get banner() { return waveT < 1.5 ? waveOf(t) + 1 : 0; }, get hits() { return hitLog; }, finish(s) { s?.slice(0, lanes.length).forEach((v, i) => { lanes[i].score = v; }); t = 1e9; }, get thin() { let cast = 0; rigs[0].root.traverse((o) => { cast += o.castShadow; }); return thin && !cast; }, lanes, cells: () => cells, holeXY, holeUV: (i, k) => { const p = holeXY(i, k), c = cells[i]; return { x: (p.x - c.x) / c.w, y: (p.y - c.y) / c.h }; }, get t() { return t; }, get clock() { return clk; }, get rigs() { return rigs; }, mode: () => mode, cur };
}
const setup = new CamSetup({ players: 4, source: q.get('fake') ? window.__fakeSource || (window.__fakeSource = new FakeSource((now) => (window.__pose ? window.__pose(now) : []))) : undefined, fallbackLabel: 'PLAY WITH MOUSE', onTouch: () => start(1, null, null), onReady: (h, l) => start(Math.max(1, l.n), h, l), onCancel: () => { $('menu').hidden = false; } });
window.__setup = setup;
const fresh = setup.o.onReady; $('cam').onclick = () => { setup.o.onReady = fresh; $('menu').hidden = true; setup.open(); };   // a pause lends onReady to the round it stopped
rivalButton($('cnt')); fewer();
const TT = title(scene, { wood: true }), tA = new T.Vector3(), tB = new T.Vector3(), tC = new T.Vector3();   // the title: a mole comes up, a finger taps it flat
document.querySelectorAll('#cnt .btn').forEach((b) => { b.onclick = () => { if (mode === 'menu' || mode === 'over') start(+b.dataset.n, null, null); }; });
$('pause').onclick = () => { mode = 'menu'; $('pause').hidden = true; if (hub) { setup.recalibrate(); setup.o.onReady = (h, l) => { hub = h; lock = l; mode = 'play'; $('pause').hidden = false; }; } else pauseMenu('WHOMP HOLLOW', () => { mode = 'play'; $('pause').hidden = false; }); };
// touch / mouse: every finger is a hand. A tap or a swipe over a hole whomps it: once per mole until the finger has left the hole (a helmet takes two taps, not one that rolls a pixel).
const under = new Map();
function pointer(e) {
  if (mode !== 'play' || hub || e.target.closest('button')) return;
  const i = cells.findIndex((c) => e.clientX >= c.x && e.clientX < c.x + c.w && e.clientY >= c.y && e.clientY < c.y + c.h); if (i < 0 || i >= humans) { under.delete(e.pointerId); return; }   // a rival's half is the rival's
  const was = e.type === 'pointerdown' ? null : under.get(e.pointerId), now = new Map(); under.set(e.pointerId, now);
  for (let k = 0; k < HOLES; k++) { const h = holeXY(i, k); if (Math.hypot(e.clientX - h.x, (e.clientY - h.y) * 1.2) < h.r * 1.25) { const mole = lanes[i].holes[k], id = i * HOLES + k; now.set(id, mole); if (!was || !was.has(id) || was.get(id) !== mole) strike(i, k); } }
  cur[i].r.x = (e.clientX - cells[i].x) / cells[i].w; cur[i].r.y = (e.clientY - cells[i].y) / cells[i].h;
}
addEventListener('pointerdown', pointer); addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') pointer(e); });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (e) => under.delete(e.pointerId));
let acted = false;
function strike(i, k) {
  if (i < humans && lanes[i]?.holes[k]) acted = true;
  const L = lanes[i], was = L.holes[k], res = L.strike(k, t); if (!res) return; const rg = rigs[i], p = holePos(k, i), kind = was.kind, hp = rg.hp[k];
  rg.swing = { k, t: 0, hard: res !== 'dink' }; if (res !== 'dink') { rg.ko[k] = { kind, t: 0 }; puff(rg, p, 7); } hp.squash = 1; const c = cells[i], h = holeXY(i, k);
  if (res === 'wrong') { rg.shake = 1.1; rg.flash = 1; thunk(); beep(70, 0.5, 'sawtooth', 0.07, 0, -30); noise(0.4, 0.09, 0, 500); fx.push({ x: h.x, y: h.y - h.r * 0.75, t: 0, txt: '-25', col: '#ff6a4a' }); navigator.vibrate?.(90); burst(rg, p, 8, 0xff5a2a); }
  else if (res === 'dink') { rg.shake = 0.35; beep(900, 0.08, 'square', 0.05); beep(1300, 0.06, 'square', 0.04, 0.03); fx.push({ x: h.x, y: h.y - h.r * 0.75, t: 0, txt: 'DINK', col: '#cfd3e0' }); navigator.vibrate?.(14); }
  else { const pts = L.lastGain; hitLog.push({ i, kind, pts }); rg.shake = res === 'gold' ? 0.9 : 0.55; thunk(); beep(420 + L.combo * 35, 0.12, 'triangle', 0.08, 0.04); if (res === 'gold') { jingle(); burst(rg, p, 14, 0xffd24a); } else burst(rg, p, 7, 0xffe9a0); fx.push({ x: h.x, y: h.y - h.r * 0.75, t: 0, txt: `+${pts}`, col: res === 'gold' ? '#ffe27a' : '#fff2a0', big: 1, st: Array.from({ length: res === 'gold' ? 12 : 8 }, (_, j) => ({ a: j * 6.283 / (res === 'gold' ? 12 : 8) + Math.random() * 0.4, v: 70 + Math.random() * 70 })) }); if (res === 'gold') fx.push({ x: h.x, y: h.y - h.r * 1.5, t: 0.1, txt: 'GOLD!', col: '#fff' }); navigator.vibrate?.(14); if (L.combo >= 3 && L.combo % 3 === 0) fx.push({ x: c.x + c.w / 2, y: c.y + c.h * 0.16, t: 0, txt: `COMBO x${L.mult}`, col: '#ffb347', big: 1 }); }
}
const starMats = {}, starMat = (m, col) => starMats[col] || (starMats[col] = Object.assign(m.clone(), { color: new T.Color(col), emissive: new T.Color(col), emissiveIntensity: 0.5 }));
// dirt out of a hole: a few crumbs as a mole pushes up, more and a ring of dust when the mallet lands
function puff(rg, p, nn, ring = true) {
  for (const c of rg.crumbs) { if (c.life > 0 || nn <= 0) continue; nn--; const a = Math.random() * 6.283, v = 0.8 + Math.random() * 1.2; c.life = 0.6; c.m.position.set(p.x + Math.cos(a) * 0.45, 0.35, p.z + Math.sin(a) * 0.45); c.v.set(Math.cos(a) * v, 1.8 + Math.random() * 1.8, Math.sin(a) * v); c.m.visible = true; }
  if (ring) { const d = rg.dust.reduce((a, b) => (b.t > a.t ? b : a)); d.t = 0; d.m.position.set(p.x, 0.32, p.z); }
}
function burst(rg, p, nn, col) {
  let made = 0; for (const s of rg.stars) { if (s.life > 0 || made >= nn) continue; made++; s.life = 0.7; s.m.position.set(p.x, 0.7, p.z); s.v.set((Math.random() - 0.5) * 3.2, 2.4 + Math.random() * 2, (Math.random() - 0.5) * 3.2); s.m.visible = true; s.m.traverse((o) => { if (o.isMesh) { o.material = starMat(o.material, col); } }); }
}
function hands(dt, now) {
  const ps = hub.poll(now);
  for (let i = 0; i < n; i++) {
    const p = ps[i]; if (!p) continue; const c = cursor(p, lock, i);
    for (const s of ['l', 'r']) {
      const h = cur[i][s], nx = c[s].x, ny = c[s].y;
      if (nx !== h.x || ny !== h.y) { h.v = Math.hypot(nx - h.px, ny - h.py) / Math.max(dt, 1 / 60); h.px = nx; h.py = ny; }
      h.x = nx; h.y = ny;
      if (h.v > 0.9) for (let k = 0; k < HOLES; k++) { const ho = holeXY(i, k), cx = cells[i].x + h.x * cells[i].w, cy = cells[i].y + h.y * cells[i].h; if (Math.hypot(cx - ho.x, (cy - ho.y) * 1.1) < ho.r * 1.35) strike(i, k); }
    }
  }
}
function botTick(dt) {   // a rival whomps like a person: it needs a moment to see a mole, misses some, sometimes smacks a bomb
  for (let i = humans; i < n; i++) { const L = lanes[i], b = bots[i]; b.t -= dt; if (b.t > 0) continue; b.t = 0.5 + Math.random() * 0.45 + 0.08 * b.k;
    const ks = [...L.holes.keys()].filter((k) => { const h = L.holes[k]; return h && !h.hit && h.age > 0.3 + Math.random() * 0.25 && (h.kind !== 'decoy' || Math.random() < 0.1); });
    if (!ks.length || Math.random() < 0.22 + 0.04 * b.k) continue; strike(i, ks.sort((a, c) => (L.holes[c].kind === 'gold') - (L.holes[a].kind === 'gold'))[0]); } }
let clk = null; const twin = document.createElement('div'); twin.innerHTML = '<span></span><span></span>'; twin.hidden = true; twin.setAttribute('aria-hidden', 'true'); twin.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;color:transparent;font:700 26px Impact,sans-serif;white-space:nowrap'; document.body.append(twin);   // the clock and the score are painted: these unseen words tell the lobby's back tab where they stand
for (const s of twin.children) s.style.cssText = 'position:absolute;top:10px;left:12px';
setInterval(() => { twin.hidden = mode !== 'play'; if (twin.hidden || !lanes[0] || !clk) return; const [a, b] = twin.children; a.textContent = `${nameOf(0, humans)}  ${lanes[0].score}000`; b.textContent = '00'; b.style.left = clk[0] + 14 + 'px'; b.style.top = clk[1] + 6 + 'px'; }, 200);
let waveT = 9, tickAt = 0, last = performance.now(); window.__ft = [];
let slowT = 0, thin = false;
function frame(now) {
  out.raf(frame); const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; const t0 = performance.now();
  if (mode === 'play') {
    if (!thin) { slowT = dt > 0.02 ? slowT + dt : Math.max(0, slowT - dt * 2); if (slowT > 2) { thin = true; for (const q of rigs) { q.set3.halve(); q.root.traverse((o) => { o.castShadow = false; }); } } }   // a weak phone (over 20 ms a frame for 2 s): no shadows, half the grass
    const cdOn = ci.tick(dt);
    if (!cdOn) { const w0 = t ? waveOf(t) : -1; t += dt; if (waveOf(t) !== w0 && t < ROUND) { waveT = 0; if (w0 >= 0) { cue('streak'); beep(520 + 160 * waveOf(t), 0.16, 'triangle', 0.08); beep(780 + 160 * waveOf(t), 0.22, 'triangle', 0.08, 0.14); } } waveT += dt; botTick(dt); } if (q.get('demo') === 'hit' && lanes[0] && (demoT -= dt) < 0) { demoT = 1.1; const k = [...lanes[0].holes.keys()].find((k) => { const h = lanes[0].holes[k]; return h && !h.hit && h.age > 0.45 && h.kind !== 'decoy'; }); if (k !== undefined) strike(0, k); } if (hub) hands(dt, now); if (!cdOn) for (const L of lanes) L.update(dt, t);
    if (t >= (+q.get('round') || ROUND)) { mode = 'over'; setup.result(); music('menu'); const row = again(true, { cam: !!hub, n: humans }); cue('cheer'); over = lanes.map((L) => L.score); const b = Math.max(...over); const top = Math.max(...over.slice(0, humans)), fresh = top > best; if (fresh) { best = top; localStorage.setItem('whomp-best', top); } jingle(); $('menu').hidden = false; $('menu').querySelector('h1').textContent = lanes.length > 1 ? winner(over, humans) : `${b} POINTS`; $('best').textContent = lanes.length > 1 ? over.map((s, i) => `${nameOf(i, humans)}: ${s}`).join('   ') : (fresh ? 'NEW BEST!' : `BEST: ${best}`); const v = pal.over(row, { score: Math.max(...over.slice(0, humans)), seed, cam: !!hub, solo: humans === 1 }); if (v) { $('menu').querySelector('h1').textContent = v.head; $('best').textContent = v.line; }
      const heap = heapUp(), line = lanes.length > 1 ? $('best').textContent : v ? v.line : (fresh ? 'NEW BEST!' : `BEST: ${best}`), bestLine = heap ? `\n${lanes.length > 1 ? nameOf(heap.top.i, humans) + ' ' : ''}BEST HIT: ${NAMES[heap.top.kind]} +${heap.top.pts}` : '';
      END.open($('menu'), { players: lanes.map((L, i) => ({ color: P[i], mark: nameOf(i, humans), score: L.score })), stars: b >= 2000 ? 3 : b >= 900 ? 2 : b > 0 ? 1 : 0, text: $('menu').querySelector('h1').textContent, line: line + bestLine, tone: (f) => beep(f, 0.18, 'triangle', 0.09), heap, two: !v }); $('pause').hidden = true; }
  }
  draw(dt, now); const ft = window.__ft; ft.push(performance.now() - t0); if (ft.length > 300) ft.shift();
}
out.raf(frame);
const P = ['#d9a82b', '#5aa0c8', '#c8506a', '#8fbf6a'], E = (x) => x * x * (3 - 2 * x);
const tY = (c) => (c.w < 300 && c.h > c.w ? c.y + c.h - 34 : c.y + 34);   // the clock: top middle, or down on the lawn when the lane is too narrow for score and clock side by side
function animate(i, dt) {
  const L = lanes[i], rg = rigs[i];
  for (let k = 0; k < HOLES; k++) {
    const h = L.holes[k], a = rg.hp[k], set = rg.moles[k], base = holePos(k, i), ko = rg.ko[k];
    for (const kd of KINDS) set[kd].visible = false;
    if (h && !h.hit && rg.seen[k] !== h) { rg.seen[k] = h; rg.ko[k] = null; puff(rg, base, 4, false); }
    if (ko && rg.ko[k]) {   // hit: flat as a pancake under the mallet, a dizzy wobble, then down
      ko.t += dt; const m = set[ko.kind], sq = ko.t < 0.05 ? 1 - ko.t / 0.05 * 0.68 : ko.t < 0.2 ? 0.32 : 0.32 + 0.3 * Math.min(1, (ko.t - 0.2) / 0.08) , dn = E(Math.min(1, Math.max(0, (ko.t - 0.42) / 0.16)));
      if (ko.t < 0.58) { m.visible = true; m.position.set(base.x, 0.12 - MOLE_H * dn, base.z); m.scale.set(1 + (1 - sq) * 0.62, sq, 1 + (1 - sq) * 0.62); m.rotation.z = ko.t > 0.2 ? Math.sin(ko.t * 38) * 0.16 : 0; m.rotation.y = 0; } else rg.ko[k] = null;
      continue;
    }
    if (!h || h.hit) { a.rise = 0; a.sink = 0; continue; }
    const m = set[h.kind], up = E(Math.min(1, h.age / 0.16)), down = E(Math.min(1, Math.max(0, (h.age - (h.life - 0.18)) / 0.18)));
    let rise = Math.min(up, 1 - down); if (h.hit) { a.sink += dt * 6; rise = Math.max(0, 1 - a.sink) * Math.min(1, up); } else a.sink = 0;
    a.squash = Math.max(0, a.squash - dt * 5); const sq = h.hit ? 1 - 0.5 * E(Math.min(1, a.sink * 2)) : 1 - 0.28 * Math.sin(a.squash * 3.1);
    m.visible = rise > 0.01; m.position.set(base.x, 0.12 - MOLE_H * (1 - rise) * 1.1, base.z + (h.kind === 'decoy' && !h.hit ? 0 : 0));
    m.scale.set(1 + (1 - sq) * 0.5, sq, 1 + (1 - sq) * 0.5); m.rotation.z = h.hit ? 0 : Math.sin(h.age * 9 + k) * 0.05; m.rotation.y = Math.sin(h.age * 4 + k) * 0.25;
  }
  if (rg.swing) {   // the mallet: held by its end on the player's side, the flat face comes down on the mole, rests there, lifts away
    const s = rg.swing; s.t += dt; const p = holePos(s.k, i), low = (s.hard ? 0.5 : 1.2) + FACE; rg.mallet.visible = s.t < 0.36; rg.pivot.position.set(p.x + REACH * Math.cos(YAW), low, p.z + REACH * Math.sin(YAW));
    rg.pivot.rotation.z = s.t < 0.05 ? -1.0 * (1 - s.t / 0.05) : s.t < 0.2 ? -0.05 * Math.sin((s.t - 0.05) * 60) * (0.2 - s.t) / 0.15 : -1.25 * E((s.t - 0.2) / 0.16); if (s.t >= 0.36) rg.swing = null; }
  for (const c of rg.crumbs) { if (c.life <= 0) continue; c.life -= dt; c.v.y -= 9 * dt; c.m.position.addScaledVector(c.v, dt); c.m.rotation.x += dt * 9; if (c.life <= 0 || c.m.position.y < 0) { c.life = 0; c.m.visible = false; } }
  for (const d of rg.dust) { d.t += dt; const u = d.t / 0.4; d.m.visible = u < 1; if (u < 1) { d.m.scale.setScalar(0.65 + 0.6 * (1 - (1 - u) ** 2)); d.m.material.opacity = 0.5 * (1 - u); } }
  for (const s of rg.stars) { if (s.life <= 0) continue; s.life -= dt; s.v.y -= 9 * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.y += dt * 9; s.m.scale.setScalar(Math.max(0.01, s.life / 0.7)); if (s.life <= 0) s.m.visible = false; }
  rg.shake = Math.max(0, rg.shake - dt * 3); rg.flash = Math.max(0, rg.flash - dt * 2.6);
}
// only what can have moved gets new matrices: the farm, the lawn and the holes stand still
function place(rg) {
  if (rg.fresh) { rg.fresh = false; rg.root.updateMatrixWorld(true); return; }
  for (const set of rg.moles) for (const kd of KINDS) if (set[kd].visible) set[kd].updateMatrixWorld(); if (rg.mallet.visible) rg.pivot.updateMatrixWorld();
  for (const l of [rg.crumbs, rg.dust, rg.stars]) for (const q of l) if (q.m.visible) q.m.updateMatrixWorld();
}
function draw(dt, now) {
  r.setViewport(0, 0, W, H); r.setScissor(0, 0, W, H); r.setClearColor(0x14100c); r.clear();
  TT.off(); g.clearRect(0, 0, W, H); if (!cells.length) return;
  if (mode === 'menu') { scene.matrixWorldAutoUpdate = true; rigs.forEach((q, k) => { q.root.visible = !k; }); placeCam(0, now); rigs[0].set3.tick(now); sun.position.set(-4.5, 8, 4.5); sun.target.position.set(0, 0, -1); const rg = rigs[0], cam = rg.cam; for (const s of rg.moles) for (const kd of KINDS) s[kd].visible = false; rg.mallet.visible = false;
    if (TT.on(cam, W, H, tA.set(0, 1.5, rg.wide ? -1.05 : HZ[0]), tB.set(0, 0, rg.wide ? 1.6 : HZ[1] + 0.8), now)) { const q = Math.floor(now / 2000), c = (now / 2000) % 1, k = 2 + q % 2, p = holePos(k), kd = q % 4 === 3 ? 'gold' : 'mole', m = rg.moles[k][kd], up = E(Math.min(1, c / 0.12)), hit = c > 0.5, sq = hit ? 0.32 + 0.3 * Math.min(1, Math.max(0, (c - 0.6) / 0.05)) : 1, dn = E(Math.max(0, Math.min(1, (c - 0.76) / 0.1)));
      m.visible = c < 0.86; m.position.set(p.x, 0.12 - MOLE_H * (1 - up * (1 - dn)) * 1.1, p.z); m.scale.set(1 + (1 - sq) * 0.62, sq, 1 + (1 - sq) * 0.62); m.rotation.z = hit ? Math.sin(c * 60) * 0.1 : Math.sin(c * 18) * 0.05; m.rotation.y = 0;
      TT.hand(cam, tC.set(p.x, MOLE_H * (hit ? 0.45 : 0.75), p.z), hit ? 0 : 34 * (1 - E(Math.max(0, (c - 0.4) / 0.1))), hit && c < 0.7 ? 1 : 0, c < 0.2 ? c / 0.2 : c > 0.75 ? Math.max(0, 1 - (c - 0.75) / 0.12) : 1); }
    r.render(scene, cam); return; }
  scene.matrixWorldAutoUpdate = END.on;
  if (END.on) {   // the whole picture is one farm, seen from lower down so the barn and the sky stand behind the podium
    const rg = rigs[0], cam = rg.cam, wide = W / H > 1.25; rigs.forEach((q, k) => { q.root.visible = !k; }); if (wide !== rg.wide) { const keep = cells; cells = [{ x: 0, y: 0, w: W, h: H }]; placeCam(0, now); cells = keep; }
    for (const set of rg.moles) for (const kd of KINDS) set[kd].visible = false; for (const q of [...rg.crumbs, ...rg.dust, ...rg.stars]) q.m.visible = false; rg.mallet.visible = false; rg.holes.forEach((h) => { h.visible = wide || h.position.z < -1; }); rg.set3.tick(now);
    cam.aspect = W / H; cam.fov = wide ? 40 : 58; cam.updateProjectionMatrix(); cam.position.set(rg.X + (wide ? 0.6 : 0), wide ? 1.9 : 2.3, wide ? 5.4 : 5.6); cam.lookAt(rg.X + (wide ? 0.2 : 0), wide ? 1.7 : 1.1, -4); sun.position.set(rg.X - 4.5, 8, 6.5); sun.target.position.set(rg.X, 0, -1); END.tick(cam, now, g, W, H); r.render(scene, cam); return;
  }
  cells.forEach((c, i) => { if (!lanes[i]) return; rigs.forEach((q, k) => { q.root.visible = k === i; }); animate(i, dt); placeCam(i, now); rigs[i].set3.tick(now); sun.position.set(rigs[i].X - 4.5, 8, 4.5); sun.target.position.set(rigs[i].X, 0, -1); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); place(rigs[i]); r.setViewport(c.x, H - c.y - c.h, c.w, c.h); r.setScissor(c.x, H - c.y - c.h, c.w, c.h); r.render(scene, rigs[i].cam); });
  g.lineJoin = 'round'; g.textBaseline = 'middle';
  const lim = +q.get('round') || ROUND, rem = Math.max(0, lim - t), lv = level(t);
  cells.forEach((c, i) => {
    const L = lanes[i]; if (!L) return; const rg = rigs[i];
    if (rg.flash > 0) { g.fillStyle = `rgba(220,40,20,${rg.flash * 0.35})`; g.fillRect(c.x, c.y, c.w, c.h); }
    g.strokeStyle = P[i]; g.lineWidth = 4; g.strokeRect(c.x + 2, c.y + 2, c.w - 4, c.h - 4);
    g.lineWidth = 5; g.strokeStyle = '#14100c'; g.fillStyle = P[i]; g.textAlign = 'left'; g.font = '700 26px Impact,sans-serif'; const tx = `${nameOf(i, humans)}  ${L.score}`; g.strokeText(tx, c.x + 12, c.y + 24); g.fillText(tx, c.x + 12, c.y + 24);
    if (L.combo > 1) { g.font = '700 18px Impact,sans-serif'; const cx = `x${L.mult}  ${L.combo} IN A ROW`; g.strokeText(cx, c.x + 12, c.y + 48); g.fillText(cx, c.x + 12, c.y + 48); }
    if (hub) for (const s of ['l', 'r']) { const h = cur[i][s]; g.strokeStyle = h.v > 0.9 ? '#fff' : P[i]; g.lineWidth = 4; g.beginPath(); g.arc(c.x + h.x * c.w, c.y + h.y * c.h, 16, 0, 7); g.stroke(); g.fillStyle = P[i]; g.fillRect(c.x + h.x * c.w - 3, c.y + h.y * c.h - 3, 6, 6); }
  });
  g.textAlign = 'center'; const rush = rem <= 10 && rem > 0, beat = rush ? 1 - (Math.ceil(rem) - rem) : 0; if (rush && mode === 'play' && Math.ceil(rem) !== tickAt) { tickAt = Math.ceil(rem); beep(tickAt <= 3 ? 1175 : 880, 0.07, 'square', 0.05); } g.font = `700 ${Math.round(34 + (rush ? 14 + 16 * beat * beat : 0))}px Impact,sans-serif`; g.lineWidth = 6; g.strokeStyle = '#14100c'; const ts = `${Math.ceil(rem)}`; g.fillStyle = rem < 10 ? '#ff7a5a' : '#e8dcc0';
  ci.draw(g, cells);
  if (rush) cells.forEach((c) => { g.save(); g.globalAlpha = 0.25 + 0.5 * beat; g.strokeStyle = '#ff5a3a'; g.lineWidth = 7; g.strokeRect(c.x + 5, c.y + 5, c.w - 10, c.h - 10); g.restore(); });
  const fs = parseFloat(g.font.split(' ')[1]) || 34, ph = Math.max(46, fs + 8), pw = Math.max(62, fs * 1.35 + 14), ink = g.fillStyle;   // on a plate like the pause button: the sky behind it is bright
  cells.forEach((c, i) => { const x = c.x + c.w / 2, y = Math.max(c.y + ph / 2 + 6, tY(c) - (tY(c) > c.y + 40 ? ph / 2 - 20 : 0)); g.fillStyle = '#e8dcc0'; g.fillRect(x - pw / 2, y - ph / 2, pw, ph); g.fillStyle = '#3a3026'; g.fillRect(x - pw / 2 + 3, y - ph / 2 + 3, pw - 6, ph - 6); g.fillStyle = ink; g.strokeText(ts, x, y + 2); g.fillText(ts, x, y + 2); if (!i) clk = [x - pw / 2, y - ph / 2, pw, ph]; });
  if (mode === 'play' && !ci.on && waveT < 1.5 && !(q.get('round') && +q.get('round') < 20)) { const w = waveOf(t), e = Math.min(1, waveT / 0.16), out = Math.min(1, (1.5 - waveT) / 0.25); g.save(); g.globalAlpha = out; cells.forEach((c) => { const s = Math.min(64, c.w * 0.17) * (1.5 - 0.5 * e), y = c.y + c.h * 0.3; g.font = `700 ${s}px Impact,sans-serif`; g.lineWidth = 9; g.strokeStyle = '#14100c'; g.fillStyle = '#ffe9b0'; g.strokeText(`WAVE ${w + 1}`, c.x + c.w / 2, y); g.fillText(`WAVE ${w + 1}`, c.x + c.w / 2, y); if (w) { const tx = w === 1 ? 'FASTER!' : 'LAST ONE!'; g.font = `700 ${s * 0.5}px Impact,sans-serif`; g.lineWidth = 7; g.fillStyle = '#ffb347'; g.strokeText(tx, c.x + c.w / 2, y + s * 0.8); g.fillText(tx, c.x + c.w / 2, y + s * 0.8); } }); g.restore(); }
  fx = fx.filter((f) => (f.t += dt) < 0.8);
  for (const f of fx) { if (f.st) for (const q of f.st) { const r = 5 + 7 * (1 - f.t), X = f.x + Math.cos(q.a) * q.v * f.t, Y = f.y + Math.sin(q.a) * q.v * f.t; g.globalAlpha = Math.max(0, 1 - f.t * 1.4); g.fillStyle = '#fff2a0'; g.strokeStyle = '#14100c'; g.lineWidth = 2; g.beginPath(); for (let m = 0; m < 10; m++) { const rr = m % 2 ? r * 0.45 : r, an = f.t * 6 + m * 0.628; g.lineTo(X + Math.cos(an) * rr, Y + Math.sin(an) * rr); } g.closePath(); g.fill(); g.stroke(); } g.globalAlpha = Math.min(1, 1.5 - f.t * 1.5); g.font = `700 ${f.big ? 38 : 30}px Impact,sans-serif`; g.lineWidth = 6; g.strokeStyle = '#14100c'; g.fillStyle = f.col; const y = f.y - 30 - f.t * 60; g.strokeText(f.txt, f.x, y); g.fillText(f.txt, f.x, y); g.globalAlpha = 1; }
}
helpLine([{ text: () => (hub ? 'SWING A HAND DOWN ON A MOLE' : 'TAP THE MOLES, NOT THE BOMBS'), done: () => acted || t > 3 }], () => mode === 'play');

setTimeout(() => END.warm(4), 600);   // the podium's players come in while you read the menu, and between waves
