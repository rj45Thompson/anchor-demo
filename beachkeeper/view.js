// Beach Keeper: draws a match (core.js) and decides nothing. FIRST PERSON on Saltwater Slam's own beach: volley/world.js builds the place (stands, waving crowd, ad boards, scoreboard, sea, palms, net model, kids, sun);
// this file only stands somewhere else in it: at the keeper's end, at a child's eye height, looking over the net at the stands.
// const V = await createView(canvas, W, H, {lanes}); each frame: place(V, S, dt); V.frame(t, dt). On resize: V.fit(W, H, pixelRatio). A finger on the screen: V.toPlane(px, py) = metres on core's catching plane.
// All meshes are made once in createView and reused (8 balls, 8 rings, 3 spikers, 2 hands per player, 3 trails, one cloud of small blocks).
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { makeKid, LOOK } from './cast.js';
import * as beach from '../volley/world.js';
import { Y1, HAND_R, HEAVY_R, arriveAt, ringAt, SPIKER_OUT } from './core.js';
import { makeFans, settle } from '../kit/fans.js';
import { ballGeometry, ballMaterial } from './ball.js';

export const SLEEVE = [null, 0xe8503f], BAND = [null, 0xfff3d8];   // player 1 wears the models' own blue and yellow, player 2 coral with a cream band; the skin stays
const TRIO = ['ray', 'cap', 'lola'];                                  // who stands there when the rules name nobody (cast.js has all six)
const TRAIL = 18, KZ = 3.1, BALL_R = 0.34, NET_AT = -3.75, SPIKE_AT = -4.85, SPIKE_Y = 3.4, NEAR = 0.5;   // catching plane in the world; net and strike place seen from it; the hands are drawn at NEAR of their distance (same picture, never inside the sand)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, u) => a + (b - a) * u, ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), q1 = new T.Quaternion(), m4 = new T.Matrix4(), UP = new T.Vector3(0, 1, 0);

// only the sides a fixed camera at the keeper's end can see: drops the triangles that face away from it or straight down
export function frontOnly(geo, zMin = -0.35, yMin = -0.8) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, keep = []; const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  for (let t = 0; t < p.count; t += 3) { a.fromBufferAttribute(p, t); b.fromBufferAttribute(p, t + 1).sub(a); c.fromBufferAttribute(p, t + 2).sub(a); b.cross(c).normalize(); if (b.z > zMin && b.y > yMin) keep.push(t, t + 1, t + 2); }
  const out = new T.BufferGeometry(); for (const [n, at] of Object.entries(g.attributes)) { const z = at.itemSize, arr = new Float32Array(keep.length * z); keep.forEach((v, i) => { for (let j = 0; j < z; j++) arr[i * z + j] = at.getComponent(v, j); }); out.setAttribute(n, new T.BufferAttribute(arr, z)); } return out;
}

// the block people: their backs and undersides are never seen from here (arms and legs turn, so those keep every side)
export function fanFront(g) {
  const p = g.attributes.position, N = g.attributes.normal, A = g.attributes.aP, keep = []; for (let t = 0; t < p.count; t += 3) { const limb = Math.max(A.getY(t), 0); if (limb > 1.5 || (N.getZ(t) > -0.6 && N.getY(t) > -0.9)) keep.push(t, t + 1, t + 2); }
  for (const n of ['position', 'normal', 'aP']) { const at = g.attributes[n], z = at.itemSize, arr = new Float32Array(keep.length * z); keep.forEach((v, i) => { for (let j = 0; j < z; j++) arr[i * z + j] = at.array[v * z + j]; }); g.setAttribute(n, new T.BufferAttribute(arr, z)); } return g;
}

/** The four hand models (models/build-hands.mjs) and, from them, V.hands[lane] = [left, right]; V needs P, scene, lanes. Also for coconuts/. */
export const loadHands = (names = ['hand-open', 'hand-closed', 'hand-rest']) => { const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); return Promise.all([...names, 'sleeve'].map((n) => L.loadAsync(new URL(`./models/${n}.glb`, import.meta.url).href))); };
export function makeHands(V, [open, closed, relaxed, cloth]) {
  const { P, scene, lanes } = V; V.hands = [];
  V.glow = { value: new T.Vector4() }; V.heldAt = new T.Vector3(); V.heldR = 0.2;
  const sun = P.sun.position.clone().normalize(), rim = (m) => { m.onBeforeCompile = (sh) => { sh.uniforms.uSunW = { value: sun }; sh.uniforms.uGlow = V.glow; sh.uniforms.uSkin = { value: m.name === 'skin' ? 1 : 0 }; if (V.shortArms && m.name === 'sleeve') { sh.uniforms.uLen = m.userData.len = { value: 1 }; sh.vertexShader = 'uniform float uLen; varying float vDown;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvDown = (0.489 - 0.501 * position.y) * uLen;'); sh.fragmentShader = 'varying float vDown;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= 1.0 - smoothstep(0.2, 0.4, vDown);'); } sh.fragmentShader = 'uniform vec3 uSunW; uniform vec4 uGlow; uniform float uSkin;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'float rimK = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.0) * saturate(dot(normal, normalize((viewMatrix * vec4(uSunW, 0.0)).xyz)) * 1.6); outgoingLight += vec3(1.0, 0.8, 0.5) * rimK * 0.2 * uSkin; float gl = uGlow.w * exp(-15.0 * max(0.0, distance(-vViewPosition, uGlow.xyz) - 0.2)); outgoingLight = outgoingLight * mix(vec3(1.0), vec3(1.05, 0.6, 0.18), gl) + mix(vec3(0.95, 0.4, 0.0), vec3(0.22, 0.05, 0.0), uSkin) * gl;\n#include <opaque_fragment>'); }; return m; };   // the sun catches the edges; a burning ball lights hand and sleeve
  const dress = (src, i) => { const g = src.scene.clone(true); g.traverse((o) => { if (!o.isMesh) return; const m = o.material = o.material.clone(); o.castShadow = false; o.receiveShadow = true; m.roughness = 0.8; if (V.shortArms && m.name === 'sleeve') m.transparent = true; if (m.name === 'sleeve' && SLEEVE[i] != null) m.color.set(SLEEVE[i]); if (m.name === 'band' && BAND[i] != null) m.color.set(BAND[i]); rim(m); }); return g; };
  for (let i = 0; i < lanes; i++) V.hands.push([0, 1].map((k) => {
    const g = new T.Group(), a = dress(open, i), b = dress(closed, i), c = dress(relaxed, i), arm = dress(cloth, i), turn = new T.Group(); a.position.y = b.position.y = c.position.y = -0.14; turn.add(a, b, c); g.add(turn); turn.scale.x = k ? 1 : -1; g.visible = arm.visible = false; scene.add(g, arm);
    return { g, a, b, c, arm, k, i, o: 1, pos: new T.Vector3(), pop: 0, reach: 0, got: null, hold: new T.Vector3(), size: 1 };
  }));
}

