// The opening element is picked for the player (the first screen is the map, not a menu) and can be swapped until the first tower stands.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../rules/sim.js';
import { newCoop } from '../rules/coop.js';

test('OPEN-01 autoPick takes the first element at once and leaves nothing to choose', () => {
  const g = S.newGame(); assert.equal(g.picks, 1);
  assert.ok(S.autoPick(g, 'fire')); assert.equal(g.picks, 0); assert.equal(g.elem.fire, 1); assert.equal(g.auto, 'fire'); assert.equal(g.creeps.length, 0, 'instant, no guardian');
  assert.equal(S.autoPick(g, 'water'), false, 'only once');
});
test('OPEN-02 swap changes the pick (and only the pick) until the first tower is built', () => {
  const g = S.newGame(); S.autoPick(g, 'fire');
  assert.ok(S.command(g, { c: 'swap', el: 'water' }).ok);
  assert.deepEqual([g.elem.fire, g.elem.water, g.picks, g.picksUsed, g.auto], [0, 1, 0, 1, 'water']);
  assert.equal(S.command(g, { c: 'swap', el: 'water' }).ok, false, 'same element is not a swap');
  assert.ok(S.command(g, { c: 'build', type: 'ARCHER', cx: 2, cy: 5 }).ok);
  assert.equal(S.command(g, { c: 'swap', el: 'earth' }).ok, false, 'too late once a tower stands'); assert.equal(g.elem.water, 1);
});
test('OPEN-03 co-op: extra seats keep their extra picks after the auto pick', () => {
  const c = newCoop({ players: 3 }); S.autoPick(c.g, 'fire');
  assert.equal(c.g.picks, 2); assert.equal(c.g.elem.fire, 1);
});
test('OPEN-04 a swap that cannot be done changes nothing', () => {
  const g = S.newGame(); S.autoPick(g, 'fire'); const before = JSON.stringify([g.elem, g.picks, g.picksUsed, g.auto]);
  assert.equal(S.command(g, { c: 'swap', el: 'nope' }).ok, false); assert.equal(JSON.stringify([g.elem, g.picks, g.picksUsed, g.auto]), before);
  assert.equal(S.command(S.newGame(), { c: 'swap', el: 'water' }).ok, false, 'nothing was auto-picked');
});
