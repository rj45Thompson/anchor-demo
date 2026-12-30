// the BEACH TERRACE (lobby redo, RJ 12-29): the hall's east end opens on sand, sea, a real pool and a water slide down a dune. One walkable floor, no page change.
// Style A of ART_STYLE.md (Saltwater Slam): warm sun, sand and sea pictures of volley/art, the stands and the cheering crowd of party/dressbeach.js, the palms,
// parasols, lamp posts and gulls of volley/models. Nothing here is a code-made prop: the ground is one grid mesh (flat sand, the dune, the pool cut into it),
// the water is planes, the slide is party/shared/models/slide.glb. Loaded after the hall is up (hall.js), about 1.3 MB, drawn in ~25 calls.
import {TERRACE, POOL, SLIDE_M, slideAt, groundY, RIDE_SPOT} from './terrace-map.js';
import {mergeStaticAsync} from './merge.js';
import {makeSlice} from './slice.js';
import {dressBeach} from '../party/dressbeach.js';

const VOL = (p) => new URL('../volley/' + p, import.meta.url).href;
const sm = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

export async function dressTerrace({T, V, group, loadOnce, stand, high, canvas, hurry = () => false}) {
  const scene = V.scene, tl = new T.TextureLoader(), live = new T.Group(); live.name = 'terrace'; live.visible = false; group.add(live);   // built in pieces of a few ms (slice): shown only when whole, so no half beach is ever seen
  // a player on the way to the beach (hurry): bigger pieces, and it shows as it comes; else 8 ms at a time behind the scenes. At 8 ms a slow phone looked at a black hole for 17 s
  let whole = false; const slice = makeSlice(() => { const h = hurry(); if (h && !whole) live.visible = true; return h ? 120 : 8; });
  const tex = (p, rep) => new Promise((ok) => tl.load(VOL(p), (t) => { t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = high ? 8 : 2; if (rep) t.repeat.set(...rep); ok(t); }, undefined, () => ok(null)));
  const [sand, sea, sea2] = await Promise.all([tex('art/sand.webp'), tex('art/sea.webp'), tex('art/sea.webp')]);
  const ticks = [], paint = (w, h, draw, rep) => { const t = new T.CanvasTexture(canvas(w, h, draw)); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = high ? 8 : 2; if (rep) t.repeat.set(...rep); return t; };
  // sunlit materials: lit by the world and lifted by their own picture so the terrace still reads as bright day when seen through the hall's dim door
  const lam = (o) => { const m = new T.MeshLambertMaterial({fog: false, ...o}); if (o.map) { m.emissive = new T.Color(0xffffff); m.emissiveMap = o.map; m.emissiveIntensity = o.glow ?? 0.5; } return m; };
  const X0 = TERRACE.x0 - 3, X1 = TERRACE.x1 + 14, Z0 = TERRACE.z0 - 0.8, Z1 = TERRACE.z1;

  /* sky: clear blue to a pale horizon and a bright sun (as the Party Room). setMix fades it in as the player walks out of the hall */
  const sc = canvas(16, 256, (c) => { const gr = c.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#2f8fe6'); gr.addColorStop(0.5, '#7cc8f2'); gr.addColorStop(0.62, '#bfe9f6'); gr.addColorStop(1, '#e8f8fb'); c.fillStyle = gr; c.fillRect(0, 0, 16, 256); });
  const skyT = new T.CanvasTexture(sc); skyT.colorSpace = T.SRGBColorSpace;
  const domeM = new T.MeshBasicMaterial({map: skyT, side: T.BackSide, fog: false, depthWrite: false, transparent: true, opacity: 0});
  const dome = new T.Mesh(new T.SphereGeometry(190, 24, 12), domeM); dome.position.set(70, -20, -30); dome.renderOrder = -10; dome.frustumCulled = false; live.add(dome);
  const sunM = new T.MeshBasicMaterial({color: 0xfff6c8, fog: false, depthWrite: false, transparent: true, opacity: 0}), sun = new T.Mesh(new T.CircleGeometry(12, 24), sunM); sun.position.set(30, 70, -170); live.add(sun);
  // clouds: the painted sky of Saltwater Slam on a far plane
  const cl = await tex('art/sky-with-clouds.webp'); let cloudM = null, clouds = null;
  if (cl) { cloudM = new T.MeshBasicMaterial({map: cl, fog: false, depthWrite: false, transparent: true, opacity: 0}); clouds = new T.Mesh(new T.PlaneGeometry(340, 120), cloudM); clouds.position.set(78, 44, -120); clouds.renderOrder = -9; live.add(clouds); }

  /* the ground: ONE grid, 0.5 m, the sand, the dune and the pool cut out of it (cells inside the pool are left out; the pool walls close the hole) */
  if (sand) sand.repeat.set(1 / 5, 1 / 5);
  const S = 1.0, XG = TERRACE.x0, nx = Math.round((X1 - XG) / S), nz = Math.round((Z1 + 3 - Z0) / S), pos = new Float32Array((nx + 1) * (nz + 1) * 3), uv = new Float32Array((nx + 1) * (nz + 1) * 2), idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = XG + i * S, z = Z0 + j * S, k = j * (nx + 1) + i; pos.set([x, groundY(x, z), z], k * 3); uv.set([x, z], k * 2); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const cx = XG + (i + 0.5) * S, cz = Z0 + (j + 0.5) * S; if (cx > POOL.x0 && cx < POOL.x1 && cz > POOL.z0 && cz < POOL.z1) continue; const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.BufferAttribute(pos, 3)); gg.setAttribute('uv', new T.BufferAttribute(uv, 2)); gg.setIndex(idx); gg.computeVertexNormals();
  const ground = new T.Mesh(gg, lam({map: sand, color: 0xfff2d2, glow: 0.62})); ground.receiveShadow = high; ground.name = 'terrace-ground'; live.add(ground);

  await slice();
  /* the pool: tiled walls and floor, a turquoise water plane with moving light on it, a tile rim and a wooden deck round it */
  const tile = paint(256, 256, (c, w, h) => { c.fillStyle = '#e9f6fb'; c.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#bfe3f0' : '#d9f0f7'; c.fillRect(x * 32 + 2, y * 32 + 2, 28, 28); } }, [1, 1]);
  const ringTile = paint(256, 64, (c, w, h) => { c.fillStyle = '#f4fbfd'; c.fillRect(0, 0, w, h); c.fillStyle = '#35b7d6'; for (let x = 0; x < 8; x++) c.fillRect(x * 32 + 2, 26, 28, 12); c.strokeStyle = '#9fd3e3'; c.lineWidth = 3; for (let x = 0; x <= 8; x++) { c.beginPath(); c.moveTo(x * 32, 0); c.lineTo(x * 32, h); c.stroke(); } });
  const pw = POOL.x1 - POOL.x0, pd = POOL.z1 - POOL.z0, depth = POOL.depth, wallT = lam({map: tile, color: 0xbfe8f5, glow: 0.3, side: T.DoubleSide});
  const wall = (w, x, z, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w, depth), wallT.clone()); m.material.map = tile.clone(); m.material.map.repeat.set(w / 2, depth / 2); m.material.emissiveMap = m.material.map; m.position.set(x, -depth / 2, z); m.rotation.y = ry; live.add(m); };
  wall(pw, (POOL.x0 + POOL.x1) / 2, POOL.z0, 0); wall(pw, (POOL.x0 + POOL.x1) / 2, POOL.z1, Math.PI); wall(pd, POOL.x0, (POOL.z0 + POOL.z1) / 2, Math.PI / 2); wall(pd, POOL.x1, (POOL.z0 + POOL.z1) / 2, -Math.PI / 2);
  const floorM = lam({map: tile.clone(), color: 0x7fd0e6, glow: 0.25}); floorM.map.repeat.set(pw / 2, pd / 2); floorM.emissiveMap = floorM.map;
  const pf = new T.Mesh(new T.PlaneGeometry(pw, pd), floorM); pf.rotation.x = -Math.PI / 2; pf.position.set((POOL.x0 + POOL.x1) / 2, -depth, (POOL.z0 + POOL.z1) / 2); live.add(pf);
  // the water: a base plane and a moving caustic plane over it
  const wT = sea ? sea.clone() : null; if (wT) { wT.needsUpdate = true; wT.repeat.set(pw / 6, pd / 6); }
  const water = new T.Mesh(new T.PlaneGeometry(pw, pd), new T.MeshBasicMaterial({map: wT, color: 0x14a0cc, transparent: true, opacity: 0.88, fog: false, depthWrite: false}));
  water.rotation.x = -Math.PI / 2; water.position.set((POOL.x0 + POOL.x1) / 2, -0.2, (POOL.z0 + POOL.z1) / 2); water.renderOrder = 2; water.userData.keep = true; live.add(water);
  const cT = sea2 ? sea2.clone() : null; if (cT) { cT.needsUpdate = true; cT.repeat.set(pw / 3.2, pd / 3.2); }
  const spark = new T.Mesh(new T.PlaneGeometry(pw, pd), new T.MeshBasicMaterial({map: cT, color: 0xbff6ff, transparent: true, opacity: 0.28, blending: T.AdditiveBlending, fog: false, depthWrite: false}));
  spark.rotation.x = -Math.PI / 2; spark.position.set((POOL.x0 + POOL.x1) / 2, -0.19, (POOL.z0 + POOL.z1) / 2); spark.renderOrder = 3; spark.userData.keep = true; live.add(spark);
  // a flat ring on the ground round a rectangle hole (tile rim, wooden deck)
  const ringGeo = (o, hole, y, uvk) => { const sh = new T.Shape(); sh.moveTo(hole.x0 - o, hole.z0 - o); sh.lineTo(hole.x1 + o, hole.z0 - o); sh.lineTo(hole.x1 + o, hole.z1 + o); sh.lineTo(hole.x0 - o, hole.z1 + o); sh.closePath();
    const p = new T.Path(); p.moveTo(hole.x0, hole.z0); p.lineTo(hole.x0, hole.z1); p.lineTo(hole.x1, hole.z1); p.lineTo(hole.x1, hole.z0); p.closePath(); sh.holes.push(p);
    const gm = new T.ShapeGeometry(sh), P = gm.attributes.position, U = gm.attributes.uv; for (let i = 0; i < P.count; i++) { U.setXY(i, P.getX(i) * uvk, P.getY(i) * uvk); P.setXYZ(i, P.getX(i), y, P.getY(i)); } return gm; };   // shape x,y -> world x,z
  const deckT = paint(256, 256, (c, w, h) => { const cols = ['#c79a63', '#b98a55', '#d2a56c', '#bf9059']; for (let i = 0; i < 8; i++) { c.fillStyle = cols[i % 4]; c.fillRect(0, i * 32, w, 30); c.fillStyle = '#7a5530'; c.fillRect(0, i * 32 + 30, w, 2); for (let k = 0; k < 3; k++) { c.fillStyle = '#00000014'; c.fillRect(((i * 97 + k * 83) % 240), i * 32 + 3, 2, 24); } } });
  deckT.repeat.set(1, 1);
  const deck = new T.Mesh(ringGeo(2.4, POOL, 0.035, 1 / 8), lam({map: deckT, glow: 0.5, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2})); deckT.repeat.set(1, 1); live.add(deck);
  const rim = new T.Mesh(ringGeo(0.45, POOL, 0.05, 1 / 2), lam({map: ringTile, glow: 0.55, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3})); live.add(rim);   // the tile rim: a flat ring, its stripe painted in the picture
  // a deck of planks south of the pool for the towels (the upright picture's lower third)
  { const d2 = new T.Mesh(new T.PlaneGeometry(26, 9), lam({map: deckT.clone(), glow: 0.5, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2})); d2.material.map.repeat.set(3.4, 1.2); d2.material.emissiveMap = d2.material.map; d2.rotation.x = -Math.PI / 2; d2.position.set((POOL.x0 + POOL.x1) / 2, 0.04, POOL.z1 + 2.4 + 4.5); live.add(d2); }
  // the ring at the foot of the ladder where you stand to ride
  const padT = paint(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); const r = c.createRadialGradient(128, 128, 20, 128, 128, 124); r.addColorStop(0, 'rgba(255,214,90,0.55)'); r.addColorStop(0.7, 'rgba(255,214,90,0.25)'); r.addColorStop(1, 'rgba(255,214,90,0)'); c.fillStyle = r; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#fff6c8'; c.lineWidth = 8; c.beginPath(); c.arc(128, 128, 84, 0, 7); c.stroke(); c.strokeStyle = '#e8503a'; c.lineWidth = 8; c.beginPath(); c.arc(128, 128, 66, 0, 7); c.stroke(); });
  const pad = new T.Mesh(new T.PlaneGeometry(3.2, 3.2), new T.MeshBasicMaterial({map: padT, transparent: true, depthWrite: false, fog: false})); pad.rotation.x = -Math.PI / 2; pad.position.set(RIDE_SPOT.x, 0.06, RIDE_SPOT.z); pad.renderOrder = 4; live.add(pad);
  // the spray where the chute ends in the pool: a soft white glow on the water
  const mist = paint(128, 128, (c) => { const r = c.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,0.9)'); r.addColorStop(0.5, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 128, 128); });
  const splash = new T.Mesh(new T.PlaneGeometry(5, 3.2), new T.MeshBasicMaterial({map: mist, transparent: true, opacity: 0.8, depthWrite: false, fog: false})); splash.rotation.x = -Math.PI / 2; splash.position.set(slideAt(0.49, 0, -0.08).x, -0.17, slideAt(0.49, 0, -0.08).z + 0.7); splash.renderOrder = 4; splash.userData.keep = true; live.add(splash);
  // a few drops thrown up where the chute meets the water: soft white points (one draw), each rising and falling in turn
  const dropN = 9, dropP = new Float32Array(dropN * 3), dropG = new T.BufferGeometry(); dropG.setAttribute('position', new T.BufferAttribute(dropP, 3));
  const drops = new T.Points(dropG, new T.PointsMaterial({map: mist, size: 0.34, transparent: true, depthWrite: false, fog: false, opacity: 0.9, sizeAttenuation: true})); drops.frustumCulled = false; drops.renderOrder = 5; drops.userData.keep = true; live.add(drops);
  const dropAt = slideAt(0.49, 0, -0.08);
  // the threshold: a wooden step across the hall's open end, the carpet's edge under it, and the end of the back wall finished with a pillar (hall style) on each side
  const run = new T.Mesh(new T.PlaneGeometry(13, 11.4), lam({map: deckT.clone(), glow: 0.5, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4})); run.material.map.repeat.set(3, 2.4); run.material.emissiveMap = run.material.map;   // the deck runs straight from the hall's carpet to the pool deck: planks along the walk
  run.rotation.x = -Math.PI / 2; run.position.set(TERRACE.x0 + 1.5, 0.045, 0.8); live.add(run);
  // a narrow brass-and-wood strip along the deck's edge where it meets the carpet (flat, painted)
  { const stripT = paint(256, 32, (c, w, h) => { c.fillStyle = '#6b4a2a'; c.fillRect(0, 0, w, h); c.fillStyle = '#d8b25a'; c.fillRect(0, 10, w, 12); c.fillStyle = '#f3dd8e'; c.fillRect(0, 13, w, 3); });
    const x0 = TERRACE.x0 + 1.5 - 6.5, z0 = 0.8 - 5.7, z1 = 0.8 + 5.7;
    for (const [w, d, x, z] of [[0.4, z1 - z0 + 0.4, x0 - 0.2, 0.8], [TERRACE.x0 - x0, 0.4, (TERRACE.x0 + x0) / 2, z0 - 0.2], [TERRACE.x0 - x0, 0.4, (TERRACE.x0 + x0) / 2, z1 + 0.2]]) { const m = new T.Mesh(new T.PlaneGeometry(w, d), lam({map: stripT, glow: 0.5, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5})); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.06, z); live.add(m); } }
  loadOnce(new URL('./decor/zone-divider-pillar.glb', import.meta.url).href).then((got) => live.add(stand(got.scene, 6, TERRACE.x0 - 0.4, -7.6, 0))).catch(() => {});
  // float rings in the pool: torus rings are allowed (flat on the water), two coloured, one white
  const rings = [[0xf2523d, 53.5, 7.5], [0xffffff, 61.2, 9.2], [0xffc93d, 56.2, 9.6]].map(([col, x, z], i) => { const r = new T.Mesh(new T.TorusGeometry(0.62, 0.2, 10, 24), new T.MeshLambertMaterial({color: col, emissive: col, emissiveIntensity: 0.25, fog: false})); r.rotation.x = Math.PI / 2; r.position.set(x, -0.12, z); r.userData = {x, z, k: i}; live.add(r); return r; });

  await slice();
  /* the sea behind the stands: bobbing cubes, the first row white foam (as the party menu) */
  const cell = 2.2, cols = 64, rows = 10, seaMesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({map: sea, fog: false, emissive: 0x2a6f80, emissiveIntensity: 0.35}), cols * rows), wd = [], cc = new T.Color(), pal = [0x37bfd2, 0x2aa9c6, 0x46cad8, 0x1f9cbd, 0x3ab4cf, 0x5fd2de];
  seaMesh.frustumCulled = false; let kk = 7;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { kk = kk * 16807 % 2147483647; wd.push({x: X0 + i * cell, z: Z0 + 0.6 - j * cell, k: kk / 2147483647 * 6, h: groundY(X0 + i * cell, Z0 + 0.6 - j * cell) > 0.0005 || Z0 + 0.6 - j * cell > Z0 - 4.8}); seaMesh.setColorAt(j * cols + i, cc.set(j === 0 ? 0xf2fffb : j === 1 ? 0xb8f0ee : pal[(i * 7 + j * 3) % 6])); }
  live.add(seaMesh);
  const eastMesh = new T.InstancedMesh(seaMesh.geometry, seaMesh.material, 6 * 24), ed = []; eastMesh.frustumCulled = false;
  for (let j = 0; j < 6; j++) for (let i = 0; i < 24; i++) { kk = kk * 16807 % 2147483647; ed.push({x: TERRACE.x1 + 1.2 + j * cell, z: Z0 + 1 + i * cell, k: kk / 2147483647 * 6, h: Z0 + 1 + i * cell > 22}); eastMesh.setColorAt(j * 24 + i, cc.set(j === 0 ? 0xf2fffb : j === 1 ? 0xb8f0ee : pal[(i * 5 + j) % 6])); }
  live.add(eastMesh);
  // flat far sea under and behind the east cubes: without it a black gap showed past the last cube
  const farSea = new T.Mesh(new T.PlaneGeometry(160, 260), new T.MeshBasicMaterial({color: 0x2fa0b8, fog: false, toneMapped: false})); farSea.rotation.x = -Math.PI / 2; farSea.position.set(TERRACE.x1 + 81, -1.7, 20); live.add(farSea);

  await slice();
  /* models: the stands and the cheering crowd of the party menu, palms, parasols, lamp posts, gulls */
  const load = (u) => loadOnce(u);
  const meshOf = (src) => { if (!src) return null; let m = null; src.scene.updateMatrixWorld(true); src.scene.traverse((o) => { if (o.isMesh && !m) m = o; }); if (!m) return null; const geo = m.geometry.clone(); geo.applyMatrix4(m.matrixWorld); geo.computeBoundingBox(); const b = geo.boundingBox; geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); const h = b.max.y - b.min.y; return {geo, material: m.material, h}; };
  let slideObj = null; const [palmG, parG, lampG, gullG] = await Promise.all(['palm-tree', 'parasol', 'boardwalk-lamp-post', 'seagull'].map((n) => load(VOL('models/' + n + '.glb')).catch(() => null)));
  const palm = meshOf(palmG), par = meshOf(parG);
  const lods = [], crowdMeshes = []; let standGroup = null;   // seen from the hall (mix < 0.9) the far beach is drawn thin: one palm, one parasol, a quarter of the crowd (RJ 12-29: under 400k triangles)
  const inst = (m, list, name) => { if (!m) return; const im = new T.InstancedMesh(m.geo, new T.MeshLambertMaterial({map: m.material.map, color: m.material.color, fog: false, emissive: 0xffffff, emissiveMap: m.material.map, emissiveIntensity: 0.32, alphaTest: m.material.alphaTest || 0, side: m.material.side}), list.length), o = new T.Object3D();
    list.forEach(([x, z, hh, ry, y0 = 0, tilt = 0], i) => { o.position.set(x, y0 + groundY(x, z), z); o.rotation.set(0, ry, tilt); o.scale.setScalar(hh / m.h); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.frustumCulled = false; im.name = name; live.add(im); lods.push({im, n: list.length, low: name === 'palms' ? 1 : 0}); };
  inst(palm, [[42.5, -6.4, 7.2, 0.4], [59.6, 2.4, 4.0, 2.3], [80.5, 14, 7.4, 1.0]], 'palms');
  inst(par, [[47.5, -4.6, 2.9, 0.3], [67.5, -4.6, 2.9, 2.1], [79.8, 12.5, 2.9, 2.2]], 'parasols');
  await slice();
  // the stands behind the pool with their crowd (the party menu's block, its own floor, sea and sign taken out as the Party Room does)
  try {
    const beach = await dressBeach({T, slice, live: (fn) => ticks.push(fn), add: (o) => { o.position.set(57.5, 0.9, -7.2); live.add(o); }, load: (u) => loadOnce(u), light: false});
    for (const o of [...beach.group.children]) { const gm = o.geometry, pr = gm && gm.parameters;
      if ((gm && gm.type === 'PlaneGeometry' && pr && (pr.width === 22 || pr.width === 3.2)) || (o.isInstancedMesh && gm.type === 'BoxGeometry' && o.count === 42) || (Math.abs(o.position.x) < 0.1 && Math.abs(o.position.z + 4.25) < 0.1) || (Math.abs(o.position.x - 6.5) < 0.1 && Math.abs(o.position.z - 3.45) < 0.1)) beach.group.remove(o); }
    standGroup = beach.group; beach.cheer(1e6); beach.group.traverse((o) => { if (o.isInstancedMesh && (o.geometry.getAttribute('aHue') || (o.geometry.type === 'BufferGeometry' && o.count > 20))) { crowdMeshes.push({im: o, full: o.count}); o.count = Math.floor(o.count * (high ? 0.3 : 0.2)); lods.push({im: o, n: o.count, low: Math.floor(o.count * 0.1)}); } });
  } catch (e) { console.error('terrace: the stands did not load', e); }
  await slice();
  let gateTop = 5.4;
  const meshOf0 = (src) => { let m = null; src.scene.updateMatrixWorld(true); src.scene.traverse((o) => { if (o.isMesh && !m) m = o; }); if (m) { const g = m.geometry.clone(); for (const k of ['position', 'normal']) { const at = g.attributes[k]; if (!at) continue; const f = new Float32Array(at.count * 3); for (let i = 0; i < at.count; i++) { f[i * 3] = at.getX(i); f[i * 3 + 1] = at.getY(i); f[i * 3 + 2] = at.getZ(i); } g.setAttribute(k, new T.BufferAttribute(f, 3)); } m.geometry = g.applyMatrix4(m.matrixWorld); } return m; };   // (a quantized model's Int16 positions are read out as floats first)
  const lampAt = (x, z, h, ry) => { if (!lampG) return null; const o = stand(lampG.scene, h, x, z, ry); live.add(o); return o; };
  // the gate (RJ 12-29 r2: the doorway was a cut edge): two thick wooden posts at the wall ends and a beam across, made of the volley net's own wooden posts (net-and-posts.glb split by triangles: the post with its cap, and its plain wood stretched to the beam). The sign stands on the beam, straight to the camera
  try {
    const npG = await load(VOL('models/net-and-posts.glb')), src = meshOf0(npG);
    if (src) {
      const g0 = src.geometry.clone(); g0.computeBoundingBox(); { const q = g0.boundingBox, kk = 4 / (q.max.y - q.min.y); g0.translate(-(q.min.x + q.max.x) / 2, -q.min.y, -(q.min.z + q.max.z) / 2); g0.scale(kk, kk, kk); }   // the model at 4 m high, centred
      const P = g0.attributes.position, I = g0.index, nT = (I ? I.count : P.count) / 3, vi = (t, k) => I ? I.getX(t * 3 + k) : t * 3 + k;
      const cut = (pick) => { const keep = []; for (let t = 0; t < nT; t++) { let cx = 0, cy = 0, cz = 0; for (let k = 0; k < 3; k++) { const v = vi(t, k); cx += P.getX(v); cy += P.getY(v); cz += P.getZ(v); } if (pick(cx / 3, cy / 3, cz / 3)) keep.push(t); }
        const pos = [], uv = [], nor = [], U = g0.attributes.uv, N = g0.attributes.normal; for (const t of keep) for (let k = 0; k < 3; k++) { const v = vi(t, k); pos.push(P.getX(v), P.getY(v), P.getZ(v)); if (U) uv.push(U.getX(v), U.getY(v)); if (N) nor.push(N.getX(v), N.getY(v), N.getZ(v)); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); if (uv.length) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); if (nor.length) g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals(); return g; };
      const post = cut((x, y, z) => z > 1.3 && y < 2.3), wood = cut((x, y, z) => z > 1.3 && y < 2.9);   // plain wood only: no painted cap
      post.computeBoundingBox(); const pb = post.boundingBox; post.translate(-(pb.min.x + pb.max.x) / 2, -pb.min.y, -(pb.min.z + pb.max.z) / 2); post.scale(1, 2.9 / (pb.max.y - pb.min.y), 1);   // the painted yellow band sits near the top of the model's post: cut below it, stretch the plain wood back to the 2.9 high post (no cap, RJ 12-30)
      wood.computeBoundingBox(); const wb = wood.boundingBox; wood.translate(-(wb.min.x + wb.max.x) / 2, -(wb.min.y + wb.max.y) / 2, -(wb.min.z + wb.max.z) / 2); wood.rotateX(Math.PI / 2);   // lies along z
      const mat = new T.MeshLambertMaterial({map: src.material.map, color: src.material.color, fog: false, emissive: 0xffffff, emissiveMap: src.material.map, emissiveIntensity: 0.32});
      const K = 1.95, GX = TERRACE.x0 + 0.5, ZN = -5.3, ZS = 6.7, TOPY = 2.9 * K;
      for (const z of [ZN]) {   // only the north post (the one at the wall end): a south one would stand between camera and player
        const m = new T.Mesh(post, mat); m.scale.setScalar(K); m.position.set(GX, 0, z); live.add(m); }
      const len = ZS - ZN + 0.3, bm = new T.Mesh(wood, mat); bm.scale.set(K * 0.4, K * 0.25, len / (wb.max.y - wb.min.y)); bm.position.set(GX, TOPY - 0.4, (ZN + ZS) / 2); live.add(bm);
      gateTop = TOPY;
    }
  } catch (e) { console.error('terrace: the gate did not build', e); }
  await slice();
  const board = (text, sub, w, h, x, y, z, ry = 0) => { const cv = canvas(1024, Math.round(1024 * h / w), (c, cw, ch) => { c.fillStyle = '#d9b27a'; c.fillRect(0, 0, cw, ch); for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#cfa56c' : '#e0bb86'; c.fillRect(0, i * ch / 6, cw, ch / 6 - 3); }
      c.strokeStyle = '#6a4524'; c.lineWidth = 14; c.strokeRect(7, 7, cw - 14, ch - 14); c.fillStyle = '#3a2410'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${sub ? ch * 0.5 : ch * 0.62}px "Space Grotesk", system-ui, sans-serif`; c.fillText(text, cw / 2, sub ? ch * 0.38 : ch / 2, cw - 70);
      if (sub) { c.font = `800 ${ch * 0.2}px "Space Grotesk", system-ui, sans-serif`; c.fillText(sub, cw / 2, ch * 0.78, cw - 70); } });
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({map: t, fog: false})); m.position.set(x, y, z); m.rotation.y = ry; live.add(m); return m; };
  board('BEACH TERRACE', 'POOL  ·  SLIDE  ·  BEACH GAMES', 6.6, 1.45, TERRACE.x0 + 0.5, gateTop - 2.0, -0.3, 0);   // hangs under the gate's beam, straight to the camera
  // the slide: party/shared/models/slide.glb at three people high; its chute ends over the pool
  loadOnce(new URL('../party/shared/models/' + (high ? '' : 'lo/') + 'slide.glb', import.meta.url).href).then((got) => { const o = stand(got.scene, SLIDE_M.H * SLIDE_M.k, SLIDE_M.x, SLIDE_M.z, SLIDE_M.yaw); live.add(o); slideObj = o; }).catch((e) => console.error('terrace: slide.glb did not load', e));
  const put2 = (url, h, x, z, yaw) => loadOnce(new URL(url, import.meta.url).href).then((got) => live.add(stand(got.scene, h, x, z, yaw))).catch((e) => console.error('terrace: ' + url, e));
  // towels: flat painted cloths on the deck and sand
  const towelT = (a, b) => paint(64, 128, (c, w, h) => { c.fillStyle = a; c.fillRect(0, 0, w, h); c.fillStyle = b; for (let i = 1; i < 6; i++) c.fillRect(0, i * 21 - 4, w, 8); });
  [[50.6, 15.3, '#e8503a', '#fff6e0', 0.3], [55.4, 16.8, '#2f9bff', '#fff6e0', -0.2], [60.2, 15.6, '#ffd23a', '#e8503a', 0.1], [64.8, 17.3, '#ff9ad0', '#fff6e0', -0.1], [53.0, 18.8, '#3ddc84', '#fff6e0', 0.4]].forEach(([x, z, a, b2, r]) => { const t = new T.Mesh(new T.PlaneGeometry(1.0, 2.0), new T.MeshLambertMaterial({map: towelT(a, b2), fog: false, emissive: 0xffffff, emissiveIntensity: 0.3})); t.material.emissiveMap = t.material.map; t.rotation.set(-Math.PI / 2, 0, r); t.position.set(x, 0.07, z); t.renderOrder = 6; t.material.polygonOffset = true; t.material.polygonOffsetFactor = -6; t.material.polygonOffsetUnits = -6; live.add(t); });

  await slice();
  /* gulls over the sand: the volley gull, slow circles */
  await mergeStaticAsync(T, live, [live], slice); await slice();
  const gulls = [];
  if (gullG) for (let i = 0; i < 3; i++) { const o = stand(gullG.scene, 0.9, 0, 0, 0); o.userData = {cx: 52 + i * 17, cz: 4 + i * 3, r: 7 + i * 3, y: 8 + i * 1.3, k: i * 2.1}; live.add(o); gulls.push(o); }
  // the stands and the full cheering crowd as ONE flat picture (RJ 12-29: the thin crowd lost the party): rendered once from the real crowd, then the real thing is hidden
  const bake = async () => { try {
    const r = V.composer && V.composer.renderer; if (!standGroup || !r || !crowdMeshes.length) return;
    // the shaders of the picture's own scene (its own lights) are linked first by the driver in parallel, from a copy that shares the materials: the render below then finds them ready (it stalled the page for ~1 s at x4)
    { const pre = new T.Scene(); pre.add(new T.HemisphereLight(0xffffff, 0xd8c8a0, 2.6), new T.DirectionalLight(0xffffff, 1.6), standGroup.clone()); if (r.compileAsync) await r.compileAsync(pre, V.camera); }
    for (const c of crowdMeshes) c.im.count = c.full; for (const l of lods) if (l.im.userData.crowd !== 0) { /* counts come back in setMix */ }
    ticks.forEach((f) => f(2, 0.03)); live.updateWorldMatrix(true, true);
    const tmp = new T.Scene(), par = standGroup.parent, hemi = new T.HemisphereLight(0xffffff, 0xd8c8a0, 2.6), dl = new T.DirectionalLight(0xffffff, 1.6); dl.position.set(20, 40, 60); tmp.add(hemi, dl);
    const wm = standGroup.matrixWorld.clone(); const sg = standGroup.clone(); tmp.add(sg); sg.matrix.copy(wm); sg.matrixAutoUpdate = false; sg.updateMatrixWorld(true);   // a copy that shares geometry and materials: the real stands stay in the hall until the picture is whole
    const box = new T.Box3().setFromObject(sg), ctr = box.getCenter(new T.Vector3()), dir = new T.Vector3(0, Math.sin(0.5), Math.cos(0.5)), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
    cam.position.copy(ctr).addScaledVector(dir, 120); cam.lookAt(ctr); cam.updateMatrixWorld(true);
    const inv = cam.matrixWorldInverse, lo = new T.Vector3(1e9, 1e9, 1e9), hi = new T.Vector3(-1e9, -1e9, -1e9), q = new T.Vector3();
    for (let i = 0; i < 8; i++) { q.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(inv); lo.min(q); hi.max(q); }
    const w = hi.x - lo.x, h = hi.y - lo.y; cam.left = lo.x; cam.right = hi.x; cam.top = hi.y; cam.bottom = lo.y; cam.updateProjectionMatrix();
    const W = 2048, H = Math.max(64, Math.round(W * h / w)), rt = new T.WebGLRenderTarget(W, H, {samples: 4});
    const oc = new T.Color(), oa = r.getClearAlpha(), ort = r.getRenderTarget(); r.getClearColor(oc); r.setClearColor(0x000000, 0); for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) { await slice(); r.setClearColor(0x000000, 0); r.setRenderTarget(rt); rt.scissorTest = true; rt.scissor.set(tx * W / 2, ty * H / 2, W / 2, H / 2); rt.viewport.set(0, 0, W, H); r.clear(); r.render(tmp, cam); rt.scissorTest = false; r.setRenderTarget(ort); r.setClearColor(oc, oa); }   // four tiles, a frame between: one 2048 picture in one go held the page for ~1 s at x4
    rt.scissorTest = false; r.setRenderTarget(ort); r.setClearColor(oc, oa);
    standGroup.visible = false;
    const quad = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({map: rt.texture, transparent: true, alphaTest: 0.04, fog: false, toneMapped: false}));
    const mid = new T.Vector3((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, (lo.z + hi.z) / 2).applyMatrix4(cam.matrixWorld); quad.position.copy(live.worldToLocal(mid.clone())); quad.quaternion.copy(cam.quaternion); live.add(quad); crowdQuad = quad;
    for (const c of crowdMeshes) c.im.count = 0;
  } catch (e) { console.error('terrace: the crowd picture did not bake', e); } };
  let crowdQuad = null; setTimeout(bake, 1800); whole = true; live.visible = true;   // whole now (hall.hideTerrace hides it again where the beach is not seen)
  const mixables = [[domeM, 1], [sunM, 1], [cloudM && cloudM, 0.9]].filter((q) => q[0]);
  let last = 0, fr = 0, south = false, lastK = 1;
  return {
    live, ground,
    setSouth(b) { south = b; this.setMix(lastK); },   // standing south of the pool the beach is far: its palms, parasols and crowd are drawn thin
    setMix(k) { lastK = k; const far = k < 0.9 || south; for (const l of lods) l.im.count = far ? l.low : l.n; for (const [m, o] of mixables) m.opacity = k * o; dome.visible = sun.visible = k > 0.01; },
    tick(t) { const dt = Math.min(0.1, t - last); last = t; fr++;
      if (dome.visible) { const cp = group.worldToLocal(V.camera.position.clone()); dome.position.set(cp.x, -20, cp.z - 20); sun.position.set(cp.x - 30, 70, -170); if (clouds) clouds.position.set(cp.x + 10, 44, -120); }
      wT && (wT.offset.set(t * 0.012, t * 0.008)); cT && (cT.offset.set(-t * 0.02, t * 0.014));
      rings.forEach((r) => { r.position.y = -0.1 + Math.sin(t * 1.6 + r.userData.k * 2) * 0.03; r.rotation.z = Math.sin(t * 0.7 + r.userData.k) * 0.05; });
      for (let i = 0; i < dropN; i++) { const ph = ((t * 0.9 + i / dropN) % 1), a = i * 2.4; dropP[i * 3] = dropAt.x + Math.cos(a) * (0.3 + ph * 0.7); dropP[i * 3 + 1] = -0.15 + Math.sin(ph * Math.PI) * (0.5 + (i % 3) * 0.2); dropP[i * 3 + 2] = dropAt.z + 0.7 + Math.sin(a) * (0.3 + ph * 0.7); } dropG.attributes.position.needsUpdate = true;
      splash.material.opacity = 0.55 + Math.sin(t * 5) * 0.2; splash.scale.setScalar(1 + Math.sin(t * 3.5) * 0.06);
      gulls.forEach((o) => { const u = o.userData, a = t * 0.35 + u.k; o.position.set(u.cx + Math.cos(a) * u.r, u.y + Math.sin(t * 0.9 + u.k) * 0.5, u.cz + Math.sin(a) * u.r * 0.7); o.rotation.y = -a; });
      if (fr % 3 === 0) { const dm = new T.Object3D(); wd.forEach((q, i) => { dm.position.set(q.x, -0.75 + Math.sin(t * 1.5 + q.k + q.z * 0.3) * 0.2, q.z); dm.scale.set(q.h ? 0 : cell, q.h ? 0 : 1.4, q.h ? 0 : cell); dm.updateMatrix(); seaMesh.setMatrixAt(i, dm.matrix); }); seaMesh.instanceMatrix.needsUpdate = true;
        ed.forEach((q, i) => { dm.position.set(q.x, -0.75 + Math.sin(t * 1.5 + q.k + q.x * 0.3) * 0.2, q.z); dm.scale.set(q.h ? 0 : cell, q.h ? 0 : 1.4, q.h ? 0 : cell); dm.updateMatrix(); eastMesh.setMatrixAt(i, dm.matrix); }); eastMesh.instanceMatrix.needsUpdate = true; ticks.forEach((f) => f(t, dt * 3)); }
    },
  };
}
