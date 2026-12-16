// node severance/tests/rules.test.mjs
import { Gun, Calibrator, Fear, read, SPOTS } from '../js/gun.js';
import { Game, FLOORS, KINDS, MAG, MAX_HP, RELOAD_TIME, WINDUP, SWIPE_WINDUP, rayCapsule, pickHit, aimAt, rng } from '../js/core.js';

let pass = 0; const bad = [];
const ok = (label, cond, detail = '') => { if (cond) pass++; else bad.push(label + (detail ? ': ' + detail : '')); };

// aiming
const O = [0, 1.6, 0], fwd = [0, 0, -1];
ok('a ray through a capsule hits it', rayCapsule(O, fwd, [0, 1, -3], [0, 2, -3], 0.2) !== null);
ok('a ray past a capsule misses it', rayCapsule(O, fwd, [1, 1, -3], [1, 2, -3], 0.2) === null);
ok('a capsule behind you is not hit', rayCapsule(O, fwd, [0, 1, 3], [0, 2, 3], 0.2) === null);
ok('a sphere (a == b) works as a target', rayCapsule(O, fwd, [0.1, 1.6, -2], [0.1, 1.6, -2], 0.15) !== null);
const body = [
  { id: 1, zone: 'head', a: [0, 1.75, -3], b: [0, 1.75, -3], r: 0.14 },
  { id: 1, zone: 'torso', a: [0, 1.0, -3], b: [0, 1.55, -3], r: 0.2 },
  { id: 2, zone: 'torso', a: [0, 1.0, -6], b: [0, 1.55, -6], r: 0.2 },
];
ok('a shot at the chest hits the torso of the nearer monster', (() => { const h = pickHit([0, 1.3, 0], fwd, body); return h && h.id === 1 && h.zone === 'torso'; })());
ok('a shot between head and shoulders prefers the head', pickHit([0, 1.68, 0], fwd, body).zone === 'head');
ok('a near miss is a miss without assist', aimAt([0.3, 1.3, 0], fwd, body, 0) === null);
ok('the same near miss hits with assist', aimAt([0.3, 1.3, 0], fwd, body, 1)?.zone === 'torso');
ok('a wild shot misses even with assist', aimAt([1.6, 1.3, 0], fwd, body, 1) === null);

const fight = (specs, opt = {}) => {
  const g = new Game(Object.assign({ seed: 3 }, opt));
  g.drain();
  g.phase = 'fight'; g.phaseT = 0; g.beat = 1; g.monsters = [];
  for (const s of specs) g.spawn(s);
  return g;
};
const run = (g, secs) => { for (let t = 0; t < secs; t += 0.02) g.step(0.02); };
const fire = (g, id, zone) => { g.fireT = 0; return g.shoot(id === null ? null : { id, zone }); };

let g = fight([{ kind: 'temp', from: 'dark', after: 0.5, reach: 4 }]);
let m = g.monsters[0];
ok('a monster waits in the dark first', m.state === 'pending');
ok('it cannot be shot before it shows itself', fire(g, m.id, 'head') === 'miss');
run(g, 0.6);
ok('then it jumps out', m.state === 'coming' && g.drain().some((e) => e.type === 'jump'));
ok('one bullet in the head kills a temp', fire(g, m.id, 'head') === 'kill' && m.lost.head);
let ev = g.drain().find((e) => e.type === 'kill');
ok('and the head comes off', ev && ev.severed === 'head');
g.step(0.02);
ok('with nobody left the fight is over', g.phase === 'clear');
run(g, 1.7);
ok('and the walk goes on', g.phase === 'walk');

