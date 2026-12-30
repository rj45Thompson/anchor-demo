// arcade-hall: the room round the machines: the carpet, the walls, the neon, the signs, the props and the light worn while the hall is on
// screen. The machines themselves are machines.js. Coordinates are the lobby's own (lobby.js root): +z towards the camera.
import {CAMERA, PARTY, BEACHY, SOON, HALL, PLACED, FEATURED_ID, ROOM, SMALL, DOORS, WALK, ZONES, zoneOf} from './places.js';
import {DETAIL} from '../void-titan/detail.js';
import {mergeStatic} from './merge.js';
import {createClearView} from './clearview.js';
import {LAB_NEON, labFloor, labWall, dressLab} from '../school/lab.js';   // the school room is a mad scientist's lab
import {QUAKE_NEON, STONE, dressQuake, PIECES, SHELL_BACK, SHELL_DOWN} from './quakeroom.js';
import {PUZZLE_NEON, PASTEL, BEACH, CAMERA_POSTERS, dressPuzzle, PIECES as PUZZLE_PIECES} from './puzzleroom.js';   // the Puzzle room is light and pastel   // the Quake room is dark stone and torches

// CC0 Meshy community models (credits.json), shrunk; models/low/ holds the phone's lighter ones
export const MODEL = (name) => new URL('./models/' + (DETAIL === 'low' ? 'low/' : '') + name + '.glb', import.meta.url).href;
// the props: model, height, place, turn. Only arcade machines; they stand against the walls, outside where players walk
export const PROPS = SMALL ? [] : [   // the school is a classroom, not a games floor: no claw machines
  // the side walls in front of the last machines (the two air hockey tables are played: places.js TABLES)
  ...[-1, 1].flatMap((s) => [['pinball', 2.5, s * (HALL.x - 1.5), s < 0 ? 11.6 : 18.2, s < 0 ? Math.PI : 0], ['pinball', 2.5, s * (HALL.x - 1.5), s < 0 ? 14 : 20.6, s < 0 ? Math.PI : 0]]),   // (the east pair stands further south, out of the picture from the beach gate)
];

// one download and one parse a file, with the game's own loader (meshopt); no import of three here: node tests load lobby.js, which loads this
const files = new Map();
export function loadOnce(V, url) { if (!files.has(url)) files.set(url, V.loader.loadAsync(url)); return files.get(url); }
export const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

// the classic arcade carpet: neon shapes scattered on deep blue, drawn so the tile repeats without a seam
function carpet(size) {
  return canvas(size, size, (g) => {
    const k = size / 1024, rnd = seeded(77), cols = ['#ff2fb3', '#22e4ff', '#ffd23f', '#7c5cff', '#2bffa0'];
    g.fillStyle = '#100a28'; g.fillRect(0, 0, size, size);
    for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < 0.5 ? '#1b1340' : '#0a0620'; g.fillRect(rnd() * size, rnd() * size, 5 * k, 5 * k); }
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let gy = 0; gy < 6; gy++) for (let gx = 0; gx < 6; gx++) {
      const x = (gx + 0.2 + rnd() * 0.6) * size / 6, y = (gy + 0.2 + rnd() * 0.6) * size / 6, a = rnd() * 6.28, kind = Math.floor(rnd() * 5), col = cols[Math.floor(rnd() * cols.length)], r = (26 + rnd() * 26) * k;
      for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
        g.save(); g.translate(x + dx, y + dy); g.rotate(a); g.strokeStyle = g.fillStyle = col; g.lineWidth = 9 * k; g.beginPath();
        if (kind === 0) { g.moveTo(-r, 0); g.quadraticCurveTo(-r / 2, -r, 0, 0); g.quadraticCurveTo(r / 2, r, r, 0); g.stroke(); }
        else if (kind === 1) { g.moveTo(0, -r * 0.7); g.lineTo(r * 0.65, r * 0.45); g.lineTo(-r * 0.65, r * 0.45); g.closePath(); g.stroke(); }
        else if (kind === 2) { g.arc(0, 0, r * 0.45, 0, 7); g.stroke(); g.beginPath(); g.ellipse(0, 0, r, r * 0.28, 0, 0, 7); g.lineWidth = 4 * k; g.stroke(); }
        else if (kind === 3) { for (let n = 0; n < 4; n++) { g.rotate(Math.PI / 2); g.moveTo(r * 0.18, 0); g.lineTo(r * 0.7, 0); } g.stroke(); }
        else { for (let n = 0; n < 4; n++) g.fillRect(-r + n * r * 0.6, (n % 2) * r * 0.35, 11 * k, 11 * k); }
        g.restore();
      }
    }
  });
}

