// lobby-cabs (RJ 12-14 "put the arcade machines outside the arcade, just in the lobby"): where the machines of arcade/room.js stand in the
// town street, which one is in reach, and how a walker gets round them. No THREE, no DOM: node checks it (polish/week/checks/lobby-town.mjs).
// The list is read from the arcade, never copied: a cabinet added there stands in the street too.
import {CABINETS, CAB_SIZE} from '../arcade/room.js';
import {byId, GAP} from './hubstations.js';

export const CAB_SCALE = 0.82, CAB_Z = -1.6, REACH = 1.1;
const SPACING = 1.45, PER = 3, BODY = 0.4;   // apart in a cluster; most in one cluster; a walker's half width
// clusters stand between the shop doors, so the way to every door stays open: first right by the arcade, then further along
const SLOTS = [-0.5, 0.5, 1.5, -1.5, 2.5, -2.5, 3.5, -3.5].map((k) => byId.arcade.land.x + k * GAP);

export function streetCabinets(list = CABINETS) {
  const k = Math.ceil(list.length / PER);
  if (k > SLOTS.length) throw new Error('hubcabs: no room for ' + list.length + ' cabinets');
  const xs = SLOTS.slice(0, k).sort((a, b) => a - b), out = [];
  let i = 0;
  xs.forEach((cx, c) => {
    const n = Math.floor(list.length / k) + (c < list.length % k ? 1 : 0);
    for (let j = 0; j < n; j++, i++) {
      const x = +(cx + (j - (n - 1) / 2) * SPACING).toFixed(2);
      out.push({cab: list[i], cluster: c, x, z: CAB_Z, front: {x, z: +(CAB_Z + CAB_SIZE.d * CAB_SCALE / 2 + 0.75).toFixed(2)}});
    }
  });
  return out;
}
const HALF_W = CAB_SIZE.w * CAB_SCALE / 2 + BODY, HALF_D = CAB_SIZE.d * CAB_SCALE / 2 + BODY;
export const PLACED = streetCabinets();   // the street as built: the one set of places everything points at
export const BLOCKS = [...new Set(PLACED.map((s) => s.cluster))].map((c) => {
  const xs = PLACED.filter((s) => s.cluster === c).map((s) => s.x);
  return {x0: Math.min(...xs) - HALF_W, x1: Math.max(...xs) + HALF_W, z0: CAB_Z - HALF_D, z1: CAB_Z + HALF_D};
});
const within = (x, z, b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1;
export const inBlock = (x, z) => BLOCKS.some((b) => within(x, z, b));

export function cabinetAt(x, z) {
  let best = null, bd = REACH;
  for (const s of PLACED) { const d = Math.hypot(x - s.front.x, z - s.front.z); if (d <= bd) { best = s; bd = d; } }
  return best;
}
// one step from `from` to `to` that does not enter a cluster: slide along its face, and head for its nearer end when walking straight at it
export function walkRound(from, to) {
  const b = BLOCKS.find((k) => within(to.x, to.z, k));
  if (!b || within(from.x, from.z, b)) return to;
  const dx = to.x - from.x, dz = to.z - from.z, step = Math.hypot(dx, dz);
  if (Math.abs(dx) > step * 0.35 && !within(to.x, from.z, b)) return {x: to.x, z: from.z};
  if (Math.abs(dz) > step * 0.35 && !within(from.x, to.z, b)) return {x: from.x, z: to.z};
  if (from.z <= b.z0 || from.z >= b.z1) return {x: from.x + (from.x < (b.x0 + b.x1) / 2 ? -step : step), z: from.z};
  return {x: from.x, z: from.z + (from.z < (b.z0 + b.z1) / 2 ? -step : step)};
}
