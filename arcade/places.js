// arcade-hall: where the machines of arcade/room.js stand, which one is in reach, and how far a walker may go. Two rooms use this file:
// the arcade hall is wide and laid out in zones (RJ 12-16 "bigger more space for games. They are very crowded"), the school keeps its
// horseshoe. In both the walk area is one plain rectangle (or a flared one) with every machine outside it, so there is nothing to walk
// round. No THREE, no DOM: node checks it (arcade/tests/layout.mjs). The list is read from the arcade, never copied: a cabinet added
// there stands in the hall too.
import {CABINETS} from '../arcade/room.js';
import {SCHOOL} from '../arcade/school.js';
import {QUAKE_ROOM} from '../arcade/quakeroom.js';
import {PUZZLE_ROOM, CAMERA_ROOM, PARTY_ROOM, CAMERA_DARK, CAMERA_ALSO_HALL, CAMERA_SOON} from '../arcade/puzzleroom.js';
import {MACHINES3D} from '../arcade/play3d/list.js';
import {TERRACE, POOL, RIDE_SPOT, walkRect, outOfPool, inPool, groundY} from './terrace-map.js';
import {SOUTH_MACHINES, TINT} from './south-map.js';
import {WEST_MACHINES, WEST_IDS, TINT2, inWest, nearestWest, via} from './west-map.js';
import {P4_MACHINES, P4_IDS, CX as P4_CX, GUITAR_CAB} from './p4-map.js';
export const viaWest = (from, to) => ROOM === 'hall' ? via(from, to) : to;

// which room this page is: the hall, or the school (its page says so before this loads). The same code builds both.
export const CAMERA = globalThis.ARCADE_ROOM === 'camera';   // the Camera room is the Puzzle room's shell with its own list (arcade/puzzleroom.js)
export const PARTY = globalThis.ARCADE_ROOM === 'party';
export const BEACHY = PARTY || CAMERA;   // the beach rooms (Party Room, Camera Room): one shell, the sand and sea of Saltwater Slam   // the Party Room (12-23) is the same shell with its own list and decor
export const ROOM = globalThis.ARCADE_ROOM === 'school' ? 'school' : globalThis.ARCADE_ROOM === 'quake' ? 'quake' : globalThis.ARCADE_ROOM === 'puzzle' || CAMERA || PARTY ? 'puzzle' : 'hall';
export const SMALL = ROOM !== 'hall';   // the school and the Quake room are small rooms with one big machine at the back (RJ 12-21: the Quake room)
export const BOSS_ID = ROOM === 'school' ? 'blueprint' : ROOM === 'quake' ? 'quake' : ROOM === 'puzzle' ? (PARTY ? PARTY_ROOM : CAMERA ? CAMERA_ROOM : PUZZLE_ROOM)[0].id : 'bossripper', CAB_H = 3.15, BOSS_H = 4.5, REACH = 1.2;   // heights in metres
// the FEATURED cabinet: it stands on the dais, large, and a visitor arrives in front of it with PLAY under the thumb (12-22). To feature
// another game change this one id; Boss Ripper then has its place at the head of the PARTY row (or the dais, when it is the one featured)
export const FEATURED_ID = ROOM === 'hall' ? 'popstack' : BOSS_ID;
export const WIDTH = 0.49, DEPTH = 0.55;   // a machine's footprint as a share of its height (the widest and deepest of the three models)

// ---- the hall's zones. A cabinet's zone is its own `zone` field, else this list, else NEW GAMES; broken and corner ones are the back room.
export const BEACH_IDS = ['volley', 'partygames', 'hurdle', 'coinrain', 'sumo', 'wobbletower', 'hockey', ...SOUTH_MACHINES.map((q) => q.id).filter((i) => i !== 'popstack'), ...WEST_IDS.filter((i) => i !== 'bossripper'), ...P4_IDS];   // the beach terrace's cabinets (RJ 12-29: every game on the one floor): they stand round the pool, not in the hall's rows
export const ZONES = {party: 'PARTY', new: 'NEW GAMES', back: 'BACK ROOM'};   // CLASSICS (Quake, Tyrian, Jazz, OMF) moved to the Retro Corner (phase 4)
const ZONE_OF = {airhockey: 'party', ringroll: 'party', bomber: 'party', swarmbreak: 'party', brawler: 'party', volley: 'party', jukebox: 'party',
  doom: 'classic', doommods: 'classic' /* beside DOOM: NEW GAMES was full when HELLFALL came (12-28) */, quake: 'classic', tyrian: 'classic', jazz: 'classic', omf: 'classic'};
