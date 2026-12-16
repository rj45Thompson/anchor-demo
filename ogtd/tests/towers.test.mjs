// TWR-07: one scripted scene per tower family (ABL-01..44): known dummies, assert what the family does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../rules/sim.js';
import { TOWERS } from '../rules/data.js';
import { ELS } from '../rules/elements.js';

const run = (g, secs) => { for (let i = 0; i < Math.round(secs * S.HZ); i++) S.step(g); return g; };
function scene(type, spots = [[800, 1000]], hp = 1e9) {
  const g = S.newGame({ seed: 9 }); g.phase = 'idle'; g.gold = 0;
  const t = S.makeTower(g, type, 0, 0); t.x = 500; t.y = 1000; t.busy = 0; g.towers.push(t);
  const c = spots.map(([x, y]) => add(g, x, y, hp));
  return { g, t, c, d: S.TOWER[type] };
}
function add(g, x, y, hp = 1e9, extra = {}) {
  const c = S.spawnCreep(g, { wave: 99, armor: 'composite', hp, ...extra });
  c.stunUntil = 1e9; c.x = x; c.y = y; return c;
}
const lost = (c) => c.max - c.hp;
const once = (s) => { S.step(s.g); s.t.cool = 1e9; return s; };       // one attack, then hold fire
const land = (s) => { once(s); for (let i = 0; i < 90 && s.g.shots.length; i++) S.step(s.g); return s; };
const x = (d, v) => Math.round(v * (d.el === 'composite' ? 1 : 0.9));   // element vs plain armour