export async function createView(canvas, W, H, { lanes = 1, onProgress } = {}) {
  const [, hands] = await Promise.all([beach.init(canvas, onProgress, ['volleyball', 'cooler', 'boardwalk-lamp-post', 'rooftop-skyscraper-a', 'rooftop-skyscraper-b']), loadHands()]);
  const P = beach.parts(), { scene, camera, renderer } = P;
  const V = { lanes, P, scene, camera, renderer, world: scene, net: { half: 4.4 }, spread: 1, k: { sx: 1, y0: 0, ky: 1 }, spikers: [], hands: [], balls: [], marks: [], cheer: 0.75, rank: new WeakMap(), board: '', shortArms: true };
  // ---- Saltwater's own match pieces that have no part here: its sideways court lines, its ball and its landing mark
  P.ball.visible = P.ballShadow.visible = P.marker.visible = false;
  for (const o of [...scene.children]) if (o.isMesh && (o.material.color?.getHex() === 0x2f7fd0 || (o.geometry.type === 'PlaneGeometry' && o.material.opacity === 0.28))) o.visible = false;
  { const c = P.water.geometry.toNonIndexed(), g = frontOnly(c, 0.5 - 1, -0.5), n = g.attributes.normal, keep = []; for (let i = 0; i < n.count; i += 3) if (Math.abs(n.getX(i)) < 0.5) keep.push(i, i + 1, i + 2); g.setIndex(keep); P.water.geometry = g; }   // of the sea's cubes only the top and the front show
  // a warm afternoon sun over your right shoulder: the spikers' faces are lit and everything throws a long shadow
  P.sun.position.set(8.5, 11, 13); P.sun.intensity = 2.9; P.sun.color.set(0xffe6b0); P.hemi.intensity = 1.0; Object.assign(P.sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -5 }); P.sun.shadow.camera.updateProjectionMatrix(); P.sun.shadow.bias = -0.0006; renderer.shadowMap.type = T.PCFShadowMap; P.sun.shadow.radius = 2.5;
  // the stands: seen from the sand the rows would hide each other, so the steps are steeper here, and every seat is taken
  { const st = scene.children.find((o) => o.isGroup && o.children.length === 8 && o.children[0].geometry === o.children[7].geometry); { const fg = frontOnly(st.children[0].geometry); st.children.forEach((o) => { o.geometry = fg; }); } st.scale.y = 1.55; st.children.forEach((o) => { o.castShadow = false; }); st.updateMatrixWorld(true); scene.remove(P.crowd.mesh); P.crowd.mesh.geometry.dispose();
    for (const o of scene.children) if (o.isMesh && Math.abs(o.position.z + 9.6) < 0.7 && o.position.x === 0) { if (o.geometry.type === 'PlaneGeometry') V.face = o; else { V.frameBoard = o; o.geometry = frontOnly(o.geometry, -0.92, -2); } }   // the scoreboard: camera2 puts it above the heads and above the balls' usual ways
    const back = new T.Mesh(new T.BoxGeometry(34, 2.6, 0.1), new T.MeshLambertMaterial({ color: 0x6b4122 })); back.position.set(0, 1.3, -8.3); scene.add(back);   // boards behind the gaps between the stands
    let sd = 11; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, spots = []; for (let row = 0; row < 3; row++) for (let j = 0; j < 29; j++) if (rnd() > 0.03) spots.push({ x: (j - 14) * 0.95 + (row % 2) * 0.46 + (rnd() - 0.5) * 0.2, row, y: 0, z: -4.2 - 3.25 + [0.66, 0.28, -0.12][row], s: 1.45, ry: (rnd() - 0.5) * 0.3, sit: row === 0 && rnd() < 0.25 });
    spots.sort((a, b) => Math.abs(a.x) - Math.abs(b.x)); V.crowd = makeFans(T, settle(T, st, spots), { haze: [0xb9d8dc, 0.05], lift: 0.02 }); V.crowd.mesh.geometry = fanFront(V.crowd.mesh.geometry); scene.add(V.crowd.mesh); }
  P.gulls.slice(1).forEach((g) => { g.visible = false; }); P.shore.children[8].visible = false;
  // ---- the court, end on
  const lineM = new T.MeshLambertMaterial({ color: 0x2f7fd0 }), line = () => { const m = new T.Mesh(new T.BoxGeometry(1, 1, 1), lineM); m.receiveShadow = true; scene.add(m); return m; }; V.lines = [line(), line(), line()];
  let pbTop = 0;
  // ---- the net: Saltwater's posts and panels, turned across the view
  { const g = new T.Group(); g.rotation.y = Math.PI / 2; g.scale.y = 0.88; g.position.set(0, 0, KZ + NET_AT); scene.add(g); P.net.forEach((m) => g.add(m)); const post = P.net[0].geometry.attributes.position; V.net.base = Float32Array.from(post.array); V.net.E = Math.abs(P.net[1].position.z) * 4 / 3; const pb = new T.Box3().setFromBufferAttribute(P.net[1].geometry.attributes.position); for (let i = 1; i < P.net.length; i++) { P.net[i].scale.y = 0.42; P.net[i].position.y = pb.max.y * 0.58; } pbTop = pb.max.y; }
  { const b = V.net.base, E = V.net.E; for (let i = 0; i < b.length; i += 9) if ((Math.abs(b[i + 2]) + Math.abs(b[i + 5]) + Math.abs(b[i + 8])) / 3 < E + 0.09 && b[i + 1] < 2.35) for (let j = 1; j < 3; j++) for (let k = 0; k < 3; k++) b[i + j * 3 + k] = b[i + k];   // loose cord ends of the full-height net
    P.net[0].geometry.attributes.position.array.set(b); V.tape = new T.Mesh(new T.BoxGeometry(1, 0.1, 0.07), new T.MeshLambertMaterial({ color: 0xfffaf0 })); V.tape.castShadow = true; V.tape.position.set(0, pbTop * 0.88 - 0.02, KZ + NET_AT); scene.add(V.tape); }   // a narrow band: the waiting faces under it, the jumping one over it
  // ---- the throwers (cast.js): all six are made, three stand on the sand
  const blobG = new T.CircleGeometry(0.6, 24), blobM = new T.MeshBasicMaterial({ color: 0x5a3810, transparent: true, opacity: 0.3, depthWrite: false });   // the waiting ones get a soft spot, only a jumping one throws the real shadow (30k triangles each)
  V.cast = {}; for (const who in LOOK) { const kid = makeKid(who, P.models), blob = new T.Mesh(blobG, blobM); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.03; blob.scale.setScalar(kid.look.wide); kid.blob = blob; kid.root.visible = blob.visible = false; scene.add(kid.root, blob); V.cast[who] = kid; }
  V.leaving = []; V.spikers = [null, null, null];   // left, middle, right: core's spiker numbers
  /** Who stands where; somebody new runs in from the side, the one he relieves runs off. */
  V.seat = (who, quick = false) => who.forEach((w, i) => { const old = V.spikers[i]; if ((old?.who || null) === (w || null)) return; if (old) { if (quick) old.root.visible = old.blob.visible = false; else V.leaving.push({ kid: old, t: 0, i }); } const kid = w ? V.cast[w] : null; V.spikers[i] = kid; if (kid) { V.leaving = V.leaving.filter((q) => q.kid !== kid); kid.i = i; kid.come = quick ? 1 : 0; kid.act = ''; kid.mood = 0; kid.root.scale.setScalar(1); } });
  /** What a thrower feels: after your catch, after his point (rules: event 'mood'). */
  V.feel = (i, saved, mood) => { const k = V.spikers[i]; if (!k) return; k.mood = mood; k.act = saved ? (k.who === 'ray' ? 'angry' : k.who === 'bo' ? 'again' : 'oh') : 'joy'; k.actT = 0; };
  // ---- the hands (models/build-hands.mjs): resting, open, closed, and a sleeve that is long enough to leave the picture wherever the hand is
  makeHands(V, hands);
  // ---- balls and rings
  V.mats = { normal: ballMaterial('normal'), heavy: ballMaterial('heavy'), golden: ballMaterial('golden') }; const BG = ballGeometry(BALL_R, 21);
  V.balls = Array.from({ length: 8 }, () => { const m = new T.Mesh(BG, V.mats.normal); m.castShadow = true; m.visible = false; scene.add(m); return m; });
  const gold = new T.RingGeometry(0.87, 1, 72), rimG = new T.RingGeometry(0.835, 1.035, 72), halo = new T.RingGeometry(1.03, 1.12, 72);
  V.marks = Array.from({ length: 8 }, () => { const g = new T.Group(), mk = (geo, col, o) => { const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide })); m.renderOrder = o; g.add(m); return m; }; g.userData = { c: new T.Color(0xffc526), glow: mk(halo, 0xffc526, 19), rim: mk(rimG, 0x5a2f08, 20), gold: mk(gold, 0xffc526, 21) }; g.visible = false; scene.add(g); return g; });
  V.fire = new T.Mesh(BG, V.mats.normal.clone()); Object.assign(V.fire.material, { emissiveMap: null, color: new T.Color(0xff7a3c) }); V.fire.material.emissive.set(0xf02c04); V.fire.visible = false; scene.add(V.fire);
  { const g = new T.BufferGeometry(), n = 3 * TONGUES * STEPS, idx = [], col = new Float32Array(n * 12); for (let i = 0; i < n; i++) { const c = FIRE[(i / (TONGUES * STEPS)) | 0]; idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); for (let j = 0; j < 4; j++) c.toArray(col, (i * 4 + j) * 3); } g.setIndex(idx); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 12), 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); V.flames = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: T.DoubleSide })); V.flames.frustumCulled = false; V.flames.visible = false; scene.add(V.flames); }
  V.throws = new Map();   // the burning ball in your hands, and the throws on their way (spiker -> {age, until, from})
  // ---- trails (three ribbons, spiker's hand -> ball) and small blocks for sand, sparks and fire (one instanced mesh)
  V.trails = Array.from({ length: 3 }, () => { const g = new T.BufferGeometry(), idx = []; for (let i = 0; i < TRAIL; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(idx); g.setAttribute('position', new T.BufferAttribute(new Float32Array((TRAIL + 1) * 6), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array((TRAIL + 1) * 8), 4)); const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide })); m.frustumCulled = false; m.visible = false; m.renderOrder = 10; scene.add(m); return m; });
  V.bits = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ emissive: 0xffffff, emissiveIntensity: 0.12 }), 220); V.bits.frustumCulled = false; V.bits.setColorAt(0, new T.Color(1, 1, 1)); V.bits.count = 0; scene.add(V.bits); V.bit = [];
  V.hot = new T.InstancedMesh(V.bits.geometry, new T.MeshBasicMaterial({ toneMapped: false }), 300); V.hot.frustumCulled = false; V.hot.setColorAt(0, new T.Color(1, 1, 1)); V.hot.count = 0; scene.add(V.hot);   // fire keeps its own colour, whatever the sun does
  const tint = new T.Color(); V.burst = (p, cols, n, speed = 2.5, size = 0.06, up = 1) => { for (let i = 0; i < n && V.bit.length < 220; i++) { const a = Math.random() * 6.283, e = Math.random(); V.bit.push({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * speed * e, vy: speed * up * (0.4 + Math.random() * 0.8), vz: Math.sin(a) * speed * e * 0.6, s: size * (0.6 + Math.random() * 0.8), t: 0, life: 0.45 + Math.random() * 0.35, col: cols[i % cols.length], g: 7 }); } };
  V.moveBits = (dt) => { let n = 0, k = 0; V.bit = V.bit.filter((b) => (b.t += dt) < b.life); for (const b of V.bit) { if (k > 235) break; b.vy -= b.g * dt; b.x += b.vx * dt; b.y = Math.max(0.03, b.y + b.vy * dt); b.z += b.vz * dt; m4.makeScale(...Array(3).fill(b.s * Math.min(1, 2.5 * (1 - b.t / b.life)))).setPosition(b.x, b.y, b.z); if (b.hot) { V.hot.setMatrixAt(k, m4); V.hot.setColorAt(k++, tint.set(b.col)); } else { V.bits.setMatrixAt(n, m4); V.bits.setColorAt(n++, tint.set(b.col)); } } if (V.wave) { const w = V.wave, u = (w.t += dt) / 1.0; if (u >= 1) V.wave = null; else for (let j = 0; j < 11; j++) { const x = j - 5, r = Math.abs(x) / 5, late = u - r * 0.1, up = late < 0 ? 0 : late < 0.24 ? 1 - (1 - late / 0.24) ** 2 : 1 - ease((late - 0.42) / 0.55), H = (V.por ? 5.6 : 5.0) * (1 - 0.55 * r ** 1.6) * (0.88 + 0.12 * Math.sin(j * 5.1)) * up, X = w.x + x * 0.44 * (1 + 0.3 * u); if (H < 0.05) continue;
        const put = (y, h, wd, z, c) => { m4.makeScale(wd, h, 0.3).setPosition(X, y, w.z + z); V.hot.setMatrixAt(k, m4); V.hot.setColorAt(k++, tint.set(c)); }; put(2.9 + H / 2, H, 0.4, 0, j % 2 ? 0x35c3d2 : 0x8fe6ec); put(2.9 + H * 0.4, H * 0.8, 0.2, 0.2, j % 2 ? 0xe9fdff : 0xffffff); put(2.9 + H, 0.45, 0.55, 0.1, 0xffffff); put(3.25 + H + 0.25 * Math.sin(j * 3 + u * 9), 0.2, 0.2, 0.1, j % 3 ? 0xffffff : 0x7fe0ea); } if (w.t < 0.2 && dt) for (let i = 0; i < 6; i++) V.bit.push({ x: w.x, y: 6.5, z: w.z + 0.3, vx: (Math.random() - 0.5) * 7, vy: 3 + Math.random() * 6, vz: 0, s: 0.16 + 0.2 * Math.random(), t: 0, life: 1, col: i % 3 ? 0xffffff : 0x4fcfdc, g: 11, hot: 1 }); }
    V.hot.count = k; V.hot.instanceMatrix.needsUpdate = V.hot.instanceColor.needsUpdate = true; V.bits.count = n; V.bits.instanceMatrix.needsUpdate = true; V.bits.instanceColor.needsUpdate = true; };
  V.bare = (on) => { V.face.visible = V.frameBoard.visible = !on; };   // the first page has its own signs where the scoreboard hangs
  V.fit = (w, h, ratio = Math.min(2, devicePixelRatio || 1)) => {
    beach.resize(w, h, ratio, h > w); V.camera2(w / h); V.W = w; V.H = h; };
  V.camera2 = (aspect) => {
    const por = aspect < 1.1; V.por = por; camera.near = 0.08; camera.zoom = 1; camera.fov = por ? 78 : 58; camera.aspect = aspect;
    const eye = por ? 1.35 : 1.2, d = por ? 2.0 : 1.75, pitch = por ? -0.17 : 0.06, half = d * Math.tan(camera.fov * Math.PI / 360) * aspect;
    camera.position.set(0, eye, KZ + d); camera.rotation.set(pitch, 0, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    V.k.sx = Math.min(1, (half - (por ? 0.2 : 0.3)) / 1.5) / (V.lanes > 1 ? 2 : 1); V.k.half = half; V.k.low = eye + d * Math.tan(pitch - camera.fov * Math.PI / 360);   // V.k.low = the lower edge of the picture on the catching plane
    V.crowd.mesh.count = por ? V.crowd.list.filter((q) => Math.abs(q.x) < 6.4).length : V.crowd.list.length;   // upright: only the people in the picture
    V.k.rest = por ? 0.36 : 0.27; V.spread = por ? 1.15 : 1.3;
    { const q = por ? 0.72 : 0.84, cy = por ? 7.35 : 7.7; V.face.scale.setScalar(q); V.face.position.y = cy; V.frameBoard.scale.setScalar(6.8 * q); V.frameBoard.position.y = cy - 0.45 * 6.8 * q; }
    // the net keeps its posts in the picture
    const N = V.net, half2 = por ? 1.88 : 4.15, post = P.net[0].geometry.attributes.position; for (let i = 0; i < post.count; i++) { const z = N.base[i * 3 + 2]; post.setZ(i, z - Math.sign(z) * (N.E - half2)); } post.needsUpdate = true; P.net[0].geometry.computeBoundingSphere();
    for (let i = 1; i < P.net.length; i++) { P.net[i].scale.z = half2 / N.E; P.net[i].position.z = half2 * (-1 + (i - 0.5) / 2); }
    V.tape.scale.x = half2 * 2; const cw = half2 - 0.35, zb = -7.7, zf = 3; V.lines.forEach((m, i) => { if (i < 2) { m.scale.set(0.11, 0.05, zf - zb); m.position.set(i ? cw : -cw, 0.02, KZ + (zf + zb) / 2); } else { m.scale.set(cw * 2, 0.05, 0.13); m.position.set(0, 0.02, KZ + zb); } });
    // palms and parasols frame the picture instead of standing outside it
    const s = P.shore.children, put = (o, x, z, k) => { if (!o) return; o.position.x = x; o.position.z = z; if (k) o.scale.setScalar(k); };
    put(s[2], por ? -5.3 : -8.9, -4.9, 6.4); put(s[3], por ? 5.4 : 9.0, -5.0, 6.9); put(s[7], 9.6, -4.4); for (const i of [4, 5, 6]) if (s[i]) s[i].visible = false; if (s[7]) s[7].visible = !por;
    if (scene.background?.isTexture) { scene.background.repeat.x = por ? 0.36 : 1; scene.background.offset.x = por ? 0.3 : 0; }
  };
  /** core's catching plane -> the world (lane i). Hands may go lower than balls: at rest they wait at the lower edge. */
  const low = (y) => 1 + (V.por ? 0.9 : 0.45) * clamp((0.62 - y) / 0.5, 0, 1);   // resting hands wait further apart, near the corners
  V.at = (i, x, y, out, isHand = false) => { const off = V.lanes > 1 ? (i ? 0.5 : -0.5) * V.k.half : 0; let yy = V.por ? lerp(0.5, 1.5, (y - 0.62) / 1.3) : lerp(0.78, 1.74, (y - 0.62) / 1.3); if (isHand && y < 0.62) { const y6 = V.por ? 0.5 : 0.78; yy = lerp(V.k.low + V.k.rest, y6, clamp((y - 0.12) / 0.5, 0, 1)); } if (isHand) x *= low(y); return out.set(off + x * V.k.sx, yy, KZ); };
  V.toPlane = (px, py, i = 0) => { v1.set(px / V.W * 2 - 1, 1 - py / V.H * 2, 0.5).unproject(camera).sub(camera.position); const f = (KZ - camera.position.z) / v1.z, x = v1.x * f, y = camera.position.y + v1.y * f, off = V.lanes > 1 ? (i ? 0.5 : -0.5) * V.k.half : 0, a = V.por ? 0.5 : 0.78, b = V.por ? 1.5 : 1.74; const yy = clamp(y >= a ? 0.62 + 1.3 * (y - a) / (b - a) : 0.12 + 0.5 * (y - V.k.low - V.k.rest) / (a - V.k.low - V.k.rest), 0.1, Y1); return { x: clamp((x - off) / V.k.sx / low(yy), -1.5, 1.5), y: yy }; };
  V.frame = (t, dt) => {   // the sea climbs behind the stands, so from this low eye it still shows between and beside the people, as in Saltwater's high view
    P.waterData.forEach((q, i) => { m4.makeScale(2.2, 1.4, 2.2).setPosition(q.x, -0.75 - (q.z + 12.2) * 0.5 + Math.sin(t * 1.5 + q.k + q.z * 0.3) * 0.2, q.z); P.water.setMatrixAt(i, m4); }); P.water.instanceMatrix.needsUpdate = true;
    if (V.party > 0) { V.party -= dt; V.cheer = 1; } else V.cheer += (0.72 - V.cheer) * Math.min(1, dt * 1.5); V.crowd.tick(t, dt, Math.min(1, V.cheer), null);
    for (const g of P.gulls) g.update(t, Math.max(1 / 240, dt));
    renderer.render(scene, camera);
  };
  /** A picture of a thrower for the menu: head and gear, on nothing. Drawn by the same renderer into a corner and copied. */
  V.portrait = (who, size = 220) => { const out = document.createElement('canvas'); out.width = out.height = size; const kid = V.cast[who], s2 = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 0.1, 30), sun = new T.DirectionalLight(0xfff0d0, 3), tall = kid.look.tall, vis = kid.root.visible, pos = kid.root.position.clone(); sun.position.set(2, 3, 5); s2.add(sun, new T.HemisphereLight(0xffffff, 0xc9a070, 1.6)); s2.background = new T.Color(0x3aa7d8); kid.root.visible = true; kid.root.position.set(0, 0, 0); s2.add(kid.root); const y = 1.92 * tall, far = who === 'pip' ? 3.7 : who === 'cap' || who === 'lola' ? 5.2 : 4.6; kid.root.updateWorldMatrix(true, true); beach.arm(kid, 'Right', [0.5, -0.8, 0.1], [-0.5, -0.6, 0.5]); beach.arm(kid, 'Left', [0.5, -0.8, 0.1], [-0.5, -0.6, 0.5]); cam.position.set(1.0, y + 0.35, far); cam.lookAt(0, y + 0.02, 0);
    const pr = renderer.getPixelRatio(); renderer.setViewport(0, 0, size / pr, size / pr); renderer.setScissor(0, 0, size / pr, size / pr); renderer.setScissorTest(true); renderer.render(s2, cam); const cv = renderer.domElement; out.getContext('2d').drawImage(cv, 0, cv.height - size, size, size, 0, 0, size, size); renderer.setScissorTest(false); renderer.setViewport(0, 0, cv.width / pr, cv.height / pr); scene.add(kid.root); kid.root.visible = vis; kid.root.position.copy(pos); return out; };
  /** Gloves: skin and band colour of player 1's hands (null = his own hands). */
  V.gloves = (skin, band) => { for (const h of V.hands[0]) for (const o of [h.g, h.arm]) o.traverse((m) => { if (!m.isMesh) return; const M = m.material, k = M.userData; k.own ||= { c: M.color.clone(), vc: M.vertexColors }; const to = M.name === 'skin' ? skin : M.name === 'band' ? band : null; if (M.name !== 'skin' && M.name !== 'band') return; M.color.copy(k.own.c); if (to != null) M.color.set(to); M.vertexColors = to == null && k.own.vc; M.needsUpdate = true; }); };
  storm(V); V.seat(TRIO, true); V.fit(W, H); return V;
}

