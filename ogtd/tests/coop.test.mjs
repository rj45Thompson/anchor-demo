import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../rules/sim.js';
import { newCoop, stepCoop, coopCommand, ownerOf, seatKills, EXTRA, MAX_SEATS } from '../rules/coop.js';

const AT = [[2, 5], [3, 5], [2, 4], [3, 4]];
const run = (c, secs) => { for (let i = 0; i < secs * S.HZ; i++) stepCoop(c); };

test('CO-01: one seat is a solo game: one seat, the solo opening gold and picks, and nothing else', () => {
  const c = newCoop({ players: 1 });
  assert.equal(c.n, 1);
  assert.equal(c.stat.length, 1);
  assert.equal(c.g.gold, S.newGame().gold);
  assert.equal(c.g.picks, S.newGame().picks);
  assert.equal(coopCommand(c, 1, { c: 'call' }).why, 'seat', 'there is no second seat, and no computer player to fill it');
  assert.ok(!('bots' in c) && !('cpu' in c.opts) && !c.opts.bots);
});

test('CO-02: the player count is 1 to 4 whatever is asked for', () => {
  assert.equal(newCoop({ players: 0 }).n, 1);
  assert.equal(newCoop({ players: 9 }).n, MAX_SEATS);
  assert.equal(newCoop({}).n, 1);
  assert.equal(newCoop({ players: 'x' }).n, 1);
  assert.equal(newCoop({ players: 3.9 }).n, 3);
});

test('CO-03: four seats share ONE map, ONE coin pool and ONE set of lives', () => {
  const c = newCoop({ players: 4 });
  assert.equal(c.g.gold, 250, 'the table opens with the solo purse; each extra seat adds its gold when it first builds');
  const before = c.g.gold, price = S.priceOf(c.g, S.TOWER.ARCHER);
  for (let s = 0; s < 4; s++) assert.ok(coopCommand(c, s, { c: 'build', type: 'ARCHER', cx: AT[s][0], cy: AT[s][1] }).ok, `seat ${s} builds`);
  assert.equal(c.g.towers.length, 4, 'all four towers are on the same map');
  assert.equal(c.g.gold, before - 4 * price + 3 * EXTRA.gold, 'every build paid from the one pool; seats 2-4 each added their gold on their first build');
  assert.equal(c.g.lives, 50);
  assert.ok(c.g === c.g && !c.p, 'there is one game, not a lane per player');
});

test('CO-04: a build is remembered for its seat; two seats cannot take one cell', () => {
  const c = newCoop({ players: 2 });
  const a = coopCommand(c, 0, { c: 'build', type: 'ARCHER', cx: 2, cy: 5 });
  assert.ok(a.ok); assert.equal(ownerOf(c, a.id), 0);
  const b = coopCommand(c, 1, { c: 'build', type: 'ARCHER', cx: 2, cy: 5 });
  assert.equal(b.ok, false); assert.equal(b.why, 'taken');
  assert.equal(c.stat[0].built, 1); assert.equal(c.stat[1].built, 0);
});

test('CO-05: a seat can upgrade or sell what another seat built; the money goes to the shared pool', () => {
  const c = newCoop({ players: 2 });
  const a = coopCommand(c, 0, { c: 'build', type: 'ARCHER', cx: 2, cy: 5 });
  assert.ok(coopCommand(c, 1, { c: 'pick', el: 'fire' }).ok);
  run(c, 3);
  const t = S.towerById(c.g, a.id), g0 = c.g.gold;
  const up = S.TOWER[t.type].up.find((id) => S.meets(c.g, S.TOWER[id]));
  assert.ok(up, 'there is an upgrade open to try');
  assert.ok(coopCommand(c, 1, { c: 'upgrade', id: a.id, type: up }).ok);
  assert.equal(c.stat[1].upgraded, 1);
  assert.ok(c.g.gold < g0);
  run(c, 4);
  const g1 = c.g.gold, s = coopCommand(c, 1, { c: 'sell', id: a.id });
  assert.ok(s.ok); assert.equal(c.g.gold, g1 + s.gold);
  assert.equal(ownerOf(c, a.id), -1);
  assert.equal(c.stat[1].sold, 1);
});