export const zoneOf = (c) => ROOM === 'hall' && BEACH_IDS.includes(c.id) ? 'beach' : c.id === FEATURED_ID ? 'featured' : c.id === 'bossripper' ? 'party' : c.broken || c.corner ? 'back' : c.zone || ZONE_OF[c.id] || 'new';
// one row along the back wall, every machine facing the floor and the camera (RJ 12-17 "Make the games laid out so the screens show").
// Left of the featured cabinet: PARTY, then CLASSICS. Right: NEW GAMES, the BACK ROOM at the far end. Only a side that has outgrown its ten places
// goes on round the corner and down the side wall, so a game added later never breaks the hall.
const X0 = 3.2, GAPX = 3.21, ROW_Z = -6.2, WALL_Z = [-1.75, 1.5, 4.75], MAX_BACK = 11;
export function zoned(list) {
  const rest = list.filter((c) => c.id !== FEATURED_ID).sort((a, b) => (b.id === 'bossripper') - (a.id === 'bossripper')), of = (z) => rest.filter((c) => zoneOf(c) === z);
  const left = [...of('party'), ...of('classic')], fresh = rest.filter((c) => !['party', 'classic', 'back'].includes(zoneOf(c)));
  const back = [...of('back').filter((c) => c.corner), ...of('back').filter((c) => !c.corner)];
  const per = 1 + WALL_Z.length, nb = Math.min(MAX_BACK, Math.max(5, left.length, fresh.length + back.length));
  if (Math.max(left.length, fresh.length + back.length) > nb + per) throw new Error('places: the hall is full (' + rest.length + ' machines): add places');
  const right = [...fresh, ...Array(Math.max(0, nb - fresh.length - back.length)).fill(null), ...back];
  // the hall keeps its width (the west gate, the beach gate and the garage corridor are cut into its walls at fixed places): when machines leave for the other areas the rows close up and spread a little, with no holes
  const GAP = Math.min(4.6, Math.max(GAPX, (35.3 - X0) / (nb - 1))), last = X0 + GAP * (nb - 1), wall = Math.max(37.5, last + (Math.max(left.length, right.length) > nb ? 4.05 : 2.2));
  const place = (i, s) => {
    if (i < nb) return {x: +(s * (X0 + GAP * i)).toFixed(2), z: ROW_Z, yaw: 0, k: -s * 0.87};
    if (i === nb) return {x: +(s * (last + 3.3)).toFixed(2), z: -5.15, yaw: -s * Math.PI / 4, k: 0.45};
    return {x: +(s * wall).toFixed(2), z: WALL_Z[i - nb - 1], yaw: -s * Math.PI / 2, k: 0.5};
  };
  const spots = new Map();
  left.forEach((c, i) => spots.set(c, place(i, -1)));
  right.forEach((c, i) => { if (c) spots.set(c, place(i, 1)); });
  return {nb, wall, spots, walk: {x: +(wall - 1.5).toFixed(2), zf: 0, slope: 0, z0: -4.7, z1: 6.5}};
}
// the Quake cabinet stands in its own room now, not in the hall's CLASSICS (RJ 12-21)
const HALL_LIST = CABINETS.filter((c) => c.id === FEATURED_ID || c.id !== 'quake' && !(ROOM === 'hall' && BEACH_IDS.includes(c.id)) && !PUZZLE_ROOM.includes(c) && (!CAMERA_ROOM.includes(c) || CAMERA_ALSO_HALL.includes(c.id)) && !PARTY_ROOM.includes(c));   // the puzzle cabinets stand in the Puzzle room (RJ 12-21)
const ZONED = SMALL ? null : zoned(HALL_LIST);
// the walk area; z1 = server/lobby.js STREET.z1. The school's is narrow at the back, opening towards the door (x widens past z = zf)
export const WALK = ZONED ? ZONED.walk : BEACHY ? {x: 4.2, zf: 0, slope: 1.2, z0: -4.3, z1: 8.6} : {x: 4.3, zf: -1.5, slope: 0.28, z0: -3.15, z1: 6.5};
export const halfAt = (z) => WALK.x + Math.max(0, z - WALK.zf) * WALK.slope;
export const START = BEACHY ? {x: 0, z: -3.2, f: Math.PI} : ZONED ? {x: 1.05, z: -4.35, f: Math.PI} : {x: 0, z: 2.6, f: Math.PI};     // in the hall right before the featured cabinet, in reach of it and a metre off its middle and close to it (12-23: upright, the figure no longer covers the cabinet); in a small room inside the door
export const HALL = BEACHY ? {x: 60, back: -10, front: 14} : ZONED ? {x: +(ZONED.wall + 1.5).toFixed(2), back: -8.2, front: 22} : {x: 10.6, back: -6.6, front: 15};   // the walls
const BACK = [[2.25, -4.5, 0], [3.95, -4.25, 0.16]], WING_X = 5.15, WING_Z = -2.3, WING_STEP = 2.1, WING_FLARE = 0.27, WING_YAW = 0.64;

