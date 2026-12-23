// Arcade hoops. Flick the ball at the rim: the length of the drag is the power, its slant the aim. 45 seconds from your first shot; baskets count 3 in the last ten.
import {T, model, stage, button, beep, jingle, say, best, ready, loop} from '../common.js';
import {inHall} from '../arcadehall.js';
const {r, scene, cam} = stage({fov: 44});
const H = 3;
const [cab, ballSrc] = await Promise.all([model('hoops-cabinet', H, {h: true}), model('basketball', 0.21)]);
scene.add(cab);
cab.traverse((n) => { if (n.isMesh) { n.receiveShadow = true; n.material.side = T.DoubleSide; } });
const RIM = new T.Vector3(0, 2.268, -0.276), RR = 0.24, TUBE = 0.022, BR = 0.105, BOARD = {z: -0.585, y0: 2.12, y1: 2.86, hw: 0.58}, G = 9.8;
const START = new T.Vector3(0, 1.35, 1.55);
const mk = () => { const o = new T.Group(), m = ballSrc.clone(true); m.position.y = -BR; o.add(m); o.traverse((n) => { if (n.isMesh) n.castShadow = true; }); scene.add(o); return o; };
const ready_ = mk(); const flying = [];
const aimLine = new T.Mesh(new T.PlaneGeometry(0.03, 0.9), new T.MeshBasicMaterial({color: 0x22e4ff, transparent: true, opacity: 0.6, depthWrite: false, side: T.DoubleSide}));
aimLine.geometry.translate(0, 0.45, 0); scene.add(aimLine);
const $ = (s) => document.querySelector(s);
let time = 45, score = 0, streak = 0, started = false, over = false, cool = 0, aim = 0, power = 0;
const go = button('#go', () => { go.hidden = true; time = 45; score = 0; streak = 0; started = false; over = false; $('#score').textContent = '0'; document.querySelector('#say').classList.remove('on'); });
function shoot(p, a) {
  if (over || cool > 0) return;
  started = true; cool = 0.55;
  p = Math.max(0.1, Math.min(1.4, p)); if (Math.abs(p - 0.73) < 0.06) p = 0.73 + (p - 0.73) * 0.25;   // a near-perfect flick is helped home
  a = Math.max(-1, Math.min(1, a)); if (Math.abs(a) < 0.08) a *= 0.3;
  const v = 5.39 * (0.6 + 0.55 * p), th = 58 * Math.PI / 180;
  flying.push({o: mk(), p: START.clone(), v: new T.Vector3(a * 1.5, v * Math.sin(th), -v * Math.cos(th)), t: 0, scored: false});
  beep(300, 0.1, 'sine', 0.04, 0, 200);
}
function basket(b) {
  b.scored = true; streak++; score += time <= 10 ? 3 : 2; $('#score').textContent = score;
  beep(660, 0.14, 'triangle', 0.09); beep(990, 0.22, 'triangle', 0.08, 0.1);
  say(streak >= 5 ? 'ON FIRE!' : streak >= 3 ? streak + ' IN A ROW' : b.rim ? 'IN!' : 'SWISH!', 900);
}
function physics(b, dt) {
  b.t += dt; b.v.y -= G * dt;
  const y0 = b.p.y; b.p.addScaledVector(b.v, dt);
  // the backboard
  if (b.p.z < BOARD.z + BR && b.v.z < 0 && b.p.y > 0.3 && Math.abs(b.p.x) < BOARD.hw) { b.p.z = BOARD.z + BR; b.v.z *= -0.52; b.v.x *= 0.85; b.rim = true; beep(180, 0.08, 'square', 0.04); }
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
let drag = null;
addEventListener('pointerdown', (e) => { if (e.target.id !== 'c' || drag) return; drag = {id: e.pointerId, x: e.clientX, y: e.clientY}; });
addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.id) return; const dy = drag.y - e.clientY; power = Math.max(0, dy / (innerHeight * (innerHeight > innerWidth ? 0.28 : 0.5))); aim = dy > 12 ? (e.clientX - drag.x) / dy : 0; });
const lift = (e) => { if (!drag || e.pointerId !== drag.id) return; if (e.type === 'pointerup' && power > 0.15) shoot(power, aim); drag = null; power = 0; aim = 0; };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
const keys = {}; let charging = false, keyAim = 0;
addEventListener('keydown', (e) => { keys[e.code] = 1; if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) { charging = true; power = 0; } } });
addEventListener('keyup', (e) => { delete keys[e.code]; if (e.code === 'Space' && charging) { charging = false; shoot(power, keyAim); power = 0; } });
const HALL = await inHall(scene, cab);
loop((dt, now) => { HALL?.tick(now);
  keyAim = Math.max(-1, Math.min(1, keyAim + ((keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0)) * dt * 0.5));
  if (charging) power = Math.min(1.4, power + dt * 0.6);
  cool -= dt;
  if (started && !over) {
    time -= dt;
    if (time <= 0) { time = 0; over = true; const b = best('hoops', score); say(score >= b ? 'NEW BEST: ' + score : score + ' POINTS  (best ' + b + ')', 0); jingle(); setTimeout(() => { go.hidden = false; }, 1500); }
  }
  $('#time').textContent = Math.ceil(time);
  for (let i = flying.length - 1; i >= 0; i--) { const b = flying[i]; let alive = true; for (let k = 0; k < 4 && alive; k++) alive = physics(b, dt / 4); if (!alive) { if (!b.scored) streak = 0; scene.remove(b.o); flying.splice(i, 1); } }
  ready_.visible = !over && cool <= 0; ready_.position.copy(START);
  const a = drag ? aim : keyAim, show = ready_.visible && (drag || charging || Math.abs(keyAim) > 0.02);
  aimLine.visible = show; aimLine.position.set(START.x, START.y + 0.12, START.z); aimLine.rotation.z = -a * 0.45; aimLine.scale.y = 0.3 + Math.min(1.4, power);
  aimLine.material.color.set(Math.abs(power - 0.73) < 0.07 ? 0x7dff4d : power > 0.8 ? 0xff3b6b : 0x22e4ff);
  const up = Math.max(0, Math.min(1, (1.3 - cam.aspect) / 0.8));
  cam.position.set(0, 2.15 + 0.25 * up, 3.15 + 1.5 * up); cam.lookAt(0, 1.95 - 0.1 * up, -0.3);
  r.render(scene, cam);
});
window.__game = {shoot, get score() { return score; }};
ready(); say('FLICK TO SHOOT', 2000);
