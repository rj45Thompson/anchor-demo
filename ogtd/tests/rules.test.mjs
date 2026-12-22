// Rules tests, named by requirement id. Run: node --test ogtd/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as S from '../rules/sim.js';
import { TOWERS, WAVES } from '../rules/data.js';
import { multiplier, ELS } from '../rules/elements.js';

const G = (o = {}) => S.newGame(o);
const run = (g, secs) => { for (let i = 0; i < Math.round(secs * S.HZ); i++) S.step(g); return g; };
const dummy = (g, hp, extra = {}) => { const c = S.spawnCreep(g, { wave: 99, armor: 'composite', hp, ...extra }); c.stunUntil = 1e9; [c.x, c.y] = [500, 500]; return c; };
const park = (g) => { g.phase = 'idle'; return g; };
const tower = (g, type, x = 500, y = 500) => { const t = S.makeTower(g, type, 0, 0); t.x = x; t.y = y; t.busy = 0; g.towers.push(t); return t; };
const finish = (g, n) => { g.wave = n; g.phase = 'idle'; g.live[n] = { left: 0, info: S.waveInfo(g, n) }; S.step(g); };

test('WAV-01 wave counts', () => { assert.equal(G().last, 55); assert.equal(G({ express: true }).last, 30); });
test('WAV-02 [source rules] 30 creeps, one every 0.5 s', () => {
  const g = G({ source: true }); S.command(g, { c: 'call' }); S.step(g);
  run(g, 5); assert.ok(g.live[1].spawned >= 10 && g.live[1].spawned <= 12);
  run(g, 10.2); assert.equal(g.live[1].spawned, 30);
});
test('WAV-03 hp curve for all 55 waves', () => { const g = G(); for (const w of WAVES) assert.equal(S.waveHp(g, w.n), w.hp, 'wave ' + w.n); });
test('WAV-04 express hp', () => { const g = G({ express: true }); assert.equal(S.waveHp(g, 1), 200); assert.equal(S.waveHp(g, 2), 259); });
test('WAV-05 difficulty multiplies hp', () => {
  for (const [d, m] of [['normal', 1], ['hard', 1.3], ['veryhard', 1.6], ['insane', 2]]) assert.ok(Math.abs(S.waveInfo(G({ diff: d }), 10).hp - 303 * m) <= 1);
});
test('WAV-06 [source rules] break lengths', () => {
  const g = G({ source: true });
  assert.deepEqual([9, 12, 33, 47].map((n) => S.breakBefore(g, n)), [7, 8, 9, 10]);
  assert.equal(S.breakBefore(G({ diff: 'hard', source: true }), 3), 5); assert.equal(S.breakBefore(G({ diff: 'veryhard', source: true }), 3), 3);
});
test('WAV-07 [source rules] 30 s after every fifth wave, 60 s before the boss', () => {
  const g = G({ diff: 'insane', source: true });
  for (let n = 6; n <= 51; n += 5) assert.equal(S.breakBefore(g, n), 30);
  assert.equal(S.breakBefore(g, 56), 60);
});
test('WAV-08 [source rules] 30 s build period', () => { const g = G({ source: true }); run(g, 29.5); assert.equal(g.wave, 0); run(g, 1); assert.equal(g.wave, 1); assert.equal(G({ express: true }).timer, 45); });
test('WAV-09 next break waits for the last kill; call skips it', () => {
  const g = G(); S.command(g, { c: 'call' }); run(g, 16);
  g.creeps.splice(1); g.creeps[0].stunUntil = 1e9; run(g, 2); assert.equal(g.phase, 'wave');
  S.hurt(g, g.creeps[0], 1e9, 'composite', null); run(g, 0.2); assert.equal(g.phase, 'break');
  S.command(g, { c: 'call' }); S.step(g); assert.equal(g.wave, 2);
});
test('WAV-10 [source rules] rush: next break after spawning, +25% bounty', () => {
  const g = G({ rush: true, source: true }); S.command(g, { c: 'call' }); run(g, 16); assert.equal(g.phase, 'break');
  assert.equal(g.creeps[0].bounty, 1.25); run(g, 8); assert.equal(g.wave, 2);
});
test('WAV-11 chaos shuffles all but the last two, hp stays by slot', () => {
  const g = G({ chaos: true, seed: 7 }); assert.notDeepEqual(g.order, [...Array(55).keys()]);
  assert.deepEqual(g.order.slice(-2), [53, 54]);
  assert.deepEqual([...g.order].sort((a, b) => a - b), [...Array(55).keys()]);
  for (const n of [1, 9, 20]) if (S.waveInfo(g, n).ability !== 'bulky') assert.equal(S.waveInfo(g, n).hp, S.waveHp(g, n));
});
test('WAV-12 armour and ability per wave', () => { const g = G(); assert.equal(S.waveInfo(g, 8).armor, 'water'); assert.equal(S.waveInfo(g, 8).ability, 'regen'); });
test('WAV-13 base speed 300', () => { const g = G(); assert.equal(S.creepSpeed(g, S.spawnCreep(g, { wave: 1, armor: 'fire', hp: 10 })), 300); });
test('WAV-14 boss waves grow 1.3x and follow with no break', () => {
  const g = G(); assert.ok(Math.abs(S.waveInfo(g, 57).hp / S.waveInfo(g, 56).hp - 1.3) < 1e-6);
  g.wave = 56; g.phase = 'wave'; g.completed = 55; g.won = true;
  g.live[56] = { left: 0, spawned: 30, info: S.waveInfo(g, 56) }; S.step(g); S.step(g);
  assert.equal(g.wave, 57); assert.equal(g.phase, 'wave');
  run(g, 4.6); assert.deepEqual(g.creeps.filter((c) => c.kind === 'boss').slice(0, 5).map((c) => c.ability), S.BOSS_ABILITIES.slice(0, 5));
});

