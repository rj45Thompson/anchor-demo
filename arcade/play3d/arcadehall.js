// The arcade the play3d machines stand in: a polished floor that mirrors, rows of lit machines going back into the haze, ceiling neon, signs,
// a few people playing. One block for the claw, hoops, skee and whack. The machine of the game stands at 0,0,0 and looks towards +z.
//   const HALL = await inHall(scene, cab);   then every frame   HALL?.tick(now)
// Cheap: every kind of machine is one InstancedMesh, the mirror is the same instances upside down under a see-through floor. No extra lights, no extra render pass.
import {T, model, loader} from './common.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const tex = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
const HAZE = 0x241046, PINK = 0xff3f9e, CYAN = 0x38d8ff, GOLD = 0xffb648;
// kind, height, places [x, z, turn]
const ROWS = [   // real models in the two rows you can see well (hall-* are light copies, 4k triangles); only the ones marked 1 are mirrored. The first of each stands close, so upright you see a slice of its screen beside the game
  ['hall-retro', 1.75, [[-1.1, -1.1, .12, 1], [2.1, -2.5, -.15, 1], [-3.1, -5.0, .1], [1.0, -5.2, 0], [3.9, -4.9, -.3], [-.6, -5.3, 0], [-3.15, -2.2, .35]]],
  ['hall-neon', 1.8, [[1.1, -1.15, -.12, 1], [-2.1, -2.45, .15, 1], [3.1, -2.3, -.35], [-2.1, -5.2, .05], [2.2, -5.1, -.1]]],
];
// the people: file, height, place [x, z], where they look (0 = at you), the way they stand, what they do now and then. All different; bodies and movements come from arcade/tests/folk-build.mjs
const FOLK = [['dez', 1.74, -2.0, -1.62, .7, 'idle', ['cheer2', 'nod', 'cheer']], ['wren', 1.5, 2.04, -1.7, -.75, 'idle2', ['wave', 'cheer', 'nod']], ['nana', 1.42, -3.2, -3.95, .95, 'idle2', ['nod', 'wave']], ['drums', 1.84, -1.2, -4.0, -.35, 'idle', ['nod', 'cheer2']], ['bass', 1.68, 1.05, -4.3, 2.75, 'idle2', ['cheer2', 'cheer']], ['prof', 1.52, 2.95, -4.05, -.3, 'idle', ['wave', 'cheer', 'nod']]];
const person = (n) => loader.loadAsync(new URL('./models/folk/' + n + '.glb', import.meta.url).href);
const M = new T.Matrix4(), O = new T.Object3D();
export async function hall(scene, {reflect = [], floorY = 0, ready = () => document.body.classList.contains('ready')} = {}) {
  const root = new T.Group(), mir = new T.Group(); root.position.y = mir.position.y = floorY; mir.scale.y = -1; scene.add(root, mir);
  const bg = new T.Color(HAZE).multiplyScalar(0.55); scene.background = bg; scene.fog = new T.Fog(HAZE, 3.4, 13.5);
  const [ms, bodies, moves] = await Promise.all([Promise.all(ROWS.map(([n, h]) => model(n, h, {h: true}))), Promise.all(FOLK.map((f) => person(f[0]))), person('moves')]);
  const glowT = tex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 1, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.35, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const lit = (c, o = 1) => new T.MeshBasicMaterial({color: c, toneMapped: false, transparent: o < 1, opacity: o, fog: true}), add = (c, o) => new T.MeshBasicMaterial({map: glowT, color: c, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending, fog: false, side: T.DoubleSide});
  const dims = [], dimmed = (m) => (dims.push({m, c: m.color.clone(), e: m.emissiveIntensity}), m); let dimAt = 1, dimTo = 1;   // everything the neighbours are made of: HALL.dim(0..1) turns it down
  const both0 = (m) => { root.add(m); const k = m.clone(); k.frustumCulled = false; mir.add(k); };
  const place = (src, spots, glow, dark, hook) => { const near = spots.filter((p) => p[3]).length || (glow ? 0 : spots.length);
    const out = []; src.updateMatrixWorld(true); src.traverse((n) => { if (!n.isMesh) return;
    const m = n.material.clone(); m.color.multiplyScalar(dark); if (glow) { m.emissiveMap = m.map; m.emissive = new T.Color(0xffffff); m.emissiveIntensity = glow; } m.envMapIntensity = 0.3; m.roughness = 1; m.roughnessMap = null; m.metalness = 0; m.metalnessMap = null;
    if (hook) hook(m, n.geometry); dimmed(m);
    const a = new T.InstancedMesh(n.geometry, m, spots.length), b = new T.InstancedMesh(n.geometry, m, Math.max(1, near)); b.visible = near > 0; a.frustumCulled = b.frustumCulled = false; a.castShadow = b.castShadow = false; b.instanceMatrix = a.instanceMatrix; b.count = near; root.add(a); mir.add(b); out.push({a, local: n.matrixWorld.clone()}); });
    const set = (i, x, y, z, ry, rz = 0) => { O.position.set(x, y, z); O.rotation.set(0, ry, rz); O.scale.set(1, 1, 1); O.updateMatrix(); for (const {a, local} of out) { a.setMatrixAt(i, M.multiplyMatrices(O.matrix, local)); a.instanceMatrix.needsUpdate = true; } };
    spots.forEach(([x, z, r], i) => set(i, x, 0, z, r)); return set; };
  ms.forEach((m, i) => place(m, ROWS[i][2], 0.7, 0.62));
  // the rows far back in the haze: dark bodies with a lit screen and a lit top
  const far = []; for (const [z, n, sp] of [[-7.4, 17, .82], [-8.8, 21, .86]]) for (let i = 0; i < n; i++) far.push([(i - (n - 1) / 2) * sp + Math.sin(i * 7) * .06, z]);
  const face = tex(256, 512, (x) => { x.fillStyle = '#150a28'; x.fillRect(0, 0, 256, 512); x.fillStyle = '#fff'; x.fillRect(22, 26, 212, 60); x.fillStyle = '#c9b8ff'; x.fillRect(34, 128, 188, 140); x.fillStyle = '#6b4fd0'; for (let k = 0; k < 9; k++) x.fillRect(44 + (k * 53) % 150, 142 + (k * 37) % 108, 22, 12); x.fillStyle = '#3a2560'; x.fillRect(16, 292, 224, 40); x.fillStyle = '#fff'; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(56 + k * 34, 312, 8, 0, 7); x.fill(); } });
  const body = new T.MeshBasicMaterial({color: 0x0c0618}), fm = new T.InstancedMesh(new T.BoxGeometry(.68, 1.75, .7), [body, body, body, body, new T.MeshBasicMaterial({map: face, toneMapped: false}), body], far.length), tint = [PINK, CYAN, GOLD, 0x9a6bff, 0x59ffa8].map((c) => new T.Color(c));
  far.forEach(([x, z], i) => { O.position.set(x, .875, z); O.rotation.set(0, 0, 0); O.scale.set(1, 1, 1); O.updateMatrix(); fm.setMatrixAt(i, O.matrix); fm.setColorAt(i, tint[(i * 3 + (i >> 2)) % 5]); }); fm.frustumCulled = false; both0(fm);
  // a gallery over the hall: a second floor with its own lit row, a rail and a neon edge. Upright this is what you see above the machine
  { const G = 23, gf = new T.InstancedMesh(new T.BoxGeometry(.66, 1.3, .6), [body, body, body, body, new T.MeshBasicMaterial({map: face, toneMapped: false, fog: false}), body], G); for (let i = 0; i < G; i++) { O.position.set((i - (G - 1) / 2) * .8, 2.86, -6.5); O.rotation.set(0, 0, 0); O.scale.set(1, 1, 1); O.updateMatrix(); gf.setMatrixAt(i, O.matrix); gf.setColorAt(i, tint[(i * 2 + 1) % 5].clone().multiplyScalar(.62)); } gf.frustumCulled = false; root.add(gf);
    const slab = new T.Mesh(new T.BoxGeometry(22, .16, 1.5), new T.MeshBasicMaterial({color: 0x1a0c36})); slab.position.set(0, 2.12, -6.35); root.add(slab); for (const [y, h, c] of [[2.12, .05, PINK], [2.46, .025, CYAN]]) { const e = new T.Mesh(new T.BoxGeometry(22, h, .03), new T.MeshBasicMaterial({color: c, toneMapped: false, fog: false})); e.position.set(0, y, -5.58); root.add(e); } const gw = new T.Mesh(new T.PlaneGeometry(16, 1.1), add(PINK, .35)); gw.position.set(0, 2.12, -5.5); root.add(gw); }
  // lit screens and tops on the real machines: the place is read off the model with a ray, front centre
  const ray = new T.Raycaster(), D = new T.Vector3(0, 0, -1), at = (m, y) => { ray.set(new T.Vector3(0, y, 3), D); return ray.intersectObject(m, true)[0]?.point; };
  const shot = tex(256, 192, (x) => { x.fillStyle = '#2c2c3a'; x.fillRect(0, 0, 256, 192); x.fillStyle = '#fff'; for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) if ((r * 5 + c * 3) % 7) { x.fillRect(26 + c * 26, 26 + r * 20, 16, 10); } x.fillRect(112, 158, 34, 10); x.fillRect(124, 148, 10, 10); x.fillRect(127, 116, 4, 18); x.font = '700 16px Impact'; x.fillText('1UP 0420', 14, 17); x.fillText('HI 9000', 180, 17); });
  const TOPS = ['STAR HOP', 'GEM RUN', 'MOON BUS', 'TURBO TUT', 'PIXEL PUP', 'LAVA LEAP', 'NITRO', 'MOLE ST.', 'BIG FIN', 'ROBO DOJO', 'KITE WAR', 'DUCK DASH']   /* each once */, AR = 12, atlas = tex(256, 72 * AR, (x) => { x.font = '700 54px Impact,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; TOPS.forEach((w, k) => { x.fillStyle = '#fff'; x.fillRect(0, k * 72, 256, 72); x.fillStyle = '#1a0b30'; x.fillText(w, 128, k * 72 + 39, 236); }); });
  // all screens in one mesh, all their glows in one, all names in one (and the same three for the mirror): 6 draw calls, not 48
  const parts = [[], [], []]; let q = 0;
  ms.slice(0, 2).forEach((m, i) => { m.updateMatrixWorld(true); const h = ROWS[i][1], a = at(m, h * .655), b = at(m, h * .775), c = at(m, h * .945); ROWS[i][2].forEach(([x, z, ry, near]) => { const G = new T.Matrix4().makeRotationY(ry).setPosition(x, 0, z), col = new T.Color([CYAN, GOLD, PINK, 0x7dff8a, 0xb18cff][q % 5]);
    const put = (k, w, hh, px, py, pz, rx, cell) => { const g = new T.PlaneGeometry(w, hh).rotateX(rx).translate(px, py, pz).applyMatrix4(G), n = g.attributes.position.count, cs = new Float32Array(n * 3); for (let j = 0; j < n; j++) col.toArray(cs, j * 3); g.setAttribute('color', new T.BufferAttribute(cs, 3)); if (cell !== undefined) { const uv = g.attributes.uv; for (let j = 0; j < n; j++) uv.setY(j, 1 - (cell + 1 - uv.getY(j)) / AR); } parts[k].push([g, near]); };
    if (a && b) { const y = (a.y + b.y) / 2, zz = (a.z + b.z) / 2 + .025; put(0, .4, Math.hypot(b.y - a.y, b.z - a.z) + .06, 0, y, zz, Math.atan2(b.z - a.z, b.y - a.y)); put(1, 1.1, .95, 0, y, zz + .06, 0); }
    if (c) put(2, .5, .14, 0, c.y, c.z + .02, 0, q % TOPS.length);
    q++; }); });
  [new T.MeshBasicMaterial({map: shot, toneMapped: false}), add(0xffffff, .35), new T.MeshBasicMaterial({map: atlas, toneMapped: false})].forEach((m, k) => { m.vertexColors = true; dimmed(m); for (const [to, list] of [[root, parts[k]], [mir, parts[k].filter((e) => e[1])]]) if (list.length) to.add(new T.Mesh(mergeGeometries(list.map((e) => e[0])), m)); });
  // everyone has a skeleton and recorded movements: an idle of their own, and now and then a nod, a wave or a cheer, never in step. The two in front are mirrored in the floor
  const folk = bodies.map((g, i) => { const [, high, x, z, ry, stand, acts] = FOLK[i], m = g.scene, o = new T.Group(), box = new T.Box3(), meshes = []; m.updateMatrixWorld(true); m.traverse((n) => { if (n.isSkinnedMesh) { meshes.push(n); n.computeBoundingBox(); box.union(n.boundingBox.clone().applyMatrix4(n.matrixWorld)); } });
    o.add(m); o.scale.setScalar(high / (box.max.y - box.min.y)); m.position.y -= box.min.y; o.position.set(x, 0, z); o.rotation.y = ry; root.add(o);
    for (const n of meshes) { n.frustumCulled = false; const c = n.material = n.material.clone(); c.color.multiplyScalar(1.5); c.envMapIntensity = .6; c.emissiveMap = c.map; c.emissive = new T.Color(0xffffff); c.emissiveIntensity = .16; dimmed(c); if (i > 1) continue;
      const k = new T.SkinnedMesh(n.geometry, c); k.frustumCulled = false; k.bindMode = 'detached'; k.bind(n.skeleton, n.bindMatrix); k.onBeforeRender = () => k.bindMatrixInverse.copy(root.matrixWorld).invert(); mir.add(k); }
    const hips = m.getObjectByName('mixamorigHips'), up = hips.position.clone(), mx = new T.AnimationMixer(m), act = Object.fromEntries([stand, ...acts].map((name) => { const c = moves.animations.find((a) => a.name === name).clone(); for (const t of c.tracks) if (t.name.endsWith('.position')) { t.values = Float32Array.from(t.values, (v, q) => v * up.y + (q % 3 === 1 ? 0 : up.getComponent(q % 3))); } return [name, mx.clipAction(c)]; }));
    for (const n of acts) { act[n].setLoop(T.LoopOnce); act[n].clampWhenFinished = true; } act[stand].setLoop(T.LoopPingPong).setEffectiveTimeScale(.85 + i * .06).play(); mx.setTime(i * 1.37); let wait = 1.5 + i * 2.3, k = i, on = null, due = 0;
    mx.addEventListener('finished', () => { act[stand].reset().play(); on.crossFadeTo(act[stand], .5, false); wait = 5 + (i * 7 + k * 5) % 9; on = null; });
    return (dt) => { if (i > 1) { if ((due += dt) < .05) return; dt = due; due = 0; } if (!on && (wait -= dt) < 0) { on = act[acts[k++ % acts.length]]; on.reset().play(); act[stand].crossFadeTo(on, .4, false); } mx.update(dt); }; });
  for (const o of reflect) { const c = o.clone(true); c.traverse((n) => { if (n.isMesh) { n.castShadow = n.receiveShadow = false; } }); mir.add(c); }
  // neon: ceiling tubes that run away from you, and a tube round the back wall; the same meshes hang in the mirror
  const both = (m) => { root.add(m); mir.add(m.clone()); return m; };
  for (const [x, c] of [[-3.1, PINK], [-1.35, CYAN], [1.35, PINK], [3.1, CYAN]]) { const tube = new T.Mesh(new T.BoxGeometry(0.07, 0.05, 11), lit(c)); tube.position.set(x, 4.0, -4.6); both(tube); const h = new T.Mesh(new T.PlaneGeometry(0.9, 12), add(c, .5)); h.rotation.x = Math.PI / 2; h.position.set(x, 3.95, -4.6); root.add(h); }
  const ceil = new T.Mesh(new T.PlaneGeometry(26, 16), new T.MeshStandardMaterial({color: 0x120a24, roughness: 1})); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 4.2, -4); root.add(ceil);
  const wall = new T.Mesh(new T.PlaneGeometry(26, 4.4), new T.MeshStandardMaterial({color: 0x2a1450, roughness: 1})); wall.position.set(0, 2.1, -9.4); both(wall);
  // signs over the rows
  const signs = [['PRIZES', '#ffb648', -2.3, 2.08, -2.75, 1.25, .1], ['PLAY', '#38d8ff', 2.25, 2.08, -2.95, 1.0, -.1], ['JACKPOT', '#ff5fb0', 0, 3.0, -5.5, 1.7, 0]].map(([t, c, x, y, z, w, ry]) => {
    const tx = tex(512, 160, (g) => { g.font = '700 118px Impact,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.shadowColor = c; g.shadowBlur = 26; g.strokeStyle = c; g.lineWidth = 9; g.strokeText(t, 256, 84, 460); g.strokeText(t, 256, 84, 460); g.shadowBlur = 0; g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeText(t, 256, 84, 460); });
    const m = new T.Mesh(new T.PlaneGeometry(w, w * .3125), new T.MeshBasicMaterial({map: tx, transparent: true, depthWrite: false, toneMapped: false, fog: false, side: T.DoubleSide})); m.position.set(x, y, z); m.rotation.y = ry; both(m); return m; });
  // the floor: dark polished tiles, see-through enough to show the mirror
  const tile = tex(512, 512, (x) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = (i + j) % 2; x.fillStyle = v ? '#1c1036' : '#0d0720'; x.fillRect(i * 128, j * 128, 128, 128); const g = x.createLinearGradient(i * 128, j * 128, i * 128 + 128, j * 128 + 128); g.addColorStop(0, 'rgba(160,120,255,.10)'); g.addColorStop(.6, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(i * 128, j * 128, 128, 128); x.strokeStyle = 'rgba(0,0,0,.7)'; x.lineWidth = 2; x.strokeRect(i * 128, j * 128, 128, 128); } }); tile.wrapS = tile.wrapT = T.RepeatWrapping; tile.repeat.set(12, 9);
  const floor = new T.Mesh(new T.PlaneGeometry(26, 19), new T.MeshBasicMaterial({map: tile, color: 0xffffff, transparent: true, opacity: .74, fog: true})); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -1.5); floor.renderOrder = -2; root.add(floor);
  // coloured light on the floor in front of the machines, and a pool under the player's own machine
  for (const [x, z, w, c, o] of [[-2.2, -1.2, 2.6, PINK, .34], [2.3, -1.4, 2.6, CYAN, .3], [0, .9, 2.6, GOLD, .24], [-1.2, -4.3, 3.4, CYAN, .3], [2.2, -4.2, 3.4, PINK, .32], [0, -7, 5, GOLD, .25]]) { const p = new T.Mesh(new T.PlaneGeometry(w, w * .7), add(c, o)); p.rotation.x = -Math.PI / 2; p.position.set(x, .012, z); root.add(p); }
  // haze: big soft cards between the rows
  const haze = [[-2.4, 1.1, -3.6, 6, PINK, .13], [2.6, 1.2, -3.7, 6, CYAN, .11], [0, 1.3, -6.8, 9, 0x9a5cff, .2]].map(([x, y, z, w, c, o]) => { const p = new T.Mesh(new T.PlaneGeometry(w, w * .55), add(c, o)); p.position.set(x, y, z); p.userData.x = x; root.add(p); return p; });
  let t0 = 0, slow = 0, rt = null, flatOn = false, hadMir = true;
  // three or four small pictures: the hall is drawn once into a picture and that stands behind every lane (one draw call instead of about 65 a lane)
  function flat(r, cam, w, h) { if (!r) { if (flatOn) { flatOn = false; root.visible = true; mir.visible = hadMir; scene.background = bg; scene.backgroundIntensity = 1; } return; }
    if (!flatOn) hadMir = mir.visible; root.visible = true; mir.visible = hadMir; scene.background = bg; scene.backgroundIntensity = 1; const off = scene.children.filter((o) => o !== root && o !== mir && !o.isLight && o.visible); off.forEach((o) => { o.visible = false; });
    rt?.dispose(); rt = new T.WebGLRenderTarget(Math.round(w), Math.round(h), {type: T.HalfFloatType, samples: 4}); const st = r.getScissorTest(); r.setScissorTest(false); r.setRenderTarget(rt); r.clear(); r.render(scene, cam); r.setRenderTarget(null); r.setScissorTest(st);
    off.forEach((o) => { o.visible = true; }); root.visible = mir.visible = false; flatOn = true; scene.background = rt.texture; }
  return window.__hall = {root, mir, signs, flat, get isFlat() { return flatOn; }, get light() { return !mir.visible; }, dim(v) { dimTo = v; }, moveTo(x) { root.position.x = mir.position.x = x; }, tick(t) { const dt = t - t0; t0 = t; if (flatOn) { dimAt += (dimTo - dimAt) * Math.min(1, dt * 6); scene.backgroundIntensity = dimAt; return; } if (Math.abs(dimTo - dimAt) > .004) { dimAt += (dimTo - dimAt) * Math.min(1, dt * 6); for (const d of dims) { d.m.color.copy(d.c).multiplyScalar(dimAt); if (d.e !== undefined) d.m.emissiveIntensity = d.e * dimAt; } } if (mir.visible && ready() && dt < .5) { slow = dt > .02 ? slow + dt : Math.max(0, slow - dt * 2); if (slow > 2) { mir.visible = false; for (const h of haze) h.visible = false; } }   // a weak phone (over 20 ms a frame for 2 s): no mirror, no haze
    if (scene.background !== bg) { scene.background = bg; scene.backgroundIntensity = 1; }   // stage() puts its flat wall picture up when it has loaded
    if (dt < .5) for (const f of folk) f(dt);
    haze.forEach((p, i) => { p.position.x = p.userData.x + Math.sin(t * .12 + i * 2) * .5; }); signs[1].material.opacity = Math.sin(t * 31) * Math.sin(t * 2.3) > .93 ? .45 : 1;
  }};
}
// round one machine: null with ?hall=0 or when the models do not load, and the game goes on without it
// a game with several lanes far apart has one hall and moves it: HALL.moveTo(laneX) just before it draws that lane
export const inHall = (scene, cab, opt = {}) => new URLSearchParams(location.search).get('hall') === '0' ? null : hall(scene, {reflect: [cab], ...opt}).catch((e) => { console.error(e); return null; });
