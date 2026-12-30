// the one big floor: every game of the arcade stands in exactly one area, the areas do not overlap, and world <-> server is lossless within what the server accepts.   node arcade/tests/floor.mjs
import {SERVER, WORLD, AREAS, GAME_AREA, areaAt, toServer, toWorld} from '../floor.js';
import {STREET} from '../../void-titan/server/lobby.js';
import {CABINETS} from '../room.js';
import {SCHOOL} from '../school.js';
import {MACHINES3D} from '../play3d/list.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } };
ok(SERVER.x === STREET.x && SERVER.z0 === STREET.z0 && SERVER.z1 === STREET.z1, 'floor.js SERVER equals the lobby server STREET');
// every id of the three lists is placed on the floor once
const ids = [...CABINETS.map((c) => c.id), ...SCHOOL.map((c) => c.id), ...MACHINES3D.map((c) => c.id), 'beachkeeper', 'coconuts', 'guitar', 'cairn'];
for (const id of new Set(ids)) ok(GAME_AREA[id] && AREAS[GAME_AREA[id]], id + ': has an area');
for (const id of Object.keys(GAME_AREA)) ok(ids.includes(id), id + ': is a real game');
// the areas tile without overlap and stay inside the world box
const A = Object.entries(AREAS);
for (const [k, a] of A) ok(a.rect[0] >= WORLD.x0 && a.rect[2] <= WORLD.x1 && a.rect[1] >= WORLD.z0 && a.rect[3] <= WORLD.z1, k + ': inside the world');
for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const [p, q] = [A[i][1].rect, A[j][1].rect]; ok(p[2] <= q[0] || q[2] <= p[0] || p[3] <= q[1] || q[3] <= p[1], A[i][0] + ' and ' + A[j][0] + ' overlap'); }
ok(areaAt(0, 0) === 'hall' && areaAt(60, 5) === 'beach' && areaAt(6, 30) === 'garage' && areaAt(-57, 15) === 'alley' && areaAt(48, 35) === 'puzzle' && areaAt(72, 35) === 'camera' && areaAt(500, 0) === null, 'areaAt');
// the map: corners land on the server's corners, the hall's own door and the middle stay inside, the round trip is lossless to a millimetre
const c = [[WORLD.x0, WORLD.z0], [WORLD.x1, WORLD.z1], [WORLD.x0, WORLD.z1], [WORLD.x1, WORLD.z0], [0, 0], [60, 5], [-39, 7.5]];
for (const [x, z] of c) { const s = toServer(x, z); ok(Math.abs(s.x) <= STREET.x && s.z >= STREET.z0 && s.z <= STREET.z1, `(${x},${z}) -> server ${s.x},${s.z} is inside the server's street`); const w = toWorld(s.x, s.z); ok(Math.abs(w.x - x) < 0.01 && Math.abs(w.z - z) < 0.01, `(${x},${z}) round trip -> ${w.x},${w.z}`); }
ok(toServer(WORLD.x0, WORLD.z0).x === -STREET.x && toServer(WORLD.x1, WORLD.z1).x === STREET.x, 'the world edges are the server edges');
const o = toServer(1e6, -1e6); ok(o.x === STREET.x && o.z === STREET.z0, 'far outside is pulled to the edge');
let mono = true, px = -1e9; for (let x = WORLD.x0; x <= WORLD.x1; x += 0.5) { const s = toServer(x, 0).x; if (s < px) mono = false; px = s; } ok(mono, 'monotone in x');
const q = toWorld(36, 6.5); ok(Math.abs(q.x - WORLD.x1) < 1e-9 && Math.abs(q.z - WORLD.z1) < 1e-9, 'toWorld of the server corner is the world corner');
console.log(bad ? bad + ' FAILED' : 'floor ok (' + Object.keys(GAME_AREA).length + ' games in ' + A.length + ' areas)'); process.exit(bad ? 1 : 0);