test('ECO-01 start', () => { assert.equal(G().gold, 250); assert.equal(G().picks, 1); assert.equal(G({ express: true }).gold, 600); assert.equal(G({ express: true }).picks, 2); });
test('ECO-02 bounty column', () => { const g = G(); for (const w of WAVES) assert.equal(S.waveBounty(g, w.n), w.bounty, 'wave ' + w.n); });
test('ECO-03 boss creeps give no gold', () => { const g = G(); const c = S.spawnCreep(g, { wave: 56, armor: 'composite', kind: 'boss', hp: 10, bounty: 99 }); S.hurt(g, c, 100, 'composite', null); assert.equal(g.gold, 250); });
test('ECO-04 income is the bounties', () => { const g = park(G()); for (let i = 0; i < 5; i++) S.hurt(g, dummy(g, 10, { bounty: 3 }), 100, 'composite', null); assert.equal(g.gold, 265); });
test('ECO-05 interest', () => {
  const g = park(G()); g.interest.on = true; g.gold = 1000; run(g, 15.1); assert.equal(g.gold, 1020);
  const h = park(G()); h.interest.on = true; h.gold = 49; run(h, 15.1); assert.equal(h.gold, 49);
  const k = G(); k.gold = 1000; run(k, 20); assert.equal(k.gold, 1000, 'no interest before wave 1');
});
test('ECO-06 a leak locks interest until that wave is cleared', () => {
  const g = G(); S.command(g, { c: 'call' }); run(g, 5); g.gold = 1000;
  g.creeps[0].d = g.board.length - 1; run(g, 0.3); assert.deepEqual(g.interest.leaked, [1]);
  for (const c of g.creeps) c.stunUntil = 1e9;
  g.live[1].gap = 1e9; g.live[1].cool = 1e9;
  const t0 = g.interest.t; run(g, 60); assert.equal(g.gold, 1000); assert.equal(g.interest.t, t0);
  g.live[1].left = 0; for (const c of [...g.creeps]) S.hurt(g, c, 1e9, 'composite', null);
  run(g, 0.2); assert.deepEqual(g.interest.leaked, []); assert.ok(g.interest.t < t0);
});
test('ECO-07 interest stops after 55 waves', () => { const g = park(G()); g.interest.on = true; g.completed = 55; g.gold = 1000; run(g, 31); assert.equal(g.gold, 1000); });
test('ECO-08 fractional gold banks', () => { const g = G(); S.addGold(g, 0.5); assert.equal(g.gold, 250); S.addGold(g, 0.5); assert.equal(g.gold, 251); });
test('ECO-09 sell values', () => {
  const g = G(); const t = tower(g, 'FIRE 2'); t.invested = 750; assert.equal(S.sellValue(g, t), 675);
  const a = tower(g, 'FIRE ARCHER'); a.invested = 225; assert.equal(S.sellValue(g, a), 221);
  const c = tower(g, 'ARCHER'); c.clone = true; assert.equal(S.sellValue(g, c), 0);
  const r = G({ random: true }); const rt = tower(r, 'FIRE 2'); rt.invested = 750; assert.equal(S.sellValue(r, rt), 750);
});
test('ECO-10 essence comes back on sell', () => {
  const g = park(G()); g.gold = 20000; g.essence = 1; for (const e of ELS) g.elem[e] = 1;
  const r = S.command(g, { c: 'build', type: 'PRISM', cx: 0, cy: 0 }); assert.ok(r.ok); assert.equal(g.essence, 0);
  run(g, 1.2); S.command(g, { c: 'sell', id: r.id }); assert.equal(g.essence, 1);
});
test('ECO-11 cancel refunds the step', () => {
  const g = park(G()); g.gold = 1000; g.elem.fire = 2;
  const r = S.command(g, { c: 'build', type: 'FIRE 1', cx: 0, cy: 0 }); run(g, 1.2);
  assert.ok(S.command(g, { c: 'upgrade', id: r.id, type: 'FIRE 2' }).ok); assert.equal(g.gold, 250);
  S.command(g, { c: 'cancel', id: r.id }); assert.equal(g.gold, 825); assert.equal(g.towers[0].type, 'FIRE 1');
  const b = S.command(g, { c: 'build', type: 'ARCHER', cx: 2, cy: 0 }); S.command(g, { c: 'cancel', id: b.id }); assert.equal(g.gold, 825);
});

