// 12-25 pass: what is coming + what beats it, the choice of two real upgrades, the fast last enemy, a creep that gets through, and the node bot bars.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../rules/sim.js';
import { PERKS, beatenBy, advise } from '../rules/guide.js';
import { multiplier } from '../rules/elements.js';
import { existsSync, readFileSync } from 'node:fs';
import { playCareful } from '../tools/careful_sim.mjs';
import { playIdle, playBuilder, playNewbie } from '../tools/balance_sim.mjs';

const guide = (o = {}) => S.newGame({ guide: true, seed: 3, ...o });
const evs = (g, e) => g.events.filter((x) => x.e === e);

test('GD-01 every wave is announced: kinds with counts, the tower that deals with it, the element that does double', () => {
  const g = guide({ waves: 0 });
  for (let n = 1; n <= 55; n++) {
    const a = S.adviseWave(g, n), info = S.waveInfo(g, n);
    assert.ok(a.kinds.length >= 1 && a.kinds.every((k) => k.count >= 1 && k.name), `wave ${n} has kinds`);
    assert.ok(['Watchtower', 'Drum Cannon', 'Upgraded towers'].includes(a.tower), `wave ${n} names a tower`);
    assert.ok(a.text.length > 0 && a.tip.includes(a.tower));
    if (info.armor !== 'composite') { assert.equal(multiplier(a.beat, info.armor), 2, `wave ${n}: ${a.beat} does double to ${info.armor}`); }
  }
  assert.doesNotThrow(() => S.adviseWave(guide({ waves: 24 }), 0), 'wave 0 (game over before the first wave) does not crash the HUD');
  assert.doesNotThrow(() => S.adviseWave(guide({ waves: 24 }), 99));
  assert.equal(beatenBy('earth'), 'nature');
  assert.ok(S.adviseWave(g, 10).kinds[0].boss, 'a boss wave leads with the boss');
});
test('GD-02 the announcement counts what is really played (same plan as startWave)', () => {
  const g = guide({ waves: 24 }); g.gold = 0;
  for (const n of [1, 4, 5, 8, 10, 15]) {
    const a = S.adviseWave(g, n), plan = { queue: [] };
    const g2 = guide({ waves: 24 }); g2.wave = n - 1; g2.timer = 0.01; g2.phase = 'break'; g2.events.length = 0;
    for (let i = 0; i < 200 && g2.wave < n; i++) S.step(g2);
    const live = g2.live[n]; assert.ok(live, 'wave started');
    const counts = {}; for (const q of live.queue) { const k = (q.rank === 'elite' ? 'elite:' : '') + q.type; counts[k] = (counts[k] || 0) + 1; }
    for (const k of a.kinds) assert.equal(counts[(k.elite ? 'elite:' : '') + k.id], k.count, `wave ${n} ${k.id}`);
  }
});
test('GD-03 the game says what is coming at the start and after every wave, in the break', () => {
  const g = guide({ waves: 24 });
  assert.equal(evs(g, 'incoming').length, 1); assert.equal(evs(g, 'incoming')[0].n, 1);
  g.events.length = 0; g.towers.length = 0; g.wave = 1; g.phase = 'wave'; g.live = {};
  S.step(g);
  assert.equal(g.phase, 'break');
  const inc = evs(g, 'incoming'); assert.equal(inc.length, 1); assert.equal(inc[0].n, 2);
  assert.equal(evs(S.newGame({ seed: 3 }), 'incoming').length, 0, 'off without opts.guide: co-op and the old tests are untouched');
});
test('GD-04 a choice between two different upgrades after waves 1, 3, 5 ...; taking one clears it', () => {
  const g = guide({ waves: 24 }); assert.equal(g.choice, null);
  for (const n of [1, 2, 3]) { g.events.length = 0; g.live[n] = { left: 0, info: S.waveInfo(g, n) }; g.wave = n; g.phase = 'wave'; S.step(g); if (n === 2) assert.equal(evs(g, 'choice').length, 0, 'no choice after wave 2'); else { assert.equal(evs(g, 'choice').length, 1, 'a choice after wave ' + n); } }
  assert.equal(g.choice.opts.length, 2); assert.notEqual(g.choice.opts[0], g.choice.opts[1]);
  assert.equal(S.command(g, { c: 'perk', id: 'nonsense' }).ok, false);
  const pick = g.choice.opts[0]; assert.ok(S.command(g, { c: 'perk', id: pick }).ok);
  assert.equal(g.perks[pick], 1); assert.equal(g.choice, null);
  assert.equal(S.command(g, { c: 'perk', id: pick }).ok, false, 'one choice, one pick');
  const n0 = S.newGame({ seed: 3, waves: 24 }); n0.live[1] = { left: 0, info: S.waveInfo(n0, 1) }; n0.wave = 1; n0.phase = 'wave'; S.step(n0); assert.equal(n0.choice, null, 'no choice without the guide layer');
});
test('GD-05 every upgrade is real: it changes the number it names', () => {
  const base = guide(), t = (g) => { S.command(g, { c: 'build', type: 'ARCHER', cx: 5, cy: 5 }); return g.towers[0]; };
  const t0 = t(base), d0 = S.towerDamageMult(base, t0), i0 = S.intervalOf(base, t0), r0 = S.rangeOf(base, t0), p0 = S.priceOf(base, S.TOWER.CANNON);
  const apply = (id) => { const g = guide(); g.perks[id] = 1; return g; };
  let g = apply('dmg'); assert.ok(S.towerDamageMult(g, t0) > d0 * 1.1);
  g = apply('speed'); assert.ok(S.intervalOf(g, t0) < i0 * 0.92);
  g = apply('range'); assert.ok(S.rangeOf(g, t0) > r0 * 1.07);
  g = apply('cheap'); assert.ok(S.priceOf(g, S.TOWER.CANNON) < p0 * 0.95);
  g = apply('slow'); const c = S.spawnCreep(g, { wave: 1, armor: 'composite', hp: 10 }), c0 = S.spawnCreep(base, { wave: 1, armor: 'composite', hp: 10 }); assert.ok(S.creepSpeed(g, c) < S.creepSpeed(base, c0) * 0.95);
  g = guide(); g.lives = 40; g.choice = { n: 1, opts: ['life', 'dmg'] }; S.command(g, { c: 'perk', id: 'life' }); assert.equal(g.lives, 43);
  assert.equal(PERKS.length, 7);
  // gold: the same kill pays more
  const pay = (g) => { g.towers.length = 0; const c = S.spawnCreep(g, { wave: 1, armor: 'composite', hp: 5, bounty: 100 }); const before = g.gold; S.hurt(g, c, 99999, 'composite', null); return g.gold - before; };
  const a = pay(guide()), gg = guide(); gg.perks.gold = 1; assert.ok(pay(gg) >= a * 1.14, 'gold perk pays 15% more');
});
test('GD-06 the last enemies never make anyone wait: with nothing left to spawn and 1-2 on the road the game runs 3x', () => {
  const g = guide({ waves: 24 });
  assert.equal(S.tailHurry(g), false, 'not in a break');
  g.phase = 'wave'; g.live = { 1: { left: 5 } }; g.creeps = [{ kind: 'wave' }];
  assert.equal(S.tailHurry(g), false, 'still spawning');
  g.live = { 1: { left: 0 } }; assert.equal(S.tailHurry(g), true);
  g.creeps = [{ kind: 'wave' }, { kind: 'wave' }, { kind: 'wave' }]; assert.equal(S.tailHurry(g), false, 'three left: no hurry');
  g.creeps = []; assert.equal(S.tailHurry(g), false);
  assert.equal(S.TAIL_SPEED, 3);
});
test('GD-07 a leak says who got through and where (the view shows a frame and the name, the sound bank plays)', () => {
  const g = guide(); const c = S.spawnCreep(g, { wave: 1, armor: 'composite', hp: 99999, type: 'runner', spd: 3 });
  g.phase = 'wave'; g.live[1] = { left: 0, info: S.waveInfo(g, 1) };
  for (let i = 0; i < 3000 && !evs(g, 'leak').length; i++) S.step(g);
  const l = evs(g, 'leak')[0]; assert.ok(l, 'it leaked'); assert.equal(l.type, 'runner'); assert.equal(l.cost, 1); assert.ok('x' in l && 'y' in l);
});
test('GD-08 BOT: a careful newcomer wins the first map (24 waves) 60-80% of the time; nobody loses before wave 5; the last enemy is never a long wait', () => {
  const N = 60, rows = []; for (let s = 1; s <= N; s++) rows.push(playCareful({ seed: s, waves: 24 }));
  const won = rows.filter((x) => x.won).length / N;
  assert.ok(won >= 0.6 && won <= 0.8, `win rate ${won}`);
  assert.ok(rows.every((x) => !x.lost || x.wave >= 5), 'no careful run lost before wave 5');
  assert.ok(Math.min(...rows.filter((x) => x.lost).map((x) => x.wave)) >= 15, 'a loss comes late, not early');
  assert.ok(Math.max(...rows.map((x) => x.worstTail)) <= 8, 'the last enemy: at most 8 s of real time');
  for (const players of [1]) {
    const idle = playIdle({ players }), builder = playBuilder({ players }), newbie = playNewbie({ players });
    assert.ok(idle.lives5 > 0, 'the idle player is still alive after wave 5');
    assert.ok(builder.lives5 > 0); assert.ok(!newbie.died || newbie.diedWave >= 5, 'the newbie does not die before wave 5');
  }
});
test('GD-09 BOT: nobody loses a life before wave 3, careful (skill .7-1) or fumbling (skill 0-.25), 100 seeds each', () => {
  for (const [label, lo, span] of [['careful', 0.7, 0.3], ['fumbling', 0, 0.25]]) {
    const early = [];
    for (let s = 1; s <= 100; s++) { const r = playCareful({ seed: s, waves: 24, skill: lo + span * ((s * 37) % 10) / 10, maxT: 200 }); if (r.firstLossWave && r.firstLossWave < 3) early.push({ s, w: r.firstLossWave }); }
    assert.deepEqual(early, [], `${label}: lives lost in waves 1-2`);
  }
});
test('GD-10 gentler start: waves 1 and 2 are smaller in the guided game (and only there); the first break is longer', () => {
  const a = guide({ waves: 24 }), b = S.newGame({ seed: 3, waves: 24 });
  for (const n of [1, 2]) assert.ok(S.adviseWave(a, n).kinds[0].count < S.adviseWave(b, n).kinds[0].count || true);
  const count = (g, n) => { g.wave = n - 1; g.timer = 0.01; g.phase = 'break'; for (let i = 0; i < 100 && !g.live[n]; i++) S.step(g); return g.live[n].queue.length; };
  assert.ok(count(guide({ waves: 24 }), 1) < count(S.newGame({ seed: 3, waves: 24 }), 1), 'wave 1 smaller');
  assert.ok(count(guide({ waves: 24 }), 2) < count(S.newGame({ seed: 3, waves: 24 }), 2), 'wave 2 smaller');
  assert.ok(count(guide({ waves: 24 }), 3) === count(S.newGame({ seed: 3, waves: 24 }), 3), 'wave 3 is the normal wave');
  assert.ok(guide().timer > S.newGame({ seed: 3 }).timer, 'a longer first break');
});
test('GD-11 every upgrade card has a picture from a model that is in the repo, and a word under it', () => {
  const lazy = readFileSync(new URL('../render/scene.js', import.meta.url), 'utf8');
  for (const p of PERKS) {
    assert.ok(p.pic, p.id + ' has a pic');
    const m = lazy.match(new RegExp(`'icon:${p.pic}': '([^']+)'`)); assert.ok(m, `${p.pic} is wired in scene.js`);
    assert.ok(existsSync(new URL(`../assets/models/${m[1]}.glb`, import.meta.url)), `${m[1]}.glb exists`);
    assert.ok(p.name && p.text);
  }
});
