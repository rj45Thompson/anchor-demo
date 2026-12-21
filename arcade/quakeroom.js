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
// torches on the walls (model + a flame from vfx/lib), and what stands where. Models: decor/quake-*.glb (Tripo, the owner's own; arcade/decor/SOURCES.txt)
export const TORCHES = [[-10.6, -3.9, Math.PI / 2], [10.6, -3.9, -Math.PI / 2], [-10.6, 2.8, Math.PI / 2], [10.6, 2.8, -Math.PI / 2], [-1.9, -6.6, 0], [1.9, -6.6, 0], [-5.4, -6.6, 0], [5.4, -6.6, 0]];   // x, z ON the wall plane, yaw = facing into the room
export const PIECES = [   // file, height, x, z, yaw
  ['quake-crate', 1.1, -8.6, -5.2, 0.3], ['quake-crate', 0.9, -9.3, -3.7, -0.2], ['quake-crate', 1.1, 8.7, -5.1, -0.35],
  ['quake-shield', 1.5, -10.0, 5.4, Math.PI / 2], ['quake-sword', 2.0, 10.0, 5.4, -Math.PI / 2],
];

// the stone shell: Tripo pieces (decor/quake-wall-panel, -floor, -beam, -arch, -banner, -wall-torch; phone copies in decor/low/). hall.js stands the flat walls
// and floor of this room just behind them (SHELL_BACK, SHELL_DOWN), so the rough faces are all that shows. Sizes in metres.
export const SHELL_BACK = 0.35, SHELL_DOWN = 0.12;
export const PANEL = {h: 6.0, d: 0.5, rise: 0.05, w: 4.28};   // wall panels in rows, 6 m high; the rough face stands 5 cm out of the wall plane
export const BANNERS = [[-9.4, -6.6, 0], [9.4, -6.6, 0], [-10.6, 4.8, Math.PI / 2], [10.6, 4.8, -Math.PI / 2], [-10.6, -5.4, Math.PI / 2], [10.6, -5.4, -Math.PI / 2]];   // x, z on the wall plane, yaw (into the room)
export const ARCH = {h: 4.6, depth: 0.9};   // round the door back to the hall

// a model cut to size: w, h, d are the sizes it ends up with (w and d left out keep the model's proportions to h). Origin: the middle of its back face, at
// its bottom: x centred, y from 0 up, z from 0 out to d (the front, +Z, is the face that shows)
export function block(T, src, {w, h, d}) {
  const m = src.clone(true); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.setScalar(1); m.updateMatrixWorld(true);
  const b = new T.Box3().setFromObject(m), size = b.getSize(new T.Vector3()), k = h / size.y, sx = w ? w / size.x : k, sz = d ? d / size.z : k;
  m.scale.set(sx, k, sz); m.position.set(-(b.max.x + b.min.x) / 2 * sx, -b.min.y * k, -b.min.z * sz);
  const g = new T.Group(); g.add(m); return g;
}
// the three wall lines of the room: where each stands, which way it faces, how long it is, and its centre points along a run of n pieces
export function wallLines(HALL) {
  const D = HALL.front - HALL.back, mid = (HALL.front + HALL.back) / 2;
  return [{x: 0, z: HALL.back, yaw: 0, len: HALL.x * 2 + 0.2}, {x: -HALL.x, z: mid, yaw: Math.PI / 2, len: D + 0.4}, {x: HALL.x, z: mid, yaw: -Math.PI / 2, len: D + 0.4}];
}
export function runs(line, size) {   // pieces of about `size` along a wall line -> [{x, z, yaw, w}]
  const n = Math.max(1, Math.round(line.len / size)), w = line.len / n, along = line.yaw === 0 ? [1, 0] : [0, 1], out = [];
  for (let i = 0; i < n; i++) { const c = -line.len / 2 + w * (i + 0.5); out.push({x: line.x + along[0] * c, z: line.z + along[1] * c, yaw: line.yaw, w}); }
  return out;
}

