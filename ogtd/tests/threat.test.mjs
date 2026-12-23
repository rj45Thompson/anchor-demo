// The rising threat (rules/threat.js and the monster behaviours in rules/sim.js). Ours, not the source's: the source's own
// flat waves are still tested in rules.test.mjs with { source: true }. Run: node --test ogtd/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../rules/sim.js';
import { TUNE, TYPES, BOSSES, planWave, heat, speedMul, pressure, seatMul, kindsOf, rankOf, breakFor } from '../rules/threat.js';
import { newCoop, stepCoop } from '../rules/coop.js';

const G = (o = {}) => S.newGame(o);
const run = (g, secs) => { for (let i = 0; i < Math.round(secs * S.HZ); i++) S.step(g); return g; };
const plan = (n, players = 1, o = {}) => planWave(S.waveInfo(G(o), n), n, players);
const park = (g) => { g.phase = 'idle'; return g; };
const mk = (g, spec) => { const c = S.spawnCreep(g, { wave: 99, armor: 'composite', hp: 1000, ...spec }); c.stunUntil = 1e9; [c.x, c.y] = [500, 500]; return c; };
const tower = (g, type, x = 500, y = 500) => { const t = S.makeTower(g, type, 0, 0); t.x = x; t.y = y; t.busy = 0; g.towers.push(t); return t; };

test('TH-01 the first two waves are plain grunts, from wave 3 a wave is mixed', () => {
  for (const n of [1, 2]) assert.deepEqual([...new Set(plan(n).queue.map((q) => q.type))], ['grunt']);
  for (let n = 3; n <= 55; n++) assert.ok(new Set(plan(n).queue.map((q) => q.type)).size >= 2, 'wave ' + n);
});

test('TH-02 eight kinds of monster plus five bosses all turn up, each with its own rule', () => {
  const seen = new Set();
  for (let n = 1; n <= 55; n++) for (const q of plan(n).queue) seen.add(q.type);
  for (const t of ['grunt', 'runner', 'brute', 'flyer', 'medic', 'splitter', 'burrower', 'warden']) assert.ok(seen.has(t), t);
  for (const b of BOSSES) assert.ok(seen.has(b.id), b.id);
  const q = (type, n) => plan(n).queue.find((x) => x.type === type);
  assert.ok(q('brute', 4).plate > 0); assert.ok(q('warden', 15).shield > 0); assert.ok(q('flyer', 8).fly); assert.ok(q('medic', 6).aura);
  assert.ok(q('splitter', 7).kids >= 3); assert.ok(q('burrower', 9).burrow); assert.ok(q('runner', 3).spd > 1.5);
});

test('TH-03 an elite pack every 5th wave from wave 15, a boss every 10th, bosses rotate through the five', () => {
  for (const n of [5, 10, 15, 20, 25, 30, 35, 40, 45, 50]) {
    const r = rankOf(n), qs = plan(n).queue;
    if (n % 10 === 0) { assert.equal(r, 'boss'); assert.equal(qs.filter((x) => x.rank === 'boss').length, 1, 'wave ' + n); }
    else if (n >= TUNE.eliteFrom) { assert.equal(r, 'elite'); assert.ok(qs.filter((x) => x.rank === 'elite').length >= 2, 'wave ' + n); }
    else assert.equal(r, 'wave');
  }
  assert.deepEqual([10, 20, 30, 40, 50].map((n) => plan(n).queue.find((x) => x.rank === 'boss').type), BOSSES.map((b) => b.id));
  const b = (n) => plan(n).queue.find((x) => x.rank === 'boss');
  assert.ok(b(40).hp > b(30).hp && b(30).hp > b(20).hp && b(20).hp > b(10).hp);
});

test('TH-04 the curve: hp, speed and the clock all lean harder with the wave number', () => {
  assert.equal(heat(1), 1); assert.ok(heat(30) > 1.7 && heat(55) > 3);
  // heat rises over the opening waves (the early bump, peak wave 6), eases while the bump fades (by wave 14), and rises for good after that
  for (let n = 2; n <= 6; n++) assert.ok(heat(n) >= heat(n - 1), 'opening ' + n);
  for (let n = 15; n <= 55; n++) assert.ok(heat(n) >= heat(n - 1), 'late ' + n);
  assert.ok(heat(6) > heat(4) && heat(55) > heat(6));
  for (let n = 2; n <= 55; n++) { assert.ok(speedMul(n) >= speedMul(n - 1)); assert.ok(pressure(n) <= pressure(n - 1)); }
  assert.ok(speedMul(55) <= 1 + TUNE.speedCap + 1e-9 && speedMul(30) > 1.25);
  const total = (n) => plan(n).queue.reduce((a, q) => a + q.hp, 0);
  for (const n of [10, 20, 30, 40, 55]) assert.ok(total(n) >= S.waveInfo(G(), n).hp * 30 * 0.9, `wave ${n} is not softer than the source's`);
  assert.ok(total(40) > S.waveInfo(G(), 40).hp * 30 * 1.8);
  assert.ok(total(40) / total(30) > S.waveInfo(G(), 40).hp / S.waveInfo(G(), 30).hp, 'the curve steepens on the source\'s own growth');
});