test('ELM-01 upgrades need element levels', () => {
  const g = park(G()); g.gold = 5000; g.elem.fire = 1;
  const r = S.command(g, { c: 'build', type: 'FIRE 1', cx: 0, cy: 0 }); assert.ok(r.ok); run(g, 1.2);
  assert.equal(S.command(g, { c: 'upgrade', id: r.id, type: 'FIRE+EARTH 1' }).why, 'element');
  g.elem.earth = 1; assert.ok(S.command(g, { c: 'upgrade', id: r.id, type: 'FIRE+EARTH 1' }).ok);
});
test('ELM-02 eleven picks by wave 51; express every third wave', () => {
  const g = G(); for (let n = 1; n <= 51; n++) finish(g, n);
  assert.equal(g.picks, 11);
  const x = G({ express: true }); for (let n = 1; n <= 9; n++) finish(x, n);
  assert.equal(x.picks, 2 + 3);
});
test('ELM-03 and ELM-06 first pick is free, later picks summon a guardian', () => {
  const g = G(); assert.ok(S.command(g, { c: 'pick', el: 'fire' }).instant); assert.equal(g.elem.fire, 1);
  g.picks = 1; assert.equal(S.command(g, { c: 'pick', el: 'water' }).instant, false); assert.equal(g.elem.water, 0);
  const gd = g.creeps.find((c) => c.kind === 'guardian'); S.hurt(g, gd, 1e9, 'composite', null); assert.equal(g.elem.water, 1);
  const x = G({ express: true }); assert.ok(S.command(x, { c: 'pick', el: 'fire' }).instant); assert.ok(S.command(x, { c: 'pick', el: 'dark' }).instant);
});
test('ELM-04 guardian hp', () => {
  const g = G(); g.wave = 20; g.picksUsed = 1; S.command(g, { c: 'pick', el: 'water' });
  assert.equal(g.creeps[0].hp, 3038);
});
test('ELM-05 guardian leak costs 3 lives and it walks again', () => {
  const g = park(G()); g.picksUsed = 1; S.command(g, { c: 'pick', el: 'water' });
  g.creeps[0].d = g.board.length - 1; run(g, 0.2); assert.equal(g.lives, 47); assert.equal(g.creeps.length, 1); assert.ok(g.creeps[0].d < 100);
});
test('ELM-07 essence grants and conversion', () => {
  const g = G(); assert.equal(S.command(g, { c: 'essence' }).why, 'element');
  g.elem.fire = 3; assert.ok(S.command(g, { c: 'essence' }).ok); assert.equal(g.essence, 1);
  finish(g, 50); finish(g, 55); assert.equal(g.essence, 3);
});
test('ELM-08 random mode picks for you', () => { const g = G({ random: true, seed: 3 }); assert.equal(g.picks, 0); assert.equal(ELS.reduce((s, e) => s + g.elem[e], 0), 1); });