g = fight([{ kind: 'manager', from: 'door-l', after: 0, reach: 4 }]); run(g, 0.1); m = g.monsters[0];
ok('a bullet in the arm takes the arm off', fire(g, m.id, 'lArm') === 'hit' && m.lost.lArm);
ev = g.drain().find((e) => e.type === 'hurt');
ok('the event says which limb', ev && ev.severed === 'lArm');
fire(g, m.id, 'lArm');
ok('a second bullet there severs nothing new', g.drain().find((e) => e.type === 'hurt').severed === null);
ok('a bullet in the leg brings it to the floor', fire(g, m.id, 'rLeg') === 'hit' && m.crawling);

g = fight([{ kind: 'temp', from: 'dark', after: 0, reach: 2 }]); run(g, 2.2); m = g.monsters[0];
ok('a monster left alone reaches you and winds up', m.state === 'strike');
ok('it has not hurt you yet', g.hp === MAX_HP);
run(g, WINDUP + 0.2);
ok('after the windup it takes a heart', g.hp === MAX_HP - 1 && g.stats.bitten === 1);

g = fight([{ kind: 'temp', from: 'dark', after: 0, reach: 4 }]);
for (let i = 0; i < MAG; i++) fire(g, null);
ok('the magazine empties', g.ammo === 0);
ok('an empty gun clicks', fire(g, null) === 'dry' && g.drain().some((e) => e.type === 'dry'));
ok('reload starts', g.reload());
ok('no shooting while reloading', fire(g, null) === 'busy');
g.monsters[0].wait = 1e9;
run(g, RELOAD_TIME + 0.1);
ok('then the magazine is full', g.ammo === MAG);
ok('a full gun does not reload', !g.reload());
g = fight([{ kind: 'temp', from: 'dark', after: 99, reach: 4 }]);
g.shoot(null);
ok('the gun cannot fire faster than its gap', g.shoot(null) === 'busy');

// bosses
g = fight([{ kind: 'karl', from: 'dark', after: 0, reach: 3 }]); run(g, 3.2); m = g.boss;
ok('a boss stops at swipe range and winds up', m && m.state === 'swipe' && ['duck', 'left', 'right'].includes(m.swipe));
g.setDodge(m.swipe);
run(g, SWIPE_WINDUP + 0.1);
ok('dodging the right way costs nothing', g.hp === MAX_HP && g.stats.dodges === 1);
ok('the boss falls back and comes again', m.state === 'coming' && m.u < 0.78);
g.setDodge(null);
for (let i = 0; i < 600 && m.state !== 'swipe'; i++) g.step(0.02);
run(g, SWIPE_WINDUP + 0.1);
ok('standing still in front of a swipe costs a heart', g.hp === MAX_HP - 1);
ok('every second swipe brings help', g.monsters.length > 1);
m.hp = 3; m.state = 'coming';
ok('the last headshot drops the boss', fire(g, m.id, 'head') === 'kill');
ok('and everyone he called goes with him', g.monsters.every((x) => x.state === 'dead'));
g.beat = FLOORS[0].beats.length;
run(g, 4);
ok('after a floor boss comes the lift memo', g.phase === 'memo');
g.nextFloor();
ok('the lift goes to the next floor', g.floor === 1 && g.phase === 'walk' && g.s === 0);

g = fight([{ kind: 'temp', from: 'dark', after: 0, reach: 1 }]); g.hp = 1; run(g, 3);
ok('the last heart ends it', g.phase === 'dead' && g.drain().some((e) => e.type === 'dead'));
ok('a dead player cannot shoot', g.shoot(null) === 'no');
g.retry();
ok('retry is the same floor with full health', g.phase === 'walk' && g.floor === 0 && g.hp === MAX_HP);

g = fight([{ kind: 'temp', from: 'dark', after: 0, reach: 2 }]); g.paused = true; run(g, 5);
ok('nothing moves while paused', g.hp === MAX_HP && g.monsters[0].state === 'pending');
ok('a camera player gets more time', new Game({ ease: 1.3 }).spawn({ kind: 'temp', from: 'dark', after: 0, reach: 4 }).reach > 5);

