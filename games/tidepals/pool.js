// The tide pool: the tray is a pool of turquoise water at the edge of the sea. Rocks and planks around it, starfish and seaweed on the frame,
// a net on the floor with sand spots for cells, the sea with running foam in front, a painted sky behind, children around the edge.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const rnd = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
export function paint(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), cache = {};
export const model = (n) => cache[n] || (cache[n] = loader.loadAsync(new URL('../../volley/models/' + n + '.glb', import.meta.url).href).then(g => g.scene).catch(() => null));
function fitTo(m, height) { const o = m.clone(true), bb = new T.Box3().setFromObject(o), s = height / (bb.max.y - bb.min.y), c = bb.getCenter(new T.Vector3()); const g = new T.Group(); o.position.set(-c.x, -bb.min.y, -c.z); g.add(o); g.scale.setScalar(s); o.traverse(q => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; } }); return g; }
export const CELL = 1.3, N = 4, SIZE = CELL * N, WATER_Y = .34;
export async function buildPool(scene, camera) {
  scene.add(new T.HemisphereLight(0xdff2ff, 0xf6d9a0, 1.4));
  const sun = new T.DirectionalLight(0xfff0c8, 2.6); sun.position.set(-7, 13, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 45 }); sun.shadow.bias = -.0004; scene.add(sun);
  // painted sky card glued to the camera: always the strip of sky above the shore
  const sky = await new Promise(r => new T.TextureLoader().load(new URL('../../volley/art/sky-with-clouds.webp', import.meta.url).href, t => { t.colorSpace = T.SRGBColorSpace; r(t.image); }, undefined, () => r(null)));
  const card = paint(1024, 1024, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5fc3f0'); gr.addColorStop(.7, '#c4eef0'); gr.addColorStop(1, '#fff0c4'); g.fillStyle = gr; g.fillRect(0, 0, w, h); if (sky) g.drawImage(sky, 0, 0, w, h * .8); g.fillStyle = '#3ec6d6'; g.fillRect(0, h * .8, w, h * .2); g.fillStyle = '#eafffb'; g.fillRect(0, h * .8, w, 6); });
  const cardMesh = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: card, depthWrite: false })); cardMesh.renderOrder = -10; cardMesh.position.z = -60; camera.add(cardMesh); scene.add(camera);
  const fitCard = () => { const d = 60, hh = 2 * Math.tan(camera.fov * Math.PI / 360) * d, S = Math.max(hh, hh * camera.aspect) * 1.25; cardMesh.scale.set(S, S, 1); cardMesh.position.set(0, 0, -d); }; fitCard();
  // sand, wet sand, then the sea in front with foam lines running up the shore
  const sandTex = paint(256, 256, (g, w, h) => { g.fillStyle = '#f4d99a'; g.fillRect(0, 0, w, h); const r = rnd(7); for (let i = 0; i < 1600; i++) { g.fillStyle = r() > .5 ? 'rgba(255,244,210,.55)' : 'rgba(205,160,92,.35)'; g.fillRect(r() * w, r() * h, 2, 2); } }); sandTex.wrapS = sandTex.wrapT = T.RepeatWrapping; sandTex.repeat.set(10, 5);
  const sand = new T.Mesh(new T.PlaneGeometry(70, 28), new T.MeshStandardMaterial({ map: sandTex, roughness: 1 })); sand.rotation.x = -Math.PI / 2; sand.position.set(0, -.02, 3.5); sand.receiveShadow = true; scene.add(sand);
  const wet = new T.Mesh(new T.PlaneGeometry(70, 1.2), new T.MeshStandardMaterial({ color: 0xd9b878, roughness: .5 })); wet.rotation.x = -Math.PI / 2; wet.position.set(0, -.015, -10.3); wet.receiveShadow = true; scene.add(wet);
  const SEA_COLS = 34, SEA_ROWS = 10, SC = 2.2, seaTex = null;
  const seaMesh = new T.InstancedMesh(new T.BoxGeometry(SC * 1.02, 1.2, SC * 1.02), new T.MeshLambertMaterial(), SEA_COLS * SEA_ROWS); seaMesh.frustumCulled = false;
  new T.TextureLoader().load(new URL('../../volley/art/sea.webp', import.meta.url).href, (tx) => { tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; seaMesh.material.map = tx; seaMesh.material.needsUpdate = true; });
  const seaData = [], seaCols = [[0xeafffb, 0xbff3ee], [0x2fb8cf, 0x25a9c4, 0x3ec6d6, 0x1e9bbb]], rs = rnd(17), cc = new T.Color();
  for (let j = 0; j < SEA_ROWS; j++) for (let i = 0; i < SEA_COLS; i++) { seaData.push({ x: (i - SEA_COLS / 2) * SC, z: 5.3 + j * SC, k: rs() * 6, j }); const pal = j === 0 ? seaCols[0] : seaCols[1]; seaMesh.setColorAt(j * SEA_COLS + i, cc.set(pal[Math.floor(rs() * pal.length)])); }
  const farSea = new T.Mesh(new T.PlaneGeometry(70, 20), new T.MeshStandardMaterial({ color: 0x2fb8cf, roughness: .35 })); farSea.rotation.x = -Math.PI / 2; farSea.position.set(0, -.03, -21.4); scene.add(farSea); const farFoam = new T.Mesh(new T.PlaneGeometry(70, .7), new T.MeshBasicMaterial({ color: 0xeafffb })); farFoam.rotation.x = -Math.PI / 2; farFoam.position.set(0, -.02, -11.6); scene.add(farFoam);
  /* the cube sea is not used any more (it looked broken upright) */ const mtx = new T.Matrix4(), pos = new T.Vector3(), quat = new T.Quaternion(), scl = new T.Vector3(1, 1, 1);
  const seaUpdate = (t) => { return; for (let n = 0; n < seaData.length; n++) { const d = seaData[n], run = d.j === 0 ? Math.sin(t * .9 + d.k) * .45 : 0; pos.set(d.x, -.62 + Math.sin(t * 1.3 + d.k) * .14 + (d.j === 0 ? .1 : 0), d.z + run); mtx.compose(pos, quat, scl); seaMesh.setMatrixAt(n, mtx); } seaMesh.instanceMatrix.needsUpdate = true; };
  const sea = seaMesh;
  // the pool: frame of rocks and planks, a floor with a net and sand spots, the water
  const g = new T.Group(); const wood = new T.MeshStandardMaterial({ map: paint(256, 256, (c, w, h) => { c.fillStyle = '#c0824a'; c.fillRect(0, 0, w, h); const r = rnd(11); for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? 'rgba(120,70,30,.28)' : 'rgba(255,214,150,.2)'; c.fillRect(0, i * 28 + r() * 6, w, 3); } for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(90,50,20,.2)'; c.fillRect(r() * w, r() * h, 18 + r() * 40, 2); } }), roughness: .65 }), rockM = [0x8d8f9a, 0xa4a6b0, 0x73757f].map(c => new T.MeshStandardMaterial({ color: c, roughness: .95 }));
  const slab = (w, h, d, m, x, y, z) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; g.add(b); return b; };
  const t = .5, hh = .5; slab(SIZE + t * 2, .2, SIZE + t * 2, wood, 0, .1, 0);
  slab(SIZE + t * 2, hh, t, wood, 0, hh / 2 + .1, SIZE / 2 + t / 2); slab(SIZE + t * 2, hh, t, wood, 0, hh / 2 + .1, -SIZE / 2 - t / 2); slab(t, hh, SIZE, wood, SIZE / 2 + t / 2, hh / 2 + .1, 0); slab(t, hh, SIZE, wood, -SIZE / 2 - t / 2, hh / 2 + .1, 0);
  const r1 = rnd(5), GREYS = [0xa29a8e, 0xb8afa2, 0x8a8278], mossM = new T.MeshStandardMaterial({ color: 0x5fa044, roughness: 1 });
  function stoneGeo(size, seed) { const geo = new T.IcosahedronGeometry(size, 2), pos = geo.attributes.position, r = rnd(seed), cols = []; const jit = []; for (let v = 0; v < pos.count; v++) { const x = pos.getX(v), y = pos.getY(v), z = pos.getZ(v), k = 1 + (Math.sin(x * 7 + seed) + Math.cos(z * 6 + seed * 2)) * .06 + (r() - .5) * .04; pos.setXYZ(v, x * k * 1.15, y * k * .72, z * k); } geo.computeVertexNormals();
    for (let v = 0; v < pos.count; v++) { const y = pos.getY(v) / (size * .72), wet = y < -.1 ? .5 + (y + 1) * .3 : 1; cols.push(wet, wet, wet); } geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3)); return geo; }
  const stones = [[.27, 11], [.4, 12], [.54, 13]].map(([s, sd]) => stoneGeo(s, sd));
  for (let k = 0; k < 30; k++) { const side = k % 4, f = (k >> 2) / 7.5 - .5, cls = k % 3, o = SIZE / 2 + t * .45, x = side < 2 ? f * SIZE * 1.1 : (side === 2 ? o : -o), z = side < 2 ? (side === 0 ? o : -o) : f * SIZE * 1.1;
    const front = side === 0, m = new T.Mesh(stones[front ? cls % 2 : cls], new T.MeshStandardMaterial({ color: GREYS[(k + side) % 3], vertexColors: true, roughness: .92 })); m.position.set(x + (r1() - .5) * .25, hh + .1 + (front ? .07 : [.12, .17, .22][cls]), z + (r1() - .5) * .25 + (front ? .55 : 0)); if (front) m.scale.set(1, .5, .8); m.rotation.y = r1() * 6; m.castShadow = true; m.receiveShadow = true; g.add(m);
    if (k % 3 === 1) { const mo = new T.Mesh(new T.IcosahedronGeometry(.13, 1), mossM); mo.scale.set(1.6, .5, 1.2); mo.position.set(m.position.x + (r1() - .5) * .2, m.position.y + [.16, .22, .3][cls], m.position.z + (r1() - .5) * .2); g.add(mo); }
    if (k % 5 === 2) { const sh = new T.Mesh(new T.ConeGeometry(.1, .13, 5), new T.MeshStandardMaterial({ color: [0xff9fb8, 0xfff0d8][k % 2], roughness: .4 })); sh.position.set(m.position.x + .15, m.position.y + [.1, .15, .2][cls], m.position.z + .12); sh.rotation.set(.5, k, 0); g.add(sh); } }
  // starfish and seaweed on the frame
  const star = (x, y, z, c) => { const s = new T.Group(); const m = new T.MeshStandardMaterial({ color: c, roughness: .6 }); for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5, b = new T.Mesh(new T.BoxGeometry(.1, .06, .3), m); b.position.set(Math.cos(a) * .15, 0, Math.sin(a) * .15); b.rotation.y = -a + Math.PI / 2; s.add(b); } s.position.set(x, y, z); s.castShadow = true; g.add(s); };
  star(-1.7, hh + .5, SIZE / 2 + t * .5, 0xff8a2a); star(2.1, hh + .52, SIZE / 2 + t * .45, 0xff5d7a); star(SIZE / 2 + t * .5, hh + .5, -1.2, 0xff8a2a); star(-SIZE / 2 - t * .5, hh + .5, 1.4, 0xffb347);
  const weed = (x, z) => { const m = new T.MeshStandardMaterial({ color: 0x2f9e4f, roughness: .8 }); for (let k = 0; k < 3; k++) for (let j = 0; j < 4; j++) { const b = new T.Mesh(new T.BoxGeometry(.1, .24, .06), m); b.position.set(x + k * .13 - .13 + Math.sin(j + k) * .06, hh + .2 + j * .23, z); b.rotation.z = Math.sin(j * 1.3 + k) * .25; b.castShadow = true; g.add(b); } };
  weed(-SIZE / 2 - .2, SIZE / 2 + .2); weed(SIZE / 2 + .2, -SIZE / 2 - .2); weed(SIZE / 2 + .2, SIZE / 2 + .2);
  // floor with a net, 16 sand spots, then the water
  const floor = new T.Mesh(new T.BoxGeometry(SIZE, .1, SIZE), new T.MeshStandardMaterial({ map: paint(256, 256, (c, w, h) => { c.fillStyle = '#e8cd92'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3; for (let k = -w; k < w * 2; k += 32) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + h, h); c.stroke(); c.beginPath(); c.moveTo(k + h, 0); c.lineTo(k, h); c.stroke(); } }), roughness: 1 })); floor.name = 'floor'; floor.position.set(0, .2, 0); floor.receiveShadow = true; g.add(floor);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const p = new T.Mesh(new T.BoxGeometry(CELL * .78, .05, CELL * .78), new T.MeshStandardMaterial({ color: 0xf6e2aa, roughness: 1 })); p.position.set((i - 1.5) * CELL, .26, (j - 1.5) * CELL); p.receiveShadow = true; g.add(p); }
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const dot = new T.Mesh(new T.CircleGeometry(CELL * .36, 24), new T.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: .32, depthWrite: false })); dot.rotation.x = -Math.PI / 2; dot.position.set((i - 1.5) * CELL, .29, (j - 1.5) * CELL); g.add(dot); }
  const ripTex = paint(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); const r = rnd(21); for (let i = 0; i < 70; i++) { c.strokeStyle = 'rgba(255,255,255,' + (.25 + r() * .4) + ')'; c.lineWidth = 2 + r() * 3; const x = r() * w, y = r() * h, l = 16 + r() * 34; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y - 6, x + l, y); c.stroke(); } }); ripTex.wrapS = ripTex.wrapT = T.RepeatWrapping; ripTex.repeat.set(3, 3);
  const deep = paint(256, 256, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * .62); gr.addColorStop(0, '#0e86b8'); gr.addColorStop(.55, '#1fb0cf'); gr.addColorStop(1, '#6fe6e2'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const water = new T.Mesh(new T.PlaneGeometry(SIZE, SIZE), new T.MeshStandardMaterial({ map: deep, transparent: true, opacity: .8, roughness: .08, metalness: .1 })); water.rotation.x = -Math.PI / 2; water.name = 'water'; water.position.set(0, WATER_Y, 0); water.receiveShadow = true; g.add(water);
  const rip = new T.Mesh(new T.PlaneGeometry(SIZE, SIZE), new T.MeshBasicMaterial({ map: ripTex, transparent: true, opacity: .55, depthWrite: false })); rip.name = 'rip'; rip.rotation.x = -Math.PI / 2; rip.position.set(0, WATER_Y + .012, 0); g.add(rip);
  scene.add(g);
  // children around the edge, facing the pool
  const [man, woman] = await Promise.all([model('spectator-man'), model('spectator-woman')]); const crowd = [];
  const spots = [[-3.7, -1.9], [-3.9, 0.0], [-3.7, 2.0], [3.7, -1.8], [3.9, .2], [3.7, 2.1], [-2.2, -3.7], [0, -3.9], [2.3, -3.7], [-3.1, -3.0], [3.2, -3.1]];
  spots.forEach(([x, z], i) => { const m = i % 2 ? woman : man; if (!m) return; const c = fitTo(m, i < 6 ? 1.05 : 1.7); c.position.set(x, 0, z); c.userData = { base: [x, z], i, kneel: i < 6 }; c.rotation.y = Math.atan2(z, -x); /* the spectator model looks along +x: turn it to face the pool */ scene.add(c); crowd.push(c); });
  const scen = await scenery(scene, model);
  return { group: g, water, rip, ripTex, sea, seaUpdate, crowd, fitCard, sun, spots, scen };
}
export let FACE = 0; export const setFace = (v) => { FACE = v; };