test('TWR-01 144 states', () => {
  assert.equal(TOWERS.length, 144);
  const n = (f) => TOWERS.filter(f).length;
  assert.equal(n((t) => t.fam === 'ARCHER' || t.fam === 'CANNON'), 14);
  assert.equal(n((t) => ELS.includes(t.fam.toLowerCase())), 24);
  assert.equal(n((t) => t.fam.split('+').length === 2), 45);
  assert.equal(n((t) => t.fam.split('+').length === 3), 60);
  assert.equal(n((t) => t.fam === 'PRISM'), 1);
});
test('TWR-02 upgrade keeps cell, kills and buffs', () => {
  const g = park(G()); g.gold = 1000; g.elem.fire = 1;
  const r = S.command(g, { c: 'build', type: 'ARCHER', cx: 2, cy: 3 }); run(g, 1.2);
  const t = g.towers[0]; t.kills = 40; t.buffDmg = { pct: 0.3, until: 999 };
  assert.ok(S.command(g, { c: 'upgrade', id: r.id, type: 'FIRE ARCHER' }).ok);
  assert.deepEqual([t.cx, t.cy, t.kills, t.buffDmg.pct, g.gold], [2, 3, 40, 0.3, 775]);
});
test('TWR-03 no shot during the 1 s build', () => {
  const g = park(G()); S.command(g, { c: 'build', type: 'ARCHER', cx: 2, cy: 3 });
  const c = dummy(g, 1e6); c.x = g.towers[0].x; c.y = g.towers[0].y + 100;
  run(g, 0.95); assert.equal(c.hp, 1e6); run(g, 0.6); assert.ok(c.hp < 1e6);
});
test('TWR-04 cannot build on the lane, outside or on a tower', () => {
  const g = G(); g.gold = 1000;
  assert.equal(S.command(g, { c: 'build', type: 'ARCHER', cx: 1, cy: 5 }).why, 'lane');
  assert.equal(S.command(g, { c: 'build', type: 'ARCHER', cx: -1, cy: 5 }).why, 'outside');
  assert.ok(S.command(g, { c: 'build', type: 'ARCHER', cx: 2, cy: 5 }).ok);
  assert.equal(S.command(g, { c: 'build', type: 'ARCHER', cx: 2, cy: 5 }).why, 'taken');
});
test('TWR-05 cannon splash 90 / 45 / 0', () => {
  const g = park(G());
  const a = dummy(g, 1000), b = dummy(g, 1000), c = dummy(g, 1000);
  a.x = 1050; b.x = 1150; c.x = 1250; a.y = b.y = c.y = 1000;
  S.splash(g, null, 1000, 1000, 90, 'composite', 100, 200);
  assert.deepEqual([1000 - a.hp, 1000 - b.hp, 1000 - c.hp], [90, 45, 0]);
});
test('TWR-06 every tower row against the requirement tables', (t) => {
  const p = process.env.OGTD_REQUIREMENTS;
  if (!p || !fs.existsSync(p)) return t.skip('set OGTD_REQUIREMENTS to the requirements file to run this');
  const sec = fs.readFileSync(p, 'utf8').split('### 4.2')[1].split('### 4.3')[0];
  let rows = 0;
  for (const line of sec.split('\n')) {
    const c = line.split('|').slice(1, -1).map((x) => x.trim().replace(/,/g, ''));
    const d = S.TOWER[c[0]]; if (!d) continue;
    rows++;
    assert.deepEqual([d.step, d.total, d.interval, d.range], [+c[2], +c[3], +c[5], +c[7]], c[0]);
    if (c[0] !== 'PRISM') assert.equal(d.dmg, c[4] === '-' ? 0 : +c[4], c[0]);
    assert.equal(d.splash ? d.splash.join('/') : '-', c[8], c[0]);
  }
  assert.equal(rows, 144);
});

