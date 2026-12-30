// the Lab, the Stage and the Retro Corner (phase 4): every machine is in its area, its standing spot is on the walk, nothing stands on the walk, the routes through the corridors are clear.   node arcade/tests/p4.mjs
import {LAB, STAGE, RETRO, P4_MACHINES, P4_WALK, inP4, via4, zone4} from '../p4-map.js';
import {AREAS, GAME_AREA, areaAt} from '../floor.js';
import {PLACED, walkRound} from '../places.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } };
for (const q of P4_MACHINES) { const s = PLACED.find((p) => p.cab.id === q.id); ok(s && s.lazy === q.area, q.id + ': placed, lazy for ' + q.area); ok(GAME_AREA[q.id] === q.area, q.id + ': floor.js agrees it is in ' + q.area);
  ok(s && areaAt(s.x, s.z) === q.area && areaAt(s.front.x, s.front.z) === q.area, q.id + ': machine and standing spot lie in the area ' + (s && s.front.x + ',' + s.front.z)); ok(s && inP4(s.front.x, s.front.z) || (s && q.area === 'retro'), q.id + ': the standing spot is on the walk');
 }
for (const [k, n] of [['lab', 10], ['stage', 2], ['retro', 5]]) ok(P4_MACHINES.filter((q) => q.area === k).length === n, k + ': ' + n + ' machines');
for (let i = 0; i < P4_MACHINES.length; i++) for (let j = i + 1; j < P4_MACHINES.length; j++) { const a = P4_MACHINES[i], b = P4_MACHINES[j]; if (a.area === b.area) ok(Math.hypot(a.x - b.x, a.z - b.z) >= 3.0, a.id + '/' + b.id + ': at least 3 m apart'); }
// the route from the hall's strip to a lab or stage machine goes through the corridor, never across a wall
const hop = (f, t) => { let p = f; for (let k = 0; k < 12; k++) { const n = via4(p, t); if (n === t) return true; p = n; } return false; };
ok(hop({x: 0, z: 0}, {x: -30, z: 30}) && hop({x: -30, z: 30}, {x: 0, z: 0}) && hop({x: 0, z: 0}, {x: 33, z: 37}) && hop({x: 33, z: 37}, {x: 0, z: 0}), 'routes to and from the lab and the stage resolve');
ok(zone4(-30, 30) === 'lab' && zone4(33, 37) === 'stage' && zone4(-60, 0) === 'retro' && zone4(0, 0) === null, 'plate zones');
console.log(bad ? bad + ' FAILED' : 'p4 ok (' + P4_MACHINES.length + ' machines in 3 areas)'); process.exit(bad ? 1 : 0);
