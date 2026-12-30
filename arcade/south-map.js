// the CAMERA DECK and the PUZZLE GARDEN (lobby redo phase 2, RJ 12-29): two small areas south of the beach terrace, one walkable floor with it. Pure numbers (no THREE, no DOM):
// places.js stands the machines on them, south.js draws them, node checks them (arcade/tests/south.mjs). Metres, the lobby's frame; the camera looks north from +z.
// Both have ONE star in the middle and two machines each side, the Deck's turned in towards it. Nothing stands between the camera and a machine.
export const H = 3.9;   // the machines' height (as the beach cabinets)
const m = (id, x, z, yaw = 0) => ({id, x, z, yaw});
export const DECK = {name: 'CAMERA DECK', x0: 58, z0: 26, x1: 84, z1: 46, cx: 72, pier: {x0: 61.6, x1: 82.4, z0: 27.2, z1: 47}, stage: {x0: 68.6, x1: 75.4, z0: 26.8, z1: 30.8, h: 0.55},
  star: {x: 72, z: 27.2, w: 6.4, h: 3.6}, ids: ['whomp', 'grabnight', 'rimriot', 'ringroll'],
  // a horseshoe: the inner two stand at the back, the outer ones step forward and turn in, so the row is narrow and every machine faces the middle
  machines: [m('beachkeeper', 63.4, 36.4, 1.0), m('whomp', 64.9, 33.6, 0.8), m('grabnight', 67.3, 31.8, 0.4), m('rimriot', 76.7, 31.8, -0.4), m('ringroll', 79.1, 33.6, -0.8), m('coconuts', 80.6, 36.4, -1.0)]};
export const GARDEN = {name: 'PUZZLE GARDEN', x0: 39, z0: 26, x1: 58, z1: 46, lawn: {x0: 40.2, x1: 57.8, z0: 28.2, z1: 47}, star: {x: 49, z: 30.6}, tree: {h: 5.0}, path: {x: 49, z0: 22.4, z1: 28.2},
  ids: ['popstack', 'gembrawl', 'wordwheel', 'cairn'], machines: [m('popstack', 42.6, 33.4, 0.6), m('gembrawl', 45.0, 31.4, 0.25), m('wordwheel', 53.0, 31.4, -0.25), m('cairn', 55.4, 33.4, -0.6)],
  beds: [], benches: []};   // (no bench model in the repo: the two benches wait for one)
// big gems at the tree's foot (arcade/decor/garden/gem-*.glb, the Gem Brawl gems shrunk to ~3k tris): file, height, dx, dz from the tree, yaw. None stands where the player does (in front, in the middle)
export const GEMS = [['gem-red', 2.25, -2.4, 0.8, 0.4], ['gem-blue', 2.4, 2.5, 0.8, 0.1], ['gem-yellow', 1.65, -3.5, 2.4, 0.6]];
// the tint of each machine: the original's DARK pixels only turn coral, turquoise or cream. kind: the two cabinet shapes alternate left to right, so two neighbours never share a body colour
export const TINT = {coral: 0xf2786a, turquoise: 0x3cc4c0, cream: 0xf4efe2};
export const SOUTH_MACHINES = [...DECK.machines, ...GARDEN.machines].map((q, i) => ({...q, kind: i % 6 % 2 ? 'neon' : 'retro', tint: ['coral', 'turquoise', 'cream', 'coral', 'turquoise', 'cream', 'turquoise', 'cream', 'coral', 'turquoise'][i]}));
export const SOUTH_IDS = SOUTH_MACHINES.map((q) => q.id);
