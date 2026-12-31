// RJ 12-14 "just arcade games and be a better arcade", 12-16 "bigger more space for games": every cabinet of the arcade's own list stands in the hall's zones, can be walked
// to, blocks nothing, has a screen drawn by the shared code, and each Meshy model has a light phone version and a richer PC one.
import {readFileSync, existsSync, statSync} from 'node:fs';
import {CABINETS} from '../room.js';
import {SCREENS} from '../cabinet.js';
import {STREET} from '../../void-titan/server/lobby.js';
import {streetCabinets, cabinetAt, walkRound, inBlock, zoneOf, ZONES, WALK, BOSS_ID, FEATURED_ID, START, HALL, DEPTH, WIDTH, DOOR, ROOM, TABLES, TABLE, MACHINES} from '../places.js';
import {SCHOOL, INTRO} from '../school.js';
import {QUAKE_ROOM} from '../quakeroom.js';
import {WEST_IDS} from '../west-map.js';
import {P4_IDS} from '../p4-map.js';
import {paintSignpost, BOARD, AREA_SIGNS} from '../wayfinding.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } };
const list = streetCabinets();
// the Quake cabinet stands in the Quake room (arcade/quakeroom.js), the rest of the arcade's list in the hall (RJ 12-21)
const HALLERS = CABINETS.filter((c) => !P4_IDS.includes(c.id) /* the Lab, Stage and Retro Corner (phase 4) */ && !(WEST_IDS.includes(c.id) && c.id !== 'bossripper') /* moved to the Dark Alley and the Garage (phase 3); Boss Ripper stays featured */ && !['volley', 'hockey', 'partygames', 'hurdle', 'coinrain', 'sumo', 'beachkeeper', 'coconuts', 'cairn'].includes(c.id) /* on the beach terrace and its south areas now */ && c.id !== 'quake' && c.id !== 'gembrawl' && c.id !== 'wordwheel' && !['ringroll', 'whomp', 'grabnight', 'rimriot', 'partygames', 'airhockey', 'wobbletower', 'volley', 'hurdle', 'coinrain'].includes(c.id));   // the Camera room and the Party Room (12-23) have theirs   // the puzzle cabinets stand in the Puzzle room (arcade/puzzleroom.js), Pop Stack also on the hall's dais (12-22)
ok(list.length === HALLERS.length && HALLERS.every((c) => list.some((s) => s.cab === c)), 'every cabinet of arcade/room.js but Quake stands in the hall');
ok(!list.some((s) => s.cab.id === 'quake') && QUAKE_ROOM[0] === CABINETS.find((c) => c.id === 'quake') && QUAKE_ROOM.map((c) => c.id).join() === 'quake,quakemods,openarena' && !list.some((s) => QUAKE_ROOM.includes(s.cab)), 'the Quake room has the Quake cabinet first, then QUAKE MODS (c2d82082) and OPENARENA (25e9409f); none of them stands in the hall');
for (const s of list) {
  ok(typeof SCREENS[s.cab.id] === 'function', s.cab.id + ': has a screen in arcade/cabinet.js');
  const f = s.front;
  ok(Math.abs(f.x) <= STREET.x && f.z >= STREET.z0 && f.z <= STREET.z1 && !inBlock(f.x, f.z), s.cab.id + ': its front spot can be stood on');
  ok(cabinetAt(f.x, f.z)?.cab === s.cab, s.cab.id + ': in reach from its front spot');
}
for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) ok(Math.hypot(list[i].x - list[j].x, list[i].z - list[j].z) >= WIDTH * (list[i].h + list[j].h) / 2, 'cabinets do not touch: ' + list[i].cab.id + '/' + list[j].cab.id);
for (const s of list) ok(inBlock(s.x, s.z) && Math.abs(s.x) < HALL.x - 1 && s.z > HALL.back + DEPTH * s.h / 2, s.cab.id + ': stands outside the walk area and inside the walls');
const boss = list.find((s) => s.cab.id === FEATURED_ID), ripper = list.find((s) => s.cab.id === BOSS_ID);
ok(boss && boss.x === 0 && list.every((s) => s === boss || s.h < boss.h), 'the featured cabinet stands in the middle and is the biggest');
ok(ripper && Math.abs(ripper.x) < 3.5, 'Boss Ripper stands right beside the featured cabinet');
ok(cabinetAt(START.x, START.z) === undefined || cabinetAt(START.x, START.z)?.cab.id === FEATURED_ID, 'a visitor arrives in reach of the featured cabinet');
// RJ 12-17 "Make the games laid out so the screens show": every machine faces the floor and the camera
ok(list.every((s) => s.yaw === 0 && s.z === boss.z), 'every machine stands in the back row, facing the player and the camera: ' + list.filter((s) => s.yaw !== 0 || s.z !== boss.z).map((s) => s.cab.id).join(' '));
// RJ 12-16 "They are very crowded": neighbours stand at least twice as far apart as in the old horseshoe (1.66 m), centre to centre
for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const d = Math.hypot(list[i].x - list[j].x, list[i].z - list[j].z); ok(d >= 3.2, 'at least 3.2 m between machines: ' + list[i].cab.id + '/' + list[j].cab.id + ' ' + d.toFixed(2)); }
ok(WALK.x <= STREET.x && WALK.z0 >= STREET.z0 && WALK.z1 <= STREET.z1, 'the whole walk area is inside what the live lobby server allows');
// RJ 12-16 "put some shitty games in the corner": a corner machine (2048) stands in a back corner, past every machine of the back row, and the out-of-order one beside it
{ const cor = list.filter((s) => s.cab.corner), open = list.filter((s) => !s.cab.corner && !s.cab.broken && s.yaw === 0); ok(cor.every((c) => c.z < WALK.z0 && open.every((s) => Math.sign(s.x) !== Math.sign(c.x) || Math.abs(s.x) < Math.abs(c.x))), 'the corner machines (2048) stand in a back corner');
  ok(list.filter((s) => s.cab.broken).every((b) => list.filter((q) => !q.cab.broken && Math.sign(q.x) === Math.sign(b.x) && q.z === b.z).every((q) => Math.abs(q.x) < Math.abs(b.x))), 'the out-of-order machines stand last in the back room, past every working machine of their row (2048 left for the Retro Corner in phase 4)'); }
