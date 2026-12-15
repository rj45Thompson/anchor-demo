// RJ 12-14 "just arcade games and be a better arcade": every cabinet of the arcade's own list stands in the hall's horseshoe, can be walked
// to, blocks nothing, has a screen drawn by the shared code, and each Meshy model has a light phone version and a richer PC one.
import {readFileSync, existsSync, statSync} from 'node:fs';
import {CABINETS} from '../room.js';
import {SCREENS} from '../cabinet.js';
import {STREET} from '../../void-titan/server/lobby.js';
import {streetCabinets, cabinetAt, walkRound, inBlock, around, BOSS_ID, START, HALL, DEPTH, WIDTH} from '../places.js';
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
const row = list.filter((s) => s !== boss).sort((a, b) => around(a) - around(b));
ok(row.every((s, i) => !i || row[i - 1].cab.released >= s.cab.released), 'the others stand newest first, left to right round the horseshoe');
// a straight walk (what a click does) from the door to every cabinet arrives, and never passes through a machine
for (const goal of list.map((s) => ({...s.front, n: s.cab.id}))) {
  let p = {x: START.x, z: START.z}, inside = 0;
  for (let i = 0; i < 1500; i++) {
    const dx = goal.x - p.x, dz = goal.z - p.z, d = Math.hypot(dx, dz); if (d < 0.25) break;
    const k = Math.min(d, 6.5 / 60) / d; p = walkRound(p, {x: p.x + dx * k, z: p.z + dz * k}); if (inBlock(p.x, p.z)) inside++;
  }
  ok(Math.hypot(goal.x - p.x, goal.z - p.z) < 0.3 && !inside, 'walk from the door to ' + goal.n + ' arrives in front of the machines');
}
const here = new URL('../', import.meta.url), size = (p) => existsSync(new URL(p, here)) ? statSync(new URL(p, here)).size : 0;
const tris = (p) => { const b = readFileSync(new URL(p, here)), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); return j.meshes.reduce((a, m) => a + m.primitives.reduce((s, q) => s + j.accessors[q.indices].count / 3, 0), 0); };
const MODELS = ['retro', 'neon', 'boss', 'hockey', 'claw', 'pinball'];
for (const n of MODELS) {
  const lo = 'models/low/' + n + '.glb', hi = 'models/' + n + '.glb';
  ok(size(lo) > 0 && size(lo) < 3e5 && size(hi) > size(lo) && size(hi) < 8e5, n + ': a light phone model under 300 KB and a richer PC model under 800 KB');
  ok(size(lo) && size(hi) && tris(lo) >= 4000 && tris(hi) >= tris(lo) * 2, n + ': PC has at least twice the triangles, and the phone one is not crumpled');
}
ok(/from '\.\/cabinet\.js'/.test(readFileSync(new URL('machines.js', here), 'utf8')), 'the hall draws its screens from cabinet.js');
for (const id of ['emberreach', 'houseofcars', 'bossripper']) ok(CABINETS.some((c) => c.id === id), id + ': has a cabinet');
console.log(bad ? `FAIL arcade hall layout (${bad})` : `ok   arcade hall layout: ${list.length} cabinets, ${MODELS.length} models in two qualities`); process.exit(bad ? 1 : 0);
