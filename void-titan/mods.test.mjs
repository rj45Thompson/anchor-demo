// BossRipperPro mods: the format refuses what it must, a good mod loads, and every rule a mod sets really changes the fight.
// Each effect is measured the same way twice, once on the normal game and once with the mod, by stepping the real sim.
import {ROSTER, BOSSES, newState, addHero, step, cpuInput, pickBoss, forceAttack, snapshot, setHeroCh, rushNext, WORLD_SPEED} from './sim.js';
import {SCHEMA, validateMod, applyMod, compileMod, summarizeMod, ModRefused, ATTACK_IDS, BOSS_IDS, MAX_MOD_BYTES} from './mods.js';
import {EXAMPLES} from './mod_examples.js';
export let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL mods:', m); } };
const DT = 1 / 60;
// the same data whatever order its keys were written in
const canon = (v) => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((q) => [q, x[q]])) : x);
const base = (extra = {}) => ({format: 'bossripper-mod', version: 1, name: 'Test', ...extra});
let nRefused = 0;
const refused = (m, want, label) => {
  nRefused++;
  const v = validateMod(m);
  ok(!v.ok, label + ': was accepted');
  if (!v.ok) ok(v.errors.some((e) => e.includes(want)), label + ': no reason mentions "' + want + '": ' + JSON.stringify(v.errors));
};
const ch = (n) => ROSTER.findIndex((r) => r.n === n);
// sig-pool-empty tick: a fallen boss sinks for 4.2 s of WORLD time (sim.js updBoss 'dying'), which is 4.2 / WORLD_SPEED real seconds since
// the world was paced down; the old fixed 400 steps (6.7 s) ran out before the fight ended. 1 s of slack for the killing hit.
const KILL_STEPS = Math.ceil((4.2 / WORLD_SPEED + 1) / DT);
function quiet(mod, hero = 'Storm', boss = 'champion') {
  const S = newState(); if (mod) applyMod(S, mod);
  const h = addHero(S, {ch: ch(hero)}); pickBoss(S, boss);
  Object.assign(S.boss, {state: 'idle', st: 0, rise: S.boss.rest, next: 999, supT: 999});
  for (let i = 0; i < 10; i++) { step(S, DT, {[h.id]: {pc: {...h.pc}}}); S.fx.length = 0; }
  return {S, h};
}
const idle = (S, h, n) => { for (let i = 0; i < n; i++) { step(S, DT, {[h.id]: {pc: {...h.pc}}}); } };
const tap = (S, h, k) => step(S, DT, {[h.id]: {pc: {...h.pc, [k]: (h.pc[k] || 0) + 1}}});

