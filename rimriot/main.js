import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CamSetup, FakeSource, plate } from '../gameui/camsetup.js';
import { Lane, Thrower, RIM, BR, START, BALLS } from './core.js';
const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search);
for (const [k, v] of [['--plate', plate('#e8dcc0', '#14100c', '#8a7d63')], ['--platedn', plate('#cdbf9d', '#14100c', '#8a7d63')], ['--plateq', plate('#3a3026', '#e8dcc0', '#b3441f')]]) document.documentElement.style.setProperty(k, v);
const r = new T.WebGLRenderer({ canvas: $('c'), antialias: true }), hud = $('h'), g = hud.getContext('2d');
r.toneMapping = T.ACESFilmicToneMapping; r.setScissorTest(true);
const scene = new T.Scene(); scene.background = new T.Color(0x14100c);
scene.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.7;
const key = new T.DirectionalLight(0xfff0e0, 2.4); key.position.set(-2, 6, 5); scene.add(key); scene.add(new T.DirectionalLight(0x88aaff, 0.8).translateX(3));
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const [hoopG, ballG] = await Promise.all(['basketball-hoop', 'basketball'].map((n) => loader.loadAsync(`models/${n}.glb`)));
const K = 2.53, SPACE = 40;   // the hoop model is scaled so its rim matches the lobby game's rim (radius .24); lanes sit 40 m apart so no lane sees another
{ const b = new T.Box3().setFromObject(hoopG.scene), c = b.getCenter(new T.Vector3()); hoopG.scene.userData.off = c; }
function ballMesh() { const m = ballG.scene.clone(true), b = new T.Box3().setFromObject(m), s = b.getSize(new T.Vector3()), k = BR * 2 / Math.max(s.x, s.y, s.z), c = b.getCenter(new T.Vector3()); m.scale.multiplyScalar(k); m.position.sub(c.multiplyScalar(k)); const o = new T.Group(); o.add(m); return o; }
const floor = new T.Mesh(new T.PlaneGeometry(400, 12), new T.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.55 })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 3); scene.add(floor);
let W = 0, H = 0, mode = 'menu', n = 1, touchN = 1, lanes = [], hub = null, lock = null, cells = [], rigs = [], th = [], dragS = new Map(), over = false;
const best = +localStorage.getItem('rimriot-best') || 0; $('best').textContent = best ? `BEST: ${best}` : '';
function size() { const d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; r.setPixelRatio(d); r.setSize(W, H, false); hud.width = W * d; hud.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); layout(); }
function layout() {
  const cols = n === 1 ? 1 : n === 2 ? (W > H ? 2 : 1) : n === 3 ? (W > H ? 3 : 2) : (W > H ? 4 : 2), rows = Math.ceil(n / cols), cw = W / cols, ch = (H - 40) / rows; cells = [];
  for (let i = 0; i < n; i++) cells.push({ x: (i % cols) * cw, y: 40 + Math.floor(i / cols) * ch, w: cw, h: ch });
}
addEventListener('resize', size); size();
function build(count) {
  for (const x of rigs) { scene.remove(x.hoop, x.ready, ...x.balls.values()); } rigs = [];
  for (let i = 0; i < 4; i++) {
    const hoop = hoopG.scene.clone(true), o = hoopG.scene.userData.off, X = i * SPACE, g0 = new T.Group();
    hoop.position.sub(o); g0.add(hoop); g0.scale.setScalar(K);
    g0.position.set(X + RIM.x - 0, RIM.y + 0.079 * K, RIM.z - 0.404 * K);   // rim in the model sits .079 below and .404 in front of its centre
    scene.add(g0); const ready = ballMesh(); scene.add(ready);
    rigs.push({ hoop: g0, ready, balls: new Map(), X, cam: new T.PerspectiveCamera(48, 1, 0.1, 100) });
  }
}
build();
function start(players, hubIn, lockIn) {
  n = players; hub = hubIn; lock = lockIn; mode = 'play'; over = false; lanes = Array.from({ length: n }, () => new Lane());
  th = Array.from({ length: n }, () => ({ l: new Thrower(), r: new Thrower() })); layout();
  $('menu').hidden = true; $('pause').hidden = false;
  window.__rim = { lanes, mode: () => mode, shoot: (i, p, a) => doShoot(i, p, a) };
}
const setup = new CamSetup({ players: 4, source: q.get('fake') ? (window.__fakeSource = new FakeSource((now) => (window.__pose ? window.__pose(now) : []))) : undefined, fallbackLabel: 'USE TOUCH', onReady: (h, l) => start(Math.max(1, l.n), h, l), onCancel: () => { $('menu').hidden = false; } });
window.__setup = setup;
$('cam').onclick = () => { $('menu').hidden = true; setup.open(); };
$('touch').onclick = () => { touchN = touchN % 4 + 1; $('touch').textContent = `TOUCH, ${touchN} PLAYER${touchN > 1 ? 'S' : ''}`; clearTimeout(window.__tt); window.__tt = setTimeout(() => { if (mode === 'menu') start(touchN, null, null); }, 900); };
$('pause').onclick = () => { mode = 'menu'; $('pause').hidden = true; if (hub) { setup.recalibrate(); setup.o.onReady = (h, l) => { hub = h; lock = l; mode = 'play'; $('pause').hidden = false; }; } else $('menu').hidden = false; };
// touch and mouse: drag up inside your lane and let go. Length is the power, slant the aim (the lobby game's flick).
addEventListener('pointerdown', (e) => { if (mode !== 'play' || hub) return; const i = cells.findIndex((c) => e.clientX >= c.x && e.clientX < c.x + c.w && e.clientY >= c.y && e.clientY < c.y + c.h); if (i >= 0) dragS.set(e.pointerId, { i, x: e.clientX, y: e.clientY }); });
const lift = (e) => { const d = dragS.get(e.pointerId); if (!d) return; dragS.delete(e.pointerId); const dy = d.y - e.clientY; if (e.type === 'pointerup' && dy > 20) doShoot(d.i, dy / (cells[d.i].h * 0.3), (e.clientX - d.x) / dy); };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
addEventListener('keydown', (e) => { if (mode === 'play' && e.code === 'Space') doShoot(0, 0.9, 0); });
let fxs = [];
function doShoot(i, p, a) { const L = lanes[i]; if (!L) return; const b = L.shoot(p, a); if (b) { rigs[i].balls.set(b, ballMesh().translateX(0)); scene.add(rigs[i].balls.get(b)); navigator.vibrate?.(10); } }
const ev = (i) => ({ basket: (b, L) => { fxs.push({ i, t: 0, txt: L.msg }); navigator.vibrate?.(40); }, gone: (b) => { const m = rigs[i].balls.get(b); if (m) { scene.remove(m); rigs[i].balls.delete(b); } } });
let last = performance.now(); window.__ft = [];
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; const t0 = performance.now();
  if (mode === 'play') {
    if (hub) { const ps = hub.poll(now); for (let i = 0; i < n; i++) { const p = ps[i]; if (!p) continue; const asp = p.asp, sp = lock.span[i];
      for (const [s, h, sh] of [['l', p.lh, p.ls], ['r', p.rh, p.rs]]) { const t = th[i][s].feed(h.y, h.x * asp, sh.x * asp, sp, dt); if (t) doShoot(i, t.p, t.a); } } }
    lanes.forEach((L, i) => L.update(dt, ev(i)));
    if (lanes.every((L) => L.over) && lanes.every((L) => !L.balls.length)) { mode = 'over'; const sc = lanes.map((L) => L.score), b = Math.max(...sc); if (b > best) localStorage.setItem('rimriot-best', b); $('menu').hidden = false; $('menu').querySelector('h1').textContent = n > 1 ? `PLAYER ${sc.indexOf(b) + 1} WINS` : `${b} POINTS`; $('best').textContent = sc.map((s, i) => `P${i + 1}: ${s}`).join('   '); $('pause').hidden = true; }
  }
  draw(dt, now); const ft = window.__ft; ft.push(performance.now() - t0); if (ft.length > 300) ft.shift();
}
requestAnimationFrame(frame);
const P = ['#d9a82b', '#5aa0c8', '#c8506a', '#8fbf6a'];
function draw(dt, now) {
  r.setViewport(0, 0, W, H); r.setScissor(0, 0, W, H); r.setClearColor(0x14100c); r.clear();
  g.clearRect(0, 0, W, H); if (mode === 'menu' || !cells.length) return;
  cells.forEach((c, i) => {
    const rg = rigs[i], cam = rg.cam, X = rg.X; cam.aspect = c.w / c.h; cam.fov = c.w / c.h < 0.8 ? 62 : 48; cam.updateProjectionMatrix();
    cam.position.set(X, 1.65, 3.5); cam.lookAt(X, 1.95, -0.3);
    const L = lanes[i]; let sh = 0; if (L) { for (const f of fxs) if (f.i === i && f.t < 0.25) sh = 0.012 * (1 - f.t / 0.25) * Math.sin(now * 0.12); }
    cam.position.x += sh; cam.position.y += sh * 0.7;
    rg.ready.position.set(X + START.x, START.y + Math.sin(now / 400 + i) * 0.02, START.z); rg.ready.visible = !!L && !L.over && L.cool === 0;
    if (L) for (const [b, m] of rg.balls) { m.position.set(X + b.x, b.y, b.z); m.rotation.x -= Math.hypot(b.vy, b.vz) * dt * 2.2; }
    r.setViewport(c.x, H - c.y - c.h, c.w, c.h); r.setScissor(c.x, H - c.y - c.h, c.w, c.h); r.render(scene, cam);
  });
  g.textBaseline = 'middle'; g.font = '700 24px Impact,sans-serif'; g.textAlign = 'center';
  fxs = fxs.filter((f) => (f.t += dt) < 0.9);
  cells.forEach((c, i) => {
    const L = lanes[i]; g.strokeStyle = P[i]; g.lineWidth = 4; g.strokeRect(c.x + 2, c.y + 2, c.w - 4, c.h - 4);
    g.fillStyle = P[i]; g.textAlign = 'left'; g.font = '700 26px Impact,sans-serif'; g.fillText(`P${i + 1}  ${L ? L.score : 0}`, c.x + 12, c.y + 24);
    if (L && L.streak > 1) { g.font = '700 18px Impact,sans-serif'; g.fillText(`${L.streak} IN A ROW`, c.x + 12, c.y + 48); }
    if (L) { for (let k = 0; k < BALLS; k++) { g.fillStyle = k < L.left ? P[i] : '#3a3026'; g.beginPath(); g.arc(c.x + c.w - 16 - k * 18, c.y + 20, 6, 0, 7); g.fill(); } }
    if (L && !L.started && !L.over) { g.textAlign = 'center'; g.font = '700 20px Impact,sans-serif'; g.fillStyle = '#e8dcc0'; g.fillText(hub ? 'PUSH THE BALL UP' : 'DRAG UP, LET GO', c.x + c.w / 2, c.y + c.h - 20); }
    if (L && L.over) { g.textAlign = 'center'; g.font = '700 34px Impact,sans-serif'; g.fillStyle = P[i]; g.fillText(L.paid ? `+${L.paid} TOKEN${L.paid > 1 ? 'S' : ''} BACK` : 'DONE', c.x + c.w / 2, c.y + c.h / 2); }
  });
  for (const f of fxs) { const c = cells[f.i]; g.globalAlpha = 1 - f.t / 0.9; g.font = '700 34px Impact,sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff2a0'; g.fillText(f.txt, c.x + c.w / 2, c.y + c.h * 0.3 - f.t * 40); g.globalAlpha = 1; }
}