test('DMG-01 one element each', () => { for (const t of TOWERS) assert.ok(['composite', ...ELS].includes(t.el), t.id); for (const w of WAVES) assert.ok(['composite', ...ELS].includes(w.armor)); });
test('DMG-02 all 49 pairs', () => {
  const k = ['composite', 'fire', 'water', 'nature', 'earth', 'light', 'dark'];
  const M = [[1, 1, 1, 1, 1, 1, 1], [.9, 1, .5, 2, 1, 1, 1], [.9, 2, 1, 1, 1, 1, .5], [.9, .5, 1, 1, 2, 1, 1], [.9, 1, 1, .5, 1, 2, 1], [.9, 1, 1, 1, .5, 1, 2], [.9, 1, 2, 1, 1, .5, 1]];
  k.forEach((a, i) => k.forEach((b, j) => assert.equal(multiplier(a, b), M[i][j], a + ' on ' + b)));
});
test('DMG-03 element, then the added-up amplifiers, then round', () => {
  const g = park(G()); const c = dummy(g, 1000, { armor: 'nature' }); c.amps.x = { pct: 0.1, until: 99 };
  S.hurt(g, c, 100, 'fire', null); assert.equal(1000 - c.hp, 220);
  S.hurt(g, c, 100, 'fire', null, { pure: true }); assert.equal(1000 - c.hp, 320);
});
test('DMG-04 slows multiply across sources, floor 50', () => {
  const g = G(); const c = S.spawnCreep(g, { wave: 1, armor: 'fire', hp: 10 });
  c.slows.a = { pct: 0.28, until: 9 }; c.slows.b = { pct: 0.52, until: 9 }; assert.equal(Math.round(S.creepSpeed(g, c)), 104);
  c.slows.c = { pct: 0.9, until: 9 }; assert.equal(S.creepSpeed(g, c), 50);
});

test('TGT-01 six modes', () => {
  const g = park(G()); const t = tower(g, 'ARCHER');
  const a = dummy(g, 300), b = dummy(g, 100), c = dummy(g, 200);
  a.x = 900; b.x = 600; c.x = 700;
  const got = Object.fromEntries(S.TARGET_MODES.map((m) => [m, S.pickTarget(g, t, m).id]));
  assert.deepEqual(got, { closest: b.id, farthest: a.id, lowest: b.id, highest: a.id, oldest: a.id, newest: c.id });
});
test('TGT-02 default modes', () => {
  const g = G(); const m = (id) => S.makeTower(g, id, 0, 0).mode;
  assert.equal(m('ARCHER'), 'closest'); assert.equal(m('FIRE 1'), 'highest'); assert.equal(m('WATER+EARTH 1'), 'lowest'); assert.equal(m('FIRE+WATER+NATURE 1'), 'farthest');
});
test('TGT-03 re-picks on every attack', () => {
  const g = park(G()); const t = tower(g, 'ARCHER'); const a = dummy(g, 1e6); a.x = 1000;
  run(g, 0.2); assert.equal(t.target, a.id);
  const b = dummy(g, 1e6); b.x = 600; run(g, 0.7); assert.equal(t.target, b.id);
});
test('TGT-04 search radius includes the tower radius', () => {
  const g = park(G()); const t = tower(g, 'ARCHER'); const c = dummy(g, 10);
  c.x = 500 + 900 + S.TOWER_RADIUS - 1; assert.ok(S.pickTarget(g, t)); c.x += 3; assert.equal(S.pickTarget(g, t), null);
});
test('TGT-05 a creep that just looped is skipped by oldest', () => {
  const g = park(G()); const t = tower(g, 'ARCHER'); const a = dummy(g, 10), b = dummy(g, 10);
  a.loopUntil = 10; assert.equal(S.pickTarget(g, t, 'oldest').id, b.id);
});

