// the one big arcade floor (lobby redo, RJ 12-29: "the arcade floor even bigger and every single game"): the themed areas of ONE walkable
// floor, which game stands where, and the one pure pair of functions that keep the lobby server (|x| <= 36, z -5.4..6.5, never redeployed)
// happy: toServer on send, toWorld on receive. No THREE, no DOM: node checks it (arcade/tests/floor.mjs).
// Coordinates are metres in the lobby's own frame (places.js): the hall keeps its own, so every old number still means what it meant.
export const SERVER = {x: 36, z0: -5.4, z1: 6.5};   // = void-titan/server/lobby.js STREET (a test keeps them equal)
// the whole floor, as one box: the hall in the middle, the other areas round it (see FLOOR_PLAN.md)
export const WORLD = {x0: -75, x1: 84, z0: -12, z1: 46};
export const AREAS = {
  hall:    {name: 'MAIN HALL',      rect: [-39, -8.2, 39, 7.5],  note: 'neon carpet, the featured cabinet'},
  beach:   {name: 'BEACH TERRACE',  rect: [39, -12, 84, 26],     note: 'sand, sea, pool, water slide, bar'},
  camera:  {name: 'CAMERA DECK',    rect: [58, 26, 84, 46],      note: 'stand up and move: the camera games'},
  puzzle:  {name: 'PUZZLE GARDEN',  rect: [39, 26, 58, 46],      note: 'bright, cute brain games'},
  lab:     {name: 'THE LAB',        rect: [-39, 22, -12, 38],   note: 'the school: how AI works, played'},
  garage:  {name: 'GARAGE',         rect: [-12, 22, 26, 38],     note: 'cars, planes, drones'},
  alley:   {name: 'DARK ALLEY',     rect: [-75, 7.5, -39, 30],   note: 'wet neon night: horror, brawls, shooters'},
  retro:   {name: 'RETRO CORNER',   rect: [-75, -8.2, -39, 7.5], note: 'the old classics'},
  stage:   {name: 'STAGE',          rect: [26, 22, 39, 46],      note: 'music: Juke Box Legend, Chord Trainer'},
};
// every playable thing that stands on the floor: id (the cabinet id of arcade/room.js, school.js, play3d/list.js, or the new id) -> area
export const GAME_AREA = {
  // MAIN HALL
  popstack_featured: undefined,
  bossripper: 'hall', bomber: 'hall', ogtd: 'hall', undertow: 'hall', tidewall: 'hall', breakout: 'hall', claw: 'hall', skee: 'hall', whack: 'hall',
  // BEACH TERRACE
  volley: 'beach', partygames: 'beach', hurdle: 'beach', coinrain: 'beach', airhockey: 'beach', hoops: 'beach', sumo: 'beach', wobbletower: 'beach', hockey: 'beach',
  beachkeeper: 'beach', coconuts: 'beach',
  // CAMERA DECK
  whomp: 'camera', grabnight: 'camera', rimriot: 'camera', ringroll: 'camera',
  // PUZZLE GARDEN
  popstack: 'puzzle', gembrawl: 'puzzle', wordwheel: 'puzzle', cairn: 'puzzle',
  // DARK ALLEY
  severance: 'alley', hellfall: 'alley', brawler: 'alley', swarmbreak: 'alley', doom: 'alley', doommods: 'alley',
  // RETRO CORNER
  quake: 'retro', tyrian: 'retro', jazz: 'retro', omf: 'retro', '2048': 'retro',
  // GARAGE
  dragrace: 'garage', starfighter: 'hall', emberreach: 'garage', dday: 'garage',
  // THE LAB (school.js)
  blueprint: 'lab', minebot: 'lab', headhunt: 'lab', gatefly: 'lab', vecscope: 'lab', priorgpt: 'lab', engine: 'lab', arena: 'lab', fly: 'lab', snipershot: 'lab',
  // STAGE
  jukebox: 'stage', guitar: 'stage',
};
delete GAME_AREA.popstack_featured;
export const inArea = (id) => Object.entries(GAME_AREA).filter(([, a]) => a === id).map(([g]) => g);
export const areaAt = (x, z) => Object.entries(AREAS).find(([, a]) => x >= a.rect[0] && x < a.rect[2] && z >= a.rect[1] && z < a.rect[3])?.[0] || null;

// world <-> server: one affine map per axis, WORLD box onto the server's street box. toWorld(toServer(p)) = p, and anything outside is pulled in first.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), W = WORLD, S = SERVER;
export const toServer = (x, z) => ({x: +(-S.x + (clamp(x, W.x0, W.x1) - W.x0) / (W.x1 - W.x0) * 2 * S.x).toFixed(3), z: +(S.z0 + (clamp(z, W.z0, W.z1) - W.z0) / (W.z1 - W.z0) * (S.z1 - S.z0)).toFixed(3)});
export const toWorld = (x, z) => ({x: W.x0 + (clamp(x, -S.x, S.x) + S.x) / (2 * S.x) * (W.x1 - W.x0), z: W.z0 + (clamp(z, S.z0, S.z1) - S.z0) / (S.z1 - S.z0) * (W.z1 - W.z0)});
