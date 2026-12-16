// Mazing rules, MAZ-01..07.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../rules/sim.js';
import { mazeRoute, mazePlace, mazeFlies } from '../rules/maze.js';

const G = () => { const g = S.newGame({ mode: 'maze', seed: 3 }); g.gold = 1e6; g.phase = 'idle'; return g; };
const run = (g, secs) => { for (let i = 0; i < Math.round(secs * S.HZ); i++) S.step(g); return g; };
const build = (g, cx, cy) => S.command(g, { c: 'build', type: 'ARCHER', cx, cy });
const harmless = (g) => { for (const t of g.towers) t.cool = 1e9; };

test('MAZ-01 a wall across the board makes the route bend round it', () => {
  const g = G(), before = mazeRoute(g.board);
  for (let x = 0; x <= 12; x += 2) assert.ok(build(g, x, 6).ok);
  const after = mazeRoute(g.board);
  assert.ok(after.length > before.length + 600, before.length + ' -> ' + after.length);
  for (const [x, y] of after.pts) assert.equal(g.board.occ[Math.floor(y / 80) * 20 + Math.floor(x / 80)], 0);
});
test('MAZ-02 the wall that would close the road is refused and costs nothing', () => {
  const g = G();
  for (let x = 0; x <= 16; x += 2) assert.ok(build(g, x, 6).ok, 'wall at ' + x);
  const gold = g.gold;
  assert.equal(build(g, 18, 6).why, 'blocks');
  assert.equal(g.gold, gold); assert.equal(g.towers.length, 9);
  assert.equal(build(g, 2, 10).why, 'reserved', 'a checkpoint cell stays open');
});
test('MAZ-03 refused under a creep, and refused if it would seal a creep in a pocket', () => {
  const g = G();
  const c = S.spawnCreep(g, { wave: 1, armor: 'fire', hp: 1e9 }); c.stunUntil = 1e9;
  c.x = 6.5 * 80; c.y = 17.5 * 80; c.leg = 4;
  assert.equal(build(g, 6, 16).why, 'creep');
  // a ring of walls around the creep: every piece is fine until the one that closes it
  const ring = [[3, 14], [5, 14], [7, 14], [9, 14], [3, 16], [9, 16], [3, 18], [5, 18], [7, 18], [9, 18]];
  const got = ring.map(([x, y]) => build(g, x, y).why || 'ok');
  assert.ok(got.includes('sealed'), got.join());
});
test('MAZ-04 the route length with a proposed wall is known before it is built', () => {
  const g = G(), ghost = mazeRoute(g.board, [2, 6]);
  assert.ok(ghost.length > mazeRoute(g.board).length);
  build(g, 2, 6); assert.equal(mazeRoute(g.board).length, ghost.length);
});
test('MAZ-05 a creep that is stuck anyway is moved to its next checkpoint, with a warning', () => {
  const g = G(), c = S.spawnCreep(g, { wave: 1, armor: 'fire', hp: 1e9 });
  c.x = 5.5 * 80; c.y = 17.5 * 80; c.leg = 4;
  for (const [x, y] of [[3, 14], [5, 14], [7, 14], [3, 16], [7, 16], [3, 18], [5, 18], [7, 18]]) mazePlace(g, x, y);
  g.events = []; S.step(g);
  assert.ok(g.events.some((e) => e.e === 'stuck')); assert.ok(c.leg >= 5);
});
test('MAZ-06 flyers ignore the maze', () => {
  const time = (walls, fly) => {
    const g = G();
    if (walls) for (let x = 0; x <= 14; x += 2) build(g, x, 6);
    harmless(g);
    S.spawnCreep(g, { wave: 1, armor: 'fire', hp: 1e9, fly });
    let t = 0; while (g.lives === 50 && t < 30000) { S.step(g); t++; }
    return t;
  };
  assert.equal(time(false, true), time(true, true));
  assert.ok(time(true, false) > time(false, false) + 3 * S.HZ);
  assert.ok(mazeFlies(8) && !mazeFlies(7));
  assert.ok(S.waveInfo(G(), 8).fly && !S.waveInfo(G(), 9).fly);
});
test('MAZ-07 a creep touches every checkpoint in order and only leaks at the last', () => {
  const g = G(), c = S.spawnCreep(g, { wave: 1, armor: 'fire', hp: 1e9 });
  const legs = [0];
  let t = 0;
  while (g.lives === 50 && t++ < 30000) { S.step(g); if (c.leg !== legs.at(-1)) legs.push(c.leg); }
  assert.deepEqual(legs, [0, 1, 2, 3, 4, 5, 6, 0]); assert.equal(g.lives, 49);
  assert.deepEqual([c.x, c.y], g.board.points[0], 'and it starts over');
});
test('selling a wall opens the road again; an upgrade keeps it closed', () => {
  const g = G(), base = mazeRoute(g.board).length;
  const r = build(g, 2, 6); run(g, 1.2);
  g.elem.fire = 1; S.command(g, { c: 'upgrade', id: r.id, type: 'FIRE ARCHER' }); run(g, 1.2);
  assert.ok(mazeRoute(g.board).length > base);
  S.command(g, { c: 'sell', id: r.id }); assert.equal(mazeRoute(g.board).length, base);
});
test('a saved maze game continues exactly like the original', () => {
  const g = S.newGame({ mode: 'maze', seed: 4 }); g.gold = 5000;
  build(g, 2, 6); build(g, 4, 6); S.command(g, { c: 'call' }); run(g, 12);
  const h = JSON.parse(JSON.stringify(g)); run(g, 25); run(h, 25);
  assert.equal(JSON.stringify(g), JSON.stringify(h));
});
