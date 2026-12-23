import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CamSetup, FakeSource, plate } from '../gameui/camsetup.js';
import { helpLine } from '../gameui/helpline.js';
import { friend } from '../gameui/friend.js';
import { again } from '../gameui/again.js';
import { CountIn } from '../gameui/countin.js';
import { Lane, Thrower, RIM, BR, START, BALLS } from './core.js';
import { cue, music } from '../audio/arcade/api.js';
const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), ci = new CountIn(q.has('fake') || q.has('seed') || q.has('demo'));
for (const [k, v] of [['--plate', plate('#e8dcc0', '#14100c', '#8a7d63')], ['--platedn', plate('#cdbf9d', '#14100c', '#8a7d63')], ['--plateq', plate('#3a3026', '#e8dcc0', '#b3441f')]]) document.documentElement.style.setProperty(k, v);
import { rivals, lanesFor, nameOf, wobble, rivalButton, winner } from '../gameui/cpu.js';
const r = new T.WebGLRenderer({ canvas: $('c'), antialias: true }), hud = $('h'), g = hud.getContext('2d');
r.toneMapping = T.ACESFilmicToneMapping; r.setScissorTest(true);
const scene = new T.Scene(); scene.background = new T.Color(0x14100c);
scene.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.7;
const key = new T.DirectionalLight(0xfff0e0, 2.4); key.position.set(-2, 6, 5); scene.add(key); scene.add(new T.DirectionalLight(0x88aaff, 0.8).translateX(3));
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const [hoopG, ballG] = await Promise.all(['basketball-hoop', 'basketball'].map((n) => loader.loadAsync(`models/${n}.glb`)));
const K = 2.53, SPACE = 40;   // the hoop model is scaled so its rim matches the lobby game's rim (radius .24); lanes sit 40 m apart so no lane sees another
{ const b = new T.Box3().setFromObject(hoopG.scene), c = b.getCenter(new T.Vector3()); hoopG.scene.userData.off = c; }
function ballMesh() { const m = ballG.scene.clone(true), b = new T.Box3().setFromObject(m), s = b.getSize(new T.Vector3()), k = BR * 2 * 1.55 / Math.max(s.x, s.y, s.z), c = b.getCenter(new T.Vector3()); m.scale.multiplyScalar(k); m.position.sub(c.multiplyScalar(k)); const o = new T.Group(); o.add(m); return o; }
const floor = new T.Mesh(new T.PlaneGeometry(400, 12), new T.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.55 })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 3); scene.add(floor);
const tex = (w, h, fn, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); } return t; };
floor.material.map = tex(256, 256, (x, w, h) => { x.fillStyle = '#b9824a'; x.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? 'rgba(255,220,150,.10)' : 'rgba(60,30,0,.10)'; x.fillRect(i * 32, 0, 32, h); x.fillStyle = 'rgba(60,30,0,.35)'; x.fillRect(i * 32, 0, 1.5, h); } }, [60, 3]); floor.material.color.set(0xffffff);
const wallTex = tex(512, 256, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1b1f3a'); gr.addColorStop(.62, '#2c2a52'); gr.addColorStop(1, '#2c2a52'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 12; i++) { x.fillStyle = ['#e0a82e', '#c8452a', '#e8dcc0'][i % 3]; x.beginPath(); const px = 20 + i * 42; x.moveTo(px, 10); x.lineTo(px + 30, 10); x.lineTo(px + 15, 56); x.fill(); }
  for (let r2 = 0; r2 < 5; r2++) for (let c2 = 0; c2 < 28; c2++) { x.fillStyle = (r2 + c2) % 2 ? '#3a3560' : '#2a2650'; x.fillRect(c2 * 18, 96 + r2 * 10, 18, 10); x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(c2 * 18 + 6, 98 + r2 * 10, 5, 4); }
  x.fillStyle = '#8a3b22'; x.fillRect(0, 170, w, 86); for (let k = 0; k < 16; k++) { x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(k * 32, 170, 2, 86); } x.fillStyle = '#e0a82e'; x.fillRect(0, 166, w, 5); });
