// The arcade's machines in the hall. The list is room.js, each screen and name board is drawn by cabinet.js, the bodies are CC0 Meshy
// models (hall.js MODEL). Where they stand: places.js. What a press on one does: main.js.
import {canvasTex, screenDraw, marqueeTex} from './cabinet.js';
import {MODEL, canvas, stand, loadProps, loadOnce} from './hall.js';
import {PLACED, cabinetAt, BOSS_ID, DOOR} from './places.js';
import {mergeStatic} from './merge.js';
import {dress} from './dressing.js';

// where each model's own screen glass and name panel are, measured off the models: [width, height, centre y, z of the surface, lean, centre x],
// lengths as shares of the model's height. The picture lies on that surface, inside the model's own bezel: nothing hangs in front of the body
export const FIT = {
  retro: {screen: [0.256, 0.192, 0.645, 0.019, -0.277, -0.007], name: [0.302, 0.094, 0.923, 0.055, 0.055, -0.004]},
  neon: {screen: [0.276, 0.207, 0.645, 0.017, -0.337, 0], name: [0.318, 0.077, 0.924, 0.045, 0, 0]},
  boss: {screen: [0.258, 0.19, 0.596, 0.034, -0.283, 0.001], name: [0.286, 0.104, 0.853, 0.119, -0.07, 0]},
};
const NEAR = 7.5;
const hex = (c) => '#' + c.toString(16).padStart(6, '0');

