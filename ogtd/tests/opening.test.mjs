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

// ---- the opening has teeth: stopping is punished early, building is not
import { playIdle, playBuilder, bestOf } from '../tools/balance_sim.mjs';
for (const players of [1, 4]) {
  test(`BAL-01 (${players} seat${players > 1 ? 's' : ''}) a player who builds two Watchtowers and then stops loses 15+ lives by wave 5 and is dead by wave 9; one who keeps building loses 3 or fewer`, () => {
    const idle = playIdle({ players }), builder = playBuilder({ players });
    assert.ok(idle.lives5 <= 35, `idle still has ${idle.lives5} lives after wave 5`);
    assert.ok(idle.died && idle.diedWave <= 9, `idle died: ${idle.died} in wave ${idle.diedWave}`);
    assert.ok(builder.lives5 >= 47, `the builder has ${builder.lives5} lives after wave 5`);
    assert.deepEqual(playIdle({ players }).livesAt, idle.livesAt, 'deterministic');
  });
}
test('BAL-02 wave 1 stays gentle: two Watchtowers lose nothing to wave 1 or 2', () => {
  const r = playIdle({ players: 1 });
  assert.equal(r.livesAt[2], 50); assert.equal(r.livesAt[3], 50);
});
test('BAL-03 the competent bot still dies somewhere around wave 25-35 (solo and four seats)', { timeout: 240000 }, () => {
  for (const players of [1, 4]) { const w = bestOf({ players }).best.waves; assert.ok(w >= 24 && w <= 36, `${players} seat(s): ${w}`); }
});

// ---- the first three minutes of a newbie (balance_sim.mjs playNewbie: 8 s of reading, a tower every ~25 s, no upgrades, never taps Send)
import { playNewbie } from '../tools/balance_sim.mjs';
for (const players of [1, 4]) {
  test(`NEWBIE-01 (${players} seat${players > 1 ? 's' : ''}) always something happening in minutes 0-3, and the first life is lost in wave 4-7`, () => {
    const r = playNewbie({ players, maxT: 400 });
    assert.ok(r.quiet3 <= 12, `a stretch of ${r.quiet3} s with no creeps on the field`);
    assert.ok(r.firstLoss && r.firstLoss.wave >= 4 && r.firstLoss.wave <= 7, JSON.stringify(r.firstLoss));
    assert.ok(r.firstLoss.t > 60 && r.firstLoss.t < 240, 'first life lost at ' + r.firstLoss.t + ' s');
    for (let w = 1; w <= 5; w++) assert.ok(r.perWave[w].quiet <= 12, `wave ${w}: ${r.perWave[w].quiet} s quiet`);
  });
}

// ---- group fairness: an idle member must not sink the others
import { newCoop as nc, stepCoop as sc, coopCommand as cc, activeSeats, ACTIVE_FOR } from '../rules/coop.js';
test('GROUP-01 four seats, one of them idle (two towers, then nothing): the three who play still reach wave 20+', { timeout: 240000 }, () => {
  const full = bestOf({ players: 4 }).best.waves, group = bestOf({ players: 4, idleSeats: 1 }).best.waves;
  assert.ok(group >= 20, 'the group of 3+1 idle got to wave ' + group);
  assert.ok(group >= full - 4, `3+1 idle (${group}) is not far behind 4 playing (${full})`);
});
test('GROUP-02 only active seats make the next wave bigger: a seat that has done nothing for a minute stops counting', () => {
  const c = nc({ players: 4, seed: 3 });
  for (let i = 0; i < 10 * S.HZ; i++) sc(c);
  assert.equal(activeSeats(c), 4, 'everyone counts for the first minute');
  for (let i = 0; i < 61 * S.HZ; i++) { sc(c); c.g.events.length = 0; }
  assert.equal(activeSeats(c), 1, 'nobody acted in a minute: one seat, never zero');
  assert.ok(cc(c, 2, { c: 'build', type: 'ARCHER', cx: 2, cy: 5 }).ok); assert.ok(cc(c, 0, { c: 'build', type: 'ARCHER', cx: 3, cy: 5 }).ok);
  sc(c); assert.equal(activeSeats(c), 2); assert.equal(c.g.activeSeats, 2);
  for (let i = 0; i < (ACTIVE_FOR + 1) * S.HZ && !c.over; i++) { sc(c); c.g.events.length = 0; }
  assert.equal(activeSeats(c), 1);
});
test('GROUP-03 a wave for 4 seats with one active is the size of a 1-seat wave', () => {
  const c = nc({ players: 4, seed: 3 }); c.g.wave = 11; c.g.phase = 'break'; c.g.timer = 0;
  for (let i = 0; i < 70 * S.HZ; i++) { c.t += S.DT; }          // a minute of nobody acting
  c.g.activeSeats = activeSeats(c); S.step(c.g);
  const solo = S.newGame({ players: 1 }); solo.wave = 11; solo.phase = 'break'; solo.timer = 0; S.step(solo);
  assert.equal(c.g.live[12].queue.length, solo.live[12].queue.length);
});