// the whole tower, played by someone with a perfect aim
g = new Game({ seed: 9 });
const floors = [], bosses = [], scares = new Set();
let ticks = 0;
while (g.phase !== 'won' && g.phase !== 'dead' && ticks < 2e6) {
  g.step(0.02); ticks++;
  if (g.phase === 'memo') g.nextFloor();
  if (ticks % 25 === 0 && g.phase === 'fight') {
    if (g.ammo === 0) g.reload();
    const t = g.monsters.find((x) => x.state !== 'dead' && x.state !== 'pending');
    if (t) { if (t.swipe) g.setDodge(t.swipe); g.shoot({ id: t.id, zone: 'head' }); }
  }
  for (const e of g.drain()) {
    if (e.type === 'floor') floors.push(FLOORS[e.floor].number);
    if (e.type === 'kill' && e.m.boss) bosses.push(e.m.kind);
    if (e.type === 'scare') scares.add(e.kind);
  }
}
ok('the tower can be finished', g.phase === 'won', g.phase + ' on floor ' + g.floor);
ok('four boss fights, the CEO last', bosses.join() === 'karl,steve,gordon,ceo', bosses.join());
ok('every kind of scare happens', ['breath', 'door', 'blackout', 'figure', 'printer', 'whisper', 'eyes', 'fakeout'].every((k) => scares.has(k)), [...scares].join());
ok('every floor ends on its boss', FLOORS.every((f) => KINDS[f.beats.at(-1).fight[0].kind].boss));
ok('every beat is on the walk', FLOORS.every((f) => f.beats.every((b, i) => b.at < f.path.length * 4 - 3 && (!i || b.at > f.beats[i - 1].at))));
const a1 = rng(5), a2 = rng(5);
ok('the same seed deals the same game', a1() === a2() && a1() === a2());

