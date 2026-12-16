import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../rules/sim.js';
import { newMatch, stepMatch, matchCommand } from '../rules/match.js';

const run = (m, secs) => { for (let i = 0; i < secs * S.HZ; i++) stepMatch(m); };

test('MP-01: each player has their own lane: a tower and its cost belong to one of them', () => {
  const m = newMatch();
  assert.ok(matchCommand(m, 0, { c: 'build', type: 'ARCHER', cx: 2, cy: 5 }).ok);
  assert.equal(m.p[0].towers.length, 1);
  assert.equal(m.p[1].towers.length, 0);
  assert.equal(m.p[0].gold, 150);
  assert.equal(m.p[1].gold, 250);
  assert.ok(matchCommand(m, 1, { c: 'build', type: 'ARCHER', cx: 2, cy: 5 }).ok, 'the same cell is free in the other lane');
});

test('both lanes get the same waves at the same time', () => {
  const m = newMatch({ seed: 7 });
  run(m, 31);
  assert.deepEqual(m.p.map((g) => [g.wave, g.phase]), [[1, 'wave'], [1, 'wave']]);
  assert.deepEqual(S.waveInfo(m.p[0], 9), S.waveInfo(m.p[1], 9));
});

test('MP-02: A clears wave 1, B has not: both get the wave-2 countdown, and wave 2 comes for both', () => {
  const m = newMatch();
  matchCommand(m, 0, { c: 'call' });
  run(m, 20);
  const [a, b] = m.p;
  assert.equal(a.phase, 'wave');
  a.live[1].left = 0; a.creeps = [];
  stepMatch(m);
  assert.equal(a.phase, 'break');
  assert.equal(b.phase, 'break');
  assert.ok(b.creeps.length > 0, "B's enemies are still walking");
  assert.ok(Math.abs(a.timer - b.timer) < 0.05);
  run(m, a.timer + 0.5);
  assert.deepEqual([a.wave, b.wave], [2, 2]);
});

test('calling the next wave calls it for both players', () => {
  const m = newMatch();
  assert.ok(matchCommand(m, 1, { c: 'call' }).ok);
  stepMatch(m);
  assert.deepEqual(m.p.map((g) => g.wave), [1, 1]);
});

test('element picks, gold and lives are per player', () => {
  const m = newMatch();
  assert.ok(matchCommand(m, 0, { c: 'pick', el: 'fire' }).ok);
  assert.equal(m.p[0].elem.fire, 1);
  assert.equal(m.p[1].elem.fire, 0);
  assert.equal(m.p[1].picks, 1);
});

test('END-06: out with fewer waves cleared loses at once', () => {
  const m = newMatch();
  m.p[0].phase = 'lost'; m.p[0].completed = 4; m.p[1].completed = 5;
  stepMatch(m);
  assert.deepEqual(m.over, { winner: 1, why: 'waves' });
});

test('END-06: out, but ahead on waves: the other plays on until they pass it or fall', () => {
  const m = newMatch();
  m.p[0].phase = 'lost'; m.p[0].completed = 9; m.p[1].completed = 5;
  stepMatch(m);
  assert.equal(m.over, null);
  m.p[1].phase = 'lost';
  stepMatch(m);
  assert.deepEqual(m.over, { winner: 0, why: 'waves' });
});

test('END-06: same waves, more enemies beaten wins; all equal is a draw', () => {
  const m = newMatch();
  for (const g of m.p) { g.phase = 'lost'; g.completed = 6; g.kills = 100; g.lives = 0; }
  m.p[1].kills = 130;
  stepMatch(m);
  assert.deepEqual(m.over, { winner: 1, why: 'kills' });
  const d = newMatch();
  for (const g of d.p) { g.phase = 'lost'; g.completed = 6; }
  stepMatch(d);
  assert.deepEqual(d.over, { winner: -1, why: 'even' });
});

test('a finished match takes no more commands', () => {
  const m = newMatch();
  m.over = { winner: 0 };
  assert.equal(matchCommand(m, 0, { c: 'call' }).why, 'over');
});