// ---------- the storm: the light goes, rain falls across the picture, lightning ----------
function storm(V) {
  const { scene, P } = V, n = 260, m = new T.InstancedMesh(new T.BoxGeometry(0.012, 0.55, 0.012), new T.MeshBasicMaterial({ color: 0xcfe6f5, transparent: true, opacity: 0.42, depthWrite: false }), n), drop = Array.from({ length: n }, () => ({ x: (Math.random() - 0.5) * 12, y: Math.random() * 7, z: KZ + 0.8 - Math.random() * 9, v: 13 + Math.random() * 6 })), e = new T.Euler(0, 0, -0.16), q = new T.Quaternion().setFromEuler(e), one = new T.Vector3(1, 1, 1);
  m.frustumCulled = false; m.visible = false; m.renderOrder = 9; scene.add(m); const sun = P.sun.intensity, sunC = P.sun.color.clone(), hemi = P.hemi.intensity, hemiC = P.hemi.color.clone(), grey = new T.Color(0x9fb4cc); let k = 0, flash = 0;
  V.stormy = 0; V.flash = () => { flash = 1; };
  V.weather = (dt) => { const to = V.stormy; if (k === to && !k) return; k += clamp(to - k, -dt * 0.8, dt * 0.8); flash = Math.max(0, flash - dt * 3.2); const f = flash * (0.6 + 0.4 * Math.sin(flash * 40)); P.sun.intensity = lerp(sun, 1.0, k) + f * 3; P.sun.color.copy(sunC).lerp(grey, k * 0.9); P.hemi.intensity = lerp(hemi, 0.95, k) + f * 1.5; P.hemi.color.copy(hemiC).lerp(grey, k * 0.7); scene.backgroundIntensity = lerp(1, 0.36, k) + f * 0.7; m.visible = k > 0.05; m.material.opacity = 0.42 * k; if (!m.visible) return;
    drop.forEach((d, i) => { d.y -= d.v * dt; d.x += d.v * 0.16 * dt; if (d.y < 0) { d.y += 7; d.x = (Math.random() - 0.5) * 12; } m4.compose(v3.set(d.x, d.y, d.z), q, one); m.setMatrixAt(i, m4); }); m.instanceMatrix.needsUpdate = true; };
}