// the zones: every machine is in one, each stays together on its own side, and inside a zone the finished games stand before the prototypes (RJ 12-15: best nearest the middle)
{ const rest = list.filter((s) => s !== boss), zs = new Set(rest.map((s) => zoneOf(s.cab)));
  ok(rest.every((s) => zoneOf(s.cab) in ZONES) && Object.keys(ZONES).every((z) => zs.has(z)), 'every machine is in a zone and every zone has a machine');
  for (const z of zs) { const g = rest.filter((s) => zoneOf(s.cab) === z); ok(new Set(g.map((s) => Math.sign(s.x))).size === 1, z + ': the zone is on one side of the hall');
    if (z === 'back') continue;
    const far = (s) => Math.abs(s.yaw) < 0.1 ? Math.abs(s.x) : 100 + Math.abs(s.yaw) * 10, fin = g.filter((s) => !s.cab.prototype), pro = g.filter((s) => s.cab.prototype);
    ok(!fin.length || !pro.length || Math.max(...fin.map(far)) < Math.min(...pro.map(far)), z + ': the finished games stand nearer the middle than the prototypes'); }
}
// the hanging direction sign: every plate lies inside its board, on the wide one and the tall one (the third row was cut off)
{ const pen = new Proxy({}, {get: () => () => {}, set: () => true});
  for (const [n, b] of Object.entries(BOARD)) { const cells = paintSignpost({getContext: () => pen}, b); ok(cells.length === AREA_SIGNS.length && cells.every((c) => c.x > 0 && c.x + c.w < 1 && c.y > 0 && (c.y + c.h) * b.H <= b.H - 16), 'the direction sign, ' + n + ': every plate lies inside the board'); } }
// a straight walk (what a click does) from the door to every cabinet arrives, and never passes through a machine
for (const goal of list.map((s) => ({...s.front, n: s.cab.id}))) {
  let p = {x: START.x, z: START.z}, inside = 0;
  for (let i = 0; i < 1500; i++) {
    const dx = goal.x - p.x, dz = goal.z - p.z, d = Math.hypot(dx, dz); if (d < 0.25) break;
    const k = Math.min(d, 6.5 / 60) / d; p = walkRound(p, {x: p.x + dx * k, z: p.z + dz * k}); if (inBlock(p.x, p.z)) inside++;
  }
  ok(Math.hypot(goal.x - p.x, goal.z - p.z) < 0.3 && !inside, 'walk from the door to ' + goal.n + ' arrives in front of the machines');
}
// the two air hockey tables (RJ 12-24): you can stand at the end, are in reach there, walk round the whole table and never into it
{ ok(TABLES.length === 2, 'two air hockey tables stand in the hall');
  for (const m of TABLES) { ok(cabinetAt(m.front.x, m.front.z) === m && !inBlock(m.front.x, m.front.z), m.at + ': in reach from its near end');
    ok([...list, ...MACHINES.filter((q) => q !== m)].every((q) => Math.hypot(q.x - m.x, q.z - m.z) > 3.4), m.at + ': stands clear of every other machine');
    for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; let p = {x: m.x + Math.cos(a) * 4, z: Math.max(-4.6, Math.min(6.4, m.z + Math.sin(a) * 4))}, into = 0; for (let i = 0; i < 400; i++) { const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz) || 1; p = walkRound(p, {x: p.x + dx / d * 0.1, z: p.z + dz / d * 0.1}); if (Math.abs(p.x - m.x) < TABLE.w / 2 + 0.3 && Math.abs(p.z - m.z) < TABLE.l / 2 + 0.3) into++; } ok(!into, m.at + ': nobody walks into the table from side ' + k); }
    let p = {x: START.x, z: START.z}; for (let i = 0; i < 2500; i++) { const dx = m.front.x - p.x, dz = m.front.z - p.z, d = Math.hypot(dx, dz); if (d < 0.25) break; const k = Math.min(d, 6.5 / 60) / d; p = walkRound(p, {x: p.x + dx * k, z: p.z + dz * k}); } ok(Math.hypot(m.front.x - p.x, m.front.z - p.z) < 0.3, m.at + ': a straight walk from the door arrives'); } }
