// RJ 12-14 "just arcade games and be a better arcade": every cabinet of the arcade's own list stands in the hall's horseshoe, can be walked
// to, blocks nothing, has a screen drawn by the shared code, and each Meshy model has a light phone version and a richer PC one.
import {readFileSync, existsSync, statSync} from 'node:fs';
import {CABINETS} from '../room.js';
import {SCREENS} from '../cabinet.js';
import {STREET} from '../../void-titan/server/lobby.js';
import {streetCabinets, cabinetAt, walkRound, inBlock, around, BOSS_ID, START, HALL, DEPTH, WIDTH, DOOR, ROOM} from '../places.js';
import {SCHOOL, INTRO} from '../school.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } };
const list = streetCabinets();
ok(list.length === CABINETS.length && CABINETS.every((c) => list.some((s) => s.cab === c)), 'every cabinet of arcade/room.js stands in the hall');
for (const s of list) {
  ok(typeof SCREENS[s.cab.id] === 'function', s.cab.id + ': has a screen in arcade/cabinet.js');
  const f = s.front;
  ok(Math.abs(f.x) <= STREET.x && f.z >= STREET.z0 && f.z <= STREET.z1 && !inBlock(f.x, f.z), s.cab.id + ': its front spot can be stood on');
  ok(cabinetAt(f.x, f.z)?.cab === s.cab, s.cab.id + ': in reach from its front spot');
}
for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) ok(Math.hypot(list[i].x - list[j].x, list[i].z - list[j].z) >= WIDTH * (list[i].h + list[j].h) / 2, 'cabinets do not touch: ' + list[i].cab.id + '/' + list[j].cab.id);
for (const s of list) ok(inBlock(s.x, s.z) && Math.abs(s.x) < HALL.x - 1 && s.z > HALL.back + DEPTH * s.h / 2, s.cab.id + ': stands outside the walk area and inside the walls');
const boss = list.find((s) => s.cab.id === BOSS_ID);
ok(boss && boss.x === 0 && list.every((s) => s === boss || s.h < boss.h), 'Boss Ripper stands in the middle and is the biggest');
const row = list.filter((s) => s !== boss && !s.cab.broken && !s.cab.corner).sort((a, b) => around(a) - around(b));
// RJ 12-16 "put some shitty games in the corner": a corner machine stands farther round the horseshoe than every other machine
{ const all = list.filter((s) => s !== boss && !s.cab.broken).sort((a, b) => around(a) - around(b)), far = (s) => Math.abs(all.indexOf(s) - (all.length - 1) / 2), cor = all.filter((s) => s.cab.corner); ok(cor.length > 0 && cor.every((c) => all.every((s) => s.cab.corner || far(s) <= far(c) + 1e-9)), 'the corner machines (2048) stand at the far end of the row'); }
{ const far = (s) => Math.abs(row.indexOf(s) - (row.length - 1) / 2); const fin = row.filter((s) => !s.cab.prototype), pro = row.filter((s) => s.cab.prototype); ok(pro.length > 0 && Math.max(...fin.map(far)) <= Math.min(...pro.map(far)) + 1e-9, 'the finished games stand nearer the middle of the horseshoe than every prototype'); }
// a straight walk (what a click does) from the door to every cabinet arrives, and never passes through a machine
for (const goal of list.map((s) => ({...s.front, n: s.cab.id}))) {
  let p = {x: START.x, z: START.z}, inside = 0;
  for (let i = 0; i < 1500; i++) {
    const dx = goal.x - p.x, dz = goal.z - p.z, d = Math.hypot(dx, dz); if (d < 0.25) break;
    const k = Math.min(d, 6.5 / 60) / d; p = walkRound(p, {x: p.x + dx * k, z: p.z + dz * k}); if (inBlock(p.x, p.z)) inside++;
  }
  ok(Math.hypot(goal.x - p.x, goal.z - p.z) < 0.3 && !inside, 'walk from the door to ' + goal.n + ' arrives in front of the machines');
}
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
ok(DOOR.cab.id === 'school' && DOOR.cab.href === '../school/', 'the hall\'s door is marked SCHOOL and leads to school/');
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