// V: view.showcase; root: the lobby's hub group. Returns {group, tick(t)}
export function buildHall(V, root, {high}) {
  const T = V.THREE, group = new T.Group(); group.name = 'arcade-hall'; root.add(group);
  const aniso = high ? V.composer.renderer.capabilities.getMaxAnisotropy() : 2;
  const tex = (cv, repeat) => { const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...repeat); } return t; };
  const add = (geo, mat, x, y, z, ry = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; group.add(m); return m; };
  const W = HALL.x * 2, D = HALL.front - HALL.back, midZ = (HALL.front + HALL.back) / 2, TALL = 16;
  const SIDES = ROOM === 'hall' ? [-1] : [-1, 1];   // the hall's east end is open: it runs on into the beach terrace (terrace.js)

  /* the floor: carpet that glows a little, as under black light */
  const flat = (c) => canvas(8, 8, (g) => { g.fillStyle = c; g.fillRect(0, 0, 8, 8); });   // one plain colour: the Quake room's stone
  const ct = tex(ROOM === 'puzzle' ? flat(PARTY || CAMERA ? BEACH.floor : PASTEL.floor) : ROOM === 'quake' ? flat(STONE.floor) : ROOM === 'school' ? labFloor(canvas, high ? 1024 : 512) : carpet(high ? 1024 : 512), [W / 6.5, D / 6.5]);
  const QB = ROOM === 'quake' ? SHELL_BACK : 0;   // the Quake room: the flat wall and floor stand behind its Tripo stone panels and flagstones (quakeroom.js)
  const floor = add(new T.PlaneGeometry(W, D), new T.MeshStandardMaterial({map: ct, emissive: 0xffffff, emissiveMap: ct, emissiveIntensity: ROOM === 'puzzle' ? 0.04 : ROOM === 'quake' ? 0.03 : 0.1, roughness: 0.95, color: ROOM === 'quake' || ROOM === 'puzzle' && !CAMERA ? 0xffffff : 0xb4aed0}), 0, ROOM === 'quake' ? -SHELL_DOWN : 0, midZ);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = high; floor.name = 'floor'; const boxFrom = group.children.length;   // (the Party Room drops everything after this up to its sign: it is an open beach)
  if (ROOM === 'hall') { const im = new Image();   // the printed carpet (SOURCES.txt), into the same texture; the drawn one stands until it is in
    im.onload = () => { ct.image.getContext('2d').drawImage(im, 0, 0, ct.image.width, ct.image.height); ct.needsUpdate = true; };
    im.src = new URL('./arcade-carpet.webp', import.meta.url).href; }

  /* the walls: dark upright panels, a skirting, a chrome rail */
  const panel = ROOM === 'puzzle' ? flat(PARTY || CAMERA ? BEACH.wall : PASTEL.wall) : ROOM === 'quake' ? flat(STONE.wall) : ROOM === 'school' ? labWall(canvas) : canvas(256, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#07050f'); gr.addColorStop(1, '#1d1438'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0004'; g.fillRect(0, 0, 10, h); g.fillStyle = '#ffffff12'; g.fillRect(10, 0, 3, h);
  });
  const walls = [], wall = (len) => { const m = new T.MeshStandardMaterial({map: tex(panel, [len / 2.2, 1]), roughness: 0.7, metalness: 0.15}); walls.push([m, len]); return m; };
  if (ROOM === 'hall') new T.TextureLoader().load(new URL('./hall-walls-and-ceiling.webp', import.meta.url).href, (t) => {   // painted acoustic panels (SOURCES.txt); the gradient stands until it is in
    t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; t.wrapS = t.wrapT = T.RepeatWrapping;
    for (const [m, len] of walls) { m.map.dispose(); m.map = t.clone(); m.map.repeat.set(len / 5.3, TALL / 5.3); m.map.needsUpdate = true; if (CAMERA) m.color.set(0xff9ad8); m.emissive.set(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = CAMERA ? 0.4 : 0.55; m.needsUpdate = true; }
  });
  add(new T.PlaneGeometry(W, TALL), wall(W), 0, TALL / 2, HALL.back - QB);
  if (ROOM === 'hall') { const g0 = -5.4, g1 = 7.2;   // the west gate (lobby redo phase 3): the strip runs on west into the Dark Alley, so the west wall has a gap along it
    for (const [z0, z1] of [[HALL.back, g0], [g1, HALL.front]]) add(new T.PlaneGeometry(z1 - z0, TALL), wall(z1 - z0), -HALL.x - QB, TALL / 2, (z0 + z1) / 2, Math.PI / 2); }
  else add(new T.PlaneGeometry(D, TALL), wall(D), -HALL.x - QB, TALL / 2, midZ, Math.PI / 2);
  if (ROOM !== 'hall') add(new T.PlaneGeometry(D, TALL), wall(D), HALL.x + QB, TALL / 2, midZ, -Math.PI / 2);
  const chrome = new T.MeshStandardMaterial({color: 0x8d86b8, roughness: 0.25, metalness: 0.9});
  for (const y of [0.08, 1.25]) {
    add(new T.BoxGeometry(W, y < 1 ? 0.16 : 0.07, 0.08), chrome, 0, y, HALL.back + 0.05);
    for (const s of SIDES) add(new T.BoxGeometry(0.08, y < 1 ? 0.16 : 0.07, D), chrome, s * (HALL.x - 0.05), y, midZ);
  }

  /* neon: a lit tube and the light it spills on the wall behind it */
  const soft = tex(canvas(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.4, '#fff6'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }));
  const lit = (c) => new T.MeshBasicMaterial({color: new T.Color(c).multiplyScalar(1.5), fog: false});
  const spill = (w, h, c, x, y, z, ry = 0, o = 0.35) => add(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({map: soft, color: c, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, fog: false}), x, y, z, ry);
  const {PINK, CYAN, GOLD, VIO} = ROOM === 'puzzle' ? PUZZLE_NEON : ROOM === 'quake' ? QUAKE_NEON : ROOM === 'school' ? LAB_NEON : {PINK: '#ff2fb3', CYAN: '#22e4ff', GOLD: '#ffc53d', VIO: '#8b5cff'};
  for (const [y, c] of ROOM === 'quake' || ROOM === 'puzzle' ? [[1.42, VIO]] : [[1.42, VIO], [7.9, PINK], [8.25, CYAN]]) {
    add(new T.BoxGeometry(W, 0.06, 0.06), lit(c), 0, y, HALL.back + 0.12); spill(W * 1.1, 1.3, c, 0, y, HALL.back + 0.08, 0, 0.22);
    for (const s of SIDES) { add(new T.BoxGeometry(0.06, 0.06, D), lit(c), s * (HALL.x - 0.12), y, midZ); spill(D * 1.1, 1.3, c, s * (HALL.x - 0.08), y, midZ, -s * Math.PI / 2, 0.22); }
  }
  const ZROW = -6.2;   // places.js ROW_Z: a neon tube stands exactly between each two machines of the back row (the rows spread when machines leave for the other areas)
  const backTubes = SMALL ? [3.3, 6.5, 9.7] : (() => { const xs = [...new Set(PLACED.filter((s) => s.z === ZROW && !s.lazy && s.x > 0.5).map((s) => s.x))].sort((a, b) => a - b); return [...xs.slice(0, -1).map((x, i) => +((x + xs[i + 1]) / 2).toFixed(3)), +(xs[xs.length - 1] + 2.3).toFixed(3)]; })();   // in the hall: one between each pair of machines
  if (ROOM !== 'quake' && ROOM !== 'puzzle') for (const s of [-1, 1]) {
    for (let i = 0; i < (SIDES.includes(s) ? ROOM === 'school' ? 7 : 10 : 0); i++) { const z = HALL.back + 2.2 + i * 3, c = i % 2 ? CYAN : PINK; add(new T.BoxGeometry(0.07, 5.4, 0.07), lit(c), s * (HALL.x - 0.1), 4.4, z); spill(1.7, 6.4, c, s * (HALL.x - 0.06), 4.4, z, -s * Math.PI / 2, 0.28); }
    for (const [n, x] of backTubes.entries()) { const c = n % 2 ? CYAN : VIO; add(new T.BoxGeometry(0.07, 4.6, 0.07), lit(c), s * x, 4, HALL.back + 0.1); spill(1.9, 5.6, c, s * x, 4, HALL.back + 0.06, 0, 0.3); }
  }

  /* signs: neon lettering */
  const sign = (text, c, w, h, size) => new T.MeshBasicMaterial({transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, map: tex(canvas(1024, Math.round(1024 * h / w), (g, cw, ch) => {
    g.font = `italic 900 ${size}px "Space Grotesk", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.shadowColor = c; g.shadowBlur = 46; g.strokeStyle = c; g.lineWidth = 16; for (let i = 0; i < 2; i++) g.strokeText(text, cw / 2, ch / 2, cw - 90);
    g.shadowBlur = 8; g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeText(text, cw / 2, ch / 2, cw - 90);
  }))});
  const big = SMALL ? [8.4, 2.1, 6.55] : [10.4, 2.6, 7.75];
  spill(13, 5, VIO, 0, big[2] - 0.25, HALL.back + 0.14, 0, 0.3);
  if (ROOM === 'hall') for (const [txt, c, x] of [['\u25c0 DARK ALLEY', '#ff4a3a', -8.6], ['GARAGE \u25b6', '#ffd23a', 8.8]]) add(new T.PlaneGeometry(5.0, 1.2), sign(txt, c, 5.0, 1.2, 105), x, 0.03, -3.5).rotation.x = -Math.PI / 2;   // the two new ways out, lit on the carpet where the start picture sees them (phase 3)
  add(new T.PlaneGeometry(CAMERA ? 5.6 : big[0], CAMERA ? 1.4 : big[1]), ROOM === 'puzzle' ? (CAMERA ? sign('CAMERA ROOM', PUZZLE_NEON.PINK, 5.6, 1.4, 120) : sign(PARTY ? 'PARTY' : 'PUZZLE', PUZZLE_NEON.PINK, 8.4, 2.1, 205)) : ROOM === 'quake' ? sign('QUAKE', QUAKE_NEON.PINK, 8.4, 2.1, 205) : ROOM === 'school' ? sign('THE LAB', LAB_NEON.PINK, 8.4, 2.1, 205) : sign('ARCADE', PINK, 8.4, 2.1, 205), 0, CAMERA ? 4.65 : big[2], HALL.back + 0.2);   // the Camera room's name sits over the left stage, clear of the top bar
  if (BEACHY) for (let i = group.children.length - 1; i >= boxFrom; i--) group.remove(group.children[i]);
  // the zones: a neon name on the wall over each group of machines (and on the side wall where a zone goes round the corner)
  if (ROOM === 'hall') {
    const hue = {featured: GOLD, party: PINK, classic: GOLD, new: CYAN, back: VIO}, names = {featured: 'FEATURED', ...ZONES}, groups = {};
    for (const s of PLACED) (groups[zoneOf(s.cab)] ||= []).push(s);
    for (const [z, all] of Object.entries(groups)) {
      if (z === 'beach') continue;   // the terrace has its own signs (terrace.js)
      const onBack = all.filter((s) => Math.abs(s.yaw) < 1), side = all.filter((s) => Math.abs(s.yaw) >= 1);
      if (onBack.length) {
        const xs = onBack.map((s) => s.x), w = Math.min(7.6, Math.max(5.6, Math.max(...xs) - Math.min(...xs) + 2)), x = Math.min(HALL.x - w / 2 - 0.3, Math.max(w / 2 - HALL.x + 0.3, (Math.min(...xs) + Math.max(...xs)) / 2));
        if (z === 'featured') { add(new T.PlaneGeometry(5.6, 1.5), sign(names[z], hue[z], 5.6, 1.5, 165), 0, 0.03, onBack[0].z + 2.95).rotation.x = -Math.PI / 2; continue; }   // in the carpet before the dais: Boss Ripper's own label hangs where a wall sign would be
        add(new T.PlaneGeometry(w, w / 4), sign(names[z], hue[z], w, w / 4, 150), x, 4.55, HALL.back + 0.2); spill(w * 1.5, 4, hue[z], x, 4.3, HALL.back + 0.14, 0, 0.3);
      }
      if (side.length) {
        const sd = Math.sign(side[0].x), zs = side.map((s) => s.z), mz = (Math.min(...zs) + Math.max(...zs)) / 2 + (z === 'back' ? 0.6 : 0);
        add(new T.PlaneGeometry(6.4, 1.6), sign(names[z], hue[z], 6.4, 1.6, 150), sd * (HALL.x - 0.2), 4.55, mz, -sd * Math.PI / 2);
      }
    }
  }

  /* the door to the other room: a lit frame with the name over it, standing where the left wing meets the entrance */
  const clear = createClearView(), doors = [];   // a door frame between the camera and the player fades out (clearview.js), so each is a piece of its own
  for (const DOOR of DOORS) {
    const dc = '#' + DOOR.cab.color.toString(16).padStart(6, '0'), dg = new T.Group(); dg.position.set(DOOR.x, 0, DOOR.z); dg.rotation.y = DOOR.yaw; doors.push([DOOR, dg]);
    const dadd = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); dg.add(m); return m; };
    const frameMat = BEACHY ? new T.MeshStandardMaterial({color: 0x7a5230, roughness: 0.9, metalness: 0}) : new T.MeshStandardMaterial({color: 0x1b1326, roughness: 0.4, metalness: 0.6});   // the Party Room's way back is a wooden gate
    for (const k of [-1, 1]) { dadd(new T.BoxGeometry(0.2, DOOR.h, 0.3), frameMat, k * 0.9, DOOR.h / 2, 0); dadd(new T.BoxGeometry(0.05, DOOR.h, 0.05), lit(dc), k * 0.78, DOOR.h / 2, 0.14); }
    dadd(new T.BoxGeometry(2.0, 0.22, 0.3), frameMat, 0, DOOR.h, 0); dadd(new T.BoxGeometry(1.56, 0.05, 0.05), lit(dc), 0, DOOR.h - 0.14, 0.14);
    const way = tex(canvas(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, dc); gr.addColorStop(1, '#05030e'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }));
    // the doorway glows like a portal and lets the hall show through (an opaque pane read as a flat blue box in the foreground: lobby review 12-15)
    dadd(new T.PlaneGeometry(1.56, DOOR.h - 0.2), new T.MeshBasicMaterial({map: way, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false, fog: false}), 0, (DOOR.h - 0.2) / 2, -0.02);
    const mat = dadd(new T.PlaneGeometry(1.7, 1.2), new T.MeshBasicMaterial({map: soft, color: dc, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, fog: false}), 0, 0.03, 0.55); mat.rotation.x = -Math.PI / 2;
  }

  /* the featured cabinet's dais: two steps, a ring of light, two beams from above */
  const boss = PLACED.find((s) => s.cab.id === FEATURED_ID);
  const stone = new T.MeshStandardMaterial({color: ROOM === 'quake' ? 0x2a2622 : 0x1b1326, roughness: 0.35, metalness: 0.6});
  for (const [r, y] of SMALL && ROOM !== 'puzzle' ? [[2.05, 0.05], [1.7, 0.12]] : []) {   // in the hall the dais is modelled (decor/champion-dais.glb)
    add(new T.CylinderGeometry(r, r + 0.06, y > 0.1 ? 0.24 : 0.1, 48), stone, boss.x, y, boss.z);
    const ring = add(new T.TorusGeometry(r, 0.03, 6, 64), lit(GOLD), boss.x, y > 0.1 ? 0.25 : 0.11, boss.z); ring.rotation.x = Math.PI / 2;
  }
  spill(7, 7, '#ff5a1f', boss.x, 3, HALL.back + 0.16, 0, 0.4);
  const beam = tex(canvas(64, 256, (g) => { for (let x = 0; x < 64; x++) { const v = Math.sin(x / 63 * Math.PI) ** 2, gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, `rgba(255,255,255,${0.7 * v})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x, 0, 1, 256); } }));
  const beams = [];
  if (high && !BEACHY) for (const s of [-1, 1]) { const b = add(new T.PlaneGeometry(2.2, 9), new T.MeshBasicMaterial({map: beam, color: s < 0 ? '#ff7a2f' : '#ff2fb3', transparent: true, opacity: 0.16, blending: T.AdditiveBlending, depthWrite: false, fog: false}), boss.x + s * 1.9, 4.4, boss.z - 0.9); b.rotation.z = s * 0.34; b.userData.keep = true; beams.push(b); }

  /* the edge of the floor players walk on: a thin lit strip in the carpet */
  if (ROOM === 'hall') { const w = WALK.x * 2, z = WALK.z0 - 0.25, strip = add(new T.PlaneGeometry(w, 0.09), lit(CYAN), 0, 0.012, z); strip.rotation.x = -Math.PI / 2; const g = spill(w * 1.03, 1.0, CYAN, 0, 0.014, z, 0, 0.25); g.rotation.x = -Math.PI / 2; }
  if (!BEACHY) for (const s of [-1, 1]) { const strip = add(new T.PlaneGeometry(0.09, 12), lit(CYAN), s * 3.0, 0.012, 5.6); strip.rotation.x = -Math.PI / 2; const g = spill(1.0, 12.6, CYAN, s * 3.0, 0.014, 5.6, 0, 0.25); g.rotation.x = -Math.PI / 2; }

  let labTick = null, live = null;
  if (ROOM === 'school') { live = new T.Group(); live.name = 'lab-live'; labTick = dressLab({T, load: (file) => loadOnce(V, new URL('./models/' + file, import.meta.url).href), camera: V.camera, scene: V.scene, place: (file, h, x, y, z, yaw) => loadOnce(V, new URL('./models/' + file, import.meta.url).href).then((got) => { const o = stand(T, got.scene, h, x, z, yaw, high); o.position.y = y; live.add(o); }).catch((e) => console.error('lab prop ' + file + ' did not load', e)), add, tex, canvas, lit, spill, live, high, HALL}); }
  if (ROOM === 'quake') { live = new T.Group(); live.name = 'quake-live';
    const decorUrl = (file) => new URL('./decor/' + (DETAIL === 'low' ? 'low/' : '') + file + '.glb', import.meta.url).href;   // the phone's lighter copies are in decor/low/
    const place = (file, h, x, y, z, yaw) => loadOnce(V, decorUrl(file)).then((got) => { const o = stand(T, got.scene, h, x, z, yaw, high); o.position.y = y; live.add(o); }).catch((e) => console.error('quake room: ' + file + ' did not load', e));
    labTick = dressQuake({T, place, load: (file) => loadOnce(V, decorUrl(file)).then((got) => got.scene), door: DOORS[0], add, tex, canvas, spill, live, high, HALL, camera: V.camera, scene: V.scene, loadFlame: () => import('../vfx/lib/fx.js').then(({loadFx}) => loadFx(T, V.scene, ['fire']))});
    for (const [file, h, x, z, yaw, y] of PIECES) place(file, h, x, y || 0, z, yaw);
  }
  if (ROOM === 'puzzle') { live = new T.Group(); live.name = 'puzzle-live';
    const place = (file, h, x, y, z, yaw) => loadOnce(V, new URL(file.startsWith('../') ? file + '.glb' : './decor/' + file + '.glb', import.meta.url).href).then((got) => { const o = stand(T, got.scene, h, x, z, yaw, high); o.position.y = y; live.add(o); }).catch((e) => console.error('puzzle room: ' + file + ' did not load', e));
    labTick = BEACHY ? null : dressPuzzle({T, live});
    if (BEACHY) {   // the beach: loaded only when you are in this room; the Camera Room adds its crates, signs and dark corner (cameraroom.js)
      const args = {T, V, live, high, HALL, place, loadOnce: (u) => loadOnce(V, u), stand: (src, h, x, z, yaw) => stand(T, src, h, x, z, yaw, high)};
      import('./partyroom.js').then((m) => m.dressParty({...args, floor: group.getObjectByName('floor')})).then((beachTick) => CAMERA ? import('./cameraroom.js').then((m) => m.dressCamera({...args, PLACED, SOON})).then((tick) => (t) => { if (beachTick) beachTick(t); if (tick) tick(t); }) : beachTick).then((tick) => { labTick = tick || null; }).catch((e) => console.error('beach room: ', e));
    }
    for (const [file, h, x, z, yaw] of BEACHY ? [] : PUZZLE_PIECES) place(file, h, x, 0, z, yaw);
  }
  mergeStatic(T, group, [group]);
  for (const [D, dg] of doors) { group.add(dg); mergeStatic(T, dg, [dg]); clear.add(D, dg, 1.1, D.h + 0.45); }
  // the hall's modelled decor (decor/): a real frame round the school door. Each simply joins when it arrives
  if (ROOM === 'hall') {
    const put = (file, h, x, y, z, ry, turn = 0, then) => loadOnce(V, new URL('./decor/' + file, import.meta.url).href).then((got) => {
      const probe = new T.Box3().setFromObject(got.scene).getSize(new T.Vector3());
      const o = stand(T, got.scene, h, x, z, ry + (probe.x < probe.z ? Math.PI / 2 : 0) + turn, high); o.position.y = y; group.add(o); if (then) then(o);
    }).catch((e) => console.error('arcade hall: ' + file + ' did not load', e));
    for (const D of DOORS) put('arcade-door.glb', D.h + 0.45, D.x, 0, D.z, D.yaw, 0, (o) => clear.add(D, o, 1.1, D.h + 0.45));
    loadOnce(V, new URL('./decor/champion-dais.glb', import.meta.url).href).then((got) => {
      const o = stand(T, got.scene, 0.3, boss.x, boss.z, -Math.PI / 2, high), b = new T.Box3().setFromObject(o.children[0]), k = 4.5 / (b.max.x - b.min.x);
      o.scale.set(k, 1, k); o.position.y = 0.0; group.add(o);
    }).catch((e) => console.error('arcade hall: champion-dais.glb did not load', e));
    put('neon-wall-piece.glb', 2.7, 6.9, 6.0, HALL.back + 0.45, 0);
    for (const s of [-1, 1]) { const last = Math.max(...PLACED.filter((q) => q.z === -6.2 && !q.lazy).map((q) => Math.abs(q.x))); put('classics-shelf.glb', 2.7, s * (last + 4.6), 0, HALL.back + 0.9, 0); put('vending-duo.glb', 2.3, s * (last + 8.4), 0, HALL.back + 0.8, 0); }   // the back wall past the last machine: a shelf and a vending pair, never an empty stretch
  }
  // the beach terrace (RJ 12-29: the arcade floor bigger, one floor): loaded a moment after the hall is up, so the first visit is as quick as before
  let terr = null, terrLoading = null;
  let hurry = false; const loadTerrace = () => terrLoading ||= import('./terrace.js').then((m) => m.dressTerrace({T, V, group, loadOnce: (u) => loadOnce(V, u), stand: (src, h, x, z, yaw) => stand(T, src, h, x, z, yaw, high), high, canvas, hurry: () => hurry})).then((r) => { terr = r; return r; }).catch((e) => { console.error('arcade hall: the terrace did not load', e); });
  // the Camera Deck and the Puzzle Garden (south.js): loaded when the walk goes south of the pool, hidden again far away
  let west = null, westLoading = null;   // the Dark Alley and the Garage (west.js): loaded when the walk goes there
  const loadWest = () => westLoading ||= import('./west.js').then((m) => m.dressWest({T, V, group, loadOnce: (u) => loadOnce(V, u), stand: (src, h, x, z, yaw) => stand(T, src, h, x, z, yaw, high), high, canvas})).then((r) => { west = r; return r; }).catch((e) => { console.error('arcade hall: the west areas did not load', e); });
  let p4 = null, p4Loading = null;   // the Lab, the Stage and the Retro Corner (p4.js): loaded when the walk goes there
  const loadP4 = () => p4Loading ||= import('./p4.js').then((m) => m.dressP4({T, V, group, loadOnce: (u) => loadOnce(V, u), stand: (src, h, x, z, yaw) => stand(T, src, h, x, z, yaw, high), high, canvas})).then((r) => { p4 = r; return r; }).catch((e) => { console.error('arcade hall: the lab, stage and retro corner did not load', e); });
  let south = null, southLoading = null; const hidden = {on: false, list: []};
  const loadSouth = () => southLoading ||= import('./south.js').then((m) => m.dressSouth({T, V, group, loadOnce: (u) => loadOnce(V, u), stand: (src, h, x, z, yaw) => stand(T, src, h, x, z, yaw, high), high, canvas})).then((r) => { south = r; return r; }).catch((e) => { console.error('arcade hall: the south areas did not load', e); });
  if (ROOM === 'hall' && !new URLSearchParams(location.search).has('noterrace')) setTimeout(loadTerrace, new URLSearchParams(location.search).has('at') ? 0 : 2500);
  if (live) group.add(live);   // after the merge: the arcs and bubbles move   // phone-speed: ~70 tubes, glows and rails become a handful of draws (merge.js)
  return {group, sign, spill, lit, clear, setHurry(b) { hurry = b; }, loadTerrace, loadSouth, near(z, x = 0) { if (z > 12) loadSouth(); if (south) south.setNear(z > 12); const wn = x < -22 || (z > 6 && x > -16 && x < 30); if (wn) loadWest(); if (west) { west.setNear(wn); west.north(z > 7.4); } const pn = x < -38 && z < 9 || (z > 6 && (x < -10 || x > 24 && x < 40)); if (pn) loadP4(); if (p4) p4.setNear(pn);
    const sth = z > 26; if (sth !== hidden.on) { hidden.on = sth; if (terr) terr.setSouth(sth);
      if (sth) { hidden.list = []; for (const c of group.children) if (c.visible && c.name !== 'terrace' && c.name !== 'south' && c.name !== 'west' && c.name !== 'p4') { c.visible = false; hidden.list.push(c); } } else { for (const c of hidden.list) c.visible = true; hidden.list = []; } } }, setMix(k) { if (terr) terr.setMix(k); }, hideTerrace(b) { if (terr && terr.live.visible === b) terr.live.visible = !b; }, get terrace() { return terr; }, get south() { return south; }, get west() { return west; }, get p4() { return p4; }, tick(t) { if (labTick) labTick(t); if (terr) terr.tick(t); if (south && south.live.visible) south.tick(t); if (west && west.live.visible) west.tick(t); if (p4 && p4.live.visible) p4.tick(t); beams.forEach((b, i) => { b.material.opacity = 0.13 + Math.sin(t * 0.9 + i * 2) * 0.05; }); }};   // seen from the south the hall is a wall: its inside is not drawn (about half the triangles of the view)
}