const WALL = { w: 22, h: 6.4, z: -3.4, mat: 0.24 };   // the crowd picture, repeated so it reaches past a wide screen; the bottom `mat` share is the padded wall, which stands still while the crowd jumps
const lanesArt = [];
// the painted court: planks (a picture when it has loaded, drawn ones before), then the key, the free-throw circle, the three-point arc and the baseline, with the grain worn through the paint
function paintCourt(img) {
  return tex(1024, 1024, (x, w, h) => { const S = w / 8; if (img) { for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) x.drawImage(img, a * w / 2, b * h / 2, w / 2, h / 2); } else { x.fillStyle = '#b9824a'; x.fillRect(0, 0, w, h); for (let i = 0; i < 32; i++) { x.fillStyle = i % 2 ? 'rgba(255,220,150,.10)' : 'rgba(60,30,0,.14)'; x.fillRect(i * 32, 0, 32, h); } }
    const cx = w / 2, hoopY = (RIM.z + 3.4) * S, base = (3.4 - 1.05) * S; x.globalCompositeOperation = 'multiply'; x.fillStyle = 'rgba(196,58,38,.86)'; x.fillRect(cx - 1.5 * S, base, 3 * S, 4.3 * S); x.beginPath(); x.arc(cx, base + 4.3 * S, 1.5 * S, 0, 7); x.fill(); x.globalCompositeOperation = 'source-over';
    x.strokeStyle = 'rgba(250,244,230,.9)'; x.lineWidth = 0.07 * S; x.strokeRect(cx - 1.5 * S, base, 3 * S, 4.3 * S); x.beginPath(); x.arc(cx, base + 4.3 * S, 1.5 * S, 0, 7); x.stroke(); x.beginPath(); x.arc(cx, hoopY, 0.9 * S, 0, Math.PI); x.stroke(); x.beginPath(); x.moveTo(0, base); x.lineTo(w, base); x.stroke(); x.beginPath(); x.arc(cx, hoopY, 3.7 * S, 0, Math.PI); x.stroke();
    let q2 = 11; const rn = () => (q2 = (q2 * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 240; i++) { x.strokeStyle = `rgba(${rn() < 0.5 ? '255,236,200' : '50,24,8'},${0.05 + rn() * 0.1})`; x.lineWidth = 1 + rn() * 2; const a = rn() * w, b = rn() * h, l = 8 + rn() * 60, an = rn() * 6.3; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(an) * l, b + Math.sin(an) * l); x.stroke(); } });
}
const courtMat = new T.MeshStandardMaterial({ map: paintCourt(null), roughness: 0.42 }), wallMat = new T.MeshBasicMaterial({ map: wallTex, color: 0xd6d6e0 }), poleMat = new T.MeshStandardMaterial({ color: 0x1c1f2c, roughness: 0.5, metalness: 0.5 });
const flashT = tex(64, 64, (x) => { const g2 = x.createRadialGradient(32, 32, 1, 32, 32, 31); g2.addColorStop(0, '#fff'); g2.addColorStop(0.25, 'rgba(255,250,230,.8)'); g2.addColorStop(1, 'rgba(255,250,230,0)'); x.fillStyle = g2; x.fillRect(0, 0, 64, 64); });
function slice(y0, y1) { const m = new T.Mesh(new T.PlaneGeometry(WALL.w, WALL.h * (y1 - y0)), wallMat), uv = m.geometry.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) - 0.5) * 2 + 0.5, y0 + uv.getY(k) * (y1 - y0)); return m; }
function arena(X) {
  const crowd = slice(WALL.mat, 1), mat = slice(0, WALL.mat); crowd.position.set(X, WALL.h * (1 + WALL.mat) / 2, WALL.z - 0.02); mat.position.set(X, WALL.h * WALL.mat / 2, WALL.z); scene.add(crowd, mat);
  const court = new T.Mesh(new T.PlaneGeometry(8, 8), courtMat); court.rotation.x = -Math.PI / 2; court.position.set(X, 0.01, 0.6); scene.add(court);
  const pole = new T.Mesh(new T.CylinderGeometry(0.06, 0.075, 1.75, 12), poleMat); pole.position.set(X, 0.875, -0.78); const foot = new T.Mesh(new T.BoxGeometry(0.8, 0.16, 0.7), poleMat); foot.position.set(X, 0.08, -0.95); scene.add(pole, foot);
  const fl = Array.from({ length: 14 }, () => { const m = new T.Mesh(new T.PlaneGeometry(0.5, 0.5), new T.MeshBasicMaterial({ map: flashT, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); m.visible = false; scene.add(m); return m; });
  lanesArt.push({ X, crowd, y0: crowd.position.y, fl });
}
// the crowd: it always sways a little, jumps on a swish, and phones flash all over the stands
function crowdTick(i, hot, now) {
  const A = lanesArt[i], e = Math.max(0, 1 - hot / 1.5); A.crowd.position.y = A.y0 + Math.sin(now * 0.0016) * 0.008 + e * 0.09 * Math.abs(Math.sin(hot * 13));
  A.fl.forEach((m, k) => { const u = (hot - k * 0.085) / 0.2; if (u > 0 && u < 1) { if (!m.visible) m.position.set(A.X + (Math.random() - 0.5) * 9, 2.2 + Math.random() * 3, WALL.z + 0.05); m.visible = true; m.scale.setScalar(0.35 + Math.sin(u * 3.14) * 0.6); m.material.opacity = Math.sin(u * 3.14); } else m.visible = false; });
}
for (let i = 0; i < 4; i++) arena(i * SPACE);
wallTex.wrapS = T.RepeatWrapping;
// the pictures come in behind the first frame; the drawn court stays if they never do
new T.TextureLoader().load('art/crowd.jpg', (t) => { t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.anisotropy = 4; wallMat.map = t; wallMat.needsUpdate = true; });
new T.ImageLoader().load('art/floor.jpg', (im) => { courtMat.map = paintCourt(im); courtMat.needsUpdate = true; });
scene.background = new T.Color(0x23203f); scene.fog = new T.Fog(0x23203f, 14, 60);
let W = 0, H = 0, mode = 'menu', n = 1, touchN = 1, lanes = [], hub = null, lock = null, cells = [], rigs = [], th = [], dragS = new Map(), over = false;
let best = +localStorage.getItem('rimriot-best') || 0; $('best').textContent = best ? `BEST: ${best}` : '';
function size() { const d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; r.setPixelRatio(d); r.setSize(W, H, false); hud.width = W * d; hud.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); layout(); }
function layout() {
  const cols = n === 1 ? 1 : n === 2 ? (W > H ? 2 : 1) : n === 3 ? (W > H ? 3 : 2) : (W > H ? 4 : 2), rows = Math.ceil(n / cols), cw = W / cols, ch = H / rows; cells = [];
  for (let i = 0; i < n; i++) cells.push({ x: (i % cols) * cw, y: Math.floor(i / cols) * ch, w: cw, h: ch });
}
addEventListener('resize', size); size();
// the net moves, not the whole hoop: vertices under the rim bulge round the ball as it drops through (uB how deep, uA how much) and flick up after it (uF)
function netMaterial(m, X) {
  const u = { uRim: { value: new T.Vector3(X + RIM.x, RIM.y, RIM.z) }, uA: { value: 0 }, uB: { value: 0 }, uF: { value: 0 } }; m = m.clone();
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u); sh.vertexShader = 'uniform vec3 uRim; uniform float uA, uB, uF;\n' + sh.vertexShader.replace('#include <project_vertex>', `vec4 wp = modelMatrix * vec4(transformed, 1.0); float nd = uRim.y - wp.y; vec2 rv = wp.xz - uRim.xz; float rl = length(rv);
    if (nd > 0.035 && nd < 0.62 && rl < 0.3) { float k = clamp(nd / 0.42, 0.0, 1.0), bul = uA * exp(-pow((nd - uB) / 0.12, 2.0)); wp.xz += rv / max(rl, 0.001) * bul * 0.085; wp.y += -uA * k * 0.06 + uF * k * k * 0.24; wp.xz += rv * uF * k * 1.1; }
    vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`); };
  m.customProgramCacheKey = () => 'rim-net'; return [m, u];
}
function build(count) {
  for (const x of rigs) { scene.remove(x.hoop, x.ready, ...x.balls.values()); } rigs = [];
  for (let i = 0; i < 4; i++) {
    const hoop = hoopG.scene.clone(true), o = hoopG.scene.userData.off, X = i * SPACE, g0 = new T.Group();
    hoop.position.sub(o); g0.add(hoop); let net; hoop.traverse((o2) => { if (o2.isMesh) [o2.material, net] = netMaterial(o2.material, X); }); g0.scale.setScalar(K);
    g0.position.set(X + RIM.x - 0, RIM.y + 0.079 * K, RIM.z - 0.404 * K);   // rim in the model sits .079 below and .404 in front of its centre
    scene.add(g0); const ready = ballMesh(); scene.add(ready);
    rigs.push({ net, netT: 9, hot: 9, hoop: g0, ready, balls: new Map(), X, cam: new T.PerspectiveCamera(48, 1, 0.1, 100) });
  }
}
build();
let humans = 1, bots = []; const pal = friend('rimriot', 'Rim Riot');   // no luck in Rim Riot: the same five balls for everyone, so the seed is always 1
function start(players, hubIn, lockIn) {
  music('play'); again(false); ci.start();
  humans = players; n = lanesFor(players); bots = Array.from({ length: n }, (_, i) => ({ t: 1.2 + Math.random() * 1.5, k: 1 + 0.12 * (i - humans) })); hub = hubIn; lock = lockIn; mode = 'play'; over = false; lanes = Array.from({ length: n }, () => new Lane());
  th = Array.from({ length: n }, () => ({ l: new Thrower(), r: new Thrower() })); layout();
  $('menu').hidden = true; $('pause').hidden = false;
  window.__rim = { lanes, mode: () => mode, shoot: (i, p, a) => doShoot(i, p, a) };
}
const setup = new CamSetup({ players: 4, source: q.get('fake') ? (window.__fakeSource = new FakeSource((now) => (window.__pose ? window.__pose(now) : []))) : undefined, fallbackLabel: 'USE TOUCH', onNoCamera: () => start(1, null, null), onReady: (h, l) => start(Math.max(1, l.n), h, l), onCancel: () => { $('menu').hidden = false; } });
window.__setup = setup;
$('cam').onclick = () => { $('menu').hidden = true; setup.open(); };
rivalButton($('cnt'));
document.querySelectorAll('#cnt .btn').forEach((b) => { b.onclick = () => { if (mode === 'menu' || mode === 'over') start(+b.dataset.n, null, null); }; });
$('pause').onclick = () => { mode = 'menu'; $('pause').hidden = true; if (hub) { setup.recalibrate(); setup.o.onReady = (h, l) => { hub = h; lock = l; mode = 'play'; $('pause').hidden = false; }; } else { $('menu').hidden = false; $('menu').querySelector('h1').textContent = 'RIM RIOT'; } };
// touch and mouse: drag up inside your lane and let go. Length is the power, slant the aim (the lobby game's flick).
addEventListener('pointerdown', (e) => { if (mode !== 'play' || hub) return; const i = cells.findIndex((c) => e.clientX >= c.x && e.clientX < c.x + c.w && e.clientY >= c.y && e.clientY < c.y + c.h); if (i >= 0) dragS.set(e.pointerId, { i, x: e.clientX, y: e.clientY }); });
const lift = (e) => { const d = dragS.get(e.pointerId); if (!d) return; dragS.delete(e.pointerId); const dy = d.y - e.clientY; if (e.type === 'pointerup' && dy > 20) doShoot(d.i, dy / (cells[d.i].h * 0.3), (e.clientX - d.x) / dy); };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
addEventListener('keydown', (e) => { if (mode === 'play' && e.code === 'Space') doShoot(0, 0.9, 0); });
let fxs = [];
let acted = false, demoT = 0.8;
function doShoot(i, p, a) { const L = lanes[i]; if (!L || ci.on) return; if (i < humans) acted = true; const b = L.shoot(p, a); if (b) { cue('thump', { gain: 0.4 }); rigs[i].balls.set(b, ballMesh().translateX(0)); scene.add(rigs[i].balls.get(b)); navigator.vibrate?.(10); } }
const ev = (i) => ({ rim: () => { cue('rim'); rigs[i].rj = 1; }, board: () => { cue('thump'); rigs[i].rj = 0.5; }, basket: (b, L) => {
  const rg = rigs[i], clean = !b.rim; rg.netBall = b; if (clean) { rg.hot = 0; cue('swish', { gain: 2 }); cue('cheer', { gain: 0.8 }); } if (L.streak >= 3) rg.slow = 0.5;
  cue(L.best >= BALLS ? 'win' : L.streak >= 3 ? 'streak' : clean ? 'gold' : 'pop'); fxs.push({ i, t: 0, txt: L.msg, clean }); navigator.vibrate?.(clean ? [30, 40, 60] : 40); }, gone: (b) => { const m = rigs[i].balls.get(b); if (m) { scene.remove(m); rigs[i].balls.delete(b); } } });