const wingSlots = Math.max(0, Math.floor((6.5 - 0.8 - WING_Z) / WING_STEP) + 1);   // wing places whose front is still on the walk area
export const sideCap = () => BACK.length + wingSlots;
const CORNER = [{x: -8.05, z: 7.1, yaw: 1.45}];

// AIR HOCKEY is a table, not a cabinet (RJ 12-24): the hall's CC0 model at playing size, w x l metres, top at th, its sign's upper edge at h.
// You stand at the near end; off: that far to the side of the middle, so on the open floor the player does not hide the table. table: machines.js builds it, walkRound goes round its real rectangle
export const TABLE = {w: 1.9, l: 3.1, th: 1.25, h: 2.75};
const tableAt = (cab, x, z, yaw, off = 0) => { const d = TABLE.l / 2 + (off ? 0.2 : 0.65); return {cab, table: true, x, z, yaw, h: TABLE.h, r: TABLE.w / 2, front: {x: +(x + Math.sin(yaw) * d + Math.cos(yaw) * off).toFixed(2), z: +(z + Math.cos(yaw) * d - Math.sin(yaw) * off).toFixed(2)}}; };

const PUZZLE_GAP = 4.6;
// the beach rooms' half circle: angles of the places from the middle outwards (left, right, left ...), radius, centre; the Camera Room's dark corner (Don't Move) stands apart, front right
const ARC = {A: [-32, 30, -60, 52, -82, 74, -104, 96, -122, 118, -140], R: 5.8, C: {x: 0, z: -1.0}, dark: 7};   // the Camera Room's dark corner is place 7 (right side); the games and then the crates take the others in order
const FREE = ARC.A.map((_, i) => i).filter((i) => !(CAMERA && i === ARC.dark));
export const arcSpot = (i, R = ARC.R) => { const a = ARC.A[i] * Math.PI / 180; return {x: +(R * Math.sin(a)).toFixed(2), z: +(ARC.C.z - R * Math.cos(a)).toFixed(2), yaw: +(-a).toFixed(3)}; };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export function streetCabinets(list = ROOM === 'school' ? SCHOOL : ROOM === 'quake' ? QUAKE_ROOM : ROOM === 'puzzle' ? (PARTY ? PARTY_ROOM : CAMERA ? CAMERA_ROOM : PUZZLE_ROOM) : HALL_LIST, bossId = FEATURED_ID) {
  const boss = list.find((c) => c.id === bossId);
  if (!boss) throw new Error('places: the list has no ' + bossId + ' cabinet');
  if (ZONED && bossId === FEATURED_ID) {
    const L = zoned(list);
    const stood = (c) => {
      const {k, ...p} = L.spots.get(c), d = DEPTH * CAB_H / 2 + 0.75, fx = p.x + Math.sin(p.yaw) * d + Math.cos(p.yaw) * k, fz = p.z + Math.cos(p.yaw) * d - Math.sin(p.yaw) * k;
      return {cab: c, ...p, h: CAB_H, front: {x: +clamp(fx, -L.walk.x, L.walk.x).toFixed(2), z: +clamp(fz, L.walk.z0, L.walk.z1).toFixed(2)}};
    };
    return [{cab: boss, x: 0, z: ROW_Z, yaw: 0, h: BOSS_H, front: {x: -0.9, z: -4.2}, also: {x: 0, z: -4.2}}, ...list.filter((c) => c !== boss).map(stood)];
  }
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
  if (BEACHY) {   // the Party Room (12-23) and the Camera Room (12-29): a half circle on a wooden deck, every machine turned to the player, the big one in the middle
    const side = list.filter((c) => c !== boss && !(CAMERA && CAMERA_DARK.includes(c.id))), A = ARC.A, R = ARC.R, C = ARC.C, ix = (i) => (CAMERA ? FREE[i] : i);   // the table is wider than a cabinet: its side has more room
    return [{...at(boss, {x: 0, z: -6.2, yaw: 0}, BOSS_H), also: {x: 0, z: -4.2}}, ...side.map((c, i) => { const a = A[ix(i)] * Math.PI / 180; if (c.id === 'airhockey') return tableAt(c, +(5.4 * Math.sin(a)).toFixed(2), +(C.z - 5.4 * Math.cos(a)).toFixed(2), +(-a).toFixed(3)); const s = at(c, {x: +(R * Math.sin(a)).toFixed(2), z: +(C.z - R * Math.cos(a)).toFixed(2), yaw: +(-a).toFixed(3)}, CAB_H); if (i === 1) s.front.x = 1.95; return s; }), ...list.filter((c) => CAMERA && CAMERA_DARK.includes(c.id)).map((c) => at(c, arcSpot(ARC.dark), CAB_H))];   // the second one's front lay 17 cm from Party Games' own
  }
  // the Puzzle room: every cabinet the same size in one row along the back wall, space between them (no big middle machine)
  if (ROOM === 'puzzle') return list.map((c, i) => at(c, {x: +((i - (list.length - 1) / 2) * PUZZLE_GAP).toFixed(2), z: -4.5, yaw: 0}, CAB_H));
  // out of order: off the row, against the right wall by the door
  const broken = list.filter((c) => c.broken).map((c, i) => at(c, {x: 8.05 + i * 0.45, z: 7.1 + i * 1.6, yaw: -1.45}, CAB_H));
  return [{...at(boss, {x: 0, z: -4.5, yaw: 0}, BOSS_H), also: {x: 0, z: -2.9}}, ...rest.map((c, i) => at(c, spots[i], CAB_H)), ...corner.map((c, i) => at(c, CORNER[i], CAB_H)), ...broken];
}
// in twos along the pool's long side (a pair under one parasol), bigger than the hall's: close and readable. Every one faces the camera (+z), so they stand on the pool's far (north) side and by the door
const BEACH_SPOTS = {volley: [43.2, 0.8], partygames: [46.6, 0.8], hurdle: [50.0, 0.8], coinrain: [66.2, 0.8], sumo: [69.6, 0.8], wobbletower: [73.0, 0.8], hockey: [76.4, 0.8]}, BEACH_H = 3.9, BEACH_TINT = {volley: 0xf4efe2, partygames: 0xf2786a, hurdle: 0x3cc4c0, coinrain: 0xf6c84a, sumo: 0xf4efe2, wobbletower: 0xf2786a, hockey: 0x3cc4c0};
// the two small areas south of the terrace (south-map.js): the Camera Deck (four camera games, Beach Keeper and Coconuts at its ends) and the Puzzle Garden (Pop Stack's second machine: the hall keeps its featured one)
export const BEACH_PLACED = ROOM === 'hall' ? [...BEACH_IDS.filter((id) => !SOUTH_MACHINES.some((q) => q.id === id) && !WEST_IDS.includes(id) && !P4_IDS.includes(id)).map((id) => { const cab = CABINETS.find((c) => c.id === id), [x, z] = BEACH_SPOTS[id], d = DEPTH * BEACH_H / 2 + 0.75; return {cab, x, z, yaw: 0, h: BEACH_H, tint: BEACH_TINT[id], front: {x: +(x - 0.95).toFixed(2), z: +(z + d).toFixed(2)}}; }),
  ...SOUTH_MACHINES.map((q) => { const cab = CABINETS.find((c) => c.id === q.id), d = DEPTH * BEACH_H / 2 + 0.75, k = q.x < (q.x < 58 ? 49 : 72) ? 0.7 : -0.7, twin = q.id === 'popstack';   // the stand spot: in front, a step towards the middle of the area so the hero does not cover the screen
    return {cab, x: q.x, z: q.z, yaw: q.yaw, h: BEACH_H, kind: q.kind, tint: TINT[q.tint], ...(twin ? {at: 'popstackgarden', twin: true} : {}), front: {x: +(q.x + Math.sin(q.yaw) * d + Math.cos(q.yaw) * k).toFixed(2), z: +(q.z + Math.cos(q.yaw) * d - Math.sin(q.yaw) * k).toFixed(2)}}; }),
  // phase 3 (12-30): the Dark Alley and the Garage (west-map.js); lazy: their bodies and pictures load when the walk goes there
  ...WEST_MACHINES.map((q) => { const cab = CABINETS.find((c) => c.id === q.id), d = DEPTH * BEACH_H * (q.big || 1) / 2 + 0.75, cx = q.area === 'alley' ? -57 : 10, k = q.x < cx ? 0.7 : -0.7;
    return {cab, x: q.x, z: q.z, yaw: q.yaw, h: BEACH_H, kind: q.kind, tint: TINT2[q.tint], lazy: q.area, ...(q.big ? {h: BEACH_H * q.big} : {}), ...(q.twin ? {at: q.at, twin: true} : {}), front: {x: +(q.x + Math.sin(q.yaw) * d + Math.cos(q.yaw) * k).toFixed(2), z: +(q.z + Math.cos(q.yaw) * d - Math.sin(q.yaw) * k).toFixed(2)}};}),
  // phase 4 (12-30): the Lab (the school's games, Minebot first), the Stage (Juke Box Legend, Chord Trainer) and the Retro Corner (the old classics): p4-map.js, drawn by p4.js
  ...P4_MACHINES.map((q) => { const cab = q.id === 'guitar' ? GUITAR_CAB : q.id === 'minebot' ? {...SCHOOL.find((c) => c.id === 'minebot'), title: 'MINEBOT'} : [...CABINETS, ...SCHOOL].find((c) => c.id === q.id), d = DEPTH * BEACH_H / 2 + 0.75, k = q.x < P4_CX[q.area] ? 0.7 : -0.7;
    return {cab, x: q.x, z: q.z, yaw: q.yaw, h: BEACH_H, kind: q.kind, tint: TINT2[q.tint], lazy: q.area, front: {x: +(q.x + Math.sin(q.yaw) * d + Math.cos(q.yaw) * k).toFixed(2), z: +(q.z + Math.cos(q.yaw) * d - Math.sin(q.yaw) * k).toFixed(2)}}; })] : [];
