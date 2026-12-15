// arcade room: the 3D lobby. Rules are in room.js; everything drawn here is built in code, except the player model.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {cabinetMaker, canvasTex, label} from './cabinet.js';
import {createGameOverlay} from './overlay.js';
import {CABINETS, BOUNDS, START, SPEED, clampToRoom, frontSpot, cabinetInReach, inputDir, step} from './room.js';

const $ = (id) => document.getElementById(id);
const canvas = $('view');
// a player whose browser cannot draw 3D is told so, never left on LOADING
let renderer;
try { renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'}); }
catch (e) { $('status').textContent = 'The arcade needs 3D graphics (WebGL), and this browser would not start them. Try another browser, or turn on hardware acceleration.'; throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0716);
scene.fog = new THREE.Fog(0x0a0716, 14, 28);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
scene.add(new THREE.HemisphereLight(0xcfd6ff, 0x3a2350, 2.0));
const sun = new THREE.DirectionalLight(0xfff0dd, 1.6);
sun.position.set(2, 6, 5);
scene.add(sun);

// ---------- helpers ----------
const lambert = (color) => new THREE.MeshLambertMaterial({color});
const basic = (opts) => new THREE.MeshBasicMaterial(opts);
function mesh(geo, mat, x, y, z, parent = scene) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const box = (w, h, d, mat, x, y, z, parent) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);

// ---------- the room ----------
const carpet = canvasTex(THREE, 256, 256, (g) => {
  g.fillStyle = '#1b1238'; g.fillRect(0, 0, 256, 256);
  const cols = ['#2fd3c6', '#ff6f91', '#ffd166', '#7c6cf0'];
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.lineWidth = 5; g.lineCap = 'round'; g.globalAlpha = 0.45;
  for (let i = 0; i < 44; i++) {
    const x = 20 + rnd() * 216, y = 20 + rnd() * 216, k = i % 3;
    g.strokeStyle = cols[i % 4]; g.beginPath();
    if (k === 0) g.arc(x, y, 8, 0, Math.PI * 1.2);
    else if (k === 1) { g.moveTo(x - 9, y); g.lineTo(x, y - 9); g.lineTo(x + 9, y); }
    else { g.moveTo(x - 7, y - 7); g.lineTo(x + 7, y + 7); }
    g.stroke();
  }
});
carpet.wrapS = carpet.wrapT = THREE.RepeatWrapping;
const ROOM_W = BOUNDS.maxX * 2 + 4;   // the walls stand off the walk area
carpet.repeat.set(Math.round(ROOM_W / 3), 3);
const floor = mesh(new THREE.PlaneGeometry(ROOM_W, 9), lambert(0xffffff), 0, 0, 0.4);
floor.material.map = carpet;
floor.rotation.x = -Math.PI / 2;
const WALL_Z = -3.75;
box(ROOM_W, 6, 0.2, lambert(0x2a1d55), 0, 3, WALL_Z - 0.1);
for (const s of [-1, 1]) {
  box(0.2, 1.1, 9, lambert(0x32235f), s * ROOM_W / 2, 0.55, 0.4);
  box(0.08, 0.06, 9, basic({color: s < 0 ? 0x2fd3c6 : 0xff6f91}), s * (ROOM_W / 2 - 0.14), 1.13, 0.4);
}
box(ROOM_W, 0.07, 0.05, basic({color: 0x7c6cf0}), 0, 0.2, WALL_Z + 0.03);
box(ROOM_W, 0.07, 0.05, basic({color: 0x7c6cf0}), 0, 4.55, WALL_Z + 0.03);
const sign = canvasTex(THREE, 512, 128, (g, w, h) => {
  g.shadowColor = '#ff6f91'; g.shadowBlur = 22;
  label(g, 'ARCADE', w / 2, h / 2, 88, '#ffd9e2');
});
mesh(new THREE.PlaneGeometry(3.2, 0.8), basic({map: sign, transparent: true}), 0, 3.95, WALL_Z + 0.04);
// wall posters and stools: plain shapes
for (const [x, col] of [[-(ROOM_W / 2 - 1), '#2fd3c6'], [ROOM_W / 2 - 1, '#ffd166']]) {
  const t = canvasTex(THREE, 128, 192, (g) => {
    g.fillStyle = '#120d2a'; g.fillRect(0, 0, 128, 192);
    g.strokeStyle = col; g.lineWidth = 6; g.strokeRect(6, 6, 116, 180);
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(64, 80, 12 + i * 11, 0, Math.PI * 2); g.stroke(); }
    label(g, 'HIGH SCORE', 64, 164, 17, col);
  });
  mesh(new THREE.PlaneGeometry(1.2, 1.8), basic({map: t}), x, 2.3, WALL_Z + 0.04);
  mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 16), lambert(0xd9486e), x, 0.75, -2.7);
  mesh(new THREE.CylinderGeometry(0.06, 0.2, 0.7, 10), lambert(0x8d87ab), x, 0.35, -2.7);
}

