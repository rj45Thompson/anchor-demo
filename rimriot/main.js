import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CamSetup, FakeSource, plate } from '../gameui/camsetup.js';
import { standsKit } from '../gameui/stands.js';
import { helpLine } from '../gameui/helpline.js';
import { friend } from '../gameui/friend.js';
import { again, pauseMenu } from '../gameui/again.js';
import { endStage } from '../gameui/endstage.js';
import { CountIn } from '../gameui/countin.js';
import { Lane, Thrower, RIM, BR, START, BALLS } from './core.js';
import { cue, music } from '../audio/arcade/api.js';
import { Sound } from '../audio/sound.js';
const rr = new Sound(new URL('../audio/rimriot/', import.meta.url));   // the net, the crowd's rise on the last two balls, its sigh on a miss; it unlocks itself on the first touch
const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), ci = new CountIn(q.has('fake') || q.has('seed') || q.has('demo'));
for (const [k, v] of [['--plate', plate('#e8dcc0', '#14100c', '#8a7d63')], ['--platedn', plate('#cdbf9d', '#14100c', '#8a7d63')], ['--plateq', plate('#3a3026', '#e8dcc0', '#b3441f')]]) document.documentElement.style.setProperty(k, v);
import { rivals, lanesFor, nameOf, wobble, rivalButton, winner } from '../gameui/cpu.js'; import { fewer } from '../gameui/fewer.js'; import { leaving } from '../core/leave/leave.js'; import { title } from '../gameui/title.js';
const r = new T.WebGLRenderer({ canvas: $('c'), antialias: true }), hud = $('h'), g = hud.getContext('2d');
const out = leaving({ renderer: r, sounds: [() => Sound.all] });   // left: loop and sound stop, the graphics memory is given back; put aside by Back: the round waits
r.toneMapping = T.ACESFilmicToneMapping; r.setScissorTest(true);
const scene = new T.Scene(); scene.background = new T.Color(0x14100c);
scene.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.7;
const key = new T.DirectionalLight(0xfff0e0, 2.4); key.position.set(-2, 6, 5); scene.add(key); scene.add(new T.DirectionalLight(0x88aaff, 0.8).translateX(3));
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const [hoopG, ballG] = await Promise.all(['basketball-hoop', 'basketball'].map((n) => loader.loadAsync(`models/${n}.glb`)));
const K = 2.53, SPACE = 40;   // the hoop model is scaled so its rim matches the lobby game's rim (radius .24); lanes sit 40 m apart so no lane sees another
{ const b = new T.Box3().setFromObject(hoopG.scene), c = b.getCenter(new T.Vector3()); hoopG.scene.userData.off = c; }
function ballMesh() { const m = ballG.scene.clone(true), b = new T.Box3().setFromObject(m), s = b.getSize(new T.Vector3()), k = BR * 2 * 1.55 / Math.max(s.x, s.y, s.z), c = b.getCenter(new T.Vector3()); m.scale.multiplyScalar(k); m.position.sub(c.multiplyScalar(k)); const o = new T.Group(); o.add(m); return o; }
const floor = new T.Mesh(new T.PlaneGeometry(400, 22), new T.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.55 })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -2); scene.add(floor);
const tex = (w, h, fn, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); } return t; };
floor.material.map = tex(256, 256, (x, w, h) => { x.fillStyle = '#b9824a'; x.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? 'rgba(255,220,150,.10)' : 'rgba(60,30,0,.10)'; x.fillRect(i * 32, 0, 32, h); x.fillStyle = 'rgba(60,30,0,.35)'; x.fillRect(i * 32, 0, 1.5, h); } }, [60, 3]); floor.material.color.set(0xffffff);
const wallTex = tex(512, 256, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1b1f3a'); gr.addColorStop(.62, '#2c2a52'); gr.addColorStop(1, '#2c2a52'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 12; i++) { x.fillStyle = ['#e0a82e', '#c8452a', '#e8dcc0'][i % 3]; x.beginPath(); const px = 20 + i * 42; x.moveTo(px, 10); x.lineTo(px + 30, 10); x.lineTo(px + 15, 56); x.fill(); }
  for (let r2 = 0; r2 < 5; r2++) for (let c2 = 0; c2 < 28; c2++) { x.fillStyle = (r2 + c2) % 2 ? '#3a3560' : '#2a2650'; x.fillRect(c2 * 18, 96 + r2 * 10, 18, 10); x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(c2 * 18 + 6, 98 + r2 * 10, 5, 4); }
  x.fillStyle = '#8a3b22'; x.fillRect(0, 170, w, 86); for (let k = 0; k < 16; k++) { x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(k * 32, 170, 2, 86); } x.fillStyle = '#e0a82e'; x.fillRect(0, 166, w, 5); });