export const PLACED = [...streetCabinets(), ...BEACH_PLACED];   // the room as built: the one set of places everything points at
// the door to the other room: a frame you walk up to like a machine. Its front is on the walk area. The hall has two (the school at the front
// left, the Quake room at the front right, its mirror); the school and the Quake room have one back to the hall.
const mkDoor = (to, x, z, yaw, side) => {
  const h = 2.7, d = 0.85, front = {x: +(x + Math.sin(yaw) * d).toFixed(2), z: +(z + Math.cos(yaw) * d).toFixed(2)};
  // arrive: where a player coming back through it appears: open floor on the room's side of the frame (on `front` the frame hid half the avatar, and
  // that close to the camera the rest was off the bottom of a phone). The door is in reach from there too (also)
  const arrive = {x: +(front.x + side * 1.75).toFixed(2), z: +(front.z - 1.9).toFixed(2)};
  return {cab: {...to, door: true, released: '', url: to.href}, x, z, yaw, h, front, arrive, also: arrive};
};
const BACK_TO_HALL = {id: 'arcade', title: 'ARCADE', sub: 'BACK TO THE HALL', color: 0xff2fb3};
export const DOOR = (() => {
  const to = ROOM === 'school' ? {...BACK_TO_HALL, href: '../arcade/?at=school'}
    : ROOM === 'quake' ? {...BACK_TO_HALL, href: '../arcade/?at=quakeroom', color: 0xe8801f}
    : ROOM === 'puzzle' ? {...BACK_TO_HALL, href: PARTY ? '../arcade/?at=partyroom' : CAMERA ? '../arcade/?at=cameraroom' : '../arcade/?at=puzzleroom', color: PARTY ? 0xffc93d : 0xff6fa5}
    : {id: 'school', title: 'MAD SCIENTIST LAB FOR WORLD DOMINATION', sub: 'HOW LLMS WRITE CODE', href: '../arcade/?at=minebot', color: 0x59a7ff};
  return mkDoor(to, ZONED ? -5.2 : BEACHY ? -11 : -3.0, ZONED ? 5.5 : BEACHY ? 7.6 : 5.4, 0.3, 1);   // the Party Room's gate stands off to the side, behind the start
})();
// the hall's second door, the Quake room's, at the front right
export const QUAKE_DOOR = ROOM === 'hall' ? mkDoor({id: 'quakeroom', title: 'QUAKE ROOM', sub: 'THE 1996 SHOOTER, AND MODS', href: '../quake/', color: 0xe8801f}, 5.2, 5.5, -0.3, -1) : null;
// the camera games' room (12-22), at the front left of the school's door
export const CAMERA_DOOR = ROOM === 'hall' ? mkDoor({id: 'cameraroom', title: 'CAMERA ROOM', sub: 'STAND UP, PROP YOUR PHONE, MOVE', href: '../arcade/?at=grabnight', color: 0xa855f7}, -10.4, 5.5, 0.3, 1) : null;
// the third, the Puzzle room's, at the front middle
export const PUZZLE_DOOR = ROOM === 'hall' ? mkDoor({id: 'puzzleroom', title: 'PUZZLE ROOM', sub: 'BRIGHT, CUTE BRAIN GAMES', href: '../arcade/?at=gembrawl', color: 0xff6fa5}, 0, 5.5, 0, 1) : null;
// the fifth, the Party Room's (12-23), at the front far right
export const PARTY_DOOR = ROOM === 'hall' ? mkDoor({id: 'partyroom', title: 'PARTY ROOM', sub: 'THE BEACH FESTIVAL, PARTY CABINETS', href: '../partyroom/', color: 0xffc93d}, 10.4, 5.5, -0.3, -1) : null;
// phase 3 (12-30): two lit doors at the hall's front ends, readable from the start: the Dark Alley (west gate) and the Garage (roller door); each lands at the new area's first machine
export const ALLEY_DOOR = ROOM === 'hall' ? mkDoor({id: 'darkalley', title: 'DARK ALLEY', sub: 'WET NEON NIGHT, SMASHED TV', href: '../arcade/?at=swarmbreak', color: 0xff3a2a}, -34, 5.5, 0.3, 1) : null;
export const GARAGE_DOOR = ROOM === 'hall' ? mkDoor({id: 'garage', title: 'GARAGE', sub: 'CARS, PLANES, DRAG RACE', href: '../arcade/?at=dragrace', color: 0xf4c82a}, 34, 5.5, -0.3, -1) : null;
export const DOORS = QUAKE_DOOR ? [DOOR, QUAKE_DOOR, PUZZLE_DOOR, CAMERA_DOOR, ALLEY_DOOR, GARAGE_DOOR]   /* the Party Room's games stand on the beach terrace now: its door is gone (its old link still lands in its room) */ : [DOOR];
// the working machines on the floor (play3d/list.js), each played from just in front of it
// Hoops moved from the hall to the Party Room (12-23): a real hoop machine is a party thing
const HOOPS_PARTY = {x: 8.4, z: 3.2, yaw: -1.2};   // its front must lie on the walk area (12-25: at z 1.6 nobody could reach it)
// the hall's two air hockey tables open the game too. at: the name a player comes back to (?at=airhockey is the Party Room's table)
export const TABLES = ROOM === 'hall' ? [-1, 1].map((s, i) => ({...tableAt(CABINETS.find((c) => c.id === 'airhockey'), s * 15, 1.8, 0, -s * 1.4), at: 'hockeytable' + (i || ''), twin: i > 0})) : [];
const HOOPS_BEACH = {x: 79.5, z: 5, yaw: 0};   // Hoops moved to the beach terrace (the hall's rows had no place for it; its front must lie on the terrace walk area)
export const MACHINES = [...(ROOM === 'hall' ? MACHINES3D.map((c) => c.id === 'hoops' ? {...c, ...HOOPS_BEACH} : c) : PARTY ? MACHINES3D.filter((c) => c.id === 'hoops').map((c) => ({...c, ...HOOPS_PARTY})) : []).map((c) => { const d = c.r + 0.6, a = c.yaw + (c.x < 0 ? 0.8 : -0.8); return {cab: c, x: c.x, z: c.z, yaw: c.yaw, h: c.h, r: c.r, front: {x: +(c.x + Math.sin(a) * d).toFixed(2), z: +(c.z + Math.cos(a) * d).toFixed(2)}}; }), ...TABLES];
// RJ 12-17 "Show the arcade where we want YOU (war poster) to put your game in the arcade": a poster on a stand, right of where you walk in
export const POSTER = SMALL ? null : {cab: {id: 'poster', poster: true, title: 'THE POSTER', sub: 'PUT YOUR GAME IN THE ARCADE', released: ''}, x: 3.9, z: 1.6, yaw: -0.16, h: 3.0, r: 0.8, front: {x: 3.1, z: 2.85}};
// RJ 12-19 (BURNDOWN 28d): the satire token machine, the Tripo model on the back wall; you walk up and feed it a bill (coins.js)
export const COIN = SMALL ? null : {cab: {id: 'coins', coin: true, title: 'THE MACHINE', sub: 'NO REAL MONEY HERE', released: ''}, x: -18.92, z: -6.7, yaw: 0, h: 1.9, r: 0.9, front: {x: -18.92, z: -4.9}};
// RJ/marketing 12-21: nobody meets a profile form at the door any more; a new player walks in as a guest and the profile is offered here, on a
// board left of the entrance (the poster's mirror). main.js opens the profile card from it; it needs no server and no art file.
export const BOARD = SMALL ? null : {cab: {id: 'profileboard', board: true, title: 'MAKE YOUR PROFILE', sub: 'PICK A NAME AND AN AVATAR', released: ''}, x: -3.9, z: 1.6, yaw: 0.16, h: 2.2, r: 0.7, front: {x: -3.1, z: 2.85}};
// the water slide at the top of the terrace's dune: stand on the ring and ride it down into the pool (lobby.js ride)
export const SLIDE = ROOM === 'hall' ? {cab: {id: 'slide', slide: true, title: 'THE WATER SLIDE', sub: 'RIDE IT DOWN INTO THE POOL', released: ''}, x: RIDE_SPOT.x, z: RIDE_SPOT.z, yaw: 0, h: 2.4, r: 0.01, front: {x: RIDE_SPOT.x, z: RIDE_SPOT.z}} : null;
export const SPOTS = [...PLACED, ...MACHINES, ...(POSTER ? [POSTER] : []), ...(BOARD ? [BOARD] : []), ...(COIN ? [COIN] : []), ...(SLIDE ? [SLIDE] : []), ...DOORS];
// left to right as a player at the door reads the horseshoe: the angle round the middle of the room
export const around = (s) => Math.atan2(s.x, 2 - s.z);