// ---------- the big scoreboard on the beach: caught against missed ----------
function drawBoard(V, S) {   // V.sign(S) = { a, b, la, lb, marks } (two numbers, below them each ball: 1 in, 0 saved) or { top, big, on } (a wish and how far)
  const B = V.sign?.(S) || { a: S.lanes.reduce((n, L) => n + L.saves, 0), b: S.lanes.reduce((n, L) => n + L.misses, 0), la: 'KEEPER', lb: 'THROWERS' }, key = JSON.stringify(B); if (key === V.board) return; V.board = key;
  const tex = V.P.boardTex, g = tex.image.getContext('2d'), put = (s, x, y, z, c, w) => { g.font = `700 ${z}px Chakra Petch,sans-serif`; g.fillStyle = c; g.fillText(s, x, y, w); }; g.fillStyle = '#2b1a2e'; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#ffcc33'; g.lineWidth = 10; g.strokeRect(5, 5, 502, 246); g.textAlign = 'center'; g.textBaseline = 'middle';
  if (B.top) { put(B.top, 256, 66, 58, '#fff6e0', 460); put(B.big, 256, 168, 128, B.on ? '#ffd23a' : '#38b6ff', 440); }
  else { const y = B.marks ? 90 : 108; put(B.a, 132, y, B.marks ? 128 : 150, '#38b6ff', 200); put(B.b, 380, y, B.marks ? 128 : 150, '#3ecf6e', 200); g.fillStyle = '#fff6e0'; g.fillRect(234, y - 4, 44, 16); put(B.la, 132, B.marks ? 178 : 218, 40, '#fff6e0', 220); put(B.lb, 380, B.marks ? 178 : 218, 40, '#fff6e0', 220);
    B.marks?.forEach((m, i) => { const n = Math.max(5, m.length), d = Math.min(36, 200 / n); for (let k = 0; k < n; k++) { g.fillStyle = m[k] == null ? '#57405c' : m[k] ? '#ffd23a' : '#ff4a3a'; g.fillRect((i ? 380 : 132) + (k - (n - 1) / 2) * d - d * 0.36, 212, d * 0.72, d * 0.72); } }); }
  tex.needsUpdate = true;
}

