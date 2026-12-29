import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CamSetup, FakeSource, plate } from '../gameui/camsetup.js';
import { beep, jingle, noise, cue, music } from '../audio/arcade/api.js';
import { helpLine } from '../gameui/helpline.js';
import { friend } from '../gameui/friend.js';
import { again, pauseMenu } from '../gameui/again.js';
import { endStage } from '../gameui/endstage.js';
import { inHall } from '../arcade/play3d/arcadehall.js';
import { CountIn } from '../gameui/countin.js';
import { Lane, Roller, power, RINGS, BALLS } from './core.js';
const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), ci = new CountIn(q.has('fake') || q.has('seed') || q.has('demo'));
for (const [k, v] of [['--plate', plate('#e8dcc0', '#14100c', '#8a7d63')], ['--platedn', plate('#cdbf9d', '#14100c', '#8a7d63')], ['--plateq', plate('#3a3026', '#e8dcc0', '#b3441f')]]) document.documentElement.style.setProperty(k, v);
import { rivals, lanesFor, nameOf, wobble, rivalButton, winner } from '../gameui/cpu.js'; import { fewer } from '../gameui/fewer.js'; import { leaving } from '../core/leave/leave.js'; import { Sound } from '../audio/sound.js'; import { title } from '../gameui/title.js';
const r = new T.WebGLRenderer({ canvas: $('c'), antialias: true }), hud = $('h'), g = hud.getContext('2d');
const out = leaving({ renderer: r, sounds: [() => Sound.all] });   // left: loop and sound stop, the graphics memory is given back; put aside by Back: the round waits
r.toneMapping = T.ACESFilmicToneMapping; r.setScissorTest(true);
const scene = new T.Scene(); scene.background = new T.Color(0x2a1c30);
scene.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.8;
const key = new T.DirectionalLight(0xfff0e0, 2.2); key.position.set(-2, 5, 4); scene.add(key); scene.add(new T.HemisphereLight(0xaabbff, 0x442a18, 0.5));
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const [cabG, ballG] = await Promise.all(['skee-cabinet', 'skee-ball'].map((n) => loader.loadAsync(`models/${n}.glb`)));
function fitModel(src, size) { const m = src.scene.clone(true), b = new T.Box3().setFromObject(m), s = b.getSize(new T.Vector3()), k = size / Math.max(s.x, s.y, s.z); m.scale.multiplyScalar(k); m.position.set(-(b.max.x + b.min.x) / 2 * k, -b.min.y * k, -(b.max.z + b.min.z) / 2 * k); const o = new T.Group(); o.add(m); return o; }
const L3 = 3.4, SPACE = 40;
const ctex = (w, h, fn, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); } return t; };
const carpet = ctex(128, 128, (x, w, h) => { x.fillStyle = '#2b1a44'; x.fillRect(0, 0, w, h); const cl = ['#e0457b', '#27d3e6', '#f2c230', '#7b5cff']; let q = 3; const rn = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 46; i++) { x.fillStyle = cl[i % 4]; x.save(); x.translate(rn() * w, rn() * h); x.rotate(rn() * 6); x.fillRect(-1, -4, 2, 8); x.restore(); } x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 0, w, 2); }, [26, 26]);
const wallT = ctex(512, 256, (x, w, h) => { const g2 = x.createLinearGradient(0, 0, 0, h); g2.addColorStop(0, '#120a24'); g2.addColorStop(1, '#2d1650'); x.fillStyle = g2; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 7; i++) { x.fillStyle = ['#e0457b', '#27d3e6', '#f2c230'][i % 3]; x.shadowColor = x.fillStyle; x.shadowBlur = 14; x.fillRect(0, 36 + i * 10, w, 3); } x.shadowBlur = 0;
  for (let k = 0; k < 6; k++) { const px = 22 + k * 84; x.fillStyle = '#0c0718'; x.fillRect(px, 120, 64, 136); x.fillStyle = ['#27d3e6', '#e0457b', '#f2c230'][k % 3]; x.fillRect(px + 6, 128, 52, 34); x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(px + 6, 128, 52, 8); for (let b = 0; b < 4; b++) { x.fillStyle = ['#e0457b', '#f2c230'][b % 2]; x.beginPath(); x.arc(px + 14 + b * 12, 190, 4, 0, 7); x.fill(); } }
  x.font = '700 30px Impact,sans-serif'; x.textAlign = 'center'; x.fillStyle = '#ffe9a8'; x.shadowColor = '#e0457b'; x.shadowBlur = 16; x.fillText('SKEE RING ALLEY', w / 2, 24); });
