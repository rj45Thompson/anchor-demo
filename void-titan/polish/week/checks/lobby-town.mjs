// RJ 12-14 "it looks bad. make it super cool... high detail for PC, lighter LOD models for phones. put the arcade machines outside the
// arcade, just in the lobby": every cabinet of the arcade's own list stands in the street, can be walked to, blocks nothing, is drawn by the
// shared code, and every town building has a light phone model and a richer PC one.
import {readFileSync, existsSync, statSync} from 'node:fs';
import {CABINETS} from '../../../../arcade/room.js';
import {SCREENS} from '../../../../arcade/cabinet.js';
import {SPAWN} from '../../../hubstations.js';
import {STREET} from '../../../server/lobby.js';
import {streetCabinets, cabinetAt, walkRound, inBlock, BOSS_ID} from '../../../hubcabs.js';
import {HD} from '../../../townmodels.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } };
const list = streetCabinets();
ok(list.length === CABINETS.length && CABINETS.every((c) => list.some((s) => s.cab === c)), 'every cabinet of arcade/room.js stands in the street');
for (const s of list) {
  ok(typeof SCREENS[s.cab.id] === 'function', s.cab.id + ': has a screen in arcade/cabinet.js');
  const f = s.front;
  ok(Math.abs(f.x) <= STREET.x && f.z >= STREET.z0 && f.z <= STREET.z1 && !inBlock(f.x, f.z), s.cab.id + ': its front spot can be stood on');
  ok(cabinetAt(f.x, f.z)?.cab === s.cab, s.cab.id + ': in reach from its front spot');
}
for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) ok(Math.abs(list[i].x - list[j].x) >= 1.7 * (list[i].scale + list[j].scale) / 2, 'cabinets do not touch: ' + list[i].cab.id + '/' + list[j].cab.id);
const boss = list.find((s) => s.cab.id === BOSS_ID);
ok(boss && boss.x === 0 && list.every((s) => s === boss || s.scale < boss.scale), 'Boss Ripper stands in the middle and is the biggest');
const row = list.filter((s) => s !== boss).sort((a, b) => a.x - b.x);
ok(row.every((s, i) => !i || row[i - 1].cab.released >= s.cab.released), 'the others stand newest first, left to right');
// a straight walk (what a click does) from the spawn to every cabinet arrives, and never passes through a machine
for (const goal of list.map((s) => ({...s.front, n: s.cab.id}))) {
  let p = {x: SPAWN.start.x, z: SPAWN.start.z}, inside = 0;
  for (let i = 0; i < 1500; i++) {
    const dx = goal.x - p.x, dz = goal.z - p.z, d = Math.hypot(dx, dz); if (d < 0.25) break;
    const k = Math.min(d, 6.5 / 60) / d; p = walkRound(p, {x: p.x + dx * k, z: p.z + dz * k}); if (inBlock(p.x, p.z)) inside++;
  }
  ok(Math.hypot(goal.x - p.x, goal.z - p.z) < 0.3 && !inside, 'walk from spawn to ' + goal.n + ' arrives in front of the machines');
}
const here = new URL('../../../', import.meta.url), size = (p) => existsSync(new URL(p, here)) ? statSync(new URL(p, here)).size : 0;
const tris = (p) => { const b = readFileSync(new URL(p, here)), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); return j.meshes.reduce((a, m) => a + m.primitives.reduce((s, q) => s + j.accessors[q.indices].count / 3, 0), 0); };
for (const n of HD) {
  const lo = 'town/' + n + '.glb', hi = 'town/hd/' + n + '.glb';
  ok(size(lo) > 0 && size(hi) > size(lo) * 2 && size(hi) < 3e6, n + ': a light phone model and a richer PC model under 3 MB');
  ok(size(hi) && tris(lo) >= 18000 && tris(hi) >= tris(lo) * 2.5, n + ': PC has 2.5x the triangles, and the phone one is not crumpled (18k+)');
}
for (const [f, what] of [['hubarcade.js', 'the town']]) ok(/from '\.?\.?\/?(\.\.\/arcade\/)?cabinet\.js'/.test(readFileSync(new URL(f, here), 'utf8')), what + ' draws cabinets from arcade/cabinet.js');
console.log(bad ? `FAIL lobby town (${bad})` : `ok   lobby town: ${list.length} cabinets in the street, ${HD.length} buildings in two qualities`); process.exit(bad ? 1 : 0);