// ---------- a spiker: waits, runs up, jumps with the arm drawn back, hits, lands, walks home ----------
const HOME = [[-1, -6.6], [0, -6.9], [1, -6.6]];
const FLY = 0.22, SOAR = 0.85;   // a thrown ball needs FLY to its spiker, he needs SOAR to the water (by the view's own clock: the match may stand still meanwhile, see V.quiet)
function poseSpiker(V, kid, b, S, off, dt) {
  const gone = V.throws.get(kid.i); if (gone && gone.age > FLY) { const left = gone.until - S.t; if (left < 0) V.throws.delete(kid.i); else { const r = kid.root, u = (gone.age - FLY) / SOAR;
      if (gone.x == null) { gone.x = r.position.x; gone.z = r.position.z; const n = S.lanes[0].balls.find((q) => !q.touched && q.state !== 'done'); gone.side = n ? (n.spiker === 2 || (n.spiker === 1 && kid.i === 2) ? -1 : 1) : kid.i || -1;   // away from the next ball, so nothing hides him
        if (u < 0.3) V.burst(v1.set(gone.x, 1.6, gone.z), [0xff8a1e, 0xffd23a, 0xfff6d0], 26, 5, 0.13); }
      // hit: up into the open sky beside the scoreboard, half as big again and turning, then down behind the stands into the sea; after five seconds a run back in from the side
      const sx = gone.side * (V.por ? 3.6 : 7), a = u * 9.5; if (u < 1) { const top = V.por ? 6.6 : 7.4; r.position.set(lerp(gone.x, sx, 1 - (1 - u) ** 2.2), u < 0.55 ? lerp(1.6, top, 1 - (1 - u / 0.55) ** 2) : lerp(top, 4.4, ((u - 0.55) / 0.45) ** 2), lerp(gone.z, -10.5, Math.min(1, u * 1.25))); if (V.bit.length < 200) V.bit.push({ x: r.position.x + (Math.random() - 0.5) * 0.6, y: r.position.y + (Math.random() - 0.5) * 0.6, z: r.position.z - 0.5, vx: 0, vy: 0, vz: 0, s: 0.16 + 0.16 * Math.random(), t: 0, life: 0.4, col: u < 0.4 ? 0xff7a0c : 0xffffff, g: 0, hot: 1 });
        const k = 1 + 0.5 * ease(u * 5); r.scale.setScalar(k); kid.tilt.rotation.x = -a; r.position.y -= 1.2 * k * Math.cos(a); r.position.z += 1.2 * k * Math.sin(a) * 0.4; kid.blob.visible = false; r.visible = true; }
      else { if (!gone.wet) { gone.wet = true; r.scale.setScalar(1); if (u < 1.3) { V.wave = { x: sx * 0.98, z: -10.6, t: 0 }; V.party = 1.6; V.onSplash?.(kid.i, v1.set(sx * 0.98, V.por ? 5 : 9.7, -10.6)); } } r.visible = left < 0.8; if (r.visible) gone.back = clamp(1 - left / 0.8, 0, 1); } if (u < 1 || left >= 0.8) return; } }
  const t = S.t, h = HOME[kid.i], hx = h[0] * (V.por ? 2.3 : 4.75) * (kid.look.wide > 1.3 ? 0.88 : 1); let x = off + hx, z = h[1] + (kid.look.tall > 1.1 ? -0.15 : 0), air = 0, run = 0, draw = 0, hit = 0, th = b ? t - b.hitAt : -9;
  if (b) { const sx = off + b.x0 * V.spread + 0.85, sz = SPIKE_AT - 0.25, go = th < 0 ? ease((th + 1.05) / 0.75) : 1 - ease((th - 0.55) / 0.6); x = lerp(x, sx, go); z = lerp(z, sz, go); run = go > 0.02 && go < 0.98 ? 1 : 0; const j = (th + 0.36) / 0.8; air = j > 0 && j < 1 ? kid.look.jump * 4 * j * (1 - j) : 0; draw = ease((th + 0.42) / 0.22); hit = ease((th + 0.03) / 0.12); if (th > 0.4) { draw *= 1 - ease((th - 0.4) / 0.25); hit *= 1 - ease((th - 0.4) / 0.25); } if (b.feint) hit *= 0.55; }
  if (kid.come < 1) { kid.come = Math.min(1, kid.come + dt / 0.8); x = lerp((kid.i === 1 ? 1 : kid.i - 1) * (V.por ? 4 : 10), x, ease(kid.come)); run = 1; }
  if (gone?.back != null) { x = lerp((kid.i === 1 ? 1 : kid.i - 1) * (V.por ? 4 : 10), x, gone.back); run = 1; }
  kid.root.visible = true; kid.blob.position.set(x, 0.03, KZ + z); kid.blob.visible = !air; if (kid.cast !== !!air) { kid.cast = !!air; kid.body.traverse((o) => { if (o.isMesh) o.castShadow = kid.cast; }); }
  kid.root.position.set(x, air, KZ + z); kid.root.rotation.y = draw * (1 - hit) * -0.25; const A = temper(V, kid, b ? th : 9, t, dt); kid.root.rotation.y += A.spin; kid.root.position.y += A.hop; kid.root.position.x += A.sway * 0.12; kid.tilt.rotation.z = A.sway * 0.09; kid.root.updateWorldMatrix(true, true); for (const [o, s] of kid.rest) { o.quaternion.copy(s.q); o.position.copy(s.p); }
  kid.tilt.rotation.x = -0.2 * draw * (1 - hit) + 0.24 * hit + A.bow; run = Math.max(run, A.stamp); const w = Math.sin(t * 13 + kid.i * 2) * run, idle = Math.sin(t * 3.4 + kid.i * 2.1) * (1 - draw), L = (a, c, u) => a.map((q, i) => q + (c[i] - q) * u);
  // arms: ready stance -> drawn back -> through the ball; the other arm points at the ball
  const u = L(L([0.55, -0.75, 0.25], [1, 0.7, -0.05], draw), [0.12, 0.95, 0.5], hit), f = L(L([0.2, -0.1, 0.95], [0.75, 1, -0.05], draw), [-0.05, 0.75, 0.85], hit); u[2] += w * 0.8 * (1 - draw); u[1] += idle * 0.08; f[1] += idle * 0.15;
  const ul = L(L([0.55, -0.75, 0.25], [0.35, 0.85, 0.5], draw), [0.6, -0.5, 0.3], hit), fl = L(L([0.2, -0.1, 0.95], [0.05, 1, 0.35], draw), [0.2, -0.3, 0.9], hit); ul[2] -= w * 0.8 * (1 - draw); fl[1] += idle * 0.15;
  if (A.k > 0) { const m = (to, from) => { for (let i = 0; i < 3; i++) to[i] = lerp(to[i], from[i], A.k); }; m(u, A.ru); m(f, A.rf); m(ul, A.lu); m(fl, A.lf); }
  kid.bones[beach.B('RightArm')].scale.setScalar(1 + 0.6 * draw);   // the hitting arm grows a little, so the swing reads from the goal
  beach.arm(kid, 'Right', u, f); beach.arm(kid, 'Left', ul, fl); const a = Math.min(1, air * 2), s = 0.7 * w * (1 - a);
  beach.leg(kid, 'Right', [0.12, -1, s + 0.12 * (1 - a) - 0.25 * a], [0.02, -1, -0.12 - 0.75 * a - Math.max(0, s)]); beach.leg(kid, 'Left', [0.12, -1, -s + 0.12 * (1 - a) + 0.3 * a], [0.02, -1, -0.12 - 0.55 * a - Math.max(0, -s)]);
}

