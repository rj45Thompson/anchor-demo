// node severance/tests/rules.test.mjs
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
ok('every kind of scare happens', ['breath', 'door', 'blackout', 'figure', 'printer', 'whisper'].every((k) => scares.has(k)), [...scares].join());
ok('every floor ends on its boss', FLOORS.every((f) => KINDS[f.beats.at(-1).fight[0].kind].boss));
ok('every beat is on the walk', FLOORS.every((f) => f.beats.every((b, i) => b.at < f.path.length * 4 - 3 && (!i || b.at > f.beats[i - 1].at))));
const a1 = rng(5), a2 = rng(5);
ok('the same seed deals the same game', a1() === a2() && a1() === a2());

console.log(`rules: ${pass + bad.length} checks, ${bad.length} failed.`);
for (const b of bad) console.log('FAIL ' + b);
process.exit(bad.length ? 1 : 0);
