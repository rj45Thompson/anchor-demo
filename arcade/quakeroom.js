// The Quake room: the arcade's third room (RJ 12-21 "make a QUAKE ROOM (not just a corner)"): dark stone, torches, iron, one great Quake cabinet at the
// back and a wall of posters. The room is the hall's code with this list (places.js picks it when the page says window.ARCADE_ROOM = 'quake'),
// reached through a door frame at the front right of the hall like the school is through the one at the front left.
// The id Software mod cabinets are NOT here: the shareware licence forbids modified levels (games/quake/MODS_LICENCE.md). No id logos either:
// the stone, the torches and the iron are our own look. No import of three: node tests load places.js, which loads this.
import {CABINETS} from './room.js';

// the Quake cabinet is the arcade's own row (room.js), so its link, its title and its card stay one thing
export const QUAKE_ROOM = CABINETS.filter((c) => c.id === 'quake');
export const QUAKE_NEON = {PINK: '#ff8a2a', CYAN: '#c2531a', GOLD: '#ffb347', VIO: '#8a3a12'};   // torch light, not neon
export const QUAKE_BOARD = ['QUAKE ROOM', 'Stone, torches, iron', 'Walk up to the great cabinet', 'Posters: the arcade wall'];
export const STONE = {floor: '#2c2926', wall: '#37332f'};   // flat dark stone colour

// the poster wall: real pictures of the site (thumbs/), each a flat quad in an iron frame. {file, x, y, z, yaw}
export const POSTERS = [
  {file: 'quake', x: -3.6, y: 3.7, z: -6.55, yaw: 0, w: 2.7}, {file: 'doommods', x: 3.6, y: 3.7, z: -6.55, yaw: 0, w: 2.7},
  {file: 'tidewall', x: -7.3, y: 3.2, z: -6.55, yaw: 0, w: 2.3},
  // restore when whomp/ is rebuilt: {file: 'whomp', x: 7.3, y: 3.2, z: -6.55, yaw: 0, w: 2.3},
  {file: 'dday', x: -10.5, y: 3.2, z: -2.2, yaw: Math.PI / 2, w: 2.3}, {file: 'undertow', x: -10.5, y: 3.2, z: 1.6, yaw: Math.PI / 2, w: 2.3},
  {file: 'brawler', x: 10.5, y: 3.2, z: -2.2, yaw: -Math.PI / 2, w: 2.3}, {file: 'swarmbreak', x: 10.5, y: 3.2, z: 1.6, yaw: -Math.PI / 2, w: 2.3},
];
// torches on the walls (model + a flame from vfx/lib), and what stands where. Models: decor/quake-*.glb (Tripo, the owner's own; arcade/SOURCES.txt)
export const TORCHES = [[-9.95, -3.9, Math.PI / 2], [9.95, -3.9, -Math.PI / 2], [-9.95, 2.8, Math.PI / 2], [9.95, 2.8, -Math.PI / 2], [-1.9, -6.2, 0], [1.9, -6.2, 0], [-5.4, -6.2, 0], [5.4, -6.2, 0]];
export const PIECES = [   // file, height, x, z, yaw
  ['quake-crate', 1.1, -8.6, -5.2, 0.3], ['quake-crate', 0.9, -9.3, -3.7, -0.2], ['quake-crate', 1.1, 8.7, -5.1, -0.35],
  ['quake-shield', 1.5, -10.0, 5.4, Math.PI / 2], ['quake-sword', 2.0, 10.0, 5.4, -Math.PI / 2],
];

export function dressQuake({T, place, add, tex, canvas, spill, live, high, HALL, camera, scene, loadFlame}) {
  // posters: a flat picture, an iron frame round it, a little warm light on the wall
  const iron = new T.MeshStandardMaterial({color: 0x15120f, roughness: 0.5, metalness: 0.8});
  const tl = new T.TextureLoader();
  for (const p of POSTERS) {
    const h = p.w / 1.6, g = new T.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw; live.add(g);
    const pic = new T.Mesh(new T.PlaneGeometry(p.w, h), new T.MeshBasicMaterial({color: 0x222222}));
    tl.load(new URL('../thumbs/' + p.file + '.jpg', import.meta.url).href, (t) => { t.colorSpace = T.SRGBColorSpace; pic.material.map = t; pic.material.color.set(0xd8d0c8); pic.material.needsUpdate = true; });
    pic.position.z = 0.06; g.add(pic);
    for (const [w, hh, x, y] of [[p.w + 0.24, 0.12, 0, h / 2 + 0.06], [p.w + 0.24, 0.12, 0, -h / 2 - 0.06], [0.12, h, -p.w / 2 - 0.06, 0], [0.12, h, p.w / 2 + 0.06, 0]]) {
      const b = new T.Mesh(new T.BoxGeometry(w, hh, 0.14), iron); b.position.set(x, y, 0.05); g.add(b);
    }
  }
  // the torches
  let fx = null, last = null; const flames = [];
  for (const [x, z, yaw] of TORCHES) {
    place('quake-torch', 1.5, x, 2.0, z, yaw);
    flames.push((new T.Vector3(x - Math.sign(yaw) * 0.25, 3.3, z + (yaw === 0 ? 0.25 : 0))));   // local to the room: made world positions when the effects arrive (the matrices are not set before the first frame)
    spill(3.2, 3.2, '#ff8a2a', x + (yaw === 0 ? 0 : -Math.sign(yaw) * 0.3), 2.9, z + (yaw === 0 ? 0.3 : 0), yaw === 0 ? 0 : -Math.sign(yaw) * Math.PI / 2, 0.38);
  }
  if (camera && scene) loadFlame().then((f) => { fx = f; live.updateMatrixWorld(true); for (const w of flames) f.play('fire', {position: live.localToWorld(w.clone()), scale: 0.7}); }).catch((e) => console.warn('quake room: the flames did not load', e));
  return (t) => { if (fx) { fx.update(Math.min(0.1, last === null ? 0.016 : Math.max(0, t - last)), camera); last = t; } };
}
