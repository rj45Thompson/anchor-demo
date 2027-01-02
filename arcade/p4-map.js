// the last three areas of the one floor (lobby redo phase 4, RJ 12-30): THE LAB (south of the hall's west half), the STAGE (south of its east end), the RETRO CORNER (the strip west of the hall gate).
// Pure numbers, no THREE, no DOM (the pattern of west-map.js): places.js stands the machines on them, p4.js draws them, node checks them (arcade/tests/p4.mjs). Metres, the lobby's frame; the camera looks north from +z.
// Each has ONE star in the middle (the big Minebot drone; the stage with drums and amps; a pinball machine on the carpet) and its machines turned in round it.
const m = (id, x, z, yaw = 0, o = {}) => ({id, x, z, yaw, ...o});
// the lab: a bright room south of the hall's west half; the hall's carpet runs down a corridor (x -28.5..-22.5) to its door in the north wall
export const LAB = {name: 'THE LAB', x0: -39, z0: 22, x1: -12, z1: 38, cx: -25.5, wallZ: 22.3, w0x: -37.6, w1x: -13.4, door: {x0: -28.5, x1: -22.5},
  star: {x: -25.5, z: 30.0, r: 3.0}, ids: ['minebot', 'blueprint', 'headhunt', 'gatefly', 'vecscope', 'priorgpt', 'engine', 'arena', 'fly', 'snipershot'],
  machines: [m('minebot', -29.6, 25.0, 0.3, {tint: 'amber'}), m('blueprint', -21.4, 25.0, -0.3, {tint: 'turquoise'}), m('headhunt', -33.4, 25.4, 0.2, {tint: 'cream'}), m('gatefly', -17.6, 25.4, -0.2, {tint: 'cream'}),
    m('vecscope', -34.9, 29.0, 1.1, {tint: 'violet'}), m('priorgpt', -34.9, 32.2, 1.1, {tint: 'amber'}), m('engine', -34.9, 35.4, 1.1, {tint: 'turquoise'}),
    m('arena', -16.1, 29.0, -1.1, {tint: 'red'}), m('fly', -16.1, 32.2, -1.1, {tint: 'cream'}), m('snipershot', -16.1, 35.4, -1.1, {tint: 'steel'})]};
// the stage: a small hall east of the garage; the door in its north wall, the deck at the back on the east side, the two machines turned in on the floor
export const STAGE = {name: 'STAGE', x0: 26, z0: 22, x1: 39, z1: 46, cx: 33, wallZ: 22.3, w0x: 26.4, w1x: 38.6, door: {x0: 27.2, x1: 30.4}, z1w: 44,
  deck: {x0: 30.4, z0: 27.4, x1: 38.2, z1: 32.8}, ids: ['jukebox', 'guitar'],
  machines: [m('jukebox', 29.4, 35.4, 0.5, {tint: 'violet'}), m('guitar', 37.2, 35.4, -0.5, {tint: 'amber'})]};
// the retro corner: the strip west of the hall's gate, carpeted and panelled; the walk to the Dark Alley's gap (x -47.5..-41.8) runs along its south side
export const RETRO = {name: 'RETRO CORNER', x0: -75, z0: -8.2, x1: -39, z1: 8.6, cx: -60, star: {x: -61.5, z: -1.6, r: 2.0}, ids: ['quake', 'tyrian', 'jazz', 'omf', '2048'],
  machines: [m('quake', -64.4, -5.4, 0.12, {tint: 'red'}), m('tyrian', -60.0, -5.8, 0.0, {tint: 'cream'}), m('jazz', -55.6, -5.4, -0.12, {tint: 'turquoise'}), m('omf', -66.2, -2.4, 0.95, {tint: 'amber'}), m('2048', -53.8, -2.4, -0.95, {tint: 'violet'})]};
