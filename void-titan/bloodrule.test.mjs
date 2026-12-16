// blood-flood: airborne blood never buries the fight
import {readFileSync} from 'node:fs';
import {BOSS_DROPS, LEAK_SHARE, BEHIND, BIRTH, leakRoom, birthAt, stretchAt, REACH, reachAt, DROP, dropShape, decalSize} from './bloodrule.js';
let bad = 0;
const ok = (c, what) => { if (!c) { bad++; console.log('FAIL ' + what); } };
// clear-view: heroes stand at z 0 and are about .5 deep; a drop drawn at BEHIND or farther can never cover one, and both drop meshes must clamp to it
ok(BEHIND <= -.5, 'drops are drawn behind the heroes');
for (const f of ['gore.js', 'bossblood.js']) ok(/Math\.min\([^)]*BEHIND\)/.test(readFileSync(new URL(f, import.meta.url), 'utf8')), f + ' clamps its airborne drops behind the heroes');
ok(BOSS_DROPS.desk <= 300 && BOSS_DROPS.phone <= 150, 'the list stays short');
ok(leakRoom(0, BOSS_DROPS.desk) && !leakRoom(Math.ceil(BOSS_DROPS.desk * LEAK_SHARE), BOSS_DROPS.desk) && LEAK_SHARE <= .5, 'the leak leaves room for hits');
// blood-rosette: one hit's drops must not all start on one point or all sit along their own flight from it
let k = 0; const rnd = () => (k = (k * 9301 + 49297) % 233280) / 233280;
const born = []; for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; born.push([birthAt(0, 3, -.6, Math.cos(a) * 8, Math.sin(a) * 8, 2, rnd), Math.cos(a), Math.sin(a)]); }
const off = born.map(([b]) => Math.hypot(b[0], b[1] - 3)), side = born.map(([b, c, s]) => Math.abs(b[0] * s - (b[1] - 3) * c));
ok(off.reduce((a, b) => a + b) / 60 > .3, 'the drops start spread out');
ok(side.reduce((a, b) => a + b) / 60 > .15, 'and off their own flight lines, so no petals');
ok(Math.max(...off) < 1.2, 'but still at the wound');
ok(stretchAt(0) === 0 && stretchAt(BIRTH.grow) === 1 && stretchAt(9) === 1 && BIRTH.grow > 0, 'a drop is born short and grows its streak');
ok(/function spray\([\s\S]{0,400}birthAt\(/.test(readFileSync(new URL('./bossblood.js', import.meta.url), 'utf8')), 'the boss spray starts its drops with birthAt');
ok(reachAt(0, 8) === 1 && reachAt(REACH.full, 8) === 1 && reachAt(REACH.gone, 8) === 0 && reachAt(20, 8) === 0 && REACH.gone <= 5, 'seraph-blood-fan-in-sky: a spray drop is gone a few units from its wound');
ok(reachAt(20, REACH.deck) === 1 && reachAt(20, 0) === 1, 'seraph-blood-fan-in-sky: a drop coming down on the deck is drawn');
ok(/sprayed\[i\] \? reachAt\(/.test(readFileSync(new URL('./bossblood.js', import.meta.url), 'utf8')) && /R\(2, 3\.2\), 1\)/.test(readFileSync(new URL('./bossblood.js', import.meta.url), 'utf8')), 'seraph-blood-fan-in-sky: the boss spray marks its drops and draws them by reach');
// blood-petals-oversized: no drop is wide enough to read as a leaf, a slow one is nearly round and a fast one is a streak
for (const s of [.05, .1, .16, .25, 1]) for (const sp of [0, 2, 6, 12, 30]) { const [w, l] = dropShape(s, sp, 1, 1, 1);
  ok(w <= .04 && l <= .26 && l >= w, `blood-petals-oversized: drop ${s} at ${sp} is ${w} x ${l}`); }
{ const slow = dropShape(.15, 0, 1, 1, 1), fast = dropShape(.15, 12, 1, 1, 1);
  ok(slow[1] / slow[0] < 1.5 && fast[1] / fast[0] > 5.5, 'blood-petals-oversized: length comes from speed'); }
ok(dropShape(.15, 12, 1, 1, 0).every(x => x === 0), 'blood-petals-oversized: a faded drop is not drawn');
for (const f of ['gore.js', 'bossblood.js']) ok(/= dropShape\(/.test(readFileSync(new URL(f, import.meta.url), 'utf8')), f + ' shapes its airborne drops with dropShape');
// seraph-red-slab-on-shoulder: no hit decal is wider than the cap, wounds are untouched, and gore.js sizes its boss decals by the rule
for (const s of [1.6, 3.4, 4.58, 5.9]) ok(decalSize(s, false) <= 1.5, `seraph-red-slab-on-shoulder: a ${s} hit decal is capped`);
ok(decalSize(.9, false) === .9 && decalSize(4.2, true) === 4.2, 'seraph-red-slab-on-shoulder: small decals and wounds keep their size');
ok(/decalSize\(size, perm\)/.test(readFileSync(new URL('gore.js', import.meta.url), 'utf8')), 'gore.js sizes its boss decals with decalSize');
if (bad) process.exit(1);
console.log('PASS blood-flood: drops drawn behind the heroes, short list, leak leaves room for hits; blood-rosette: no flower');