// What a thrower does while no ball is his: how he waits, and what your catch or his point does to him. Arms as in beach.arm: [out, up, forward] of the upper and the lower arm.
const HOLD_UP = [[0.45, 0.9, 0.1], [0.1, 1, 0.1]], HIPS = [[0.85, -0.5, -0.05], [-0.75, -0.55, 0.35]], HEAD = [[0.7, 0.75, 0.2], [-0.85, 0.35, 0.1]], CROSS = [[0.4, -0.75, 0.5], [-0.9, 0.05, 0.35]];
function temper(V, kid, th, t, dt) {
  const A = kid.A ||= { hop: 0, sway: 0, bow: 0, spin: 0, stamp: 0, k: 0, ru: [0, 0, 0], rf: [0, 0, 0], lu: [0, 0, 0], lf: [0, 0, 0] }, busy = th > -1 && th < 0.75, w = kid.who, ph = t + kid.look.src * 0.7; A.hop = A.sway = A.bow = A.spin = A.stamp = 0; kid.actT += dt; let goal = 0;
  const arms = (r, l, k = 1) => { goal = k; r[0].forEach((q, i) => { A.ru[i] = q; }); r[1].forEach((q, i) => { A.rf[i] = q; }); l[0].forEach((q, i) => { A.lu[i] = q; }); l[1].forEach((q, i) => { A.lf[i] = q; }); }, on = kid.act && kid.actT < (kid.act === 'joy' ? 1.6 : 1.1);
  if (!busy) {
    if (on && kid.act === 'joy') { arms(HOLD_UP, HOLD_UP); A.hop = Math.abs(Math.sin(kid.actT * 7)) * 0.35; if (w === 'pip' || w === 'curly') A.spin = ease(kid.actT / 0.8) * 6.2832; if (w === 'bo') A.bow = -0.12 + 0.06 * Math.sin(kid.actT * 16); }
    else if (on && kid.act === 'angry') { arms(HIPS, HIPS); A.stamp = 1; A.bow = 0.16; if (dt && Math.random() < 0.5) V.burst(v3.copy(kid.root.position).add(v2.set(0, 2.5, 0)), [0xffffff, 0xf2e6e0], 2, 1.4, 0.11, 1.6); }
    else if (on && kid.act === 'again') { arms([[0.3, 0.2, 0.9], [0, 0.2, 1]], HIPS); A.hop = Math.abs(Math.sin(kid.actT * 9)) * 0.12; }
    else if (on && kid.act === 'oh') { arms(HEAD, HEAD); A.bow = 0.12; }
    else if (w === 'curly') { A.sway = Math.sin(ph * 4.2); A.hop = Math.abs(A.sway) * 0.06; const s = A.sway; arms([[0.6, 0.35 + 0.5 * s, 0.3], [0.3, 0.9, 0.2]], [[0.6, 0.35 - 0.5 * s, 0.3], [0.3, 0.9, 0.2]], 0.9); }
    else if (w === 'pip') { A.hop = Math.max(0, Math.sin(ph * 6.5)) * 0.22; }
    else if (w === 'cap') { arms(CROSS, CROSS, 0.95); A.sway = Math.sin(ph * 1.3) * 0.3; }
    else if (w === 'bo') { arms(HIPS, HIPS, 0.95); A.bow = Math.sin(ph * 2.4) * 0.035; }
    else if (w === 'lola') { A.sway = Math.sin(ph * 1.6) * 0.6; if (Math.sin(ph * 0.9) > 0.55) arms([[0.5, 0.8, 0.2], [0.35 * Math.sin(ph * 9), 1, 0.1]], HIPS, 0.95); else arms(HIPS, HIPS, 0.8); }
    else if (kid.mood > 0) { arms(HIPS, HIPS, 0.8); A.sway = Math.sin(ph * 22) * 0.12 * kid.mood; }
  }
  A.k += ((busy ? 0 : goal) - A.k) * Math.min(1, dt * (busy ? 14 : 9)); const red = clamp((kid.red || 0) + ((kid.who === 'ray' ? kid.mood / 3 : 0) - (kid.red || 0)) * Math.min(1, dt * 4), 0, 1); if (red !== kid.red) { kid.red = red; for (const m of kid.mats) { m.emissive.setRGB(1 + 0.9 * red, 1 - 0.75 * red, 1 - 0.75 * red); m.color.setRGB(1, 1 - 0.35 * red, 1 - 0.4 * red); } }
  return A;
}

// ---------- one ball: from the spiker's hand to the place of arrival. Start, end and time are core's; the hump between them is flat, like a spike ----------
export function ballAt(V, i, b, t, out) {
  const off = V.lanes > 1 ? (i ? 0.5 : -0.5) * V.k.half : 0, s = Math.max(0, (t - b.hitAt) / b.flight); V.at(i, b.tx, b.ty, out); const x0 = off + b.x0 * V.spread, z0 = KZ + SPIKE_AT, th = t - b.hitAt;
  if (th < 0) return out.set(x0, SPIKE_Y - 1.5 * th * th + 0.1 * -th, z0);   // tossed up, coming down onto the hand
  const hump = (b.shot === 'lob' ? (V.por ? 1.0 : 0.75) : b.shot === 'smash' ? 0.12 : b.feint ? 0.5 : 0.36) * b.flight * 4 * s * (1 - s), wind = b.wind * 0.35 * s * (1 - s) - (b.shot === 'curve' ? ((ringAt(b, t, rA).x - b.tx) * s + b.bend * 1.5 * s * (1 - s)) * V.k.sx : 0); return out.set(lerp(x0, out.x, s) - wind, lerp(SPIKE_Y, out.y, s) + (s < 1 ? hump : hump * 0.6), lerp(z0, KZ, s));
}

const rA = { x: 0, y: 0 }; const g1 = new T.Color(), g2 = new T.Color(), tA = new T.Vector3(), tB = new T.Vector3(), tS = new T.Vector3();
// the way the ball has come: a ribbon from the spiker's hand, thin and faint there, as wide as the ball's middle and bright behind the ball
function drawTrail(V, m, i, b, t, r, e) {
  m.visible = true; const P = m.geometry.attributes.position, C = m.geometry.attributes.color, from = Math.min(t - 0.03, Math.max(b.hitAt + 0.07, t - 0.8)), por = V.por ? 1 : 0; ballAt(V, i, b, from, tA);
  for (let j = 0; j <= TRAIL; j++) { const u = j / TRAIL, tt = lerp(from, t - 0.012, u); ballAt(V, i, b, tt, tA); ballAt(V, i, b, tt + 0.02, tB); tS.copy(tB).sub(tA).cross(tB.copy(V.camera.position).sub(tA)).normalize().multiplyScalar(r * (por ? lerp(0.05, 0.42, u ** 2.6) : lerp(0.1, 0.46, u))); P.setXYZ(j * 2, tA.x + tS.x, tA.y + tS.y, tA.z + tS.z); P.setXYZ(j * 2 + 1, tA.x - tS.x, tA.y - tS.y, tA.z - tS.z); const a = (por ? lerp(0.1, 0.9, u ** 2) : lerp(0.22, 0.9, u)) * lerp(0.6, 1, e); C.setXYZW(j * 2, 1, 0.93, lerp(0.55, 0.85, u), a); C.setXYZW(j * 2 + 1, 1, 0.8, 0.3, a); }
  P.needsUpdate = C.needsUpdate = true;
}

