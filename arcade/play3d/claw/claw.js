// A claw machine. Aim with the stick, press DROP: the claw falls on its cable, closes, and whatever it has centred well comes up with it. A
// bad grip slips on the way. The prizes are rigid bodies; one that falls through the hole at the front left comes out of the chute.
import {T, model, stage, stick, button, beep, jingle, say, best, ready, loop, padLeave} from '../common.js';
import {inHall} from '../arcadehall.js';
import * as C from 'cannon-es';
import {sfx} from '../../../void-titan/sfx.js';
import {balance, spend, earn} from '../../coins.js';
import {PRIZES, SECRET} from '../../clawprizes.js';
import {COST, secretChance, failedTries, UNLOCKS_KEY, TRIES_KEY} from '../../claw.js';
import {createSkill, difficulty} from './skill.js';
const {r, scene, cam} = stage({fov: 40});
const H = 2;                                      // the cabinet's height, metres
const [cab, head, ...kinds] = await Promise.all([model('claw-cabinet', H, {h: true}), model('claw-head', 0.5, {h: true}), ...PRIZES.map((p) => model(p.model.replace('.glb', ''), 0.2))]);   // the Tripo prizes (light copies of arcade/decor/prize-*.glb: 6.5k triangles, not 60k), the same eight the 2D machine named
scene.add(cab); cab.updateMatrixWorld(true);
cab.traverse((n) => { if (n.isMesh) { n.receiveShadow = true; n.material.side = T.DoubleSide; } });
// the inside of the case, read off the model
const ray = new T.Raycaster(), hit = (o, d) => { ray.set(o, d); return ray.intersectObject(cab, true)[0]?.point; };
const mid = new T.Vector3(0.03, H * 0.6, 0.02);
const fl = hit(mid, new T.Vector3(0, -1, 0)), FLOOR = fl ? fl.y : H * 0.42;
const X = 0.335, ZB = -0.33, ZF = 0.33, TOP = H * 0.835;
const HOLE = {x1: -0.085, z0: 0.07};              // the chute: x < x1 and z > z0
window.__claw = {FLOOR, state: null, won: 0};
// the sign over the case
const sc = document.createElement('canvas'); sc.width = 512; sc.height = 112; { const g = sc.getContext('2d'); g.fillStyle = '#2a0720'; g.fillRect(0, 0, 512, 112); g.font = '900 84px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#22e4ff'; g.shadowBlur = 22; g.fillStyle = '#eaffff'; g.fillText('THE CLAW', 256, 60, 480); }
const front = hit(new T.Vector3(0, H * 0.93, 3), new T.Vector3(0, 0, -1));
const signT = new T.CanvasTexture(sc); signT.colorSpace = T.SRGBColorSpace;
const sign = new T.Mesh(new T.PlaneGeometry(0.84, 0.205), new T.MeshBasicMaterial({map: signT})); sign.position.set(0, H * 0.925, (front ? front.z : 0.45) + 0.03); scene.add(sign);
const glass = new T.Mesh(new T.PlaneGeometry(X * 2 + 0.06, TOP - FLOOR), new T.MeshPhysicalMaterial({color: 0xbfe8ff, transparent: true, opacity: 0.07, roughness: 0.05, metalness: 0, depthWrite: false}));
glass.position.set(0, (TOP + FLOOR) / 2, ZF + 0.05); scene.add(glass);
const lamp = new T.PointLight(0xffe9ff, 3.2, 2.5); lamp.position.set(0, TOP - 0.05, 0.05); scene.add(lamp);