// ---------- cabinets ----------
const glowTex = canvasTex(THREE, 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, '#ffffffcc'); gr.addColorStop(1, '#ffffff00');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});

const make = cabinetMaker(THREE).make;
const screens = [], cabMeshes = [];
for (const c of CABINETS) {
  const built = make(c);
  built.group.position.set(c.x, 0, c.z);
  scene.add(built.group);
  screens.push(built.screen);
  cabMeshes.push(built.group);
  const pool = mesh(new THREE.PlaneGeometry(3, 2), basic({map: glowTex, color: c.color, transparent: true, opacity: 0.45, depthWrite: false}), c.x, 0.01, c.z + 1.1);
  pool.rotation.x = -Math.PI / 2;
}

// ---------- the player ----------
const player = new THREE.Group();
player.position.set(START.x, 0, START.z);
scene.add(player);
const ring = mesh(new THREE.RingGeometry(0.36, 0.45, 28), basic({color: 0xffd166}), 0, 0.02, 0, player);
ring.rotation.x = -Math.PI / 2;
const marker = mesh(new THREE.RingGeometry(0.14, 0.22, 20), basic({color: 0xffffff}), 0, 0.025, 0);
marker.rotation.x = -Math.PI / 2;
marker.visible = false;
let mixer = null, actions = null, current = null;
const PLAYER_H = 1.75;
// the hero you were wearing in town (?hero=Name, void-titan main.js); Storm when there is none or its file is missing
const wanted = (new URLSearchParams(location.search).get('hero') || '').toLowerCase(), HERO = /^[a-z]{2,16}$/.test(wanted) ? wanted : 'storm';
function loadHero(name) { new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('../void-titan/low/heroes/' + name + '.meshy.glb', (g) => {
  // some heroes carry no walk of their own (the game lends them clips): those stand in as Storm here
  const has = (n) => g.animations.some((c) => c.name === n), still = has('Combat_Stance') ? 'Combat_Stance' : 'Idle';
  if (name !== 'storm' && !(has(still) && has('Walking') && has('Running'))) { loadHero('storm'); return; }
  // hold the hips over the model's own spot, so the clips walk in place and room.js alone moves the player
  const hipsName = THREE.PropertyBinding.sanitizeNodeName('mixamorig:Hips'), hips = g.scene.getObjectByName(hipsName);
  if (!hips) throw new Error('player model has no hips node');
  for (const clip of g.animations) for (const tr of clip.tracks) if (tr.name === hipsName + '.position')
    for (let i = 0; i < tr.values.length; i += 3) { tr.values[i] = hips.position.x; tr.values[i + 2] = hips.position.z; }
  const b = new THREE.Box3().setFromObject(g.scene), k = PLAYER_H / (b.max.y - b.min.y);
  g.scene.scale.multiplyScalar(k);
  g.scene.position.y -= b.min.y * k;
  g.scene.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; });
  player.add(g.scene);
  mixer = new THREE.AnimationMixer(g.scene);
  actions = {};
  for (const [as, from] of [['Combat_Stance', still], ['Walking', 'Walking'], ['Running', 'Running']]) {
    const clip = g.animations.find((c) => c.name === from);
    if (!clip) throw new Error('player model has no clip ' + from);
    actions[as] = mixer.clipAction(clip);
  }
  play('Combat_Stance');
  $('status').hidden = true;
}, undefined, name === 'storm' ? (e) => { console.error(e); $('status').textContent = 'The player model failed to load'; } : () => loadHero('storm')); }
loadHero(HERO);
function play(name) {
  if (!actions || current === name) return;
  actions[name].reset().fadeIn(0.18).play();
  if (current) actions[current].fadeOut(0.18);
  current = name;
}

// ---------- input ----------
const held = new Set();
const stick = {x: 0, y: 0};
let target = null, near = null;
function walkTo(p) { target = clampToRoom(p.x, p.z); }

