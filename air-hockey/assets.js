// Air Hockey model manifest. One slot = one thing the player sees. To swap real art in, edit ONLY this file:
//   url   the PC glb (meshopt + webp, < 800 KB)          low  the phone glb (< 300 KB); same url if no pair exists yet
//   fit   how big it is drawn, in table units (the table is 100 x 100): w = width (x), d = depth (z), h = height; any one of them is enough,
//         the rest follow the model's own proportions. Pivot is moved to bottom-centre, front +Z, at load time.
//   axis    'z' only for a stand-in whose width runs along z (the torii); real art follows the spec: width along x
//   status  'final' = the real Tripo model made for this game;  'art pending' = the nearest existing model, standing in until it lands.
//   stand   the old stand-in glb (models/stand/), used when the real file 404s
//   fallback  a slot name to use if the glb 404s (then the page keeps working with the stand-in).
// Everything the code draws itself (the flat playing surface, the paddle discs, the puck cylinder) takes its MATERIAL from a slot's glb (`mat`).
// What the game still needs is in games-polish/tripo-out/CREDITS_LEFT.md under "STILL NEEDED: air hockey".
export const SLOTS = {
  table: { url: 'models/table.glb', low: 'models/low/table.glb', stand: 'models/stand/table.glb', fit: { w: 100 }, status: 'final', note: 'Tripo table v2 (12-21): square charcoal cabinet, chrome rails, 4 slim legs; look.js scales it per axis (about 1.27 x 1.23 x 1.19) so its baked playfield is 100 x 100 (raycast, see NOTES); previous wood table kept as models/stand/table-old.glb' },
  gate: { url: 'models/gate.glb', low: 'models/low/gate.glb', stand: 'models/stand/gate.glb', fit: { w: 26 }, status: 'final', note: 'Tripo gate v2 (12-21): thin chrome frame on a slim stand with a loose grey net, width along x, front +Z; look.js stands one at each goal mouth, net toward the outside' },
  paddle: { url: 'models/paddle.glb', low: 'models/low/paddle.glb', stand: 'models/stand/paddle.glb', fit: { w: 12 }, status: 'final', mat: true, note: 'one mallet model, tinted per seat in code' },
  puck: { url: 'models/puck.glb', low: 'models/low/puck.glb', stand: 'models/stand/puck.glb', fit: { w: 5 }, status: 'final', mat: true, note: 'real puck model' },
  'pu-multi': { url: 'models/pu-multi.glb', low: 'models/low/pu-multi.glb', stand: 'models/stand/pu-multi.glb', fit: { w: 9 }, status: 'final', note: 'three pucks' },
  'pu-big': { url: 'models/pu-big.glb', low: 'models/low/pu-big.glb', stand: 'models/stand/pu-big.glb', fit: { w: 9 }, status: 'final', note: 'big paddle' },
  'pu-magnet': { url: 'models/pu-magnet.glb', low: 'models/low/pu-magnet.glb', stand: 'models/stand/pu-magnet.glb', fit: { w: 9 }, status: 'final', note: 'magnet' },
  'pu-freeze': { url: 'models/pu-freeze.glb', low: 'models/low/pu-freeze.glb', stand: 'models/stand/pu-freeze.glb', fit: { w: 9 }, status: 'final', note: 'ice crystal' },
  'pu-shield': { url: 'models/pu-shield.glb', low: 'models/low/pu-shield.glb', stand: 'models/stand/pu-shield.glb', fit: { w: 9 }, status: 'final', note: 'shield' },
  'pu-star': { url: 'models/pu-star.glb', low: 'models/low/pu-star.glb', stand: 'models/stand/pu-star.glb', fit: { w: 9 }, status: 'final', note: 'star' },
  'pu-heart': { url: 'models/pu-heart.glb', low: 'models/low/pu-heart.glb', stand: 'models/stand/pu-heart.glb', fit: { w: 9 }, status: 'final', note: 'heart' },
  'room-couch': { url: 'models/room-couch.glb', low: 'models/low/room-couch.glb', stand: 'models/stand/room-couch.glb', fit: { w: 56 }, axis: 'z', status: 'final', note: 'sofa' },
  'room-shelf': { url: 'models/room-shelf.glb', low: 'models/low/room-shelf.glb', stand: 'models/stand/room-shelf.glb', fit: { w: 46 }, axis: 'z', status: 'final', note: 'shelf with games' },
};
// SDXL pictures, generated locally (SDXL base 1.0 + SDXL-Lightning LoRA, tools/arena.py, tools/backdrop.py): arena panorama, pinhole airflow tile, rug
export const IMAGES = { arena: 'art/arena.webp', pin: 'art/pinhole.webp', floor: 'art/floor.webp' };
// icon slot per power-up type of core.mjs PU_TYPES
export const PU_SLOT = { multi: 'pu-multi', shield: 'pu-shield', freeze: 'pu-freeze', big: 'pu-big', magnet: 'pu-magnet', heart: 'pu-heart', star: 'pu-star' };
export const pending = () => Object.entries(SLOTS).filter(([, s]) => s.status !== 'final').map(([k]) => k);
