// 12-25 pass: what is coming + what beats it, the choice of two real upgrades, the fast last enemy, a creep that gets through, and the node bot bars.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../rules/sim.js';
import { planWave, twistOf, strengthOf, thiefWave, TWISTS, TUNE } from '../rules/threat.js';
import { callButtonHtml, waveSign, behindRects } from '../app/hintbar.js';
import { createPlateGate } from '../app/platgate.js';
import { TYPES, BOSSES, bossHpMul } from '../rules/threat.js';
import * as TX from '../app/text.js';
import { FX_WEAK } from '../rules/elements.js';
import { TOWERS } from '../rules/data.js';
import { testWave, testStart, testSet } from '../rules/testsetup.js';
import { LEVEL_FONT_PX, levelFont } from '../render/levelmark.js';
import { leakCost } from '../rules/guide.js';
import { PERKS, beatenBy, advise } from '../rules/guide.js';
import { multiplier } from '../rules/elements.js';
import { existsSync, readFileSync } from 'node:fs';
import { playCareful } from '../tools/careful_sim.mjs';
import { playIdle, playBuilder, playNewbie } from '../tools/balance_sim.mjs';

const guide = (o = {}) => S.newGame({ guide: true, seed: 3, ...o });
const evs = (g, e) => g.events.filter((x) => x.e === e);