addEventListener('keydown', (e) => {
  if (game.cab) return;
  if (/^(Key[WASD]|Arrow)/.test(e.code)) { held.add(e.code); e.preventDefault(); }
  if (e.code === 'KeyE' && !e.repeat && near) openGame(near);
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => { held.clear(); endStick(); });

const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
let dragging = null;
function pointWalk(e) {
  ray.setFromCamera({x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2}, camera);
  const cab = ray.intersectObjects(cabMeshes, true)[0];
  if (cab) {
    let o = cab.object;
    while (!o.userData.cab) o = o.parent;
    walkTo(frontSpot(o.userData.cab));
  } else if (ray.ray.intersectPlane(ground, hit)) walkTo(hit);
}
canvas.addEventListener('pointerdown', (e) => { if (e.button === 0) { dragging = e.pointerId; canvas.setPointerCapture(e.pointerId); pointWalk(e); } });
canvas.addEventListener('pointermove', (e) => { if (dragging === e.pointerId) pointWalk(e); });
for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, () => { dragging = null; });

let stickId = null;
function moveStick(e) {
  const r = $('stick').getBoundingClientRect();
  let x = (e.clientX - r.left - r.width / 2) / (r.width / 2 - 14), y = (e.clientY - r.top - r.height / 2) / (r.height / 2 - 14);
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  stick.x = x; stick.y = y;
  $('knob').style.transform = `translate(${x * 36}px,${y * 36}px)`;
}
function endStick() { stickId = null; stick.x = stick.y = 0; $('knob').style.transform = ''; }
$('stick').addEventListener('pointerdown', (e) => { stickId = e.pointerId; $('stick').setPointerCapture(e.pointerId); moveStick(e); });
$('stick').addEventListener('pointermove', (e) => { if (e.pointerId === stickId) moveStick(e); });
for (const ev of ['pointerup', 'pointercancel']) $('stick').addEventListener(ev, endStick);
function touchMode() {
  $('stick').hidden = false;
  $('help').textContent = 'Stick or tap the floor to walk';
  $('psub').textContent = 'tap PLAY';
}
if (matchMedia('(pointer: coarse)').matches) touchMode();
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') touchMode(); });

// ---------- the game overlay (overlay.js, shared with the town) ----------
const game = createGameOverlay({
  onOpen() {
    renderer.setAnimationLoop(null);
    held.clear(); endStick(); target = null; dragging = null; marker.visible = false;
    $('prompt').hidden = true;
  },
  onClose() {
    near = null;
    clock.getDelta();
    renderer.setAnimationLoop(frame);
  },
});
const openGame = (c) => game.open(c);
$('play').addEventListener('click', () => { if (near) openGame(near); });

// ---------- loop ----------
let camDist = 1;
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  camDist = Math.max(1, Math.min(2.2, 1.55 / camera.aspect));   // a tall screen stands further back
}
addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
let t = 0, screenWait = 0, camX = 0, camZ = 0, frames = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  t += dt; frames++;
  const dir = inputDir(held, stick);
  const r = step({x: player.position.x, z: player.position.z}, target, dir, dt);
  target = r.target;
  player.position.set(r.pos.x, 0, r.pos.z);
  if (r.heading !== null) {
    const d = Math.atan2(Math.sin(r.heading - player.rotation.y), Math.cos(r.heading - player.rotation.y));
    player.rotation.y += d * Math.min(1, dt * 14);
  }
  const pace = dt ? r.moved / dt / SPEED : 0;
  play(pace > 0.7 ? 'Running' : pace > 0.05 ? 'Walking' : 'Combat_Stance');
  mixer?.update(dt);
  marker.visible = !!target;
  if (target) marker.position.set(target.x, 0.025, target.z);

  const c = actions ? cabinetInReach(r.pos.x, r.pos.z) : null;
  if (c !== near) {
    near = c;
    $('prompt').hidden = !c;
    if (c) {
      $('pname').textContent = c.title + (c.preAlpha ? ' · PRE-ALPHA' : '');
      $('pabout').textContent = c.about || '';
      $('pabout').hidden = !c.about;
    }
  }
  screenWait -= dt;
  if (screenWait <= 0) {
    screenWait = 1 / 15;
    for (const s of screens) { s.draw(s.tex.userData.g, t); s.tex.needsUpdate = true; }
  }
  // follow the player along the row, a little short of all the way so the neighbours stay in the picture
  const follow = camera.aspect < 1 ? 0.92 : 0.75, ease = Math.min(1, dt * 4);
  camX += (player.position.x * follow - camX) * ease;
  camZ += ((player.position.z - START.z) * 0.3 - camZ) * ease;
  camera.position.set(camX, 1.4 + 3.1 * camDist, -1.4 + camZ + 8.4 * camDist);
  camera.lookAt(camX, 1.45, -1.4 + camZ);
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);

// for the browser check
window.__arcade = {
  state: () => ({x: player.position.x, z: player.position.z, near: near?.id || null, open: game.cab?.id || null, clip: current, frames, bounds: BOUNDS}),
};
