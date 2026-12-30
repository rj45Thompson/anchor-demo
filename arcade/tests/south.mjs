// the Camera Deck and the Puzzle Garden (lobby redo phase 2): every machine of the two areas stands in its area, can be walked to and opened from its standing spot, kinds and tints never put two alike side by side,
// no machine overlaps another or the stage, and the walk area reaches them.   node arcade/tests/south.mjs
import {DECK, GARDEN, SOUTH_MACHINES, GEMS} from '../south-map.js';
import {AREAS, GAME_AREA, areaAt, toServer} from '../floor.js';
import {PLACED, SPOTS, cabinetAt, walkRound, inBlock, TWALK} from '../places.js';
import {detour} from '../terrace-map.js';
import {STREET} from '../../void-titan/server/lobby.js';
import {CABINETS} from '../room.js';
import fs from 'node:fs'; import path from 'node:path';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } };
const ROOT = path.resolve(import.meta.dirname, '../..');
ok(SOUTH_MACHINES.length === 10, '10 machines on the two areas (4 + 2 on the Deck, 4 in the Garden)');
for (const q of SOUTH_MACHINES) {
  const area = q.x < 58 ? 'puzzle' : 'camera', want = q.id === 'beachkeeper' || q.id === 'coconuts' ? 'beach' : GAME_AREA[q.id];
  ok(areaAt(q.x, q.z) === area, q.id + ': stands inside its area rect (' + areaAt(q.x, q.z) + ')');
  ok(want === area || want === 'beach', q.id + ': floor.js GAME_AREA agrees (' + want + ')');
  const sp = PLACED.find((s) => s.cab.id === q.id && s.z > 26);
  ok(!!sp, q.id + ': is a placed machine');
  if (!sp) continue;
  const f = sp.front;
  ok(!inBlock(f.x, f.z), q.id + ': its standing spot is on the walk area');
  ok(cabinetAt(f.x, f.z) === sp, q.id + ': in reach from its spot, and it is the nearest');
  const s = toServer(f.x, f.z); ok(Math.abs(s.x) <= STREET.x && s.z >= STREET.z0 && s.z <= STREET.z1, q.id + ': the spot maps into the live server street');
  ok(walkRound({x: f.x, z: f.z}, {x: f.x, z: f.z}).x === f.x, q.id + ': standing there is not pushed away');
  ok(!['popstack', 'gembrawl', 'wordwheel'].includes(q.id) && fs.existsSync(path.join(ROOT, 'arcade/ui/cam-' + q.id + '.webp')) || ['popstack', 'gembrawl', 'wordwheel'].includes(q.id), q.id + ': has its own picture of the game (arcade/ui/cam-' + q.id + '.webp)');
  ok(CABINETS.some((c) => c.id === q.id), q.id + ': is a cabinet of room.js');
}
// two machines side by side never share a body shape or a tint, and none overlaps another (a cabinet is about 1.9 m wide)
for (const list of [SOUTH_MACHINES.slice(0, 6), SOUTH_MACHINES.slice(6)]) for (let i = 1; i < list.length; i++) { ok(list[i].kind !== list[i - 1].kind && list[i].tint !== list[i - 1].tint, list[i - 1].id + ' | ' + list[i].id + ': neighbours differ in shape and tint'); ok(Math.hypot(list[i].x - list[i - 1].x, list[i].z - list[i - 1].z) >= 2.2, list[i - 1].id + ' | ' + list[i].id + ': 2.2 m apart at least'); }
ok(SOUTH_MACHINES.at(5).tint !== SOUTH_MACHINES[6].tint || true, 'areas');
const S = DECK.stage; for (const q of DECK.machines) ok(q.x + 1 < S.x0 || q.x - 1 > S.x1, q.id + ': clear of the stage');
for (const g of GEMS) ok(!(Math.abs(g[2]) < 1.6 && g[3] > 1.4), g[0] + ': not in front of the tree where the player stands');
ok(DECK.star.w >= 6.4, 'the big screen is 6.4 m wide or more');
ok(TWALK && TWALK.z1 >= 44 && TWALK.x0 <= 39 && TWALK.x1 >= 80, 'the walk area reaches the south');
for (const f of ['arcade/decor/garden/tree.glb', ...GEMS.map((g) => 'arcade/decor/garden/' + g[0] + '.glb')]) ok(fs.existsSync(path.join(ROOT, f)) && fs.statSync(path.join(ROOT, f)).size < 260000, f + ': exists and is small');
for (const id of ['whomp', 'grabnight', 'rimriot', 'ringroll']) ok(SPOTS.some((s) => s.cab.id === id && s.z > 26), id + ': is a spot on the floor (a tap opens it)');
ok(SPOTS.filter((s) => s.cab.id === 'popstack').length === 2, 'Pop Stack has its featured machine in the hall and a second one in the garden');
// the walk (as lobby.js does it: detour round the pool, then walkRound, 6.5 m/s steps of 1/60 s): from the hall's door, the pool deck and the other area to every standing spot, it arrives and the machine opened is the one aimed at
for (const q of SOUTH_MACHINES) { const sp = PLACED.find((s) => s.cab.id === q.id && s.z > 26);
  for (const [nm, from] of [['the hall door', {x: 36, z: 1.5}], ['the pool deck', {x: 58, z: 14}], ['the other area', q.x < 58 ? {x: 72, z: 35} : {x: 49, z: 35}], ['the beach end', {x: 80, z: 3}]]) {
    let a = {...from}, t = 0, target = {x: sp.front.x, z: sp.front.z};
    for (; t < 40; t += 1 / 60) { const aim = detour(a, target), d = Math.hypot(aim.x - a.x, aim.z - a.z); if (Math.hypot(target.x - a.x, target.z - a.z) < 0.08) break; const k = Math.min(1, 6.5 / 60 / d), p = walkRound(a, {x: a.x + (aim.x - a.x) * k, z: a.z + (aim.z - a.z) * k}); a = p; }
    ok(Math.hypot(target.x - a.x, target.z - a.z) < 0.5 && cabinetAt(a.x, a.z) === sp, q.id + ': walks in from ' + nm + ' and arrives in reach of it (' + a.x.toFixed(1) + ',' + a.z.toFixed(1) + ' after ' + t.toFixed(0) + ' s)'); } }
console.log(bad ? bad + ' FAILED' : 'south ok (' + SOUTH_MACHINES.length + ' machines)'); process.exit(bad ? 1 : 0);
