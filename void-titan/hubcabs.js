// one-lobby (RJ 12-14 "one lobby that's an arcade ... it's all just arcade games"): where the machines of arcade/room.js stand in the night
// street, which one is in reach, and how far a walker may go. One row in front of the town (scenery now): Boss Ripper in the middle and
// bigger, the others to its left and right in the list's order (newest first, left to right). No THREE, no DOM: node checks it (polish/week/checks/lobby-town.mjs).
// The list is read from the arcade, never copied: a cabinet added there stands in the street too.
import {CABINETS, CAB_SIZE} from '../arcade/room.js';

export const BOSS_ID = 'bossripper', CAB_SCALE = 0.95, BOSS_SCALE = 1.4, CAB_Z = -2.6, REACH = 1.2;
const GAP = 1.82, BOSS_GAP = 2.7;   // about a dozen machines fit a wide screen; a narrow one walks along the row

export function streetCabinets(list = CABINETS) {
  const boss = list.find((c) => c.id === BOSS_ID);
  if (!boss) throw new Error('hubcabs: the list has no ' + BOSS_ID + ' cabinet');
  const rest = list.filter((c) => c !== boss), h = Math.ceil(rest.length / 2);
  const at = (cab, x, scale) => { x = +x.toFixed(2); return {cab, x, z: CAB_Z, scale, front: {x, z: +(CAB_Z + CAB_SIZE.d * scale / 2 + 0.75).toFixed(2)}}; };
  return [at(boss, 0, BOSS_SCALE), ...rest.map((c, i) => at(c, i < h ? -(BOSS_GAP + (h - 1 - i) * GAP) : BOSS_GAP + (i - h) * GAP, CAB_SCALE))];
}
export const PLACED = streetCabinets();   // the street as built: the one set of places everything points at
// the walk area stops in front of the row (as the arcade room's did), so there is nothing to walk round
export const LINE = +(CAB_Z + CAB_SIZE.d * BOSS_SCALE / 2 + 0.35).toFixed(2);
export const inBlock = (x, z) => z < LINE - 1e-9;
export const walkRound = (from, to) => (to.z < LINE ? {x: to.x, z: LINE} : to);

export function cabinetAt(x, z) {
  let best = null, bd = REACH;
  for (const s of PLACED) { const d = Math.hypot(x - s.front.x, z - s.front.z); if (d <= bd) { best = s; bd = d; } }
  return best;
}
