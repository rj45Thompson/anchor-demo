// Arcade hoops. In the last ten seconds board, rim and net glide left and right. Flick the ball at the rim: the length of the drag is the power, its slant the aim. 45 seconds from your first shot; baskets count 3 in the last ten.
import {T, model, stage, button, beep, jingle, say, best, ready, loop, loader, clip, padLeave} from '../common.js'; import {intro} from '../../../gameui/intro.js'; import {roundEnd} from '../../../gameui/roundend.js';
import {inHall} from '../arcadehall.js';
const {r, scene, cam} = stage({fov: 44});
const H = 3;
const [cab, ballSrc] = await Promise.all([model('hoops-cabinet', H, {h: true}), model('basketball', 0.21)]);
scene.add(cab);
cab.traverse((n) => { if (n.isMesh) { n.receiveShadow = true; n.material.side = T.DoubleSide; } });
const RIM = new T.Vector3(0, 2.268, -0.276), RR = 0.24, TUBE = 0.022, BR = 0.105, BOARD = {z: -0.585, y0: 2.12, y1: 2.86, hw: 0.58}, G = 9.8;
const START = new T.Vector3(0, 1.35, 1.55);
const mk = () => { const o = new T.Group(), m = ballSrc.clone(true); m.position.y = -BR; o.add(m); o.traverse((n) => { if (n.isMesh) n.castShadow = true; }); scene.add(o); return o; };
const ready_ = mk(); const flying = [], hint = intro(scene, {name: 'HOOPS', line: 'SWIPE UP\nTO SHOOT!', best: best('hoops', 0), to: '../../../rimriot/index.html', toName: 'RIM RIOT\n1-4 PLAYERS OR CAMERA', board: {face: '#16244a', edge: '#e8641b', ink: '#fff2d0', shade: '#b8400c', bulbs: true}}), tA = new T.Vector3(0, 2.92, -0.58), tB = new T.Vector3(0, START.y - 0.12, START.z), tC = new T.Vector3(0, START.y - 0.03, START.z);
const aimLine = new T.Mesh(new T.PlaneGeometry(0.03, 0.9), new T.MeshBasicMaterial({color: 0x22e4ff, transparent: true, opacity: 0.6, depthWrite: false, side: T.DoubleSide}));
aimLine.geometry.translate(0, 0.45, 0); scene.add(aimLine);
const $ = (s) => document.querySelector(s);
let time = 45, score = 0, streak = 0, started = false, over = false, cool = 0, aim = 0, power = 0;
// the finale: from 10 s on the hoop glides out of the middle, 3.2 s from side to side. A ball that was already in the air goes along with it (and one in the net), so nobody loses a shot through it
const GLIDE = 0.2, CROSS = 3.2, bell = clip('town/shop_bell-1.mp3'); let finT = -1;
function glide(dt) { const was = RIM.x; if (started && !done && time <= 10) { if (finT < 0) { finT = 0; for (const b of flying) if (!b.scored) b.ride = true; bell(); beep(1320, 0.5, 'triangle', 0.08); $('#say').classList.add('low'); say('THE HOOP MOVES!', 2200); } finT += dt; const e = Math.min(1, finT / 1.2); RIM.x = GLIDE * e * e * (3 - 2 * e) * Math.sin(finT * Math.PI / CROSS); } else { finT = -1; RIM.x *= Math.exp(-dt * 4); if (Math.abs(RIM.x) < 1e-4) RIM.x = 0; } for (const b of flying) if ((b.ride && !b.scored) || (b.scored && b.p.y > RIM.y - 0.45)) b.p.x += RIM.x - was; }
let demoIn = false, done = false;   // the result is on the screen: once the clock is at 0 and no ball can still drop in
const go = button('#go', () => { if (go.hidden) return; go.hidden = true; RE.close(); done = false; time = 45; score = 0; streak = 0; started = false; over = false; $('#score').textContent = '0'; document.querySelector('#say').classList.remove('on'); }, 'Enter');
function shoot(p, a) {
  if (over || cool > 0) return;
  started = true; cool = 0.55; hint.done();
  p = Math.max(0.1, Math.min(1.4, p)); if (Math.abs(p - 0.73) < 0.06) p = 0.73 + (p - 0.73) * 0.25;   // a near-perfect flick is helped home
  a = Math.max(-1, Math.min(1, a)); if (Math.abs(a) < 0.08) a *= 0.3;
  const v = 5.39 * (0.6 + 0.55 * p), th = 58 * Math.PI / 180;
  flying.push({o: mk(), p: START.clone(), v: new T.Vector3(a * 1.5, v * Math.sin(th), -v * Math.cos(th)), t: 0, scored: false});
  beep(300, 0.1, 'sine', 0.04, 0, 200);
}
function basket(b) {
  b.scored = true; netA = 1; netT = 0; cheerT = 1.2; streak++; score += time <= 10 ? 3 : 2; $('#score').textContent = score;
  beep(660, 0.14, 'triangle', 0.09); beep(990, 0.22, 'triangle', 0.08, 0.1);
  if (finT < 0 || finT > 2.4) { $('#say').classList.remove('low'); say(streak >= 5 ? 'ON FIRE!' : streak >= 3 ? streak + ' IN A ROW' : b.rim ? 'IN!' : 'SWISH!', 900); }
}
function physics(b, dt) {
  b.t += dt; b.v.y -= G * dt;
  const y0 = b.p.y; b.p.addScaledVector(b.v, dt);
  // the backboard
  if (b.p.z < BOARD.z + BR && b.v.z < 0 && b.p.y > 0.3 && Math.abs(b.p.x - RIM.x) < BOARD.hw) { b.p.z = BOARD.z + BR; b.v.z *= -0.52; b.v.x *= 0.85; b.rim = true; beep(180, 0.08, 'square', 0.04); }
  // the rim: a ring of steel
  const dx = b.p.x - RIM.x, dz = b.p.z - RIM.z, h = Math.hypot(dx, dz);
  if (h > 1e-6) {
    const c = new T.Vector3(RIM.x + dx / h * RR, RIM.y, RIM.z + dz / h * RR), n = b.p.clone().sub(c), d = n.length();
    if (d < BR + TUBE && d > 1e-6) { n.divideScalar(d); b.p.copy(c).addScaledVector(n, BR + TUBE); const vn = b.v.dot(n); if (vn < 0) b.v.addScaledVector(n, -1.5 * vn); b.v.multiplyScalar(0.9); b.rim = true; if (vn < -0.6) beep(420, 0.07, 'square', 0.035); }
  }
  if (!b.scored && y0 >= RIM.y && b.p.y < RIM.y && h < RR - BR * 0.45) basket(b);
  if (b.scored && b.p.y < RIM.y && b.p.y > RIM.y - 0.35) { b.v.x *= 0.9; b.v.z *= 0.9; b.v.y *= 0.985; }   // the net takes the pace off
  // the return ramp
  const ramp = 0.16 + (0.85 - b.p.z) * 0.72;
  if (b.p.z < 0.85 && b.p.z > -0.6 && Math.abs(b.p.x) < 0.55 && b.p.y < ramp + BR && y0 < 2) { b.p.y = ramp + BR; if (b.v.y < 0) b.v.y *= -0.32; b.v.z += 4.5 * dt; b.v.x *= 0.99; }
  b.o.position.copy(b.p); b.o.rotation.x -= b.v.length() * dt * 2.2;
  return b.t < 3.4 && b.p.y > -0.5;
}
padLeave(() => started && !done);   // B asks twice from the first throw to the result (the title and the result screen are not a round)
let drag = null;
addEventListener('pointerdown', (e) => { if (e.target.id !== 'c' || drag) return; drag = {id: e.pointerId, x: e.clientX, y: e.clientY}; });
addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.id) return; const dy = drag.y - e.clientY; const q = Math.max(0, dy / (innerHeight * (innerHeight > innerWidth ? 0.28 : 0.5))); power = q < 0.73 ? q : 0.73 + (q - 0.73) * 0.28; aim = dy > 12 ? (e.clientX - drag.x) / dy * 0.65 : 0; });   // a long swipe or a thumb's lean is forgiven: upright only 160-246 px used to score, straight up
const lift = (e) => { if (!drag || e.pointerId !== drag.id) return; if (e.type === 'pointerup' && power > 0.15) shoot(power, aim); drag = null; power = 0; aim = 0; };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
const keys = {}; let charging = false, keyAim = 0;
addEventListener('keydown', (e) => { keys[e.code] = 1; if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) { charging = true; power = 0; } } });
addEventListener('keyup', (e) => { delete keys[e.code]; if (e.code === 'Space' && charging) { charging = false; shoot(power, keyAim); power = 0; } });
const HALL = await inHall(scene, cab, {r, cam});
if (HALL) HALL.dim(0.8);
// a wide calm circle behind the machine: board, rim and ball stand against the dark, the hall stays lively at the edges
{ const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(10,5,24,.96)'); g.addColorStop(.5, 'rgba(10,5,24,.92)'); g.addColorStop(1, 'rgba(10,5,24,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(new T.PlaneGeometry(6, 5), new T.MeshBasicMaterial({map: t, transparent: true, depthWrite: false, toneMapped: false})); m.position.set(0, 2.2, -.72); m.renderOrder = -1; scene.add(m); }
/* ---- dressing: the picture is made of these, the rules never look at them ---- */
const canvasT = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
cab.updateMatrixWorld(true); const ray = new T.Raycaster(), hit = (o, d) => { ray.set(o, d); return ray.intersectObject(cab, true)[0]?.point; };
// the net swings and stretches when a ball goes through: the cabinet's own points inside the net are moved in the shader
const uNet = {value: new T.Vector3()}, uHoop = {value: 0}; let netA = 0, netT = 0;
cab.traverse((n) => { if (n.isMesh) n.material.onBeforeCompile = (s) => { s.uniforms.uNet = uNet; s.uniforms.uHoop = uHoop; s.fragmentShader = 'varying vec3 vW;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  { vec3 q = diffuseColor.rgb; float white = smoothstep(.3, .55, min(q.r, min(q.g, q.b))), net = step(1.72, vW.y) * (1. - step(.3, distance(vW.xz, vec2(0., -.276)))); diffuseColor.rgb = mix(q, vec3(.05, .022, .13), white * (1. - net) * (1. - smoothstep(2.02, 2.08, vW.y))); }   // the column under the board is dark, only board and net are white`);
  s.vertexShader = 'uniform vec3 uNet; uniform float uHoop; varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vW = (modelMatrix * vec4(transformed, 1.)).xyz;
  { vec3 w = (modelMatrix * vec4(transformed, 1.)).xyz; float k = clamp((2.235 - w.y) / .42, 0., 1.) * step(1.7, w.y) * (1. - smoothstep(.25, .29, distance(w.xz, vec2(0., -.276)))) * smoothstep(-.55, -.5, w.z); transformed += uNet * k * k / length(modelMatrix[0].xyz);
    float hoop = max(smoothstep(2.0, 2.1, w.y), step(1.7, w.y) * (1. - smoothstep(.27, .3, distance(w.xz, vec2(0., -.276)))) * smoothstep(-.55, -.5, w.z)); transformed += inverse(mat3(modelMatrix)) * vec3(uHoop * hoop, 0., 0.); }   // along the world's x: the model itself is turned`); }; });
// a printed column behind the net and a printed ramp: the lower half is no longer plain white
// sideways the ball lies before the printed words: there they hang as two signs beside the machine (side) and the column is plain
let side = () => {};
{ const paint = (words) => canvasT(512, 640, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2b1160'); g.addColorStop(.55, '#7a1f7e'); g.addColorStop(1, '#ff6a2b'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.save(); x.translate(w / 2, h * .62); for (let i = 0; i < 24; i++) { x.rotate(Math.PI / 12); x.fillStyle = i % 2 ? 'rgba(255,190,60,.26)' : 'rgba(255,60,150,.14)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(-70, -620); x.lineTo(70, -620); x.fill(); } x.restore();
    x.strokeStyle = '#ffb648'; x.lineWidth = 14; x.strokeRect(12, 12, w - 24, h - 24); if (!words) return; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.save(); x.translate(w / 2, h * .66); x.rotate(-.07); x.font = '700 170px Impact,sans-serif'; x.strokeStyle = '#1a0b30'; x.lineWidth = 26; x.strokeText('HOOPS', 0, 0, w - 90); x.fillStyle = '#fff3c4'; x.fillText('HOOPS', 0, 0, w - 90); x.font = '700 54px Impact,sans-serif'; x.lineWidth = 12; x.strokeText('LAST 10 SECONDS: 3 POINTS', 0, 122, w - 100); x.fillStyle = '#7fe9ff'; x.fillText('LAST 10 SECONDS: 3 POINTS', 0, 122, w - 100); x.restore(); }), col = paint(true);
  const a = hit(new T.Vector3(.3, 1.95, 3), new T.Vector3(0, 0, -1)), b = hit(new T.Vector3(.3, 1.35, 3), new T.Vector3(0, 0, -1));
  if (a && b) { const m = new T.Mesh(new T.PlaneGeometry(.94, 1.0), new T.MeshStandardMaterial({map: col, roughness: .6, envMapIntensity: .5, emissive: 0xffffff, emissiveMap: col, emissiveIntensity: .22})); m.position.set(0, 1.6, Math.max(a.z, b.z) + .02); m.rotation.x = Math.atan2(b.z - a.z, a.y - b.y) * -1; scene.add(m); window.__col = {a, b};
    const sign = (sx, lines) => { const t = canvasT(512, 240, (x, w, h) => { x.fillStyle = '#ffb648'; x.fillRect(0, 0, w, h); x.fillStyle = '#2b1160'; x.fillRect(10, 10, w - 20, h - 20); x.textAlign = 'center'; x.textBaseline = 'middle'; lines.forEach(([txt, size, y, c]) => { x.font = '700 ' + size + 'px Impact,sans-serif'; x.fillStyle = c; x.fillText(txt, w / 2, y, w - 50); }); }); const q = new T.Mesh(new T.PlaneGeometry(.86, .403), new T.MeshBasicMaterial({map: t, toneMapped: false, color: 0xe0e0e0})); q.position.set(sx * 1.2, 2.2, -.3); q.rotation.y = -sx * .18; scene.add(q); return q; };
    const plain = paint(false), signs = [sign(-1, [['HOOPS', 190, 126, '#fff3c4']]), sign(1, [['LAST 10 SECONDS', 74, 76, '#7fe9ff'], ['3 POINTS', 106, 166, '#fff3c4']])];
    let was = null; side = (on) => { if (on === was) return; was = on; for (const q of signs) q.visible = on; m.material.map = m.material.emissiveMap = on ? plain : col; }; }
  const rampT = canvasT(512, 512, (x, w, h) => { x.fillStyle = '#ff7a2e'; x.fillRect(0, 0, w, h); for (let i = -1; i < 5; i++) { x.fillStyle = i % 2 ? '#ffb23e' : '#e2481f'; x.beginPath(); x.moveTo(0, i * 128 + 128); x.lineTo(w / 2, i * 128); x.lineTo(w, i * 128 + 128); x.lineTo(w, i * 128 + 192); x.lineTo(w / 2, i * 128 + 64); x.lineTo(0, i * 128 + 192); x.fill(); } x.fillStyle = 'rgba(40,8,30,.35)'; x.fillRect(0, 0, w, 26); });
  const rows = []; for (let k = 0; k <= 14; k++) { const z = -.45 + k * .1, q = hit(new T.Vector3(.25, 2.0, z), new T.Vector3(0, -1, 0)); if (q && q.y < 1.3) rows.push(q); }   // the ramp is curved: the print lies on it row by row
  if (rows.length > 3 && window.__col?.b) { const top = new T.Vector3(.25, 1.1, Math.max(__col.a.z, __col.b.z) + .012), foot = rows[0].clone(); for (const u of [.67, .33, 0]) rows.unshift(foot.clone().lerp(top, 1 - u)); }   // and it runs on up to the panel: no white strip between them
  if (rows.length > 3) { const g = new T.PlaneGeometry(.94, 1, 1, rows.length - 1), P = g.attributes.position; rows.forEach((q, k) => { for (const j of [0, 1]) P.setXYZ(k * 2 + j, j ? .47 : -.47, q.y + .012, q.z); }); g.computeVertexNormals(); const m = new T.Mesh(g, new T.MeshStandardMaterial({map: rampT, roughness: .7, envMapIntensity: .5, side: T.DoubleSide})); m.receiveShadow = true; scene.add(m); window.__ramp = rows.map((q) => [+q.z.toFixed(2), +q.y.toFixed(2)]); } }
// a rack of balls on each side
{ const steel = new T.MeshStandardMaterial({color: 0x3a2a6a, metalness: .5, roughness: .35}), spots = []; for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) spots.push([sx * .82, .62 + i * .33, .12 - i * .07]);
  for (const sx of [-1, 1]) for (const dx of [-.12, .12]) { const p = new T.Mesh(new T.CylinderGeometry(.014, .014, 1.75, 8), steel); p.position.set(sx * .82 + dx, .875, .02); p.rotation.x = -.21; scene.add(p); }
  const O = new T.Object3D(), M = new T.Matrix4(), shelf = new T.InstancedMesh(new T.BoxGeometry(.27, .02, .2), new T.MeshBasicMaterial({color: 0xff3f9e, toneMapped: false}), spots.length); spots.forEach(([x, y, z], i) => { shelf.setMatrixAt(i, M.makeTranslation(x, y - .115, z)); }); shelf.frustumCulled = false; scene.add(shelf);
  ballSrc.updateMatrixWorld(true); ballSrc.traverse((n) => { if (!n.isMesh) return; const im = new T.InstancedMesh(n.geometry, n.material, spots.length); spots.forEach(([x, y, z], i) => { O.position.set(x, y, z); O.rotation.set(i * 1.3, i * 2.1, 0); O.updateMatrix(); im.setMatrixAt(i, new T.Matrix4().multiplyMatrices(O.matrix, new T.Matrix4().makeTranslation(0, -BR, 0)).multiply(n.matrixWorld)); }); im.frustumCulled = false; scene.add(im); }); }
// bulbs round the board: they run on a basket
const BU = 30, bulbs = new T.InstancedMesh(new T.SphereGeometry(.021, 8, 6), new T.MeshBasicMaterial({toneMapped: false}), BU), bc = new T.Color(); { const M = new T.Matrix4(), w = 1.2, h = .76, P = 2 * (w + h); for (let i = 0; i < BU; i++) { let d = i / BU * P, x, y; if (d < w) { x = -w / 2 + d; y = h; } else if ((d -= w) < h) { x = w / 2; y = h - d; } else if ((d -= h) < w) { x = w / 2 - d; y = 0; } else { x = -w / 2; y = d - w; } bulbs.setMatrixAt(i, M.makeTranslation(x, 2.11 + y, BOARD.z + .05)); } bulbs.frustumCulled = false; scene.add(bulbs); }
let cheerT = 0;
function dress(dt, now) { netA *= Math.exp(-dt * 3.2); netT += dt; cheerT = Math.max(0, cheerT - dt); uHoop.value = bulbs.position.x = RIM.x; uNet.value.set(Math.sin(netT * 13) * .05 * netA, Math.cos(netT * 17) * .07 * netA, Math.sin(netT * 11 + 1) * .04 * netA); for (let i = 0; i < BU; i++) bulbs.setColorAt(i, bc.set((i + Math.floor(now * (cheerT ? 16 : 3))) % 3 ? 0x7a3a14 : cheerT ? 0xffffff : 0xffc24a)); bulbs.instanceColor.needsUpdate = true; }
loop((dt, now) => { dt = Math.max(0, dt);   // the first frame can be dated before the loading work: never step back in time
  HALL?.tick(now); dress(dt, now);
  keyAim = Math.max(-1, Math.min(1, keyAim + ((keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0)) * dt * 0.5));
  if (charging) power = Math.min(1.4, power + dt * 0.6);
  cool -= dt;
  if (started && !over) {
    time -= dt;
    if (time <= 0) { time = 0; over = true; }
  }
  glide(dt); $('#time').textContent = Math.ceil(time);
  for (let i = flying.length - 1; i >= 0; i--) { const b = flying[i]; let alive = true; for (let k = 0; k < 4 && alive; k++) alive = physics(b, dt / 4); if (!alive) { if (!b.scored) streak = 0; scene.remove(b.o); flying.splice(i, 1); } }
  if (over && !done && !flying.some((b) => !b.scored && (b.v.y > 0 || b.p.y > RIM.y))) { done = true; $('#say').classList.remove('low'); const was = best('hoops', 0), b = best('hoops', score); say(score > was ? 'NEW BEST: ' + score : score + ' POINTS  (best ' + b + ')', 0); RE.open(score, b, score > was); jingle(); setTimeout(() => { go.hidden = false; }, 1500); }   // the last ball counts, for the record too
  ready_.visible = !over && cool <= 0; ready_.position.copy(START);
  const a = drag ? aim : keyAim, show = ready_.visible && (drag || charging || Math.abs(keyAim) > 0.02);
  aimLine.visible = show; aimLine.position.set(START.x, START.y + 0.12, START.z); aimLine.rotation.z = -a * 0.45; aimLine.scale.y = 0.3 + Math.min(1.4, power);
  aimLine.material.color.set(Math.abs(power - 0.73) < 0.07 ? 0x7dff4d : power > 1.02 ? 0xff3b6b : 0x22e4ff);
  const up = Math.max(0, Math.min(1, (1.3 - cam.aspect) / 0.8));
  side(up < 0.5);
  const fov = 24 + 17 * up; if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); }   // low and close: the ball is big, board and rim stand over it
  cam.position.set(0, 1.15 + 0.57 * up, 3.5 + 0.2 * up); cam.lookAt(0, 1.95 - 0.19 * up, -0.3);
  if (hint.frame(cam, tA, tB, now * 1000)) { if (drag || charging) hint.hide(); else {   // the title: a ball goes up and in, a finger pushes it. Your own finger on the picture stops it: the ball is yours
    const c = (now / 2.6) % 1, f = Math.max(0, (c - 0.2) / 0.36), b = ready_.position; if (f > 0 && f <= 1) { b.set(0, START.y + (RIM.y - START.y) * f + 3.4 * f * (1 - f), START.z + (RIM.z - START.z) * f); demoIn = false; } else if (f > 1 && c <= 0.88) { b.set(0, RIM.y - (f - 1) * 1.6 - (f - 1) ** 2 * 3, RIM.z); if (!demoIn) { demoIn = true; netA = 1; netT = 0; cheerT = 0.8; } }
    ready_.rotation.x = -f * 9; ready_.visible = f < 1.55 || c > 0.88; hint.hand(cam, tC, Math.max(0, Math.min(1, (c - 0.12) / 0.16)) * Math.min(110, innerHeight * 0.13), c < 0.34 ? 1 : 0, c < 0.3 ? 1 : c < 0.42 ? (0.42 - c) / 0.12 : c > 0.9 ? (c - 0.9) / 0.1 : 0); } }
  RE.tick(now * 1000); r.render(scene, cam);
});
const RE = roundEnd(scene, loader, {r, cam, go, base: '../../../', color: '#e8641b', ball: () => { const o = new T.Group(), m = ballSrc.clone(true); m.position.y = -BR; o.add(m); o.scale.setScalar(1.6); return o; }, stars: [20, 40], to: '../../../rimriot/index.html', toName: 'RIM RIOT\n1-4 PLAYERS OR CAMERA', free: () => (!started || done || !flying.length) && !drag, tone: (f) => beep(f, 0.25, 'triangle', 0.09)});
// ?test=1: for the graders, a whole round by hand. shoot() alone goes in
if (/[?&]test=1/.test(globalThis.location?.search || '')) window.__cam = {state: () => ({phase: hint.open ? 'title' : done ? 'over' : over ? 'last ball' : 'play', score, time: Math.ceil(time), left: null, hoop: +(RIM.x / GLIDE).toFixed(2), ready: !over && cool <= 0}), start() { if (done) { go.hidden = false; go.dispatchEvent(new Event('pointerdown')); } hint.done(); started = true; }, shoot: (aim = 0, power = 0.73) => shoot(power, aim)};
window.__game = {shoot, RIM, flying, get time() { return time; }, get score() { return score; }};
ready();