test('END-01 and END-02 [source rules] fifty lives; leaks loop with their hp', () => {
  const g = G({ source: true }); assert.equal(g.lives, 50);
  S.command(g, { c: 'call' }); run(g, 16);
  for (const c of g.creeps) c.d = g.board.length - 1;
  const hp = g.creeps.map((c) => c.hp); run(g, 0.3);
  assert.equal(g.lives, 20); assert.equal(g.creeps.length, 30); assert.deepEqual(g.creeps.map((c) => c.hp), hp);
});
test('END-03 at 0 lives nothing more spawns', () => {
  const g = G(); g.lives = 1; S.command(g, { c: 'call' }); run(g, 3);
  g.creeps[0].d = g.board.length - 1; run(g, 0.3); assert.equal(g.phase, 'lost');
  const n = g.creeps.length; run(g, 30); assert.equal(g.creeps.length, n);
});
test('END-04 clearing wave 55 wins; express wins at 30', () => {
  const g = G(); finish(g, 55); assert.ok(g.won);
  const x = G({ express: true }); finish(x, 30); assert.ok(x.won);
});

test('CRP-01 undead gets up once at half hp, bounty on the second death', () => {
  const g = park(G()); const c = dummy(g, 100, { ability: 'undead', bounty: 7 });
  S.hurt(g, c, 500, 'composite', null); assert.equal(g.gold, 250); assert.ok(!S.targetable(c));
  run(g, 3.1); assert.equal(c.hp, 50); S.hurt(g, c, 500, 'composite', null); assert.equal(g.gold, 257);
});
test('CRP-02 fast bursts to 750 for 1 s of every 4, ignoring slows', () => {
  const g = park(G()); const c = S.spawnCreep(g, { wave: 1, armor: 'fire', hp: 10, ability: 'fast' }); c.slows.a = { pct: 0.5, until: 99 };
  const seen = []; for (let i = 0; i < 9; i++) { run(g, i ? 1 : 0.5); seen.push(Math.round(S.creepSpeed(g, c))); }
  assert.deepEqual(seen, [150, 150, 150, 750, 150, 150, 150, 750, 150]);
});
test('CRP-03 regen 2.5%/s, at most 100% of max in total', () => {
  const g = park(G()); const c = dummy(g, 1000, { ability: 'regen' }); c.hp = 500;
  run(g, 10.05); assert.ok(Math.abs(c.hp - 750) < 15);
  c.healed = 990; c.hp = 100; run(g, 10); assert.ok(Math.abs(c.hp - 110) < 1);
});
test('CRP-04 healer heals nearby creeps 18% when it falls', () => {
  const g = park(G()); const h = dummy(g, 100, { ability: 'healer' }), a = dummy(g, 1000); a.hp = 500; a.x = h.x + 200;
  S.hurt(g, h, 500, 'composite', null); assert.equal(a.hp, 680);
});
test('CRP-05 bulky: 15 creeps, double hp, bounty and life loss', () => {
  const g = G(); const i = S.waveInfo(g, 28);
  assert.equal(i.count, 15); assert.equal(i.gap, 1); assert.ok(Math.abs(i.hp - 9932) <= 2); assert.equal(i.bounty, 36);
  park(g); const c = S.spawnCreep(g, { wave: 28, armor: 'nature', ability: 'bulky', hp: 10 }); c.d = g.board.length - 1; run(g, 0.2); assert.equal(g.lives, 48);
});
test('CRP-06 mechanical purges and shields', () => {
  const g = park(G()); const c = dummy(g, 1000, { ability: 'mechanical' });
  run(g, 6.1); assert.ok(c.immuneUntil > 0);
  c.slows.a = { pct: 0.5, until: 999 }; g.t = c.next - 0.01; S.step(g);
  assert.deepEqual(c.slows, {}); assert.equal(S.hurt(g, c, 100, 'composite', null), 0);
  run(g, 2.2); assert.equal(S.hurt(g, c, 100, 'composite', null), 100);
});
test('CRP-07 time lapse rewinds hp and position once', () => {
  const g = park(G()); const c = S.spawnCreep(g, { wave: 1, armor: 'composite', hp: 1000, ability: 'timelapse' });
  run(g, 6); const d0 = c.d; assert.equal(S.hurt(g, c, 800, 'composite', null), 0);
  assert.equal(c.hp, 1000); assert.ok(c.d < d0 - 1000);
  assert.equal(S.hurt(g, c, 800, 'composite', null), 800);
});
test('CRP-08 vengeance weakens nearby towers by 10%', () => {
  const g = park(G()); const t = tower(g, 'ARCHER'); const v = dummy(g, 10, { ability: 'vengeance' });
  S.hurt(g, v, 100, 'composite', t); const c = dummy(g, 1000); S.hurt(g, c, 100, 'composite', t); assert.equal(1000 - c.hp, 90);
});
test('CRP-09 split at half hp into two', () => {
  const g = park(G()); const c = dummy(g, 1000, { ability: 'split', bounty: 10 });
  S.hurt(g, c, 510, 'composite', null); assert.equal(g.creeps.length, 2); assert.deepEqual(g.creeps.map((q) => [q.max, q.bounty]), [[500, 5], [500, 5]]);
});
test('CRP-10 image makes a decoy that lasts 10 s', () => {
  const g = park(G()); dummy(g, 1000, { ability: 'image' }).stunUntil = 0;
  run(g, 5.2); assert.equal(g.creeps.filter((c) => c.kind === 'image').length, 1);
  g.creeps[0].next = 1e9; run(g, 10.2); assert.equal(g.creeps.filter((c) => c.kind === 'image').length, 0);
});

