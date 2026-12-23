// The Tide Pals beach: Saltwater's sky and light, sea, sand, palms, umbrella, a cheering crowd, and the wooden tray the friends live on.
// (house style A: bright, blocky, sunny, warm shadows). Models come from volley/models.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
export function paint(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
const rnd = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), cache = {};
export async function model(name) { if (!cache[name]) cache[name] = loader.loadAsync(new URL('../../volley/models/' + name + '.glb', import.meta.url).href).then(g => g.scene).catch(() => null); return cache[name]; }
function fitTo(scene, m, height) { const o = m.clone(true), bb = new T.Box3().setFromObject(o), s = height / (bb.max.y - bb.min.y), c = bb.getCenter(new T.Vector3()); const g = new T.Group(); o.position.set(-c.x, -bb.min.y, -c.z); g.add(o); g.scale.setScalar(s); o.traverse(q => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; } }); return g; }
export async function buildBeach(scene, tex) {
  // Saltwater's sky
  const sky = await new Promise(r => new T.TextureLoader().load(new URL('../../volley/art/sky-with-clouds.webp', import.meta.url).href, t => { t.colorSpace = T.SRGBColorSpace; r(t); }, undefined, () => r(null)));
  scene.background = sky || paint(4, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6fcdf0'); gr.addColorStop(.6, '#c4eef0'); gr.addColorStop(1, '#fff0c4'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  scene.add(new T.HemisphereLight(0xdff2ff, 0xf6d9a0, 1.35));
  const sun = new T.DirectionalLight(0xfff0c8, 2.5); sun.position.set(-7, 13, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 45 }); sun.shadow.bias = -.0004; scene.add(sun);
  const sandTex = paint(256, 256, (g, w, h) => { g.fillStyle = '#f4d99a'; g.fillRect(0, 0, w, h); const r = rnd(7); for (let i = 0; i < 1600; i++) { g.fillStyle = r() > .5 ? 'rgba(255,244,210,.55)' : 'rgba(205,160,92,.35)'; g.fillRect(r() * w, r() * h, 2, 2); } });
  sandTex.wrapS = sandTex.wrapT = T.RepeatWrapping; sandTex.repeat.set(10, 10);
  const sand = new T.Mesh(new T.PlaneGeometry(70, 50), new T.MeshStandardMaterial({ map: sandTex, roughness: 1 })); sand.rotation.x = -Math.PI / 2; sand.position.set(0, -.02, -6); sand.receiveShadow = true; scene.add(sand);
  // the sea with foam, behind everything
  for (const [col, z, w, rough] of [[0xeafffb, -16, 90, .9], [0x3ec6d6, -18, 90, .3], [0x25a9c4, -22, 90, .3]]) { const s = new T.Mesh(new T.PlaneGeometry(w, 5), new T.MeshStandardMaterial({ color: col, roughness: rough })); s.rotation.x = -Math.PI / 2; s.position.set(0, -.04, z); scene.add(s); }
  // towels, a bucket and spade, a ring of shells on the sand
  const towel = (x, z, c1, c2, ry) => { const g = new T.Group(); for (let i = 0; i < 6; i++) { const b = new T.Mesh(new T.BoxGeometry(2.2, .04, .3), new T.MeshStandardMaterial({ color: i % 2 ? c1 : c2, roughness: 1 })); b.position.set(0, .02, -.75 + i * .3); b.receiveShadow = true; g.add(b); } g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); };
  towel(-6.8, 2.5, 0xff6f91, 0xffffff, .4); towel(6.6, 3.5, 0x4cc3ff, 0xffffff, -.5);
  const bucket = new T.Group(); const bm = new T.Mesh(new T.CylinderGeometry(.36, .26, .45, 10), new T.MeshStandardMaterial({ color: 0xff4d4d, roughness: .5 })); bm.position.y = .23; bm.castShadow = true; bucket.add(bm); const sp = new T.Mesh(new T.BoxGeometry(.1, .08, .8), new T.MeshStandardMaterial({ color: 0xffd23a })); sp.position.set(.6, .06, .2); sp.rotation.y = .5; sp.castShadow = true; bucket.add(sp); bucket.position.set(-4.4, 0, 3.4); scene.add(bucket);
  // the props from the volley court
  const [palm, para, man, woman, cooler, gull] = await Promise.all(['palm-tree', 'parasol', 'spectator-man', 'spectator-woman', 'cooler', 'seagull'].map(model));
  const put = (m, h, x, z, ry, y = 0) => { if (!m) return null; const g = fitTo(scene, m, h); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); return g; };
  put(palm, 7.5, -7.2, -4.4, .3); put(palm, 8.2, 7.6, -5.2, 2.0); put(palm, 6.4, -10.5, -8, 1); put(palm, 6.8, 11, -9, 4);
  // a sandcastle, a beach ball and shells in front of the tray
  const castle = new T.Group(), sm = new T.MeshStandardMaterial({ color: 0xe8c47a, roughness: 1 }); for (const [x, z, w2, h2] of [[0, 0, 1.4, .8], [-.8, .3, .5, 1.2], [.8, .3, .5, 1.2], [0, -.5, .6, 1.5]]) { const b = new T.Mesh(new T.BoxGeometry(w2, h2, w2), sm); b.position.set(x, h2 / 2, z); b.castShadow = true; castle.add(b); for (let k = 0; k < 3; k++) { const m = new T.Mesh(new T.BoxGeometry(w2 / 5, .15, w2 / 5), sm); m.position.set(x - w2 / 3 + k * w2 / 3, h2 + .07, z); castle.add(m); } } const flag = new T.Mesh(new T.BoxGeometry(.3, .2, .02), new T.MeshStandardMaterial({ color: 0xff4d4d })); flag.position.set(0, 1.75, -.5); castle.add(flag); castle.position.set(4.3, 0, 5.8); castle.rotation.y = -.4; scene.add(castle);
  const ball = new T.Mesh(new T.SphereGeometry(.55, 20, 14), new T.MeshStandardMaterial({ map: paint(128, 64, (g, w2, h2) => { const cs = ['#ff4d4d', '#ffffff', '#3aa0ff', '#ffd23a']; for (let i = 0; i < 8; i++) { g.fillStyle = cs[i % 4]; g.fillRect(i * 16, 0, 16, 64); } }), roughness: .35 })); ball.position.set(-3.2, .55, 5.6); ball.castShadow = true; scene.add(ball);
  for (let k = 0; k < 7; k++) { const sh = new T.Mesh(new T.ConeGeometry(.15, .2, 5), new T.MeshStandardMaterial({ color: [0xff9fb8, 0xfff0d8, 0xffc27a][k % 3], roughness: .4 })); sh.position.set(-2 + k * .9, .1, 6.3 + Math.sin(k) * .4); sh.rotation.set(.4, k, 0); scene.add(sh); }
  towel(0, 7.4, 0x8fe0ff, 0xffffff, .05);
  put(para, 3.6, -6.2, -1.2, .4); put(para, 3.4, 6.2, -2.4, -.4); put(cooler, .8, -5, 1.2, .5); put(cooler, .8, 5.3, 1.6, -.6);
  const crowd = []; [-4.6, -3.2, -1.8, -.6, .7, 2.0, 3.4, 4.8].forEach((x, i) => { const g = put(i % 2 ? woman : man, 2.1, x, -4.7 - (i % 3) * .2, Math.PI + (i % 3 - 1) * .2); if (g) { g.userData.i = i; crowd.push(g); } });
  const gulls = [put(gull, .6, -2.4, 0, .6, 5.2), put(gull, .5, 3.2, 0, 2.4, 6.2)];
  return { crowd, gulls, sun };
}
// the wooden tray: planks with rope and shells around a sand-coloured floor with 16 shallow cells
export function buildTray(scene, n = 4, cell = 1.3) {
  const g = new T.Group(), size = n * cell, wood = paint(256, 256, (c, w, h) => { c.fillStyle = '#c0824a'; c.fillRect(0, 0, w, h); const r = rnd(11); for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? 'rgba(120,70,30,.28)' : 'rgba(255,214,150,.2)'; c.fillRect(0, i * 28 + r() * 6, w, 3); } for (let i = 0; i < 44; i++) { c.fillStyle = 'rgba(90,50,20,.2)'; c.fillRect(r() * w, r() * h, 18 + r() * 40, 2); } for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(70,40,15,.5)'; c.beginPath(); c.arc(20 + r() * 216, 12 + i * 40, 3, 0, 7); c.fill(); } });
  wood.wrapS = wood.wrapT = T.RepeatWrapping; wood.colorSpace = T.SRGBColorSpace;
  const wm = new T.MeshStandardMaterial({ map: wood, roughness: .65 }), floor = new T.MeshStandardMaterial({ color: 0xf3dba2, roughness: .95 }), pit = new T.MeshStandardMaterial({ color: 0xe2c07f, roughness: 1 }), rope = new T.MeshStandardMaterial({ color: 0xe8d49a, roughness: .9 });
  const slab = (w, h, d, m, x, y, z) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; g.add(b); return b; };
  const t = .46, hgt = .5;
  slab(size + t * 2, .2, size + t * 2, wm, 0, .1, 0);
  slab(size + t * 2, hgt, t, wm, 0, hgt / 2 + .1, size / 2 + t / 2); slab(size + t * 2, hgt, t, wm, 0, hgt / 2 + .1, -size / 2 - t / 2); slab(t, hgt, size, wm, size / 2 + t / 2, hgt / 2 + .1, 0); slab(t, hgt, size, wm, -size / 2 - t / 2, hgt / 2 + .1, 0);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { slab(t * 1.3, hgt * 1.35, t * 1.3, wm, sx * (size / 2 + t / 2), hgt * .68 + .1, sz * (size / 2 + t / 2)); const rp = slab(.14, .14, .14, rope, sx * (size / 2 + t / 2), hgt * 1.4 + .1, sz * (size / 2 + t / 2)); rp.scale.setScalar(1.5); }
  // a rope along the front and side top edges, shells at the corners
  const ropeLine = (len, x, y, z, ry) => { for (let i = 0; i < 9; i++) { const b = new T.Mesh(new T.BoxGeometry(len / 9 * .9, .08, .08), rope); b.position.set(x, y + (i % 2 ? .03 : 0), z); b.rotation.y = ry; b.castShadow = true; g.add(b); } };
  for (let i = 0; i < 9; i++) { const f = new T.Mesh(new T.BoxGeometry(size / 9 * .95, .09, .09), rope); f.position.set(-size / 2 + (i + .5) * size / 9, hgt + .2, size / 2 + t * .5); f.rotation.z = (i % 2 ? .12 : -.12); f.castShadow = true; g.add(f); const s2 = new T.Mesh(new T.BoxGeometry(.09, .09, size / 9 * .95), rope); s2.position.set(size / 2 + t * .5, hgt + .2, -size / 2 + (i + .5) * size / 9); s2.rotation.x = (i % 2 ? .12 : -.12); s2.castShadow = true; g.add(s2); }
  for (const [x, z, c] of [[1.6, size / 2 + t * .55, 0xff9fb8], [-1.1, size / 2 + t * .55, 0xfff0d8], [size / 2 + t * .55, .8, 0xffc27a]]) { const sh = new T.Mesh(new T.ConeGeometry(.17, .22, 5), new T.MeshStandardMaterial({ color: c, roughness: .4 })); sh.position.set(x, hgt + .32, z); sh.rotation.x = .3; sh.castShadow = true; g.add(sh); }
  slab(size, .06, size, floor, 0, .23, 0);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const p = new T.Mesh(new T.BoxGeometry(cell * .92, .04, cell * .92), pit); p.position.set((i - (n - 1) / 2) * cell, .27, (j - (n - 1) / 2) * cell); p.receiveShadow = true; g.add(p); }
  g.userData = { n, cell, top: .29 }; scene.add(g); return g;
}
// a wooden sign standing behind the tray: the game's name, the score (small), and the next friend as a dark silhouette
export function buildSign(scene, nextAnimal, w = 6.4) {
  const g = new T.Group(), plank = new T.MeshStandardMaterial({ color: 0xa8673a, roughness: .7 }), edge = new T.MeshStandardMaterial({ color: 0x7e4a24, roughness: .8 });
  const board = new T.Mesh(new T.BoxGeometry(w, 1.5, .22), plank); board.castShadow = true; g.add(board);
  const face = paint(1024, 240, (c, W, H) => { c.fillStyle = '#c98a52'; c.fillRect(0, 0, W, H); for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? 'rgba(110,60,25,.3)' : 'rgba(255,220,160,.2)'; c.fillRect(0, i * 48, W, 3); }
    c.strokeStyle = '#5e3318'; c.lineWidth = 10; c.strokeRect(8, 8, W - 16, H - 16);
    c.fillStyle = '#3a1c08'; c.font = '700 96px "Chakra Petch", sans-serif'; c.textBaseline = 'middle'; c.fillText('TIDE PALS', 44, 110); c.fillStyle = '#ffe9b0'; c.fillText('TIDE PALS', 40, 106);
    c.fillStyle = '#4a2410'; c.fillRect(640, 40, 340, 160); c.fillStyle = '#ffe9b0'; c.font = '700 26px "Chakra Petch", sans-serif'; c.fillText('NEXT FRIEND', 668, 70); c.fillStyle = '#ffd23a'; c.font = '700 30px "Chakra Petch", sans-serif'; c.fillText('SCORE 1,240', 40, 200); });
  const front = new T.Mesh(new T.PlaneGeometry(w - .2, 1.3), new T.MeshBasicMaterial({ map: face })); front.position.z = .125; g.add(front);
  for (const sx of [-1, 1]) { const post = new T.Mesh(new T.BoxGeometry(.28, 2.4, .28), edge); post.position.set(sx * (w / 2 - .4), -.9, -.05); post.castShadow = true; g.add(post); }
  if (nextAnimal) { nextAnimal.traverse(o => { if (o.isMesh) o.material = new T.MeshBasicMaterial({ color: 0x120a08 }); }); nextAnimal.scale.multiplyScalar(.36); nextAnimal.position.set(2.3, -.5, .3); nextAnimal.rotation.y = .2; g.add(nextAnimal); }
  g.position.set(0, 4.5, -4.3); g.rotation.x = -.12; scene.add(g); return g;
}
