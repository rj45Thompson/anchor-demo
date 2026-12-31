// The arcade's machines in the hall. The list is room.js, each screen and name board is drawn by cabinet.js, the bodies are CC0 Meshy
// models (hall.js MODEL). Where they stand: places.js. What a press on one does: main.js.
import {canvasTex, screenDraw, marqueeTex} from './cabinet.js';
import {MODEL, canvas, stand, loadProps, loadOnce} from './hall.js';
import {PLACED, MACHINES, POSTER, BOARD, COIN, cabinetAt, BOSS_ID, FEATURED_ID, DOORS, ROOM, TABLE, CAMERA} from './places.js';
import {mergeStatic} from './merge.js';
import {dress} from './dressing.js';
import {DETAIL} from '../void-titan/detail.js';

// where each model's own screen glass and name panel are, measured off the models: [width, height, centre y, z of the surface, lean, centre x],
// lengths as shares of the model's height. The picture lies on that surface, inside the model's own bezel: nothing hangs in front of the body
export const FIT = {
  retro: {screen: [0.256, 0.192, 0.645, 0.019, -0.277, -0.007], name: [0.302, 0.094, 0.923, 0.055, 0.055, -0.004]},
  neon: {screen: [0.276, 0.207, 0.645, 0.017, -0.337, 0], name: [0.318, 0.077, 0.924, 0.045, 0, 0]},
  boss: {screen: [0.258, 0.19, 0.596, 0.034, -0.283, 0.001], name: [0.286, 0.104, 0.853, 0.119, -0.07, 0]},
  // the Camera room's two big machines (play3d/models), measured by ray from the front: the claw case shows the picture on its back wall, the mole machine on a glass over its holes
  claw: {screen: [0.39, 0.36, 0.63, -0.225, 0, 0], name: [0.4, 0.1, 0.935, 0.197, 0, 0]},
  whack: {screen: [0.4, 0.3, 0.71, -0.12, 0, 0], name: [0.5, 0.07, 0.95, -0.17, 0, 0]},
};
const BODY = {claw: './play3d/models/claw-cabinet.glb', whack: './play3d/models/whack-cabinet.glb'};
const LOD_M = 9, FAR_M = 26, NEAR = 7.5, CAM_PICS = ['whomp', 'grabnight', 'rimriot', 'ringroll', 'beachkeeper', 'coconuts', 'cairn', 'swarmbreak', 'severance', 'brawler', 'doom', 'doommods', 'bossripper', 'dragrace', 'dday', 'headhunt', 'gatefly', 'vecscope', 'priorgpt', 'engine', 'arena', 'fly', 'snipershot', 'jazz', 'minebot', 'jukebox', '2048', 'quake', 'quakemods', 'openarena', 'gembrawl', 'blueprint', 'guitar'];   // arcade/ui/cam-<id>.webp: a bright frame of the game itself, not its start page
const hex = (c) => '#' + c.toString(16).padStart(6, '0');

