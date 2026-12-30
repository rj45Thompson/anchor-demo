// the Dark Alley and the Garage (lobby redo phase 3): every machine stands inside its area, is reachable and in reach, maps into the live server street, has its own picture; the star, the walls and the walk area hold together.   node arcade/tests/west.mjs
import fs from 'node:fs'; import path from 'node:path';
import {wzone, ALLEY, GARAGE, WEST_MACHINES, WEST_IDS, WEST_WALK, GARAGE_WALK, inWest} from '../west-map.js';
import {SPOTS, PLACED, cabinetAt, walkRound, inBlock, BEACH_IDS, zoned} from '../places.js';
import {AREAS, GAME_AREA, areaAt, toServer} from '../floor.js';
import {CABINETS} from '../room.js';
import {STREET} from '../../void-titan/server/lobby.js';
const ROOT = path.resolve(import.meta.dirname, '../..'); let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } };
const EXTERNAL = ['hellfall', 'emberreach'];   // their pages are not ours to open here (hellfall.online, the starfighter remix): their picture is still the cabinet's drawn screen
ok(WEST_MACHINES.length === 10 && ALLEY.machines.length === 7 && GARAGE.machines.length === 3, '10 machines: 7 in the alley, 3 in the garage');
ok(!WEST_IDS.includes('starfighter') && GAME_AREA.starfighter === 'hall', 'Star Fighter (out of order) stays in the hall');
for (const q of WEST_MACHINES) {
  const sp = PLACED.find((s) => s.cab.id === q.id && s.lazy), area = q.area;
  ok(!!sp, q.id + ': is a placed machine'); if (!sp) continue;
  ok(areaAt(q.x, q.z) === area || (area === 'garage' && areaAt(q.x, q.z) === 'garage'), q.id + ': stands inside its area rect (' + areaAt(q.x, q.z) + ')');
  ok(GAME_AREA[q.id] === area || q.id === 'bossripper', q.id + ': floor.js GAME_AREA agrees (' + GAME_AREA[q.id] + ')');
  const f = sp.front; ok(!inBlock(f.x, f.z), q.id + ': its standing spot is on the walk area');
  ok(cabinetAt(f.x, f.z) === sp, q.id + ': in reach from its spot, and it is the nearest');
  const s = toServer(f.x, f.z); ok(Math.abs(s.x) <= STREET.x && s.z >= STREET.z0 && s.z <= STREET.z1, q.id + ': the spot maps into the live server street');
  ok(walkRound({x: f.x, z: f.z}, {x: f.x, z: f.z}).x === f.x, q.id + ': standing there is not pushed away');
  ok(EXTERNAL.includes(q.id) || fs.existsSync(path.join(ROOT, 'arcade/ui/cam-' + q.id + '.webp')), q.id + ': has its own picture of the game');
  ok(CABINETS.some((c) => c.id === q.id), q.id + ': is a cabinet of room.js');
}
// neighbours: no shared tint, no overlap (a cabinet is about 1.9 m wide)
for (const list of [ALLEY.machines, GARAGE.machines]) for (let i = 1; i < list.length; i++) { const a = list[i - 1], b = list[i]; ok(a.tint !== b.tint, a.id + ' | ' + b.id + ': neighbours differ in tint'); ok(Math.hypot(a.x - b.x, a.z - b.z) > 2.3, a.id + ' | ' + b.id + ': do not overlap'); }
// the walk: the hall's strip joins the alley through the gap, the hall corridor joins the garage; walking to every standing spot from the strip / corridor is possible rect to rect (each rect touches the next)
const touch = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
ok(touch(WEST_WALK[0], WEST_WALK[1]) && touch(WEST_WALK[1], WEST_WALK[2]), 'strip -> gap -> alley walk areas touch');
ok(touch(GARAGE_WALK[0], GARAGE_WALK[1]) && GARAGE_WALK[0][1] <= 6.5, 'hall corridor -> garage walk areas touch, and the corridor starts on the hall strip');
ok(inWest(ALLEY.cx, 12) === true && inWest(-57, 5) === true && inWest(-57, 8) === false, 'walk rectangles: the north wall (z 8.6) is not walked through');
// nothing stands in the middle of the ground between the camera and the machines: the stars' footprints are clear
ok(PLACED.filter((s) => s.lazy === 'garage').every((s) => Math.hypot(s.x - GARAGE.star.x, s.z - GARAGE.star.z) > GARAGE.star.r + 1.2), 'garage machines stand outside the turntable');
ok(PLACED.filter((s) => s.lazy === 'alley').every((s) => Math.abs(s.x - ALLEY.door.x) > 0.5 || s.z > ALLEY.wallZ + 3.5), 'no alley machine on top of the door');
ok(PLACED.filter((s) => s.cab.id === 'swarmbreak' && s.lazy)[0].h > 3.9 * 1.1, 'SMASHED TV is the largest of the row');
ok(WEST_IDS.filter((i) => i !== 'bossripper').every((i) => BEACH_IDS.includes(i)), 'moved machines leave the hall rows (BEACH_IDS list)');
// plates: standing at any machine of the alley or the garage, a plate shows only for spots of the same area; no hall door, featured or machine plate (RJ 12-30: twelve piled over Don't Move)
for (const q of PLACED.filter((s) => s.lazy)) { const z = wzone(q.front.x, q.front.z); ok(z === q.lazy, q.cab.id + ': its standing spot is in its own plate area (' + z + ')'); const shown = SPOTS.filter((s) => wzone(q.front.x, q.front.z) === wzone(s.x, s.z)); ok(shown.every((s) => s.lazy === q.lazy || s.cab.id === q.cab.id), q.cab.id + ': only its own area\'s plates show (' + shown.filter((s) => s.lazy !== q.lazy).map((s) => s.cab.id).join(',') + ')'); }
console.log(bad ? bad + ' FAILED' : 'west ok (' + WEST_MACHINES.length + ' machines)'); process.exit(bad ? 1 : 0);