/* ---- 1. the format: good mods load, bad ones are refused with a reason ---- */
for (const e of EXAMPLES) {
  const v = validateMod(e.mod);
  ok(v.ok, 'example ' + e.id + ' refused: ' + JSON.stringify(v.errors));
  if (v.ok) { ok(canon(v.mod) === canon(e.mod), 'example ' + e.id + ' changed on the way through'); ok(summarizeMod(v.mod).length > 0, e.id + ' has no summary'); }
}
ok(EXAMPLES.length >= 3 && EXAMPLES.length <= 5, 'three to five built-in examples');
ok(validateMod(base()).ok, 'the smallest mod (format, version, name) loads');
ok(validateMod(JSON.stringify(base({rules: {gravity: 0.5}}))).ok, 'a mod as JSON text loads');
refused({version: 1, name: 'x'}, 'missing "format"', 'no format');
refused(base({format: 'other'}), 'must be "bossripper-mod"', 'wrong format');
refused(base({version: 2}), 'must be 1', 'future version');
refused(base({script: 'alert(1)'}), 'does not know: "script"', 'unknown top-level field');
refused(JSON.parse('{"format":"bossripper-mod","version":1,"name":"p","__proto__":{"polluted":1}}'), 'does not know: "__proto__"', 'a __proto__ key');
ok(({}).polluted === undefined, 'a __proto__ key does not reach Object.prototype');
refused(base({rules: {gravity: 0}}), 'rules.gravity is 0; it must be from 0.2 to 3', 'gravity out of range');
refused(base({rules: {gravity: '0.5'}}), 'rules.gravity must be a number, not string', 'a number written as text');
refused(base({rules: {timeLimit: 30.5}}), 'whole number', 'a fractional time limit');
refused(base({rules: {fly: true}}), 'does not know: "fly"', 'an unknown rule');
refused(base({name: '<img src=x onerror=alert(1)>'}), 'may not use', 'markup in a name');
refused(base({name: ''}), 'must not be empty', 'an empty name');
refused(base({description: 'x'.repeat(281)}), 'the most allowed is 280', 'a description too long');
refused(base({heroes: [{hero: 'Goku'}]}), '"Goku" is not', 'a hero the game does not have');
refused(base({heroes: [{hero: 'Storm'}, {hero: 'Storm'}]}), 'twice', 'the same hero changed twice');
refused(base({heroes: [{hero: 'Storm', abilities: [{slot: 0, from: 'Storm.3'}]}]}), '"Storm.3" is not', 'an ability that does not exist');
refused(base({heroes: [{hero: 'Storm', abilities: [{slot: 3}]}]}), 'slot is 3', 'a fourth ability slot');
refused(base({heroes: [{hero: 'Storm', abilities: [{slot: 0, code: 'x()'}]}]}), 'does not know: "code"', 'code hidden in an ability');
refused(base({bosses: [{boss: 'knight', attacks: ['laser_of_doom']}]}), '"laser_of_doom" is not', 'an attack the game does not have');
refused(base({bosses: [{boss: 'knight', attacks: ['nova']}]}), '"nova" is not', 'a super move in the attack list');
refused(base({bosses: [{boss: 'knight', attacks: []}]}), 'at least 1', 'a boss with no attacks');
refused(base({bosses: [{boss: 'knight', platforms: [[0, 1, 2]]}]}), 'at least 1.5 wide', 'a platform too narrow');
refused(base({bosses: [{boss: 'knight', platforms: [[0, 4, 9]]}]}), 'it must be from 1 to 5', 'a platform too high');
refused(base({bosses: [{boss: 'knight', laser: 'red'}]}), '#rrggbb', 'a colour that is not #rrggbb');
refused(base({minions: {count: 5}}), 'minions.count is 5', 'too many minions');
refused(base({heroes: new Array(30).fill(0).map((_, i) => ({hero: ROSTER[i % 22].n}))}), 'the most allowed is 22', 'too many heroes');
refused(base({rules: {gravity: () => 1}}), 'must be a number, not function', 'a function as a value');
refused('{"format":', 'not valid JSON', 'broken JSON text');
refused('x'.repeat(MAX_MOD_BYTES + 1), 'the most allowed is ' + MAX_MOD_BYTES, 'a mod over the size cap');
refused([], 'must be an object, not array', 'a list instead of a mod');
{ const v = validateMod(base({rules: {gravity: 9}, heroes: [{hero: 'X'}]})); ok(!v.ok && v.errors.length >= 2, 'every reason is reported, not only the first: ' + JSON.stringify(v.errors)); }
// the schema is something a JSON reader can carry (the relay sends it to Claude): no functions, round-trips exactly
ok(JSON.stringify(JSON.parse(JSON.stringify(SCHEMA))) === JSON.stringify(SCHEMA), 'the schema round-trips through JSON');

/* ---- 2. applyMod: refuses, then compiles the same way every time (the room server and the page must agree) ---- */
{ let err = null; try { applyMod(newState(), base({rules: {gravity: 99}})); } catch (e) { err = e; }
  ok(err instanceof ModRefused && err.errors[0].includes('gravity'), 'applyMod throws ModRefused with the reasons'); }
{ const S = newState(); addHero(S, {ch: 0}); let err = null; try { applyMod(S, base()); } catch (e) { err = e; }
  ok(err && /before any hero joins/.test(err.message), 'applyMod refuses a fight heroes already joined'); }
for (const e of EXAMPLES) ok(JSON.stringify(compileMod(e.mod)) === JSON.stringify(compileMod(JSON.parse(JSON.stringify(e.mod)))), e.id + ' compiles the same twice');
{ const S = newState(); ok(S.mod === undefined && snapshot(S).pl === null, 'no mod: no S.mod, no stage in the snapshot'); }