// ---- the camera gun, fed made-up bodies ----
const bodyAt = ({ hand = [0.42, 0.45], head = [0.5, 0.25] } = {}) => {
  const p = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0 }));
  const set = (i, x, y) => { p[i] = { x, y, visibility: 0.99 }; };
  set(0, head[0], head[1]); set(11, 0.6, 0.4); set(12, 0.4, 0.4);
  set(16, hand[0], hand[1]); set(20, hand[0], hand[1]);   // the player's right hand
  set(15, 0.66, 0.85); set(19, 0.66, 0.85);               // the left hangs down
  return p;
};
const feed = (gun, frames, secs) => { let fire = null, reload = false; for (let t = 0; t < secs; t += 1 / 30) { const o = gun.update(frames(t), 1, 1 / 30); fire ||= o.fire; reload ||= o.reload; } return { fire, reload }; };
let gun = new Gun();
feed(gun, () => bodyAt(), 0.6);
ok('a raised hand gives an aim', gun.aim && gun.aim.x > 0 && gun.aim.x < 1);
let ax = gun.aim.x, ay = gun.aim.y;
feed(gun, () => bodyAt({ hand: [0.34, 0.45] }), 0.9);
ok('moving the hand to your right moves the aim right', gun.aim.x > ax + 0.08, ax + ' -> ' + gun.aim.x);
feed(gun, (t) => bodyAt({ hand: [0.34, 0.45 - t * 0.04] }), 2);
ok('raising it slowly moves the aim up', gun.aim.y < ay - 0.05);
gun = new Gun();
let res2 = feed(gun, (t) => bodyAt({ hand: [0.3, 0.5 - t * 0.04] }), 1.5);
ok('a slow raise does not fire', !res2.fire);
feed(gun, () => bodyAt({ hand: [0.3, 0.44] }), 0.8);
ay = gun.aim.y;
res2 = feed(gun, (t) => bodyAt({ hand: [0.3, 0.44 - Math.min(t, 0.15) * 0.75] }), 0.3);
ok('a quick flick up fires', !!res2.fire);
ok('the shot goes where the hand was before the flick', res2.fire && Math.abs(res2.fire.y - ay) < 0.07, res2.fire && res2.fire.y + ' vs ' + ay);
res2 = feed(gun, () => bodyAt({ hand: [0.3, 0.33] }), 0.3);
ok('one flick is one shot', !res2.fire);
feed(gun, () => bodyAt({ hand: [0.3, 0.44] }), 1);
res2 = feed(gun, (t) => bodyAt({ hand: [0.3, 0.44 - Math.min(t, 0.15) * 0.75] }), 0.3);
ok('after settling, a second flick fires again', !!res2.fire);
gun = new Gun();
feed(gun, () => bodyAt(), 0.5);
res2 = feed(gun, () => bodyAt({ hand: [0.36, 0.76] }), 0.2);
ok('a hand down for a moment is not a reload', !res2.reload);
res2 = feed(gun, () => bodyAt({ hand: [0.36, 0.76] }), 0.5);
ok('a hand kept at your side reloads', res2.reload && gun.aim === null);
res2 = feed(gun, () => bodyAt({ hand: [0.36, 0.76] }), 1);
ok('and reloads once, not forever', !res2.reload);
gun = new Gun();
feed(gun, () => bodyAt(), 0.5);
ok('standing normally is no dodge', gun.dodge === null);
feed(gun, () => bodyAt({ head: [0.5, 0.36] }), 0.2);
ok('dropping your head is a duck', gun.dodge === 'duck');
gun = new Gun(); feed(gun, () => bodyAt(), 0.5);
feed(gun, () => bodyAt({ head: [0.61, 0.25] }), 0.2);
ok('leaning to your left is left', gun.dodge === 'left');
gun = new Gun(); feed(gun, () => bodyAt(), 0.5);
feed(gun, () => bodyAt({ head: [0.39, 0.25] }), 0.2);
ok('leaning to your right is right', gun.dodge === 'right');
gun.update(null, 1, 0.6);
ok('nobody in the picture: no aim, no dodge, time lost counts', gun.lost === 0.6 && !gun.aim && !gun.dodge);
const cal = new Calibrator(0.5);
let got = null;
for (const hand of [[0.42, 0.45], [0.58, 0.25], [0.24, 0.60]]) {
  for (let t = 0; t < 1.2 && !got; t += 1 / 30) { const before = cal.i; got = cal.update(read(bodyAt({ hand }), 1, null), 1 / 30); if (cal.i > before) break; }
}
ok('three held points calibrate the gun', got && got.gx > 0.12 && got.gy > 0.12, JSON.stringify(got));
gun = new Gun(got);
feed(gun, () => bodyAt({ hand: [0.58, 0.25] }), 2);
ok('after calibration, pointing top left aims top left', gun.aim.x < 0.3 && gun.aim.y < 0.33, JSON.stringify(gun.aim));
feed(gun, () => bodyAt({ hand: [0.24, 0.60] }), 2);
ok('and bottom right aims bottom right', gun.aim.x > 0.7 && gun.aim.y > 0.67, JSON.stringify(gun.aim));
const still2 = new Calibrator(0.5);
for (let t = 0; t < 4; t += 1 / 30) still2.update(read(bodyAt(), 1, null), 1 / 30);
ok('holding one spot forever does not fill in the other two', still2.pts.length === 1);
const fear = new Fear();
ok('moving about with no scare is not a flinch', !fear.update(5, 0.1) && fear.flinches === 0);
fear.scare();
ok('a jerk right after a scare is a flinch', fear.update(3, 0.1) && fear.flinches === 1 && fear.level > 0.2);
fear.scare();
for (let i = 0; i < 30; i++) fear.update(0.4, 0.05);
ok('standing firm is not', fear.flinches === 1);

console.log(`rules: ${pass + bad.length} checks, ${bad.length} failed.`);
for (const b of bad) console.log('FAIL ' + b);
process.exit(bad.length ? 1 : 0);