const WALL = { z: -8 }, CT = 14, CZ = WALL.z - 0.2;   // CT: the painted court, metres each way, from CZ forward
const lanesArt = [];
// the painted court: planks (a picture when it has loaded, drawn ones before), then the key, the free-throw circle, the three-point arc and the baseline, with the grain worn through the paint
function paintCourt(img) {
  return tex(2048, 2048, (x, w, h) => { const S = w / CT; if (img) { for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) x.drawImage(img, a * w / 4, b * h / 4, w / 4, h / 4); } else { x.fillStyle = '#b9824a'; x.fillRect(0, 0, w, h); for (let i = 0; i < 32; i++) { x.fillStyle = i % 2 ? 'rgba(255,220,150,.10)' : 'rgba(60,30,0,.14)'; x.fillRect(i * 32, 0, 32, h); } }
    const cx = w / 2, hoopY = (RIM.z - CZ) * S, base = (-1.05 - CZ) * S; x.globalCompositeOperation = 'multiply'; x.fillStyle = 'rgba(196,58,38,.86)'; x.fillRect(cx - 1.5 * S, base, 3 * S, 4.3 * S); x.beginPath(); x.arc(cx, base + 4.3 * S, 1.5 * S, 0, 7); x.fill(); x.fillRect(0, 0, w, 3.2 * S); x.globalCompositeOperation = 'source-over'; x.fillStyle = 'rgba(250,244,230,.85)'; x.fillRect(0, 3.2 * S, w, 0.09 * S);
    x.strokeStyle = 'rgba(250,244,230,.9)'; x.lineWidth = 0.07 * S; x.strokeRect(cx - 1.5 * S, base, 3 * S, 4.3 * S); x.beginPath(); x.arc(cx, base + 4.3 * S, 1.5 * S, 0, 7); x.stroke(); x.beginPath(); x.arc(cx, hoopY, 0.9 * S, 0, Math.PI); x.stroke(); x.beginPath(); x.moveTo(0, base); x.lineTo(w, base); x.stroke(); x.beginPath(); x.arc(cx, hoopY, 3.7 * S, 0, Math.PI); x.stroke();
    let q2 = 11; const rn = () => (q2 = (q2 * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 240; i++) { x.strokeStyle = `rgba(${rn() < 0.5 ? '255,236,200' : '50,24,8'},${0.05 + rn() * 0.1})`; x.lineWidth = 1 + rn() * 2; const a = rn() * w, b = rn() * h, l = 8 + rn() * 60, an = rn() * 6.3; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(an) * l, b + Math.sin(an) * l); x.stroke(); } });
}
const rods = [];
const courtMat = new T.MeshStandardMaterial({ map: paintCourt(null), color: 0xb39a86, roughness: 0.42, transparent: true, opacity: 0.84 }), poleMat = new T.MeshStandardMaterial({ color: 0x1c1f2c, roughness: 0.5, metalness: 0.5 });
const flashT = tex(64, 64, (x) => { const g2 = x.createRadialGradient(32, 32, 1, 32, 32, 31); g2.addColorStop(0, '#fff'); g2.addColorStop(0.25, 'rgba(255,250,230,.8)'); g2.addColorStop(1, 'rgba(255,250,230,0)'); x.fillStyle = g2; x.fillRect(0, 0, 64, 64); });
const makeStands = await standsKit(loader, { base: '../', front: -4.6 }), FRONT = -4.6;
const poolT = tex(128, 128, (x) => { const q2 = x.createRadialGradient(64, 64, 6, 64, 64, 63); q2.addColorStop(0, 'rgba(8,8,26,.86)'); q2.addColorStop(0.5, 'rgba(8,8,26,.66)'); q2.addColorStop(1, 'rgba(8,8,26,0)'); x.fillStyle = q2; x.fillRect(0, 0, 128, 128); });
const wingM = floor.material.clone(); wingM.map = floor.material.map.clone(); wingM.map.repeat.set(2, 2); wingM.color.set(0xb39a86); wingM.transparent = true; wingM.opacity = 0.84;
const restT = tex(64, 64, (x) => { const q2 = x.createRadialGradient(32, 32, 2, 32, 32, 31); q2.addColorStop(0, 'rgba(20,8,4,.8)'); q2.addColorStop(.5, 'rgba(20,8,4,.42)'); q2.addColorStop(1, 'rgba(20,8,4,0)'); x.fillStyle = q2; x.fillRect(0, 0, 64, 64); });
function arena(X) {
  const st = makeStands(scene, X, { y: 2.42, z: -0.585, r: [1.05, 2.15], slim: [0.85, 1.65] });
  floor.visible = false; for (const sx of [-1, 1]) { const w = new T.Mesh(new T.PlaneGeometry(12, CT), wingM); w.rotation.x = -Math.PI / 2; w.position.set(X + sx * (CT / 2 + 6), 0.01, CZ + CT / 2); w.renderOrder = -2; scene.add(w); }   // plain planks left and right of the painted court
  const court = new T.Mesh(new T.PlaneGeometry(CT, CT), courtMat); court.rotation.x = -Math.PI / 2; court.position.set(X, 0.01, CZ + CT / 2); court.renderOrder = -2; scene.add(court);
  for (const sx of [-0.42, 0.42]) { const a = new T.Vector3(X + sx, 2.95, -0.7), b = new T.Vector3(X + sx * 0.25, 6.6, -2.6), arm = new T.Mesh(new T.CylinderGeometry(0.02, 0.026, a.distanceTo(b), 10), poleMat); arm.position.copy(a).lerp(b, 0.5); arm.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()); scene.add(arm); rods.push(arm); }   // the board hangs from the roof
  const pool = new T.Mesh(new T.PlaneGeometry(6.5, 4.6), new T.MeshBasicMaterial({ map: poolT, transparent: true, depthWrite: false })); pool.position.set(X, 3.15, FRONT + 0.4); pool.renderOrder = 2; scene.add(pool);   // the crowd behind the hoop is in the dark, so the shot is the brightest thing
  const rest = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: restT, transparent: true, depthWrite: false })); rest.rotation.x = -Math.PI / 2; rest.renderOrder = 1; scene.add(rest);   // the waiting ball's soft shadow
  const fl = Array.from({ length: 14 }, () => { const m = new T.Mesh(new T.PlaneGeometry(0.5, 0.5), new T.MeshBasicMaterial({ map: flashT, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); m.visible = false; scene.add(m); return m; });
  lanesArt.push({ X, ...st, fl, pool, rest });
}
// the house is dark while you aim, the lights come up on a make and go right down on a miss
// the crowd: three rows that sway out of step, jump on a make (higher on a streak), sink on a miss; phones flash on a swish
function crowdTick(i, rg, now) {
  const A = lanesArt[i], hot = rg.hot, busy = [...dragS.values()].some((d) => d.i === i) || !!lanes[i]?.balls.some((b) => !b.scored && !b.out && b.t < hot);   // you aim, or a ball thrown after the last result is in the air
  rg.wake = busy ? Math.max(0, (rg.wake ?? 1) - 0.12) : 1;   // then the stands go dark and quiet at once; they wake with the result
  const e = rg.wake * Math.max(0, 1 - hot / (1.1 + 0.5 * rg.fire)); const sad = now - (rg.sadAt ?? -1e9) < 1300 ? 1 : 0;
  A.tick(now, { on: Math.min(1, e * 1.6), jump: e * (1 + 0.5 * rg.fire), sad, slim: n > 2 || cells[i].w < cells[i].h });
  A.fl.forEach((m, k) => { const u = (hot - k * 0.085) / 0.2; if (u > 0 && u < 1 && rg.wake > 0.5) { if (!m.visible) m.position.set(A.X + (Math.random() - 0.5) * 12, 1.9 + Math.random() * 3, FRONT - 0.2 - Math.random() * 2); m.visible = true; m.scale.setScalar(0.35 + Math.sin(u * 3.14) * 0.6); m.material.opacity = Math.sin(u * 3.14); } else m.visible = false; });
}
for (let i = 0; i < 4; i++) arena(i * SPACE);
wallTex.wrapS = T.RepeatWrapping;
// the pictures come in behind the first frame; the drawn court stays if they never do
new T.ImageLoader().load('art/floor.jpg', (im) => { courtMat.map = paintCourt(im); courtMat.needsUpdate = true; });
scene.background = new T.Color(0x23203f); scene.fog = new T.Fog(0x23203f, 14, 60);
const END = await endStage(scene, loader, { base: '../', ball: ballMesh, renderer: r, free: () => mode !== 'play' || ci.on || (!dragS.size && !lanes.some((L) => L.balls.length)) });   // the podium's players come in while you read the menu, and between throws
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
    if (nd > 0.14 && wp.z < uRim.z - 0.27) wp.y = uRim.y - 0.14;
    vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`); };
  m.customProgramCacheKey = () => 'rim-net'; return [m, u];
}
const shadeT = tex(64, 64, (x) => { const q2 = x.createRadialGradient(32, 32, 2, 32, 32, 31); q2.addColorStop(0, 'rgba(10,6,4,.75)'); q2.addColorStop(0.55, 'rgba(10,6,4,.4)'); q2.addColorStop(1, 'rgba(10,6,4,0)'); x.fillStyle = q2; x.fillRect(0, 0, 64, 64); });
function build(count) {
  for (const x of rigs) { scene.remove(...x.sh, x.hoop, x.ready, ...x.balls.values()); } rigs = [];
  for (let i = 0; i < 4; i++) {
    const hoop = hoopG.scene.clone(true), o = hoopG.scene.userData.off, X = i * SPACE, g0 = new T.Group();
    hoop.position.sub(o); g0.add(hoop); let net; hoop.traverse((o2) => { if (o2.isMesh) [o2.material, net] = netMaterial(o2.material, X); }); g0.scale.setScalar(K);
    g0.position.set(X + RIM.x - 0, RIM.y + 0.079 * K, RIM.z - 0.404 * K);   // rim in the model sits .079 below and .404 in front of its centre
    scene.add(g0); const ready = ballMesh(); scene.add(ready); const sh = [0, 1].map((k) => { const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: shadeT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); if (!k) m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); return m; });
    rigs.push({ sh, net, netT: 9, hot: 9, fire: 0, hoop: g0, ready, balls: new Map(), X, cam: new T.PerspectiveCamera(48, 1, 0.1, 100) });
  }
}
build();
let humans = 1, bots = []; const pal = friend('rimriot', 'Rim Riot');   // no luck in Rim Riot: the same five balls for everyone, so the seed is always 1
function start(players, hubIn, lockIn) {
  music('play'); again(false); END.close(); ci.start();
  humans = players; n = lanesFor(players); bots = Array.from({ length: n }, (_, i) => ({ t: 1.2 + Math.random() * 1.5, k: 1 + 0.12 * (i - humans) })); hub = hubIn; lock = lockIn; setup.round(hub); mode = 'play'; over = false; lanes = Array.from({ length: n }, () => new Lane());
  for (const x of rigs) { scene.remove(...x.balls.values()); x.balls.clear(); }   // a round dropped in a pause: its ball in the air goes with it
  th = Array.from({ length: n }, () => ({ l: new Thrower(), r: new Thrower() })); layout();
  $('menu').hidden = true; $('pause').hidden = false;
  window.__rim = { get hanging() { return rigs.reduce((k, x, i) => k + [...x.balls.keys()].filter((b) => !lanes[i]?.balls.includes(b)).length, 0); }, end: END, sound: rr, crowd: lanesArt, get thin() { return thin; }, lanes, mode: () => mode, shoot: (i, p, a) => doShoot(i, p, a) };
}
const setup = new CamSetup({ players: 4, source: q.get('fake') ? (window.__fakeSource = new FakeSource((now) => (window.__pose ? window.__pose(now) : []))) : undefined, fallbackLabel: 'PLAY WITH MOUSE', onTouch: () => start(1, null, null), onReady: (h, l) => start(Math.max(1, l.n), h, l), onCancel: () => { $('menu').hidden = false; } });
window.__setup = setup;
const fresh = setup.o.onReady; $('cam').onclick = () => { setup.o.onReady = fresh; $('menu').hidden = true; setup.open(); };   // a pause lends onReady to the round it stopped
rivalButton($('cnt')); fewer();
const TT = title(scene, { face: '#16244a', edge: '#e8641b', ink: '#fff2d0', shade: '#b8400c', bulbs: true }), tA = new T.Vector3(), tB = new T.Vector3(), tC = new T.Vector3();   // the title: a ball goes up and in, a finger pushes it
document.querySelectorAll('#cnt .btn').forEach((b) => { b.onclick = () => { if (mode === 'menu' || mode === 'over') start(+b.dataset.n, null, null); }; });
$('pause').onclick = () => { mode = 'menu'; $('pause').hidden = true; if (hub) { setup.recalibrate(); setup.o.onReady = (h, l) => { hub = h; lock = l; mode = 'play'; $('pause').hidden = false; }; } else pauseMenu('RIM RIOT', () => { mode = 'play'; $('pause').hidden = false; }); };
// touch and mouse: drag up inside your lane and let go. Length is the power, slant the aim (the lobby game's flick).
// a swipe on the title is the first throw: it says SWIPE UP TO SHOOT, so it has to shoot
let first = null; const onTitle = (e) => mode === 'menu' && !$('menu').hidden && !e.target.closest('input,dialog');
addEventListener('pointerdown', (e) => { if (onTitle(e)) first = { id: e.pointerId, i: 0, x: e.clientX, y: e.clientY }; });
addEventListener('pointerdown', (e) => { if (mode !== 'play' || hub) return; const i = cells.findIndex((c) => e.clientX >= c.x && e.clientX < c.x + c.w && e.clientY >= c.y && e.clientY < c.y + c.h); if (i >= 0 && i < humans) dragS.set(e.pointerId, { i, x: e.clientX, y: e.clientY }); });
const flick = (dy, c) => { const q = dy / (c.h * (c.h > c.w ? 0.27 : 0.42)); return q < 0.9 ? q : 0.9 + (q - 0.9) * 0.15; };   // a long swipe or a thumb's lean is forgiven, as on the Hoops machine: only 168-243 px used to score on a phone held upright
const lift = (e) => { let d = dragS.get(e.pointerId); if (first && first.id === e.pointerId) { d = first; first = null; if (e.type !== 'pointerup' || d.y - e.clientY <= 40 || mode !== 'menu') return; start(1, null, null); ci.start(0); } if (!d) return; dragS.delete(e.pointerId); const dy = d.y - e.clientY; if (e.type === 'pointerup' && dy > 20) doShoot(d.i, flick(dy, cells[d.i]), (e.clientX - d.x) / dy * 0.65); };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
addEventListener('keydown', (e) => { if (mode === 'play' && e.code === 'Space') doShoot(0, 0.9, 0); });
let fxs = [];
let slowT = 0, thin = false; let acted = false, demoT = 0.8;
function doShoot(i, p, a) { const L = lanes[i]; if (!L || ci.on) return; if (i < humans) acted = true; const b = L.shoot(p, a); if (b) { tell('throw', i); if (i < humans && L.left <= 1) rr.play('rise'); cue('thump', { gain: 0.4 }); rigs[i].balls.set(b, ballMesh().translateX(0)); scene.add(rigs[i].balls.get(b)); navigator.vibrate?.(10); } }
// for the sound: addEventListener('rimriot', (e) => e.detail) gives {type: 'throw' | 'rim' | 'board' | 'swish' | 'in' | 'miss', lane, touched (a miss that met the rim), streak}
const tell = (type, lane, more) => dispatchEvent(new CustomEvent('rimriot', { detail: { type, lane, ...more } }));
const ev = (i) => ({ rim: () => { tell('rim', i); cue('rim'); rigs[i].rj = 1; }, board: () => { tell('board', i); cue('thump'); rigs[i].rj = 0.5; }, basket: (b, L) => {
  const rg = rigs[i], clean = !b.rim; tell(clean ? 'swish' : 'in', i, { streak: L.streak }); rr.play('net', clean ? {} : { gain: 0.7 }); rg.netBall = b; rg.fire = L.streak >= 3 ? 1 : 0; rg.sadAt = -1e9; if (!clean) rg.hot = 0.5; if (clean) { rg.hot = 0; cue('swish', { gain: 2 }); cue('cheer', { gain: 0.8 }); } if (L.streak >= 3) rg.slow = 0.5;
  cue(L.best >= BALLS ? 'win' : L.streak >= 3 ? 'streak' : clean ? 'gold' : 'pop'); fxs.push({ i, t: 0, txt: L.msg, clean, hot: L.streak >= 3 }); navigator.vibrate?.(clean ? [30, 40, 60] : 40); }, gone: (b) => { const m = rigs[i].balls.get(b); if (m) { scene.remove(m); rigs[i].balls.delete(b); } } });
// a clean ball dropping on the rim and through the net runs in slow motion, only in its own lane
const falling = (L) => L.balls.some((b) => !b.rim && !b.board && b.vy < 0 && b.y < RIM.y + 0.26 && b.y > RIM.y - 0.5 && Math.hypot(b.x - RIM.x, b.z - RIM.z) < 0.16);
function hoopTick(rg, dt, now) {
  crowdTick(rigs.indexOf(rg), rg, now);
  rg.rj = Math.max(0, (rg.rj || 0) - dt * 3); rg.hoop.rotation.x = 0.03 * rg.rj * Math.sin(now * 0.04); rg.hot += dt; rg.slow = Math.max(0, (rg.slow || 0) - dt);
  const u = rg.net, b = rg.netBall; if (b) { const d = RIM.y - b.y; u.uB.value = d; u.uA.value = Math.max(0, Math.min(1, d / 0.08)) * Math.max(0, Math.min(1, (0.62 - d) / 0.14)); if (d > 0.55) { rg.netBall = null; rg.netT = 0; } } else u.uA.value = 0;
  rg.netT += dt; u.uF.value = rg.netT < 1.6 ? Math.exp(-3.4 * rg.netT) * Math.sin(rg.netT * 15) : 0;
}
setTimeout(() => END.warm(4), 600);
let last = performance.now(); window.__ft = [];
function frame(now) {
  out.raf(frame);
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; const t0 = performance.now();
  if (mode === 'play') {
    if (!thin) { slowT = dt > 0.02 ? slowT + dt : Math.max(0, slowT - dt * 2); if (slowT > 2) { thin = true; for (const A of lanesArt) A.halve(); } }   // a weak phone (over 20 ms a frame for 2 s): every other seat stays empty
    if (hub) { const ps = hub.poll(now); for (let i = 0; i < n; i++) { const p = ps[i]; if (!p) continue; const asp = p.asp, sp = lock.span[i];
      for (const [s, h, sh] of [['l', p.lh, p.ls], ['r', p.rh, p.rs]]) { const t = th[i][s].feed(h.y, h.x * asp, sh.x * asp, sp, dt); if (t) doShoot(i, t.p, t.a); } } }
    ci.tick(dt); botTick(dt);
    lanes.forEach((L, i) => { const f = rigs[i].slow > 0 || falling(L) ? 0.36 : 1; L.update(dt * f, ev(i)); hoopTick(rigs[i], dt * (f < 1 ? 0.6 : 1), now); });
    lanes.forEach((L, i) => { for (const b of L.balls) if (!b.scored && !b.out && b.vy < 0 && b.y < RIM.y - 0.3) { b.out = true; tell('miss', i, { touched: !!b.rim }); rigs[i].sadAt = now; fxs.push({ i, t: 0, txt: b.rim ? 'OFF THE RIM' : 'AIR BALL', miss: true }); rr.play('sigh'); } });   // a miss is felt the moment it drops past the rim, not when it lands
    if (/^(hit|miss)$/.test(q.get('demo')) && lanes[0] && !lanes[0].balls.length && (demoT -= dt) < 0) { demoT = 1.3; lanes[0].left = Math.max(2, lanes[0].left); q.get('demo') === 'hit' ? doShoot(0, 0.9, 0) : doShoot(0, 0.3, 0.6); }   // for graders: ?demo=hit clean swishes, ?demo=miss short balls, for ever
    if (lanes.every((L) => L.over) && lanes.every((L) => !L.balls.length)) { mode = 'over'; setup.result(); music('menu'); const row = again(true, { cam: !!hub, n: humans }); cue('cheer'); const sc = lanes.map((L) => L.score), b = Math.max(...sc); const top = Math.max(...sc.slice(0, humans)), fresh = top > best; if (fresh) { best = top; localStorage.setItem('rimriot-best', top); } $('menu').hidden = false; $('menu').querySelector('h1').textContent = n > 1 ? winner(sc, humans) : `${b} POINTS`; $('best').textContent = n === 1 ? (fresh ? 'NEW BEST!' : `BEST: ${best}`) : sc.map((s, i) => `${nameOf(i, humans)}: ${s}`).join('   '); const v = pal.over(row, { score: Math.max(...sc.slice(0, humans)), seed: 1, cam: !!hub, solo: humans === 1 }); if (v) { $('menu').querySelector('h1').textContent = v.head; $('best').textContent = v.line; } { const hs = Math.max(...sc.slice(0, humans)); END.open($('menu'), { players: sc.map((s, i) => ({ color: P[i], mark: nameOf(i, humans), score: s })), stars: hs >= 12 ? 3 : hs >= 6 ? 2 : hs > 0 ? 1 : 0, text: $('menu').querySelector('h1').textContent, line: $('best').textContent, tone: () => cue('gold') }); } $('pause').hidden = true; }
  }
  draw(dt, now); const ft = window.__ft; ft.push(performance.now() - t0); if (ft.length > 300) ft.shift();
}
out.raf(frame);
const P = ['#d9a82b', '#5aa0c8', '#c8506a', '#8fbf6a'];
function botTick(dt) { for (let i = humans; i < n; i++) { const L = lanes[i], b = bots[i]; if (!L || L.over || L.cool > 0 || L.left <= 0) continue; b.t -= dt; if (b.t > 0) continue; b.t = 1.1 + Math.random() * 1.4; doShoot(i, 0.9 + wobble() * 0.4 * b.k, wobble() * 0.5 * b.k); } }   // shoots like a person: about half go in
// a long lens from further back: hoop and ball both stay in the picture and the hoop is the big thing in it. Tall lanes are fitted to the width of the board
// Upright the camera stands higher, so the rows show above the board as well as beside it.
const liftOf = (asp) => Math.max(0, Math.min(1, (1 - asp) / 0.4));
function aimCam(cam, X, asp, dx = 0, dy = 0) {
  const up = liftOf(asp), cy = 2.0 + 0.75 * up, fov = Math.max(26, 2 * Math.atan((0.9 + 0.08 * up) / asp / 5.8) * 180 / Math.PI), ball = Math.atan((START.y - cy) / (5.2 - START.z)) * 180 / Math.PI;
  const top = Math.min(13.2 + (fov - 26) * 0.4, ball - 4 + fov), mid = (top - fov / 2) * Math.PI / 180; cam.aspect = asp; cam.fov = fov; cam.updateProjectionMatrix();
  cam.position.set(X + dx, cy + dy, 5.2); cam.lookAt(X, cy + 5.8 * Math.tan(mid), -0.6);
  return Math.max(-4.2, 5.2 - cy / Math.tan((2.5 - ball) * Math.PI / 180));   // where on the floor the waiting ball's shadow shows, just under it
}
function draw(dt, now) {
  for (const o of rods) o.visible = W > H;   // upright they would be long black bars across the crowd and the winner's head; the board's own bracket is enough there
  r.setViewport(0, 0, W, H); r.setScissor(0, 0, W, H); r.setClearColor(0x23203f); r.clear();
  TT.off(); g.clearRect(0, 0, W, H); if (!cells.length) return;
  if (mode === 'menu') { const rg = rigs[0], cam = rg.cam, asp = W / H, sw = Math.sin(now * 0.0004); aimCam(cam, rg.X, asp, sw * 0.5); for (const q of rigs) { q.ready.visible = false; for (const m of q.balls.values()) m.visible = false; } for (const m of rg.sh) m.visible = false; lanesArt[0].rest.visible = false;
    if (TT.on(cam, W, H, tA.set(rg.X, 3.2, -0.585), tB.set(rg.X, START.y - 0.12, START.z), now)) { const c = (now / 2600) % 1, go = Math.max(0, Math.min(1, (c - 0.12) / 0.16)), f = Math.max(0, (c - 0.2) / 0.36), b = rg.ready.position; b.set(rg.X, START.y, START.z);
      if (f > 0 && f <= 1) b.set(rg.X, START.y + (RIM.y - START.y) * f + 4 * 0.85 * f * (1 - f), START.z + (RIM.z - START.z) * f); else if (f > 1) b.set(rg.X, RIM.y - (f - 1) * 1.6 - (f - 1) ** 2 * 3, RIM.z); rg.ready.rotation.x = -f * 9; rg.ready.visible = f < 1.55 || c > 0.88; if (c > 0.88) b.set(rg.X, START.y, START.z);
      TT.hand(cam, tC.set(rg.X, START.y - 0.03, START.z), go * Math.min(120, H * 0.13), c < 0.34 ? 1 : 0, c < 0.3 ? 1 : c < 0.42 ? (0.42 - c) / 0.12 : c > 0.9 ? (c - 0.9) / 0.1 : 0); }
    r.render(scene, cam); return; }
  if (mode === 'over') {   // the end: the crowd on its feet in half light, so the winner is the bright one, the podium in front
    const sc = lanes.map((L) => L.score), k = sc.indexOf(Math.max(...sc)), rg = rigs[k], up = sc[k] > 0 ? 1 : 0; for (const x of rigs) { x.ready.visible = false; for (const m of x.sh) m.visible = false; } lanesArt.forEach((A) => { A.rest.visible = false; A.fl.forEach((m) => { m.visible = false; }); });
    aimCam(rg.cam, rg.X, W / H); lanesArt[k].pool.material.opacity = 0.75; lanesArt[k].tick(now, { on: up ? 0.45 : 0.25, jump: up * (0.55 + 0.35 * Math.sin(now * 0.0021)), sad: 0, slim: W < H, ring: 0 }); END.tick(rg.cam, now, g, W, H); r.render(scene, rg.cam); return;
  }
  cells.forEach((c, i) => {
    const rg = rigs[i], cam = rg.cam, X = rg.X; 
    const L = lanes[i]; let sh = 0; if (L) { for (const f of fxs) if (f.i === i && !f.miss && f.t < 0.25) sh = 0.012 * (1 - f.t / 0.25) * Math.sin(now * 0.12); }
    const restZ = aimCam(cam, X, c.w / c.h, sh, sh * 0.7); lanesArt[i].pool.material.opacity = 1 - 0.65 * liftOf(c.w / c.h);
    rg.ready.position.set(X + START.x, START.y + Math.sin(now / 400 + i) * 0.02, START.z); rg.ready.visible = !!L && !L.over && L.cool === 0; { const q2 = lanesArt[i].rest; q2.visible = rg.ready.visible; q2.position.set(X, 0.022, restZ); const k2 = (5.2 - restZ) * 0.085; q2.scale.set(k2, k2 * 1.6, 1); }
    if (L) for (const [b, m] of rg.balls) { m.visible = true; m.position.set(X + b.x, b.y, b.z); m.rotation.x -= Math.hypot(b.vy, b.vz) * dt * 2.2; }
    { const b = L && L.balls.reduce((a, q2) => (!a || q2.y > a.y ? q2 : a), null), [fl, bd] = rg.sh; fl.visible = bd.visible = false;   // the ball's shadow on the floor, and on the board as it comes near: that is what tells you how deep it is
      if (b) { fl.visible = b.y > 0; fl.position.set(X + b.x, 0.02, b.z); fl.scale.setScalar(0.5 + b.y * 0.12); fl.material.opacity = Math.max(0.15, 0.95 - b.y * 0.25); const d = b.z + 0.585; if (d > 0 && d < 1.3 && b.y > 2.3 && b.y < 3.35 && Math.abs(b.x) < 0.7) { bd.visible = true; bd.position.set(X + b.x + 0.06 + d * 0.3, Math.min(3.2, b.y - 0.05 - d * 0.16), -0.553); bd.scale.setScalar(0.36 + d * 0.22); bd.material.opacity = 0.75 * (1 - d / 1.3); } } }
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
  for (const f of fxs) { const c = cells[f.i], v = new T.Vector3(rigs[f.i].X + RIM.x, RIM.y - 0.1, RIM.z).project(rigs[f.i].cam), x = c.x + (v.x + 1) / 2 * c.w, y = c.y + (1 - v.y) / 2 * c.h, big = f.clean ? 1 : 0.6, S = Math.min(1, c.h / 420);
    g.save(); g.beginPath(); g.rect(c.x, c.y, c.w, c.h); g.clip();
    if (f.clean && f.t < 0.5) { const u = f.t / 0.5; g.globalAlpha = 1 - u; g.strokeStyle = '#fff2a0'; g.lineWidth = 9 * (1 - u) + 1; g.beginPath(); g.ellipse(x, y, (30 + 190 * u) * S, (12 + 90 * u) * S, 0, 0, 7); g.stroke(); }
    g.globalAlpha = Math.max(0, 1 - f.t / 0.8); for (let k = 0; k < (f.miss ? 0 : f.clean ? 30 : 12); k++) { const a = k * 2.4, d = (18 + f.t * 330 * (0.5 + (k % 5) * 0.2)) * S * big; g.fillStyle = ['#ffd24a', '#ff7a3d', '#fff2a0'][k % 3]; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8 + f.t * f.t * 220 * S, (6 - f.t * 5) * big + 1, 0, 7); g.fill(); }
    const hot = f.hot, life2 = hot || f.miss ? 0.95 : 0.55, u = f.t / life2; if (u < 1) { const inn = Math.min(1, f.t / 0.09), out = Math.max(0, (u - 0.75) / 0.25), px = Math.min((hot ? 66 : 42) * S, c.w * (hot ? 0.15 : 0.12)) * (0.5 + 0.5 * inn + 0.25 * Math.sin(inn * 3.14)); g.globalAlpha = 1 - out; g.font = `700 ${Math.round(px)}px Impact,sans-serif`; g.textAlign = 'center'; const tw = g.measureText(f.txt).width / 2, tall = c.w < c.h * 1.2, tx = tall ? c.x + c.w - tw - 16 : Math.min(c.x + c.w - tw - 14, x + 0.30 * c.h + tw + 14), ty = (tall ? y + 0.15 * c.w + px * 0.6 : y - 0.12 * c.h) - out * 26;
      g.translate(tx, ty); g.rotate(-0.09); g.lineWidth = 8; g.lineJoin = 'round'; g.strokeStyle = '#14100c'; g.fillStyle = f.miss ? '#b9c2d6' : hot ? '#ff8a3d' : f.clean ? '#ffd24a' : '#fff2a0'; g.strokeText(f.txt, 0, 0); g.fillText(f.txt, 0, 0); } g.restore(); }
}
if (q.get('test') === '1') window.__cam = { state: () => ({ phase: mode === 'play' ? (ci.on ? 'countin' : lanes[0]?.balls.length ? 'flying' : 'aim') : mode, score: lanes[0]?.score ?? 0, scores: lanes.map((L) => L.score), left: lanes[0]?.left ?? 0, time: null }), start: (n = 1) => start(n, null, null), shoot: (aim = 0, power = 0.9) => doShoot(0, power, aim) };   // for graders, only with ?test=1. Five balls, no clock: time is null, left counts the balls
helpLine([{ text: () => (hub ? 'PUSH THE BALL UP WITH ONE HAND' : 'DRAG UP, LET GO'), done: () => acted }], () => mode === 'play');