// a ball in the hand lies exactly on the closed hand's fingers (models/build-hands.mjs: BALL), a heavy one between both hands
function holdBall(V, ball, hs, heavy) { ball.position.set(0, 0, 0); hs.forEach((h) => ball.position.add(h.hold)); ball.position.divideScalar(hs.length); ball.scale.setScalar(hs[0].size * 0.24 / BALL_R * (heavy ? 1.25 : 1)); if (heavy) { const d = v3.copy(ball.position).sub(V.camera.position).length(), far = d + BALL_R * ball.scale.x * 0.6; ball.position.copy(V.camera.position).addScaledVector(v3, far / d); ball.scale.multiplyScalar(far / d); }   // the big one sits a little deeper, or it would swallow the fingers
  V.heldAt.copy(ball.position); V.heldR = BALL_R * ball.scale.x; }

// flames in steps, like everything here: tongues of stacked squares that lick up one ball's height, a yellow heart in an orange and a red coat
const TONGUES = 11, STEPS = 9, FIRE = [0xe8300a, 0xff7a0c, 0xffd034].map((c) => new T.Color(c));
function flames(V, c, r, t, k = 1) {
  const m = V.flames, P = m.geometry.attributes.position; m.visible = true; let n = 0; const back = v3.copy(c).sub(V.camera.position).normalize();
  for (let l = 0; l < 3; l++) for (let j = 0; j < TONGUES; j++) { const w = j / (TONGUES - 1) * 2 - 1, a = w * 1.75, H = r * k * [2.0, 1.45, 0.85][l] * (1 - 0.5 * w * w) * (0.72 + 0.28 * Math.sin(t * (9 + (j * 7) % 5) + j * 2.4)), W = r * [0.36, 0.26, 0.17][l], bx = c.x + Math.sin(a) * r * 0.86, by = c.y + Math.cos(a) * r * 0.8, d = 0.05 - l * 0.012;
    for (let s = 0; s < STEPS; s++) { const u = s / STEPS, h = W * (1 - u) ** 0.8 * 0.5, x = bx - Math.sin(a) * r * 0.35 * u + Math.sin(t * 11 + j * 1.7 - u * 4) * r * 0.2 * u, y0 = by + H * u, y1 = by + H * (s + 1) / STEPS; for (const [X, Y] of [[x - h, y0], [x + h, y0], [x + h, y1], [x - h, y1]]) P.setXYZ(n++, X + back.x * d, Y + back.y * d, c.z + back.z * d); } }
  P.needsUpdate = true;
}

// after three catches in a row the ball burns in the closed hand until it is thrown (or let go); then it flies at its spiker
function drawFire(V, S, dt) {
  const L = S.lanes[0], f = V.fire, B = L.burning; f.visible = V.flames.visible = false; V.fireOn = !!B; V.fireT = (V.fireT || 0) + dt; let glow = 0;
  if (!B) { for (const [i, g] of V.throws) if (g.age < FLY) { const u = g.age / FLY, k = V.spikers[i].root.position; f.visible = true; f.scale.setScalar(lerp(0.6, 1.1, u)); f.position.set(lerp(g.from.x, k.x, u), lerp(g.from.y, k.y + 1.4, u) + 0.9 * u * (1 - u), lerp(g.from.z, k.z, u)); f.rotation.x -= 22 * dt; flames(V, f.position, BALL_R * f.scale.x, V.fireT, 1.3); for (let j = 0; j < 3 && V.bit.length < 200; j++) V.bit.push({ x: f.position.x + (Math.random() - 0.5) * 0.25, y: f.position.y + (Math.random() - 0.5) * 0.25, z: f.position.z + 0.1, vx: 0, vy: 0.5, vz: 0, s: 0.05 + 0.1 * Math.random(), t: 0, life: 0.3, col: [0xf23a06, 0xff7a0c, 0xffc21f][j], g: 0, hot: 1 }); } }
  else {
    let hs = V.hands[0].filter((h) => h.fire); if (!hs.length) { const x = V.at(0, B.x, B.y, v1).x, h = V.hands[0].reduce((a, q) => (Math.abs(q.pos.x - x) < Math.abs(a.pos.x - x) ? q : a)); h.fire = true; hs = [h]; }
    if (hs.length > 1 && hs[0].pos.distanceTo(hs[1].pos) > 0.75) { const x = V.at(0, B.x, B.y, v1).x; hs.sort((a, b) => Math.abs(a.pos.x - x) - Math.abs(b.pos.x - x)); hs.pop().fire = false; }   // between the hands only while they are together
    f.visible = true; holdBall(V, f, hs, B.kind === 'heavy'); (V.fireAt ||= new T.Vector3()).copy(f.position); f.rotation.y += dt * 1.5; f.material.emissiveIntensity = 0.5 + 0.16 * Math.sin(S.t * 22); glow = 0.8 + 0.2 * Math.sin(V.fireT * 17); flames(V, f.position, BALL_R * f.scale.x, V.fireT);
    for (let i = 0; i < 1 && V.bit.length < 60 && dt; i++) V.bit.push({ x: f.position.x + (Math.random() - 0.5) * 0.3, y: f.position.y + 0.2, z: f.position.z, vx: (Math.random() - 0.5) * 0.4, vy: 0.6 + Math.random() * 0.6, vz: 0, s: 0.012 + Math.random() * 0.014, t: 0, life: 0.5, col: 0xffb01e, g: -1, hot: 1 });
  }
  V.glow.value.w = glow; if (glow) { v1.copy(f.position).applyMatrix4(V.camera.matrixWorldInverse); V.glow.value.set(v1.x, v1.y, v1.z, glow); }
}

/** One hand at `at`, its sleeve running to `elbow` (which must lie outside the picture; this vector is used up), size s, turned about its own length. up, tilt: how far it stands up or leans to a side. */
export function seatHand(V, h, at, elbow, s, turn, up = 0.75, tilt = 0) {
  const f = NEAR;
  // the hand: half along the arm, half upright, turned in a little, leaning towards the ball
  v3.copy(at).sub(elbow).normalize(); v3.z *= 0.35; v3.y += up; v3.x += tilt; v3.normalize(); q1.setFromUnitVectors(UP, v3); h.g.quaternion.copy(q1); q1.setFromAxisAngle(UP, turn); h.g.quaternion.multiply(q1);
  h.g.position.copy(V.camera.position).lerp(at, f); h.g.scale.setScalar(s * f); h.g.updateMatrixWorld();
  v3.set(0, -0.15, -0.005).applyMatrix4(h.g.matrixWorld); elbow.sub(V.camera.position).multiplyScalar(f).add(V.camera.position); const len = v3.distanceTo(elbow); h.arm.position.copy(v3); elbow.sub(v3).normalize().negate(); h.arm.quaternion.setFromUnitVectors(UP, elbow); h.arm.scale.set(s * f, len, s * f); h.sleeve ||= (() => { let q = null; h.arm.traverse((o) => { if (o.isMesh) q = o.material; }); return q; })(); if (h.sleeve?.userData.len) h.sleeve.userData.len.value = len; h.size = s * f; h.hold.set(0, 0.09, -0.255).applyMatrix4(h.g.matrixWorld);
}

