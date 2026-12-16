// D-Day's rules, no browser:  node dday/dday.test.mjs
import {STATIONS, ORDER, GUN, D2R, clampAim, slew, dirOf, newGun, stepGun, formation, escorts, wrap} from './js/rules.js';

let bad = 0;
const check = (c, what) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + what); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

check(ORDER.join() === 'ball,top,tail', 'three positions: ball, top, tail');
check(near(dirOf(0, 0)[2], -1) && near(dirOf(Math.PI / 2, 0)[0], 1) && near(dirOf(0, Math.PI / 2)[1], 1), 'az 0 is the nose, +90 starboard, el 90 straight up');
check(near(clampAim(STATIONS.ball, 0, 1).el, 4 * D2R), 'the ball cannot look up into its own fuselage');
check(near(clampAim(STATIONS.top, 0, -1).el, -3 * D2R), 'the top turret cannot look down into its own roof');
for (const az of [-3, -1, 0, 1, 3]) check(near(clampAim(STATIONS.ball, az, -0.5).az, az), `the ball turns all the way round (${az})`);
check(near(Math.abs(wrap(clampAim(STATIONS.tail, 0.2, 0).az)), 118 * D2R), 'the tail guns stop at the edge of their cone');
check(near(Math.abs(clampAim(STATIONS.tail, Math.PI, 0).az), Math.PI), 'the tail guns point straight back');
for (const id of ORDER) { const [az, el] = STATIONS[id].home, c = clampAim(STATIONS[id], az, el); check(near(wrap(c.az - az), 0) && near(c.el, el), `${id}: its home aim is reachable`); }

let a = {az: 0, el: 0};
let b = slew(a, {az: 3, el: 0}, 2, 0.05);
check(b.az > 0 && b.az <= 0.1 + 1e-9, 'the motor limits how fast the mount turns');
check(slew({az: 3.1, el: 0}, {az: -3.1, el: 0}, 2, 0.01).az > 3.1, 'it turns the short way across dead astern');
for (let i = 0; i < 400; i++) a = slew(a, {az: 1.2, el: 0.4}, 2, 1 / 60);
check(near(a.az, 1.2, 1e-3) && near(a.el, 0.4, 1e-3), 'it arrives on the wanted aim');

for (const fps of [30, 60, 144]) {
  const g = newGun(1000);
  let t = 0;
  while (!g.locked && t < 30) { stepGun(g, true, 1 / fps); t += 1 / fps; }
  check(g.locked && t > 6 && t < 8, `${fps} fps: a held trigger overheats in about 7 s (${t.toFixed(1)})`);
  check(stepGun(g, true, 1 / fps) === 0, `${fps} fps: hot barrels do not fire`);
  t = 0;
  while (g.locked && t < 30) { stepGun(g, false, 1 / fps); t += 1 / fps; }
  check(t > 2 && t < 3, `${fps} fps: they cool enough to fire again in about 2.5 s (${t.toFixed(1)})`);
}
let g = newGun(10), n = 0;
for (let i = 0; i < 300; i++) n += stepGun(g, true, 1 / 60);
check(n === 5 && g.ammo === 0, 'ten rounds are five pairs, then the mount is empty');
g = newGun(1000);
for (let i = 0; i < 120; i++) stepGun(g, false, 1 / 60);
check(g.ammo === 1000 && g.heat === 0, 'no trigger, no rounds, no heat');

const F = formation(), E = escorts(), kinds = new Set([...F, ...E].map((x) => x.kind));
for (const k of ['b17', 'b24', 'p51', 'p47', 'p38', 'spitfire']) check(kinds.has(k), `the sky has a ${k}`);
check(F.every((f) => Math.hypot(f.x, f.y, f.z) > 40), 'no bomber in the box sits on top of ours');
check(F.every((f, i) => F.every((o, j) => i === j || Math.hypot(f.x - o.x, f.y - o.y, f.z - o.z) > 36)), 'no two bombers share airspace');
check(GUN.rate > 0 && GUN.speed > 500, 'the guns are set');

process.exit(bad ? 1 : 0);
