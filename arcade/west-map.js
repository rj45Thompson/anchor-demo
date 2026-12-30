// the DARK ALLEY (west) and the GARAGE (south of the hall), lobby redo phase 3 (RJ 12-30). Pure numbers, no THREE, no DOM (the pattern of south-map.js):
// places.js stands the machines on them, west.js draws them, node checks them (arcade/tests/west.mjs). Metres, the lobby's frame; the camera looks north from +z.
// Each has ONE star in the middle (the SMASHED TV marquee over a stage door; a car and a plane on a turntable) and its machines turned in round it.
import {TINT} from './south-map.js';
import {P4_WALK, via4, zone4, inCorr} from './p4-map.js';
export const TINT2 = {...TINT, violet: 0x8a5cf0, red: 0xd2301c, amber: 0xf0a030, steel: 0x8fa3b8};
const m = (id, x, z, yaw = 0, o = {}) => ({id, x, z, yaw, ...o});
// the alley: a street between two walls, a stage door with its marquee at the north end. You come in from the hall's west gate along the strip (z -4.7..6.5), then south through the gap in the north wall
export const ALLEY = {name: 'DARK ALLEY', x0: -75, z0: 7.5, x1: -39, z1: 30, cx: -57, wallZ: 8.6, w0x: -70, w1x: -41, gap: {x0: -47.5, x1: -41.8},
  door: {x: -57, z: 8.6, w: 2.6, h: 3.4}, marquee: {x: -57, y: 6.1, w: 5.8, h: 1.53}, ids: ['doom', 'doommods', 'hellfall', 'swarmbreak', 'brawler', 'severance', 'bossripper'],
  // the centre one (SMASHED TV) stands at the back in front of its door, the others step forward and turn in
  machines: [m('doom', -64.6, 20.2, 1.0, {tint: 'violet'}), m('doommods', -62.6, 17.4, 0.8, {tint: 'turquoise'}), m('hellfall', -60.1, 15.4, 0.4, {tint: 'amber'}), m('swarmbreak', -57, 13.4, 0, {tint: 'red', big: 1.15}),
    m('brawler', -53.9, 15.4, -0.4, {tint: 'turquoise'}), m('severance', -51.4, 17.4, -0.8, {tint: 'amber'}), m('bossripper', -49.4, 20.2, -1.0, {tint: 'violet', at: 'bossripperalley', twin: true})]};
// the garage: a concrete bay open to the south, the hall's roller door (open) in its north wall; the turntable in the middle
export const GARAGE = {name: 'GARAGE', x0: -14, z0: 22, x1: 26, z1: 38, cx: 10, wallZ: 22.3, w0x: -1.6, w1x: 21.6, door: {x0: 6, x1: 14},
  star: {x: 10, z: 26.6, r: 3.9}, ids: ['dragrace', 'emberreach', 'dday'],   // Star Fighter is out of order: it stays in the hall's back room (RJ 12-30)
  machines: [m('dragrace', 4.8, 30.8, 0.45, {tint: 'steel'}), m('emberreach', 15.2, 30.8, -0.45, {tint: 'turquoise'}), m('dday', 18.4, 33.6, -0.95, {tint: 'cream'})]};
