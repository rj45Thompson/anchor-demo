// D-Day's rules, no browser:  node dday/dday.test.mjs
import {newBattle, stepBattle, strike, clockOf, WAVES, ENEMY, STATIONS, ORDER, GUN, D2R, clampAim, slew, dirOf, newGun, stepGun, formation, escorts, wrap} from './js/rules.js';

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

// ---- the fighters
let B = newBattle();
let ev = [];
for (let t = 0; t < 11.5; t += 1 / 60) ev.push(...stepBattle(B, 1 / 60));
check(!B.enemies.length && !ev.length, 'the first seconds are quiet');
for (let t = 0; t < 1; t += 1 / 60) ev.push(...stepBattle(B, 1 / 60));
check(B.enemies.length === WAVES[0].n && ev[0]?.type === 'wave', 'the first wave arrives with its call');
check(B.enemies.every((e) => Math.hypot(...e.p) > 1500 && e.p[2] < 0 && e.p[1] > 0), 'it comes from twelve o\'clock high, a long way out');
let fired = false, passed = false;
for (let t = 0; t < 30; t += 1 / 60) { for (const e of stepBattle(B, 1 / 60)) if (e.type === 'pass') passed = true; fired ||= B.enemies.some((e) => e.firing); }
check(fired && B.damage > 0, 'they open fire on the way in and the ship takes damage');
check(passed, 'they break off past the ship');
check(B.damage < 60, `one wave left alone does not finish the ship (${B.damage.toFixed(0)})`);

B = newBattle(); B.t = WAVES[0].t - 0.001; stepBattle(B, 0.01);
let e0 = B.enemies[0]; e0.p = [0, 0, -500];
for (const o of B.enemies.slice(1)) o.p = [9000, 9000, 9000];
check(strike(B, [0, 40, -490], [0, 40, -510]) === null, 'a round that passes wide is a miss');
check(strike(B, [0, 0, -450], [0, 0, -550])?.id === e0.id, 'a round that crosses him in one frame is a hit');
let r = null;
for (let i = 1; i < ENEMY.hp.bf109; i++) r = strike(B, [0, 0, -450], [0, 0, -550]);
check(r?.kill && B.kills === 1 && e0.state === 'down', 'enough hits bring him down');
check(strike(B, [0, 0, -450], [0, 0, -550]) === null, 'a falling fighter soaks up no more rounds');
ev = [];
for (let t = 0; t < ENEMY.fall + 0.5; t += 1 / 60) ev.push(...stepBattle(B, 1 / 60));
check(ev.some((x) => x.type === 'boom') && !B.enemies.includes(e0), 'he falls, explodes and is gone');

B = newBattle();
for (let t = 0; t < 420; t += 1 / 30) stepBattle(B, 1 / 30);
check(B.wave === WAVES.length && B.enemies.length === 0, 'every wave comes and the sky clears in the end');
check(clockOf([0, 0, -100]) === "twelve o'clock" && clockOf([100, 60, 0]) === "three o'clock high" && clockOf([0, -80, 100]) === "six o'clock low" && clockOf([-100, 0, 0]) === "nine o'clock", 'positions are called by the clock');

process.exit(bad ? 1 : 0);