/* ---- 3. every rule changes the fight, measured against the normal game ---- */
// gravity: the height of one jump
const apex = (mod) => { const {S, h} = quiet(mod); h.x = 0; let top = 0; tap(S, h, 'u'); for (let i = 0; i < 120; i++) { idle(S, h, 1); top = Math.max(top, h.y); } return top; };
{ const a = apex(null), b = apex(base({rules: {gravity: 0.4}})); ok(b > a * 2.2 && b < a * 2.8, 'gravity 0.4 jumps 2.5x as high: ' + a.toFixed(2) + ' -> ' + b.toFixed(2)); }
// heroDamage and a hero's own damage: Rivet's Rocket (90)
const rocket = (mod) => { const {S, h} = quiet(mod, 'Rivet'); h.mana = h.mm; const hp = S.boss.hp; tap(S, h, 's1'); idle(S, h, 90); return hp - S.boss.hp; };
{ const a = rocket(null), b = rocket(base({rules: {heroDamage: 2}})), c = rocket(base({heroes: [{hero: 'Rivet', damage: 3}]}));
  ok(a === 90 && b === 180 && c === 270, 'Rocket deals 90, x2 with heroDamage 2, x3 with Rivet damage 3: ' + [a, b, c]); }
// bossHp, heroHp, a hero's own hp
{ const a = quiet(null).S.boss.max, b = quiet(base({rules: {bossHp: 3}})).S.boss.max; ok(Math.abs(b / a - 3) < 0.01, 'bossHp 3 triples boss health: ' + a + ' -> ' + b); }
{ const a = quiet(null).h.maxHp, b = quiet(base({rules: {heroHp: 2}, heroes: [{hero: 'Storm', hp: 1.5}]})).h.maxHp; ok(b === a * 3, 'heroHp 2 x Storm hp 1.5 = 3x health: ' + a + ' -> ' + b); }
// bossDamage: the Shock slam lands 16 on a hero standing where it aims
// UC-SBF26: the slam is world time: wait up to 1.2 WORLD s (was 120 steps = 1.2 world s at world speed .6)
const slam = (mod) => { const {S, h} = quiet(mod); h.x = 0; h.inv = 0; const hp = h.hp; forceAttack(S, 'shock'); for (let i = 0; i < Math.ceil(1.2 / WORLD_SPEED / DT) && S.boss.state === 'shock'; i++) idle(S, h, 1); return hp - h.hp; };
{ const a = slam(null), b = slam(base({rules: {bossDamage: 2}})); ok(a === 16 && b === 32, 'the slam hits 16, 32 with bossDamage 2: ' + a + ', ' + b); }
// cooldowns: Storm's Thunder Dash (4 s) after 1 s
const cdAfter = (mod) => { const {S, h} = quiet(mod); h.mana = h.mm; tap(S, h, 's0'); idle(S, h, 60); return h.cd[0]; };
{ const a = cdAfter(null), b = cdAfter(base({rules: {cooldowns: 2}})); ok(Math.abs((4 - a) * 2 - (4 - b)) < 0.05, 'cooldowns 2 ticks twice as fast: ' + a.toFixed(2) + ' vs ' + b.toFixed(2)); }
// heroSpeed: distance run in 1 s
const run1 = (mod) => { const {S, h} = quiet(mod); h.x = -8; for (let i = 0; i < 60; i++) step(S, DT, {[h.id]: {r: 1, pc: {...h.pc}}}); return h.x + 8; };
{ const a = run1(null), b = run1(base({rules: {heroSpeed: 1.5}})); ok(Math.abs(b / a - 1.5) < 0.02, 'heroSpeed 1.5 runs 1.5x as far: ' + a.toFixed(2) + ' -> ' + b.toFixed(2)); }
// an ability swapped in from another hero, its new cooldown and name, and the name shown
{ const {S, h} = quiet(base({heroes: [{hero: 'Thorn', name: 'Eraser', abilities: [{slot: 0, from: 'Sketch.1', cd: 7}]}]}), 'Thorn');
  S.projs.push({team: 'boss', k: 'shard', x: 0, y: 5, z: 0, vx: 0, vy: -1, t: 0}); h.mana = h.mm; tap(S, h, 's0');
  ok(!S.projs.some((p) => p.team === 'boss' && !p.dead), 'Thorn\'s first button now Erases boss shots like Sketch\'s');
  ok(Math.abs(h.cd[0] - 7) < 0.05, 'the swapped ability uses the mod\'s cooldown: ' + h.cd[0]);
  const sn = snapshot(S).h[0]; ok(sn.dn === 'Eraser' && sn.name === 'Eraser' && sn.cdm[0] === 7, 'the snapshot carries the mod\'s name and cooldowns: ' + JSON.stringify([sn.dn, sn.name, sn.cdm])); }
