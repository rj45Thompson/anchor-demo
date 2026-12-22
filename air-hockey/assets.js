// Air Hockey model manifest. One slot = one thing the player sees. To swap real art in, edit ONLY this file:
//   url   the PC glb (meshopt + webp, < 800 KB)          low  the phone glb (< 300 KB); same url if no pair exists yet
//   fit   how big it is drawn, in table units (the table is 100 x 100): w = width (x), d = depth (z), h = height; any one of them is enough,
//         the rest follow the model's own proportions. Pivot is moved to bottom-centre, front +Z, at load time.
//   axis    'z' only for a stand-in whose width runs along z (the torii); real art follows the spec: width along x
//   status  'final' = the real Tripo model made for this game;  'art pending' = the nearest existing model, standing in until it lands.
//   fallback  a slot name to use if the glb 404s (then the page keeps working with the stand-in).
// Everything the code draws itself (the flat playing surface, the paddle discs, the puck cylinder) takes its MATERIAL from a slot's glb (`mat`).
// What the game still needs is in games-polish/tripo-out/CREDITS_LEFT.md under "STILL NEEDED: air hockey".
export const SLOTS = {
  table:      { url: 'models/table.glb',      low: 'models/low/table.glb', fit: { w: 150 },  status: 'art pending', note: 'stand-in: the arcade air hockey cabinet (not square, has no goals)' },
  gate:       { url: 'models/gate.glb',       low: 'models/gate.glb',      fit: { w: 56 }, axis: 'z',   status: 'art pending', note: 'stand-in: torii gate; needs 4 goal gates with a 52-wide opening' },
  paddle:     { url: 'models/paddle.glb',     low: 'models/paddle.glb',    fit: { w: 12 },   status: 'art pending', mat: true, note: 'material only: paddle discs are tinted cylinders; needs 4 paddles with handles' },
  puck:       { url: 'models/puck.glb',       low: 'models/puck.glb',      fit: { w: 5 },    status: 'art pending', mat: true, note: 'material only: puck is a cylinder' },
  'pu-multi': { url: 'models/pu-multi.glb',   low: 'models/pu-multi.glb',  fit: { w: 9 },    status: 'art pending', note: 'stand-in: bomb pickup; needs a multi-puck icon' },
  'pu-big':   { url: 'models/pu-big.glb',     low: 'models/pu-big.glb',    fit: { w: 9 },    status: 'art pending', note: 'stand-in: mega fire pickup; needs a giant paddle icon' },
  'pu-magnet':{ url: 'models/pu-magnet.glb',  low: 'models/pu-magnet.glb', fit: { w: 9 },    status: 'art pending', note: 'stand-in: party magnet (a real magnet model, may become final)' },
  'pu-freeze':{ url: 'models/pu-freeze.glb',  low: 'models/pu-freeze.glb', fit: { w: 9 },    status: 'art pending', note: 'stand-in: snowy tree; needs an ice/freeze icon' },
  'pu-shield':{ url: 'models/pu-shield.glb',  low: 'models/pu-shield.glb', fit: { w: 9 },    status: 'art pending', note: 'stand-in: bomber shield pickup; needs a shield wall icon' },
  'pu-star':  { url: 'models/pu-star.glb',    low: 'models/pu-star.glb',   fit: { w: 9 },    status: 'art pending', note: 'stand-in: prize star' },
  'pu-heart': { url: 'models/pu-heart.glb',   low: 'models/pu-heart.glb',  fit: { w: 9 },    status: 'art pending', note: 'stand-in: red gem; needs a heart' },
  'room-couch':{ url: 'models/room-couch.glb', low: 'models/low/room-couch.glb', fit: { w: 70 }, status: 'art pending', note: 'stand-in: arcade lounge couch set' },
  'room-shelf':{ url: 'models/room-shelf.glb', low: 'models/low/room-shelf.glb', fit: { w: 60 }, status: 'art pending', note: 'stand-in: arcade classics shelf' },
};
// flat backdrops, generated locally (SDXL base 1.0 + SDXL-Lightning LoRA, tools/backdrop.py)
export const IMAGES = { wall: 'art/wall.webp', floor: 'art/floor.webp' };
// icon slot per power-up type of core.mjs PU_TYPES
export const PU_SLOT = { multi: 'pu-multi', shield: 'pu-shield', freeze: 'pu-freeze', big: 'pu-big', magnet: 'pu-magnet', heart: 'pu-heart', star: 'pu-star' };
export const pending = () => Object.entries(SLOTS).filter(([, s]) => s.status !== 'final').map(([k]) => k);