export function createMachines(T, root, {V, hall, high}) {
  const picks = [], screens = [], models = [], tables = [...PLACED, ...MACHINES].filter((s) => s.table);
  const glow = new T.CanvasTexture(canvas(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, '#ffffffcc'); r.addColorStop(1, '#ffffff00'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }));
  const pickMat = new T.MeshBasicMaterial({colorWrite: false, depthWrite: false}), dark = new T.MeshBasicMaterial({color: 0x05040a});
  // newest first, the two cabinet shapes take turns
  let turn = 0;
  for (const s of PLACED) {
    if (s.table) continue;
    const boss = ROOM !== 'puzzle' && s.cab.id === BOSS_ID, kind = boss ? 'boss' : ROOM === 'puzzle' && CAMERA && (s.cab.id === 'grabnight' || s.cab.id === 'whomp') ? (s.cab.id === 'grabnight' ? 'claw' : 'whack') : s.kind || (turn++ % 2 ? 'retro' : 'neon'), F = FIT[kind], h = s.h, front = ROOM !== 'puzzle' && s.cab.id === FEATURED_ID, up = front ? 0.24 : 0;
    const g = new T.Group(); g.position.set(s.x, up, s.z); g.rotation.y = s.yaw; root.add(g);
    const face = ([w, hh, y, z, lean, x], map, pad) => {
      const back = new T.Mesh(new T.PlaneGeometry(w * h + pad, hh * h + pad), dark); back.position.set(x * h, y * h, z * h); back.rotation.x = lean; g.add(back);
      const m = new T.Mesh(new T.PlaneGeometry(w * h, hh * h), new T.MeshBasicMaterial({map, fog: false})); m.position.set(x * h, y * h, z * h + 0.008); m.rotation.x = lean; g.add(m); return m;
    };
    // the live screen keeps its 4:3 picture: a taller glass gets the game's name above and below it
    const art = screenDraw(s.cab), paint = !s.cab.broken ? art : (c) => {
      c.fillStyle = '#05040a'; c.fillRect(0, 0, 256, 192); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = '#b45309'; c.font = '900 40px system-ui, sans-serif'; c.fillText('OUT OF', 128, 56, 236); c.fillText('ORDER', 128, 100, 236);
      c.fillStyle = '#9ca3af'; c.font = '800 20px system-ui, sans-serif'; c.fillText('BEST ON A COMPUTER', 128, 156, 236);
    }, tall = Math.round(256 * F.screen[1] / F.screen[0]), H = Math.max(192, tall);
    const draw = (c, t) => {
      if (H === 192) return paint(c, t);
      if (s.cab.broken) { c.fillStyle = '#05040a'; c.fillRect(0, 0, 256, H); c.save(); c.translate(0, (H - 192) / 2); paint(c, t); c.restore(); return; }
      c.fillStyle = '#07040f'; c.fillRect(0, 0, 256, H); c.save(); c.translate(0, (H - 192) / 2); c.beginPath(); c.rect(0, 0, 256, 192); c.clip(); paint(c, t); c.restore();
      c.fillStyle = hex(s.cab.color); c.font = '900 30px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('INSERT COIN', 128, (H - 192) / 4, 236); c.fillText('1 UP', 128, H - (H - 192) / 4, 236);
    };
    let draw2 = draw, camPic = null, kick = null;
    if (CAM_PICS.includes(s.cab.id) && !s.cab.broken && (s.lazy || !['swarmbreak', 'severance', 'brawler', 'doom', 'doommods', 'bossripper', 'dragrace', 'dday'].includes(s.cab.id))) {   // the Camera room's machines show the game in action (arcade/ui/cam-<id>.webp: a frame of the game), not its title page
      const im = camPic = new Image(), picUrl = new URL('./ui/cam-' + s.cab.id + '.webp', import.meta.url).href; if (s.z > 26 || s.lazy) kick = () => { im.src = picUrl; }; else im.src = picUrl;   // the south machines' pictures come with their bodies (below)
      draw2 = (c) => { c.fillStyle = '#07040f'; c.fillRect(0, 0, 256, H); if (im.complete && im.naturalWidth) { const k = Math.max(256 / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k; c.drawImage(im, (256 - w) / 2, (H - h) / 2, w, h); } };
    }
    const tex = canvasTex(T, 256, H, (c) => draw2(c, 0));
    if (camPic) (globalThis.__camPics ||= []).push(camPic);   // the stills wait for these
    if (camPic) camPic.onload = () => { draw2(tex.image.getContext('2d'), 0); tex.needsUpdate = true; };   // the picture arrives after the first draw (a phone's slow load): paint again, or the screen stays black
    const scr = face(F.screen, tex, 0.02), name = face(F.name, marqueeTex(T, s.cab), 0.01);
    // the machine's own colour: a pool of light on the carpet
    if (s.cab.broken) name.material.color.setScalar(0.4);
    const pool = new T.Mesh(new T.PlaneGeometry(h * 0.85, h * 0.65), new T.MeshBasicMaterial({map: glow, color: s.cab.color, transparent: true, opacity: s.cab.broken ? 0.06 : front ? 0.6 : 0.5, blending: T.AdditiveBlending, depthWrite: false}));
    pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.02 - (front ? -0.015 : 0), h * 0.36); pool.renderOrder = 2; g.add(pool);
    const hit = new T.Mesh(new T.BoxGeometry(h * 0.5, h, h * 0.55), pickMat); hit.position.set(0, h / 2, 0); hit.userData.cab = s; hit.visible = false; g.add(hit); picks.push(hit);   // a ray still finds it; it is never drawn
    if (s.tint !== undefined) g.traverse((o) => { if (o.isMesh) o.userData.keep = true; });   // the beach machines keep their own screen backs and glows (not merged): a far machine is hidden whole, with nothing left floating
    screens.push({south: s.z > 26 || !!s.lazy, kick, tint: s.tint, id: s.cab.id, front, dim: !!s.cab.broken, name: name.material.map.image.width > 0, pos: null, mesh: scr, draw: draw2, tex, x: s.x, kind, g, h});
  }
  // the working machines: their Tripo cabinets come in one by one after everything else, so they never hold the hall up
  const p3 = (n) => loadOnce(V, new URL('./play3d/models/' + n + '.glb', import.meta.url).href);
  // air hockey: the table, its sign on two posts at the far end, puck and paddles on the playing field. In the Party Room the puck is in play
  const pucks = [];
  function standTables() {
    if (!tables.length) return;
    const ah = (n) => loadOnce(V, new URL('../air-hockey/models/low/' + n + '.glb', import.meta.url).href);
    Promise.all([loadOnce(V, MODEL('hockey')), ah('puck'), ah('paddle')]).then(([tb, pk, pd]) => { for (const s of tables) {
      const g = new T.Group(); g.position.set(s.x, ROOM === 'puzzle' ? 0.2 : 0, s.z); g.rotation.y = s.yaw; root.add(g);
      const body = stand(T, tb.scene, TABLE.th, 0, 0, 0, high); g.add(body); body.updateMatrixWorld(true);
      body.traverse((n) => { if (n.isMesh && n.material.map && !n.material.emissiveMap) { n.material.emissiveMap = n.material.map; n.material.emissive.set(0xffffff); n.material.emissiveIntensity = 0.22; n.material.needsUpdate = true; } });
      const o = g.localToWorld(new T.Vector3(0.12, 5, 0.12)), hitAt = new T.Raycaster(o, new T.Vector3(0, -1, 0)).intersectObject(body, true)[0], top = hitAt ? g.worldToLocal(hitAt.point.clone()).y : TABLE.th * 0.9;
      const put = (src, size, x, z) => { const m = stand(T, src.scene, 1, x, z, 0, high), b = new T.Box3().setFromObject(m), k = size / (b.max.x - b.min.x); m.scale.setScalar(k); m.position.y = top + 0.01; g.add(m); return m; };
      const puck = put(pk, 0.24, 0.1, 0.15), pads = [put(pd, 0.3, 0, TABLE.l * 0.33), put(pd, 0.3, -TABLE.w * 0.27, -0.1), put(pd, 0.3, TABLE.w * 0.27, -0.1)];
      if (ROOM === 'puzzle') pucks.push({puck, pads, y: top + 0.01});
      const sw = 2.3, tex = marqueeTex(T, s.cab), im = tex.image, sh = Math.min(0.75, sw * im.height / im.width), post = new T.MeshStandardMaterial({color: 0x1a1230, roughness: 0.5, metalness: 0.3}), back = -TABLE.l / 2 - 0.12;
      for (const k of [-1, 1]) { const p = new T.Mesh(new T.BoxGeometry(0.09, TABLE.h, 0.09), post); p.position.set(k * (sw / 2 - 0.1), TABLE.h / 2, back - 0.07); g.add(p); }
      const box = new T.Mesh(new T.BoxGeometry(sw + 0.12, sh + 0.12, 0.1), post); box.position.set(0, TABLE.h - sh / 2 - 0.06, back); g.add(box);
      const sign = new T.Mesh(new T.PlaneGeometry(sw, sh), new T.MeshBasicMaterial({map: tex, fog: false})); sign.position.set(0, TABLE.h - sh / 2 - 0.06, back + 0.056); g.add(sign);
      const pool = new T.Mesh(new T.PlaneGeometry(TABLE.w * 2, TABLE.l * 1.6), new T.MeshBasicMaterial({map: glow, color: s.cab.color, transparent: true, opacity: 0.45, blending: T.AdditiveBlending, depthWrite: false}));
      pool.rotation.x = -Math.PI / 2; pool.position.y = 0.02; g.add(pool);
      if (MACHINES.includes(s)) hall.clear.add(s, g, TABLE.w / 2, TABLE.h);
    } }).catch((e) => console.error('arcade hall: the air hockey table did not load', e));
  }
  for (const s of tables) { const b = new T.Mesh(new T.BoxGeometry(TABLE.w, TABLE.h, TABLE.l), pickMat); b.position.set(s.x, TABLE.h / 2, s.z); b.rotation.y = s.yaw; b.userData.cab = s; b.visible = false; picks.push(b); root.add(b); }
  function standMachines() {
    standTables();
    for (const s of MACHINES) if (!s.table) p3(s.cab.model).then(async (got) => {
      const g = new T.Group(); g.position.set(s.x, 0, s.z); g.rotation.y = s.yaw; root.add(g);
      const body = stand(T, got.scene, s.h, 0, 0, 0, high);
      body.traverse((n) => { if (n.isMesh && n.material.map && !n.material.emissiveMap) { n.material.emissiveMap = n.material.map; n.material.emissive.set(0xffffff); n.material.emissiveIntensity = 0.22; n.material.needsUpdate = true; } });
      g.add(body);
      const pool = new T.Mesh(new T.PlaneGeometry(s.r * 3, s.r * 3), new T.MeshBasicMaterial({map: glow, color: s.cab.color, transparent: true, opacity: 0.45, blending: T.AdditiveBlending, depthWrite: false}));
      pool.rotation.x = -Math.PI / 2; pool.position.y = 0.02; g.add(pool);
      if (s.cab.id === 'claw') {   // prizes in the case and the claw over them
        const put = (n, size, x, y, z, ry) => p3(n).then((m) => { const o = stand(T, m.scene, size, x, z, ry, high); o.position.y = y; g.add(o); });
        const fl = s.h * 0.41;
        await Promise.all([put('plush-bear', 0.34, -0.22, fl, -0.15, 0.4), put('plush-duck', 0.3, 0.24, fl, -0.2, -0.5), put('plush-octopus', 0.25, 0.2, fl, 0.2, 0.2), put('plush-axolotl', 0.31, -0.02, fl, -0.3, 0), put('claw-head', 0.5, 0.05, s.h * 0.59, 0, 0)]);
      }
      hall.clear.add(s, g, s.r * 0.75, s.h);
    }).catch((e) => console.error('arcade hall: ' + s.cab.model + ' did not load', e));
  }
  for (const s of MACHINES) if (!s.table) { const b = new T.Mesh(new T.BoxGeometry(s.r * 1.5, s.h, s.r * 1.6), pickMat); b.position.set(s.x, s.h / 2, s.z); b.rotation.y = s.yaw; b.userData.cab = s; b.visible = false; picks.push(b); root.add(b); }
  // the recruitment poster (ui/we-want-you.webp), framed, on two posts
  if (POSTER) {
    const g = new T.Group(); g.position.set(POSTER.x, 0, POSTER.z); g.rotation.y = POSTER.yaw; root.add(g);
    const w = 1.62, hh = w * 4 / 3, y = 0.62 + hh / 2, wood = new T.MeshStandardMaterial({color: 0x2a1a10, roughness: 0.55, metalness: 0.2});
    const box = (bw, bh, bd, x, by, z, m) => { const b = new T.Mesh(new T.BoxGeometry(bw, bh, bd), m); b.position.set(x, by, z); g.add(b); };
    box(w + 0.14, hh + 0.14, 0.07, 0, y, -0.04, wood);
    for (const k of [-1, 1]) { box(0.09, 0.66, 0.09, k * w * 0.4, 0.33, -0.04, wood); box(0.12, 0.05, 0.55, k * w * 0.4, 0.025, -0.04, wood); }
    const mat = new T.MeshBasicMaterial({color: 0x8d7a58, fog: false}), face = new T.Mesh(new T.PlaneGeometry(w, hh), mat); face.position.set(0, y, 0.002); g.add(face);
    new T.TextureLoader().load(new URL('./ui/we-want-you.webp', import.meta.url).href, (t) => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const m = face.material; m.map = t; m.color.setScalar(0.92); m.needsUpdate = true; });
    const hit = new T.Mesh(new T.BoxGeometry(w + 0.2, hh + 0.7, 0.4), pickMat); hit.position.set(0, (hh + 0.7) / 2, 0); hall.clear.add(POSTER, g, 0.9, POSTER.h); hit.userData.cab = POSTER; hit.visible = false; g.add(hit); picks.push(hit);
  }
  // the profile board: a framed sign on two posts, its text drawn here (guests make their profile from it)
  if (BOARD) {
    const g = new T.Group(); g.position.set(BOARD.x, 0, BOARD.z); g.rotation.y = BOARD.yaw; root.add(g);
    const w = 1.5, hh = 1.0, y = 1.25, wood = new T.MeshStandardMaterial({color: 0x2a1a10, roughness: 0.55, metalness: 0.2});
    const box = (bw, bh, bd, x, by, z, m) => { const b = new T.Mesh(new T.BoxGeometry(bw, bh, bd), m); b.position.set(x, by, z); g.add(b); };
    box(w + 0.14, hh + 0.14, 0.07, 0, y, -0.04, wood);
    for (const k of [-1, 1]) { box(0.09, y - 0.3, 0.09, k * w * 0.4, (y - 0.3) / 2, -0.04, wood); box(0.12, 0.05, 0.55, k * w * 0.4, 0.025, -0.04, wood); }
    const cv = document.createElement('canvas'); cv.width = 384; cv.height = 256; const c = cv.getContext('2d');
    c.fillStyle = '#1a1230'; c.fillRect(0, 0, 384, 256); c.strokeStyle = '#f0cd7a'; c.lineWidth = 6; c.strokeRect(10, 10, 364, 236);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f0cd7a'; c.font = '900 44px system-ui, sans-serif'; c.fillText('PROFILE', 192, 62); c.fillText('BOARD', 192, 112);
    c.fillStyle = '#fff'; c.font = '700 24px system-ui, sans-serif'; c.fillText('YOUR NAME + AVATAR', 192, 168); c.fillStyle = '#ff9bd6'; c.fillText('TAP TO MAKE ONE', 192, 206);
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
    const face = new T.Mesh(new T.PlaneGeometry(w, hh), new T.MeshBasicMaterial({map: tex, fog: false})); face.position.set(0, y, 0.002); g.add(face);
    const hit = new T.Mesh(new T.BoxGeometry(w + 0.2, hh + 0.9, 0.4), pickMat); hit.position.set(0, (hh + 0.9) / 2 + 0.4, 0); hall.clear.add(BOARD, g, 0.85, BOARD.h); hit.userData.cab = BOARD; hit.visible = false; g.add(hit); picks.push(hit);
  }
  if (COIN) { const hit = new T.Mesh(new T.BoxGeometry(2.0, COIN.h + 0.6, 1.4), pickMat); hit.position.set(COIN.x, (COIN.h + 0.6) / 2, COIN.z); hit.userData.cab = COIN; hit.visible = false; picks.push(hit); root.add(hit); }
  // the door: a click or tap on its frame walks there and goes through
  for (const DOOR of DOORS) { const dh = new T.Mesh(new T.BoxGeometry(2.2, DOOR.h, 0.9), pickMat); dh.position.set(DOOR.x, DOOR.h / 2, DOOR.z); dh.rotation.y = DOOR.yaw; dh.userData.cab = DOOR; dh.visible = false; picks.push(dh); root.add(dh); }
  // phone-speed: the screen backs, lit edges and floor glows of every machine, one draw each (merge.js); the live screens and names stay apart
  const cabs = new T.Group(); cabs.name = 'cabinet-parts'; root.add(cabs);
  mergeStatic(T, cabs, screens.map((m) => m.g).filter(Boolean));
  // the bodies: one download a model, one geometry however many machines use it
  // the machines of the Camera Deck and the Puzzle Garden (south) are not part of the first visit: their bodies and pictures load when the player walks towards them, or a few seconds after the start area is ready
  let lazyP = null; const lazyLoad = () => lazyP ||= Promise.all(screens.filter((m) => m.south).map(bodyOf));
  const bodyOf = async (m) => {
    if (m.kick) m.kick();
    const src = (await loadOnce(V, BODY[m.kind] ? new URL(BODY[m.kind], import.meta.url).href : MODEL(m.kind))).scene;
    const body = stand(T, src, m.h, 0, 0, 0, high);
    // the hall is dark: the paint gives off a little of itself, so the art reads from the door
    body.traverse((n) => { if (n.isMesh && n.material.map && !n.material.emissiveMap) { n.material.emissiveMap = n.material.map; n.material.emissive.set(0xffffff); n.material.emissiveIntensity = m.kind === 'boss' || m.front ? 0.34 : 0.16; n.material.needsUpdate = true; } });
    // the beach cabinets: the original cabinet, only its DARK pixels (brightness < 0.25) turn coral / turquoise / cream. Art, screen (its own part) and lights stay (RJ 12-29 r2: the paint hid the screens)
    if (m.tint !== undefined && !new URLSearchParams(location.search).has('nopaint')) recolorDark(T, body, m.tint);
    if (m.dim) body.traverse((n) => { if (n.isMesh) { n.material = n.material.clone(); n.material.color.multiplyScalar(0.28); if (n.material.emissive) n.material.emissiveIntensity = 0; } });
    m.g.add(body); models.push(m.id); m.hi = body;
    // the beach machines are drawn thin from afar: the low model (a third of the triangles) beyond LOD_M metres, the full one near (RJ 12-29: under 400k triangles in view)
    if (m.tint !== undefined && DETAIL !== 'low') loadOnce(V, new URL('./models/low/' + m.kind + '.glb', import.meta.url).href).then((lo) => { const lb = stand(T, lo.scene.clone(true), m.h, 0, 0, 0, high); if (!new URLSearchParams(location.search).has('nopaint')) recolorDark(T, lb, m.tint); lb.visible = false; m.g.add(lb); m.lo = lb; }).catch(() => {});
  };
  const loading = Promise.all(screens.filter((m) => !m.south).map(bodyOf));
  let ready = false;
  loading.then(() => loadProps(V, hall.group, high)).then(() => { ready = true; dress(V, hall.group, high); standMachines(); setTimeout(lazyLoad, 6000); }, (e) => console.error('arcade hall: a model failed to load', e));
  let wait = 0, clock = 0, far = 0;
  return {
    picks, at: cabinetAt, bodies: loading,   // bodies: settles when every machine has its body (main.js keeps the loading cover up until then)
    state: {get ready() { return ready; }, models, get screens() { return screens.map((s) => ({id: s.id, dim: s.dim, name: s.name, pos: s.mesh.getWorldPosition(new T.Vector3())})); }},
    // the attract pictures move
    // phone-speed: LOW repaints only the screens within NEAR metres of the player (each repaint is a texture upload), the far ones hold their picture
    tick(dt, me) {
      clock += dt; wait -= dt;
      for (const q of pucks) { const a = clock * 1.9, x = Math.cos(a), w = TABLE.w * 0.27 - 0.27; q.puck.position.set(x * w, q.y, -0.1 + Math.sin(clock * 0.7) * 0.25 * (1 - x * x)); q.pads[1].position.x = -TABLE.w * 0.27 + 0.07 * Math.max(0, -x) ** 6; q.pads[2].position.x = TABLE.w * 0.27 - 0.07 * Math.max(0, x) ** 6; }
      if (me && (me.z > 12 && me.x > 30 || me.x < -38 || me.z > 6 && me.x > -14 && me.x < 28 || me.z > 6 && (me.x < -10 || me.x > 24 && me.x < 40))) lazyLoad();
      if (me) for (const s of screens) if (s.tint !== undefined) { const d = Math.hypot(s.g.position.x - me.x, s.g.position.z - me.z), on = d < FAR_M && (!s.south || !!s.hi); if (s.g.visible !== on) s.g.visible = on; if (s.lo && s.hi) { const near = d < LOD_M; if (s.hi.visible !== near) { s.hi.visible = near; s.lo.visible = !near; } } }   // far machines are not drawn at all, mid ones thin
      hall.tick(clock); if (wait > 0) return; wait = high ? 1 / 12 : 1 / 8;
      const turn = far++ % screens.length;   // one far screen a tick, so a picture that arrives late still gets onto its machine (B68: SMASHED TV stayed black)
      for (const [i, s] of screens.entries()) { if (!high && i !== turn && me && Math.hypot(s.g.position.x - me.x, s.g.position.z - me.z) > NEAR) continue; s.draw(s.tex.userData.g, clock); s.tex.needsUpdate = true; }
    },
  };
}