// a hero picked mid-room gets the mod's kit
{ const S = newState(); applyMod(S, base({heroes: [{hero: 'Frost', name: 'Winter'}]})); const h = addHero(S, {ch: 0}); setHeroCh(S, h, ch('Frost')); ok(h.name === 'Winter' && h.dn === 'Winter', 'CHANGE HERO picks up the mod\'s hero name: ' + h.name); }
// minions: wave size, stats, none
const brood = (mod, n = 1) => { const S = newState(); if (mod) applyMod(S, mod); const hs = []; for (let i = 0; i < n; i++) hs.push(addHero(S, {ch: i})); pickBoss(S, 'champion');
  Object.assign(S.boss, {state: 'idle', st: 0, rise: S.boss.rest, next: 999, supT: 999}); for (const h of hs) { h.inv = 999; h.hp = h.maxHp = 9999; }
  forceAttack(S, 'brood'); for (let i = 0; i < 120 && S.boss.state === 'brood'; i++) { step(S, DT, {}); S.fx.length = 0; } return S.mobs || []; };
{ const a = brood(null).length, b = brood(base({minions: {count: 2}})).length, c = brood(base({minions: {count: 0}})).length;
  ok(a === 3 && b === 6 && c === 0, 'a Brood wave of 3 is 6 with count 2 and none with count 0: ' + [a, b, c]); }
{ const w = brood(base({minions: {count: 4}}), 5).length; ok(w === 12, 'a wave never passes 12 minions: ' + w); }
{ const m = brood(base({minions: {grunt: {hp: 45}, shield: {guard: 5}}})); ok(m.filter((x) => x.k === 'grunt').every((x) => x.hp === 45) && m.filter((x) => x.k === 'shield').every((x) => x.guard === 5), 'minion stats come from the mod'); }
// timeLimit: the fight ends lost when the clock runs out, and says so
{ const {S, h} = quiet(base({rules: {timeLimit: 3}})); h.inv = 999; idle(S, h, 4 * 60);
  ok(S.phase === 'end' && S.win === false && snapshot(S).tu === 1, 'a 3 s limit ends the fight lost: ' + S.phase + ' ' + S.win);
  ok(S.elapsed <= 3 + 2 * DT, 'it ends when the clock runs out, not later: ' + S.elapsed.toFixed(3)); }
// startLevel, startGold
{ const {h} = quiet(base({rules: {startLevel: 6, startGold: 1500}})); ok(h.lv === 6 && h.gold === 1500, 'heroes start at level 6 with 1500 gold: ' + h.lv + ' ' + h.gold); }
// bossRush: the next boss rises with no boss select
{ const {S, h} = quiet(base({rules: {bossRush: true}})); h.inv = 999; S.boss.hp = 1; S.boss.state = 'idle'; h.x = 0; h.act = null;
  for (let i = 0; i < KILL_STEPS && S.boss.id === 'champion'; i++) { step(S, DT, {[h.id]: {a: 1, pc: {...h.pc}}}); S.fx.length = 0; }
  ok(S.phase === 'play' && S.boss.id === 'knight' && S.done.includes('champion'), 'boss rush: the Champion falls, the Knight rises at once: ' + S.phase + ' ' + S.boss.id);
  S.done = BOSSES.map((b) => b.id); ok(rushNext(S) === null, 'boss rush ends when every boss is down'); }
{ const {S, h} = quiet(null); h.inv = 999; S.boss.hp = 1; h.x = 0; h.act = null; for (let i = 0; i < KILL_STEPS && S.phase === 'play'; i++) { step(S, DT, {[h.id]: {a: 1, pc: {...h.pc}}}); S.fx.length = 0; }
  ok(S.phase === 'end' && S.win, 'no mod: a fallen boss ends the fight as before'); }
