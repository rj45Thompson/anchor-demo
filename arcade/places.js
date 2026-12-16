// arcade-hall (RJ 12-14 "the main lobby should contain just arcade games and be a better arcade"): where the machines of arcade/room.js
// stand in the hall, which one is in reach, and how far a walker may go. A horseshoe: Boss Ripper in the middle of the back, bigger; the
// others newest first from the front of the left wing, along the back, to the front of the right wing, turned to face into the room.
// The walk area is the inside of the horseshoe, one plain rectangle, so there is nothing to walk round. No THREE, no DOM: node checks it
// (arcade/tests/layout.mjs). The list is read from the arcade, never copied: a cabinet added there stands in the hall too.
import {CABINETS} from '../arcade/room.js';
import {SCHOOL} from '../arcade/school.js';

// which room this page is: the hall, or the school (its page says so before this loads). The same code builds both.
export const ROOM = globalThis.ARCADE_ROOM === 'school' ? 'school' : 'hall';
export const BOSS_ID = ROOM === 'school' ? 'blueprint' : 'bossripper', CAB_H = 3.15, BOSS_H = 4.5, REACH = 1.2;   // heights in metres
export const WIDTH = 0.49, DEPTH = 0.55;   // a machine's footprint as a share of its height (the widest and deepest of the three models)
// the walk area: narrow at the back, opening towards the door with the wings (x widens past z = zf); z1 = server/lobby.js STREET.z1
export const WALK = {x: 4.3, zf: -1.5, slope: 0.28, z0: -3.15, z1: 6.5};
export const halfAt = (z) => WALK.x + Math.max(0, z - WALK.zf) * WALK.slope;
export const START = {x: 0, z: 2.6, f: Math.PI};     // inside the door, facing Boss Ripper
export const HALL = {x: 10.6, back: -6.6, front: 15};   // the walls
const BACK = [[2.25, -4.5, 0], [3.95, -4.25, 0.16], ...(ROOM === 'school' ? [] : [[5.6, -3.95, 0.4]])], WING_X = 5.15, WING_Z = -2.3, WING_STEP = ROOM === 'school' ? 2.1 : 1.6, WING_FLARE = 0.27, WING_YAW = 0.64;

// RJ 12-16 "maybe we can make the lobby bigger and just put some shitty games in the corner": the back row has a third place each side,
// and a corner machine stands off the row against the left wall by the door (where the out-of-order one stands on the right)
const wingSlots = Math.max(0, Math.floor((WALK.z1 - 0.8 - WING_Z) / WING_STEP) + 1);   // wing places whose front is still on the walk area
export const sideCap = () => BACK.length + wingSlots;
const CORNER = [{x: -8.05, z: 7.1, yaw: 1.45}];

export function streetCabinets(list = ROOM === 'school' ? SCHOOL : CABINETS, bossId = BOSS_ID) {
  const boss = list.find((c) => c.id === bossId);
  if (!boss) throw new Error('places: the list has no ' + bossId + ' cabinet');
  const rest = list.filter((c) => c !== boss && !c.broken && !c.corner), corner = list.filter((c) => c !== boss && !c.broken && c.corner);
  const nl = Math.ceil(rest.length / 2), nr = rest.length - nl;
  if (nl > sideCap() || corner.length > CORNER.length) throw new Error('places: the hall is full (' + rest.length + ' machines in the row, room for ' + 2 * sideCap() + '; ' + corner.length + ' in the corner): add places');
  // the places of one side, from the middle outwards: the back row, then down the wing
  const side = (n, s) => Array.from({length: n}, (_, i) => {
    if (i < BACK.length) return {x: s * BACK[i][0], z: BACK[i][1], yaw: -s * BACK[i][2]};
    const j = i - BACK.length;
    return {x: +(s * (WING_X + j * WING_STEP * WING_FLARE)).toFixed(2), z: +(WING_Z + j * WING_STEP).toFixed(2), yaw: -s * WING_YAW};
  });
  const ring = [...side(nl, -1).reverse(), ...side(nr, 1)];   // left to right, round the horseshoe
  // best first (the list is: finished games, then prototypes): the best take the places nearest the middle, the prototypes the far ends of the wings (RJ 12-15)
  const mid = (ring.length - 1) / 2, byMiddle = ring.map((_, k) => k).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b);
  const spots = []; rest.forEach((_, i) => { spots[i] = ring[byMiddle[i]]; });
  // where a player stands to play: in front, and a step to the side towards the middle of the room, so the hero does not cover the screen
  const at = (cab, p, h) => {
    const d = DEPTH * h / 2 + 0.75, k = (p.x > 0 ? -1 : 1) * (WIDTH * h / 2 + 0.1);
    return {cab, ...p, h, front: {x: +(p.x + Math.sin(p.yaw) * d + Math.cos(p.yaw) * k).toFixed(2), z: +Math.max(WALK.z0, p.z + Math.cos(p.yaw) * d - Math.sin(p.yaw) * k).toFixed(2)}};
  };
  // out of order: off the row, against the right wall by the door
  const broken = list.filter((c) => c.broken).map((c, i) => at(c, {x: 8.05 + i * 0.45, z: 7.1 + i * 1.6, yaw: -1.45}, CAB_H));
  return [{...at(boss, {x: 0, z: -4.5, yaw: 0}, BOSS_H), also: {x: 0, z: -2.9}}, ...rest.map((c, i) => at(c, spots[i], CAB_H)), ...corner.map((c, i) => at(c, CORNER[i], CAB_H)), ...broken];
}
export const PLACED = streetCabinets();   // the room as built: the one set of places everything points at
// the door to the other room, at the front left of the floor: a frame you walk up to like a machine. Its front is on the walk area.
export const DOOR = (() => {
  const to = ROOM === 'school' ? {id: 'arcade', title: 'ARCADE', sub: 'BACK TO THE HALL', href: '../arcade/?at=school', color: 0xff2fb3}
    : {id: 'school', title: 'SCHOOL', sub: 'HOW LLMS WRITE CODE', href: '../school/', color: 0x59a7ff};
  const x = -3.0, z = 5.4, yaw = 0.3, h = 2.7, d = 0.85;
  return {cab: {...to, door: true, released: '', url: to.href}, x, z, yaw, h, front: {x: +(x + Math.sin(yaw) * d).toFixed(2), z: +(z + Math.cos(yaw) * d).toFixed(2)}};
})();
export const SPOTS = [...PLACED, DOOR];
// left to right as a player at the door reads the horseshoe: the angle round the middle of the room
export const around = (s) => Math.atan2(s.x, 2 - s.z);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const inBlock = (x, z) => Math.abs(x) > halfAt(z) + 1e-9 || z < WALK.z0 - 1e-9 || z > WALK.z1 + 1e-9;
export function walkRound(from, to) {
  if (!inBlock(to.x, to.z)) return to;
  const z = clamp(to.z, WALK.z0, WALK.z1), h = halfAt(z); return {x: clamp(to.x, -h, h), z};
}

export function cabinetAt(x, z) {
  let best = null, bd = REACH;
  // s.also: the big middle machine is also played from dead ahead
  for (const s of SPOTS) { let d = Math.hypot(x - s.front.x, z - s.front.z);
    if (s.also) d = Math.min(d, Math.hypot(x - s.also.x, z - s.also.z));
    if (d <= bd) { best = s; bd = d; } }
  return best;
}
