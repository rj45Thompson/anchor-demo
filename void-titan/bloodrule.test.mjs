// blood-flood: airborne blood never buries the fight
import {readFileSync} from 'node:fs';
import {BOSS_DROPS, LEAK_SHARE, VEIL, BIRTH, leakRoom, veilAt, birthAt, stretchAt} from './bloodrule.js';
let bad = 0;
const ok = (c, what) => { if (!c) { bad++; console.log('FAIL ' + what); } };
const cam = [0, 6, 22], hero = [3, 0];   // one hero standing at x 3
// a drop halfway to the camera, on the line to the hero's chest
const on = (x, y, z) => [cam[0] + (x - cam[0]) * (cam[2] - z) / cam[2], cam[1] + (y - cam[1]) * (cam[2] - z) / cam[2], z];
ok(veilAt(...on(3, 1.5, 4), ...cam, hero) === VEIL, 'a drop in front of a hero on screen is thinned');
ok(veilAt(...on(8, 1.5, 4), ...cam, hero) === 1, 'a drop beside the hero is not');
ok(veilAt(...on(3, 6, 4), ...cam, hero) === 1, 'a drop over the hero\'s head is not');
ok(veilAt(3, 1.5, -2, ...cam, hero) === 1, 'a drop behind the hero is left to depth');
ok(veilAt(...on(3, 1.5, 4), ...cam, []) === 1, 'no heroes, nothing thinned');
ok(VEIL > 0 && VEIL <= .3, 'thinned, not removed');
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
if (bad) process.exit(1);
console.log('PASS blood-flood: drops in front of heroes thinned, short list, leak leaves room for hits; blood-rosette: no flower');
