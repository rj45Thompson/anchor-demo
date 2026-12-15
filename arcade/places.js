// arcade-hall (RJ 12-14 "the main lobby should contain just arcade games and be a better arcade"): where the machines of arcade/room.js
// stand in the hall, which one is in reach, and how far a walker may go. A horseshoe: Boss Ripper in the middle of the back, bigger; the
// others newest first from the front of the left wing, along the back, to the front of the right wing, turned to face into the room.
// The walk area is the inside of the horseshoe, one plain rectangle, so there is nothing to walk round. No THREE, no DOM: node checks it
// (arcade/tests/layout.mjs). The list is read from the arcade, never copied: a cabinet added there stands in the hall too.
import {CABINETS} from '../arcade/room.js';

export const BOSS_ID = 'bossripper', CAB_H = 3.15, BOSS_H = 4.5, REACH = 1.2;   // heights in metres
export const WIDTH = 0.49, DEPTH = 0.55;   // a machine's footprint as a share of its height (the widest and deepest of the three models)
// the walk area: narrow at the back, opening towards the door with the wings (x widens past z = zf); z1 = server/lobby.js STREET.z1
export const WALK = {x: 4.3, zf: -1.5, slope: 0.28, z0: -3.15, z1: 6.5};
export const halfAt = (z) => WALK.x + Math.max(0, z - WALK.zf) * WALK.slope;
export const START = {x: 0, z: 2.6, f: Math.PI};     // inside the door, facing Boss Ripper
export const HALL = {x: 10.6, back: -6.6, front: 15};   // the walls
const BACK = [[2.25, -4.5, 0], [3.95, -4.25, 0.16]], WING_X = 5.15, WING_Z = -2.3, WING_STEP = 1.6, WING_FLARE = 0.27, WING_YAW = 0.64;

export function streetCabinets(list = CABINETS) {
  const boss = list.find((c) => c.id === BOSS_ID);
  if (!boss) throw new Error('places: the list has no ' + BOSS_ID + ' cabinet');
  const rest = list.filter((c) => c !== boss), nl = Math.ceil(rest.length / 2);
  // the places of one side, from the middle outwards: the back row, then down the wing
  const side = (n, s) => Array.from({length: n}, (_, i) => i < BACK.length ? {x: s * BACK[i][0], z: BACK[i][1], yaw: -s * BACK[i][2]}
    : {x: +(s * (WING_X + (i - BACK.length) * WING_STEP * WING_FLARE)).toFixed(2), z: +(WING_Z + (i - BACK.length) * WING_STEP).toFixed(2), yaw: -s * WING_YAW});
  const spots = [...side(nl, -1).reverse(), ...side(rest.length - nl, 1)];   // left to right, round the horseshoe
  // where a player stands to play: in front, and a step to the side towards the middle of the room, so the hero does not cover the screen
  const at = (cab, p, h) => {
    const d = DEPTH * h / 2 + 0.75, k = (p.x > 0 ? -1 : 1) * (WIDTH * h / 2 + 0.1);
    return {cab, ...p, h, front: {x: +(p.x + Math.sin(p.yaw) * d + Math.cos(p.yaw) * k).toFixed(2), z: +Math.max(WALK.z0, p.z + Math.cos(p.yaw) * d - Math.sin(p.yaw) * k).toFixed(2)}};
  };
  return [at(boss, {x: 0, z: -4.5, yaw: 0}, BOSS_H), ...rest.map((c, i) => at(c, spots[i], CAB_H))];
}
export const PLACED = streetCabinets();   // the hall as built: the one set of places everything points at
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
  for (const s of PLACED) { const d = Math.hypot(x - s.front.x, z - s.front.z); if (d <= bd) { best = s; bd = d; } }
  return best;
}
