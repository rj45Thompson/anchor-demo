import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CamSetup, FakeSource, cursor, plate } from '../gameui/camsetup.js';
import { beep, noise, jingle, thunk, cue, music } from '../audio/arcade/api.js';
import { shake, damp, fitFov, distToFit } from '../camkit/camkit.js';
import { helpLine } from '../gameui/helpline.js';
import { friend } from '../gameui/friend.js';
import { again } from '../gameui/again.js';
import { CountIn } from '../gameui/countin.js';
import { Lane, ROUND, HOLES, level } from './core.js';
const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search);
for (const [k, v] of [['--plate', plate('#e8dcc0', '#14100c', '#8a7d63')], ['--platedn', plate('#cdbf9d', '#14100c', '#8a7d63')], ['--plateq', plate('#3a3026', '#e8dcc0', '#b3441f')]]) document.documentElement.style.setProperty(k, v);
import { rivals, lanesFor, nameOf, wobble, rivalButton, winner } from '../gameui/cpu.js';
const r = new T.WebGLRenderer({ canvas: $('c'), antialias: true }), hud = $('h'), g = hud.getContext('2d');
r.toneMapping = T.ACESFilmicToneMapping; r.setScissorTest(true); 
const scene = new T.Scene(); { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#4f98d8'); gr.addColorStop(.55, '#a9d6f0'); gr.addColorStop(1, '#f6ecc8'); x.fillStyle = gr; x.fillRect(0, 0, 4, 256); const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; scene.background = tx; }
scene.fog = new T.Fog(0xcfe6ee, 14, 48);
scene.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5;
const sun = new T.DirectionalLight(0xfff1d0, 2.6); sun.position.set(-3, 7, 4); scene.add(sun, new T.HemisphereLight(0xbfe2ff, 0x4a6a2a, 0.6));
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const names = ['burrow-hole', 'mole-normal', 'mole-golden', 'mole-helmet', 'mole-bomb', 'mallet', 'prize-star', 'farm-scarecrow', 'hill-meadow'];
const GL = Object.fromEntries(await Promise.all(names.map(async (n) => [n, (await loader.loadAsync(`models/${n}.glb`)).scene])));
const GROUND = new T.Plane(new T.Vector3(0, 1, 0), 0.02);   // keeps everything above the lawn: a mole only shows once it is out of the hole
function fit(src, size, byHeight = true, clip = false) {
  const m = src.clone(true), b = new T.Box3().setFromObject(m), s = b.getSize(new T.Vector3()), k = size / (byHeight ? s.y : Math.max(s.x, s.z));
  m.scale.multiplyScalar(k); m.position.set(-(b.max.x + b.min.x) / 2 * k, -b.min.y * k, -(b.max.z + b.min.z) / 2 * k);
  m.traverse((o) => { if (o.isMesh) { o.frustumCulled = false;  } });
  const o = new T.Group(); o.add(m); o.userData.size = s.multiplyScalar(k); return o;
}
const SPACE = 40, HX = 0.95, HZ = [-2.05, 0, 2.05], MOLE_H = 1.0;
const holePos = (k) => new T.Vector3((k % 2 ? 1 : -1) * HX, 0, HZ[Math.floor(k / 2)]);
const KINDS = ['mole', 'gold', 'helmet', 'decoy'], SRC = { mole: 'mole-normal', gold: 'mole-golden', helmet: 'mole-helmet', decoy: 'mole-bomb' };
const rigs = [];
const lawnTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#4a8a2c'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? 'rgba(255,255,160,.07)' : 'rgba(0,40,0,.08)'; x.fillRect(0, i * 32, 256, 32); }
  let q = 7; const rn = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1400; i++) { x.strokeStyle = rn() < .5 ? 'rgba(30,90,20,.55)' : 'rgba(150,210,80,.45)'; x.lineWidth = 1.2; const a = rn() * 256, b = rn() * 256; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (rn() - .5) * 5, b - 4 - rn() * 6); x.stroke(); }
  for (let i = 0; i < 26; i++) { x.fillStyle = ['#fff6c0', '#ffd0e0', '#ffffff'][i % 3]; x.beginPath(); x.arc(rn() * 256, rn() * 256, 1.6, 0, 7); x.fill(); }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(5, 5); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; })();
