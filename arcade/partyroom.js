// The Party Room's decor (12-23): an open-air beach at late afternoon, the festival of the party games (volley/ art and models: sand, sea,
// bleachers, spectators, palms, lamp posts). No room box: sand to the sea, stands left and right, bunting between palms, a wooden deck under
// the half circle of cabinets and a plank arch over Party Games. Loaded only when this room is open (hall.js imports it on demand), about 1.2 MB.
import {PLACED, MACHINES, HALL} from './places.js';

const VOL = (p) => new URL('../volley/' + p, import.meta.url).href;
const wood = (T, c = 0x9a6a3a) => new T.MeshLambertMaterial({color: c});

function plank(T, text, w, h, big) {   // a painted wooden plank with words, as a texture
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = Math.round(1024 * h / w); const g = cv.getContext('2d');
  g.fillStyle = '#a8743f'; g.fillRect(0, 0, cv.width, cv.height);
  for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#9a6a38' : '#b07c46'; g.fillRect(0, i * cv.height / 9, cv.width, cv.height / 9 - 3); }
  g.fillStyle = '#5a3a1c'; g.fillRect(0, 0, cv.width, 10); g.fillRect(0, cv.height - 10, cv.width, 10);
  g.fillStyle = '#fff3d0'; g.font = `900 ${big}px "Space Grotesk", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, cv.width / 2, cv.height / 2, cv.width - 80);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return new T.MeshLambertMaterial({map: t});
}

export async function dressParty({T, V, live, floor, high, HALL: H, place}) {
  const scene = V.scene, tl = new T.TextureLoader();
  const tex = (p, rep) => new Promise((ok) => tl.load(VOL(p), (t) => { t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; if (rep) t.repeat.set(...rep); ok(t); }, undefined, () => ok(null)));
  const [sand, sea] = await Promise.all([tex('art/sand.webp', [12, 6]), tex('art/sea.webp', [14, 3])]);
  // sky: a warm late-afternoon gradient, the sun low behind the sea
  const sc = document.createElement('canvas'); sc.width = 16; sc.height = 256; const sg = sc.getContext('2d'), gr = sg.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#6fb6e8'); gr.addColorStop(0.55, '#f8d9a6'); gr.addColorStop(1, '#ffe9bf'); sg.fillStyle = gr; sg.fillRect(0, 0, 16, 256);
  const skyT = new T.CanvasTexture(sc); skyT.colorSpace = T.SRGBColorSpace; scene.background = skyT;
  // the sky as a dome (the showcase draws its own backdrop behind scene.background): warm gradient, the sun low over the sea
  const dome = new T.Mesh(new T.SphereGeometry(190, 24, 12), new T.MeshBasicMaterial({map: skyT, side: T.BackSide, fog: false, depthWrite: false})); dome.position.set(0, -20, -20); dome.renderOrder = -10; live.add(dome);
  // the sand floor: the real sand picture, no glow, no stripes
  if (floor) { floor.material.map = sand; floor.material.emissiveMap = null; floor.material.emissive.set(0x000000); floor.material.color.set(0xffe9c4); floor.material.needsUpdate = true; }
  // the sea beyond the back, with a foam line; it drifts
  const seaM = new T.Mesh(new T.PlaneGeometry(H.x * 6, 60), new T.MeshLambertMaterial({map: sea, color: 0xcfeff2})); seaM.rotation.x = -Math.PI / 2; seaM.position.set(0, -0.05, H.back - 30 + 0.2); live.add(seaM);
  const foam = new T.Mesh(new T.PlaneGeometry(H.x * 6, 0.8), new T.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.8})); foam.rotation.x = -Math.PI / 2; foam.position.set(0, 0.01, H.back + 0.4); live.add(foam);
  // the deck: a half disc of planks under the half circle of cabinets, and the boss platform
  const deckM = wood(T, 0xa88458), edge = wood(T, 0x6a4524);
  const deck = new T.Mesh(new T.CylinderGeometry(7.4, 7.4, 0.22, 48, 1, false, Math.PI / 2, Math.PI), deckM); deck.position.set(0, 0.11, -2.2); deck.rotation.y = Math.PI; deck.scale.z = 0.5; live.add(deck);
  const base = new T.Mesh(new T.BoxGeometry(14.8, 0.22, 3.4), deckM); base.position.set(0, 0.11, -6.4); live.add(base);
  const step = new T.Mesh(new T.BoxGeometry(14.8, 0.1, 0.18), edge); step.position.set(0, 0.17, -4.7); live.add(step);
  // the arch over Party Games: two palm-trunk posts and a plank
  for (const s of [-1, 1]) { const p = new T.Mesh(new T.CylinderGeometry(0.26, 0.34, 8.2, 10), wood(T, 0x7a5230)); p.position.set(s * 3.5, 4.1, -6.8); live.add(p); }
  const beam = new T.Mesh(new T.BoxGeometry(8.6, 1.5, 0.3), plank(T, 'PARTY ROOM', 8.6, 1.5, 250)); beam.position.set(0, 7.7, -6.8); live.add(beam);
  // bunting between the palms and the arch posts: a string of triangle flags
  const cols = [0xff4d6d, 0xffd23f, 0x3bceac, 0x4cc9f0, 0xf72585], flagG = new T.ConeGeometry(0.28, 0.6, 3).rotateX(Math.PI);
  const string = (x0, y0, z0, x1, y1, z1, n) => { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, sag = Math.sin(t * Math.PI) * 0.7;
    const f = new T.Mesh(flagG, new T.MeshBasicMaterial({color: cols[i % 5]})); f.position.set(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - sag - 0.3, z0 + (z1 - z0) * t); live.add(f); } };
  string(-14, 7.4, -8.5, -3.5, 8.0, -6.8, 18); string(3.5, 8.0, -6.8, 14, 7.4, -8.5, 18); string(-12, 6.4, -2, -3.5, 7.2, -6.8, 14); string(3.5, 7.2, -6.8, 12, 6.4, -2, 14);
  // lamps beside each cabinet: a post with a warm bulb
  const lampM = new T.MeshBasicMaterial({color: 0xffe6a8}), post = wood(T, 0x5a3a1c);
  for (const s of [...PLACED, ...MACHINES]) { const sd = Math.sign(s.x) || 1, d = s.cab.machine ? 1.4 : 1.3 + (s.h > 4 ? 1.4 : 0), x = s.x + Math.cos(s.yaw) * sd * d, z = s.z - Math.sin(s.yaw) * sd * d;
    const p = new T.Mesh(new T.CylinderGeometry(0.05, 0.06, 2.4, 6), post); p.position.set(x, 1.4, z); const b = new T.Mesh(new T.SphereGeometry(0.17, 10, 8), lampM); b.position.set(x, 2.7, z); live.add(p, b); }
  // the set pieces: stands with the crowd left and right, palms, parasols, a lamp post by the gate
  place('../volley/models/bleachers', 3.2, -12.5, 0, -3.5, Math.PI / 2 + 0.35); place('../volley/models/bleachers', 3.2, -12.5, 0, 1.5, Math.PI / 2 + 0.2);
  place('../volley/models/bleachers', 3.2, 12.5, 0, -3.5, -Math.PI / 2 - 0.35); place('../volley/models/bleachers', 3.2, 12.5, 0, 1.5, -Math.PI / 2 - 0.2);
  const crowd = []; for (const s of [-1, 1]) for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) crowd.push(['spectator-' + ((i + r) % 2 ? 'man' : 'woman'), 1.75, s * (11.4 + r * 0.9), 0.9 + r * 0.8, -5.4 + i * 1.55 + (r % 2) * 0.5, s * -Math.PI / 2 + (i % 3 - 1) * 0.15]);
  for (const [f, h, x, y, z, yaw] of crowd) place('../volley/models/' + f, h, x, y, z, yaw);
  for (const [x, z, h, yaw] of [[-8.5, -9.2, 8, 0.3], [8.5, -9.2, 8.6, 2.4], [-14.5, 5, 7.4, 1], [14.5, 5, 7, 2]]) place('../volley/models/palm-tree', h, x, 0, z, yaw);
  for (const [x, z, yaw] of [[-9.5, 4.2, 0.4], [9.5, 4.0, 2.4]]) place('../volley/models/parasol', 3.4, x, 0, z, yaw);
  return (t) => { sea && (sea.offset.x = (t * 0.01) % 1); foam.position.z = H.back + 0.4 + Math.sin(t * 0.9) * 0.25; };
}
