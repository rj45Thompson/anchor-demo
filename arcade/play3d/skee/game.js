// Skee ball. Flick the ball up the lane: how hard decides how high it lands on the target, how straight decides how near the middle. Nine balls.
import {T, model, stage, button, beep, jingle, say, best, ready, loop} from '../common.js'; import {intro} from '../../../gameui/intro.js';
import {inHall} from '../arcadehall.js';
const {r, scene, cam} = stage({fov: 42});
const L = 3.4;
const [cab, ballSrc] = await Promise.all([model('skee-cabinet', L), model('skee-ball', 0.14)]);
scene.add(cab); cab.updateMatrixWorld(true);
cab.traverse((n) => { if (n.isMesh) { n.receiveShadow = true; n.material.side = T.DoubleSide; } });
const ray = new T.Raycaster(), hit = (o, d) => { ray.set(o, d); return ray.intersectObject(cab, true)[0]?.point; };
const LANE = hit(new T.Vector3(0.12, 3, 0.6), new T.Vector3(0, -1, 0))?.y ?? 0.64;
const C = {y: 0.33 * L, R: 0.098 * L};
const BZ = hit(new T.Vector3(0.6 * C.R, C.y + 0.02, 3), new T.Vector3(0, 0, -1))?.z ?? -1.2;
const Z0 = 1.38, Z1 = BZ + 0.75;   // where the ball waits; where the lane kicks it up
const RINGS = [[0.24, 100], [0.45, 50], [0.66, 40], [0.88, 30], [1.12, 20], [1.6, 10]];
const ball = new T.Group(); const bm = ballSrc; bm.position.y = -0.07; ball.add(bm); scene.add(ball);
ball.traverse((n) => { if (n.isMesh) n.castShadow = true; });
const aimLine = new T.Mesh(new T.PlaneGeometry(0.035, 1.4), new T.MeshBasicMaterial({color: 0x22e4ff, transparent: true, opacity: 0.55, depthWrite: false}));
aimLine.geometry.translate(0, 0.7, 0); aimLine.rotation.order = 'YXZ'; aimLine.rotation.x = -Math.PI / 2; scene.add(aimLine);
const pc = document.createElement('canvas'); pc.width = 256; pc.height = 128;
const pop = new T.Sprite(new T.SpriteMaterial({map: new T.CanvasTexture(pc), depthTest: false, transparent: true})); pop.scale.set(0.9, 0.45, 1); pop.visible = false; pop.renderOrder = 9; scene.add(pop);
const $ = (s) => document.querySelector(s);
const hint = intro(scene, {name: 'SKEE BALL', line: 'SWIPE UP TO ROLL!', best: best('skee', 0), to: '../../../ringroll/index.html', toName: 'RING ROLL\n1-4 PLAYERS OR CAMERA', board: { face: '#2a1248', edge: '#e0308f', ink: '#ffe36a', shade: '#a3155f', bulbs: true }}), tA = new T.Vector3(0, C.y + C.R * 1.7, BZ), tB = new T.Vector3(0, LANE, Z0), tC = new T.Vector3(0, LANE + 0.06, 1.12);
let state = 'aim', t = 0, balls = 9, score = 0, aim = 0, power = 0, shot = null, popT = 0;
const go = button('#go', () => { if (go.hidden) return; go.hidden = true; balls = 9; score = 0; state = 'aim'; $('#score').textContent = '0'; $('#balls').textContent = '9'; }, 'Enter');
function roll(p, a) {
  if (state !== 'aim') return;
  p = Math.max(0.05, Math.min(1.25, p)); a = Math.max(-1, Math.min(1, a));
  // the landing point on the target: power climbs it, aim moves it across
  shot = {p, a, x1: a * 0.42, land: new T.Vector3(a * C.R * 2.4 + (Math.random() - 0.5) * 0.04, C.y + (p - 0.72) * C.R * 4.2 + (Math.random() - 0.5) * 0.04, BZ + 0.09), rollT: 1.55 - 0.75 * Math.min(1, p)};
  state = 'roll'; t = 0; hint.done(); beep(90, 0.7, 'sawtooth', 0.03, 0, 90);
}
function scoreIt() {
  const d = Math.hypot(shot.land.x, shot.land.y - C.y) / C.R;
  let pts = 0; if (shot.p > 0.3 && shot.p < 1.2) { for (const [rr, v] of RINGS) if (d <= rr) { pts = v; break; } }
  score += pts; $('#score').textContent = score;
  const g = pc.getContext('2d'); g.clearRect(0, 0, 256, 128); g.font = '900 ' + (pts ? 96 : 60) + 'px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = pts >= 50 ? '#ff2fb3' : '#22e4ff'; g.shadowBlur = 24; g.fillStyle = '#fff'; g.fillText(pts ? '+' + pts : 'MISS', 128, 66, 250);
  pop.material.map.needsUpdate = true; pop.visible = true; popT = 0;
  if (pts === 100) { jingle(); say('BULLSEYE!'); } else if (pts) { beep(500 + pts * 8, 0.2, 'triangle', 0.08); beep(700 + pts * 8, 0.25, 'triangle', 0.07, 0.1); } else beep(140, 0.3, 'sawtooth', 0.05, 0, -60);
  window.__game.last = pts;
}
// drag up and let go; the length of the drag is the power, its slant the aim
let drag = null;
addEventListener('pointerdown', (e) => { if (e.target.id !== 'c' || state !== 'aim') return; drag = {id: e.pointerId, x: e.clientX, y: e.clientY}; });
addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.id) return; const dy = drag.y - e.clientY; power = Math.max(0, dy / (innerHeight * 0.5)); aim = dy > 12 ? (e.clientX - drag.x) / dy * 1.15 : 0; });
const lift = (e) => { if (!drag || e.pointerId !== drag.id) return; if (e.type === 'pointerup' && power > 0.15) roll(power, aim); drag = null; power = 0; aim = 0; };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
const keys = {}; let charging = false, keyAim = 0;
addEventListener('keydown', (e) => { keys[e.code] = 1; if (e.code === 'Space') { e.preventDefault(); if (!e.repeat && state === 'aim') { charging = true; power = 0; } } });
addEventListener('keyup', (e) => { delete keys[e.code]; if (e.code === 'Space' && charging) { charging = false; roll(power, keyAim); power = 0; } });
const HALL = await inHall(scene, cab);
if (HALL) { const l = new T.PointLight(0xffe0b8, 7, 4, 1.6); l.position.set(0, 2.0, 0.1); scene.add(l); HALL.dim(1.7); }   // more light on the player's own machine, and the hall round it up a little
loop((dt, now) => { dt = Math.max(0, dt);   // the first frame can be dated before the loading work: never step back in time
  HALL?.tick(now);
  keyAim = Math.max(-1, Math.min(1, keyAim + ((keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0)) * dt * 0.8));
  if (charging) power = Math.min(1.25, power + dt * 0.75);
  if (state === 'aim') {
    ball.position.set(0, LANE + 0.075, Z0);
    const a = drag ? aim : keyAim;
    aimLine.visible = true; aimLine.position.set(0, LANE + 0.012, Z0); aimLine.rotation.y = -a * 0.22; aimLine.scale.y = 0.35 + Math.min(1.25, power) * 1.4;
    aimLine.material.color.set(power > 1.05 ? 0xff3b6b : power > 0.6 ? 0x7dff4d : 0x22e4ff);
  } else aimLine.visible = false;
  if (state === 'roll') {
    t += dt; const u = Math.min(1, t / shot.rollT), e = u * (1.35 - 0.35 * u);
    ball.position.set(shot.x1 * e, LANE + 0.075, Z0 + (Z1 - Z0) * e); ball.rotation.x -= dt * 16;
    if (u >= 1) { if (shot.p < 0.3) { state = 'land'; t = 0; shot.land.copy(ball.position); scoreIt(); } else { state = 'fly'; t = 0; shot.from = ball.position.clone(); beep(260, 0.12, 'square', 0.04); } }
  } else if (state === 'fly') {
    t += dt; const u = Math.min(1, t / 0.55);
    ball.position.lerpVectors(shot.from, shot.land, u); ball.position.y += Math.sin(u * Math.PI) * 0.38; ball.rotation.x -= dt * 9;
    if (u >= 1) { state = 'land'; t = 0; scoreIt(); }
  } else if (state === 'land') {
    t += dt; ball.position.y -= dt * t * 2.2; ball.position.z -= dt * 0.12;
    if (t > 1.1) {
      balls--; $('#balls').textContent = balls; aim = 0;
      if (balls <= 0) { state = 'over'; const was = best('skee', 0), b = best('skee', score); say(score > was ? 'NEW BEST: ' + score : score + ' POINTS  (best ' + b + ')', 0); jingle(); setTimeout(() => { go.hidden = false; document.querySelector('#say').classList.remove('on'); }, 2600); }
      else state = 'aim';
    }
  }
  if (pop.visible) { popT += dt; pop.position.set(shot.land.x, shot.land.y + 0.35 + popT * 0.35, BZ + 0.3); pop.material.opacity = Math.max(0, 1 - popT / 1.4); if (popT > 1.4) pop.visible = false; }
  const up = Math.max(0, Math.min(1, (1.3 - cam.aspect) / 0.8)), follow = state === 'fly' || state === 'land' ? 0.35 : 0;
  frameView(up); camZ += ((Z0 + 1.25 + 0.55 * up - follow) - camZ) * Math.min(1, dt * 3);
  cam.position.set(0, 1.55 + 0.45 * up, camZ); cam.lookAt(0, 0.82 - 0.2 * up, -0.55);
  if (hint.frame(cam, tA, tB, now * 1000, viewDy)) { if (drag || charging) hint.hide(); else {   // the title: a ball rolls up into the middle ring, a finger pushes it. Your own finger stops it
    const u = (now / 2.6) % 1, s = (u - 0.13) * 2.6, z0 = 1.07, b = ball.position; aimLine.visible = false; ball.visible = s < 1.9 || u > 0.92; b.set(0, LANE + 0.075, z0); if (s > 0 && s < 0.7) b.z = z0 + (Z1 - z0) * s / 0.7; else if (s >= 0.7 && u < 0.92) { const v = Math.min(1, (s - 0.7) / 0.5); b.set(0, LANE + 0.075 + (C.y - LANE - 0.075) * v + Math.sin(v * Math.PI) * 0.38 - Math.max(0, s - 1.25) ** 2 * 3, Z1 + (BZ + 0.09 - Z1) * v); } ball.rotation.x = -s * 14;
    hint.hand(cam, tC, Math.max(0, Math.min(1, (u - 0.12) / 0.16)) * Math.min(64, innerHeight * 0.075), u < 0.34 ? 1 : 0, u < 0.3 ? 1 : u < 0.42 ? (0.42 - u) / 0.12 : u > 0.9 ? (u - 0.9) / 0.1 : 0); } } else ball.visible = true;
  r.render(scene, cam);
});
let camZ = Z0 + 1.25, viewKey = '', viewDy = 0;
// the whole ball and about a thumb's width under it stay in the picture: sideways the lens is a little wider, then the picture moves up as far as the ball needs
function frameView(up) {
  const W = innerWidth, H = innerHeight, k = W + 'x' + H + ':' + cam.aspect; if (k === viewKey) return; viewKey = k;
  cam.clearViewOffset(); cam.fov = 42 + 7 * (1 - up); cam.updateProjectionMatrix();
  cam.position.set(0, 1.55 + 0.45 * up, Z0 + 1.25 + 0.55 * up); cam.lookAt(0, 0.82 - 0.2 * up, -0.55); cam.updateMatrixWorld();
  const y = (1 - new T.Vector3(0, LANE, Z0 + 0.04).project(cam).y) / 2 * H, dy = viewDy = Math.max(0, Math.round(y - (H - 58))); if (dy) cam.setViewOffset(W, H, 0, dy, W, H);
}
window.__game = {roll, last: null, get state() { return state; }, get score() { return score; }, LANE, BZ, C};
ready();