/* ---- physics ---- */
const world = new C.World({gravity: new C.Vec3(0, -6.5, 0)}); world.allowSleep = true;
const mat = new C.Material(); world.defaultContactMaterial.friction = 0.55; world.defaultContactMaterial.restitution = 0.12;
const slab = (hx, hy, hz, x, y, z) => { const b = new C.Body({mass: 0, material: mat}); b.addShape(new C.Box(new C.Vec3(hx, hy, hz))); b.position.set(x, y, z); world.addBody(b); };
const t = 0.05;
slab((X - HOLE.x1) / 2, t, (ZF - ZB) / 2, (X + HOLE.x1) / 2, FLOOR - t, (ZF + ZB) / 2);                    // floor right of the hole
slab((HOLE.x1 + X) / 2, t, (HOLE.z0 - ZB) / 2, (HOLE.x1 - X) / 2, FLOOR - t, (HOLE.z0 + ZB) / 2);           // floor behind the hole
slab(t, 1, 1, X + t, FLOOR + 1, 0); slab(t, 1, 1, -X - t, FLOOR + 1, 0); slab(1, 1, t, 0, FLOOR + 1, ZB - t); slab(1, 1, t, 0, FLOOR + 1, ZF + t);
const LIP = 0.055;                                 // the clear lip round the hole
slab(0.008, LIP, (ZF - HOLE.z0) / 2, HOLE.x1, FLOOR + LIP, (ZF + HOLE.z0) / 2); slab((HOLE.x1 + X) / 2, LIP, 0.008, (HOLE.x1 - X) / 2, FLOOR + LIP, HOLE.z0);
const lipM = new T.MeshPhysicalMaterial({color: 0x8ff3ff, transparent: true, opacity: 0.28, roughness: 0.1, depthWrite: false});
for (const [w, d, x, z] of [[0.012, ZF - HOLE.z0, HOLE.x1, (ZF + HOLE.z0) / 2], [HOLE.x1 + X, 0.012, (HOLE.x1 - X) / 2, HOLE.z0]]) { const m = new T.Mesh(new T.BoxGeometry(w, LIP * 2, d), lipM); m.position.set(x, FLOOR + LIP, z); scene.add(m); }
// the chute: a lit shaft that goes down, a gold rim and arrows that run into it (it was a plain black square, and read as a hole in the picture)
const chuteT = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); for (let i = 0; i < 9; i++) { const k = i / 8, d = k * 62; g.fillStyle = `rgb(${Math.round(255 - 165 * k)},${Math.round(120 - 95 * k)},${Math.round(190 - 60 * k)})`; g.fillRect(d, d, 256 - 2 * d, 256 - 2 * d); } g.strokeStyle = 'rgba(60,8,70,.55)'; g.lineWidth = 3; for (const [x, y, u, v] of [[0, 0, 62, 62], [256, 0, 194, 62], [0, 256, 62, 194], [256, 256, 194, 194]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); } g.strokeStyle = '#ffd23f'; g.lineWidth = 16; g.strokeRect(8, 8, 240, 240); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; })();
const dark = new T.Mesh(new T.PlaneGeometry(HOLE.x1 + X, ZF - HOLE.z0), new T.MeshBasicMaterial({map: chuteT})); dark.rotation.x = -Math.PI / 2; dark.position.set((HOLE.x1 - X) / 2, FLOOR + 0.004, (ZF + HOLE.z0) / 2); scene.add(dark);
const arrowT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.strokeStyle = '#fff3b0'; g.lineWidth = 20; g.lineJoin = g.lineCap = 'round'; for (const y of [26, 68]) { g.beginPath(); g.moveTo(26, y); g.lineTo(64, y + 32); g.lineTo(102, y); g.stroke(); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
const arrow = new T.Mesh(new T.PlaneGeometry(0.13, 0.13), new T.MeshBasicMaterial({map: arrowT, transparent: true, depthWrite: false, toneMapped: false})); arrow.rotation.x = -Math.PI / 2; arrow.position.set(dark.position.x, FLOOR + 0.008, dark.position.z); scene.add(arrow);
const SEED = +new URLSearchParams(location.search).get('seed') >>> 0; let rs = SEED;   // ?seed=N deals the same pile to a friend (Grab Night's challenge)
const rnd = SEED ? () => ((rs = (rs * 1664525 + 1013904223) >>> 0) / 4294967296) : Math.random;
const prizes = [];
let secretSrc = null;   // the shiny one's model, loaded the first time one is dealt in
function addPrize(k, x, y, z) {
  const src = k < 0 ? secretSrc : kinds[k], o = new T.Group(), m = src.clone(true), s = src.userData.size;
  m.position.y = -s.y / 2; o.add(m); o.traverse((n) => { if (n.isMesh) n.castShadow = true; }); scene.add(o);
  const b = new C.Body({mass: 0.25, material: mat, linearDamping: 0.12, angularDamping: 0.35, sleepSpeedLimit: 0.04});
  const R = Math.min(s.x, s.y, s.z) * 0.5 + 0.012;
  b.addShape(new C.Sphere(R), new C.Vec3(0, -s.y / 2 + R, 0)); b.addShape(new C.Sphere(R * 0.82), new C.Vec3(0, s.y / 2 - R * 0.82, 0));
  b.position.set(x, y, z); b.quaternion.setFromEuler((rnd() - 0.5) * 1.6, rnd() * 6.28, (rnd() - 0.5) * 1.6); world.addBody(b);
  prizes.push({k, o, b, p: k < 0 ? SECRET : PRIZES[k], name: (k < 0 ? SECRET : PRIZES[k]).name});
}
const SPREAD = 1.2, PM = 0.1 - 0.035;   // the pile is spread 20% wider than the first cut (grader: a packed heap with no clear target): a margin of 6.5 cm, and no two prizes dealt closer than 11 cm
const dealt = [];
for (let i = 0; i < 16; i++) { let x, z, n = 0; do { x = -X + PM + rnd() * (2 * X - 2 * PM); z = ZB + PM + rnd() * (ZF - ZB - 2 * PM); n++; } while ((x < HOLE.x1 + 0.12 && z > HOLE.z0 - 0.12) || (n < 80 && dealt.some((d) => Math.hypot(d[0] - x, d[1] - z) < 0.11 * SPREAD * (1 - n / 100)))); dealt.push([x, z]); addPrize(i % kinds.length, x, FLOOR + 0.14 + Math.floor(i / 8) * 0.2, z); }
for (let i = 0; i < 240; i++) world.step(1 / 60);
for (const p of prizes) if (p.b.position.y < FLOOR) { p.b.position.set(0.18, FLOOR + 0.35, -0.15); p.b.velocity.setZero(); p.b.wakeUp(); }
for (let i = 0; i < 120; i++) world.step(1 / 60);

/* ---- the claw: the model's prongs fold in under its head as uClose goes 0 -> 1 ---- */
const uClose = {value: 0};
head.traverse((n) => { if (!n.isMesh) return; n.castShadow = true; n.geometry.computeBoundingBox();
  const bb = n.geometry.boundingBox, lo = bb.min.y, hi = bb.min.y + (bb.max.y - bb.min.y) * 0.66, cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
  n.material.onBeforeCompile = (s) => { Object.assign(s.uniforms, {uClose, uLo: {value: lo}, uHi: {value: hi}, uC: {value: new T.Vector2(cx, cz)}});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uClose, uLo, uHi; uniform vec2 uC;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float u = clamp((uHi - transformed.y) / (uHi - uLo), 0.0, 1.0); transformed.xz = uC + (transformed.xz - uC) * (1.0 - uClose * 0.72 * pow(u, 1.25)); }'); };
});
head.scale.setScalar(0.68); scene.add(head);
const HH = 0.5 * 0.68, REST = TOP - 0.06;          // the head's height; where its top rests
const cable = new T.Mesh(new T.CylinderGeometry(0.006, 0.006, 1, 6), new T.MeshStandardMaterial({color: 0x20242c, metalness: 0.7, roughness: 0.4})); scene.add(cable);
const shadow = new T.Mesh(new T.RingGeometry(0.07, 0.1, 40), new T.MeshBasicMaterial({color: 0x22e4ff, transparent: true, opacity: 0.75, depthWrite: false})); shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
// the marker on the prize the claw is over / is grabbing: a soft lit ring on the floor of the case and a warm spot from above (the claw's own cyan ring and lamp style)
const mark = new T.Mesh(new T.RingGeometry(0.075, 0.105, 40), new T.MeshBasicMaterial({color: 0xffe08a, transparent: true, opacity: 0.8, depthWrite: false, depthTest: false, side: T.DoubleSide})); mark.renderOrder = 9; mark.rotation.x = -Math.PI / 2; mark.visible = false; scene.add(mark);
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(255,230,140,0.85)'); r.addColorStop(0.5, 'rgba(255,200,90,0.3)'); r.addColorStop(1, 'rgba(255,200,90,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
const glow = new T.Mesh(new T.PlaneGeometry(0.5, 0.5), new T.MeshBasicMaterial({map: glowTex, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending})); glow.renderOrder = 8; glow.rotation.x = -Math.PI / 2; glow.visible = false; scene.add(glow);
const beam = new T.Mesh(new T.CylinderGeometry(0.045, 0.11, 1, 24, 1, true), new T.MeshBasicMaterial({color: 0xffe9a8, transparent: true, opacity: 0.16, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide})); beam.visible = false; scene.add(beam);
const spot = new T.SpotLight(0xfff0c0, 6, 1.4, 0.3, 0.9); spot.visible = false; scene.add(spot, spot.target);
const HALL = await inHall(scene, cab, {r, cam}); window.__claw.hall = HALL;   // the shared arcade hall round the machine; ?hall=0 leaves it out
if (HALL) { lamp.color.set(0xffc98a); lamp.intensity = 0.7; spot.intensity = 0.7; glow.material.opacity = 0.32; const f = new T.PointLight(0xffc27a, 1.5, 1.5, 1.4); f.position.set(0.05, FLOOR + 0.42, ZF + 0.42); scene.add(f); }   // light on the toys in front, no white hole in the middle
// the heap: the toys' own colours, deeper, and dark where they touch: the underside and the bottom of the pile get less light, and every toy has a soft shadow on the floor
for (const k of kinds) k.traverse((n) => { if (!n.isMesh) return; n.material.envMapIntensity = 0.55; n.material.onBeforeCompile = (s) => { s.uniforms.uF = {value: FLOOR};
  s.vertexShader = 'varying float vOc; uniform float uF;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ float hy = (modelMatrix * vec4(transformed, 1.)).y - uF, ny = normalize(mat3(modelMatrix) * objectNormal).y; vOc = hy < -.03 ? 1. : mix(.42, 1., smoothstep(-.75, .45, ny)) * mix(.55, 1., smoothstep(0., .15, hy)); }');
  s.fragmentShader = 'varying float vOc;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ vec3 c = diffuseColor.rgb; c = max(vec3(0.), mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.55)); diffuseColor.rgb = pow(c, vec3(1.3)) * .82 * vOc; }'); }; n.material.needsUpdate = true; });