test('ABL-01 ARCHER and element archers: one target', () => {
  const s = land(scene('ARCHER', [[800, 1000], [820, 1000]])); assert.deepEqual(s.c.map(lost), [70, 0]);
  const f = land(scene('FIRE ARCHER')); assert.equal(lost(f.c[0]), 189);
});
test('ABL-02 CANNON: splash 100/200', () => {
  const s = land(scene('CANNON', [[800, 1000], [950, 1000], [1100, 1000]])); assert.deepEqual(s.c.map(lost), [90, 45, 0]);
});
test('ABL-03 FIRE: splash grows 30 per consecutive hit, resets on a new target', () => {
  const s = scene('FIRE 1', [[800, 1000]]); const far = add(s.g, 800, 1415, 1e8);
  land(s); assert.equal(lost(far), 0);
  for (let i = 0; i < 3; i++) { s.t.cool = 0; land(s); }
  assert.equal(s.t.s.n, 3); assert.ok(lost(far) > 0, 'reaches 415 away once the splash has grown');
  s.c[0].dead = true; s.t.cool = 0; land(s); assert.equal(s.t.s.n, 0);
});
test('ABL-04 WATER: one bounce within 250 for 25%', () => {
  const s = land(scene('WATER 1', [[800, 1000], [1020, 1000]]));
  assert.equal(lost(s.c[0]), 81); assert.equal(lost(s.c[1]), 20);
});
test('ABL-05 NATURE: +15% per other creep within 125', () => {
  assert.equal(lost(land(scene('NATURE 1')).c[0]), 72);
  assert.equal(lost(land(scene('NATURE 1', [[800, 1000], [860, 1000], [880, 1000]])).c[0]), Math.round(Math.floor(80 * 1.3) * 0.9));
});
test('ABL-06 EARTH: aftershock one second later for half', () => {
  const s = land(scene('EARTH 1')); assert.equal(lost(s.c[0]), 50);
  run(s.g, 1.1); assert.equal(lost(s.c[0]), 50 + 25);
});
test('ABL-07 LIGHT: +5 per consecutive hit on the same creep', () => {
  const s = land(scene('LIGHT 1')); assert.equal(lost(s.c[0]), 108);
  s.t.cool = 0; land(s); assert.equal(lost(s.c[0]), 108 + Math.round(125 * 0.9));
});
test('ABL-08 DARK: overkill jumps to another creep', () => {
  const s = scene('DARK 1', [[800, 1000]], 100); const o = add(s.g, 1100, 1000);
  land(s); assert.ok(s.c[0].dead || s.c[0].hp <= 0); assert.equal(lost(o), 224);
});
test('ABL-09 PRISM: six shots of 40,000, one per element', () => {
  const s = scene('PRISM', [[800, 1000]]); once(s);
  assert.deepEqual(s.g.shots.map((q) => q.el).sort(), [...ELS].sort()); assert.ok(s.g.shots.every((q) => q.dmg === 40000));
});
test('ABL-10 FIRE+EARTH: +15/30/100% damage on a friend for 60 s', () => {
  for (const [n, pct] of [[1, 0.15], [2, 0.3], [3, 1]]) {
    const s = scene('FIRE+EARTH ' + n, []);
    const a = S.makeTower(s.g, 'ARCHER', 1, 1); a.x = 700; a.y = 1000; a.busy = 0; s.g.towers.push(a);
    S.step(s.g); assert.equal(a.buffDmg.pct, pct); assert.ok(Math.abs(a.buffDmg.until - s.g.t - 60) < 0.1);
    assert.equal(S.towerDamageMult(s.g, a), 1 + pct);
  }
});
test('ABL-11 NATURE+DARK: finisher grows as health falls', () => {
  const s = scene('NATURE+DARK 1'); s.c[0].hp = s.c[0].max / 4; land(s);
  assert.equal(s.c[0].max / 4 - s.c[0].hp, Math.round(140 * 4 * 1.4 * 0.9));
});
test('ABL-12 FIRE+LIGHT: chains up to 7 jumps, +20% each', () => {
  const spots = Array.from({ length: 12 }, (_, i) => [800 + i * 30, 1000]);
  const s = once(scene('FIRE+LIGHT 1', spots)); const got = s.c.map(lost).filter(Boolean);
  assert.equal(got.length, 8); assert.equal(got[0], 216); assert.equal(got[1], Math.round(240 * 1.2 * 0.9));
});
test('ABL-13 FIRE+NATURE: burn around the target for 5 s, stays on the ground after a death', () => {
  const s = scene('FIRE+NATURE 1', [[800, 1000]], 260); const o = add(s.g, 900, 1000);
  land(s); run(s.g, 5.2); assert.ok(lost(o) >= 250 && lost(o) <= 290, String(lost(o)));
  assert.equal(s.g.areas.length, 0);
});
test('ABL-14 EARTH+DARK: a bomb plus four more blasts; can shell a spot', () => {
  const s = land(scene('EARTH+DARK 1')); assert.equal(s.g.areas.filter((a) => a.kind === 'boom').length, 4);
  run(s.g, 1); assert.equal(lost(s.c[0]), 45 * 5);
  const q = scene('EARTH+DARK 1', []); assert.ok(S.command(q.g, { c: 'ground', id: q.t.id, at: [900, 1000] }).ok);
  S.step(q.g); assert.equal(q.g.shots.length, 1); assert.equal(q.g.shots[0].tx, 900);
});
test('ABL-15 WATER+EARTH: a kill sets off a geyser', () => {
  const s = scene('WATER+EARTH 1', [[800, 1000]], 100); land(s); const o = add(s.g, 1000, 1000);
  run(s.g, 0.3); assert.equal(lost(o), 630);
});
test('ABL-16 WATER+LIGHT: stun, then no re-stun for 1.2 s', () => {
  const s = scene('WATER+LIGHT 3'); s.c[0].stunUntil = 0; const c = s.c[0];
  S.fire(s.g, s.t, c, { speed: 0 }); assert.ok(Math.abs(c.stunUntil - s.g.t - 0.4) < 1e-6);
  const first = c.stunUntil; s.g.t += 0.5; S.fire(s.g, s.t, c, { speed: 0 }); assert.equal(c.stunUntil, first);
});
test('ABL-17 NATURE+LIGHT: a life every 8 kills, cap 70, +50% while hurt', () => {
  const s = scene('NATURE+LIGHT 1', []); s.g.lives = 40;
  for (let i = 0; i < 8; i++) S.hurt(s.g, add(s.g, 800, 1000, 5), 1000, 'nature', s.t);
  assert.equal(s.g.lives, 41); assert.equal(S.towerDamageMult(s.g, s.t), 1.5);
  s.g.lives = 70; assert.equal(S.towerDamageMult(s.g, s.t), 1);
  for (let i = 0; i < 8; i++) S.hurt(s.g, add(s.g, 800, 1000, 5), 1000, 'nature', s.t);
  assert.equal(s.g.lives, 70);
});
test('ABL-18 FIRE+DARK: range 1500 shrinking 25 a shot to 700, back after 2 s idle', () => {
  const s = scene('FIRE+DARK 1'); assert.equal(S.rangeOf(s.g, s.t), 1500);
  run(s.g, 3.2); assert.ok(S.rangeOf(s.g, s.t) < 1300);
  run(s.g, 12); assert.equal(S.rangeOf(s.g, s.t), 700);
  s.c[0].dead = true; run(s.g, 2.5); assert.equal(S.rangeOf(s.g, s.t), 1500);
});
test('ABL-19 NATURE+EARTH: highest health and holds it', () => {
  const s = scene('NATURE+EARTH 1', [[800, 1000]], 1e8); once(s); assert.equal(s.t.target, s.c[0].id);
  add(s.g, 700, 1000, 9e9); s.t.cool = 0; S.step(s.g); assert.equal(s.t.target, s.c[0].id);
});
test('ABL-20 WATER+DARK: stacking poison for 10 s', () => {
  const s = land(scene('WATER+DARK 1')); assert.equal(s.c[0].dots.length, 1); assert.equal(s.c[0].dots[0].dps, 80);
  const h = lost(s.c[0]); run(s.g, 10.5); assert.ok(Math.abs(lost(s.c[0]) - h - 720) < 40);
  assert.equal(s.c[0].dots.length, 0);
});
test('ABL-21 EARTH+LIGHT: +15% a hit up to 11, halved on a switch', () => {
  const s = scene('EARTH+LIGHT 1'); run(s.g, 12); assert.equal(s.t.s.n, 11);
  s.c[0].dead = true; add(s.g, 800, 1000); s.g.creeps = s.g.creeps.filter((c) => !c.dead); s.t.cool = 0; S.step(s.g); assert.equal(s.t.s.n, 5);
});
test('ABL-22 LIGHT+DARK: a working copy that expires, sells for 0, once per 60 s', () => {
  const s = scene('LIGHT+DARK 1', []);
  const a = S.makeTower(s.g, 'CANNON', 3, 3); a.x = 700; a.y = 1000; a.busy = 0; s.g.towers.push(a);
  S.step(s.g); const k = s.g.towers.find((q) => q.clone);
  assert.ok(k && k.type === 'CANNON'); assert.equal(S.sellValue(s.g, k), 0);
  assert.equal(S.command(s.g, { c: 'upgrade', id: k.id, type: 'FIRE CANNON' }).why, 'tower');
  run(s.g, 11); assert.ok(!s.g.towers.some((q) => q.clone));
  run(s.g, 30); assert.ok(!s.g.towers.some((q) => q.clone), 'not again inside 60 s');
  run(s.g, 25); assert.ok(s.g.towers.some((q) => q.clone));
});
test('ABL-23 FIRE+WATER: pulse 60 + 30 per creep in range', () => {
  const s = once(scene('FIRE+WATER 1', [[800, 1000], [500, 1300], [300, 1000]])); assert.deepEqual(s.c.map(lost), [135, 135, 135]);
});
test('ABL-24 WATER+NATURE: +15/30/100% attack speed on a friend', () => {
  const s = scene('WATER+NATURE 3', []);
  const a = S.makeTower(s.g, 'ARCHER', 1, 1); a.x = 700; a.y = 1000; a.busy = 0; s.g.towers.push(a);
  S.step(s.g); assert.equal(S.intervalOf(s.g, a), 0.33);
});
test('ABL-25 NATURE+EARTH+LIGHT: curse +10%, +18% when nearly alone', () => {
  let s = land(scene('NATURE+EARTH+LIGHT 1')); assert.equal(s.c[0].amps.curse.pct, 0.18);
  s = land(scene('NATURE+EARTH+LIGHT 1', [[800, 1000], [810, 1000], [820, 1000], [830, 1000], [840, 1000]]));
  assert.equal(s.c[0].amps.curse.pct, 0.1);
});
test('ABL-26 WATER+NATURE+EARTH: fades 10% a second to its floor, resets after 2 s', () => {
  const s = scene('WATER+NATURE+EARTH 1'); once(s); assert.equal(s.g.shots[0].dmg, 2000);
  s.g.shots = [];
  for (let i = 0; i < 40; i++) { s.g.t += 0.31; s.t.cool = 0; once(s); }
  assert.ok(Math.abs(s.g.shots.at(-1).dmg - 800) < 1);
  s.g.shots = []; s.g.t += 3; s.t.cool = 0; once(s); assert.equal(s.g.shots[0].dmg, 2000);
});
test('ABL-27 FIRE+WATER+DARK: acid in 400 and +15% taken, the amplifier does not stack', () => {
  const s = scene('FIRE+WATER+DARK 1', [[800, 1000], [1150, 1000]]);
  S.fire(s.g, s.t, s.c[0], { speed: 0 }); S.fire(s.g, s.t, s.c[0], { speed: 0 });
  for (const c of s.c) { assert.equal(c.dots.length, 2); assert.equal(c.amps.acid.pct, 0.15); }
});
test('ABL-28 FIRE+EARTH+DARK: marks stack, a marked creep explodes per mark', () => {
  const s = scene('FIRE+EARTH+DARK 1', [[800, 1000]]);
  S.fire(s.g, s.t, s.c[0], { speed: 0 }); S.fire(s.g, s.t, s.c[0], { speed: 0 }); assert.equal(s.c[0].napalm.n, 2);
  s.t.cool = 1e9; const o = add(s.g, 1100, 1000);
  S.hurt(s.g, s.c[0], 2e9, 'composite', null); run(s.g, 0.3); assert.equal(lost(o), 324);
});
test('ABL-29 WATER+NATURE+DARK: a pool ticks 220 a second for 4 s', () => {
  const s = land(scene('WATER+NATURE+DARK 1')); run(s.g, 5); assert.equal(lost(s.c[0]), 4 * 198);
});
test('ABL-30 FIRE+EARTH+LIGHT: kills pay 35% more', () => {
  const s = scene('FIRE+EARTH+LIGHT 1', []);
  S.hurt(s.g, add(s.g, 800, 1000, 5, { bounty: 100 }), 1e6, 'earth', s.t); assert.ok(Math.abs(s.g.gold + s.g.frac - 135) < 1e-6);
});
test('ABL-31 WATER+LIGHT+DARK: crits x5, and every 14th attack hits everything within 1750', () => {
  const s = scene('WATER+LIGHT+DARK 1');
  const seen = new Set();
  for (let i = 0; i < 80; i++) { const h = s.c[0].hp; S.fire(s.g, s.t, s.c[0], { speed: 0 }); seen.add(h - s.c[0].hp); }
  assert.deepEqual([...seen].sort((a, b) => a - b), [810, 4050]);
  const far = add(s.g, 500, 2600); s.t.s.n = 13; s.t.cool = 0; s.t.mode = 'closest'; once(s); assert.ok(lost(far) > 0);
});
test('ABL-32 FIRE+WATER+EARTH: spins up to a 0.18 s interval, resets after 4 s', () => {
  const s = scene('FIRE+WATER+EARTH 1'); assert.equal(S.intervalOf(s.g, s.t), 0.66);
  run(s.g, 12); assert.equal(S.intervalOf(s.g, s.t), 0.18);
  s.c[0].dead = true; run(s.g, 4.5); assert.equal(S.intervalOf(s.g, s.t), 0.66);
});
test('ABL-33 FIRE+WATER+NATURE: damage grows with flight distance', () => {
  const near = land(scene('FIRE+WATER+NATURE 1', [[1000, 1000]])), far = land(scene('FIRE+WATER+NATURE 1', [[2000, 1000]]));
  assert.ok(Math.abs(lost(near.c[0]) - 0.5 * 3300 * 0.9) < 60); assert.ok(Math.abs(lost(far.c[0]) - 1.5 * 3300 * 0.9) < 60);
});
test('ABL-34 FIRE+NATURE+DARK: jinxed creeps take 6% of the health lost, three times', () => {
  const s = land(scene('FIRE+NATURE+DARK 1')); const h0 = s.c[0].hp;
  s.c[0].hp = h0 - 100000; run(s.g, 2.6); assert.equal(h0 - s.c[0].hp, 106000);
  run(s.g, 6); assert.equal(s.g.areas.length, 0);
});
test('ABL-35 EARTH+LIGHT+DARK: -10% per creep beside the target, never below 50%', () => {
  assert.equal(lost(land(scene('EARTH+LIGHT+DARK 1')).c[0]), 5400);
  const crowd = [[800, 1000], ...Array.from({ length: 9 }, (_, i) => [810 + i * 8, 1000])];
  assert.equal(lost(land(scene('EARTH+LIGHT+DARK 1', crowd)).c[0]), 2700);
});
test('ABL-36 WATER+EARTH+DARK: slows everything within 300', () => {
  const s = land(scene('WATER+EARTH+DARK 2', [[800, 1000], [1080, 1000], [1200, 1000]]));
  assert.deepEqual(s.c.map((c) => c.slows.mud && c.slows.mud.pct), [0.28, 0.28, undefined]);
});
test('ABL-37 FIRE+NATURE+LIGHT: explodes around itself and slows', () => {
  const s = once(scene('FIRE+NATURE+LIGHT 3', [[800, 1000], [500, 1800]]));
  assert.deepEqual(s.c.map(lost), [5400, 5400]); assert.equal(s.c[1].slows.cracker.pct, 0.52);
});
test('ABL-38 NATURE+LIGHT+DARK: the blast grows with flight', () => {
  const s = scene('NATURE+LIGHT+DARK 1', [[1600, 1000]]); const o = add(s.g, 1600, 1370);
  s.t.mode = 'farthest'; s.t.target = 0;
  S.fire(s.g, s.t, s.c[0], { speed: 0 }); assert.ok(lost(o) > 0, 'long flight reaches 370');
  const q = scene('NATURE+LIGHT+DARK 1', [[600, 1000]]); const p = add(q.g, 600, 1370);
  S.fire(q.g, q.t, q.c[0], { speed: 0 }); assert.equal(lost(p), 0, 'short flight does not');
});
test('ABL-39 WATER+EARTH+LIGHT: freezes health off for 10 s, then gives it back', () => {
  const s = scene('WATER+EARTH+LIGHT 3', [[800, 1000]], 1000000);
  S.fire(s.g, s.t, s.c[0], { speed: 0, dmg: 0 }); assert.equal(s.c[0].hp, 400000);
  S.fire(s.g, s.t, s.c[0], { speed: 0, dmg: 0 }); assert.equal(s.c[0].hp, 400000, 'no re-application');
  s.t.cool = 1e9; run(s.g, 10.2); assert.equal(s.c[0].hp, 1000000);
});
test('ABL-40 FIRE+NATURE+EARTH: every 5th attack slams everything in range', () => {
  const s = scene('FIRE+NATURE+EARTH 1', [[800, 1000], [500, 1500]], 1000000);
  s.t.s.n = 4; s.t.cool = 0; once(s);
  assert.deepEqual(s.c.map(lost), [Math.round(11800 * 0.9), Math.round(11800 * 0.9)]);
});
test('ABL-41 NATURE+EARTH+DARK: a 300-wide line that slows and burns; can hold a spot', () => {
  const s = once(scene('NATURE+EARTH+DARK 1', [[800, 1000], [1300, 1120], [1000, 1400]]));
  assert.deepEqual(s.c.map((c) => c.dots.length), [1, 1, 0]); assert.equal(s.c[1].slows.bramble.pct, 0.12);
  const q = scene('NATURE+EARTH+DARK 1', [[500, 1600]]);
  assert.ok(S.command(q.g, { c: 'ground', id: q.t.id, at: [500, 1400] }).ok); S.step(q.g); assert.equal(q.c[0].dots.length, 1);
});
test('ABL-42 FIRE+LIGHT+DARK: for 3 s of every 9, extra shots at everyone beside the target', () => {
  const s = once(scene('FIRE+LIGHT+DARK 1', [[800, 1000], [880, 1000], [900, 1000]])); assert.equal(s.g.shots.length, 3);
  s.g.shots = []; s.g.t = 5; s.t.cool = 0; once(s); assert.equal(s.g.shots.length, 1);
});
test('ABL-43 WATER+NATURE+LIGHT: splash shrinks 10 a shot to 100 while damage rises', () => {
  const s = scene('WATER+NATURE+LIGHT 1'); once(s);
  assert.deepEqual([s.g.shots[0].dmg, s.g.shots[0].full], [600, 200]);
  for (let i = 0; i < 20; i++) { s.g.shots = []; s.g.t += 0.66; s.t.cool = 0; once(s); }
  assert.deepEqual([s.g.shots.at(-1).dmg, s.g.shots.at(-1).full], [600 + 450, 100]);
});
test('ABL-44 FIRE+WATER+LIGHT: a whirlwind for 5 s, damage each second, slows; can hold a spot', () => {
  const s = once(scene('FIRE+WATER+LIGHT 1')); assert.equal(s.g.areas[0].kind, 'tornado');
  run(s.g, 5.5); assert.equal(lost(s.c[0]), 5 * 540); assert.equal(s.g.areas.length, 0);
  const q = scene('FIRE+WATER+LIGHT 1', []);
  assert.ok(S.command(q.g, { c: 'ground', id: q.t.id, at: [900, 1000] }).ok); S.step(q.g); assert.ok(q.g.areas[0].fixed);
});

test('TWR-07 every one of the 144 states can fire at a crowd without breaking', () => {
  for (const d of TOWERS) {
    const s = scene(d.id, Array.from({ length: 8 }, (_, i) => [650 + i * 50, 1000]), 5000);
    run(s.g, 6);
    for (const c of s.g.creeps) assert.ok(Number.isFinite(c.hp), d.id);
  }
});
test('TGT-06 only the lob and spot towers accept a fixed point', () => {
  const s = scene('ARCHER'); assert.equal(S.command(s.g, { c: 'ground', id: s.t.id, at: [600, 1000] }).why, 'type');
});