test('ARC-01 no three.js or DOM in the rules; same seed gives the same game', () => {
  const dir = new URL('../rules/', import.meta.url);
  for (const f of fs.readdirSync(dir)) assert.doesNotMatch(fs.readFileSync(new URL(f, dir), 'utf8'), /from ['"]three|document\.|window\.|Math\.random|Date\.now/);
  const play = () => {
    const g = G({ seed: 42 }); S.command(g, { c: 'pick', el: 'fire' });
    let cell = 0; const cells = [[2, 4], [3, 4], [2, 6], [3, 6], [2, 8], [3, 8], [5, 5], [6, 5], [5, 8], [6, 8], [0, 5], [0, 8]];
    for (let i = 0; i < 400 * S.HZ; i++) {
      if (i % 30 === 0 && cell < cells.length && g.gold >= 100) { S.command(g, { c: 'build', type: 'ARCHER', cx: cells[cell][0], cy: cells[cell][1] }); cell++; }
      S.step(g); g.events.length = 0;
    }
    return JSON.stringify(g);
  };
  assert.equal(play(), play());
});
test('a saved game continues exactly like the original', () => {
  const g = G({ seed: 5 }); g.gold = 2000; S.command(g, { c: 'build', type: 'CANNON', cx: 2, cy: 4 }); S.command(g, { c: 'call' }); run(g, 9);
  const h = JSON.parse(JSON.stringify(g)); run(g, 20); run(h, 20);
  assert.equal(JSON.stringify(g), JSON.stringify(h));
});
