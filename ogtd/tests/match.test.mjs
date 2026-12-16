import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../rules/sim.js';
import { newMatch, stepMatch, matchCommand, LADDER } from '../rules/match.js';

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

// ---- versus: sending (REQUIREMENTS MP-04..MP-09)
const versus = () => newMatch({ kind: 'versus' });
const stocked = (m) => { for (const shop of m.shop) shop.forEach((s, k) => { s.stock = LADDER[k].max; }); return m; };

test('MP-05: 65 gold, 25 lives, income 20 paid to both every 10 s', () => {
  const m = versus();
  assert.deepEqual(m.p.map((g) => [g.gold, g.lives]), [[65, 25], [65, 25]]);
  run(m, 9.5);
  assert.deepEqual(m.p.map((g) => g.gold), [65, 65]);
  run(m, 1);
  assert.deepEqual(m.p.map((g) => g.gold), [85, 85]);
});

test('MP-05: buy the 5-gold enemy and the next payout is 21, for the sender only', () => {
  const m = stocked(versus());
  assert.ok(matchCommand(m, 0, { c: 'send', k: 0 }).ok);
  assert.deepEqual(m.income, [21, 20]);
  assert.equal(m.p[0].gold, 60);
  run(m, 10.2);
  assert.equal(m.p[0].gold, 81);
});

test('MP-04: a bought enemy appears in the other player\'s lane', () => {
  const m = stocked(versus());
  matchCommand(m, 0, { c: 'send', k: 0 });
  run(m, 0.5);
  assert.equal(m.p[0].creeps.length, 0);
  assert.equal(m.p[1].creeps.length, 1);
  assert.equal(m.p[1].creeps[0].kind, 'sent');
  assert.equal(m.p[1].creeps[0].owner, 0);
});

test('MP-06: the ladder costs and incomes are the source table', () => {
  assert.deepEqual(LADDER.map((d) => d.cost + '/' + d.income), ['5/1', '10/2', '20/3', '35/5', '50/6', '70/8', '100/11', '150/15', '200/18', '350/32', '750/25', '1000/75']);
});

test('MP-07: nothing to buy before its unlock time, then it restocks', () => {
  const m = versus();
  run(m, 24);
  assert.equal(matchCommand(m, 0, { c: 'send', k: 0 }).why, 'stock');
  run(m, 1.5);
  assert.equal(m.shop[0][0].stock, 1);
  run(m, 3);
  assert.equal(m.shop[0][0].stock, 2);
  assert.equal(m.shop[0][1].stock, 0);
});

test('MP-07: stock limit: the 33rd of the first enemy is refused; 40 alive at most', () => {
  const m = stocked(versus());
  m.p[0].gold = 100000;
  for (let i = 0; i < 32; i++) assert.ok(matchCommand(m, 0, { c: 'send', k: 0 }).ok);
  assert.equal(matchCommand(m, 0, { c: 'send', k: 0 }).why, 'stock');
  for (let i = 0; i < 8; i++) assert.ok(matchCommand(m, 0, { c: 'send', k: 1 }).ok);
  assert.equal(matchCommand(m, 0, { c: 'send', k: 1 }).why, 'crowd');
});

test('not enough gold: no enemy, no income', () => {
  const m = stocked(versus());
  assert.equal(matchCommand(m, 1, { c: 'send', k: 11 }).why, 'gold');
  assert.deepEqual(m.income, [20, 20]);
});

test('MP-08: a leak steals a life: A sends, it gets through B: B 24, A 26, and it is gone', () => {
  const m = stocked(versus());
  matchCommand(m, 0, { c: 'send', k: 0 });
  run(m, 0.5);
  const c = m.p[1].creeps[0], b = m.p[1].board, last = b.points.length - 1;
  c.leg = last - 1; [c.x, c.y] = b.points[last]; delete c.wx;
  stepMatch(m);
  assert.deepEqual(m.p.map((g) => g.lives), [26, 24]);
  assert.equal(m.p[1].creeps.length, 0);
  assert.ok(m.p[0].events.some((e) => e.e === 'stole'));
});