// a clean ball dropping on the rim and through the net runs in slow motion, only in its own lane
const falling = (L) => L.balls.some((b) => !b.rim && !b.board && b.vy < 0 && b.y < RIM.y + 0.26 && b.y > RIM.y - 0.5 && Math.hypot(b.x - RIM.x, b.z - RIM.z) < 0.16);
function hoopTick(rg, dt, now) {
  crowdTick(rigs.indexOf(rg), rg.hot, now);
  rg.rj = Math.max(0, (rg.rj || 0) - dt * 3); rg.hoop.rotation.x = 0.03 * rg.rj * Math.sin(now * 0.04); rg.hot += dt; rg.slow = Math.max(0, (rg.slow || 0) - dt);
  const u = rg.net, b = rg.netBall; if (b) { const d = RIM.y - b.y; u.uB.value = d; u.uA.value = Math.max(0, Math.min(1, d / 0.08)) * Math.max(0, Math.min(1, (0.62 - d) / 0.14)); if (d > 0.55) { rg.netBall = null; rg.netT = 0; } } else u.uA.value = 0;
  rg.netT += dt; u.uF.value = rg.netT < 1.6 ? Math.exp(-3.4 * rg.netT) * Math.sin(rg.netT * 15) : 0;
}
let last = performance.now(); window.__ft = [];
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; const t0 = performance.now();
  if (mode === 'play') {
    if (hub) { const ps = hub.poll(now); for (let i = 0; i < n; i++) { const p = ps[i]; if (!p) continue; const asp = p.asp, sp = lock.span[i];
      for (const [s, h, sh] of [['l', p.lh, p.ls], ['r', p.rh, p.rs]]) { const t = th[i][s].feed(h.y, h.x * asp, sh.x * asp, sp, dt); if (t) doShoot(i, t.p, t.a); } } }
    ci.tick(dt); botTick(dt);
    lanes.forEach((L, i) => { const f = rigs[i].slow > 0 || falling(L) ? 0.36 : 1; L.update(dt * f, ev(i)); hoopTick(rigs[i], dt * (f < 1 ? 0.6 : 1), now); });
    if (q.get('demo') === 'hit' && lanes[0] && !lanes[0].balls.length && (demoT -= dt) < 0) { demoT = 1.3; lanes[0].left = Math.max(2, lanes[0].left); doShoot(0, 0.9, 0); }   // for graders: clean swishes, for ever
    if (lanes.every((L) => L.over) && lanes.every((L) => !L.balls.length)) { mode = 'over'; music('menu'); const row = again(true, { cam: !!hub, n: humans }); cue('cheer'); const sc = lanes.map((L) => L.score), b = Math.max(...sc); const top = Math.max(...sc.slice(0, humans)), fresh = top > best; if (fresh) { best = top; localStorage.setItem('rimriot-best', top); } $('menu').hidden = false; $('menu').querySelector('h1').textContent = n > 1 ? winner(sc, humans) : `${b} POINTS`; $('best').textContent = n === 1 ? (fresh ? 'NEW BEST!' : `BEST: ${best}`) : sc.map((s, i) => `${nameOf(i, humans)}: ${s}`).join('   '); const v = pal.over(row, { score: Math.max(...sc.slice(0, humans)), seed: 1, cam: !!hub, solo: humans === 1 }); if (v) { $('menu').querySelector('h1').textContent = v.head; $('best').textContent = v.line; } $('pause').hidden = true; }
  }
  draw(dt, now); const ft = window.__ft; ft.push(performance.now() - t0); if (ft.length > 300) ft.shift();
}
requestAnimationFrame(frame);
const P = ['#d9a82b', '#5aa0c8', '#c8506a', '#8fbf6a'];
function botTick(dt) { for (let i = humans; i < n; i++) { const L = lanes[i], b = bots[i]; if (!L || L.over || L.cool > 0 || L.left <= 0) continue; b.t -= dt; if (b.t > 0) continue; b.t = 1.1 + Math.random() * 1.4; doShoot(i, 0.9 + wobble() * 0.4 * b.k, wobble() * 0.5 * b.k); } }   // shoots like a person: about half go in
function draw(dt, now) {
  r.setViewport(0, 0, W, H); r.setScissor(0, 0, W, H); r.setClearColor(0x23203f); r.clear();
  g.clearRect(0, 0, W, H); if (!cells.length) return;
  if (mode === 'menu') { const rg = rigs[0], cam = rg.cam, asp = W / H, sw = Math.sin(now * 0.0004); cam.aspect = asp; cam.fov = asp < 0.8 ? 62 : 48; cam.updateProjectionMatrix(); cam.position.set(rg.X + sw * 0.4, 1.65, 3.7); cam.lookAt(rg.X, 1.95, -0.3); rg.ready.visible = false; r.render(scene, cam); return; }
  cells.forEach((c, i) => {
    const rg = rigs[i], cam = rg.cam, X = rg.X; cam.aspect = c.w / c.h; cam.fov = c.w / c.h < 0.8 ? 62 : 48; cam.updateProjectionMatrix();
    cam.position.set(X, 1.65, 3.0); cam.lookAt(X, 1.95, -0.3);
    const L = lanes[i]; let sh = 0; if (L) { for (const f of fxs) if (f.i === i && f.t < 0.25) sh = 0.012 * (1 - f.t / 0.25) * Math.sin(now * 0.12); }
    cam.position.x += sh; cam.position.y += sh * 0.7;
    rg.ready.position.set(X + START.x, START.y + Math.sin(now / 400 + i) * 0.02, START.z); rg.ready.visible = !!L && !L.over && L.cool === 0;
    if (L) for (const [b, m] of rg.balls) { m.position.set(X + b.x, b.y, b.z); m.rotation.x -= Math.hypot(b.vy, b.vz) * dt * 2.2; }
    r.setViewport(c.x, H - c.y - c.h, c.w, c.h); r.setScissor(c.x, H - c.y - c.h, c.w, c.h); r.render(scene, cam);
  });
  ci.draw(g, cells); g.textBaseline = 'middle'; g.font = '700 24px Impact,sans-serif'; g.textAlign = 'center';
  fxs = fxs.filter((f) => (f.t += dt) < 1.25);
  cells.forEach((c, i) => {
    const L = lanes[i]; g.strokeStyle = P[i]; g.lineWidth = 4; g.strokeRect(c.x + 2, c.y + 2, c.w - 4, c.h - 4);
    g.fillStyle = P[i]; g.textAlign = 'left'; g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = '#14100c'; g.font = '700 30px Impact,sans-serif'; const st = `${nameOf(i, humans)}  ${L ? L.score : 0}`; g.strokeText(st, c.x + 12, c.y + 24); g.fillText(st, c.x + 12, c.y + 24);
    if (L) for (let k = 0; k < BALLS; k++) { g.fillStyle = k < L.left ? '#ff8a3d' : '#3a3026'; g.lineWidth = 3; g.beginPath(); g.arc(c.x + 20 + k * 19, c.y + 53, 6.5, 0, 7); g.stroke(); g.fill(); }
    if (L && L.streak > 1) { g.lineWidth = 5; g.fillStyle = P[i]; g.font = '700 20px Impact,sans-serif'; g.strokeText(`${L.streak} IN A ROW`, c.x + 12, c.y + 78); g.fillText(`${L.streak} IN A ROW`, c.x + 12, c.y + 78); }
    if (L && L.over) { g.textAlign = 'center'; g.font = '700 34px Impact,sans-serif'; g.fillStyle = P[i]; g.fillText(L.paid ? `+${L.paid} TOKEN${L.paid > 1 ? 'S' : ''} BACK` : 'DONE', c.x + c.w / 2, c.y + c.h / 2); }
  });
  for (const f of fxs) { const c = cells[f.i], v = new T.Vector3(rigs[f.i].X + RIM.x, RIM.y - 0.1, RIM.z).project(rigs[f.i].cam), x = c.x + (v.x + 1) / 2 * c.w, y = c.y + (1 - v.y) / 2 * c.h, big = f.clean ? 1 : 0.6, S = Math.min(1, c.h / 420), life = f.clean ? 1.25 : 0.9;
    g.save(); g.beginPath(); g.rect(c.x, c.y, c.w, c.h); g.clip();
    if (f.clean && f.t < 0.5) { const u = f.t / 0.5; g.globalAlpha = 1 - u; g.strokeStyle = '#fff2a0'; g.lineWidth = 9 * (1 - u) + 1; g.beginPath(); g.ellipse(x, y, (30 + 190 * u) * S, (12 + 90 * u) * S, 0, 0, 7); g.stroke(); }
    g.globalAlpha = Math.max(0, 1 - f.t / 0.8); for (let k = 0; k < (f.clean ? 30 : 12); k++) { const a = k * 2.4, d = (18 + f.t * 330 * (0.5 + (k % 5) * 0.2)) * S * big; g.fillStyle = ['#ffd24a', '#ff7a3d', '#fff2a0'][k % 3]; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8 + f.t * f.t * 220 * S, (6 - f.t * 5) * big + 1, 0, 7); g.fill(); }
    const px = (f.clean ? 74 * (1 + 0.6 * Math.max(0, 1 - f.t / 0.14)) : 38) * S; g.globalAlpha = Math.max(0, Math.min(1, (life - f.t) * 3)); g.font = `700 ${Math.round(Math.min(px, c.w * 0.24))}px Impact,sans-serif`; g.textAlign = 'center'; g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = '#14100c'; g.fillStyle = f.clean ? '#ffd24a' : '#fff2a0'; const ty = Math.max(c.y + 70 * S, y - (150 + f.t * 26) * S); g.strokeText(f.txt, c.x + c.w / 2, ty); g.fillText(f.txt, c.x + c.w / 2, ty); g.restore(); }
}
helpLine([{ text: () => (hub ? 'PUSH THE BALL UP WITH ONE HAND' : 'DRAG UP, LET GO'), done: () => acted }], () => mode === 'play');
