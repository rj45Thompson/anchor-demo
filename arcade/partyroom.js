// The Party Room's decor (12-23): an open-air beach at late afternoon, the festival of the party games (the look of the Party menu: party/dressbeach.js
// gives the long stands with the cheering crowd, the ad boards, bunting, palms and parasols; this file adds the clear sky, the cube sea, the plank deck
// with its rope posts, the plank arch and the four sprouts). Loaded only when this room is open (hall.js imports it on demand), about 1.3 MB.
import {PLACED, MACHINES, CAMERA} from './places.js';
import {mergeStatic} from './merge.js';
import {dressBeach} from '../party/dressbeach.js';

const VOL = (p) => new URL('../volley/' + p, import.meta.url).href;
const SPROUTS = ['sprout-red', 'sprout-blue', 'sprout-yellow', 'sprout-green'];

export async function dressParty({T, V, live, floor, high, HALL: H, place, loadOnce, stand}) {
  const OFF = (new URLSearchParams(location.search).get('off') || '').split(',');   // speed probe: ?off=beach,sea,sprouts,deck,sky
  const scene = V.scene, tl = new T.TextureLoader(), ticks = [], tmp = new T.Object3D();
  const tex = (p, rep) => new Promise((ok) => tl.load(VOL(p), (t) => { t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; if (rep) t.repeat.set(...rep); ok(t); }, undefined, () => ok(null)));
  const [sand, sea] = await Promise.all([tex('art/sand.webp', [14, 8]), tex('art/sea.webp')]);
  const wood = (c) => new T.MeshLambertMaterial({color: c}), st = new T.Group(); live.add(st);   // st: the small static pieces, merged into a few draw calls at the end
  // no haze and no vignette in this room: a clear sky and sea (the hall's fog and grade pass are put back when the room is left: it is its own page)
  // (mood.wear in hall.js pushes the fog out of reach in this room)
  const grade = V.composer && V.composer.passes && V.composer.passes.find((p) => p.uniforms && p.uniforms.uDrain); if (grade) grade.enabled = false;
  // sky: clear blue to a pale horizon, a bright sun
  const sc = document.createElement('canvas'); sc.width = 16; sc.height = 256; const sg = sc.getContext('2d'), gr = sg.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#2f8fe6'); gr.addColorStop(0.5, '#7cc8f2'); gr.addColorStop(0.62, '#bfe9f6'); gr.addColorStop(1, '#e8f8fb'); sg.fillStyle = gr; sg.fillRect(0, 0, 16, 256);
  const skyT = new T.CanvasTexture(sc); skyT.colorSpace = T.SRGBColorSpace; scene.background = skyT;
  const dome = new T.Mesh(new T.SphereGeometry(190, 24, 12), new T.MeshBasicMaterial({map: skyT, side: T.BackSide, fog: false, depthWrite: false})); dome.position.set(0, -20, -20); dome.renderOrder = -10; if (!OFF.includes('sky')) live.add(dome);
  const sun = new T.Mesh(new T.CircleGeometry(11, 24), new T.MeshBasicMaterial({color: 0xfff6c8, fog: false, depthWrite: false})); sun.position.set(-40, 62, -150); sun.lookAt(0, 0, 0); live.add(sun);
  // the sand floor: the real sand picture
  if (sand) sand.repeat.set(H.x * 2 / 5, (H.front - H.back) / 5);
  if (floor) { floor.material.map = sand; floor.material.emissiveMap = null; floor.material.emissive.set(0x000000); floor.material.color.set(0xffffff); floor.material.needsUpdate = true; }
  // the sea: bobbing cubes behind the stands, the first row white foam (as in the party menu)
  const cell = 4.2, cols = 34, rows = 9, water = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({map: sea}), cols * rows), wd = [], c = new T.Color(), pal = [0x2fb8cf, 0x25a9c4, 0x3ec6d6, 0x1e9bbb];
  water.frustumCulled = false; let k = 7;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { k = k * 16807 % 2147483647; wd.push({x: (i - cols / 2) * cell, z: H.back - 3.5 - j * cell, k: k / 2147483647 * 6}); water.setColorAt(j * cols + i, c.set(j === 0 ? 0xeafffb : pal[(i + j) % 4])); }
  if (!OFF.includes('sea')) live.add(water);
  // the long stands, the crowd, the ad boards, bunting and palms of the party menu (their room's floor, sea strip and signs are taken out)
  if (!OFF.includes('beach')) try {
    const beach = await dressBeach({T, live: (fn) => ticks.push(fn), add: (o) => { o.position.set(0, 1.5, -3.6); live.add(o); }, load: (u) => loadOnce(u), light: false});
    for (const o of [...beach.group.children]) {
      const g = o.geometry, pr = g && g.parameters;
      if ((g && g.type === 'PlaneGeometry' && pr && (pr.width === 22 || pr.width === 3.2)) || (o.isInstancedMesh && g.type === 'BoxGeometry' && o.count === 42) || (Math.abs(o.position.x) < 0.1 && Math.abs(o.position.z + 4.25) < 0.1) || (Math.abs(o.position.x - 6.5) < 0.1 && Math.abs(o.position.z - 3.45) < 0.1)) beach.group.remove(o);
    }
    beach.cheer(1e6);
    beach.group.traverse((o) => { if (o.isInstancedMesh && o.geometry.getAttribute('aHue')) o.count = Math.floor(o.count * 0.45); });   // phone speed: fewer cheering people drawn
  } catch (e) { console.error('party room: the stands did not load', e); }
  // the stands stand on a raised sand terrace (1.5 m): faces show between and above the cabinets
  const terr = new T.Mesh(new T.BoxGeometry(24, 1.5, 4.4), new T.MeshLambertMaterial({map: sand, color: 0xf3dfb0})); terr.position.set(0, 0.7, -9.2); live.add(terr);
  // the deck: real planks with gaps, an ellipse under the half circle and out to the lower edge, rope posts round its front
  const planks = [wood(0xb08a58), wood(0xa07a4c), wood(0xbf9a66)], RX = 8.8, RZ = 7.8, CZ = -3.0, step = 0.46, edge = wood(0x6a4524);
  const parts = {};
  for (let z = CZ - RZ + 0.3, i = 0; z < CZ + RZ - 0.2; z += step, i++) { const dz = z - CZ, len = 2 * RX * Math.sqrt(Math.max(0, 1 - (dz * dz) / (RZ * RZ))); if (len < 1) continue;
    (parts[i % 3] ||= []).push([len, z]); }
  if (!OFF.includes('deck')) for (const [m, list] of Object.entries(parts)) { const im = new T.InstancedMesh(new T.BoxGeometry(1, 0.2, step - 0.07), planks[m], list.length), o = new T.Object3D();
    list.forEach(([len, z], j) => { o.position.set(0, 0.1, z); o.scale.set(len, 1, 1); o.updateMatrix(); im.setMatrixAt(j, o.matrix); }); live.add(im); }
  const rope = new T.MeshLambertMaterial({color: 0xe8d9b0});
  for (let a = -78; a <= 78; a += 13) { const t = a * Math.PI / 180, x = RX * Math.sin(t), z = CZ + RZ * Math.cos(t), nt = (a + 13) * Math.PI / 180, nx = RX * Math.sin(nt), nz = CZ + RZ * Math.cos(nt);
    const p = new T.Mesh(new T.CylinderGeometry(0.1, 0.12, 1.1, 8), edge); p.position.set(x, 0.65, z); st.add(p);
    if (a < 78) { const L = Math.hypot(nx - x, nz - z), r = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, L, 6), rope); r.position.set((x + nx) / 2, 0.95, (z + nz) / 2); r.rotation.z = Math.PI / 2; r.rotation.y = -Math.atan2(nz - z, nx - x); r.rotateOnAxis(new T.Vector3(0, 0, 1), 0); st.add(r); } }
  // the arch over Party Games: two posts wide of the letters, a rope-bound plank with dark letters
  for (const s of [-1, 1]) { const p = new T.Mesh(new T.CylinderGeometry(0.28, 0.36, 7.2, 10), wood(0x7a5230)); p.position.set(s * 6.2, 3.6, -7.2); st.add(p); }
  const cv = document.createElement('canvas'); cv.width = 1536; cv.height = 256; const g = cv.getContext('2d');
  g.fillStyle = '#d9b27a'; g.fillRect(0, 0, 1536, 256); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#cfa56c' : '#e0bb86'; g.fillRect(0, i * 32, 1536, 29); }
  g.fillStyle = '#e8d9b0'; for (const x of [40, 1496]) g.fillRect(x - 16, 0, 32, 256);
  g.fillStyle = '#3a2410'; g.font = '900 190px "Space Grotesk", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; if (CAMERA) { g.font = '900 150px "Space Grotesk", system-ui, sans-serif'; g.fillText('CAMERA ROOM', 768, 92, 1300); g.font = '800 70px "Space Grotesk", system-ui, sans-serif'; g.fillText('Stand up, prop your phone, move', 768, 202, 1400); } else g.fillText('PARTY ROOM', 768, 136, 1300);
  const bt = new T.CanvasTexture(cv); bt.colorSpace = T.SRGBColorSpace;
  const BY = CAMERA ? 5.15 : 5.95;   // the Camera Room's board hangs lower: sideways the top bar covers the top of the picture
  const plain = wood(0xd9b27a), beam = new T.Mesh(new T.BoxGeometry(12.8, 1.4, 0.3), plain); beam.position.set(0, BY, -7.2); live.add(beam);
  // the letters: on the arch upright; sideways the header would cover them, so they are painted on the deck in front of the hero instead
  const archText = new T.Mesh(new T.PlaneGeometry(12.8, 1.4), new T.MeshLambertMaterial({map: bt})); archText.position.set(0, BY, -7.04); live.add(archText);
  const dc = document.createElement('canvas'); dc.width = 2048; dc.height = 384; const dg = dc.getContext('2d');
  dg.fillStyle = '#3a2410'; dg.font = '900 330px "Space Grotesk", system-ui, sans-serif'; dg.textAlign = 'center'; dg.textBaseline = 'middle'; if (CAMERA) { dg.font = '900 250px "Space Grotesk", system-ui, sans-serif'; dg.fillText('CAMERA ROOM', 1024, 120, 1950); dg.font = '800 112px "Space Grotesk", system-ui, sans-serif'; dg.fillText('Stand up, prop your phone, move', 1024, 290, 1950); } else dg.fillText('PARTY ROOM', 1024, 200, 1950);
  const dt = new T.CanvasTexture(dc); dt.colorSpace = T.SRGBColorSpace; const deckText = new T.Mesh(new T.PlaneGeometry(10.5, 1.97), new T.MeshBasicMaterial({map: dt, transparent: true, depthWrite: false}));
  deckText.rotation.x = -Math.PI / 2; deckText.position.set(0, 0.225, 0.4); deckText.renderOrder = 3; live.add(deckText);
  // a warm lamp beside each cabinet: a post, a bulb and a soft glow
  const bulbM = new T.MeshBasicMaterial({color: 0xff9a2a, toneMapped: false}), post = wood(0x5a3a1c);
  for (const s of [...PLACED, ...MACHINES]) { if (s.table) continue; const sd = Math.sign(s.x) || 1, d = s.cab.machine ? 1.3 : 1.25 + (s.h > 4 ? 1.5 : 0), x = s.x + Math.cos(s.yaw) * sd * d, z = s.z - Math.sin(s.yaw) * sd * d;
    const p = new T.Mesh(new T.CylinderGeometry(0.05, 0.06, 2.4, 6), post); p.position.set(x, 1.4, z); const b = new T.Mesh(new T.SphereGeometry(0.22, 10, 8), bulbM); b.position.set(x, 2.7, z);
st.add(p, b); }
  mergeStatic(T, st, [st]);
  // two sprouts beside the arch, waving; the red and the blue one play air hockey at the long sides of the table (up to four can play: you take the end)
  const table = PLACED.find((s) => s.table);
  const sp = [];
  // the sprouts are rigged, but four skeletons cost a phone too much: each is baked to its rest pose as plain meshes and cheers by hopping and swaying
  const hops = [];
  (CAMERA ? [] : SPROUTS).forEach((n, i) => loadOnce(new URL('../party/shared/models/lo/' + n + '.glb', import.meta.url).href).then((got) => {
    got.scene.updateMatrixWorld(true); const o = new T.Group();
    got.scene.traverse((m) => { if (!m.isMesh) return; const q = new T.Mesh(m.geometry, m.material); q.applyMatrix4(m.matrixWorld); o.add(q); });
    const b = new T.Box3().setFromObject(o), sz = b.getSize(new T.Vector3()), at = table && i < 2, k = (at ? 1.35 : 1.7) / (sz.y || 1), w = new T.Group(), sd = i < 2 ? -1 : 1;
    o.scale.setScalar(k); o.position.set(-(b.min.x + b.max.x) / 2 * k, -b.min.y * k, -(b.min.z + b.max.z) / 2 * k); w.add(o);
    w.position.set(sd * (1.9 + (i % 2) * 1.25), 0.2, -3.7 + (i % 2) * 0.3); w.rotation.y = sd * -0.25;
    if (at) { const q = i ? 1 : -1, c = Math.cos(table.yaw), n = Math.sin(table.yaw), u = q * 1.36, v = -0.1; w.position.set(table.x + u * c + v * n, 0.2, table.z - u * n + v * c); w.rotation.y = table.yaw - q * 1.15; }
    w.userData = {k: i, y: 0.2}; live.add(w); hops.push(w);
  }).catch((e) => console.error('sprout', n, e)));
  let last = 0;
  let fr = 0;   // phone speed: the sea moves every third frame and the crowd every second, the room costs no more than the hall
  return (t) => { const dt = Math.min(0.1, t - last); last = t; fr++; const land = innerWidth > innerHeight; archText.visible = CAMERA || !land; deckText.visible = !CAMERA && land; if (fr % 3 === 0) ticks.forEach((f) => f(t, dt * 3));
    if (fr % 3 === 0) { wd.forEach((q, i) => { const o = tmp; o.position.set(q.x, -0.75 + Math.sin(t * 1.5 + q.k + q.z * 0.3) * 0.2, q.z); o.scale.set(cell, 1.4, cell); o.updateMatrix(); water.setMatrixAt(i, o.matrix); }); water.instanceMatrix.needsUpdate = true; }
    hops.forEach((w) => { const ph = t * 3.2 + w.userData.k * 1.7; w.position.y = w.userData.y + Math.abs(Math.sin(ph)) * 0.22; w.rotation.z = Math.sin(ph) * 0.1; });
  };
}