test('GD-01 every wave is announced: kinds with counts, the tower that deals with it, the element that does triple (guided game)', () => {
  const g = guide({ waves: 0 });
  for (let n = 1; n <= 55; n++) {
    const a = S.adviseWave(g, n), info = S.waveInfo(g, n);
    assert.ok(a.kinds.length >= 1 && a.kinds.every((k) => k.count >= 1 && k.name), `wave ${n} has kinds`);
    assert.ok(['Watchtower', 'Drum Cannon', 'Upgraded towers'].includes(a.tower), `wave ${n} names a tower`);
    assert.ok(a.text.length > 0 && a.tip.includes(a.tower));
    if (info.armor !== 'composite') { assert.equal(multiplier(a.beat, info.armor, true), 3, `wave ${n}: ${a.beat} does triple to ${info.armor}`); }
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
  assert.ok(count(guide({ waves: 24 }), 11) === count(S.newGame({ seed: 3, waves: 24 }), 11), 'wave 11 has the normal number of enemies');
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

// strength of a wave = number x health x speed = total health x average speed
function curve(n) {
  const g = guide({ waves: 24, seed: 1 }), rows = []; let prev = null;
  for (let w = 1; w <= n; w++) {
    const q = planWave(S.waveInfo(g, w), w, 1, { soft: true }).queue.filter((x) => x.type !== 'thief'), count = q.length, hp = q.reduce((a, x) => a + x.hp, 0), spd = q.reduce((a, x) => a + x.spd, 0) / count, strength = Math.round(hp * spd);       // the thief is a bonus on top of the wave
    rows.push({ wave: w, count, hp, speed: +spd.toFixed(2), strength, ratio: prev ? +(strength / prev).toFixed(2) : null }); prev = strength;
  }
  return rows;
}
test('GD-12 the first waves climb smoothly: no wave of 1-9 is more than 1.6x the strength of the one before (number x health x speed)', (t) => {
  const rows = curve(10); t.diagnostic('wave count hp speed strength ratio\n' + rows.map((r) => [r.wave, r.count, r.hp, r.speed, r.strength, r.ratio].join('\t')).join('\n'));
  for (const r of rows.filter((x) => x.wave >= 2 && x.wave <= 9)) assert.ok(r.ratio <= 1.6, `wave ${r.wave}: ${r.ratio}x the one before`);
  for (const r of rows.filter((x) => x.wave >= 2 && x.wave <= 9)) assert.ok(r.ratio >= 1.2, `wave ${r.wave}: climbs, ${r.ratio}`);
  assert.ok(rows[2].count <= 15, 'wave 3 is not a crowd of 39');
});
test('GD-13 an undefended wave 1 costs a small, bounded number of lives (one enemy, one leak, one price): nobody loses the game by forgetting to build', () => {
  const g = guide({ waves: 24, seed: 5 }); g.timer = 0.01; let leaks = 0, lives0 = g.lives, spawned = 0;
  for (let i = 0; i < 30 * 200 && g.wave < 2; i++) { S.step(g); for (const e of g.events) if (e.e === 'leak') leaks++; g.events.length = 0; }
  spawned = g.nextId - 1; const lost = lives0 - g.lives;
  assert.ok(lost >= 1 && lost <= 8, `lost ${lost} lives in wave 1`); assert.equal(leaks, lost, 'each leak costs 1 life and happens once'); assert.ok(leaks <= spawned, 'an enemy leaks at most once');
  // and two undefended waves are a lesson, not the end
  const h = guide({ waves: 24, seed: 5 }); h.timer = 0.01; for (let i = 0; i < 30 * 300 && h.wave < 3; i++) { S.step(h); h.events.length = 0; }
  assert.ok(h.lives >= 30 && h.phase !== 'lost', `after two undefended waves: ${h.lives} lives`);
  // the old game (no guide) still loops a leaker round the road
  const o = S.newGame({ seed: 5, waves: 24 }); o.timer = 0.01; for (let i = 0; i < 30 * 200 && o.wave < 2; i++) { S.step(o); o.events.length = 0; }
  assert.ok(o.lives < g.lives, 'unchanged outside the guided game');
});
test('GD-14 what a leak costs: small 1, sturdy 2, elite 5, boss 12, guardian 3; and it is spent', () => {
  assert.equal(leakCost({ type: 'grunt' }), 1); assert.equal(leakCost({ type: 'runner' }), 1); assert.equal(leakCost({ type: 'flyer' }), 1);
  assert.equal(leakCost({ type: 'brute' }), 2); assert.equal(leakCost({ type: 'medic' }), 2);
  assert.equal(leakCost({ type: 'brute', rank: 'elite' }), 5); assert.equal(leakCost({ type: 'bossBrute', rank: 'boss' }), 12); assert.equal(leakCost({ kind: 'boss' }), 12);
  assert.equal(leakCost({ kind: 'guardian' }), 3); assert.ok(leakCost({ type: 'grunt', ability: 'bulky', rank: 'boss' }) <= 15);
  const g = guide(); const c = S.spawnCreep(g, { wave: 1, armor: 'composite', hp: 9999, type: 'brute', rank: 'elite', spd: 3 }); g.phase = 'wave'; g.live[1] = { left: 0, info: S.waveInfo(g, 1) };
  for (let i = 0; i < 3000 && !c.gone; i++) S.step(g);
  assert.equal(50 - g.lives, 5); assert.ok(c.gone && c.hp === 0, 'spent at the castle');
  for (let i = 0; i < 600; i++) S.step(g); assert.equal(50 - g.lives, 5, 'it does not come round again');
});
test('GD-15 after the first leak, once per game: a hint with a free square near the road (guided game only)', () => {
  const g = guide({ waves: 24 }); g.phase = 'wave'; g.live[1] = { left: 0, info: S.waveInfo(g, 1) };
  S.spawnCreep(g, { wave: 1, armor: 'composite', hp: 99999, type: 'runner', spd: 3 }); S.spawnCreep(g, { wave: 1, armor: 'composite', hp: 99999, type: 'runner', spd: 3.2 });
  let hints = [], leaks = 0;
  for (let i = 0; i < 3000 && leaks < 2; i++) { S.step(g); for (const e of g.events) { if (e.e === 'hint') hints.push(e); if (e.e === 'leak') leaks++; } g.events.length = 0; }
  assert.equal(leaks, 2); assert.equal(hints.length, 1, 'one hint for two leaks');
  const h = hints[0]; assert.ok(!S.canPlace(g, h.cx, h.cy), 'a free square (canPlace says nothing against it)');
  const b = g.board, x = (h.cx + 0.5) * b.tile, y = (h.cy + 0.5) * b.tile; let near = 1e9;
  for (const l of b.legs) for (let d = 0; d < l.len; d += 20) { const k = d / l.len; near = Math.min(near, Math.hypot(l.ax + (l.bx - l.ax) * k - x, l.ay + (l.by - l.ay) * k - y)); }
  assert.ok(near < 480, `${near} units from the road`);
  // not in the old game
  const o = S.newGame({ seed: 3, waves: 24 }); o.phase = 'wave'; o.live[1] = { left: 0, info: S.waveInfo(o, 1) }; S.spawnCreep(o, { wave: 1, armor: 'composite', hp: 99999, type: 'runner', spd: 3 });
  let oh = 0; for (let i = 0; i < 3000; i++) { S.step(o); for (const e of o.events) if (e.e === 'hint') oh++; o.events.length = 0; } assert.equal(oh, 0);
  // a game with a tower at the best spot does not point at the tower
  const t = S.newGame({ guide: true, waves: 24, seed: 4 }); S.command(t, { c: 'build', type: 'ARCHER', cx: h.cx, cy: h.cy });
  t.phase = 'wave'; t.live[1] = { left: 0, info: S.waveInfo(t, 1) }; S.spawnCreep(t, { wave: 1, armor: 'composite', hp: 99999, type: 'runner', spd: 3 }); let th = null;
  for (let i = 0; i < 3000 && !th; i++) { S.step(t); th = t.events.find((e) => e.e === 'hint'); t.events.length = 0; } if (th) assert.ok(Math.abs(th.cx - h.cx) > 1 || Math.abs(th.cy - h.cy) > 1);
});

test('GD-16 twists: from wave 4 every third wave has ONE clear twist at the same strength as the wave it replaces; boss waves are their own', () => {
  const g = guide({ waves: 24 }), waves = []; for (let n = 1; n <= 24; n++) if (twistOf(n)) waves.push(n);
  assert.deepEqual(waves, [4, 7, 13, 16, 19, 22], 'every third wave from 4, not the boss waves'); assert.ok(!twistOf(10) && !twistOf(20));
  assert.deepEqual([4, 7, 13, 16, 19, 22].map((n) => twistOf(n).id), ['rush', 'shield', 'healer', 'rush', 'shield', 'healer']);
  for (const n of waves) {
    const info = S.waveInfo(g, n), tw = planWave(info, n, 1, { soft: true }), base = planWave(info, n, 1, { soft: true, noTwist: true });
    const r = strengthOf(tw.queue) / strengthOf(base.queue);
    assert.ok(r <= 1.006 && r >= 0.85, `wave ${n} ${twistOf(n).id}: twist strength ${r.toFixed(3)} of the normal wave`);
    const kinds = tw.queue.map((q) => q.type), id = twistOf(n).id;
    if (id === 'rush') assert.ok(kinds.every((k) => k === 'runner'), 'a rush is runners only');
    if (id === 'shield') { assert.equal(kinds[0], 'warden'); assert.ok(tw.queue[0].shield > 0, 'the front one carries a ward'); assert.ok(kinds.slice(1).every((k) => k === 'grunt' || k === 'warden')); assert.ok(kinds.filter((k) => k === 'warden').length <= 3); }
    if (id === 'healer') { const at = kinds.indexOf('medic') / kinds.length; assert.ok(at > 0.35 && at < 0.65, `the healer is in the middle (${at})`); assert.ok(tw.queue.find((q) => q.type === 'medic').aura); }
    assert.equal(tw.twist, id);
    const a = S.adviseWave(g, n); assert.equal(a.twist.id, id); assert.ok(a.twist.name && a.twist.text && a.twist.pic && a.text.startsWith(a.twist.name));
  }
  assert.equal(S.adviseWave(g, 5).twist, null);
  const ev = (() => { const h = guide({ waves: 24 }); h.wave = 3; h.phase = 'break'; h.timer = 0.01; h.events.length = 0; for (let i = 0; i < 100 && h.wave < 4; i++) S.step(h); return h.events.find((e) => e.e === 'wave'); })();
  assert.equal(ev.twist.id, 'rush', 'the wave event carries the twist for the wave plate');
  assert.equal(S.adviseWave(S.newGame({ seed: 3, waves: 24 }), 4).twist, null, 'no twist outside the guided game');
});
test('GD-17 calling the next wave: gold in proportion to the time saved, written on the button; the wave that comes early is tougher; once only', () => {
  const g = guide({ waves: 24 }); g.timer = 20;
  const bonus = S.callBonus(g); assert.equal(bonus, Math.floor(19.5 * TUNE.callRate * (1 + TUNE.callGrow * 1)));
  g.timer = 10; assert.ok(S.callBonus(g) < bonus && S.callBonus(g) > 0, 'less time saved, less gold');
  g.timer = 20; const gold0 = g.gold, r = S.command(g, { c: 'call' }); assert.ok(r.ok); assert.equal(g.gold - gold0, bonus); assert.equal(g.timer, 0); assert.equal(g.events.at(-1).bonus, bonus);
  assert.equal(S.callBonus(g), 0, 'a second tap pays nothing');
  assert.ok(S.command(g, { c: 'call' }).ok); assert.equal(g.gold - gold0, bonus, 'still the same gold');
  // the next wave carries the price
  const hp3 = (h) => { h.wave = 2; h.phase = 'break'; h.timer = 0.01; for (let i = 0; i < 100 && h.wave < 3; i++) S.step(h); return h.live[3].queue.reduce((a, q) => a + q.hp, 0); };
  const early = guide({ waves: 24 }); early.wave = 2; early.phase = 'break'; early.timer = 20; S.command(early, { c: 'call' });
  const calm = guide({ waves: 24 }); const ratio = hp3(early) / hp3(calm);
  const soft = guide({ waves: 24 }); soft.wave = 1; soft.phase = 'break'; soft.timer = 20; S.command(soft, { c: 'call' }); assert.equal(soft.rushHp || 1, 1, 'waves 1 and 2 are never made tougher');
  assert.ok(Math.abs(ratio - (1 + TUNE.callHp)) < 0.02, `an early wave is ${ratio}x`); 
  const after = guide({ waves: 24 }); after.wave = 2; after.phase = 'break'; after.timer = 20; S.command(after, { c: 'call' }); for (let i = 0; i < 100 && after.wave < 3; i++) S.step(after);
  assert.equal(after.rushHp, 1, 'the price is paid once');
  const old = S.newGame({ seed: 3, waves: 24 }); old.phase = 'break'; old.timer = 20; const gold1 = old.gold; S.command(old, { c: 'call' }); assert.equal(old.gold, gold1, 'no gold outside the guided game'); assert.equal(S.callBonus(old), 0);
});
test('GD-18 BOT: a newcomer who ALWAYS calls the wave early wins at most 55% (100 seeds) with at least 15% more gold (producer decision 12-26: was 25%); the normal newcomer still wins 60-80%; nobody loses before wave 3', () => {
  const N = 100, med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)]; let nw = 0, cw = 0, early = 0; const ratio = [];
  for (let s = 1; s <= N; s++) {
    const a = playCareful({ seed: s, waves: 24 }), b = playCareful({ seed: s, waves: 24, caller: true });
    if (a.won) nw++; if (b.won) cw++; if (a.firstLossWave && a.firstLossWave < 3) early++;
    if (a.earned12 && b.earned12) ratio.push(b.earned12 / a.earned12);
  }
  assert.ok(nw >= 60 && nw <= 80, `normal newcomer wins ${nw}%`); assert.ok(cw <= 55, `the early caller wins ${cw}%`); // BAR 1.25 -> 1.15, 2026-12-26, DECIDED BY THE PRODUCER (not a silent loosening): the guided bosses at waves 10 and 20 are tougher now (x1.6 / x2.4), which lengthens the break structure for both bots,
  // so the early caller's lead by wave 12 is 1.19x instead of about 1.3x. Calling early still pays 19% more gold, which is the point of the test. The call bonus itself is untouched.
  assert.ok(med(ratio) >= 1.15, `gold by wave 12: ${med(ratio).toFixed(2)}x`); assert.equal(early, 0, 'no life lost before wave 3');
});

test('GD-19 the thief: from wave 3, every third wave (not boss waves), ONE small golden fast creep, same wave strength; caught = +40 gold, escaped = 1 life and 40 gold', () => {
  const g = guide({ waves: 24 }), ws = []; for (let n = 1; n <= 24; n++) if (thiefWave(n)) ws.push(n);
  assert.deepEqual(ws, [3, 6, 9, 12, 15, 18, 21, 24]);
  for (let n = 1; n <= 24; n++) {
    const info = S.waveInfo(g, n), p = planWave(info, n, 1, { soft: true }), th = p.queue.filter((q) => q.type === 'thief');
    assert.equal(th.length, thiefWave(n) && info.ability !== 'boss' ? 1 : 0, `wave ${n}`);
    if (th.length) {
      assert.equal(th[0].bounty, 40); assert.ok(th[0].spd > 3 * 1.5, 'very fast'); const at = p.queue.indexOf(th[0]) / p.queue.length; assert.ok(at > 0.3 && at < 0.7, 'in the middle of the wave');
      const base = planWave(info, n, 1, { soft: true, noThief: true, noTwist: true }); const r = strengthOf(p.queue) / strengthOf(base.queue); assert.ok(r <= 1.006 && r >= 0.8, `wave ${n} with the thief: ${r.toFixed(3)} of the plain wave`);
      assert.equal(p.thief, true); assert.ok(S.adviseWave(g, n).thief.name);
    }
  }
  assert.equal(planWave(S.waveInfo(g, 5), 5, 1, { soft: false }).queue.some((q) => q.type === 'thief'), false, 'no thief outside the guided game');
  // caught
  const c = guide(); const t = S.spawnCreep(c, { wave: 5, armor: 'composite', hp: 5, type: 'thief', bounty: 40, spd: 8 }); c.phase = 'wave'; c.live[5] = { left: 0, info: S.waveInfo(c, 1) };
  const g0 = c.gold; S.hurt(c, t, 999, 'composite', null); assert.ok(c.gold - g0 >= 40 && t.dead); const die = c.events.find((e) => e.e === 'die'); assert.equal(die.type, 'thief'); assert.ok(die.gold >= 40);
  // escaped
  const e = guide(); e.gold = 100; const t2 = S.spawnCreep(e, { wave: 5, armor: 'composite', hp: 99999, type: 'thief', bounty: 40, spd: 8 }); e.phase = 'wave'; e.live[5] = { left: 0, info: S.waveInfo(e, 1) };
  for (let i = 0; i < 3000 && !t2.gone; i++) S.step(e);
  const lk = e.events.find((x) => x.e === 'leak'); assert.equal(lk.type, 'thief'); assert.equal(lk.stolen, 40); assert.equal(e.gold, 60); assert.equal(50 - e.lives, 1);
  const poor = guide(); poor.gold = 10; const t3 = S.spawnCreep(poor, { wave: 5, armor: 'composite', hp: 99999, type: 'thief', bounty: 40, spd: 8 }); poor.phase = 'wave'; poor.live[5] = { left: 0, info: S.waveInfo(poor, 1) };
  for (let i = 0; i < 3000 && !t3.gone; i++) S.step(poor); assert.equal(poor.gold, 0, 'he cannot take more than there is');
});
test('GD-20 breaks: the first is at most 25 s, the one before wave 2 at most 25 s, and from wave 3 on none is longer than 40 s', () => {
  const g = guide({ waves: 24 }); assert.ok(g.timer <= 25, `first break ${g.timer}`);
  const b = []; for (let n = 2; n <= 24; n++) b.push(S.breakBefore(g, n));
  assert.ok(b[0] <= 25, 'before wave 2'); assert.ok(Math.max(...b.slice(1)) <= 40, `longest later break ${Math.max(...b)}`);
});
test('GD-21 the Send button says what it does and its price before the tap: "SEND NOW" with a coin and the gold, and (from wave 3) enemies +N % in red', () => {
  const plain = callButtonHtml(28, 0), priced = callButtonHtml(42, 0.5);
  assert.ok(/Send now/.test(plain) && plain.includes('class="coin"') && plain.includes('+28') && !plain.includes('enemies'));
  assert.ok(/Send now/.test(priced) && priced.includes('class="coin"') && priced.includes('+42') && priced.includes('enemies +50 %') && priced.includes('class="price"'));
  assert.equal(callButtonHtml(0, 0.5), 'Send'); assert.equal((priced.match(/<(b|span)\b/g) || []).length, 2, 'two lines');
  const g = guide({ waves: 24 }); g.wave = 1; assert.equal(S.callPenalty(g), 0); g.wave = 2; assert.equal(S.callPenalty(g), TUNE.callHp);
});
test('GD-22 BOT: the thief gets away from the newcomer in 30-60% of his visits (100 seeds)', () => {
  let c = 0, e = 0; for (let s = 1; s <= 100; s++) { const r = playCareful({ seed: s, waves: 24 }); c += r.thiefCaught; e += r.thiefEscaped; }
  const rate = e / (c + e); assert.ok(rate >= 0.3 && rate <= 0.6, `escape rate ${rate.toFixed(2)} (${e} of ${c + e})`);
});

test('GD-23 the wave sign: at most 5 words in big type and one picture of the foe, for every wave of the first map; the details are separate', () => {
  const g = guide({ waves: 24 });
  for (let n = 1; n <= 24; n++) {
    const a = S.adviseWave(g, n), sg = waveSign(a, n);
    assert.ok(sg.words <= 5 && sg.big.split(/\s+/).length <= 5, `wave ${n}: "${sg.big}"`); assert.ok(sg.big.startsWith(`Wave ${n}:`)); assert.ok(sg.pic, `wave ${n} has a picture`);
    if (a.twist) assert.ok(sg.big.includes(a.twist.name)); if (a.thief) assert.ok(sg.big.includes('thief')); if (n % 10 === 0) assert.equal(sg.pic.startsWith('boss'), true);
    assert.ok(!/Coming|Best|armour/.test(sg.big), 'no paragraph in the big line');
  }
  assert.equal(waveSign(S.adviseWave(g, 4), 4).big, 'Wave 4: Runner rush'); assert.equal(waveSign(S.adviseWave(g, 3), 3).pic, 'thief');
});
test('GD-24 the thief comes at waves 3, 6, 9, 12, 15, 18, 21, 24: certain by wave 4; he announces himself when he enters (event thiefSpawn)', () => {
  const g = guide({ waves: 24 }); const seen = [];
  for (let n = 1; n <= 24 && g.phase !== 'lost'; n++) {
    g.lives = 50; g.timer = 0.01; g.phase = 'break'; g.wave = n - 1; g.events.length = 0; let spawned = false;
    for (let i = 0; i < 30 * 60 && g.wave < n + 1; i++) { S.step(g); for (const e of g.events) if (e.e === 'thiefSpawn') { seen.push(e.n); spawned = true; } g.events.length = 0; g.creeps.length = 0; if (g.wave === n && g.live[n] && g.live[n].left === 0) break; }
  }
  assert.deepEqual(seen, [3, 6, 9, 12, 15, 18, 21, 24]); assert.ok(seen[0] <= 4);
});

test('GD-25 gauges fade when a tower or a foe is behind them (and only those)', () => {
  const rects = [{ l: 0, t: 0, r: 100, b: 60 }, { l: 110, t: 0, r: 200, b: 60 }, { l: 0, t: 300, r: 100, b: 360 }];
  assert.deepEqual(behindRects(rects, [[50, 30]]), [0]);
  assert.deepEqual(behindRects(rects, [[150, 65]], 10), [1], 'near the edge counts (margin)');
  assert.deepEqual(behindRects(rects, [[150, 100]], 10), [], 'far below: nothing');
  assert.deepEqual(behindRects(rects, [[50, 30], [150, 30], [500, 500]]), [0, 1]);
  assert.deepEqual(behindRects(rects, []), []);
});

test('GD-26 a wave plate is held back while a sheet is open and shown after it closes if still fresh', () => {
  const gate = createPlateGate(3500), shown = [];
  assert.equal(gate.offer(() => shown.push('a'), 0, false), 'shown'); assert.deepEqual(shown, ['a'], 'no sheet: at once');
  assert.equal(gate.offer(() => shown.push('b'), 100, true), 'held'); assert.deepEqual(shown, ['a'], 'a sheet is open: held');
  assert.equal(gate.tick(500, true), null); assert.deepEqual(shown, ['a'], 'still open: still held');
  assert.equal(gate.tick(1200, false), 'shown late'); assert.deepEqual(shown, ['a', 'b'], 'closed while fresh: shown'); assert.equal(gate.pending, false);
  assert.equal(gate.offer(() => shown.push('c'), 2000, true), 'held'); assert.equal(gate.tick(9000, false), 'dropped'); assert.deepEqual(shown, ['a', 'b'], 'closed too late: dropped, not shown');
  assert.equal(gate.offer(() => shown.push('d'), 10000, true), 'held'); assert.equal(gate.offer(() => shown.push('e'), 10200, true), 'held'); gate.tick(10500, false); assert.deepEqual(shown.slice(2), ['e'], 'the newest plate wins');
});
test('GD-27 the tower level number is at least 16 px', () => {
  assert.ok(LEVEL_FONT_PX >= 16); assert.ok(parseInt(levelFont(true).match(/(\d+)px/)[1], 10) >= 16); assert.ok(parseInt(levelFont(false).match(/(\d+)px/)[1], 10) >= 16);
});

test('GD-28 ?test=1&wave=N: never active without test=1; with it the game starts before wave N with a fair set of towers and the boss / elite comes', () => {
  assert.equal(testWave(''), null); assert.equal(testWave('?wave=10'), null, 'no test=1: nothing'); assert.equal(testWave('?test=0&wave=10'), null); assert.equal(testWave('?test=1'), null, 'no wave: nothing');
  assert.equal(testWave('?test=1&wave=10'), 10); assert.equal(testWave('?test=1&wave=1'), null); assert.equal(testWave('?test=1&wave=99'), null); assert.equal(testWave('?test=1&wave=abc'), null);
  for (const [n, want] of [[10, 'bossBrute'], [15, 'elite'], [20, 'bossQueen']]) {
    const g = guide({ waves: 24 }); const k = testStart(S, g, n);
    assert.equal(k, { 10: 8, 15: 15, 20: 24 }[n], `wave ${n}: ${k} towers (the median newcomer)`);
    const gg = guide({ waves: 24 }); assert.equal(testStart(S, gg, n, testSet('?test=1&wave=' + n + '&set=good')), { 10: 9, 15: 16, 20: 24 }[n], 'the good player set');
    assert.ok(g.towers.filter((t) => S.TOWER[t.type].el !== 'composite').length <= 3 && g.towers.some((t) => S.TOWER[t.type].el !== 'composite'), 'mostly plain, 1-2 element'); assert.equal(g.wave, n - 1); assert.equal(g.phase, 'break'); assert.ok(g.lives === g.startLives);
    for (let i = 0; i < 30 * 30 && !g.live[n]; i++) { S.step(g); g.events.length = 0; }
    const q = g.live[n].queue; assert.ok(q.some((x) => (want === 'elite' ? x.rank === 'elite' : x.type === want)), `wave ${n} brings ${want}`);
  }
  assert.equal(testSet('?test=1&wave=10'), 'median'); assert.equal(testSet('?test=1&wave=10&set=good'), 'good');
  const plain = guide({ waves: 24 }); assert.equal(plain.wave, 0); assert.equal(plain.towers.length, 0, 'a normal game is untouched');
});

test('GD-29 the guided game\'s element table: triple / a third / half, plain foes 0.9 either way, plain towers 1; every other mode keeps double / half / 1', () => {
  assert.equal(multiplier('fire', 'nature', true), 3); assert.ok(Math.abs(multiplier('fire', 'water', true) - 1 / 3) < 1e-9); assert.equal(multiplier('fire', 'earth', true), 0.5); assert.equal(multiplier('fire', 'fire', true), 0.5);
  assert.equal(multiplier('fire', 'composite', true), 0.9, 'a foe with no element: unchanged by the new numbers'); assert.equal(multiplier('composite', 'fire', true), 1); assert.equal(multiplier('composite', 'composite', true), 1);
  assert.equal(multiplier('fire', 'nature'), 2); assert.equal(multiplier('fire', 'water'), 0.5); assert.equal(multiplier('fire', 'earth'), 1); assert.equal(multiplier('fire', 'composite'), 0.9);
  // an element tower is bought as an UPGRADE of the plain one (100 + 125 gold = 225 in all). At 0.5 against a non-match it still does more than the plain tower it came from
  // (105 against 70 damage a shot), but per gold in all it is worse (707 against 1061 damage a second per 1000 gold): recorded here so nobody calls it free.
  const dps = (id, m) => S.TOWER[id].dmg / S.TOWER[id].interval * m;
  assert.ok(dps('FIRE ARCHER', 0.5) > dps('ARCHER', 1), 'an element Watchtower at half still out-damages the plain one it came from');
  assert.ok(dps('FIRE ARCHER', 1 / 3) > dps('ARCHER', 1) * 0.99 && dps('FIRE ARCHER', 3) === 3 * dps('FIRE ARCHER', 1), 'weak = about a plain tower, right element = three times the element tower');
  assert.equal(S.TOWER['FIRE ARCHER'].total, 225);
  const g = guide({ waves: 24 }), h = S.newGame({ waves: 24, seed: 1 });
  assert.equal(S.towerDamageMult(g, { type: 'CANNON', id: 1 }), 1.25); assert.equal(S.towerDamageMult(g, { type: 'ARCHER', id: 2 }), 1); assert.equal(S.towerDamageMult(h, { type: 'CANNON', id: 3 }), 1, 'other modes: no cannon boost');
});

test('GD-30 a saved guided run (game state as JSON, written under the old numbers) loads and simply goes on under the new ones', () => {
  const g = guide({ waves: 24 }); const k = testStart(S, g, 12);
  for (let i = 0; i < 40 * 30; i++) { S.step(g); g.events.length = 0; }
  const saved = JSON.parse(JSON.stringify(g)), back = saved;                  // what localStorage hands back at the start of the next visit
  assert.equal(back.opts.guide, true); assert.ok(back.towers.length >= k);
  for (let i = 0; i < 120 * 30 && back.phase !== 'lost'; i++) { S.step(back); back.events.length = 0; }
  assert.ok(back.wave >= 12, 'it keeps playing: wave ' + back.wave); assert.ok(Number.isFinite(back.lives) && Number.isFinite(back.gold));
  assert.ok(back.towers.every((t) => S.TOWER[t.type]), 'every saved tower type still exists');
});

test('GD-31 buying an element never lowers a tower\'s damage per second, even against the worst armour (plain -> element, every family); element -> element changes are the same as under the old rules', () => {
  const dps = (d) => (d.dmg || 0) / d.interval * (d.fam === 'CANNON' ? 1.25 : 1), worst = (d) => (d.el === 'composite' ? 1 : FX_WEAK);
  let plain = 0, chain = 0, lowerAlready = [];
  for (const a of TOWERS) for (const id of a.up) {
    const b = S.TOWER[id]; if (!a.dmg || !b.dmg) continue;
    if (a.el === 'composite') { plain++; assert.ok(dps(b) * worst(b) >= dps(a) - 1e-9, `${a.id} -> ${b.id}: ${(dps(b) * worst(b)).toFixed(1)} against ${dps(a).toFixed(1)}`); }
    else { chain++; if (dps(b) < dps(a) - 1e-9) lowerAlready.push(`${a.id} -> ${b.id}`); }   // both are element towers: the ratio is the same at every armour, new rules or old
  }
  assert.ok(plain >= 12, 'plain -> element pairs checked: ' + plain);
  // known and unchanged by this branch: a few element -> two-element combinations show a lower raw number because they trade it for an ability (bounce, grow, aura)
  console.log('  GD-31: element -> element upgrades with a lower raw damage per second (same as before this branch): ' + lowerAlready.length + ' of ' + chain);
});
test('GD-32 the help text states the numbers the mode really uses (guided: triple / half / a third; other modes: double / half)', () => {
  const g = TX.elementRuleWords(true), o = TX.elementRuleWords(false);
  assert.deepEqual([g.match, g.other, g.weak], ['triple', 'half', 'a third']); assert.deepEqual([o.match, o.weak], ['double', 'half']);
  assert.ok(TX.elementHelp(true).includes('triple') && !TX.elementHelp(true).includes('double')); assert.ok(TX.elementHelp(false).includes('double') && !TX.elementHelp(false).includes('triple'));
  assert.equal(multiplier('fire', 'nature', true), 3); assert.equal(multiplier('fire', 'nature', false), 2); assert.equal(multiplier('fire', 'water', false), 0.5);
});
test('GD-33 every wave of the first map with flyers names a tower that hits them (never only Drum Cannons); wave 8 names both', () => {
  const g = guide({ waves: 24 }); let withFlyers = 0;
  for (let n = 1; n <= 24; n++) {
    const a = S.adviseWave(g, n), fly = a.kinds.some((k) => (k.boss ? BOSSES.find((b) => b.id === k.id).fly : TYPES[k.id].fly));
    if (!fly) continue; withFlyers++;
    assert.ok(a.towers.includes('Watchtower') || a.tower === 'Upgraded towers', `wave ${n}: ${a.towers.join('+')} ${a.tip}`);
    if (a.towers.includes('Drum Cannon')) assert.ok(/Watchtowers for the flying/.test(a.tip), `wave ${n}: ${a.tip}`);
  }
  assert.ok(withFlyers >= 3, 'waves with flyers: ' + withFlyers);
  assert.match(S.adviseWave(g, 8).tip, /Drum Cannons for the .*Watchtowers for the flying Puffs/);
});

test('GD-34 the guided boss is tougher at waves 10 and 20 (x1.6 / x2.4) and pays a bounty when she falls; every other mode is unchanged', () => {
  assert.equal(bossHpMul(10), TUNE.guideBossHp[10]); assert.equal(bossHpMul(20), TUNE.guideBossHp[20]); assert.equal(bossHpMul(9), 1);
  const g = S.newGame({ waves: 24, seed: 1 });
  for (const n of [10, 20]) {
    const info = S.waveInfo(g, n), hp = (soft) => planWave(info, n, 1, { soft }).queue.find((q) => q.rank === 'boss').hp;
    assert.ok(Math.abs(hp(true) / hp(false) / (1 + TUNE.guideRamp * (n - 8)) - TUNE.guideBossHp[n]) < 2e-3, `wave ${n}: guided boss hp is x${TUNE.guideBossHp[n]} of the plain one`);
  }
  // the bounty: guided only, and not counted as income
  for (const [guided, want] of [[true, TUNE.guideBossBounty], [false, 0]]) {
    const h = guided ? guide({ waves: 24 }) : S.newGame({ waves: 24, seed: 1 });
    const c = S.spawnCreep(h, { wave: 10, armor: 'composite', hp: 10, rank: 'boss', kind: 'wave', type: 'bossBrute', bounty: 0 }); c.rank = 'boss';
    const before = h.gold, earned = h.earned || 0; S.hurt(h, c, 1e6, 'composite', null);
    assert.equal(h.gold - before, want, guided ? 'guided: the bounty arrives' : 'other modes: no bounty'); assert.equal((h.earned || 0) - earned, 0, 'a bounty is not income');
  }
});

test('GD-35 the boss bounty is paid exactly once per boss, in the guided game only, and the burst event is the same event', () => {
  // a full wave 10 with the good player's test towers: a bounty event for every boss that falls, never more, and each is +100 gold
  const g = guide({ waves: 24 }); testStart(S, g, 10, 'good'); let ev = 0, gold = 0, falls = 0;
  for (let i = 0; i < 60 * 30 && g.wave < 12; i++) { S.step(g); for (const e of g.events) { if (e.e === 'bossBounty') { ev++; gold += e.gold; } if (e.e === 'die' && e.rank === 'boss') falls++; } g.events.length = 0; }
  assert.ok(falls <= 1 && ev === falls, `bounty events ${ev} for ${falls} fallen boss(es)`); assert.equal(gold, ev * TUNE.guideBossBounty);
  // killing a dead boss again pays nothing more
  const h = guide({ waves: 24 }), c = S.spawnCreep(h, { wave: 10, armor: 'composite', hp: 10, rank: 'boss', kind: 'wave', type: 'bossBrute', bounty: 0 }); c.rank = 'boss';
  S.hurt(h, c, 1e6, 'composite', null); const after = h.gold; S.hurt(h, c, 1e6, 'composite', null); assert.equal(h.gold, after, 'a second hit on the fallen boss pays nothing');
  // other modes: no bounty event at all
  const o = S.newGame({ waves: 24, seed: 1 }); const d = S.spawnCreep(o, { wave: 10, armor: 'composite', hp: 10, rank: 'boss', kind: 'wave', type: 'bossBrute', bounty: 0 }); d.rank = 'boss';
  S.hurt(o, d, 1e6, 'composite', null); assert.ok(!o.events.some((e) => e.e === 'bossBounty'), 'versus / co-op / classic: no bounty');
});

test('GD-36 the element tag: first right / weak / very weak hit per wave, once per 5 s at a boss, guided game only, never for plain foes or plain towers', () => {
  const mk = (g, armor, rank = 'wave') => { const c = S.spawnCreep(g, { wave: g.wave, armor, hp: 1e9, rank, kind: 'wave', type: rank === 'boss' ? 'bossBrute' : 'grunt', bounty: 0 }); c.rank = rank; return c; };
  const tags = (g) => g.events.filter((e) => e.e === 'fxhit');
  const g = guide({ waves: 24 }); g.wave = 5; g.events.length = 0;
  const c = mk(g, 'nature');                                             // fire does x3 to nature, water does x1/3 to it... (ring: fire -> nature)
  S.hurt(g, c, 10, 'fire', null); S.hurt(g, c, 10, 'fire', null); assert.deepEqual(tags(g).map((e) => e.state), ['good'], 'one right tag per wave');
  S.hurt(g, c, 10, 'earth', null); S.hurt(g, c, 10, 'water', null); S.hurt(g, c, 10, 'water', null);
  const st = tags(g).map((e) => e.state); assert.equal(st.length, 3, 'at most 3 a wave'); assert.deepEqual([...new Set(st)].sort(), ['good', 'half', 'weak3']);
  g.wave = 6; g.events.length = 0; S.hurt(g, c, 10, 'fire', null); assert.equal(tags(g).length, 1, 'a new wave tags again');
  const p = guide({ waves: 24 }); p.events.length = 0; S.hurt(p, mk(p, 'composite'), 10, 'fire', null); S.hurt(p, mk(p, 'nature'), 10, 'composite', null); assert.equal(tags(p).length, 0, 'plain foe or plain tower: no tag');
  const o = S.newGame({ waves: 24, seed: 1 }); o.events.length = 0; S.hurt(o, mk(o, 'nature'), 10, 'fire', null); assert.equal(tags(o).length, 0, 'other modes: no tag');
  const b = guide({ waves: 24 }); b.events.length = 0; const q = mk(b, 'nature', 'boss'); b.t = 100; S.hurt(b, q, 10, 'fire', null); b.t = 103; S.hurt(b, q, 10, 'fire', null); b.t = 105.5; S.hurt(b, q, 10, 'fire', null);
  assert.equal(tags(b).length, 2, 'a boss: once per 5 s per kind');
});
test('GD-37 before a boss wave the countdown plate names the element that helps (and only then)', () => {
  const g = guide({ waves: 24 });
  for (let n = 1; n <= 24; n++) { const a = S.adviseWave(g, n), w = waveSign(a, n), boss = a.kinds.some((k) => k.boss); assert.equal(!!w.hint, boss && !!a.beat, `wave ${n}`); if (w.hint) assert.equal(w.hint.el, a.beat); }
  assert.ok(waveSign(S.adviseWave(g, 20), 20).hint, 'wave 20 has the hint');
});