// a boss: name, stars, attacks, supers, platforms (stood on), intro text
{ const mod = base({bosses: [{boss: 'knight', name: 'Tyrant', stars: 5, attacks: ['meteors', 'halo'], supers: [], platforms: [[-3, 3, 1.6]]}], text: {intro: 'it is cold'}});
  const S = newState(); applyMod(S, mod); const h = addHero(S, {ch: 0}); S.fx.length = 0; pickBoss(S, 'knight');
  ok(S.fx.some((e) => e[0] === 'w' && e[1] === 'TYRANT' && e[2] === 'it is cold'), 'the boss rises under the mod\'s name and line');
  const sn = snapshot(S); ok(sn.b.n === 'Tyrant' && JSON.stringify(sn.pl) === '[[-3,3,1.6]]', 'the snapshot carries the boss name and the mod\'s stage');
  ok(S.boss.def.stars === 5 && S.boss.def.atk.join() === 'meteors,halo' && S.boss.def.sups.length === 0, 'the boss uses the mod\'s stars and attacks');
  h.inv = 999; h.hp = h.maxHp = 9999; Object.assign(S.boss, {state: 'idle', next: 999, supT: 999, rise: S.boss.rest});
  h.x = 0; h.y = 0; h.ground = true; idle(S, h, 10); tap(S, h, 'u'); idle(S, h, 200);   // UC-SBF26 4: a whole jump now lasts about 157 steps (99 before), with its float at the top; 200 covers it as 80 covered the old one
  ok(h.ground && Math.abs(h.y - 1.6) < 1e-6, 'a hero lands on the mod\'s platform: y=' + h.y.toFixed(2));
  const seen = new Set(); Object.assign(S.boss, {next: 0}); for (let i = 0; i < 40 * 60 && S.phase === 'play'; i++) { step(S, DT, {}); S.fx.length = 0; seen.add(S.boss.state); }
  ok([...seen].every((s) => ['idle', 'meteors', 'halo', 'stag', 'dying'].includes(s)), 'the boss only used the mod\'s attacks: ' + [...seen].join()); }

/* ---- 4. any attack on any boss runs (a mod may mix them), and every example plays to an end or 3 minutes ---- */
for (const id of BOSS_IDS) for (const k of ATTACK_IDS) {
  const S = newState(); applyMod(S, base({bosses: [{boss: id, attacks: [k]}]})); for (const c of [0, 7, 12]) addHero(S, {ch: c, cpu: true}); pickBoss(S, id);
  Object.assign(S.boss, {state: 'idle', st: 0, rise: S.boss.rest, next: 999, supT: 999}); let err = null;
  try { forceAttack(S, k); for (let i = 0; i < 6 * 60; i++) { const inp = {}; for (const h of S.heroes) inp[h.id] = cpuInput(S, h, DT); step(S, DT, inp); S.fx.length = 0; } } catch (e) { err = e; }
  ok(!err, k + ' on ' + id + ' threw ' + (err && err.stack));
}
const out = [];
for (const e of EXAMPLES) {
  const S = newState(); applyMod(S, e.mod, e.id); for (const c of [4, 5, 11]) addHero(S, {ch: c, cpu: true}); pickBoss(S, 'knight'); let err = null, bosses = new Set();
  try { for (let i = 0; i < 180 * 60 && S.phase === 'play'; i++) { const inp = {}; for (const h of S.heroes) inp[h.id] = cpuInput(S, h, DT); step(S, DT, inp); S.fx.length = 0; bosses.add(S.boss.id); } } catch (x) { err = x; }
  ok(!err, e.id + ' threw ' + (err && err.stack)); ok(JSON.stringify(snapshot(S)).length < 60000, e.id + ' snapshot too big');
  out.push(e.id + ': ' + (S.phase === 'end' ? (S.win ? 'won' : 'lost') : 'still fighting after the 180 s cap') + ', this boss ' + Math.round(S.elapsed) + ' s, bosses seen ' + [...bosses].join('/'));
}
console.log(out.join('\n'));
if (!fails) console.log('PASS mods: ' + EXAMPLES.length + ' examples load and play, ' + nRefused + ' bad mods refused with reasons, every rule measured against the normal game, ' + BOSS_IDS.length * ATTACK_IDS.length + ' boss x attack mixes run');
if (fails) process.exitCode = 1;