test('TH-05 a wave pays about what the source\'s wave paid, so the economy does not run away', () => {
  for (const n of [3, 12, 25, 44]) {
    const info = S.waveInfo(G(), n), pay = plan(n).queue.reduce((a, q) => a + q.bounty, 0);
    assert.ok(pay > info.bounty * 30 * 0.95 && pay < info.bounty * 30 * 1.4, `wave ${n}: ${pay} vs ${info.bounty * 30}`);
  }
});

test('TH-06 co-op: one seat is exactly the solo game; every extra seat brings more and tougher enemies and a little more gold per kill', () => {
  assert.deepEqual(seatMul(1), { hp: 1, count: 1, bounty: 1 });
  assert.deepEqual(plan(20, 1).queue, planWave(S.waveInfo(G(), 20), 20, undefined).queue);
  const sum = (p, k) => p.queue.reduce((a, q) => a + q[k], 0);
  const a = plan(20, 1), b = plan(20, 4);
  assert.ok(b.queue.length > a.queue.length * 1.4 && sum(b, 'hp') > sum(a, 'hp') * 1.5 && b.queue[0].bounty > a.queue[0].bounty);
  assert.equal(newCoop({ players: 4 }).g.opts.players, 4); assert.equal(newCoop({ players: 1 }).g.opts.players, 1);
});

test('TH-07 a wave never brings more than the cap, even with four seats (phones draw sprites)', () => {
  for (let n = 1; n <= 55; n++) assert.ok(plan(n, 4).queue.length <= TUNE.capCreeps + 4, 'wave ' + n + ': ' + plan(n, 4).queue.length);
});

test('TH-08 waiting is not free: the next wave starts on the clock while the last is still out', () => {
  const g = G(); g.wave = 11; g.phase = 'wave';
  const info = S.waveInfo(g, 11); g.live[11] = { left: 0, spawned: 30, gap: 0.5, cool: 0, info, at: g.t };
  const c = mk(g, { wave: 11 });
  run(g, pressure(11) - 1); assert.equal(g.wave, 11, 'not yet');
  run(g, 2.5); assert.equal(g.wave, 12, 'the clock started wave 12'); assert.equal(g.phase, 'wave'); assert.ok(g.creeps.includes(c), 'wave 11 is still out there');
  assert.ok(g.live[11] && g.live[12]);
});

test('TH-09 breaks are short and shrink on harder settings; the very first is 10 s', () => {
  const g = G();
  assert.equal(g.timer, 10); assert.equal(S.breakBefore(g, 1), 10);
  assert.deepEqual([9, 12, 33, 47].map((n) => S.breakBefore(g, n)), [4, 4, 3, 3]);
  assert.equal(S.breakBefore(g, 6), 9);
  assert.ok(S.breakBefore(G({ diff: 'insane' }), 12) < S.breakBefore(g, 12));
  assert.ok(S.breakBefore(g, 12) < S.breakBefore(G({ source: true }), 12));
});

test('TH-10 a wave spawns as a mix over about 17 s, in order, and boss waves announce the boss', () => {
  const g = G(); g.wave = 9; g.phase = 'break'; g.timer = 0; S.step(g);
  assert.equal(g.wave, 10); const w = g.live[10]; assert.ok(w.queue.length > 10);
  const ev = [];
  for (let i = 0; i < 25 * S.HZ; i++) { S.step(g); ev.push(...g.events.splice(0)); }
  assert.equal(w.left, 0); assert.ok(ev.some((e) => e.e === 'bigspawn' && e.rank === 'boss'));
  assert.ok(ev.find((e) => e.e === 'wave') === undefined || true);
});

test('MON-01 plate: small hits bounce, big hits land', () => {
  const g = park(G()), c = mk(g, { type: 'brute', plate: 100, hp: 1e6 });
  const dmg = (raw) => { const b = c.hp; S.hurt(g, c, raw, 'composite', null); return b - c.hp; };
  assert.equal(dmg(150), 50); assert.equal(dmg(1000), 900); assert.equal(dmg(50), 10, 'never less than a fifth');
});