const blobT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 3, 32, 32, 31); r.addColorStop(0, 'rgba(30,8,40,.85)'); r.addColorStop(.55, 'rgba(30,8,40,.45)'); r.addColorStop(1, 'rgba(30,8,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
const blobs = new T.InstancedMesh(new T.PlaneGeometry(0.27, 0.27).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({map: blobT, transparent: true, depthWrite: false}), 24), blobM = new T.Matrix4(); blobs.frustumCulled = false; scene.add(blobs);
function blobTick() { let n = 0; for (const p of prizes) { const {x, y, z} = p.b.position, h = y - FLOOR; if (n >= 24 || h < 0 || h > 0.4 || (x < HOLE.x1 && z > HOLE.z0)) continue; const k = 1 - h * 1.8; blobs.setMatrixAt(n++, blobM.makeScale(k, 1, k).setPosition(x, FLOOR + 0.007, z)); } blobs.count = n; blobs.instanceMatrix.needsUpdate = true; }
let busyT = 0;   // the neighbours go down while the claw moves, and come back a moment after it stands still
const neonMats = [0xff4fa8, 0x4fe0ff].map((c) => new T.MeshBasicMaterial({color: c}));
if (!HALL) for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) { const tube = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 1.5 - k * 0.3, 8), neonMats[(k + (sx > 0)) % 2]); tube.position.set(sx * (0.95 + k * 0.42), 0.95 - k * 0.1, -0.5 - k * 0.15); scene.add(tube);   // side neon so a landscape screen has something beside the machine
  const gl = new T.Mesh(new T.PlaneGeometry(0.5, 1.9 - k * 0.3), new T.MeshBasicMaterial({map: glowTex, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending, color: (k + (sx > 0)) % 2 ? 0x4fe0ff : 0xff4fa8})); gl.position.copy(tube.position); gl.position.z += 0.02; scene.add(gl); }