test('the last life: that castle falls and the sender has won', () => {
  const m = stocked(versus());
  m.p[0].lives = 1;
  matchCommand(m, 1, { c: 'send', k: 0 });
  run(m, 0.5);
  const c = m.p[0].creeps[0], b = m.p[0].board, last = b.points.length - 1;
  c.leg = last - 1; [c.x, c.y] = b.points[last]; delete c.wx;
  stepMatch(m);
  assert.deepEqual(m.over, { winner: 1, why: 'lives0' });
});

test('MP-09: versus lanes are mazes, and a lane cannot be sealed', () => {
  const m = versus();
  for (const g of m.p) assert.equal(g.board.kind, 'maze');
  const g = m.p[0];
  g.gold = 1e6;
  let refused = false;
  for (let x = 0; x <= 18 && !refused; x += 2) {
    const r = matchCommand(m, 0, { c: 'build', type: 'ARCHER', cx: x, cy: 6 });
    if (r.why === 'blocks') refused = true;
  }
  assert.ok(refused);
});

test('versus towers cost a fifth, sell and cancel against that price', () => {
  const m = versus(), g = m.p[0];
  const r = matchCommand(m, 0, { c: 'build', type: 'ARCHER', cx: 6, cy: 6 });
  assert.ok(r.ok);
  assert.equal(g.gold, 45);
  assert.equal(S.sellValue(g, g.towers[0]), 20);
  assert.ok(matchCommand(m, 0, { c: 'cancel', id: r.id }).ok);
  assert.equal(g.gold, 65);
});

test('no waves in versus; element picks arrive on a clock and are instant', () => {
  const m = versus();
  run(m, 89);
  assert.deepEqual(m.p.map((g) => [g.wave, g.phase, g.picks]), [[0, 'versus', 1], [0, 'versus', 1]]);
  run(m, 2);
  assert.equal(m.p[0].picks, 2);
  assert.ok(matchCommand(m, 0, { c: 'pick', el: 'fire' }).instant);
  assert.ok(matchCommand(m, 0, { c: 'pick', el: 'water' }).instant);
  assert.equal(m.p[0].creeps.length, 0);
});

test('a whole versus match plays itself out: undefended player loses to a sender', () => {
  const m = versus();
  let t = 0;
  while (!m.over && t < 30 * 900) {
    if (t % 15 === 0) matchCommand(m, 0, { c: 'send', k: m.shop[0][1].stock ? 1 : 0 });
    stepMatch(m); t++;
    for (const g of m.p) g.events = [];
  }
  assert.equal(m.over?.winner, 0);
});

test('online: a match survives the wire: the other device sees both lanes, gold, towers and enemies', async () => {
  const { pack, unpack } = await import('../mp/snap.js');
  const m = stocked(versus());
  matchCommand(m, 0, { c: 'build', type: 'ARCHER', cx: 6, cy: 6 });
  matchCommand(m, 1, { c: 'send', k: 0 });
  run(m, 0.6);
  let far = unpack(JSON.parse(JSON.stringify(pack(m, [[], []]))), null, true);
  assert.deepEqual(far.p.map((g) => [g.gold, g.lives, g.phase]), m.p.map((g) => [g.gold, g.lives, g.phase]));
  assert.equal(far.p[0].towers[0].type, 'ARCHER');
  assert.equal(S.canPlace(far.p[0], 6, 6), 'taken');
  assert.equal(far.p[0].creeps[0].kind, 'sent');
  assert.deepEqual(far.income, m.income);
  run(m, 3);
  const same = far.p[0];
  far = unpack(JSON.parse(JSON.stringify(pack(m, [[{ e: 'leak', cost: 1 }], []]))), far, false);
  assert.equal(far.p[0], same, 'a later snapshot updates the same lane in place');
  assert.deepEqual(far.p[0].events, [{ e: 'leak', cost: 1 }]);
});