export const P4_MACHINES = [...LAB.machines.map((q, i) => ({...q, area: 'lab', kind: i % 2 ? 'neon' : 'retro'})), ...STAGE.machines.map((q, i) => ({...q, area: 'stage', kind: i % 2 ? 'retro' : 'neon'})), ...RETRO.machines.map((q, i) => ({...q, area: 'retro', kind: i % 2 ? 'neon' : 'retro'}))];
export const P4_IDS = P4_MACHINES.map((q) => q.id);
export const CX = {lab: LAB.cx, stage: STAGE.cx, retro: RETRO.cx};
// the two cabinets that are not in room.js: Chord Trainer (guitar/) stands on the stage
export const GUITAR_CAB = {id: 'guitar', released: '2026-12-27', title: 'CHORD TRAINER', url: '../guitar/', keepEsc: true, about: 'Learn your first chords one finger at a time.', color: 0xf59e0b, body: 0x3a2308};
// where a walker may go ([x0, z0, x1, z1]): the lab's corridor and room; the stage's corridor, the strip beside the deck and the floor in front of it; the retro corner is the strip itself (west-map.js WEST_WALK)
export const LAB_WALK = [[-28.0, 6.4, -23.0, 23.2], [-36.4, 22.9, -14.6, 36.6]];
export const STAGE_WALK = [[27.4, 6.4, 30.2, 23.2], [27.0, 22.9, 30.2, 41.0], [27.0, 34.8, 37.8, 41.0]];
export const RETRO_WALK = [[-73.6, -7.0, -35, 7.0]];
export const P4_WALK = [...LAB_WALK, ...STAGE_WALK, ...RETRO_WALK];
// the way into the lab and the stage: down their corridors from the hall's strip. Like west-map.js via(): the next point to aim at
export const L_A = {x: -25.5, z: 4.4}, L_B = {x: -25.5, z: 24.2}, S_A = {x: 28.8, z: 4.4}, S_B = {x: 28.8, z: 24.2};
const inLab = (p) => p.z > 23.2 && p.x < -14 && p.x > -37, inSt = (p) => p.z > 23.2 && p.x > 26.5 && p.x < 39;
// a corridor's mouth: the hall runs to z 6.5, so only a walker on the corridor's middle line is counted in it between z 6.4 and 7 (walkers come out along that line). One rule for the lab, the stage and the garage (west-map.js), so a walker never flips between two ways on the line z 6.4
export const inCorr = (f, t, x0, x1) => f.x > x0 && f.x < x1 && (f.z > 7.0 || (f.z > 6.4 && Math.abs(f.x - (x0 + x1) / 2) < 0.7));
export function via4(f, t) {
  if ((inLab(f) || inCorr(f, t, -28.2, -22.8)) && !inLab(t)) { if (f.z > 23.6 && Math.abs(f.x - L_B.x) > 0.6) return L_B; if (f.z > 6.2) return L_A; }
  if ((inSt(f) || inCorr(f, t, 27.2, 30.4)) && !inSt(t)) { if (f.z > 23.6 && Math.abs(f.x - S_B.x) > 0.6) return S_B; if (f.z > 6.2) return S_A; }
  if (inLab(t) && !inLab(f)) { if (!inCorr(f, t, -28.2, -22.8) && Math.abs(f.x - L_A.x) > 0.6) return L_A; if (f.z < 23.8) return L_B; }
  if (inSt(t) && !inSt(f)) { if (!inCorr(f, t, 27.2, 30.4) && Math.abs(f.x - S_A.x) > 0.6) return S_A; if (f.z < 23.8) return S_B; }
  return t;
}
export const inP4 = (x, z) => P4_WALK.some((r) => x >= r[0] - 1e-9 && x <= r[2] + 1e-9 && z >= r[1] - 1e-9 && z <= r[3] + 1e-9);
export const zone4 = (x, z) => z > 22.5 && z < 40 && x < -13 && x > -38.5 ? 'lab' : z > 22.5 && x > 26 && x < 39 ? 'stage' : x < -38.5 && x > -76 && z < 8 && z > -9 ? 'retro' : null;