export function dressQuake({T, place, load, add, tex, canvas, spill, live, high, HALL, camera, scene, loadFlame, door}) {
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
  const glow = (o, k) => o.traverse((n) => { if (n.isMesh) { n.material = n.material.clone(); const m = n.material; if (m.map && !m.emissiveMap) { m.emissiveMap = m.map; m.emissive.set(0xffffff); m.emissiveIntensity = k; } } });
  const put = (name, mk, spots, k) => load(name).then((src) => { for (const s of spots) { const o = mk(src, s); glow(o, k); o.position.set(s.x, s.y || 0, s.z); o.rotation.y = s.yaw; live.add(o); } })
    .catch((e) => console.error('quake room: ' + name + ' did not load', e));
  const face = (yaw, d) => [Math.sin(yaw) * d, Math.cos(yaw) * d];   // d metres out from a wall that faces `yaw`
  const lines = wallLines(HALL);
  // the wall panels (the flat wall stands behind them), the trim beam along their tops
  put('quake-wall-panel', (src, s) => block(T, src, {w: s.w + 0.04, h: PANEL.h, d: PANEL.d}),
    lines.flatMap((l) => runs(l, PANEL.w).map((r) => { const [dx, dz] = face(r.yaw, PANEL.rise - PANEL.d); return {...r, x: r.x + dx, z: r.z + dz}; })), 0.3);
  put('quake-beam', (src, s) => block(T, src, {w: s.w + 0.03, h: 0.36, d: 0.3}),
    lines.flatMap((l) => runs(l, 3).map((r) => { const [dx, dz] = face(r.yaw, -0.1); return {...r, x: r.x + dx, z: r.z + dz, y: PANEL.h - 0.3}; })), 0.25);
  // the floor: flagstones laid flat in a 4 x 4 grid, their top 3 cm over the floor line (the flat floor stands SHELL_DOWN under them)
  const tw = HALL.x * 2 / 4, td = (HALL.front - HALL.back) / 4, TD = 0.16, tiles = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) tiles.push({x: -HALL.x + tw * (i + 0.5), z: HALL.back + td * (j + 0.5)});
  load('quake-floor').then((src) => { for (const t of tiles) {
    const o = block(T, src, {w: tw + 0.06, h: td + 0.06, d: TD}); glow(o, 0.1); o.rotation.x = -Math.PI / 2;   // face up
    o.traverse((n) => { if (n.isMesh) n.material.color.setScalar(0.6); });   // darker: the room is lit by torches
    const g = new T.Group(); g.add(o); g.position.set(t.x, 0.03 - TD, t.z + td / 2 + 0.03); live.add(g);
  } }).catch((e) => console.error('quake room: the floor did not load', e));
  // banners on the walls, the arch round the door back to the hall
  put('quake-banner', (src) => block(T, src, {h: 3.0}), BANNERS.map(([x, z, yaw]) => { const [dx, dz] = face(yaw, 0.06); return {x: x + dx, z: z + dz, yaw, y: 3.2}; }), 0.35);
  if (door) put('quake-arch', (src) => block(T, src, {h: ARCH.h, d: ARCH.depth}).translateZ(-ARCH.depth / 2), [{x: door.x, z: door.z, yaw: door.yaw}], 0.25);

  // the torches: the Tripo wall torch (unlit) with a fire from vfx/lib in its cup
  let fx = null, last = null; const flames = [];
  const TH = 1.1, TY = 2.0, TOUT = 0.05;
  const lit = TORCHES.map(([x, z, yaw]) => { const [dx, dz] = face(yaw, TOUT); return {x: x + dx, z: z + dz, yaw, y: TY}; });
  put('quake-wall-torch', (src) => block(T, src, {h: TH}), lit, 0.2);
  for (const t of lit) {
    const [fx0, fz0] = face(t.yaw, 0.2);
    flames.push(new T.Vector3(t.x + fx0, TY + TH * 0.93, t.z + fz0));   // local to the room: made world positions when the effects arrive (the matrices are not set before the first frame)
    const [sx, sz] = face(t.yaw, 0.5);
    spill(3.2, 3.2, '#ff8a2a', t.x + sx, 2.9, t.z + sz, t.yaw, 0.38);
  }
  if (camera && scene) loadFlame().then((f) => { fx = f; live.updateMatrixWorld(true); for (const w of flames) f.play('fire', {position: live.localToWorld(w.clone()), scale: 0.7}); }).catch((e) => console.warn('quake room: the flames did not load', e));
  return (t) => { if (fx) { fx.update(Math.min(0.1, last === null ? 0.016 : Math.max(0, t - last)), camera); last = t; } };
}