// the school (RJ 12-15): the same horseshoe with the Blueprint machine up front, and a door each way
ok(ROOM === 'hall', 'this check runs as the hall');
const classroom = streetCabinets(SCHOOL, 'blueprint'), blue = classroom.find((s) => s.cab.id === 'blueprint');
ok(classroom.length === SCHOOL.length && blue && blue.x === 0 && classroom.every((s) => s === blue || s.h < blue.h), 'the school: Blueprint stands in the middle, up front, the biggest');
for (const s of classroom) {
  ok(typeof SCREENS[s.cab.id] === 'function', 'school ' + s.cab.id + ': has a screen in arcade/cabinet.js');
  ok(!inBlock(s.front.x, s.front.z), 'school ' + s.cab.id + ': its front spot can be stood on');
  ok(typeof s.cab.about === 'string' && s.cab.about.length > 10 && s.cab.about.length < 80, 'school ' + s.cab.id + ': a one-line description');
  ok(existsSync(new URL(s.cab.url.split('#')[0].endsWith('/') ? s.cab.url.split('#')[0] + 'index.html' : s.cab.url.split('#')[0], new URL('../', import.meta.url))), 'school ' + s.cab.id + ': the page it opens exists (' + s.cab.url + ')');
}
ok(new Set(SCHOOL.map((c) => c.id)).size === SCHOOL.length && !SCHOOL.some((c) => CABINETS.some((h) => h.id === c.id)), 'school machine ids are their own');
ok(!CABINETS.some((c) => c.id === 'shatterbelt'), 'Shatterbelt is not in the arcade list: it is the school\'s Blueprint machine');
ok(!inBlock(DOOR.front.x, DOOR.front.z) && cabinetAt(DOOR.front.x, DOOR.front.z)?.cab.door === true, 'the door can be stood in front of and is in reach there');
ok(list.every((s) => Math.hypot(s.front.x - DOOR.front.x, s.front.z - DOOR.front.z) > 1.9) && list.every((s) => Math.hypot(s.x - DOOR.x, s.z - DOOR.z) > 1.8), 'the door does not stand on or beside a machine');
ok(DOOR.arrive && !inBlock(DOOR.arrive.x, DOOR.arrive.z) && cabinetAt(DOOR.arrive.x, DOOR.arrive.z)?.cab.door === true && DOOR.arrive.x - DOOR.front.x >= 0.9, 'coming back through the door you appear beside its frame, not in it, and still in its reach');
ok(DOOR.cab.id === 'school' && DOOR.cab.href === '../arcade/?at=minebot' && DOOR.cab.title === 'MAD SCIENTIST LAB FOR WORLD DOMINATION', 'the hall\'s door is marked as the Mad Scientist Lab and leads to the first lab machine');
const words = [INTRO.known, INTRO.unknown, INTRO.here].join(' ').split(/\s+/).length;
ok(words >= 60 && words <= 90, 'the school\'s intro is 60 to 90 words (' + words + ')');
ok(/next token/i.test(INTRO.known) && /do not know/i.test(INTRO.unknown) && /young/i.test(INTRO.unknown), 'the intro says what is known, what is not, and that the field is young');
const here = new URL('../', import.meta.url), size = (p) => existsSync(new URL(p, here)) ? statSync(new URL(p, here)).size : 0;
const tris = (p) => { const b = readFileSync(new URL(p, here)), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); return j.meshes.reduce((a, m) => a + m.primitives.reduce((s, q) => s + j.accessors[q.indices].count / 3, 0), 0); };
const MODELS = ['retro', 'neon', 'boss', 'hockey', 'claw', 'pinball'];
for (const n of MODELS) {
  const lo = 'models/low/' + n + '.glb', hi = 'models/' + n + '.glb';
  ok(size(lo) > 0 && size(lo) < 3e5 && size(hi) > size(lo) && size(hi) < 8e5, n + ': a light phone model under 300 KB and a richer PC model under 800 KB');
  ok(size(lo) && size(hi) && tris(lo) >= 4000 && tris(hi) >= tris(lo) * 2, n + ': PC has at least twice the triangles, and the phone one is not crumpled');
}
ok(/from '\.\/cabinet\.js'/.test(readFileSync(new URL('machines.js', here), 'utf8')), 'the hall draws its screens from cabinet.js');
for (const id of ['emberreach', 'dragrace', 'bossripper']) ok(CABINETS.some((c) => c.id === id), id + ': has a cabinet');
console.log(bad ? `FAIL arcade hall layout (${bad})` : `ok   arcade hall layout: ${list.length} cabinets, ${MODELS.length} models in two qualities`); process.exit(bad ? 1 : 0);