// palms, parasols, coolers, towels, a sandcastle, a ball, a bucket: the beach around the pool (so sideways there is no bare sand)
async function scenery(scene, model) {
  const [palm, para, cooler, gull] = await Promise.all(['palm-tree', 'parasol', 'cooler', 'seagull'].map(model)); const put = (m, h, x, z, ry, y = 0) => { if (!m) return null; const g = fitTo(m, h); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); return g; };
  put(palm, 7.5, -8.4, -3.4, .3); put(palm, 7, -8.6, 5.6, .8); put(palm, 8.2, 8.6, -4.2, 2.0); put(palm, 6.4, -11.5, -6, 1); put(palm, 6.8, 12, -7, 4); put(para, 3.6, -9.8, -2.8, .4); put(para, 3.4, 7.4, -1.6, -.4); put(cooler, .8, -5.9, 2.2, .5); put(cooler, .8, 6.1, 2.6, -.6);
  const towel = (x, z, c1, c2, ry) => { const g = new T.Group(); for (let i = 0; i < 6; i++) { const b = new T.Mesh(new T.BoxGeometry(2.2, .04, .3), new T.MeshStandardMaterial({ color: i % 2 ? c1 : c2, roughness: 1 })); b.position.set(0, .02, -.75 + i * .3); b.receiveShadow = true; g.add(b); } g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); }; towel(-7.4, 3.0, 0xff6f91, 0xffffff, .4); towel(7.2, 3.6, 0x4cc3ff, 0xffffff, -.5); towel(-.2, 6.5, 0xffd23a, 0xffffff, .25); towel(2.6, 5.2, 0x8fe0ff, 0xffffff, -.4);
  const castle = new T.Group(), sm = new T.MeshStandardMaterial({ color: 0xe8c47a, roughness: 1 }); for (const [x, z, w2, h2] of [[0, 0, 1.4, .8], [-.8, .3, .5, 1.2], [.8, .3, .5, 1.2], [0, -.5, .6, 1.5]]) { const b = new T.Mesh(new T.BoxGeometry(w2, h2, w2), sm); b.position.set(x, h2 / 2, z); b.castShadow = true; castle.add(b); } castle.position.set(2.2, 0, 7.2); castle.scale.setScalar(.7); castle.rotation.y = -.4; scene.add(castle);
  const ball = new T.Mesh(new T.SphereGeometry(.5, 20, 14), new T.MeshStandardMaterial({ map: paint(128, 64, (g, w2, h2) => { const cs = ['#ff4d4d', '#ffffff', '#3aa0ff', '#ffd23a']; for (let i = 0; i < 8; i++) { g.fillStyle = cs[i % 4]; g.fillRect(i * 16, 0, 16, 64); } }), roughness: .35 })); ball.position.set(-2.1, .5, 5.7); ball.castShadow = true; scene.add(ball);
  const bucket = new T.Mesh(new T.CylinderGeometry(.34, .25, .42, 10), new T.MeshStandardMaterial({ color: 0xff4d4d, roughness: .5 })); bucket.position.set(1.6, .22, 6.0); bucket.castShadow = true; scene.add(bucket);
  return { gull: put(gull, .6, 3.6, 4.6, 2.2) };
}