const lawnMat = new T.MeshStandardMaterial({ map: lawnTex, roughness: 1 });
for (let i = 0; i < 4; i++) {
  const X = i * SPACE, root = new T.Group(); root.position.x = X; scene.add(root);
  const lawn = new T.Mesh(new T.CircleGeometry(9, 48), lawnMat); lawn.rotation.x = -Math.PI / 2; root.add(lawn);
  const hill = fit(GL['hill-meadow'], 5.2, false); hill.position.set(0.4, -0.05, -6.0); root.add(hill);
  const wood = new T.MeshStandardMaterial({ color: 0xb9854a, roughness: 0.9 });
  for (let x = -4.2; x <= 4.3; x += 0.7) { const po = new T.Mesh(new T.BoxGeometry(0.14, 0.85, 0.14), wood); po.position.set(x, 0.42, -4.4); po.rotation.z = Math.sin(x * 5) * 0.04; root.add(po); }
  for (const y of [0.3, 0.62]) { const rail = new T.Mesh(new T.BoxGeometry(8.8, 0.09, 0.07), wood); rail.position.set(0, y, -4.35); root.add(rail); }
  const fl = [0xff6a8a, 0xffd24a, 0xffffff, 0xc58aff, 0xff9a4a], stem = new T.MeshStandardMaterial({ color: 0x3f8a2c });
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let j = 0; j < 46; j++) { const side = j % 2 ? 1 : -1, x = side * (2.0 + rnd() * 2.6), z = -3.8 + rnd() * 5.2, hh = 0.14 + rnd() * 0.14;
    const st = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, hh, 5), stem); st.position.set(x, hh / 2, z); root.add(st);
    const hd = new T.Mesh(new T.SphereGeometry(0.055 + rnd() * 0.03, 8, 6), new T.MeshStandardMaterial({ color: fl[j % fl.length], roughness: 0.7 })); hd.position.set(x, hh + 0.03, z); root.add(hd); }
  const scare = fit(GL['farm-scarecrow'], 2.6, true); scare.position.set(-2.5, 0, -3.6); scare.rotation.y = 0.35; root.add(scare);
  const moles = [], holes = [];
  for (let k = 0; k < HOLES; k++) {
    const hp = holePos(k), hole = fit(GL['burrow-hole'], 1.4, false); hole.position.copy(hp); root.add(hole); holes.push(hole);
    const set = {}; for (const kd of KINDS) { const m = fit(GL[SRC[kd]], MOLE_H * (kd === 'gold' ? 0.95 : 1), true, true); m.position.copy(hp); m.visible = false; root.add(m); set[kd] = m; }
    moles.push(set);
  }
  const mallet = fit(GL.mallet, 1.7, false); mallet.visible = false; const pivot = new T.Group(); pivot.add(mallet); root.add(pivot);
  const stars = []; for (let s = 0; s < 14; s++) { const st = fit(GL['prize-star'], 0.28, false); st.visible = false; root.add(st); stars.push({ m: st, v: new T.Vector3(), life: 0 }); }
  rigs.push({ X, root, moles, holes, mallet, pivot, swing: null, stars, cam: new T.PerspectiveCamera(48, 1, 0.1, 100), shake: 0, flash: 0, hp: Array.from({ length: HOLES }, () => ({ rise: 0, sink: 0, squash: 0 })) });
}
let W = 0, H = 0, mode = 'menu', n = 1, lanes = [], t = 0, hub = null, lock = null, cur = [], fx = [], cells = [], over = null;
let best = +localStorage.getItem('whomp-best') || 0; $('best').textContent = best ? `BEST LANE: ${best}` : '';
function size() { const d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; r.setPixelRatio(d); r.setSize(W, H, false); hud.width = W * d; hud.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); layout(); }
function layout() {
  const cols = n === 1 ? 1 : n === 2 ? (W > H ? 2 : 1) : n === 3 ? (W > H ? 3 : 2) : (W > H ? 4 : 2), rows = Math.ceil(n / cols), cw = W / cols, ch = H / rows; cells = [];
  for (let i = 0; i < n; i++) cells.push({ x: (i % cols) * cw, y: Math.floor(i / cols) * ch, w: cw, h: ch });
  for (let i = 0; i < cells.length; i++) placeCam(i, 0);
}
function placeCam(i, now) {
  const c = cells[i], rg = rigs[i], cam = rg.cam, asp = c.w / c.h; cam.aspect = asp; cam.fov = fitFov(46, asp, 40, 78); cam.updateProjectionMatrix();
  const d = Math.max(distToFit(2.25, cam.fov, asp), 4.6, 3.35 * Math.sin(0.92) / Math.tan(cam.fov * Math.PI / 360)), el = 0.92, [sx, sy] = shake(rg.shake, 0.18, now / 1000 + i * 3);
  cam.position.set(rg.X + sx, Math.sin(el) * d + sy, Math.cos(el) * d); cam.lookAt(rg.X + sx * 0.5, 0.1, 0.2); cam.updateMatrixWorld(true);
}
addEventListener('resize', size); size();
// where a hole is on its player's screen cell, in pixels from the cell corner, and how big
const v3 = new T.Vector3();
function holeXY(i, k) {
  const c = cells[i], cam = rigs[i].cam, p = holePos(k); v3.set(rigs[i].X + p.x, 0.15, p.z).project(cam);
  const x = (v3.x * 0.5 + 0.5) * c.w, y = (-v3.y * 0.5 + 0.5) * c.h; v3.set(rigs[i].X + p.x + 0.7, 0.15, p.z).project(cam);
  return { x: c.x + x, y: c.y + y, r: Math.abs((v3.x * 0.5 + 0.5) * c.w - x) };
}
const pal = friend('whomp', 'Whomp Hollow'); let seed = 1;
let humans = 1, bots = [], demoT = 0, ci = new CountIn(q.get('demo') || q.get('seed'));
function start(players, h, l) {
  music('play'); again(false);
  humans = players; n = lanesFor(players); bots = Array.from({ length: n }, (_, i) => ({ t: 0.6 + Math.random() * 0.6, k: i - humans })); hub = h; lock = l; mode = 'play'; t = 0; over = null; fx = []; ci.start();
  seed = +q.get('seed') || pal.seed(1 + ((Math.random() * 1e9) | 0)); lanes = Array.from({ length: n }, () => new Lane(seed));
  cur = Array.from({ length: n }, () => ({ l: { x: .5, y: .5, px: .5, py: .5, v: 0 }, r: { x: .5, y: .5, px: .5, py: .5, v: 0 } }));
  for (const rg of rigs) { rg.hp.forEach((h) => { h.rise = 0; h.sink = 0; h.squash = 0; }); rg.shake = 0; rg.flash = 0; }
  $('menu').hidden = true; $('pause').hidden = false; layout();
  window.__whomp = { lanes, cells: () => cells, holeXY, holeUV: (i, k) => { const p = holeXY(i, k), c = cells[i]; return { x: (p.x - c.x) / c.w, y: (p.y - c.y) / c.h }; }, get t() { return t; }, mode: () => mode, cur };
}
const setup = new CamSetup({ players: 4, source: q.get('fake') ? window.__fakeSource || (window.__fakeSource = new FakeSource((now) => (window.__pose ? window.__pose(now) : []))) : undefined, fallbackLabel: 'USE TOUCH', onNoCamera: () => start(1, null, null), onReady: (h, l) => start(Math.max(1, l.n), h, l), onCancel: () => { $('menu').hidden = false; } });
window.__setup = setup;
$('cam').onclick = () => { $('menu').hidden = true; setup.open(); };
rivalButton($('cnt'));
document.querySelectorAll('#cnt .btn').forEach((b) => { b.onclick = () => { if (mode === 'menu' || mode === 'over') start(+b.dataset.n, null, null); }; });
$('pause').onclick = () => { mode = 'menu'; $('pause').hidden = true; if (hub) { setup.recalibrate(); setup.o.onReady = (h, l) => { hub = h; lock = l; mode = 'play'; $('pause').hidden = false; }; } else { $('menu').hidden = false; $('menu').querySelector('h1').textContent = 'WHOMP HOLLOW'; } };
// touch / mouse: every finger is a hand. A tap or a swipe over a hole whomps it.
function pointer(e) {
  if (mode !== 'play' || hub || e.target.closest('button')) return;
  const i = cells.findIndex((c) => e.clientX >= c.x && e.clientX < c.x + c.w && e.clientY >= c.y && e.clientY < c.y + c.h); if (i < 0) return;
  for (let k = 0; k < HOLES; k++) { const h = holeXY(i, k); if (Math.hypot(e.clientX - h.x, (e.clientY - h.y) * 1.2) < h.r * 1.25) strike(i, k); }
  cur[i].r.x = (e.clientX - cells[i].x) / cells[i].w; cur[i].r.y = (e.clientY - cells[i].y) / cells[i].h;
}
addEventListener('pointerdown', pointer); addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') pointer(e); });
let acted = false;
function strike(i, k) {
  if (i < humans && lanes[i]?.holes[k]) acted = true;
  const L = lanes[i], was = L.holes[k], res = L.strike(k, t); if (!res) return; const rg = rigs[i], p = holePos(k), kind = was.kind, hp = rg.hp[k];
  rg.swing = { k, t: 0 }; hp.squash = 1; const c = cells[i], h = holeXY(i, k);
  if (res === 'wrong') { rg.shake = 1.1; rg.flash = 1; thunk(); beep(70, 0.5, 'sawtooth', 0.07, 0, -30); noise(0.4, 0.09, 0, 500); fx.push({ x: h.x, y: h.y, t: 0, txt: '-25', col: '#ff6a4a' }); navigator.vibrate?.(90); burst(rg, p, 8, 0xff5a2a); }
  else if (res === 'dink') { rg.shake = 0.35; beep(900, 0.08, 'square', 0.05); beep(1300, 0.06, 'square', 0.04, 0.03); fx.push({ x: h.x, y: h.y, t: 0, txt: 'DINK', col: '#cfd3e0' }); navigator.vibrate?.(14); }
  else { const pts = L.lastGain; rg.shake = res === 'gold' ? 0.9 : 0.55; thunk(); beep(420 + L.combo * 35, 0.12, 'triangle', 0.08, 0.04); if (res === 'gold') { jingle(); burst(rg, p, 14, 0xffd24a); } else burst(rg, p, 7, 0xffe9a0); fx.push({ x: h.x, y: h.y, t: 0, txt: `+${pts}`, col: res === 'gold' ? '#ffe27a' : '#fff2a0', big: 1, st: Array.from({ length: res === 'gold' ? 12 : 8 }, (_, j) => ({ a: j * 6.283 / (res === 'gold' ? 12 : 8) + Math.random() * 0.4, v: 70 + Math.random() * 70 })) }); fx.push({ x: h.x, y: h.y + 26, t: 0.3, txt: res === 'gold' ? 'GOLD!' : 'WHOMP', col: '#fff' }); navigator.vibrate?.(14); if (L.combo >= 3 && L.combo % 3 === 0) fx.push({ x: c.x + c.w / 2, y: c.y + c.h * 0.16, t: 0, txt: `COMBO x${L.mult}`, col: '#ffb347', big: 1 }); }
}
function burst(rg, p, nn, col) {
  let made = 0; for (const s of rg.stars) { if (s.life > 0 || made >= nn) continue; made++; s.life = 0.7; s.m.position.set(p.x, 0.7, p.z); s.v.set((Math.random() - 0.5) * 3.2, 2.4 + Math.random() * 2, (Math.random() - 0.5) * 3.2); s.m.visible = true; s.m.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color = new T.Color(col); o.material.emissive = new T.Color(col); o.material.emissiveIntensity = 0.5; } }); }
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
let last = performance.now(); window.__ft = [];
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now; const t0 = performance.now();
  if (mode === 'play') {
    const cdOn = ci.tick(dt);
    if (!cdOn) { t += dt; botTick(dt); } if (q.get('demo') === 'hit' && lanes[0] && (demoT -= dt) < 0) { demoT = 1.1; const k = [...lanes[0].holes.keys()].find((k) => { const h = lanes[0].holes[k]; return h && !h.hit && h.age > 0.45 && h.kind !== 'decoy'; }); if (k !== undefined) strike(0, k); } if (hub) hands(dt, now); if (!cdOn) for (const L of lanes) L.update(dt, t);
    if (t >= (+q.get('round') || ROUND)) { mode = 'over'; music('menu'); const row = again(true, { cam: !!hub, n: humans }); cue('cheer'); over = lanes.map((L) => L.score); const b = Math.max(...over); const top = Math.max(...over.slice(0, humans)), fresh = top > best; if (fresh) { best = top; localStorage.setItem('whomp-best', top); } jingle(); $('menu').hidden = false; $('menu').querySelector('h1').textContent = lanes.length > 1 ? winner(over, humans) : `${b} POINTS`; $('best').textContent = lanes.length > 1 ? over.map((s, i) => `${nameOf(i, humans)}: ${s}`).join('   ') : (fresh ? 'NEW BEST!' : `BEST: ${best}`); const v = pal.over(row, { score: Math.max(...over.slice(0, humans)), seed, cam: !!hub, solo: humans === 1 }); if (v) { $('menu').querySelector('h1').textContent = v.head; $('best').textContent = v.line; } $('pause').hidden = true; }
  }
  draw(dt, now); const ft = window.__ft; ft.push(performance.now() - t0); if (ft.length > 300) ft.shift();
}
requestAnimationFrame(frame);
const P = ['#d9a82b', '#5aa0c8', '#c8506a', '#8fbf6a'], E = (x) => x * x * (3 - 2 * x);
function animate(i, dt) {
  const L = lanes[i], rg = rigs[i];
  for (let k = 0; k < HOLES; k++) {
    const h = L.holes[k], a = rg.hp[k], set = rg.moles[k], base = holePos(k);
    for (const kd of KINDS) set[kd].visible = false;
    if (!h) { a.rise = 0; a.sink = 0; continue; }
    const m = set[h.kind], up = E(Math.min(1, h.age / 0.16)), down = E(Math.min(1, Math.max(0, (h.age - (h.life - 0.18)) / 0.18)));
    let rise = Math.min(up, 1 - down); if (h.hit) { a.sink += dt * 6; rise = Math.max(0, 1 - a.sink) * Math.min(1, up); } else a.sink = 0;
    a.squash = Math.max(0, a.squash - dt * 5); const sq = h.hit ? 1 - 0.5 * E(Math.min(1, a.sink * 2)) : 1 - 0.28 * Math.sin(a.squash * 3.1);
    m.visible = rise > 0.01; m.position.set(base.x, -MOLE_H * (1 - rise) * 1.02, base.z + (h.kind === 'decoy' && !h.hit ? 0 : 0));
    m.scale.set(1 + (1 - sq) * 0.5, sq, 1 + (1 - sq) * 0.5); m.rotation.z = h.hit ? 0 : Math.sin(h.age * 9 + k) * 0.05; m.rotation.y = Math.sin(h.age * 4 + k) * 0.25;
  }
  if (rg.swing) { const s = rg.swing; s.t += dt; const u = s.t / 0.28, p = holePos(s.k); rg.mallet.visible = u < 1; rg.pivot.position.set(p.x + 0.55, 0.15, p.z + 0.1); rg.pivot.rotation.z = u < 0.3 ? 1.25 - u / 0.3 * 1.95 : -0.7 + (u - 0.3) / 0.7 * 0.7; rg.mallet.position.set(-0.55, 0.2 + (u < 0.3 ? 0.9 * (1 - u / 0.3) : 0), 0); rg.mallet.rotation.z = 0; if (u >= 1) rg.swing = null; }
  for (const s of rg.stars) { if (s.life <= 0) continue; s.life -= dt; s.v.y -= 9 * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.y += dt * 9; s.m.scale.setScalar(Math.max(0.01, s.life / 0.7)); if (s.life <= 0) s.m.visible = false; }
  rg.shake = Math.max(0, rg.shake - dt * 3); rg.flash = Math.max(0, rg.flash - dt * 2.6);
}
function draw(dt, now) {
  r.setViewport(0, 0, W, H); r.setScissor(0, 0, W, H); r.setClearColor(0x14100c); r.clear();
  g.clearRect(0, 0, W, H); if (!cells.length) return;
  if (mode === 'menu') { placeCam(0, now); r.render(scene, rigs[0].cam); return; }
  cells.forEach((c, i) => { if (!lanes[i]) return; animate(i, dt); placeCam(i, now); r.setViewport(c.x, H - c.y - c.h, c.w, c.h); r.setScissor(c.x, H - c.y - c.h, c.w, c.h); r.render(scene, rigs[i].cam); });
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
  g.textAlign = 'center'; g.font = '700 34px Impact,sans-serif'; g.lineWidth = 6; g.strokeStyle = '#14100c'; const ts = `${Math.ceil(rem)}`; g.fillStyle = rem < 10 ? '#ff7a5a' : '#e8dcc0';
  ci.draw(g, cells);
  cells.forEach((c) => { g.strokeText(ts, c.x + c.w / 2, c.y + c.h - 30); g.fillText(ts, c.x + c.w / 2, c.y + c.h - 30); });
  fx = fx.filter((f) => (f.t += dt) < 0.8);
  for (const f of fx) { if (f.st) for (const q of f.st) { const r = 5 + 7 * (1 - f.t), X = f.x + Math.cos(q.a) * q.v * f.t, Y = f.y + Math.sin(q.a) * q.v * f.t; g.globalAlpha = Math.max(0, 1 - f.t * 1.4); g.fillStyle = '#fff2a0'; g.strokeStyle = '#14100c'; g.lineWidth = 2; g.beginPath(); for (let m = 0; m < 10; m++) { const rr = m % 2 ? r * 0.45 : r, an = f.t * 6 + m * 0.628; g.lineTo(X + Math.cos(an) * rr, Y + Math.sin(an) * rr); } g.closePath(); g.fill(); g.stroke(); } g.globalAlpha = Math.min(1, 1.5 - f.t * 1.5); g.font = `700 ${f.big ? 38 : 30}px Impact,sans-serif`; g.lineWidth = 6; g.strokeStyle = '#14100c'; g.fillStyle = f.col; const y = f.y - 30 - f.t * 60; g.strokeText(f.txt, f.x, y); g.fillText(f.txt, f.x, y); g.globalAlpha = 1; }
}
helpLine([{ text: () => (hub ? 'SWING A HAND DOWN ON A MOLE' : 'TAP THE MOLES, NOT THE BOMBS'), done: () => acted }], () => mode === 'play', 54);