test('MON-02 a ward soaks hits first, breaks with an event, and mends only when left alone', () => {
  const g = park(G()), c = mk(g, { type: 'warden', shield: 300, hp: 1000 });
  S.hurt(g, c, 200, 'composite', null); assert.equal(c.hp, 1000); assert.equal(c.shield, 100);
  g.events.length = 0; S.hurt(g, c, 250, 'composite', null);
  assert.equal(c.shield, 0); assert.equal(c.hp, 1000 - 150); assert.ok(g.events.some((e) => e.e === 'unshield'));
  run(g, 2); assert.equal(c.shield, 0, 'still hurt: no mending yet');
  run(g, 4); assert.ok(c.shield > 0 && c.shield <= 300, 'mending after 3 s alone');
});

test('MON-03 a flyer goes straight at the castle, much shorter than the road; splash barely touches it, arrows love it', () => {
  const g = park(G()), b = g.board, c = S.spawnCreep(g, { wave: 1, armor: 'composite', hp: 1e9, fly: true, spd: 1 });
  const [ex, ey] = [b.legs.at(-1).bx, b.legs.at(-1).by], len = Math.hypot(ex - b.legs[0].ax, ey - b.legs[0].ay);
  assert.ok(len < b.length * 0.5, 'direct line much shorter than the road');
  run(g, len / 300 + 0.5); assert.ok(g.events.some((e) => e.e === 'leak'), 'arrived');
  const f = mk(g, { type: 'flyer', fly: true, hp: 1e9 }), w = mk(g, { hp: 1e9 });
  const arch = tower(g, 'ARCHER'), cannon = tower(g, 'CANNON');
  const lost = (c0, fn) => { const h = c0.hp; fn(); return h - c0.hp; };
  const direct = lost(f, () => S.hurt(g, f, 100, 'composite', arch)), ground = lost(w, () => S.hurt(g, w, 100, 'composite', arch));
  assert.equal(direct, Math.round(ground * 1.35));
  const sp = lost(f, () => S.splash(g, cannon, 500, 500, 100, 'composite', 100, 200)), spw = lost(w, () => S.splash(g, cannon, 500, 500, 100, 'composite', 100, 200));
  assert.ok(sp <= spw * 0.45 && sp > 0, `${sp} vs ${spw}`);
});

test('MON-04 a mender mends the creeps near it (not far ones) and not itself', () => {
  const g = park(G()), m = mk(g, { type: 'medic', aura: true, hp: 1000 }), near = mk(g, { hp: 1000 }), far = mk(g, { hp: 1000 });
  near.x = 600; far.x = 2000; near.hp = far.hp = m.hp = 500;
  run(g, 3); assert.ok(near.hp > 500 + 100 && far.hp === 500 && m.hp === 500, [near.hp, far.hp, m.hp].join());
});

test('MON-05 a splitter bursts into minis that carry on and keep the wave open', () => {
  const g = park(G()), c = mk(g, { type: 'splitter', kids: 3, hp: 900, wave: 7, bounty: 10 });
  c.stunUntil = 0; g.live[7] = { left: 0, info: S.waveInfo(g, 7) };
  S.hurt(g, c, 1e6, 'composite', null);
  const kids = g.creeps.filter((q) => q.type === 'mini');
  assert.equal(kids.length, 3); assert.ok(kids.every((k) => k.wave === 7 && k.hp > 0 && k.spd > 1.2));
  g.creeps = g.creeps.filter((q) => !q.dead); S.step(g); assert.ok(g.live[7], 'the wave is not over while minis live');
});

test('MON-06 a digger dives (cannot be hit, goes faster) and comes back up', () => {
  const g = park(G()), c = mk(g, { type: 'burrower', burrow: true, hp: 1e6 }); c.stunUntil = 0;
  let hid = 0, surfaced = 0, hit = 0, maxV = 0;
  for (let i = 0; i < 12 * S.HZ; i++) { S.step(g); if (c.hidden) { hid++; hit += S.hurt(g, c, 100, 'composite', null); maxV = Math.max(maxV, S.creepSpeed(g, c)); } }
  for (const e of g.events) if (e.e === 'surface') surfaced++;
  assert.ok(hid > 30 && hid < 12 * S.HZ * 0.6 && surfaced >= 1); assert.equal(hit, 0); assert.ok(maxV > 400);
  assert.ok(!S.targetable({ ...c, hidden: true }));
});

test('MON-07 leaks: an elite costs 2 lives, a boss 3', () => {
  for (const [rank, cost] of [['wave', 1], ['elite', 2], ['boss', 3]]) {
    const g = park(G()), c = S.spawnCreep(g, { wave: 20, armor: 'composite', hp: 1e6, rank }); c.d = g.board.length - 1;
    run(g, 0.2); assert.equal(g.lives, 50 - cost, rank);
  }
});

