// blood-flood: airborne blood never buries the fight
import {BOSS_DROPS, LEAK_SHARE, VEIL, leakRoom, veilAt} from './bloodrule.js';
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
if (bad) process.exit(1);
console.log('PASS blood-flood: drops in front of heroes thinned, short list, leak leaves room for hits');
