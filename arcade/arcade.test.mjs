// arcade room: the pure rules in room.js. node arcade/arcade.test.mjs
import {existsSync} from 'node:fs';
import {CABINETS, CAB_SIZE, BOUNDS, START, REACH, SPEED, clampToRoom, frontSpot, cabinetInReach, inputDir, step} from './room.js';

let bad = 0;
const check = (c, what) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + what); };
const near = (a, b) => Math.abs(a - b) < 1e-6;
const inside = (p) => p.x >= BOUNDS.minX && p.x <= BOUNDS.maxX && p.z >= BOUNDS.minZ && p.z <= BOUNDS.maxZ;

check(CABINETS.map((c) => c.id).join(' ') === 'starfighter shatterbelt tidewall breakout dragrace jukebox duetnight', 'a cabinet for every game in the Games section');
for (const c of CABINETS) if (c.url.startsWith('../')) check(existsSync(new URL(c.url.endsWith('/') ? c.url + 'index.html' : c.url, new URL('./', import.meta.url))), c.title + ': the page it opens exists');
check(CABINETS.filter((c) => c.preAlpha).map((c) => c.id).join() === 'starfighter,jukebox,duetnight', 'Star Fighter, Juke Box Legend and Duet Night say they are pre-alpha');
check(CABINETS.filter((c) => !c.keepEsc).map((c) => c.id).join() === 'dragrace', 'Escape is left to every game but the drag race');
for (const c of CABINETS) {
  const s = frontSpot(c);
  check(inside(s), c.title + ': the front spot is inside the room');
  check(cabinetInReach(s.x, s.z) === c, c.title + ': in reach from its front spot');
  check(cabinetInReach(s.x, s.z + 1) === c, c.title + ': still in reach 1 m back');
  check(cabinetInReach(s.x, s.z + 1.6) === null, c.title + ': out of reach 1.6 m back');
  check(BOUNDS.minZ - (c.z + CAB_SIZE.d / 2) >= 0.3, c.title + ': the player cannot walk into the cabinet');
}
const spots = CABINETS.map(frontSpot);
check(spots.every((a, i) => spots.every((b, j) => i === j || Math.hypot(a.x - b.x, a.z - b.z) > 2 * REACH)), 'no spot reaches two cabinets');
check(cabinetInReach(START.x, START.z) === null && inside(START), 'no prompt where the player starts');
for (const [x, z] of [[99, 0], [-99, 0], [0, 99], [0, -99]]) check(inside(clampToRoom(x, z)), `walk bounds hold the point ${x},${z}`);
check(near(clampToRoom(99, 0).x, BOUNDS.maxX) && BOUNDS.maxX >= CABINETS.at(-1).x && near(clampToRoom(0, -99).z, -1.9), 'walk bounds are the room walls and the cabinet fronts');

const d = inputDir(new Set(['KeyW', 'KeyD']));
check(near(Math.hypot(d.x, d.z), 1) && d.x > 0 && d.z < 0, 'W+D walks up and right, no faster diagonally');
check(inputDir(new Set(['ArrowLeft'])).x === -1 && inputDir(new Set(['ArrowDown'])).z === 1, 'arrow keys walk');
check(inputDir(new Set(), {x: 0.5, y: 0}).x === 0.5, 'the touch stick walks, half push is half speed');

const none = {x: 0, z: 0};
let r = step(START, null, {x: 1, z: 0}, 0.1);
check(near(r.pos.x, START.x + SPEED * 0.1) && near(r.heading, Math.PI / 2), 'a step moves and turns toward the way walked');
check(step(START, {x: 0, z: 0}, {x: 1, z: 0}, 0.1).target === null, 'keys cancel a click target');
for (const c of CABINETS) {
  let pos = START, target = frontSpot(c);
  for (let i = 0; i < 300 && target; i++) ({pos, target} = step(pos, target, none, 1 / 30));
  check(!target && cabinetInReach(pos.x, pos.z) === c, c.title + ': click to walk arrives in reach and stops');
}
check(step(START, null, none, 0.1).moved === 0 && step(START, null, none, 0.1).heading === null, 'standing still does not turn');

console.log(bad ? `FAIL arcade (${bad})` : 'ok   arcade: all checks');
process.exit(bad ? 1 : 0);
