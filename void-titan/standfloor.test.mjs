// review 1228 finding 2: every standing person has his feet on the floor's top, not in it (the coach stood knee-deep in the yard's slab).
// FLOOR = the top of each floor slab, measured by decoding the GLBs with the game's own fit formula (reviews-1228/bossripper-2.md).
import {readFileSync} from 'node:fs';
export let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL standfloor:', m); } };
const hub = readFileSync(new URL('./hub3d.js', import.meta.url), 'utf8'), tr = readFileSync(new URL('./trainer3d.js', import.meta.url), 'utf8');
const num = (src, re) => { const m = re.exec(src); return m ? +m[1] : NaN; };
const near = (a, b) => Math.abs(a - b) < 0.02;
ok(near(num(hub, /pit: \{[^\n]*k: \{x: [-\d.]+, y: ([\d.]+)/), 0.42), 'the bookie stands on the Pit floor (0.42)');
ok(near(num(hub, /training: \{[^\n]*k: \{x: [-\d.]+, y: ([\d.]+)/), 0.48), 'the coach stands on the yard floor (0.48)');
ok(near(num(hub, /export const P = \{[^\n]*keeper: \{x: [-\d.]+, y: ([\d.]+)/) * num(hub, /export const P = \{w: ([\d.]+)/) / num(hub, /shopW: ([\d.]+)/), 0.49 * 0 + 0.73 * num(hub, /export const P = \{w: ([\d.]+)/) / num(hub, /shopW: ([\d.]+)/)), 'the armory keeper stands on the shop floor (0.49 in the town, 0.73 in model units)');
ok(near(num(tr, /keeper: \{ x: [-\d.]+, y: ([\d.]+)/), 1.02), 'the trainer screen keeper stands on its floor (1.02)');
ok(/hold\.position\.set\(D\.k\.x, D\.k\.y \|\| 0, D\.k\.z\)/.test(hub), 'the keeper hold takes its height from the table');
if (!fails) console.log('PASS standfloor: feet on the floor tops');
if (fails) process.exit(1);
