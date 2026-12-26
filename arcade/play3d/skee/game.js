// Skee ball. A glowing ring beside the middle pays extra; after every ball it is somewhere else. Flick the ball up the lane: how hard decides how high it lands on the target, how straight decides how near the middle. Nine balls.
import {T, model, stage, button, beep, jingle, say, best, ready, loop, loader, clip} from '../common.js'; import {intro} from '../../../gameui/intro.js'; import {roundEnd} from '../../../gameui/roundend.js';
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
// the glowing ring: places in radii of the target, all in easy reach of a swipe. It moves only when the ball has come to rest, and stands there before the next throw
const BONUS = 90, BR = 0.3, SPOTS = [[-0.56, 0.24], [0.56, 0.24], [0, 0.6], [-0.5, -0.34], [0.5, -0.34]]; let spot = 2, glowT = 0, told = false;
const glow = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.translate(128, 128); g.lineJoin = 'round'; g.beginPath(); g.arc(0, 0, 84, 0, 7); g.fillStyle = 'rgba(0,240,255,.34)'; g.fill(); g.strokeStyle = '#12063a'; g.lineWidth = 42; g.stroke(); g.shadowColor = '#00f0ff'; g.shadowBlur = 24; g.strokeStyle = '#00dcff'; g.lineWidth = 28; g.stroke(); g.stroke(); g.shadowBlur = 0; g.strokeStyle = '#f2ffff'; g.lineWidth = 11; g.beginPath(); g.arc(0, 0, 84, 0, 7); g.stroke(); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false})); m.renderOrder = 8; scene.add(m); return m; })(), gold = clip('arcade/sfx/gold-2.mp3');
const newSpot = () => { let k; do k = Math.floor(Math.random() * SPOTS.length); while (k === spot); spot = k; glowT = 0; }, inRing = () => Math.hypot(shot.land.x / C.R - SPOTS[spot][0], (shot.land.y - C.y) / C.R - SPOTS[spot][1]) <= BR;
const ball = new T.Group(); const bm = ballSrc; bm.position.y = -0.07; ball.add(bm); scene.add(ball);
ball.traverse((n) => { if (n.isMesh) n.castShadow = true; });
const aimLine = new T.Mesh(new T.PlaneGeometry(0.035, 1.4), new T.MeshBasicMaterial({color: 0x22e4ff, transparent: true, opacity: 0.55, depthWrite: false}));
aimLine.geometry.translate(0, 0.7, 0); aimLine.rotation.order = 'YXZ'; aimLine.rotation.x = -Math.PI / 2; scene.add(aimLine);
const pc = document.createElement('canvas'); pc.width = 256; pc.height = 128;
const pop = new T.Sprite(new T.SpriteMaterial({map: new T.CanvasTexture(pc), depthTest: false, transparent: true})); pop.scale.set(0.9, 0.45, 1); pop.visible = false; pop.renderOrder = 9; scene.add(pop);
const $ = (s) => document.querySelector(s);
const hint = intro(scene, {name: 'SKEE BALL', line: 'SWIPE UP TO ROLL!', best: best('skee', 0), to: '../../../ringroll/index.html', toName: 'RING ROLL\n1-4 PLAYERS OR CAMERA', board: { face: '#2a1248', edge: '#e0308f', ink: '#ffe36a', shade: '#a3155f', bulbs: true }}), tA = new T.Vector3(0, C.y + C.R * 1.7, BZ), tB = new T.Vector3(0, LANE, Z0), tC = new T.Vector3(0, LANE + 0.06, 1.12);
let state = 'aim', t = 0, balls = 9, score = 0, aim = 0, power = 0, shot = null, popT = 0;
const go = button('#go', () => { if (go.hidden) return; go.hidden = true; RE.close(); balls = 9; score = 0; state = 'aim'; newSpot(); $('#say').classList.remove('on'); $('#score').textContent = '0'; $('#balls').textContent = '9'; }, 'Enter');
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
  const extra = pts > 0 && inRing(); if (extra) pts += BONUS;
  score += pts; $('#score').textContent = score;
  const g = pc.getContext('2d'); g.clearRect(0, 0, 256, 128); g.font = '900 ' + (pts ? 96 : 60) + 'px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = pts >= 50 ? '#ff2fb3' : '#22e4ff'; g.shadowBlur = 24; g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#1a0b33'; g.strokeText(pts ? '+' + pts : 'MISS', 128, 66, 230); g.shadowBlur = 0; g.fillStyle = extra ? '#7dfaff' : '#fff'; g.fillText(pts ? '+' + pts : 'MISS', 128, 66, 230);
  pop.material.map.needsUpdate = true; pop.visible = true; popT = 0;
  if (extra) { told = true; gold(0.7); jingle(); say('GLOWING RING! +' + BONUS); glowT = -1; } else if (pts === 100) { jingle(); say('BULLSEYE!'); } else if (pts) { beep(500 + pts * 8, 0.2, 'triangle', 0.08); beep(700 + pts * 8, 0.25, 'triangle', 0.07, 0.1); } else beep(140, 0.3, 'sawtooth', 0.05, 0, -60);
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
      if (balls <= 0) { state = 'over'; const was = best('skee', 0), b = best('skee', score); say(score > was ? 'NEW BEST: ' + score : score + ' POINTS  (best ' + b + ')', 0); RE.open(score, b, score > was); jingle(); setTimeout(() => { go.hidden = false; }, 1500); }
      else { state = 'aim'; newSpot(); if (!told) { told = true; say('HIT THE GLOWING RING: +' + BONUS, 2200); } }
    }
  }
  glowT += dt; { const [x, y] = SPOTS[spot], e = Math.min(1, Math.max(0, glowT) / 0.3), s = BR * C.R * 2 * 256 / 168 * (glowT < 0 ? 1.5 + glowT * 0.4 : (1.6 - 0.6 * e) * (1 + 0.07 * Math.sin(now * 7))); glow.visible = state !== 'over'; glow.position.set(x * C.R, C.y + y * C.R, BZ + 0.1); glow.scale.set(s, s, 1); glow.material.opacity = glowT < 0 ? 1 : e * (0.86 + 0.14 * Math.sin(now * 7)); }
  if (pop.visible) { popT += dt; pop.position.set(shot.land.x, shot.land.y + 0.14 + popT * 0.2, BZ + 0.3); pop.material.opacity = Math.max(0, 1 - popT / 1.4); if (popT > 1.4) pop.visible = false; }
  const up = Math.max(0, Math.min(1, (1.3 - cam.aspect) / 0.8)), follow = state === 'fly' || state === 'land' ? 0.35 : 0;
  if (RE.on) { cam.clearViewOffset(); viewKey = ''; } else frameView(up); camZ += ((Z0 + 1.25 + 0.55 * up - follow) - camZ) * Math.min(1, dt * 3);
  cam.position.set(0, 1.55 + 0.45 * up, camZ); cam.lookAt(0, 0.82 - 0.2 * up, -0.55);
  if (hint.frame(cam, tA, tB, now * 1000, viewDy)) { if (drag || charging) hint.hide(); else {   // the title: a ball rolls up into the middle ring, a finger pushes it. Your own finger stops it
    const u = (now / 2.6) % 1, s = (u - 0.13) * 2.6, z0 = 1.07, b = ball.position; aimLine.visible = false; ball.visible = s < 1.9 || u > 0.92; b.set(0, LANE + 0.075, z0); if (s > 0 && s < 0.7) b.z = z0 + (Z1 - z0) * s / 0.7; else if (s >= 0.7 && u < 0.92) { const v = Math.min(1, (s - 0.7) / 0.5); b.set(0, LANE + 0.075 + (C.y - LANE - 0.075) * v + Math.sin(v * Math.PI) * 0.38 - Math.max(0, s - 1.25) ** 2 * 3, Z1 + (BZ + 0.09 - Z1) * v); } ball.rotation.x = -s * 14;
    hint.hand(cam, tC, Math.max(0, Math.min(1, (u - 0.12) / 0.16)) * Math.min(64, innerHeight * 0.075), u < 0.34 ? 1 : 0, u < 0.3 ? 1 : u < 0.42 ? (0.42 - u) / 0.12 : u > 0.9 ? (u - 0.9) / 0.1 : 0); } } else ball.visible = state !== 'over';
  RE.tick(now * 1000); r.render(scene, cam);
});
let camZ = Z0 + 1.25, viewKey = '', viewDy = 0;
// the whole ball and about a thumb's width under it stay in the picture: sideways the lens is a little wider, then the picture moves up as far as the ball needs
function frameView(up) {
  const W = innerWidth, H = innerHeight, k = W + 'x' + H + ':' + cam.aspect; if (k === viewKey) return; viewKey = k;
  cam.clearViewOffset(); cam.fov = 42 + 7 * (1 - up); cam.updateProjectionMatrix();
  cam.position.set(0, 1.55 + 0.45 * up, Z0 + 1.25 + 0.55 * up); cam.lookAt(0, 0.82 - 0.2 * up, -0.55); cam.updateMatrixWorld();
  const y = (1 - new T.Vector3(0, LANE, Z0 + 0.04).project(cam).y) / 2 * H, dy = viewDy = Math.max(0, Math.round(y - (H - 58))); if (dy) cam.setViewOffset(W, H, 0, dy, W, H);
}
const RE = roundEnd(scene, loader, {r, cam, go, base: '../../../', color: '#e0308f', ball: () => { const o = new T.Group(), m = ballSrc.clone(true); m.position.y = -0.07; o.add(m); o.scale.setScalar(1.9); return o; }, stars: [400, 800], to: '../../../ringroll/index.html', toName: 'RING ROLL\n1-4 PLAYERS OR CAMERA', wide: 0.76, free: () => (state === 'aim' || state === 'over') && !drag, tone: (f) => beep(f, 0.25, 'triangle', 0.09)});
// ?test=1: for the graders, a whole round by hand. roll() alone lands about the middle
if (/[?&]test=1/.test(globalThis.location?.search || '')) window.__cam = {state: () => ({phase: hint.open ? 'title' : state === 'aim' || state === 'over' ? state : 'rolling', score, time: null, left: balls, ring: {aim: +(SPOTS[spot][0] / 2.4).toFixed(3), power: +(0.72 + SPOTS[spot][1] / 4.2).toFixed(3)}, ready: state === 'aim'}), start() { if (state === 'over') { go.hidden = false; go.dispatchEvent(new Event('pointerdown')); } hint.done(); }, roll: (aim = 0, power = 0.72) => roll(power, aim)};
window.__game = {roll, spots: SPOTS, get spot() { return spot; }, last: null, get state() { return state; }, get score() { return score; }, LANE, BZ, C};
ready();