// dark pixels of a cabinet's texture -> `tint` (keeps the shading a little); the soft edge (0.25 .. 0.33) leaves no halo. One recoloured copy a texture and colour.
const recolored = new Map();
export function recolorDark(T, body, tint) {
  const col = new T.Color(tint), R = col.r * 255, G = col.g * 255, B = col.b * 255;
  body.traverse((n) => {
    if (!n.isMesh || !n.material || !n.material.map || !n.material.map.image) return;
    const src = n.material.map, key = src.uuid + ':' + tint; let tex = recolored.get(key);
    if (!tex) {
      const im = src.image, w = im.width, h = im.height; if (!w || !h) return;
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); c.drawImage(im, 0, 0);
      const d = c.getImageData(0, 0, w, h), a = d.data;
      for (let i = 0; i < a.length; i += 4) { const b = (0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2]) / 255, k = Math.max(0, Math.min(1, (0.33 - b) / 0.08)); if (k > 0) { const sh = 0.7 + 0.3 * Math.min(1, b / 0.25); a[i] += (R * sh - a[i]) * k; a[i + 1] += (G * sh - a[i + 1]) * k; a[i + 2] += (B * sh - a[i + 2]) * k; } }
      c.putImageData(d, 0, 0);
      tex = new T.CanvasTexture(cv); tex.flipY = src.flipY; tex.colorSpace = src.colorSpace; tex.wrapS = src.wrapS; tex.wrapT = src.wrapT; tex.anisotropy = src.anisotropy; tex.channel = src.channel; recolored.set(key, tex);
    }
    n.material = n.material.clone(); n.material.map = tex; if (n.material.emissiveMap) n.material.emissiveMap = tex;
  });
}