test('CO-06: not enough gold fails for everyone alike: the pool, not the seat, is short', () => {
  const c = newCoop({ players: 2 });
  c.g.gold = 10;
  assert.equal(coopCommand(c, 0, { c: 'build', type: 'ARCHER', cx: 2, cy: 5 }).why, 'gold');
  assert.equal(coopCommand(c, 1, { c: 'build', type: 'ARCHER', cx: 3, cy: 5 }).why, 'gold');
  assert.equal(c.g.towers.length, 0);
});

test('CO-07: element picks are shared: one seat takes it, the other finds none left', () => {
  const c = newCoop({ players: 1 });
  assert.equal(c.g.picks, 1);
  assert.ok(coopCommand(c, 0, { c: 'pick', el: 'fire' }).ok);
  assert.equal(coopCommand(c, 0, { c: 'pick', el: 'water' }).why, 'picks');
  const d = newCoop({ players: 3 });
  assert.equal(d.g.picks, 1, 'the extra seats bring their picks when they first build');
  coopCommand(d, 0, { c: 'build', type: 'ARCHER', cx: 2, cy: 5 }); assert.equal(d.g.picks, 1, 'the first seat to act brings nothing');
  coopCommand(d, 1, { c: 'build', type: 'ARCHER', cx: 3, cy: 5 }); coopCommand(d, 2, { c: 'build', type: 'ARCHER', cx: 2, cy: 4 });
  assert.equal(d.g.picks, 1 + 2 * EXTRA.picks, 'each extra seat brings a pick');
});

test('CO-08: any seat can call the next wave; the one wave clock runs for all', () => {
  const c = newCoop({ players: 3 });
  assert.equal(c.g.phase, 'break');
  assert.ok(coopCommand(c, 2, { c: 'call' }).ok);
  run(c, 1);
  assert.equal(c.g.phase, 'wave');
  assert.equal(c.g.wave, 1);
});

test('CO-09: seats outside 0..n-1 and odd seat values are refused, and nothing changes', () => {
  const c = newCoop({ players: 2 });
  const gold = c.g.gold;
  for (const s of [-1, 2, 4, 1.5, NaN, null, undefined, '0']) assert.equal(coopCommand(c, s, { c: 'build', type: 'ARCHER', cx: 2, cy: 5 }).why, 'seat', String(s));
  assert.equal(c.g.gold, gold); assert.equal(c.g.towers.length, 0);
});

test('CO-10: lives are shared: leaks cost the one pool and at zero the whole table loses', () => {
  const c = newCoop({ players: 4, seed: 3 });
  coopCommand(c, 0, { c: 'call' });
  run(c, 90);
  assert.ok(c.g.lives < 50, 'with no towers the first waves get through');
  c.g.lives = 1; c.g.creeps.push(...[]);
  run(c, 400);
  assert.ok(c.over && c.over.won === false);
  assert.equal(coopCommand(c, 1, { c: 'call' }).why, 'over');
});

test('CO-11: the end screen counts per seat, and kills follow the towers a seat built', () => {
  const c = newCoop({ players: 2 });
  const a = coopCommand(c, 0, { c: 'build', type: 'ARCHER', cx: 2, cy: 5 });
  S.towerById(c.g, a.id).kills = 7;
  assert.equal(seatKills(c, 0), 7); assert.equal(seatKills(c, 1), 0);
});

test('CO-12: the same seed and the same commands give the same game (the page can replay it)', () => {
  const play = () => { const c = newCoop({ players: 3, seed: 11 }); coopCommand(c, 0, { c: 'build', type: 'ARCHER', cx: 2, cy: 5 }); coopCommand(c, 2, { c: 'call' }); run(c, 40); return [c.g.gold, c.g.lives, c.g.kills, c.g.creeps.length]; };
  assert.deepEqual(play(), play());
});