export function createMachines(T, root, {V, hall, high}) {
  const picks = [], screens = [], models = [];
  const glow = new T.CanvasTexture(canvas(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, '#ffffffcc'); r.addColorStop(1, '#ffffff00'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }));
  const pickMat = new T.MeshBasicMaterial({colorWrite: false, depthWrite: false}), dark = new T.MeshBasicMaterial({color: 0x05040a});
  // newest first, the two cabinet shapes take turns
  let turn = 0;
  for (const s of PLACED) {
    const boss = s.cab.id === BOSS_ID, kind = boss ? 'boss' : turn++ % 2 ? 'retro' : 'neon', F = FIT[kind], h = s.h, up = boss ? 0.24 : 0;
    const g = new T.Group(); g.position.set(s.x, up, s.z); g.rotation.y = s.yaw; root.add(g);
    const face = ([w, hh, y, z, lean, x], map, pad) => {
      const back = new T.Mesh(new T.PlaneGeometry(w * h + pad, hh * h + pad), dark); back.position.set(x * h, y * h, z * h); back.rotation.x = lean; g.add(back);
      const m = new T.Mesh(new T.PlaneGeometry(w * h, hh * h), new T.MeshBasicMaterial({map, fog: false})); m.position.set(x * h, y * h, z * h + 0.008); m.rotation.x = lean; g.add(m); return m;
    };
    // the live screen keeps its 4:3 picture: a taller glass gets the game's name above and below it
    const art = screenDraw(s.cab), paint = !s.cab.broken ? art : (c) => {
      c.fillStyle = '#05040a'; c.fillRect(0, 0, 256, 192); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = '#b45309'; c.font = '900 40px system-ui, sans-serif'; c.fillText('OUT OF', 128, 56, 236); c.fillText('ORDER', 128, 100, 236);
      c.fillStyle = '#9ca3af'; c.font = '800 28px system-ui, sans-serif'; c.fillText('PC ONLY', 128, 156, 236);
    }, tall = Math.round(256 * F.screen[1] / F.screen[0]), H = Math.max(192, tall);
    const draw = (c, t) => {
      if (H === 192) return paint(c, t);
      if (s.cab.broken) { c.fillStyle = '#05040a'; c.fillRect(0, 0, 256, H); c.save(); c.translate(0, (H - 192) / 2); paint(c, t); c.restore(); return; }
      c.fillStyle = '#07040f'; c.fillRect(0, 0, 256, H); c.save(); c.translate(0, (H - 192) / 2); c.beginPath(); c.rect(0, 0, 256, 192); c.clip(); paint(c, t); c.restore();
      c.fillStyle = hex(s.cab.color); c.font = '900 30px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('INSERT COIN', 128, (H - 192) / 4, 236); c.fillText('1 UP', 128, H - (H - 192) / 4, 236);
    };
    const tex = canvasTex(T, 256, H, (c) => draw(c, 0));
    const scr = face(F.screen, tex, 0.02), name = face(F.name, marqueeTex(T, s.cab), 0.01);
    // the machine's own colour: a pool of light on the carpet
    if (s.cab.broken) name.material.color.setScalar(0.4);
    const pool = new T.Mesh(new T.PlaneGeometry(h * 0.85, h * 0.65), new T.MeshBasicMaterial({map: glow, color: s.cab.color, transparent: true, opacity: s.cab.broken ? 0.06 : boss ? 0.6 : 0.5, blending: T.AdditiveBlending, depthWrite: false}));
    pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.02 - (boss ? -0.015 : 0), h * 0.36); pool.renderOrder = 2; g.add(pool);
    const hit = new T.Mesh(new T.BoxGeometry(h * 0.5, h, h * 0.55), pickMat); hit.position.set(0, h / 2, 0); hit.userData.cab = s; hit.visible = false; g.add(hit); picks.push(hit);   // a ray still finds it; it is never drawn
    screens.push({id: s.cab.id, dim: !!s.cab.broken, name: name.material.map.image.width > 0, pos: null, mesh: scr, draw, tex, x: s.x, kind, g, h});
  }
  // the door: a click or tap on its frame walks there and goes through
  const dh = new T.Mesh(new T.BoxGeometry(2.2, DOOR.h, 0.9), pickMat); dh.position.set(DOOR.x, DOOR.h / 2, DOOR.z); dh.rotation.y = DOOR.yaw; dh.userData.cab = DOOR; dh.visible = false; picks.push(dh); root.add(dh);
  // phone-speed: the screen backs, lit edges and floor glows of every machine, one draw each (merge.js); the live screens and names stay apart
  const cabs = new T.Group(); cabs.name = 'cabinet-parts'; root.add(cabs);
  mergeStatic(T, cabs, screens.map((m) => m.g).filter(Boolean));
  // the bodies: one download a model, one geometry however many machines use it
  const loading = Promise.all(screens.map(async (m) => {
    const src = (await loadOnce(V, MODEL(m.kind))).scene;
    const body = stand(T, src, m.h, 0, 0, 0, high);
    // the hall is dark: the paint gives off a little of itself, so the art reads from the door
    body.traverse((n) => { if (n.isMesh && n.material.map && !n.material.emissiveMap) { n.material.emissiveMap = n.material.map; n.material.emissive.set(0xffffff); n.material.emissiveIntensity = m.kind === 'boss' ? 0.34 : 0.16; n.material.needsUpdate = true; } });
    if (m.dim) body.traverse((n) => { if (n.isMesh) { n.material = n.material.clone(); n.material.color.multiplyScalar(0.28); if (n.material.emissive) n.material.emissiveIntensity = 0; } });
    m.g.add(body); models.push(m.id);
  }));
  let ready = false;
  loading.then(() => loadProps(V, hall.group, high)).then(() => { ready = true; dress(V, hall.group, high); }, (e) => console.error('arcade hall: a model failed to load', e));
  let wait = 0, clock = 0;
  return {
    picks, at: cabinetAt,
    state: {get ready() { return ready; }, models, get screens() { return screens.map((s) => ({id: s.id, dim: s.dim, name: s.name, pos: s.mesh.getWorldPosition(new T.Vector3())})); }},
    // the attract pictures move
    // phone-speed: LOW repaints only the screens within NEAR metres of the player (each repaint is a texture upload), the far ones hold their picture
    tick(dt, me) {
      clock += dt; wait -= dt; hall.tick(clock); if (wait > 0) return; wait = high ? 1 / 12 : 1 / 8;
      for (const s of screens) { if (!high && me && Math.hypot(s.g.position.x - me.x, s.g.position.z - me.z) > NEAR) continue; s.draw(s.tex.userData.g, clock); s.tex.needsUpdate = true; }
    },
  };
}