export function place(V, S, dt = 0.016) {
  const cam = V.camera.position; S.lanes[0].spikers?.forEach((s, i) => { if (s.out > S.t && V.throws.get(i)?.until !== s.out) V.throws.set(i, { age: S.t - (s.out - SPIKER_OUT), until: s.out, from: V.fireAt ? V.fireAt.clone() : new T.Vector3(0, 1.2, KZ) }); });
  for (const g of V.throws.values()) g.age += dt; V.calm = clamp((V.calm || 0) + (V.quiet ? dt * 9 : -dt * 4), 0, 1);   // V.quiet: the play page holds the match for the fall into the sea; rings and trails step back
  let n = 0, trails = 0; drawBoard(V, S);
  const kidOf = new Map(); S.lanes.forEach((L, i) => { for (const b of L.balls) if (S.t > b.hitAt - 1.1 && S.t < b.hitAt + 1.2) { const k = b.spiker ?? b.id % 3, o = kidOf.get(k); if (!o || Math.abs(S.t - b.hitAt) < Math.abs(S.t - o.b.hitAt)) kidOf.set(k, { b, i }); } });
  if (S.rules?.who) V.seat(S.rules.who); V.leaving = V.leaving.filter((q) => { q.t += dt / 0.9; const k = q.kid, r = k.root; if (q.t >= 1) { r.visible = k.blob.visible = false; return false; } r.position.x += (q.i === 0 ? -1 : 1) * dt * (V.por ? 5 : 11); r.rotation.y = q.i === 0 ? -1.4 : 1.4; r.position.y = Math.abs(Math.sin(q.t * 16)) * 0.15; k.blob.position.x = r.position.x; return true; });
  V.spikers.forEach((kid, k) => { if (!kid) return; const o = kidOf.get(k); poseSpiker(V, kid, o?.b, S, V.lanes > 1 && o ? (o.i ? 0.8 : -0.8) : 0, dt); });
  if (S.lanes[0].burning) V.burnt = S.lanes[0].burning.id;   // this ball is drawn by drawFire, and after the throw not at all
  S.lanes.forEach((L, i) => {
    const live = L.balls.filter((b) => (b.state === 'run' || b.state === 'fly') && !b.touched).sort((a, b) => arriveAt(a) - arriveAt(b));
    const insides = new Set();
    V.hands[i].forEach((h, k) => {
      const at = L.hands[k]; let got = L.balls.find((b) => b.touched && (b.id !== V.burnt || L.burning) && b.caughtAt != null && S.t - b.caughtAt < 0.32 && Math.hypot(at.x - b.tx, at.y - b.ty) < 0.75); if (got && got.kind !== 'heavy' && Math.hypot(at.x - got.tx, at.y - got.ty) > Math.hypot(L.hands[1 - k].x - got.tx, L.hands[1 - k].y - got.ty)) got = null; h.got = got || (L.burning ? h.got : null);   // one hand for a normal ball: the nearer one
      const near = live.length && arriveAt(live[0]) - S.t < 0.75 && Math.hypot(at.x - live[0].tx, at.y - live[0].ty) < 1.0 ? 1 : 0, inside = live.find((b) => Math.hypot(at.x - b.tx, at.y - b.ty) < (b.kind === 'heavy' ? HEAVY_R : HAND_R)); if (inside) insides.add(inside);
      const fire = L.burning && (h.fire || L.burning.id === h.got?.id); h.fire = !!fire; const want = got || fire ? 0 : near || inside ? 1 : 2; if (want !== h.o) { h.o = want; h.pop = 1; if (got) V.cheer = 1; } h.pop = Math.max(0, h.pop - dt * 6);
      h.reach += ((want === 1 ? 1 : 0) - h.reach) * Math.min(1, dt * 10);
      h.g.visible = h.arm.visible = true; h.a.visible = h.o === 1; h.b.visible = h.o === 0; h.c.visible = h.o === 2; const side = k ? 1 : -1, off = V.lanes > 1 ? (i ? 0.5 : -0.5) * V.k.half : 0; V.at(i, at.x, at.y, v1, true); // the palm goes to the ball: from the last tenth of a second before it comes, and as long as it is held, the hand slides so that the ball lies in the palm where the ball really is
      const o2 = L.hands[1 - k], mine = (b) => b.kind === 'heavy' || Math.hypot(at.x - b.tx, at.y - b.ty) <= Math.hypot(o2.x - b.tx, o2.y - b.ty), meet = got && mine(got) ? got : inside && arriveAt(inside) - S.t < 0.1 && mine(inside) ? inside : null; if (meet) { V.at(i, meet.tx, meet.ty, h.to ||= new T.Vector3()); h.big = meet.kind === 'heavy'; } h.snap = clamp((h.snap || 0) + (meet ? dt * 14 : fire ? 0 : -dt * 7), 0, 1);
      if (h.snap > 0 && h.to) { v3.set(h.to.x + (h.big ? side * 0.27 : 0) - (h.offX || 0), h.to.y - (h.offY || 0), h.to.z); v1.lerp(v3, h.snap * h.snap * (3 - 2 * h.snap)); }
      h.pos.copy(v1);
      // the elbow: outside the picture, past the lower corner on this hand's side and nearer to you, so the sleeve always leaves over the edge
      if (V.por) v2.set(off + lerp(v1.x - off, side * V.k.half, 0.62), V.k.low - 0.45, KZ + 0.62); else v2.set(off + lerp(v1.x - off, side * 1.5, 0.45), V.k.low - 0.55, KZ + 0.55);
      const s = (V.por ? 1.5 : 1.55) * (1 + 0.09 * h.pop) * (1 + 0.06 * h.reach) * (V.lanes > 1 ? 0.8 : 1);
      seatHand(V, h, v1, v2, s, side * (h.o ? -0.4 + 0.12 * h.reach : 0.06));
      { const f = (KZ - cam.z) / (h.hold.z - cam.z); h.offY = cam.y + (h.hold.y - cam.y) * f - h.pos.y; h.offX = h.big ? 0 : cam.x + (h.hold.x - cam.x) * f - h.pos.x; }   // where a ball in this palm is seen, against where the hand was put
    });
    for (const b of L.balls) {
      const flying = (b.state === 'fly' || b.state === 'run') && !b.touched, held = b.touched && b.caughtAt != null && S.t - b.caughtAt < 0.32 && V.burnt !== b.id, past = b.state === 'done' && S.t - arriveAt(b) < 0.7; if (!flying && !held && !past) continue;
      const slot = n++ % 8, ball = V.balls[slot], m = V.marks[slot], left = arriveAt(b) - S.t, first = b === live[0], big = b.kind === 'heavy' ? 1.3 : 1, toss = b.hitAt - S.t;
      ball.castShadow = !held; ball.visible = (b.state === 'fly' || held || past || toss < 0.55) && (held || V.calm < 0.9); ball.material = V.mats[b.kind]; ball.scale.setScalar(big * (V.por ? 0.9 : 1) / (V.lanes > 1 ? 1.35 : 1) * (held ? 1 : 1 - 0.9 * V.calm)); ballAt(V, i, b, S.t, ball.position);
      if (held) { const hs = b.kind === 'heavy' ? V.hands[i] : V.hands[i].filter((h) => h.got === b).slice(0, 1); if (hs.length) holdBall(V, ball, hs, b.kind === 'heavy'); }
      else { const w = b.kind === 'heavy' ? 5 : 8; ball.rotation.x += w * dt; ball.rotation.y += w * 0.35 * dt; }
      // ONE ring, at the place of arrival, closing onto the ball; a later ball's ring is smaller and paler
      ringAt(b, S.t, rA); m.visible = flying && left > -0.02 && (first || b === live[1]) && (!b.hide || V.tell || S.t >= b.showAt); const u = clamp(left / 1.5, 0, 1); V.at(i, rA.x, rA.y, v2); m.position.copy(v2); m.position.z += 0.01; let e = V.rank.get(b) ?? (first ? 1 : 0); e += ((first ? 1 : 0) - e) * Math.min(1, dt * 7); V.rank.set(b, e); m.scale.setScalar(BALL_R * ball.scale.x * lerp(0.75 + 0.1 * u, 1.14 + 0.62 * u, e)); const inside = insides.has(b), op = lerp(0.42, lerp(1, 0.6, u), e) * (1 - V.calm) * (L.burning && left > 0.6 ? 0.45 : 1); if (V.calm > 0.98) m.visible = false; g2.setHex(b.kind === 'heavy' ? 0xff8a1e : 0xffb917).lerp(g1.setHex(0xffe36b), (1 - u) * e); if (inside) g2.setHex(left < 0.55 ? 0x74ff9c : 0xfffbe6); m.userData.c.lerp(g2, Math.min(1, dt * 16)); m.userData.gold.material.opacity = op; m.userData.rim.material.opacity = op * 0.75;
      m.userData.gold.material.color.copy(m.userData.c); m.userData.glow.material.color.copy(m.userData.c); m.userData.glow.material.opacity = e * (inside ? 0.35 : 0.4 * (1 - u)) * (1 - V.calm);
      if (b.state === 'fly' && !b.touched && trails < 3 && V.calm < 0.5) drawTrail(V, V.trails[trails++], i, b, S.t, BALL_R * ball.scale.x, e);
    }
  });
  drawFire(V, S, dt);
  for (let j = trails; j < 3; j++) V.trails[j].visible = false;
  V.moveBits(dt); V.weather(dt);
  for (let j = Math.min(n, 8); j < 8; j++) V.balls[j].visible = V.marks[j].visible = false;
}