export const WEST_MACHINES = [...ALLEY.machines.map((q, i) => ({...q, area: 'alley', kind: i % 2 ? 'neon' : 'retro'})), ...GARAGE.machines.map((q, i) => ({...q, area: 'garage', kind: i % 2 ? 'retro' : 'neon'}))];
export const WEST_IDS = WEST_MACHINES.map((q) => q.id);
// where a walker may go (rectangles [x0, z0, x1, z1]): the strip west of the hall, the gap, the alley; the hall's south corridor to the garage's roller door, the garage
export const WEST_WALK = [[-73, -4.7, -35, 6.5], [-47.2, 6.4, -42.2, 9.2], [-69, 9.0, -42.2, 25.5]];
export const GARAGE_WALK = [[8.2, 6.4, 13.8, 23.2], [-1, 22.9, 21, 36.5]];
export const inWest = (x, z) => [...WEST_WALK, ...GARAGE_WALK, ...P4_WALK].some((r) => x >= r[0] - 1e-9 && x <= r[2] + 1e-9 && z >= r[1] - 1e-9 && z <= r[3] + 1e-9);
export const nearestWest = (x, z) => { let best = null, bd = 1e9; for (const r of [...WEST_WALK, ...GARAGE_WALK, ...P4_WALK]) { const p = {x: Math.max(r[0], Math.min(r[2], x)), z: Math.max(r[1], Math.min(r[3], z))}, d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } } return best; };
// the way to a place in the alley or the garage: the walk has two doors off the hall's strip (the gap in the alley's north wall, the garage's corridor), so a straight line would run into a wall.
// via(from, to) is the next point to aim at (the target itself when the line is clear). Pure; lobby.js aims through it, the walking tests slice it.
const A_ = {x: -44.5, z: 4.5}, B_ = {x: -44.5, z: 10.5}, C_ = {x: 11, z: 4.4}, D_ = {x: 11, z: 24.2};
const inAl = (p) => p.x < -41.5 && p.z > 9.2, inGa = (p) => p.z > 23.2 && p.x > -1.4 && p.x < 21.5;
// the hall's strip runs straight on to the sand (x 39): a place on the terrace's south side is reached along the strip first (past the air hockey tables like any other walk), never down through the stage corridor's mouth
const SAND = {x: 40.5, z: 5.2};
export function via(f, t) { return t.x > 38.5 && t.z > 7 && f.x < 38.5 && f.z < 6.6 ? via0(f, SAND) : via0(f, t); }
function via0(f, t) {
  // leave the alley or the garage by their own doors FIRST (the lab's and the stage's rules below would otherwise aim straight through a wall)
  if (f.x < -41.5 && f.z > 6.4 && !inAl(t)) { if (f.z > 9.4 && Math.abs(f.x - B_.x) > 0.5) return B_; if (f.z > 5.2) return A_; }
  if ((inGa(f) || inCorr(f, t, 7.9, 14.1)) && !inGa(t)) { if (f.z > 23.6 && Math.abs(f.x - D_.x) > 0.6) return D_; if (f.z > 6.2) return C_; }
  { const v4 = via4(f, t); if (v4 !== t) return v4; }   // the lab's and the stage's corridors (p4-map.js)
  if ((inGa(f) || inCorr(f, t, 7.9, 14.1)) && !inGa(t)) { if (f.z > 23.6 && Math.abs(f.x - D_.x) > 0.6) return D_; if (f.z > 6.2) return C_; }
  if (inAl(t) && !inAl(f)) { if (f.z < 6.4 && Math.abs(f.x - A_.x) > 0.45) return A_; if (f.z < 9.6) return B_; }
  if (inGa(t) && !inGa(f)) { if (!inCorr(f, t, 7.9, 14.1) && Math.abs(f.x - C_.x) > 0.6) return C_; if (f.z < 23.8) return D_; }
  // a door of the hall's front row is reached from the north, never along the row (the fronts of the others are in reach on the way)
  if (t.z > 5.8 && t.z < 6.6 && f.z < 5.5 && Math.abs(f.x - t.x) > 2.2 && t.x > -30 && t.x < 30) return {x: t.x, z: 4.4};
  // the hall's two air hockey tables (x +-15, z -0.2..3.8) stand in the way of a long walk along the strip: go round their near end
  for (const cx of [-15, 15]) { const lo = cx - 2.2, hi = cx + 2.2;
    if ((f.x < lo && t.x > lo) || (f.x > hi && t.x < hi)) { const k = (cx - f.x) / (t.x - f.x), z = f.z + (t.z - f.z) * k; if (z > -0.9 && z < 4.5) return f.z < 4.4 ? {x: f.x < lo ? lo - 0.4 : hi + 0.4, z: 4.8} : {x: f.x < lo ? hi + 0.2 : lo - 0.2, z: 4.8}; } }
  return t;
}
// the area a point is in, for plates: a name plate (machine, door, featured) shows only for a machine in the same one of 'alley', 'garage', 'other' (nothing shows through a wall)
export const wzone = (x, z) => zone4(x, z) || (x < -41.5 && z > 8 ? 'alley' : z > 22.5 && z < 40 && x > -2 && x < 22 ? 'garage' : 'other');