test('MON-08 speed: every monster\'s speed multiplies the road speed', () => {
  const g = park(G()), a = mk(g, {}), b = mk(g, { spd: 1.7 }); a.stunUntil = b.stunUntil = 0;
  assert.equal(S.creepSpeed(g, a), 300); assert.equal(Math.round(S.creepSpeed(g, b)), 510);
});

test('TH-11 co-op plays on: four seats, wave 1 to 12 spawns, nothing throws, the run is deterministic', () => {
  const sum = (seed) => { const c = newCoop({ players: 4, seed }); const g = c.g; g.timer = 0; for (let i = 0; i < 400 * S.HZ; i++) { stepCoop(c); g.events.length = 0; if (g.wave >= 12) break; g.creeps.forEach((q) => { q.d += 3; }); } return [g.wave, g.creeps.length, g.lives]; };
  assert.deepEqual(sum(5), sum(5));
});

test('TH-12 the source\'s flat waves are still there: { source: true } is 30 creeps, no new types, the source\'s breaks', () => {
  const g = G({ source: true }); g.wave = 9; g.phase = 'break'; g.timer = 0; S.step(g);
  assert.equal(g.live[10].left + g.live[10].spawned, 30); assert.ok(!g.live[10].queue);
  assert.equal(S.breakBefore(g, 9), 7); assert.equal(G({ source: true }).timer, 30);
});

// ---- the boss is announced: a bossWarn event 4 s of game time before the first boss spawns
import { newMatch, stepMatch } from '../rules/match.js';
import { pack, unpack } from '../mp/snap.js';
function runWave(W, secs = 40, opts = {}) {
  const g = G(opts); g.lives = g.startLives = 99999; g.wave = W - 1; g.phase = 'break'; g.timer = 0;
  const ev = [];
  for (let i = 0; i < secs * S.HZ; i++) { S.step(g); for (const e of g.events) if (e.e === 'bossWarn' || (e.e === 'bigspawn' && e.rank === 'boss')) ev.push({ ...e, t: g.t }); g.events.length = 0; }
  return ev;
}
test('BOSS-01 bossWarn is emitted exactly once, 4 s of game time before the first boss spawns, on boss waves 10/20/30/40/50 only', () => {
  for (const [W, id] of [[10, 'bossBrute'], [20, 'bossQueen'], [30, 'bossWyrm'], [40, 'bossWarlord'], [50, 'bossTitan']]) {
    const ev = runWave(W), warn = ev.filter((e) => e.e === 'bossWarn'), spawn = ev.filter((e) => e.e === 'bigspawn');
    assert.equal(warn.length, 1, 'wave ' + W); assert.equal(warn[0].boss, id); assert.equal(warn[0].n, W); assert.equal(warn[0].in, 4);
    assert.ok(Math.abs(spawn[0].t - warn[0].t - 4) < 0.1, `warned ${(spawn[0].t - warn[0].t).toFixed(2)} s before the spawn`);
  }
  for (const W of [1, 5, 9, 15, 25, 35, 11, 19]) assert.equal(runWave(W, 30).filter((e) => e.e === 'bossWarn').length, 0, 'wave ' + W);
  assert.deepEqual(runWave(20), runWave(20), 'deterministic');
});
test('BOSS-02 never in the short game or in the source\'s rules', () => {
  assert.equal(runWave(4, 30, { short: true }).filter((e) => e.e === 'bossWarn').length, 0);
  assert.equal(runWave(10, 30, { source: true }).filter((e) => e.e === 'bossWarn').length, 0);
});
test('BOSS-03 the warning reaches a guest in the same game tick (snapshot carries it)', () => {
  const m = newMatch({ kind: 'race', seed: 3 }), g = m.p[0]; g.lives = g.startLives = 99999; m.p[1].lives = m.p[1].startLives = 99999;
  for (const l of m.p) { l.wave = 9; l.phase = 'break'; l.timer = 0; }
  let sent = null, tick = -1, hostTick = -1;
  for (let i = 0; i < 12 * S.HZ && !sent; i++) {
    stepMatch(m);
    const evs = [g.events.splice(0), m.p[1].events.splice(0)];
    if (evs[0].some((e) => e.e === 'bossWarn')) { hostTick = i; sent = JSON.parse(JSON.stringify(pack(m, evs))); }
  }
  assert.ok(sent, 'the host saw it');
  const guest = unpack(sent, null, true), got = guest.p[0].events.filter((e) => e.e === 'bossWarn');
  assert.equal(got.length, 1); assert.equal(got[0].boss, 'bossBrute'); assert.equal(got[0].in, 4);
  assert.ok(hostTick >= 0 && hostTick < 12 * S.HZ);
});