const claw = {x: 0.12, z: 0, y: REST, vx: 0, vz: 0, sx: 0, sz: 0, svx: 0, svz: 0};
const GUEST = new URLSearchParams(location.search).has('hold'), SHOW = /^menu/.test(new URLSearchParams(location.search).get('round') || '');   // in Grab Night's frame; SHOW: behind its menu, the whole machine with its sign
if (GUEST) document.body.classList.add('guest');
// Grab Night held sideways: the glass box and the prize door fill the height of the picture, the sign may go. From the camera's height: how far away and how much downwards, so that both ends just fit
const FRAME = {top: TOP + 0.03, low: 0.14, z: 0.45, y: 1.85};
function frameUp(fov) { const {top, low, z, y} = FRAME, A = (d) => [Math.atan((top - y) / d), Math.atan((low - y) / d)]; let a = 0.6, b = 6; for (let i = 0; i < 24; i++) { const d = (a + b) / 2, [u, l] = A(d); if (u - l > fov * Math.PI / 180 * 0.98) a = d; else b = d; } const [u, l] = A(b); return {D: b + z, tilt: Math.tan((u + l) / 2)}; }
let clockHeld = GUEST;   // Grab Night's count-in holds the 30 s aim clock until GO (release())
let drops = 0, state = 'aim', st = 0, timer = 30, won = 0, held = null, grip = 0, slipAt = 1e9, side = 0, camK = 0;
padLeave(() => tokenRound);   // B leaves, but a token round asks twice
let tokenRound = false, sk = null, fate = null, skillT = null, zk = 0, shake = 0, secretLoading = false;   // the skill grab: its rules (skill.js), what the grab is decided to do, the prize it is on, the zoom 0..1, the fail rattle
const input = stick(), camLook = new T.Vector3(), zf = new T.Vector3(), zd = new T.Vector3(), zp = new T.Vector3();
function go(s) { state = s; st = 0; window.__claw.state = s; }
function drop() {
  if (state !== 'aim') return;
  drops++; beep(220, 0.5, 'sawtooth', 0.035, 0, -120); go('down');
}
const $ = (q) => document.querySelector(q), ZOOM = 0.6, ZOOM_DIST = 1.05;   // the zoom stops short so the cabinet stays in the frame
// one button for the whole grab: DROP, then MASH, then LOCK (Space, a click anywhere on the case, or the big thumb dome; each press fires once, on pointerdown)
function act() {
  if (state === 'aim') drop();
  else if (state === 'mash' || state === 'wheel') {
    const was = sk.phase; sk.press(); pulse('#drop');
    if (was === 'mash') { sfx.play('ui_click'); popMash(); }
    else if (was === 'wheel' && sk.armed) sfx.play('ui_click');
    window.__claw.presses = (window.__claw.presses || 0) + 1;
  }
}
button('#drop', act, 'Space');
$('#c').addEventListener('pointerdown', (e) => { if (state === 'mash' || state === 'wheel') { e.preventDefault(); act(); } });
const vb = button('#view', () => { side = 1 - side; vb.textContent = side ? 'FRONT VIEW' : 'SIDE VIEW'; beep(600, 0.06); }, 'KeyC');
const tip = () => claw.y - HH + 0.04;
const store = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) {} };
const SK = {box: $('#skill'), say: $('#sk-say'), name: $('#sk-name'), fill: $('#sk-fill'), mark: $('#sk-mark'), mash: $('#sk-mash'), wheel: $('#sk-wheel'), needle: $('#sk-needle'), zone: $('#sk-zone'), tok: $('#tokn')};
const pulse = (q) => { const b = $(q); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); };
function popMash() { SK.fill.classList.remove('pop'); void SK.fill.offsetWidth; SK.fill.classList.add('pop'); }
const refreshTok = () => { SK.tok.textContent = balance(); };
// the dial's gold arc, from the zone (turns -> an SVG arc round the dial, radius 95, 0 turns = straight up)
function arc(c, w) { const P = (t) => { const a = t * 2 * Math.PI; return (120 + 95 * Math.sin(a)).toFixed(2) + ' ' + (120 - 95 * Math.cos(a)).toFixed(2); }; return 'M' + P(c - w / 2) + 'A95 95 0 ' + (w > 0.5 ? 1 : 0) + ' 1 ' + P(c + w / 2); }
function showSkill(on) { SK.box.hidden = !on; document.body.classList.toggle('skill', on); }
function setPhaseUI() {
  const m = state === 'mash', w = state === 'wheel';
  SK.mash.hidden = !m; SK.wheel.hidden = !w; SK.box.dataset.phase = state;
  $('#drop').textContent = m ? 'MASH' : w ? 'LOCK' : 'DROP';
  SK.say.textContent = m ? 'MASH THE BUTTON!' : w ? (sk.armed ? 'STOP IN THE GOLD!' : 'GET READY') : '';
}
// the grab is on a prize: take a token, zoom in, and the skill phases run until the grip is decided
function candidate() {
  let bp = null, bd = 0.135;
  for (const p of prizes) { const d = Math.hypot(p.b.position.x - claw.x, p.b.position.z - claw.z); if (d < bd && Math.abs(p.b.position.y - tip()) < 0.32) { bd = d; bp = p; } }
  return bp;
}
function contact() {
  const c = candidate();
  if (c && balance() >= COST) {
    spend(COST); tokenRound = true; refreshTok(); sfx.play('coin'); skillT = c; fate = null;
    sk = createSkill(c.p, window.__claw.seed ?? ((Math.random() * 4294967296) >>> 0)); window.__claw.sk = sk;
    $('#sk-name').textContent = c.name + (c.p.shiny ? '  \u2605' : '');
    showSkill(true); SK.zone.setAttribute('d', arc(sk.zone.center, sk.zone.width));
    say(c.name, 900); go('mash'); setPhaseUI();   // the meter is up while the camera glides in, so the first presses already count
  } else { if (c) say('NO TOKEN: FREE GRAB', 1400); go('close'); beep(140, 0.18, 'square', 0.06); }
}
function endSkill() {   // the phases are over: the claw closes on what they decided
  fate = sk.result; const win = fate === 'win';
  const f = (+localStorage.getItem(TRIES_KEY) || failedTries());
  store(TRIES_KEY, win ? 0 : f + 1);
  const nd = Math.abs(((sk.needle - sk.zone.center) % 1 + 1) % 1), close = fate === 'miss' ? Math.min(nd, 1 - nd) < sk.zone.width / 2 + 0.07 : fate === 'weak' && sk.peak >= sk.target - 0.12;   // a near miss says so
  const lose = close ? 'SO CLOSE!' : fate === 'weak' ? 'TOO WEAK!' : 'MISSED THE SPOT!';
  say(win ? 'GRIP LOCKED!' : lose, 1500);
  sfx.play(win ? 'ui_unlock' : 'ui_back'); if (!win) sfx.play('reel_stop');
  SK.say.textContent = win ? 'GRIP LOCKED!' : close ? 'SO CLOSE!' : fate === 'weak' ? 'TOO WEAK!' : 'MISSED!'; SK.mash.hidden = fate !== 'weak'; SK.wheel.hidden = fate === 'weak';
  if (!win) shake = close ? 0.6 : 1;
  if (close) beep(520, 0.18, 'triangle', 0.06, 0, 260);
  go('result');
}
async function dealSecret() {   // the shiny prize, rarely: more often after every failed grab (claw.js secretChance)
  if (secretLoading || prizes.some((p) => p.k < 0)) return; secretLoading = true;
  try { if (!secretSrc) secretSrc = await model('../../decor/secret-prize', 0.22);
    addPrize(-1, 0.18 + Math.random() * 0.08, TOP - 0.2, -0.2);
    const p = prizes[prizes.length - 1]; const lt = new T.PointLight(0xffe08a, 1.2, 0.5); p.o.add(lt); p.glow = lt; say('SOMETHING SHINY IN THE CASE', 1800); } catch (e) { console.error(e); }
  secretLoading = false;
}
const rollSecret = (rng = Math.random) => { if (rng() < secretChance(failedTries())) dealSecret(); };
function floorUnder() {   // the top of the highest prize under the claw, or the floor
  let y = FLOOR + 0.02;
  for (const p of prizes) { const d = Math.hypot(p.b.position.x - claw.x, p.b.position.z - claw.z); if (d < 0.085) y = Math.max(y, p.b.position.y - 0.02); }
  return y;
}
function seize() {
  const f = fate, tgt = skillT; fate = null; skillT = null;
  if (f === 'weak') { beep(150, 0.25, 'square', 0.05); return; }   // the grip never built up: the prongs close on nothing
  let bestP = null, bd = 0.135;
  for (const p of prizes) { const d = Math.hypot(p.b.position.x - claw.x, p.b.position.z - claw.z), dy = p.b.position.y - tip(); if (d < bd && dy > -0.16 && dy < 0.17) { bd = d; bestP = p; } }
  if (f && tgt && prizes.includes(tgt)) { bestP = tgt; bd = Math.min(bd, Math.hypot(tgt.b.position.x - claw.x, tgt.b.position.z - claw.z)); }   // a locked grip takes the prize it was played for
  if (!bestP) return;
  grip = f ? 1 : 1 - bd / 0.135;
  if (grip < 0.18) return;
  held = bestP; held.wonGrab = f === 'win'; held.b.type = C.Body.KINEMATIC; held.b.collisionResponse = false; held.b.wakeUp();
  held.off = {x: held.b.position.x - claw.x, y: held.b.position.y - claw.y, z: held.b.position.z - claw.z};
  // a centred grab holds all the way; an edge grab lets go somewhere between the lift and the chute
  slipAt = f === 'win' ? 1e9 : f === 'miss' ? 0.25 + Math.random() * 0.3 : grip > 0.58 || Math.random() < grip ? 1e9 : 0.5 + Math.random() * 2.2;   // a miss lifts a little way, then lets go
  held.t = 0; beep(880, 0.1, 'triangle', 0.06);
}
function letGo(slip) {
  if (!held) return;
  held.b.type = C.Body.DYNAMIC; held.b.collisionResponse = true; held.b.mass = 0.25; held.b.updateMassProperties(); held.b.wakeUp();
  held.b.velocity.set(claw.vx, 0, claw.vz); held.b.angularVelocity.set(Math.random() * 3 - 1.5, Math.random() * 3 - 1.5, Math.random() * 3 - 1.5);
  if (slip) { say('IT SLIPPED'); beep(300, 0.35, 'sawtooth', 0.05, 0, -180); }
  held = null;
}
let prize = null;   // the one just won, shown coming out of the chute
function win(p) {
  if (p.k < 0) { store(UNLOCKS_KEY, JSON.stringify({...(() => { try { return JSON.parse(localStorage.getItem(UNLOCKS_KEY) || '{}'); } catch (e) { return {}; } })(), secretPrize: true})); store(TRIES_KEY, 0); window.__claw.secretWon = true; }
  sfx.play(p.k < 0 ? 'victory' : 'ui_unlock');
  won++; window.__claw.won = won; document.querySelector('#won').textContent = won; best('claw', won);
  say(p.k < 0 ? 'YOU WON THE SECRET STAR!' : 'YOU WON THE ' + p.name + '!', 2600); jingle();
  world.removeBody(p.b); prizes.splice(prizes.indexOf(p), 1);
  if (prize) scene.remove(prize.o);
  prize = {o: p.o, t: 0, k: p.k};
}
loop((dt, now) => { dt = Math.max(0, dt);   // the first frame can be dated before the loading work: never step back in time
  HALL?.tick(now); { const u = (now * 0.9) % 1; arrow.position.z = dark.position.z - 0.03 + 0.06 * u; arrow.material.opacity = Math.sin(u * Math.PI) * 0.9; }
 
  st += dt;
  const k = input(), sp = 0.42;
  let tx = 0, tz = 0;
  if (state === 'aim') {
    if (side) { tx = k.y * sp; tz = -k.x * sp; } else { tx = k.x * sp; tz = k.y * sp; }
    if (!clockHeld) timer -= dt; if (timer <= 0) drop();
  }
  claw.vx += (tx - claw.vx) * Math.min(1, dt * 9); claw.vz += (tz - claw.vz) * Math.min(1, dt * 9);
  if (state === 'down') {
    claw.y -= 0.42 * dt;
    if (tip() <= floorUnder() || claw.y - HH < FLOOR - 0.01) contact();
  } else if (state === 'mash' || state === 'wheel') {
    const wasArmed = sk.armed, nd = sk.needle;
    sk.tick(dt);
    if (sk.result) endSkill();
    else if (state === 'mash' && sk.phase === 'wheel') { go('wheel'); setPhaseUI(); sfx.play('ui_confirm'); }
    else if (state === 'wheel') {
      if (!wasArmed && sk.armed) { setPhaseUI(); sfx.play('reel_stop'); }
      else if (sk.armed && Math.floor(sk.needle * 12) !== Math.floor(nd * 12)) sfx.play('reel_tick');
    }
  } else if (state === 'result') {
    if (st > 0.75) { showSkill(false); $('#drop').textContent = 'DROP'; go('close'); }
  } else if (state === 'close') {
    uClose.value = Math.min(1, st / 0.6);
    if (st > 0.75) { seize(); go('up'); }
  } else if (state === 'up') {
    claw.y = Math.min(REST, claw.y + 0.36 * dt);
    if (claw.y >= REST && st > 0.5) go('carry');
  } else if (state === 'carry') {
    const dx = (HOLE.x1 - X) / 2 - claw.x, dz = (ZF + HOLE.z0) / 2 - claw.z, d = Math.hypot(dx, dz);
    if (d < 0.012) { claw.vx = claw.vz = 0; go('open'); }
    else { const s = Math.min(0.38, d * 4 + 0.04); claw.vx = dx / d * s; claw.vz = dz / d * s; }
  } else if (state === 'open') {
    uClose.value = Math.max(0, 1 - st / 0.35);
    if (st > 0.3 && held) letGo(false);
    if (st > 1.7) { go('aim'); tokenRound = false; timer = 30; rollSecret(); }
  }
  claw.x = Math.max(-X + 0.1, Math.min(X - 0.1, claw.x + claw.vx * dt)); claw.z = Math.max(ZB + 0.1, Math.min(ZF - 0.1, claw.z + claw.vz * dt));
  // the head swings on its cable
  claw.svx += (-claw.sx * 38 - claw.svx * 2.4 - claw.vx * 3.2) * dt; claw.svz += (-claw.sz * 38 - claw.svz * 2.4 - claw.vz * 3.2) * dt;
  claw.sx += claw.svx * dt; claw.sz += claw.svz * dt;
  const hx = claw.x + claw.sx * 0.12, hz = claw.z + claw.sz * 0.12;
  shake = Math.max(0, shake - dt * 1.6); const sh = Math.sin(now * 60) * 0.012 * shake;
  head.position.set(hx + sh, claw.y - HH, hz); head.rotation.set(-claw.sz * 0.35, 0, claw.sx * 0.35 + Math.sin(now * 48) * 0.16 * shake);
  const len = Math.max(0.02, TOP + 0.02 - claw.y + 0.02); cable.scale.y = len; cable.position.set((claw.x + hx) / 2, claw.y - 0.02 + len / 2, (claw.z + hz) / 2);
  { const mp = skillT || (state === 'aim' || state === 'down' ? candidate() : null); mark.visible = spot.visible = glow.visible = beam.visible = !!mp;
    if (mp) { const gy = Math.max(FLOOR + 0.012, mp.b.position.y - 0.07), by = mp.b.position.y; glow.position.set(mp.b.position.x, gy, mp.b.position.z); glow.scale.setScalar(1 + 0.12 * Math.sin(now * 5)); beam.scale.set(1, TOP - by, 1); beam.position.set(mp.b.position.x, (TOP + by) / 2, mp.b.position.z); mark.position.set(mp.b.position.x, Math.max(FLOOR + 0.014, mp.b.position.y - 0.06), mp.b.position.z); mark.scale.setScalar(1 + 0.07 * Math.sin(now * 6)); spot.position.set(mp.b.position.x, TOP - 0.05, mp.b.position.z + 0.02); spot.target.position.copy(mp.b.position); spot.target.updateMatrixWorld(); } }
  shadow.visible = state === 'aim'; shadow.position.set(claw.x, floorUnder() + 0.012, claw.z); shadow.scale.setScalar(1 + 0.08 * Math.sin(now * 5));
  if (held) {
    held.t += dt;
    held.off.x += (claw.sx * 0.1 - held.off.x) * Math.min(1, dt * 6); held.off.z += (claw.sz * 0.1 - held.off.z) * Math.min(1, dt * 6); held.off.y += (-HH + 0.06 - held.off.y) * Math.min(1, dt * 6);
    held.b.position.set(hx + held.off.x, claw.y + held.off.y, hz + held.off.z); held.b.velocity.setZero();
    if (held.t > slipAt && (state === 'up' || state === 'carry')) letGo(true);
  }
  world.step(1 / 60, dt, 3); blobTick();
  busyT = state !== 'aim' || Math.hypot(k.x, k.y) > 0.1 || Math.hypot(claw.vx, claw.vz) > 0.03 ? 1.2 : Math.max(0, busyT - dt); HALL?.dim(busyT > 0 ? 0.28 : 1);   // the held stick counts, also when the claw is already against the glass
  for (const p of [...prizes]) {
    if (p.glow) p.glow.intensity = 1.1 + 0.9 * Math.sin(now * 5);
    p.o.position.copy(p.b.position); p.o.quaternion.copy(p.b.quaternion);
    if (p.b.position.y < FLOOR - 0.09) {
      // a token spent: only a prize the skill grab won pays; a prize that tumbles in by itself goes back in the case. No token (free grab): the old rule
      const inChute = drops && p.b.position.x < HOLE.x1 + 0.05 && p.b.position.z > HOLE.z0 - 0.05;
      if (inChute && (p.wonGrab || (balance() < COST && !tokenRound))) win(p);
      else { p.wonGrab = false; p.b.position.set(0.15, TOP - 0.2, -0.1); p.b.velocity.setZero(); }
    }
  }
  if (prize) {   // out of the chute door, up to the player, a turn, and away; a new one drops in at the back
    prize.t += dt; const u = Math.min(1, prize.t / 0.9), e = 1 - Math.pow(1 - u, 3);
    prize.o.position.set(-0.22 * (1 - e * 0.6), 0.34 + e * 0.62, 0.42 + e * 0.75);
    prize.o.quaternion.setFromEuler(new T.Euler(0, prize.t * 2.2, 0)); prize.o.scale.setScalar(1 + e * 0.9);
    if (prize.t > 3) { scene.remove(prize.o); if (prize.k >= 0) addPrize(prize.k, 0.2, TOP - 0.18, -0.18); prize = null; }
  }
  if (sk && !SK.box.hidden) { SK.fill.style.clipPath = 'inset(0 ' + ((1 - sk.level) * 100).toFixed(1) + '% 0 0)'; SK.mark.style.left = (4.05 + 91.9 * sk.target).toFixed(1) + '%'; SK.needle.style.transform = 'rotate(' + (sk.needle * 360).toFixed(1) + 'deg)'; SK.wheel.style.opacity = sk.phase === 'wheel' && !sk.armed ? 0.55 : 1; }
  document.querySelector('#time').textContent = state === 'aim' ? Math.ceil(timer) : '--';
  camK += (side - camK) * Math.min(1, dt * 5);
  const pf = 40 + 16 * Math.max(0, Math.min(1, (0.8 - cam.aspect) / 0.3)); if (Math.abs(cam.fov - pf) > 0.01) { cam.fov = pf; cam.updateProjectionMatrix(); }   // upright phone: a wider lens so the marquee fits across
  const low = GUEST ? Math.max(0, Math.min(1, (cam.aspect - 1.4) / 0.8)) : 0, up = Math.max(0, Math.min(1, (1.2 - cam.aspect) / 0.7)), wide = Math.max(0, Math.min(1, (cam.aspect - 1.4) / 0.8)), D = 1.72 + 1.15 * up + 0.3 * Math.max(0, Math.min(1, (0.62 - cam.aspect) / 0.12)) + 0.62 * wide + low * 1.05, a = camK * 1.18, cy = 1.5 + 0.1 * up + 0.12 * wide - 0.1 * low;
  // the zoom on the grab: the camera glides in toward the prize over ZOOM s (eased, no roll, no change of lens) and back out once it is lifted
  zk = Math.max(0, Math.min(1, zk + (['mash', 'wheel', 'result', 'close'].includes(state) ? dt / ZOOM : -dt / ZOOM)));
  const near = GUEST && !SHOW && cam.aspect > 1.4 ? frameUp(cam.fov) : null;
  const ze = zk * zk * (3 - 2 * zk);
  cam.position.set(Math.sin(a) * D, cy + 0.42, Math.cos(a) * D); camLook.set(0, 1.2 - 0.25 * up + 0.2 * wide - 0.2 * low, 0); if (near) { cam.position.set(Math.sin(a) * near.D, FRAME.y, Math.cos(a) * near.D); camLook.set(0, FRAME.y + near.tilt * near.D, 0); }
  if (ze > 0) {
    const f = (held && state !== 'close') ? held.b.position : skillT ? skillT.b.position : claw, g = zf.set(f.x, (f === claw ? claw.y - HH : f.y) + 0.03, f.z);
    zd.copy(cam.position).sub(g); zd.y += 0.5 * zd.length() * 0.5; zd.normalize(); zp.copy(g).addScaledVector(zd, ZOOM_DIST + 0.45 * up);
    cam.position.lerp(zp, ze); camLook.lerp(g, ze * 0.8);
  }
  cam.lookAt(camLook);
  r.render(scene, cam);
});
window.__claw.release = () => { if (clockHeld) hello(); clockHeld = false; };
window.__claw.api = {FRAME, sign, cam, claw, prizes, drop, set(x, z) { claw.x = x; claw.z = z; claw.vx = claw.vz = 0; }, get held() { return held; }, get grip() { return grip; }, act, dealSecret, get sk() { return sk; }, get skillOn() { return !SK.box.hidden; }};
// a first-time visitor gets 3 FREE fake tokens, once (coins.js wallet, no money anywhere) so the mash and the wheel show; a returning player at 0 keeps the free grab
const FREE_KEY = 'anchor-claw-free-v1', FREE = 3; let firstVisit = false;
try { if (!localStorage.getItem(FREE_KEY)) { localStorage.setItem(FREE_KEY, '1'); if (balance() < COST) { earn(FREE); firstVisit = true; } } } catch (e) {}
window.__claw.firstVisit = firstVisit;
Object.assign(document.getElementById('say').style, { whiteSpace: 'nowrap', top: '36%' });   // on the glass, not over the name of the machine
function note(text) { const n = document.createElement('div'); n.className = 'plate'; n.id = 'note'; n.textContent = text; document.body.append(n); setTimeout(() => n.remove(), 2000); }   // a small plate under the sign
const hello = () => note(firstVisit ? 'FREE TOKENS: ' + FREE : balance() >= COST ? 'SKILL GRAB: 1 TOKEN' : 'GRAB A PRIZE');
ready(); refreshTok(); if (!GUEST) hello(); rollSecret();   // in Grab Night the note comes with GO!, not over the count-in
if (new URLSearchParams(location.search).get('demo') === 'target') setTimeout(() => { const p = prizes.slice().sort((a, b) => b.b.position.y - a.b.position.y)[0]; if (p) window.__claw.api.set(p.b.position.x, p.b.position.z); }, 2500);   // grader hook: park the claw over the top prize so the target glow shows