// the beach terrace (arcade/terrace.js) joins the hall's east end: in the hall the walk area is the hall's strip plus the terrace's rectangle
export const TWALK = ROOM === 'hall' ? walkRect() : null;
const inTerrace = (x, z) => !!TWALK && x >= TWALK.x0 - 1e-9 && x <= TWALK.x1 + 1e-9 && z >= TWALK.z0 - 1e-9 && z <= TWALK.z1 + 1e-9;
export const inBlock = (x, z) => (Math.abs(x) > halfAt(z) + 1e-9 || z < WALK.z0 - 1e-9 || z > WALK.z1 + 1e-9) && !inTerrace(x, z) && !(ROOM === 'hall' && inWest(x, z)) || (TWALK ? inPool(x, z) : false);
// how high the ground is under a walker: the dune of the terrace, the pool's floor (wading), else 0
export const standY = (x, z) => ROOM !== 'hall' || x < TERRACE.x0 - 1 ? 0 : x > POOL.x0 && x < POOL.x1 && z > POOL.z0 && z < POOL.z1 ? -0.5 : groundY(x, z);
export function walkRound(from, to) {
  for (const m of [...(POSTER ? [...MACHINES, POSTER, BOARD, COIN] : MACHINES), ...BEACH_PLACED.map((b) => ({x: b.x, z: b.z, r: 1.0}))]) { const dx = to.x - m.x, dz = to.z - m.z, d = Math.hypot(dx, dz);
    if (m.table) {   // a long table: its rectangle and a body's half width, out over the nearest side
      const c = Math.cos(m.yaw), s = Math.sin(m.yaw), u = dx * c - dz * s, v = dx * s + dz * c, hw = TABLE.w / 2 + 0.4, hl = TABLE.l / 2 + 0.4; if (Math.abs(u) >= hw || Math.abs(v) >= hl) continue;
      const side = hw - Math.abs(u) < hl - Math.abs(v), nu = side ? (u < 0 ? -hw : hw) : u, nv = side ? v : (v < 0 ? -hl : hl); to = {x: m.x + nu * c + nv * s, z: m.z - nu * s + nv * c}; continue; }
    if (d < m.r) to = d < 1e-6 ? {x: m.x, z: m.z + m.r} : {x: m.x + dx / d * m.r, z: m.z + dz / d * m.r}; }   // round a machine on the floor, never through it
  if (TWALK) to = outOfPool(to.x, to.z);   // round the pool, never into it (a ride is the way in)
  if (!inBlock(to.x, to.z)) return to;
  const z = clamp(to.z, WALK.z0, WALK.z1), h = halfAt(z), c1 = {x: clamp(to.x, -h, h), z};
  if (!TWALK) return c1;
  const c2 = {x: clamp(to.x, TWALK.x0, TWALK.x1), z: clamp(to.z, TWALK.z0, TWALK.z1)};
  const c3 = ROOM === 'hall' ? nearestWest(to.x, to.z) : null, d1 = Math.hypot(c1.x - to.x, c1.z - to.z), d2 = Math.hypot(c2.x - to.x, c2.z - to.z);
  return c3 && Math.hypot(c3.x - to.x, c3.z - to.z) < Math.min(d1, d2) ? c3 : d2 < d1 ? c2 : c1;
}

export function cabinetAt(x, z) {
  let best = null, bd = REACH;
  // s.also: the big middle machine is also played from dead ahead
  for (const s of SPOTS) { let d = Math.hypot(x - s.front.x, z - s.front.z);
    if (s.also) d = Math.min(d, Math.hypot(x - s.also.x, z - s.also.z));
    if (d <= bd) { best = s; bd = d; } }
  return best;
}

// the COMING SOON crates of the Camera Room: the free places of the arc, after the games that stand there (puzzleroom.js CAMERA_IDS)
export const SOON = CAMERA ? FREE.slice(FREE.length - CAMERA_SOON).map((i) => arcSpot(i, ARC.R + 1.7)) : [];   // the crates stand further out than the games: the games are the heroes