const bulbs = [];
function venue(X) {
  const row = []; bulbs.push(row);
  const cols = [0xe0457b, 0x27d3e6, 0xf2c230, 0x7b5cff];
  if (!HALL) {
  const fl = new T.Mesh(new T.PlaneGeometry(14, 16), new T.MeshStandardMaterial({ map: carpet, roughness: 1 })); fl.rotation.x = -Math.PI / 2; fl.position.set(X, 0.001, 0.5); scene.add(fl);
  const bw = new T.Mesh(new T.PlaneGeometry(14, 6), new T.MeshStandardMaterial({ map: wallT, emissiveMap: wallT, emissive: 0xffffff, emissiveIntensity: .8, roughness: 1 })); bw.position.set(X, 3, -3.4); scene.add(bw);
  for (const sx of [-1, 1]) { const sw = new T.Mesh(new T.PlaneGeometry(10, 6), new T.MeshStandardMaterial({ map: wallT, emissiveMap: wallT, emissive: 0xffffff, emissiveIntensity: .55, roughness: 1 })); sw.rotation.y = -sx * Math.PI / 2; sw.position.set(X + sx * 3.8, 3, 1.4); scene.add(sw); }
  for (let i = 0; i < 14; i++) { const bulb = new T.Mesh(new T.SphereGeometry(0.06, 8, 6), new T.MeshBasicMaterial({ color: cols[i % 4] })); const u = i / 13; bulb.position.set(X - 3.4 + u * 6.8, 3.6 - Math.sin(u * Math.PI) * 0.45, -0.6 + u * 0); scene.add(bulb); }
  }
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, b = new T.Mesh(new T.SphereGeometry(0.017, 8, 6), new T.MeshBasicMaterial({ color: cols[i % 4] })); b.position.set(X + Math.cos(a) * C.R * 1.22, C.y + Math.sin(a) * C.R * 1.22, BZ + 0.1); b.userData.c = cols[i % 4]; row.push(b); scene.add(b); }   // bulbs round the target: they race on a perfect ring
  const glow = new T.PointLight(0xe0457b, 3, 7); glow.position.set(X - 1.6, 2.6, 0.5); const glow2 = new T.PointLight(0x27d3e6, 3, 7); glow2.position.set(X + 1.6, 2.6, 0.5); scene.add(glow, glow2);
}
const cab0 = fitModel(cabG, L3); cab0.updateMatrixWorld(true); cab0.traverse((n) => { if (n.isMesh) n.material.side = T.DoubleSide; });
const ray = new T.Raycaster(), hit = (o, d) => { ray.set(o, d); return ray.intersectObject(cab0, true)[0]?.point; };
const LANE = hit(new T.Vector3(0.12, 3, 0.6), new T.Vector3(0, -1, 0))?.y ?? 0.64, C = { y: 0.33 * L3, R: 0.098 * L3 };
const BZ = hit(new T.Vector3(0.6 * C.R, C.y + 0.02, 3), new T.Vector3(0, 0, -1))?.z ?? -1.2, Z0 = 1.38, ZB = 1.05, Z1 = BZ + 0.75;   // ZB: where the ball waits, always in the picture
// the panel on top of the machine: a bulb score board. It shows your score, and shouts on a hit
function signBoard(X, z = -1.055) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 176; const x = c.getContext('2d'), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  const m = new T.Mesh(new T.PlaneGeometry(0.86, 0.296), new T.MeshBasicMaterial({ map: t, toneMapped: false })); m.position.set(X, 1.655, z); scene.add(m);
  const o = { txt: null, set(txt, col = '#ffb52e') { if (o.txt === txt + col) return; o.txt = txt + col; x.fillStyle = '#1a0710'; x.fillRect(0, 0, 512, 176); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 150px Impact,sans-serif'; x.fillStyle = col; x.fillText(txt, 256, 94, 480); x.fillStyle = 'rgba(26,7,16,.5)'; for (let k = 0; k < 512; k += 8) x.fillRect(k, 0, 2, 176); for (let k = 0; k < 176; k += 8) x.fillRect(0, k, 512, 2); x.strokeStyle = '#6b2a1c'; x.lineWidth = 10; x.strokeRect(5, 5, 502, 166); t.needsUpdate = true; } }; return o;
}
const dimMats = new Map(), dim = (m) => { if (!dimMats.has(m)) { const k = m.clone(); k.color.multiplyScalar(0.42); if (k.emissive) k.emissiveIntensity *= 0.5; dimMats.set(m, k); } return dimMats.get(m); };
function neighbours(X) { for (const dx of [-2.75, -1.38, 1.38, 2.75]) { const m = cab0.clone(true); m.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(dim) : dim(o.material); }); m.position.set(X + dx, 0, -0.25); scene.add(m); const s = signBoard(X + dx, -1.305); s.set(['HI 640', '320', '90', 'PLAY'][[-2.75, -1.38, 1.38, 2.75].indexOf(dx)], '#a8602a'); } }   // the row your machine stands in, darker so yours stands out
function ballMesh() { const o = fitModel(ballG, 0.14); o.children[0].position.y -= 0.07; return o; }
let W = 0, H = 0, mode = 'menu', n = 1, lanes = [], hub = null, lock = null, cells = [], rigs = [], rl = [], dragS = new Map(), fxs = [];
let best = +localStorage.getItem('ringroll-best') || 0; $('best').textContent = best ? `BEST: ${best}` : '';
function size() { const d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; r.setPixelRatio(d); r.setSize(W, H, false); hud.width = W * d; hud.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); layout(); }
function layout() {
  const cols = n === 1 ? 1 : n === 2 ? (W > H ? 2 : 1) : n === 3 ? (W > H ? 3 : 2) : (W > H ? 4 : 2), rows = Math.ceil(n / cols), cw = W / cols, ch = H / rows; cells = [];
  for (let i = 0; i < n; i++) cells.push({ x: (i % cols) * cw, y: Math.floor(i / cols) * ch, w: cw, h: ch });
}
addEventListener('resize', size); size();
const HALL = await inHall(scene, cab0, { ready: () => mode === 'play', r, cam: new T.PerspectiveCamera(42, 1, 0.05, 60) });   // the shared arcade hall; one hall, moved to each lane before it is drawn. ?hall=0: the old alley
for (let i = 0; i < 4; i++) {
  const X = i * SPACE, cab = cab0.clone(true), ball = ballMesh(), aim = new T.Mesh(new T.PlaneGeometry(0.035, 1.4), new T.MeshBasicMaterial({ color: 0x22e4ff, transparent: true, opacity: 0.6, depthWrite: false }));
  cab.position.x = X; aim.geometry.translate(0, 0.7, 0); aim.rotation.order = 'YXZ'; aim.rotation.x = -Math.PI / 2; aim.position.set(X, LANE + 0.012, ZB); aim.visible = false;
  venue(X); if (!HALL) neighbours(X); scene.add(cab, ball, aim); rigs.push({ sign: signBoard(X), X, ball, aim, cam: new T.PerspectiveCamera(42, 1, 0.05, 60), camZ: Z0 + 1.25, shake: 0 });
}
const END = await endStage(scene, loader, { base: '../', ball: () => { const o = new T.Group(), m = ballMesh(); m.scale.multiplyScalar(1.9); o.add(m); return o; }, renderer: r, free: () => mode !== 'play' || ci.on || (!dragS.size && !lanes.some((L) => L.busy)) });   // the podium's players come in while you read the menu, and between throws
let flatFor = '';   // three or four players: the size the hall's one picture was taken at
let humans = 1; const pal = friend('ringroll', 'Ring Roll');   // no luck in Ring Roll: the same nine balls for everyone, so the seed is always 1
function start(players, h, l) {
  music('play'); again(false); END.close(); ci.start();
  humans = players; n = lanesFor(players); HALL?.dim(1); HALL?.flat(null); flatFor = ''; hub = h; lock = l; setup.round(h); mode = 'play'; lanes = Array.from({ length: n }, () => new Lane()); rl = Array.from({ length: n }, () => ({ l: new Roller(), r: new Roller() })); layout();
  $('menu').hidden = true; $('pause').hidden = false;
  bots = Array.from({ length: n }, () => ({ t: 1.5 + Math.random() * 2 }));
  window.__ring = { end: END, sign: () => rigs[0].sign.txt, humans, lanes, mode: () => mode, shoot: (i, p, a) => doShoot(i, p, a) };
}
const setup = new CamSetup({ players: 4, source: q.get('fake') ? (window.__fakeSource = new FakeSource((now) => (window.__pose ? window.__pose(now) : []), 4 / 3, +q.get('fps') || 30)) : undefined, fallbackLabel: 'PLAY WITH MOUSE', onTouch: () => start(1, null, null), onReady: (h, l) => start(Math.max(1, l.n), h, l), onCancel: () => { $('menu').hidden = false; } });
window.__setup = setup;
const fresh = setup.o.onReady; $('cam').onclick = () => { setup.o.onReady = fresh; $('menu').hidden = true; setup.open(); };   // a pause lends onReady to the round it stopped
rivalButton($('cnt')); fewer();
const TT = title(scene, { face: '#2a1248', edge: '#e0308f', ink: '#ffe36a', shade: '#a3155f', bulbs: true }), tA = new T.Vector3(), tB = new T.Vector3(), tC = new T.Vector3(), tL = { left: 1, over: false, shot: null };   // the title: a ball rolls up the lane into the middle ring, a finger pushes it
document.querySelectorAll('#cnt .btn').forEach((b) => { b.onclick = () => { if (mode === 'menu' || mode === 'over') start(+b.dataset.n, null, null); }; });
$('pause').onclick = () => { mode = 'menu'; $('pause').hidden = true; if (hub) { setup.recalibrate(); setup.o.onReady = (h, l) => { hub = h; lock = l; mode = 'play'; $('pause').hidden = false; }; } else pauseMenu('RING ROLL', () => { mode = 'play'; $('pause').hidden = false; }); };
// touch and mouse: press in your lane, drag up, let go. Length is the power, slant the aim. A guide line shows both while you drag.
const cellAt = (e) => cells.findIndex((c) => e.clientX >= c.x && e.clientX < c.x + c.w && e.clientY >= c.y && e.clientY < c.y + c.h);
addEventListener('pointerdown', (e) => { if (mode !== 'play' || hub || e.target.closest('button')) return; const i = cellAt(e); if (i >= 0 && i < humans && lanes[i] && !lanes[i].busy && !lanes[i].over) dragS.set(e.pointerId, { i, x: e.clientX, y: e.clientY, p: 0, a: 0 }); });
addEventListener('pointermove', (e) => { const d = dragS.get(e.pointerId); if (!d) return; const dy = d.y - e.clientY; d.p = Math.max(0, dy / (cells[d.i].h * 0.3)); d.a = dy > 12 ? Math.max(-1, Math.min(1, (e.clientX - d.x) / dy)) : 0; });
// a swipe on the title is the first roll: it says SWIPE UP TO ROLL, so it has to roll
let first = null; addEventListener('pointerdown', (e) => { if (mode === 'menu' && !$('menu').hidden && !e.target.closest('input,dialog')) first = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
const lift = (e) => { if (first && first.id === e.pointerId) { const f = first, dy = f.y - e.clientY; first = null; if (e.type !== 'pointerup' || dy <= 40 || mode !== 'menu') return; start(1, null, null); ci.start(0); doShoot(0, dy / (cells[0].h * 0.3), Math.max(-1, Math.min(1, (e.clientX - f.x) / dy))); return; } const d = dragS.get(e.pointerId); if (!d) return; dragS.delete(e.pointerId); if (e.type === 'pointerup' && d.p > 0.15) doShoot(d.i, d.p, d.a); };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
addEventListener('keydown', (e) => { if (mode === 'play' && e.code === 'Space' && !e.repeat) doShoot(0, 0.75, 0); });
let acted = false, demoT = 0.8;
function doShoot(i, p, a) { const L = lanes[i]; if (!L || ci.on) return; if (i < humans) acted = true; if (L.shoot(p, a)) { cue('thump', { gain: 0.7 }); navigator.vibrate?.(10); } }
// the perfect ring, the best second of the game: the last of the hop in slow motion, then a gold shockwave and sparks out of the ring, the lights race, the camera leans in
const glowT = ctex(128, 128, (x) => { const q2 = x.createRadialGradient(64, 64, 2, 64, 64, 63); q2.addColorStop(0, 'rgba(255,255,255,1)'); q2.addColorStop(0.3, 'rgba(255,220,120,.7)'); q2.addColorStop(1, 'rgba(255,170,60,0)'); x.fillStyle = q2; x.fillRect(0, 0, 128, 128); });
const NS = 70, NL = 16, RAIL = (() => { let b = { x: 0.42, y: LANE }; for (let x = 0.3; x < 0.62; x += 0.01) { const h = hit(new T.Vector3(x, 3, 0.6), new T.Vector3(0, -1, 0)); if (h && h.y > b.y + 0.002) b = { x: x + 0.012, y: h.y }; } return b; })();   // the top of the side rails, where the lane lights sit
const discT = ctex(64, 64, (x) => { x.fillStyle = '#fff'; x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill(); }), shadeT = ctex(64, 64, (x) => { const q2 = x.createRadialGradient(32, 32, 2, 32, 32, 31); q2.addColorStop(0, 'rgba(30,14,6,.75)'); q2.addColorStop(0.5, 'rgba(30,14,6,.4)'); q2.addColorStop(1, 'rgba(30,14,6,0)'); x.fillStyle = q2; x.fillRect(0, 0, 64, 64); });
// lights along both rails: a slow run up the lane while you wait, a bright pair that goes with the ball and fades behind it, all on for a perfect ring
const lampC = new T.Color(), LA = new T.Color(0x3a1c10), LB = new T.Color(0xffb52e), LW = new T.Color(0xfff6d0);
function laneLights(rg, L, dt, now) {
  const s = L.shot, z = rg.ball.position.z, roll = s && s.t < 0.85, at = (1.7 - z) / (1.7 - Z1) * (NL - 1), a = rg.lamps.geometry.attributes.color; if (roll && s !== rg.seen) { rg.seen = s; rg.from = at; }
  for (let k = 0; k < NL; k++) { let v = rg.lit[k] - dt * 2.2; if (roll && k <= at + 0.5 && k >= rg.from - 0.5 && k > at - 1.5) v = 1; if (rg.hot < 1.3) v = (k + Math.floor(rg.hot * 14)) % 2 ? 1 : 0.1; else if (!s && !L.over) v = Math.max(v, 0.6 - Math.abs(((now * 0.011) % (NL + 8)) - k) * 0.22); rg.lit[k] = v = Math.max(0, v); lampC.copy(LA).lerp(LB, Math.min(1, v * 1.5)).lerp(LW, Math.max(0, v - 0.7) * 3); lampC.toArray(a.array, k * 6); lampC.toArray(a.array, k * 6 + 3); }
  a.needsUpdate = true; const b = rg.ball.position; rg.shade.visible = rg.ball.visible && b.z > Z1 - 0.05 && b.y > LANE; rg.shade.position.set(b.x, LANE + 0.008, b.z + 0.02);
}
for (const rg of rigs) {
  const add = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };
  rg.wave = [0, 1].map(() => { const m = new T.Mesh(new T.RingGeometry(0.86, 1, 48), new T.MeshBasicMaterial({ color: 0xffd866, ...add })); m.visible = false; scene.add(m); return m; });
  rg.glow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: glowT, ...add })); rg.glow.visible = false; scene.add(rg.glow);
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(NS * 3), 3)); const col = new Float32Array(NS * 3); for (let k = 0; k < NS; k++) new T.Color([0xffd24a, 0xffffff, 0xff7ab0, 0x5fe6ff][k % 4]).toArray(col, k * 3); geo.setAttribute('color', new T.BufferAttribute(col, 3));
  rg.shade = new T.Mesh(new T.PlaneGeometry(0.3, 0.3), new T.MeshBasicMaterial({ map: shadeT, transparent: true, depthWrite: false })); rg.shade.rotation.x = -Math.PI / 2; scene.add(rg.shade);
  const lg = new T.BufferGeometry(), lp = [], lc = []; for (let k = 0; k < NL; k++) for (const sx of [-1, 1]) { lp.push(rg.X + sx * (RAIL.x - 0.05), RAIL.y + 0.035, 1.7 + (Z1 - 1.7) * k / (NL - 1)); lc.push(0, 0, 0); } lg.setAttribute('position', new T.Float32BufferAttribute(lp, 3)); lg.setAttribute('color', new T.Float32BufferAttribute(lc, 3)); rg.lamps = new T.Points(lg, new T.PointsMaterial({ size: 0.075, map: discT, vertexColors: true, alphaTest: 0.5, toneMapped: false })); rg.lamps.frustumCulled = false; scene.add(rg.lamps); rg.lit = new Float32Array(NL);
  rg.pts = new T.Points(geo, new T.PointsMaterial({ size: 0.075, map: glowT, vertexColors: true, ...add })); rg.pts.frustumCulled = false; rg.pts.visible = false; scene.add(rg.pts); rg.pv = new Float32Array(NS * 3); rg.hot = 9;
}
function ringHit(rg, s) {
  rg.hot = 0; rg.at = new T.Vector3(rg.X + s.lx * C.R, C.y - s.ly * C.R, BZ + 0.1); const a = rg.pts.geometry.attributes.position.array;
  for (let k = 0; k < NS; k++) { const an = Math.random() * 6.283, v = 0.5 + Math.random() * 1.7; a[k * 3] = rg.at.x; a[k * 3 + 1] = rg.at.y; a[k * 3 + 2] = rg.at.z; rg.pv[k * 3] = Math.cos(an) * v; rg.pv[k * 3 + 1] = Math.sin(an) * v + 0.7; rg.pv[k * 3 + 2] = 0.4 + Math.random() * 1.5; }
}
function hotTick(i, dt) {
  const rg = rigs[i], was = rg.hot; if (was > 1.7) return; const h = rg.hot = was + dt, on = h <= 1.7;
  rg.wave.forEach((m, k) => { const u = (h - k * 0.13) / 0.6; m.visible = on && u > 0 && u < 1; if (m.visible) { m.position.copy(rg.at); m.scale.setScalar(0.08 + 0.75 * (1 - (1 - u) ** 2)); m.material.opacity = 1 - u; } });
  rg.glow.visible = on && h < 0.7; rg.glow.position.copy(rg.at); rg.glow.scale.setScalar(0.5 + h * 1.6); rg.glow.material.opacity = Math.max(0, 1 - h / 0.7);
  rg.pts.visible = on; const p = rg.pts.geometry.attributes.position; for (let k = 0; k < NS; k++) { rg.pv[k * 3 + 1] -= 3.4 * dt; for (let q2 = 0; q2 < 3; q2++) p.array[k * 3 + q2] += rg.pv[k * 3 + q2] * dt; } p.needsUpdate = true; rg.pts.material.opacity = Math.min(1, 1.9 - h * 1.15);
  bulbs[i].forEach((b, k) => { const lit = on && (k + Math.floor(h * 16)) % 3 === 0; b.material.color.set(on ? (lit ? 0xffffff : 0x40304a) : b.userData.c); b.scale.setScalar(lit ? 1.9 : 1); });
}
function landed(i, s) {
  const rg = rigs[i]; if (s.pts === 100) { ringHit(rg, s); cue('cheer'); } fxs.push({ i, t: 0, pts: s.pts, kind: s.kind, sp: s.pts ? Array.from({ length: s.pts === 100 ? 22 : 10 }, () => ({ a: Math.random() * 6.28, v: 60 + Math.random() * 140, r: 2 + Math.random() * 3 })) : [] }); navigator.vibrate?.(s.pts >= 50 ? 60 : 20);
  if (s.pts === 100) { jingle(); rg.shake = 1; } else if (s.pts) { beep(500 + s.pts * 8, 0.2, 'triangle', 0.08); beep(700 + s.pts * 8, 0.25, 'triangle', 0.07, 0.1); rg.shake = 0.4; } else beep(140, 0.3, 'sawtooth', 0.05, 0, -60);
}
let bots = [];
function botTick(dt) { for (let i = humans; i < n; i++) { const L = lanes[i], b = bots[i]; if (!L || L.over || L.busy) continue; b.t -= dt; if (b.t > 0) continue; b.t = 1.6 + Math.random() * 1.6; doShoot(i, Math.max(0.25, Math.min(1.15, 0.75 + wobble() * 0.22)), Math.max(-1, Math.min(1, wobble() * 0.3))); } }   // aims for the middle but swings like a person: sometimes short, sometimes wide
setTimeout(() => END.warm(4), 600);
let last = performance.now(), camF = -1, camT = 0; window.__ft = [];
function frame(now) {
  out.raf(frame); const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; const t0 = performance.now();
  if (mode === 'play') {
    if (hub) { const ps = hub.poll(now), fresh = hub.frames !== camF, cd = Math.min(0.2, (now - camT) / 1000); if (fresh) { camF = hub.frames; camT = now; }   // the hand is judged once per camera picture: asked on every screen frame it seemed to stop in between, and at 30 pictures a second no roll was seen
      if (fresh) for (let i = 0; i < n; i++) { const p = ps[i]; if (!p) continue; const asp = p.asp, sp = lock.span[i];
      for (const [s, h, sh] of [['l', p.lh, p.ls], ['r', p.rh, p.rs]]) { const t = rl[i][s].feed(h.y, h.x * asp, sh.x * asp, lock.shoulderY[i], sp, cd); if (t) doShoot(i, power(t.p), t.a); } } }
    ci.tick(dt); botTick(dt);
    lanes.forEach((L, i) => { const s = L.shot; L.update(s && s.pts === 100 && s.t > 1.02 && s.t < 1.3 ? dt * 0.42 : dt); if (s && !s.fx && s.t >= 1.3) { s.fx = 1; landed(i, s); } });   // the ball touches the board at 1.3 s: the hit is felt there, not when the score is booked
    if (q.get('demo') === 'hit' && lanes[0] && !lanes[0].busy && (demoT -= dt) < 0) { demoT = 1.5; lanes[0].left = Math.max(2, lanes[0].left); doShoot(0, 0.75, 0); }   // for graders: perfect balls, for ever
    if (lanes.every((L) => L.over)) { mode = 'over'; setup.result(); music('menu'); const row = again(true, { cam: !!hub, n: humans }); cue('cheer'); const sc = lanes.map((L) => L.score), b = Math.max(...sc); const top = Math.max(...sc.slice(0, humans)), fresh = top > best; if (fresh) { best = top; localStorage.setItem('ringroll-best', top); } $('menu').hidden = false; $('menu').querySelector('h1').textContent = n > 1 ? winner(sc, humans) : `${b} POINTS`; $('best').textContent = n === 1 ? (fresh ? 'NEW BEST!' : `BEST: ${best}`) : sc.map((s, i) => `${nameOf(i, humans)}: ${s}`).join('   '); const v = pal.over(row, { score: Math.max(...sc.slice(0, humans)), seed: 1, cam: !!hub, solo: humans === 1 }); if (v) { $('menu').querySelector('h1').textContent = v.head; $('best').textContent = v.line; } { const hs = Math.max(...sc.slice(0, humans)); END.open($('menu'), { players: sc.map((s, i) => ({ color: P[i], mark: nameOf(i, humans), score: s })), stars: hs >= 600 ? 3 : hs >= 300 ? 2 : hs > 0 ? 1 : 0, text: $('menu').querySelector('h1').textContent, line: $('best').textContent, tone: () => cue('gold') }); } $('pause').hidden = true; }
  }
  draw(dt, now); const ft = window.__ft; ft.push(performance.now() - t0); if (ft.length > 300) ft.shift();
}
out.raf(frame);
const P = ['#d9a82b', '#5aa0c8', '#c8506a', '#8fbf6a'];
// the ball follows the lane model: runs up the lane (0 .. .85 s), hops to the board (.85 .. 1.3 s), then drops
function placeBall(rg, L) {
  const s = L.shot, b = rg.ball; if (!s) { b.position.set(rg.X, LANE + 0.075, ZB); b.visible = !L.over && L.left >= 0; return; }
  b.visible = true; const x1 = s.lx * 0.38, t = s.t, u = Math.min(1, t / 0.85), e = u * (1.35 - 0.35 * u);
  if (t < 0.85) { b.position.set(rg.X + x1 * e, LANE + 0.075, ZB + (Z1 - ZB) * e); b.rotation.x -= 0.3; return; }
  const from = new T.Vector3(rg.X + x1, LANE + 0.075, Z1);
  if (s.kind === 'short') { b.position.copy(from); b.position.y -= Math.max(0, t - 0.85) ** 2 * 3; b.position.z -= (t - 0.85) * 0.1; return; }
  const land = new T.Vector3(rg.X + s.lx * C.R, C.y - s.ly * C.R, BZ + 0.09), v = Math.min(1, (t - 0.85) / 0.45);
  b.position.lerpVectors(from, land, v); b.position.y += Math.sin(v * Math.PI) * 0.38; b.rotation.x -= 0.2;
  if (t > 1.3) { b.position.y -= (t - 1.3) ** 2 * 3; b.position.z -= (t - 1.3) * 0.12; }
}
function draw(dt, now) {
  r.setViewport(0, 0, W, H); r.setScissor(0, 0, W, H); r.setClearColor(0x2a1c30); r.clear();
  g.clearRect(0, 0, W, H); if (!cells.length) return;
  TT.off(); HALL?.tick(now / 1000); if (HALL) HALL.signs[0].visible = HALL.signs[1].visible = mode === 'menu'; /* the signs hang where the score is */ HALL?.dim(mode === 'over' ? 1.8 : mode !== 'play' ? 1 : fxs.some((f) => f.pts) ? 1.2 : 0.34); /* your throw: the neighbours go dark; a hit lights the hall */ if (mode === 'menu') { if (HALL?.isFlat) { HALL.flat(null); flatFor = ''; } HALL?.moveTo(rigs[0].X); rigs[0].sign.set(best ? `HI ${best}` : 'PLAY'); const rg = rigs[0], cam = rg.cam, asp = W / H, sw = Math.sin(now * 0.0004); cam.aspect = asp; cam.updateProjectionMatrix(); cam.position.set(rg.X + sw * 0.5, 1.7, Z0 + 1.7 + Math.max(0, 1 - asp) * 1.2); cam.lookAt(rg.X, 0.82, -0.55);
    if (TT.on(cam, W, H, tA.set(rg.X, C.y + C.R * 2.7, BZ), tB.set(rg.X, LANE, 0.7), now)) { const u = (now / 2600) % 1, go = Math.max(0, Math.min(1, (u - 0.12) / 0.16)); tL.shot = u > 0.13 && u < 0.79 ? { t: 0.3 + (u - 0.13) * 2.6, lx: 0, ly: 0, pts: 0 } : null; placeBall(rg, tL); if (!tL.shot) rg.ball.position.z = 0.55; else if (tL.shot.t < 0.85) rg.ball.position.z = Math.min(0.55, rg.ball.position.z); laneLights(rg, tL, 0, now);
      TT.hand(cam, tC.set(rg.X, LANE + 0.06, 0.6), go * Math.min(64, H * 0.075), u < 0.34 ? 1 : 0, u < 0.3 ? 1 : u < 0.42 ? (0.42 - u) / 0.12 : u > 0.9 ? (u - 0.9) / 0.1 : 0); }
    r.render(scene, cam); return; }
  if (mode === 'over') {   // the end: the winner's machine with its lights racing, the hall in full light, the podium in front
    const sc = lanes.map((L) => L.score), k = sc.indexOf(Math.max(...sc)), rg = rigs[k], asp = W / H, up = Math.max(0, Math.min(1, (1.3 - asp) / 0.8)), wide = Math.max(0, Math.min(1, (asp - 1) / 0.4)), cam = rg.cam; if (HALL?.isFlat) HALL.flat(null); flatFor = ''; HALL?.moveTo(rg.X);
    for (const x of rigs) { x.ball.visible = x.shade.visible = x.aim.visible = false; } rg.sign.set(String(sc[k])); if (sc[k] > 0 && rg.hot > 1.6) ringHit(rg, { lx: 0, ly: 0 }); hotTick(k, dt); laneLights(rg, lanes[k], dt, now); rg.shade.visible = false;
    cam.aspect = asp; cam.fov = 42 - 19 * wide; cam.updateProjectionMatrix(); cam.position.set(rg.X, 1.55 + 0.45 * up, Z0 + 1.25 + 0.55 * up + 2 * wide); cam.lookAt(rg.X, 0.82 + 0.13 * up + 0.2 * wide, -0.55); r.setViewport(0, 0, W, H); r.setScissor(0, 0, W, H); END.tick(cam, now, g, W, H); r.render(scene, cam); return;
  }
  fxs = fxs.filter((f) => (f.t += dt) < 1.1);
  cells.forEach((c, i) => {
    const rg = rigs[i], cam = rg.cam, L = lanes[i], asp = c.w / c.h; if (!L) return; hotTick(i, dt); { const f = fxs.findLast((z) => z.i === i); if (f && f.pts && f.t < 0.9) rg.sign.set(`+${f.pts}`, Math.floor(f.t * 12) % 2 ? '#ffffff' : '#ffe36a'); else rg.sign.set(String(L.score)); }
    const wide = Math.max(0, Math.min(1, (asp - 1) / 0.4)); cam.aspect = asp; cam.fov = 42 - 19 * wide; cam.updateProjectionMatrix(); placeBall(rg, L); laneLights(rg, L, dt, now);   // wide pictures: a long lens from further back, so the machine is the big thing and not the carpet
    const up = Math.max(0, Math.min(1, (1.3 - asp) / 0.8)), follow = (L.shot && L.shot.t > 0.85 ? (L.shot.pts === 100 ? 0.75 : 0.35) : 0) || (rg.hot < 1.1 ? 1.4 - 0.7 * up : 0);
    rg.camZ += ((Z0 + 1.25 + 0.55 * up + 2 * wide - follow) - rg.camZ) * Math.min(1, dt * 3); rg.shake = Math.max(0, rg.shake - dt * 2.5);
    const sh = rg.shake * 0.02 * Math.sin(now * 0.09), d = [...dragS.values()].find((x) => x.i === i);
    cam.position.set(rg.X + sh, 1.55 + 0.45 * up + sh * 0.6, rg.camZ); cam.lookAt(rg.X, 0.82 + 0.13 * up + 0.2 * wide, -0.55);
    rg.aim.visible = !!d && !L.busy; if (d) { rg.aim.rotation.y = -d.a * 0.22; rg.aim.scale.y = 0.35 + Math.min(1.25, d.p) * 1.4; rg.aim.material.color.set(d.p > 1.05 ? 0xff3b6b : d.p > 0.6 ? 0x7dff4d : 0x22e4ff); }
    r.setViewport(c.x, H - c.y - c.h, c.w, c.h); r.setScissor(c.x, H - c.y - c.h, c.w, c.h); if (HALL && n > 2) { const key = `${Math.round(c.w)}x${Math.round(c.h)}`; if (i === 0 && flatFor !== key) { flatFor = key; HALL.moveTo(rg.X); cam.updateMatrixWorld(); const pr = r.getPixelRatio(); HALL.flat(r, cam, c.w * pr, c.h * pr); r.setViewport(c.x, H - c.y - c.h, c.w, c.h); r.setScissor(c.x, H - c.y - c.h, c.w, c.h); } } else HALL?.moveTo(rg.X); r.render(scene, cam);
  });
  ci.draw(g, cells); g.textBaseline = 'middle';
  cells.forEach((c, i) => {
    const L = lanes[i]; if (!L) return; g.strokeStyle = P[i]; g.lineWidth = 4; g.strokeRect(c.x + 2, c.y + 2, c.w - 4, c.h - 4);
    const bar = c.y + (i < 2 || cells.length < 3 ? 0 : 0); g.lineJoin = 'round'; g.font = '700 26px Impact,sans-serif'; if (HALL) { g.fillStyle = 'rgba(20,12,30,.82)'; g.fillRect(c.x + 4, c.y + 4, Math.min(c.w - 8, Math.max(g.measureText(`${nameOf(i, humans)}  ${L.score}`).width + 18, 20 + BALLS * Math.min(15, (c.w - 40) / BALLS))), 54); } g.lineWidth = 5; g.strokeStyle = '#14100c';
    g.fillStyle = P[i]; g.textAlign = 'left'; g.font = '700 26px Impact,sans-serif'; g.strokeText(`${nameOf(i, humans)}  ${L.score}`, c.x + 12, c.y + 22); g.fillText(`${nameOf(i, humans)}  ${L.score}`, c.x + 12, c.y + 22);
    for (let k = 0; k < BALLS; k++) { g.fillStyle = k < L.left ? P[i] : '#3a3026'; g.beginPath(); g.arc(c.x + 18 + k * Math.min(15, (c.w - 40) / BALLS), c.y + 46, 5.5, 0, 7); g.fill(); g.lineWidth = 2; g.stroke(); g.lineWidth = 5; }
    if (!L.over && L.left === BALLS && !L.shot) { g.textAlign = 'center'; g.font = '700 20px Impact,sans-serif'; g.fillStyle = '#e8dcc0'; if (!hub) { const ph = (now / 1100) % 1, e = ph * ph * (3 - 2 * ph), gx = c.x + c.w / 2, y0 = c.y + c.h * 0.9, y1 = c.y + c.h * 0.58; g.save(); g.globalAlpha = 0.85 * (ph < 0.85 ? 1 : (1 - ph) / 0.15); g.strokeStyle = 'rgba(20,16,12,.7)'; g.lineWidth = 7; g.setLineDash([2, 13]); g.lineCap = 'round'; g.beginPath(); g.moveTo(gx, y0); g.lineTo(gx, y1); g.stroke(); g.setLineDash([]); g.fillStyle = '#27d3e6'; g.beginPath(); g.arc(gx, y0 + (y1 - y0) * e, 18, 0, 7); g.fill(); g.strokeStyle = '#14100c'; g.lineWidth = 4; g.stroke(); g.restore(); }
    }
    if (L.over) { g.textAlign = 'center'; g.font = '700 34px Impact,sans-serif'; g.fillStyle = P[i]; g.fillText('DONE', c.x + c.w / 2, c.y + c.h * 0.6); }
  });
  for (const f of fxs) { const c = cells[f.i]; g.save(); g.fillStyle = f.pts === 100 ? '#ffe36a' : '#7fe0ff'; for (const q of f.sp) { g.globalAlpha = Math.max(0, 1 - f.t * 1.5); g.beginPath(); g.arc(c.x + c.w / 2 + Math.cos(q.a) * q.v * f.t, c.y + c.h * 0.38 + Math.sin(q.a) * q.v * f.t + 120 * f.t * f.t, q.r, 0, 6.28); g.fill(); } g.restore(); const big = f.pts === 100, tall = c.w < c.h * 1.2; g.globalAlpha = Math.max(0, Math.min(1, (big ? 0.85 : 0.75) / 0.2 - f.t / 0.2)); g.textAlign = 'center'; const pop = (big ? 72 : f.pts ? 50 : 32) * (1 + 0.4 * Math.max(0, 1 - f.t / 0.12)); g.font = `700 ${Math.round(Math.min(pop, c.w * 0.4))}px Impact,sans-serif`; g.lineWidth = 6; g.strokeStyle = '#14100c'; const txt = f.pts ? `+${f.pts}` : f.kind === 'long' ? 'TOO HARD' : f.kind === 'short' ? 'TOO SOFT' : 'MISS', tx = tall ? c.x + c.w / 2 : c.x + c.w / 2 + c.h * 0.27 + g.measureText(txt).width / 2, y = c.y + c.h * (tall ? 0.6 : 0.4) - f.t * 30; g.strokeText(txt, tx, y); g.fillStyle = f.pts >= 50 ? '#fff2a0' : '#e8dcc0'; g.fillText(txt, tx, y); g.globalAlpha = 1; }
}
if (q.get('test') === '1') window.__cam = { state: () => ({ phase: mode === 'play' ? (ci.on ? 'countin' : lanes[0]?.shot ? 'rolling' : 'aim') : mode, score: lanes[0]?.score ?? 0, scores: lanes.map((L) => L.score), left: lanes[0]?.left ?? 0, time: null }), start: (n = 1) => start(n, null, null), roll: (aim = 0, power = 0.75) => doShoot(0, power, aim) };   // for graders, only with ?test=1. Nine balls, no clock: time is null, left counts the balls
helpLine([{ text: () => (hub ? 'SWING LOW, LET GO BELOW YOUR CHEST' : 'DRAG UP, LET GO'), done: () => acted }], () => mode === 'play');