// the props load after the machines; the same model is one download and shared geometry. -> the group
export async function loadProps(V, group, high) {
  const T = V.THREE, names = [...new Set(PROPS.map((p) => p[0]))];
  const got = Object.fromEntries(await Promise.all(names.map(async (n) => [n, (await loadOnce(V, MODEL(n))).scene])));
  for (const [n, h, x, z, yaw] of PROPS) group.add(stand(T, got[n], h, x, z, yaw, high));
}
// a model stood on the floor: h metres high, its footprint centred on (x, z), turned by yaw
export function stand(T, src, h, x, z, yaw, high) {
  const m = src.clone(true); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.setScalar(1); m.updateMatrixWorld(true);
  const b = new T.Box3().setFromObject(m), k = h / (b.max.y - b.min.y);
  m.scale.setScalar(k); m.position.set(-(b.max.x + b.min.x) / 2 * k, -b.min.y * k, -(b.max.z + b.min.z) / 2 * k);
  m.traverse((n) => { if (n.isMesh) { n.castShadow = high; n.receiveShadow = high; } });
  const hold = new T.Group(); hold.position.set(x, 0, z); hold.rotation.y = yaw; hold.add(m); return hold;
}

/* ---------------- the hall's light, worn while it is on screen and handed back after ---------------- */
export function createMood(V, ORG) {
  const {scene, hemi, key} = V;
  let fill = null; scene.traverse((o) => { if (!fill && o.isDirectionalLight && o !== key) fill = o; });
  if (!fill) throw new Error('arcade hall: the fill light is gone');
  const lamps = [hemi, key, fill];
  let saved = null;
  const snap = () => ({lamps: lamps.map((l) => ({color: l.color.clone(), ground: l.groundColor && l.groundColor.clone(), i: l.intensity, p: l.position.clone(), t: l.target && l.target.position.clone()})), fog: [scene.fog.color.clone(), scene.fog.near, scene.fog.far]});
  return {
    wear(mix = 0) {
      if (!saved) saved = snap();
      const lab = ROOM === 'school', cave = ROOM === 'quake', cute = ROOM === 'puzzle' && !BEACHY, beach = BEACHY;
      hemi.color.set(cute ? 0xffffff : lab ? 0xa8ffd0 : cave ? 0xd0ccc8 : 0x9d8cff); hemi.groundColor.set(cute ? 0xe6d0f0 : lab ? 0x10301c : cave ? 0x1c1a18 : 0x35123a); hemi.intensity = cute ? 0.75 : cave ? 1.3 : 1.0;
      if (beach) { hemi.color.set(0xfff1d6); hemi.groundColor.set(0xf0c690); hemi.intensity = 1.7; }
      key.color.set(beach ? 0xffd9a0 : 0xfff0e0); key.intensity = beach ? 2.2 : cute ? 0.9 : 1.5;
      fill.color.set(beach ? 0xffc890 : cute ? 0xffd9f0 : lab ? 0x8dff6a : cave ? 0xffb070 : 0xff6ad5); fill.intensity = 0.8;
      key.position.set(ORG[0] - 5, ORG[1] + 13, ORG[2] + 12); key.target.position.set(ORG[0], ORG[1], ORG[2] - 2); key.target.updateMatrixWorld();
      scene.fog.color.set(beach ? 0xf4d8b0 : cute ? 0xf2b6dc : lab ? 0x04100b : cave ? 0x0d0805 : 0x0b0718); scene.fog.near = beach ? 1e5 : cute ? 70 : lab || cave ? 30 : 44; scene.fog.far = beach ? 2e5 : cute ? 200 : lab || cave ? 90 : 120;
      if (mix > 0 && ROOM === 'hall') {   // walking out onto the terrace: the hall's light eases into the sun's (the hall's own values were just set above)
        const B = {hemi: [0xfff1d6, 0xf0c690, 1.15], key: [0xffd9a0, 1.3], fill: [0xffc890, 0.8], fog: 0xf4d8b0}, c = new scene.fog.color.constructor(), k = mix;
        hemi.color.lerp(c.set(B.hemi[0]), k); hemi.groundColor.lerp(c.set(B.hemi[1]), k); hemi.intensity += (B.hemi[2] - hemi.intensity) * k;
        key.color.lerp(c.set(B.key[0]), k); key.intensity += (B.key[1] - key.intensity) * k; fill.color.lerp(c.set(B.fill[0]), k); fill.intensity += (B.fill[1] - fill.intensity) * k;
        scene.fog.color.lerp(c.set(B.fog), k);
      }
    },
    off() {
      if (!saved) return;
      lamps.forEach((l, i) => { const s = saved.lamps[i]; l.color.copy(s.color); if (s.ground) l.groundColor.copy(s.ground); l.intensity = s.i; l.position.copy(s.p); if (s.t) { l.target.position.copy(s.t); l.target.updateMatrixWorld(); } });
      scene.fog.color.copy(saved.fog[0]); scene.fog.near = saved.fog[1]; scene.fog.far = saved.fog[2];
      saved = null;
    },
  };
}
