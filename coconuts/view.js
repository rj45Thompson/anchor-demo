// Coconuts: draws a round (rules.js) and decides nothing. FIRST PERSON on Saltwater Slam's beach (volley/world.js), turned to the sea: a breaker in front, a jetty with the crowd on each side, the sky is the field.
// const V = await createView(canvas, W, H); each frame: place(V, R, events of R.update, dt); V.frame(t, dt). On resize V.fit(W, H, ratio). V.toField(px, py) = a finger in the field's metres (rules.js FIELD).
// Everything is made once and reused: 18 things, 16 halves, 2 ribbons, one cloud of drops, one of dots. V.lastCut = where the last thing was cut (world). V.hold = seconds the things stand still after a hit (the rules go on).
// V.missed = { S, line } shows the best line you missed over its shape, V.missed = null ends that.
import * as T from 'three';
import * as beach from '../volley/world.js';
import { loadHands, makeHands, seatHand, frontOnly, fanFront } from '../beachkeeper/view.js';
import { makeFans } from '../kit/fans.js';
import { thingGeometries, breaker, shallows, boat, slime, whale } from './things.js';
import { cove } from './cove.js';
import { harbour } from './harbour.js';
import { RISE, INK, BIG_HITS } from './rules.js';

const SURF = -10.4, DEPTH = 1.75, SEG = 56, DROPS = 520, DOTS = 150, ARMS = 9, JOINTS = 8;   // where the wave stands; how far before the eye things are cut
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, u) => a + (b - a) * u, ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), m4 = new T.Matrix4(), q1 = new T.Quaternion(), e1 = new T.Euler(), tint = new T.Color(), AXIS = new T.Vector3(0, 0, 1);
let sd = 5; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;   // looks only, never the rules
const SKIP = ['volleyball', 'cooler', 'boardwalk-lamp-post', 'rooftop-skyscraper-a', 'rooftop-skyscraper-b', 'girl', 'boy', 'ginger', 'blonde', 'scoreboard-frame', 'bleachers', 'net-and-posts', 'parasol'];

// the ribbon: water in small squares like everything here, clear turquoise in the middle, torn white foam at both edges; dull: thin grey-blue, no foam
const water = (c) => c.map((h) => { const k = new T.Color().setHex(h, T.LinearSRGBColorSpace); return new T.Vector3(k.r, k.g, k.b); }), SEA = [0x0899c4, 0x0fc4d6, 0x5cedeb, 0xd9ffff], WATER = water(SEA);
const ribbonMat = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uT: { value: 0 }, uDull: { value: 0 }, uA: { value: 1 }, uC: { value: WATER } },
  vertexShader: 'attribute vec3 aR; varying vec3 vR; void main() { vR = aR; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float uT, uDull, uA; uniform vec3 uC[4]; varying vec3 vR;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() { float w = max(vR.z, 0.004), c = 0.0135; vec2 g = floor(vec2(vR.x, vR.y * w) / c); float v = clamp((g.y + 0.5) * c / w, -1.0, 1.0), a = abs(v), k = g.x;
  float n = h(vec2(floor(k / 3.0), sign(v))), n2 = h(vec2(floor((k - floor(uT * 40.0)) / 7.0), g.y)), n3 = h(vec2(floor((k - floor(uT * 60.0)) / 4.0), g.y + 9.0));
  if (a > 0.80 + 0.22 * n) discard;
  vec3 col = mix(uC[0], uC[1], step(0.45, n2)); col = mix(col, uC[2], step(a, 0.38) * step(0.35, n3)); col = mix(col, uC[3], step(a, 0.16) * step(0.3, n2));
  float foam = max(step(0.52 + 0.24 * n3, a), step(0.93, n2)); col = mix(col, mix(mix(vec3(1.0), uC[3], 0.75), vec3(1.0), step(0.3, n3)), foam);
  col *= mix(0.80, 1.06, step(-0.35, v) * 0.6 + step(0.25, v) * 0.4);   // round: light from above, shade below
  col = mix(col, mix(vec3(0.36, 0.47, 0.56), vec3(0.52, 0.62, 0.70), step(0.5, n2)), uDull);
  gl_FragColor = vec4(col, uA * mix(mix(0.93, 1.0, foam), 0.62, uDull));
}` });

// white stays white in this warm light: foam, milk and flesh get a lift, darker colours a small one; both keep their shades
const bright = (m, all = 0) => { m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `float lk = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)); outgoingLight += diffuseColor.rgb * (${all.toFixed(2)} + lk * lk * vec3(0.62, 0.78, 0.98));\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'coco' + all; return m; };

export async function createView(canvas, W, H, { onProgress } = {}) {
  const [, hands] = await Promise.all([beach.init(canvas, onProgress, SKIP), loadHands(['hand-flat', 'hand-rest'])]), P = beach.parts(), { scene, camera, renderer } = P;
  const V = { lanes: 1, P, scene, camera, renderer, cheer: 0.7, t: 0, drop: [], halves: [], strokes: [], hold: 0, surge: 0, missed: null, lastCut: new T.Vector3(), done: new WeakMap(), away: new WeakMap(), grow: 0 };
  // ---- of Saltwater's beach stay sand, sea, palms, one gull, sky and light
  { const keep = new Set([P.shore, P.water, P.sun, P.hemi, P.gulls[0]]); for (const o of scene.children) { if (o.material === P.sandMat) V.sand = o; else if (!keep.has(o)) o.visible = false; } P.shore.children.forEach((o, i) => { o.visible = i === 2 || i === 3; }); V.sand.position.z = SURF + 22.4; }
  P.sun.position.set(8, 11, 2); P.sun.target.position.set(0, 0, -9); scene.add(P.sun.target); P.sun.intensity = 2.9; P.sun.color.set(0xffe6b0); P.hemi.intensity = 1.1; Object.assign(P.sun.shadow.camera, { left: -12, right: 12, top: 11, bottom: -9 }); P.sun.shadow.camera.updateProjectionMatrix(); P.sun.shadow.bias = -0.0006; renderer.shadowMap.type = T.PCFShadowMap; P.sun.shadow.radius = 2.5;
  { const g = frontOnly(P.water.geometry.toNonIndexed(), -0.5, -0.5), n = g.attributes.normal, keep = []; for (let i = 0; i < n.count; i += 3) if (Math.abs(n.getX(i)) < 0.5) keep.push(i, i + 1, i + 2); g.setIndex(keep); P.water.geometry = g; }
  // the sea: cubes that grow with the distance, so near ones are small; it climbs a little so that the eye sees it over the breaker. A path of light under the sun
  V.sea = P.waterData.map((q, i) => { const j = (i / 48) | 0, c = 0.62 * 1.16 ** j, z = SURF - 0.6 - 0.62 * (1.16 ** j - 1) / 0.16; return { x: ((i % 48) - 23.5 + (j * 0.37) % 1) * c * 1.35, y: -0.55 + 0.115 * (SURF - z), z, c, k: q.k, j }; });
  V.sea.forEach((q, i) => { const u = q.j / 15, a = [0x43c9f0, 0x2fbbec, 0x55d6f4][i % 3], b = [0x1a9fe6, 0x1790da, 0x27aeea][i % 3]; P.water.setColorAt(i, new T.Color(a).lerp(new T.Color(b), u).lerp(new T.Color(0x8fe2ff), Math.max(0, 0.25 - Math.abs(q.x / -q.z - 0.12) * 3))); }); P.water.instanceColor.needsUpdate = true;
  const vox = bright(new T.MeshLambertMaterial({ vertexColors: true })), add = (g, cast = false) => { const o = new T.Mesh(g, vox); o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o; };
  V.wave = add(breaker(T), true); V.wave.position.set(1.2, -0.12, SURF); V.shal = add(shallows(T)); V.shal.scale.y = 0.25; V.shal.position.set(2.35, -0.015, SURF + 0.2);
  { const g = boat(T); V.boats = [add(g), add(g)]; }
  // ---- two jetties, each with its own crowd: planks, posts and small flags, one draw call for all the wood
  { const B = [], bx = (...a) => B.push(a), WOOD = [0xc98a4a, 0xb87838, 0xd89c5a, 0xa86a30], LEN = 15; for (let i = 0; i < LEN / 0.42; i++) bx(0, 0.98 + 0.02 * rnd(), -i * 0.42, 2.5 + 0.12 * rnd(), 0.12, 0.37, WOOD[(rnd() * 4) | 0]);
    for (const s of [-1, 1]) { bx(s * 1.05, 0.84, -LEN / 2, 0.16, 0.18, LEN, 0x8a5426); for (let i = 0; i < 7; i++) bx(s * 1.12, 0.2, -0.2 - i * 2.4, 0.26, 2.0 + 0.3 * rnd(), 0.26, i % 2 ? 0x8f5828 : 0x7c4a20); }
    bx(0, 0.62, 0.02, 2.5, 0.3, 0.14, 0x9a5f2c); for (let i = 0; i < 9; i++) bx(-1.02 + i * 0.255, 0.62 - 0.05 * Math.sin(i / 8 * Math.PI), 0.12, 0.17, 0.2, 0.03, [0xe8503f, 0xffc928, 0x2187d8, 0x3ecf6e][i % 4]);
    const im = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial(), B.length * 2); im.receiveShadow = true; im.frustumCulled = false; B.forEach((b, i) => { im.setColorAt(i, tint.set(b[6])); im.setColorAt(i + B.length, tint.set(b[6])); }); scene.add(im); V.paintJetty = (f) => { B.forEach((b, i) => { const c = f ? f(b, i) : b[6]; im.setColorAt(i, tint.set(c)); im.setColorAt(i + B.length, tint.set(c)); }); im.instanceColor.needsUpdate = true; };
    const spots = []; for (let i = 0; i < 13; i++) for (const x of [-0.72, 0.05, 0.75]) if (rnd() > 0.06) spots.push([x + 0.16 * (rnd() - 0.5), -0.35 - i * 1.08 - (x > 0 ? 0.3 : 0) + 0.2 * rnd(), rnd()]);
    V.setJetty = (x, z, turn, s) => { const key = [x, z, turn, s].join(); if (key === V.jk) return; V.jk = key; const o = new T.Object3D(), M = [1, -1].map((k) => { o.position.set(x * k, 0, z); o.rotation.y = -turn * k; o.scale.setScalar(s); o.updateMatrix(); return o.matrix.clone(); }); M.forEach((m, k) => B.forEach((b, i) => im.setMatrixAt(i + k * B.length, m4.makeScale(b[3], b[4], b[5]).setPosition(b[0], b[1], b[2]).premultiply(m)))); im.instanceMatrix.needsUpdate = true;
      const list = M.flatMap((m, k) => spots.map(([a, b, r]) => { v1.set(k ? -a : a, 1.06, b).applyMatrix4(m); return { x: v1.x, y: v1.y, z: v1.z, s: 1.32 * s, ry: (k ? 0.5 : -0.5) + 0.5 * (r - 0.5) }; })).sort((a, b) => b.z - a.z); if (V.crowd) { scene.remove(V.crowd.mesh); V.crowd.mesh.geometry.dispose(); } V.crowd = makeFans(T, list, { haze: [0xb9d8dc, 0.03], lift: 0.02 }); V.crowd.mesh.geometry = fanFront(V.crowd.mesh.geometry); scene.add(V.crowd.mesh); }; }
  makeHands(V, [hands[0], hands[0], hands[1], hands[2]]); V.hands[0].forEach((h, k) => { h.p = [k ? 0.62 : -0.62, 0.1]; h.sink = 0; fadeArm(h); });   // flat to cut, relaxed to rest
  // ---- the things, their halves, the jellyfish's arms, slime for a stung eye
  const G = V.G = thingGeometries(T), tm = bright(new T.MeshLambertMaterial({ vertexColors: true }), 0.3);
  const pool = (n, f) => Array.from({ length: n }, () => { const m = f(); m.visible = false; scene.add(m); return m; }), mesh = () => { const m = new T.Mesh(G.nut.whole, tm); m.castShadow = true; return m; };
  V.things = pool(18, mesh); V.half = pool(16, mesh); V.lid = pool(2, mesh); V.tm = tm; V.glowM = bright(new T.MeshLambertMaterial({ vertexColors: true }), 0.75); [V.slime] = pool(1, () => new T.Mesh(slime(T), V.glowM)); V.slime.renderOrder = 6;
  const cloud = (n, m) => { const o = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), m, n); o.frustumCulled = false; o.setColorAt(0, tint.set(0xffffff)); o.count = 0; scene.add(o); return o; }; V.arms = cloud(2 * ARMS * JOINTS + 24, new T.MeshBasicMaterial({ toneMapped: false })); V.dots = cloud(DOTS, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }));
  { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(255,120,250,.75)'); r.addColorStop(0.35, 'rgba(214,60,255,.4)'); r.addColorStop(1, 'rgba(190,40,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const sm = new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }); V.halo = pool(2, () => new T.Sprite(sm)); }
  // ---- ribbons and drops
  V.rib = pool(2, () => { const g = new T.BufferGeometry(), idx = []; for (let i = 0; i < SEG; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(idx); for (const n of ['position', 'aR']) g.setAttribute(n, new T.BufferAttribute(new Float32Array((SEG + 1) * 6), 3)); const m = new T.Mesh(g, ribbonMat()); m.frustumCulled = false; m.renderOrder = 5; return m; });
  V.wet = cloud(DROPS + 40, bright(new T.MeshLambertMaterial(), 0.42));
  V.glint = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: 0xfffbe0, toneMapped: false }), 90); V.glint.frustumCulled = false; scene.add(V.glint); V.gl = Array.from({ length: 90 }, () => { const z = SURF - 1.5 - 30 * rnd() ** 1.4; return { z, x: -z * (0.15 + 0.12 * (rnd() + rnd() - 1)) + (rnd() < 0.35 ? (rnd() - 0.5) * 14 : 0), k: rnd() * 6.3, f: 2 + 3 * rnd() }; });

  V.fit = (w, h, ratio = Math.min(2, devicePixelRatio || 1)) => {
    beach.resize(w, h, ratio, h > w); V.W = w; V.H = h; const a = w / h, por = V.por = a < 1.1;
    camera.near = 0.08; camera.zoom = 1; camera.fov = por ? 74 : 58; camera.aspect = a; camera.position.set(0, por ? 1.75 : 1.7, SURF + (por ? 7.6 : 7.3)); camera.rotation.set(por ? 0.24 : 0.12, 0, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    V.unit = 2 * DEPTH * Math.tan(camera.fov * Math.PI / 360);   // height of the picture where things are cut, in metres
    V.size = V.unit * (por ? 0.125 : 0.152) / 2; V.size0 = V.size; const s = P.shore.children, put = (o, x, z, k) => { o.position.x = x; o.position.z = z; o.scale.setScalar(k); };
    put(s[2], por ? -5.0 : -9.2, SURF + (por ? -0.6 : 0.4), 6.6); put(s[3], por ? 5.15 : 9.9, SURF + (por ? -0.9 : 0.2), 6.8); V.setJetty(por ? 3.0 : 7.5, SURF + 0.4, por ? 0.2 : 0.5, por ? 0.95 : 1);
    V.boats[0].position.set(por ? 2.2 : 1.4, 1.75, SURF - 21); V.boats[0].rotation.y = 0.35; V.boats[1].position.set(por ? -4.6 : 11.5, 3.0, SURF - 32); V.boats[1].rotation.y = -0.4;
    if (scene.background?.isTexture) { scene.background.repeat.x = por ? 0.36 : 1; scene.background.offset.x = por ? 0.3 : 0; }
  };
  const FX = () => (V.por ? 0.95 : 0.76 + 0.17 * V.grow), LO = () => (V.por ? -0.5 : -0.42), HI = () => (V.por ? 0.72 : 0.56 + 0.06 * V.grow);
  /** A place of the field (rules.js) in the world. */
  V.at = (x, y, out, d = DEPTH) => { out.set(x / 1.5 * FX(), lerp(LO(), HI(), (y - 0.1) / 1.9), 0.5).unproject(camera).sub(camera.position); v3.set(0, 0, -1).applyQuaternion(camera.quaternion); return out.multiplyScalar(d / out.dot(v3)).add(camera.position); };
  V.toField = (px, py) => [clamp((px / V.W * 2 - 1) / FX() * 1.5, -1.5, 1.5), clamp(0.1 + 1.9 * (1 - 2 * py / V.H - LO()) / (HI() - LO()), 0.1, 2)];
  /** Drops: thrown at p with a speed in metres a second; they fall by their own weight and shrink. */
  V.spray = (p, vx, vy, vz, s, col, life = 0.7, g = 3.2) => { if (V.drop.length < DROPS) V.drop.push({ x: p.x, y: p.y, z: p.z, vx, vy, vz, s, col, life, t: 0, g, r: rnd() * 6 }); };
  V.frame = (t, dt) => {
    V.weather?.(dt);
    V.sea.forEach((q, i) => { m4.makeScale(q.c * 1.36, 0.9 * q.c + 0.5, q.c * 1.05).setPosition(q.x, q.y - 0.45 * q.c - 0.1 + Math.sin(t * 1.5 + q.k + q.z * 0.3) * 0.07 * (1 + q.c), q.z); P.water.setMatrixAt(i, m4); }); P.water.instanceMatrix.needsUpdate = true;
    V.surge = Math.max(0, V.surge - dt * 1.4); V.wave.scale.y = 1 + 0.07 * Math.sin(t * 1.9) + 0.4 * ease(V.surge); V.wave.position.z = SURF + 0.12 * Math.sin(t * 1.3); V.shal.position.z = SURF + 0.2 + 0.25 * Math.sin(t * 0.9); V.boats.forEach((b, i) => { b.rotation.z = 0.05 * Math.sin(t * 1.1 + i * 2); });
    V.gl.forEach((g, i) => { const s = Math.max(0, Math.sin(t * g.f + g.k)) * 0.012 * -(g.z - 2); m4.makeScale(s * 1.1, s * 0.4, 1).setPosition(g.x, 0.08 + 0.115 * (SURF - g.z), g.z + 0.6); V.glint.setMatrixAt(i, m4); }); V.glint.instanceMatrix.needsUpdate = true;
    V.crowd.tick(t, dt, Math.min(1, V.cheer), null); P.gulls[0].update(t, Math.max(1 / 240, dt)); renderer.render(scene, camera);
  };
  /** The colour of the water your strokes are made of (modes.js WATERS); none = sea water. */
  V.water = (c) => { water(c || SEA).forEach((v, i) => WATER[i].copy(v)); V.drops = c ? [0xffffff, c[3], c[2], c[1]] : null; };
  V.portrait = (look, size = 150) => { const out = document.createElement('canvas'); out.width = out.height = size; const s2 = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 0.1, 30), sun = new T.DirectionalLight(0xfff0d0, 2.6), grp = new T.Group(), put = (g, y = 0, k = 1) => { const m = new T.Mesh(g, tm); m.position.y = y; m.scale.setScalar(k); grp.add(m); return m; }; sun.position.set(2, 3, 5); s2.add(sun, new T.HemisphereLight(0xffffff, 0xc9a070, 1.5), grp); s2.background = new T.Color(0x3aa7d8);
    if (look === 'whale') put(V.whale.geometry, -0.25, 1.15); else if (look === 'big') { put(V.G.melon.whole, 0, 1.25); } else { put(V.G[look].whole, look === 'mine' ? 0.35 : look === 'chest' ? -0.1 : 0, look === 'chest' ? 0.95 : 1); if (look === 'chest') put(V.G.lid.whole, 0.02, 0.95).position.z = -0.6; if (look === 'mine') for (let a = 0; a < 7; a++) for (let j = 0; j < 6; j++) { const w = a / 7 * 6.283, b = new T.Mesh(new T.BoxGeometry(0.15, 0.2, 0.15), new T.MeshBasicMaterial({ color: [0xff8fe6, 0xc64cf5][(a + j) % 2], toneMapped: false })); b.position.set(Math.cos(w) * 0.6 + 0.1 * Math.sin(j + a), -0.05 - j * 0.19, Math.sin(w) * 0.5); grp.add(b); } }
    grp.rotation.set(0.3, look === 'whale' ? -0.35 : 0.3, 0.06); cam.position.set(0, 0.1, 5.6); cam.lookAt(0, 0, 0); const pr = renderer.getPixelRatio(), vp = [0, 0, size / pr, size / pr]; renderer.setViewport(...vp); renderer.setScissor(...vp); renderer.setScissorTest(true); renderer.render(s2, cam); const cv = renderer.domElement; out.getContext('2d').drawImage(cv, 0, cv.height - size, size, size, 0, 0, size, size); renderer.setScissorTest(false); renderer.setViewport(0, 0, cv.width / pr, cv.height / pr); return out; };
  weather(V, vox); V.fit(W, H); return V;
}

// ---------- the light of a stage: day, gold (low sun), night (moon), storm (rain, lightning). It goes over from one to the next in about a second. And the whale, who comes up behind the breaker
const PLACES = { cove, harbour };
const LIGHT = { harbour: { sun: 2.7, sc: 0xffa868, hemi: 1.05, hc: 0xffc8d0, bg: 0.5, glow: 0.8, gc: 0xff6a4a, moon: 0, rain: 0 }, cove: { sun: 1.7, sc: 0xbfdcff, hemi: 1.15, hc: 0x9ab8f4, bg: 0.11, glow: 0.34, gc: 0x1f7fae, moon: 1, rain: 0 }, day: { sun: 2.9, sc: 0xffe6b0, hemi: 1.1, hc: null, bg: 1, glow: 0, gc: 0xff9a4a, moon: 0, rain: 0 }, gold: { sun: 3.0, sc: 0xffb066, hemi: 1.0, hc: 0xffd9c0, bg: 0.72, glow: 0.62, gc: 0xff7a30, moon: 0, rain: 0 }, night: { sun: 1.5, sc: 0x9fc4ff, hemi: 0.95, hc: 0x86a4e8, bg: 0.13, glow: 0.3, gc: 0x3a56c8, moon: 1, rain: 0 }, storm: { sun: 1.25, sc: 0xb4c4d4, hemi: 1.0, hc: 0x9fb4cc, bg: 0.36, glow: 0.1, gc: 0x54708c, moon: 0, rain: 1 } };
function weather(V, vox) {
  const { scene, P } = V, day = P.hemi.color.clone(), col = (h) => new T.Color(h), now = { ...LIGHT.day, sc: col(LIGHT.day.sc), hc: day.clone(), gc: col(LIGHT.day.gc) }; let flash = 0, busy = 1;
  const c = document.createElement('canvas'); c.width = 1; c.height = 128; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = gr; g.fillRect(0, 0, 1, 128);
  const glow = new T.Mesh(new T.PlaneGeometry(150, 34), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, fog: false, toneMapped: false })); glow.position.set(0, 18, SURF - 46); glow.renderOrder = -2; glow.visible = false; scene.add(glow);
  // the moon and stars: small flat squares
  const M = []; for (let x = -6; x < 6; x++) for (let y = -6; y < 6; y++) { const d = Math.hypot(x + 0.5, y + 0.5), e = Math.hypot(x - 2.2, y - 1.6); if (d < 6) M.push([x * 0.42 + 0, y * 0.42, 0.42, (x * 7 + y * 3) % 5 === 0 || e < 1.6 ? 0xd9e4f2 : 0xfdfbe8]); } for (let i = 0; i < 70; i++) M.push([(rnd() - 0.5) * 70, (rnd() - 0.5) * 24 + 1, 0.12 + 0.14 * rnd(), 0xdfeaff, 1]);
  const moon = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false }), M.length); moon.frustumCulled = false; moon.renderOrder = -1; moon.visible = false; scene.add(moon); const seatMoon = () => { const por = V.por; M.forEach((q, i) => { const s = q[2] * 1.02; m4.makeScale(s, s, 1).setPosition(q[4] ? q[0] * (por ? 0.5 : 1) : q[0] + (por ? 3.4 : 10), (q[4] ? q[1] * (por ? 1.4 : 0.8) + (por ? 20 : 15) : q[1] + (por ? 23 : 15.4)), SURF - 44); moon.setMatrixAt(i, m4); moon.setColorAt(i, tint.set(q[3])); }); moon.instanceMatrix.needsUpdate = moon.instanceColor.needsUpdate = true; };
  const n = 220, rain = new T.InstancedMesh(new T.BoxGeometry(0.012, 0.5, 0.012), new T.MeshBasicMaterial({ color: 0xcfe6f5, transparent: true, opacity: 0.4, depthWrite: false }), n), drop = Array.from({ length: n }, () => ({ x: (rnd() - 0.5) * 11, y: rnd() * 7, z: SURF + 6 - rnd() * 8, v: 13 + rnd() * 6 })), tilt = new T.Quaternion().setFromEuler(new T.Euler(0, 0, -0.16)), one = new T.Vector3(1, 1, 1); rain.frustumCulled = false; rain.visible = false; rain.renderOrder = 9; scene.add(rain);
  V.places = {}; V.light = 'day'; V.flash = () => { flash = 1; busy = 1; }; V.whale = new T.Mesh(whale(T), bright(new T.MeshLambertMaterial({ vertexColors: true }), 0.12)); V.whale.visible = false; V.whale.scale.setScalar(2.1); scene.add(V.whale); V.spout = new T.Vector3(0, 2, SURF - 3.5); const fit = V.fit; V.fit = (...a) => { fit(...a); seatMoon(); for (const q of Object.values(V.places)) q.fit(V.por); };
  V.weather = (dt, snap = false) => {
    // a place has a light of the same name; the one you leave goes first, so that it gives the beach its sand and palms back
    const P2 = PLACES[V.light], here = P2 && (V.places[V.light] ||= Object.assign(P2(T, V, SURF), { fresh: true })); if (here?.fresh) { here.fresh = false; here.fit(V.por); } for (const q of Object.values(V.places)) if (q !== here) q.show(false); if (here) { here.show(true); here.tick(V.t2 = (V.t2 || 0) + dt, dt, Math.min(1, V.cheer)); }
    const L = LIGHT[V.light] || LIGHT.day, k = snap ? 1 : 1 - Math.exp(-dt * 3.2); flash = Math.max(0, flash - dt * 3); let far = flash; for (const q of ['sun', 'hemi', 'bg', 'glow', 'moon', 'rain']) { const d = L[q] - now[q]; far += Math.abs(d); now[q] += d * k; } now.sc.lerp(tint.set(L.sc), k); now.gc.lerp(tint.set(L.gc), k); now.hc.lerp(L.hc ? tint.set(L.hc) : day, k);
    if (far > 0.004 || busy) { busy = far > 0.004 ? 1 : 0; const f = flash * (0.6 + 0.4 * Math.sin(flash * 40)); P.sun.intensity = now.sun + 3 * f; P.sun.color.copy(now.sc); P.hemi.intensity = now.hemi + 1.5 * f; P.hemi.color.copy(now.hc); scene.backgroundIntensity = now.bg + 0.7 * f; glow.visible = now.glow > 0.02; glow.material.opacity = now.glow; glow.material.color.copy(now.gc); moon.visible = now.moon > 0.02; moon.material.opacity = now.moon; rain.visible = now.rain > 0.03; rain.material.opacity = 0.4 * now.rain; }
    if (rain.visible) { drop.forEach((d, i) => { d.y -= d.v * dt; d.x -= d.v * 0.16 * dt; if (d.y < -0.4) { d.y = 6.6; d.x = (rnd() - 0.4) * 11; } m4.compose(v1.set(d.x, d.y, d.z), tilt, one); rain.setMatrixAt(i, m4); }); rain.instanceMatrix.needsUpdate = true; } };
}
/** The whale rises (0.8 s), blows for three seconds and goes down again. */
function drawWhale(V, R, dt) { const w = R.whale, a = w ? R.t - w.t : 99, on = a >= 0 && a < 6 && !V.missed; V.whale.visible = on; if (!on) return; const up = ease(a / 0.8) * (1 - ease((a - 4.6) / 1.1)), x = w.side * (V.por ? 0.9 : 2.6); V.whale.position.set(x, lerp(-2.4, 1.8, up) + 0.08 * Math.sin(a * 3), SURF - 3.4); V.whale.rotation.set(-0.12 + 0.05 * Math.sin(a * 2.4), -w.side * 0.3, 0.05 * Math.sin(a * 2)); V.spout.set(x, V.whale.position.y + 1.2, SURF - 3.4);
  if (dt && up > 0.6 && a < 4.4) for (let i = 0; i < 3; i++) V.spray(v1.set(x + (rnd() - 0.5) * 0.3, V.spout.y, SURF - 3.2), (rnd() - 0.5) * 2.2, 6 + 3 * rnd(), 0.4, 0.14 + 0.2 * rnd(), i ? 0xffffff : 0x7fe9fb, 1.1, 8); }

// what a thing looks like: every sixth coconut is a beach ball (it counts the same); the pufferfish blows itself up at the top; the rules' mine is the jellyfish
const lookOf = (q, t = 0) => (q.type === 'nut' ? (q.id % 6 === 4 ? 'ball' : 'nut') : q.type === 'puff' && t > q.S.top ? 'spiky' : q.type);
const BIG = { nut: 1, ice: 1, star: 1.06, melon: 1.22, big: 2.7, crate: 0.93, gold: 1.15, ball: 1.02, mine: 1.0, chest: 1.5, puff: 0.95, spiky: 1.12, coin: 0.62 }, JUICE = { ice: [0xffffff, 0xbfefff, 0x7fd8ff, 0xffffff], star: [0xfff2b0, 0xffc21f, 0xffffff, 0xf09a12], melon: [0xff4a4a, 0xff7a6a, 0xe5323a, 0xffd0c0], big: [0xff4a4a, 0xff7a6a, 0xe5323a, 0xffd0c0], nut: [0xffffff, 0xe6fbff, 0xffffff, 0xfff3da], crate: [0xd9964a, 0xffc21f, 0x8f5423], ball: [0xffffff, 0xef4136, 0x2187d8, 0xffc928], mine: [0xb23cf0, 0xff9be8], puff: [0xffffff, 0xbdf4ff, 0xffb52b], chest: [0xffc21f, 0xfff2b0, 0xf09a12], gold: [0xffc21f, 0xfff2b0], coin: [0xfff2b0, 0xffc21f] };
// a thing in the world: thrown by the breaker, up in front of you, one breath of rest, down on the sand
function thingAt(V, R, q, out) { const u = R.t - q.S.top, p = R.place(q, R.t * 1000), up = u < -0.2; V.at(p[0], up ? q.y : p[1], out); if (up) { const k = clamp((-u - 0.2) / (RISE - 0.2), 0, 1); out.lerp(q.S.whale ? v2.copy(V.spout) : v2.set(q.x * 1.6, 0.9, SURF), k * k); out.y -= 0.1 * (1 - k); } return out; }

function cutThing(V, R, { type, q, s }) {
  const look = lookOf(q), a = s.pts.at(-1), b = s.pts.at(-2) || s.pts[0]; V.at(a[0], a[1], v1); V.at(b[0], b[1], v2); const ang = Math.atan2(v1.y - v2.y, v1.x - v2.x), sp = Math.min(3.4, v1.distanceTo(v2) / Math.max(0.01, (a[2] - b[2]) / 1000)), at = thingAt(V, R, q, new T.Vector3()), r = V.size * BIG[look] * roomy(V, q.S), c = Math.cos(ang), n = Math.sin(ang), J = JUICE[look]; V.lastCut.copy(at);
  if (type === 'mine' || type === 'prick' || look === 'puff') { burst(V, at, J, 40, r); return; } if (look === 'chest' || look === 'gold') { burst(V, at, J, 16, r); return; }   // the fish goes up in bubbles, nobody cuts a fish in two
  // the half that falls also falls back along the line, so nothing hides behind your palm
  for (const k of [-1, 1]) { V.halves.push({ look, k, ang, t: 0, r, p: at.clone().add(v2.set(-n * k * r * 0.4, c * k * r * 0.4, 0)), nx: -n * k, ny: c * k, vx: -n * k * 0.4, vy: c * k * 0.4 + 0.1, turn: (rnd() - 0.5) * 1.2 - k * 0.4 }); }
  for (let i = 0; i < 12; i++) { const w = rnd() * 6.3, z = 0.5 + 1.1 * rnd(); V.spray(at, Math.cos(w) * z, Math.sin(w) * z + 0.5, 0.35, r * (0.16 + 0.2 * rnd()), J[i % 3], 0.4 + 0.35 * rnd()); }   // the milk that jumps out of the middle
  for (let i = 0; i < 16; i++) { const k = i % 2 ? 1 : -1, f = rnd(), o = 0.35 + 1.5 * rnd(), w = (rnd() - 0.35) * sp * 0.55; v3.copy(at).add(v2.set(c * (f - 0.5) * r * 1.6, n * (f - 0.5) * r * 1.6, 0.05)); V.spray(v3, c * w - n * k * o * 0.8, n * w + c * k * o * 0.8 + 0.25, 0.25 * rnd(), r * (0.06 + 0.2 * rnd() ** 2), J[i % J.length], 0.5 + 0.4 * rnd()); }
}

const PART = 0.42, burst = (V, at, cols, n, r) => { for (let i = 0; i < n; i++) { const w = rnd() * 6.3; V.spray(at, Math.cos(w) * 1.6 * rnd(), Math.sin(w) * 1.6 * rnd() + 0.4, 0, r * 0.2 * (0.4 + rnd()), cols[i % cols.length], 0.5 + 0.4 * rnd()); } };
// the shape's line in drops of water: rises with the shape, hangs with it, goes out where your ribbon has been. Bright while you learn (20 s), fainter after
function drawDots(V, R) {
  let n = 0; const learn = 1 - ease((R.t - 20) / 6), ms = R.t * 1000; for (const S of R.shapes) {
    const u = R.t - S.top, on = ease((R.t - S.t - 0.12) / 0.3) * (1 - ease((u - S.hang) / 0.2)), Q = R.things.filter((q) => q.S === S && q.type !== 'coin' && q.type !== 'mine' && q.type !== 'puff'); if (on <= 0 || !Q.length || S.kind === 'gold' || S.kind === 'big' || S.kind === 'lone') continue; let L = S.line;
    if (S.kind === 'chest') { const h = Q[0].hits, a = [0, 1.05, 2.1].find((w) => !h.some((b) => { const d = Math.abs(w - b) % Math.PI; return Math.min(d, Math.PI - d) < 0.62; })) ?? 0, [x, y] = S.pts[0]; L = [-1, 1].map((k) => [x + k * 0.6 * Math.cos(a), y + k * 0.6 * Math.sin(a)]); }
    let out = V.done.get(S); if (!out) V.done.set(S, out = new Set()); const len = L.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - L[i - 1][0], p[1] - L[i - 1][1]) : 0), 0), N = Math.round(len / 0.085);
    for (let i = 0; i <= N && n < DOTS; i++) { if (S.kind !== 'chest' && out.has(i)) continue; const p = smooth(L, i / N), o = { x: p[0], y: p[1], S, type: 'dot' }, w = R.place(o, ms); if (u > -0.25 && V.strokes.some((s) => s.s.sharp && s.s.pts.some((a) => Math.hypot(a[0] - w[0], a[1] - w[1]) < 0.17))) { out.add(i); continue; }
      thingAt(V, R, o, v1); const far = v1.distanceTo(V.camera.position); v1.lerp(V.camera.position, Math.min(0.5, V.size * 1.35 / far)); const s = V.size * (V.por ? 0.2 : 0.21) * lerp(0.75, 1, learn) * on * (0.8 + 0.35 * Math.max(0, Math.sin(V.t * 7 - i * 0.75))); m4.makeRotationZ(0.785).scale(v2.set(s, s, s)).setPosition(v1); V.dots.setMatrixAt(n, m4); V.dots.setColorAt(n++, tint.set(i % 3 ? 0xffffff : 0x35d3ff)); }
  }
  V.dots.material.opacity = lerp(0.55, 1, learn); V.dots.count = n; V.dots.instanceMatrix.needsUpdate = V.dots.instanceColor.needsUpdate = true;
}
// the jellyfish keeps clear of the things of its shape in the picture: arms pulled in, a little aside (less than a hand's width, it stings where it is), at last smaller. Worked out once for each
const ASIDE = [0, 0.4, 0.7, 1].flatMap((d) => (d ? [[0, d], [0, -d], [d, 0], [-d, 0], [d * 0.7, d * 0.7], [-d * 0.7, d * 0.7], [d * 0.7, -d * 0.7], [-d * 0.7, -d * 0.7]] : [[0, 0]]));
function clearOf(V, R, q, r) {
  const was = V.away.get(q); if (was) return was; const N = R.things.filter((o) => o.S === q.S && o !== q && o.type !== 'coin'), rn = V.size * roomy(V, q.S), at = V.at(q.x, q.y, new T.Vector3()), most = V.at(q.x, q.y + 0.27, v2).distanceTo(at), most2 = V.at(q.x + 0.27, q.y, v2).distanceTo(at); let best = null;
  for (const k of [1, 0.9, 0.8, 0.7, 0.6]) for (const arm of [1, 0.75, 0.5]) for (const [x, y] of ASIDE) { if (best) break; const s = r * k, X = at.x + x * most2, up = 0.95 * s, dn = (0.4 + 1.7 * arm) * s, Y = at.y + y * most; if (N.every((o) => { V.at(o.x, o.y, v2); const R1 = rn * (o.type === 'puff' ? 1.3 : 1.1), dx = Math.max(0, Math.abs(v2.x - X) - 1.05 * s), dy = v2.y > Y ? Math.max(0, v2.y - Y - up) : Math.max(0, Y - dn - v2.y); return Math.hypot(dx, dy) > R1; })) best = { k, arm, x: x * most2, y: y * most }; }
  best ||= { k: 0.55, arm: 0.5, x: 0, y: 0, tight: true }; V.away.set(q, best); return best;
}
// things of ANOTHER shape that come past: the jellyfish ducks, it gets as small as it must for that moment
function duck(V, R, q, m) { let k = 1; const r = m.scale.x, c = V.camera.position, z = m.position.distanceTo(c); v1.copy(m.position); v1.y -= r * 0.5; for (const o of R.things) { if (o.S === q.S || o.type === 'coin' || o.gone || !R.live(o)) continue; thingAt(V, R, o, v3b); const f = z / v3b.distanceTo(c), rn = V.size * roomyNow(V, o) * f; thingAt(V, R, o, v3b); v3b.sub(c).multiplyScalar(f).add(c); k = Math.min(k, (Math.hypot(v3b.x - v1.x, v3b.y - v1.y) - rn * 1.1) / (r * 1.5)); } return clamp(k, 0.3, 1); }
const roomyNow = (V, o) => (o.S.pts.length > 2 ? roomy(V, o.S) : 1);
// the jellyfish's arms and the sparks round it
function drawArms(V, m, n) {
  const r = m.scale.x; for (let a = 0; a < ARMS; a++) for (let j = 0; j < JOINTS; j++) { const w = a / ARMS * 6.283 + 0.4, u = j / JOINTS, sw = Math.sin(V.t * 4.2 - j * 0.65 + a * 1.3) * 0.34 * u, s = r * (0.2 - 0.1 * u); m4.makeScale(s, s * 1.5, s).setPosition(m.position.x + r * (Math.cos(w) * 0.68 * (1 - 0.35 * u) + sw), m.position.y - r * (0.36 + 0.235 * j * (V.armLong || 1) * (a % 2 ? 1 : 0.8)), m.position.z + r * Math.sin(w) * 0.6); V.arms.setMatrixAt(n, m4); V.arms.setColorAt(n++, tint.set([0xff8fe6, 0xc64cf5, 0xffc4f4][(a + (j >> 1)) % 3])); }
  for (let i = 0; i < 12; i++) { const k = Math.floor(V.t * 9 + i * 0.37), h = Math.sin(k * 91.7 + i * 47.3) * 43758.5, a = (h - Math.floor(h)) * 6.283, d = 1.35 + 0.25 * ((i * 7) % 4), s = r * (i % 3 ? 0.09 : 0.14); m4.makeRotationZ(a).scale(v2.set(s * 2.4, s, s)).setPosition(m.position.x + Math.cos(a) * r * d, m.position.y - r * 0.3 + Math.sin(a) * r * d, m.position.z + r * 0.5); V.arms.setMatrixAt(n, m4); V.arms.setColorAt(n++, tint.set(i % 2 ? 0xfff27a : 0xffffff)); }
  return n;
}

const v3b = new T.Vector3();
// a full shape has less room, a giant one gets as big as its places allow: its things get smaller so that each one stays a thing of its own
const roomy = (V, S, k = 1) => { let d = 9; if (!S?.pts) return 1; if (V.por || S.giant) { S.pts.forEach((p, i) => { if (i) d = Math.min(d, V.at(S.pts[i - 1][0] * k, 1 + (S.pts[i - 1][1] - 1) * k, v2).distanceTo(V.at(p[0] * k, 1 + (p[1] - 1) * k, v3b))); }); return Math.min(S.giant ? (V.por ? 1.4 : 1.6) : 1, d / (V.size * (k !== 1 ? 2.35 : 2.04))); } S.pts.forEach((p, i) => { if (i) d = Math.min(d, Math.hypot(p[0] - S.pts[i - 1][0], p[1] - S.pts[i - 1][1])); }); V.at(0, 1, v2); const x = v2.x; V.at(1, 1, v2); return Math.min(1, d * k * Math.abs(v2.x - x) / (V.size * 2.4)); };
const smooth = (p, u) => { const n = p.length - 1, x = u * n, i = Math.min(n - 1, x | 0), f = x - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)]; return [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); };
// one stroke as a ribbon: widest just behind the hand, running out to a point where it began; after the stroke it lets go from its beginning
function drawRibbon(V, m, { s, after, thin = 1 }) {
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), end = s.pts.at(-1), pts = [s.pts[0]]; for (const p of s.pts) if (far(p, pts.at(-1)) > 0.12) pts.push(p); if (pts.at(-1) !== end) { if (pts.length > 1 && far(end, pts.at(-1)) < 0.08) pts.pop(); pts.push(end); } m.visible = pts.length > 1; if (!m.visible) return;
  const P = m.geometry.attributes.position, A = m.geometry.attributes.aR, from = clamp(after / 0.35, 0, 0.98), W = V.size * (s.sharp ? (V.por ? 0.5 : 0.53) : V.por ? 0.13 : 0.2) * thin, L = []; for (let i = 0; i <= SEG; i++) { const q = smooth(pts, lerp(from, 1, i / SEG)); L.push(V.at(q[0], q[1], new T.Vector3(), DEPTH - 0.17)); }
  let len = 0; const total = L.reduce((n, p, i) => n + (i ? p.distanceTo(L[i - 1]) : 0), 0);
  for (let i = 0; i <= SEG; i++) { const a = L[Math.max(0, i - 1)], b = L[Math.min(SEG, i + 1)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, dx = (b.x - a.x) / d, dy = (b.y - a.y) / d, u = i / SEG, w = W * Math.min(1, 0.06 + u ** 0.8 * 1.1) * Math.sqrt(clamp(0.25 + (1 - u) * total / (W * 1.1), 0, 1)) * (1 - 0.6 * clamp(after / 0.35, 0, 1)), p = L[i]; if (i) len += p.distanceTo(L[i - 1]); for (const k of [0, 1]) { const g = k ? -1 : 1; P.setXYZ(i * 2 + k, p.x - dy * w * g, p.y + dx * w * g, p.z); A.setXYZ(i * 2 + k, len, dx < 0 ? -g : g, w); } }
  P.needsUpdate = A.needsUpdate = true; const U = m.material.uniforms; U.uT.value = V.t; U.uDull.value = s.sharp ? 0 : 1; U.uA.value = 1 - ease(after / 0.45);
}
// drops that the running stroke throws off, along the new piece of its line
function strokeDrops(V, o) {
  const p = o.s.pts; for (o.seen ||= 1; o.seen < p.length; o.seen++) { V.at(p[o.seen - 1][0], p[o.seen - 1][1], v1, DEPTH - 0.18); V.at(p[o.seen][0], p[o.seen][1], v2, DEPTH - 0.18); const X = v2.x - v1.x, Y = v2.y - v1.y, d = Math.hypot(X, Y) || 1, dx = X / d, dy = Y / d, at = v1.clone(), w = V.size * (V.por ? 0.4 : 0.45) * Math.min(1, o.seen / 6);
    for (let k = 0; k < 9; k++) { const f = rnd(), g = rnd() < 0.5 ? -1 : 1, out = (0.02 + 0.5 * rnd() ** 3) * g, on = 0.35 * rnd(); v1.set(at.x + X * f - dy * w * g, at.y + Y * f + dx * w * g, at.z + 0.03); V.spray(v1, dx * on - dy * out, dy * on + dx * out + 0.12, 0.1 * rnd(), V.size * (V.por ? 0.7 : 1) * (0.07 + 0.16 * rnd() ** 2) * Math.min(1, 0.4 + o.seen / 10), (V.drops || [0xffffff, 0xffffff, 0x7fe9fb, 0x25c3ee])[(rnd() * 4) | 0], 0.35 + 0.4 * rnd(), 2.4); } }
}

export function place(V, R, events, dt = 1 / 60) {
  V.t += dt; const cam = V.camera, real = dt; if (V.hold > 0) { V.hold -= dt; dt = 0; }   // the hit: what flies stands still for a blink, your hand does not
  for (const e of events) { if (e.type === 'cut' || e.type === 'mine' || e.type === 'prick') { cutThing(V, R, e); V.hold = e.type === 'cut' ? 0.07 : 0.1; }
    if (e.type === 'smash' || e.type === 'burst') { const p = thingAt(V, R, e.q, new T.Vector3()), r = V.size * BIG.big, end = e.type === 'burst', a = e.s.pts.at(-1); V.lastCut.copy(p); burst(V, end ? p : V.at(a[0], a[1], new T.Vector3()).lerp(p, 0.4), JUICE.big, end ? 90 : 14, end ? r * 0.7 : V.size * 1.2); e.q.shake = V.t; V.hold = end ? 0.2 : 0.05; if (end) for (const k of [-1, 1]) V.halves.push({ look: 'melon', k, ang: 0.4, t: 0, r: r * 0.8, p: p.clone(), nx: -Math.sin(0.4) * k, ny: Math.cos(0.4) * k, vx: -k * 0.7, vy: k * 0.5 + 0.4, turn: k }); }
    if (e.type === 'push') { thingAt(V, R, e.q, v1); burst(V, v1.clone(), [0xffffff, 0x9fd6e8, 0x7fa9c0], 8, V.size); } if (e.type === 'stroke' && e.n > 2) V.cheer = 1.5; if (e.type === 'stroke' && e.all) V.hold = 0.2; if (e.type === 'whale') V.surge = 1;
    if (e.type === 'chest') { const p = thingAt(V, R, e.q, new T.Vector3()), r = V.size * BIG.chest; V.lastCut.copy(p); V.hold = 0.12; V.halves.push({ look: 'chest', k: -1, ang: 0, t: 0, r, p, vx: 0, vy: 0.1, turn: 0.3 }, { look: 'lid', k: 1, ang: Math.PI, t: 0, r, p: p.clone().add(v2.set(0, r * 0.4, 0)), vx: 0.3, vy: 1.3, turn: 3 }); burst(V, p, JUICE.chest, 60, r); }
    if (e.type === 'coin') { const p = R.at[0].find((h) => h); if (p) burst(V, V.at(p[0], p[1], v1).clone(), JUICE.coin, 10, V.size * 0.7); }
    if (e.type === 'wave' || e.type === 'shape') { V.surge = 1; if (e.S) for (const q of e.S.pts) for (let i = 0; i < 7; i++) V.spray(v1.set(q[0] * 1.6 + rnd() - 0.5, 1.1, SURF + 0.5), (rnd() - 0.5) * 2, 2 + 2.5 * rnd(), 0.6, 0.1 + 0.16 * rnd(), i % 3 ? 0xffffff : 0x7fe9fb, 1, 6); } }
  V.cheer += (0.7 - V.cheer) * Math.min(1, dt * 1.5);
  { const g = R.giant && !V.missed ? 1 : 0; V.grow += clamp(g - V.grow, -dt * 1.6, dt * 1.6); if (V.missed) V.grow = 0; }   // sideways the giant shape comes nearer: the whole field grows, hands and things alike
  drawWhale(V, R, dt);
  // ---- whole things
  let n = 0, l = 0, arms = 0, lids = 0; for (const q of R.things) {
    if (n >= 18 || !R.live(q) || q.gone) continue; const look = lookOf(q, R.t), m = V.things[n++], S = q.S, u = R.t - S.top, wob = 0.24 * Math.sin(R.t * 2.1 + q.id * 1.7), spin = u < 0 ? u * 3.2 : u > S.hang ? (u - S.hang) * 3 : 0; m.visible = true; m.geometry = V.G[look === 'big' ? 'melon' : look].whole; thingAt(V, R, q, m.position); m.scale.setScalar(V.size * BIG[look] * (look === 'coin' || look === 'chest' || look === 'big' ? 1 : roomy(V, S)));
    m.material = look === 'mine' ? V.glowM : V.tm; m.castShadow = look !== 'mine';
    if (look === 'coin') { m.position.set(0, 0, 0); const p = R.place(q, R.t * 1000); V.at(p[0], p[1], m.position, DEPTH - 0.05); m.rotation.set(0, R.t * 4, 0); m.scale.multiplyScalar(Math.min(1, (R.t - q.t0) * 8, (q.t0 + 2 - R.t) * 5)); }
    else if (look === 'mine') { m.rotation.set(0.12, wob * 0.9, wob * 0.5); const b = 1 + 0.09 * Math.sin(V.t * 4.2); m.scale.multiplyScalar(V.por ? 0.86 : 1); const o = clearOf(V, R, q, m.scale.x); m.scale.multiplyScalar(o.k * (1 - ease((u - S.hang) / (V.por ? 0.25 : 0.3)) * (V.por ? 0.9 : 0.55))); m.position.y += o.y; m.position.x += o.x; m.scale.multiplyScalar(o.duck = Math.min(duck(V, R, q, m), (o.duck ?? 1) + dt * 3)); V.armLong = o.arm; m.scale.set(m.scale.x * b, m.scale.y / b, m.scale.z * b); }
    else if (look === 'puff' || look === 'spiky') { m.rotation.set(0.1, wob * 1.6, wob * 0.6); if (look === 'spiky') m.scale.multiplyScalar(0.7 + 0.3 * ease(u / 0.12) + 0.06 * Math.sin(V.t * 14)); }
    else if (look === 'chest') { const o = q.hits.length, h = V.lid[lids++ % 2]; m.rotation.set(0.32, wob, wob * 0.4); h.visible = true; h.geometry = V.G.lid.whole; h.scale.copy(m.scale); h.rotation.copy(m.rotation); h.position.copy(v1.set(0, m.scale.x * 0.125, -m.scale.x * 0.625).applyEuler(m.rotation)).add(m.position); h.rotateX(-0.22 * o); }
    else if (look === 'big') { const a = V.t - (q.shake ?? -9), k = Math.max(0, 1 - a / 0.25), h = q.hits.length / BIG_HITS; m.rotation.set(0.25, 0.5 + wob, 0.3 + wob * 0.5 + 0.18 * k * Math.sin(a * 70)); m.scale.multiplyScalar(1 + 0.12 * h + 0.1 * k + 0.02 * h * Math.sin(V.t * 40)); }
    else m.rotation.set(0.25 + spin, look === 'crate' ? 0.6 + wob : wob * 1.4 + (look === 'ball' ? 0.5 : (q.id % 3 - 1) * 0.75), (q.id % 2 ? 0.28 : -0.24) + wob * 0.5);
    if (u < -0.35 && dt && rnd() < 0.7) V.spray(m.position, (rnd() - 0.5) * 0.4, -0.4, 0.2, V.size * 0.3 * rnd(), rnd() < 0.6 ? 0xffffff : 0x7fe3ea, 0.5);
    if (look === 'mine' && l < 2) { const h = V.halo[l++]; h.visible = true; h.position.copy(m.position); h.position.y -= m.scale.x * 0.3; h.position.z -= V.size * 1.2; h.scale.setScalar(m.scale.x * (4.6 + 0.6 * Math.sin(V.t * 5))); arms = drawArms(V, m, arms); }
  }
  // ---- after the round: the shape you missed most, its line drawn over it again and again
  if (V.missed) { const { S, line } = V.missed, mid = V.missed.mid, k = V.por ? (mid ? 1 : 0.7) : 0.72, X = V.por || mid ? 0 : -0.72, Y = V.por ? (mid ? 1.12 : 1.42) : mid ? 1.0 : 1.05, cx = (Math.min(...S.pts.map((p) => p[0])) + Math.max(...S.pts.map((p) => p[0]))) / 2, cy = S.pts.reduce((a, p) => a + p[1], 0) / S.pts.length, to = (p) => [X + (p[0] - cx) * k, Y + (p[1] - cy) * k], s = (V.missed.t = (V.missed.t || 0) + dt) % 2.6, L = line.map(to), N = 26, part = Math.max(2, Math.round(N * clamp((s - 0.35) / 0.7, 0, 1)));
    S.pts.forEach((p, i) => { if (n >= 18) return; const m = V.things[n++], q = to(p); m.visible = true; m.material = V.tm; m.castShadow = true; m.geometry = V.G.nut.whole; V.at(q[0], q[1], m.position); m.scale.setScalar(V.size * roomy(V, S, k)); m.rotation.set(0.2, 0.3 * Math.sin(V.t * 1.7 + i), 0.25 * (i % 2 ? 1 : -1)); });
    V.strokes = s > 0.35 ? [{ s: { pts: Array.from({ length: part }, (_, i) => smooth(L, i / (N - 1))), sharp: true, done: false }, after: clamp((s - 2.2) / 0.4, 0, 1) * 0.45, show: true, thin: 0.3 }] : []; }
  for (; n < 18; n++) V.things[n].visible = false; for (; l < 2; l++) V.halo[l].visible = false; for (; lids < 2; lids++) V.lid[lids].visible = false; V.arms.count = arms; V.arms.instanceMatrix.needsUpdate = V.arms.instanceColor.needsUpdate = true;
  // ---- halves: pushed apart until a coconut would fit between them, white inside to you, held so for PART seconds; then they fall
  V.halves = V.halves.filter((h) => (h.t += dt) < 1.6).slice(-16); V.half.forEach((m, i) => {
    const h = V.halves[i]; m.visible = !!h; if (!h) return; if (h.nx != null && h.t < PART) { const g = h.r * 0.72 * (ease(h.t / 0.1) - ease((h.t - dt) / 0.1)); h.p.x += h.nx * g; h.p.y += h.ny * g; } else { h.vy -= 2.9 * dt; h.p.x += h.vx * dt; h.p.y += h.vy * dt; } h.p.z += 0.05 * dt; m.position.copy(h.p); m.geometry = V.G[h.look].half; m.material = V.tm; m.scale.setScalar(h.r);
    m.quaternion.setFromAxisAngle(AXIS, h.ang + (h.k > 0 ? Math.PI : 0) + h.turn * Math.max(0, h.t - (h.nx != null ? PART : 0))).multiply(q1.setFromEuler(e1.set(0.5 + 0.8 * ease(h.t / 0.09), 0, 0))); if (dt && h.look === 'nut' && h.t > PART && h.t < 0.8 && rnd() < 0.25) V.spray(m.position, h.vx * 0.5 + (rnd() - 0.5) * 0.3, h.vy * 0.4, 0.1, h.r * (0.06 + 0.1 * rnd()), 0xffffff, 0.45);
  });
  // ---- strokes
  for (const B of R.blades[0]) if (B.s && B.s.len > 0.2 && !V.strokes.some((o) => o.s === B.s)) V.strokes.push({ s: B.s, after: 0 }); if (!V.missed) V.strokes = V.strokes.filter((o) => { if (o.s.done) o.after += real; return o.after < 0.45; }).slice(-2);
  V.rib.forEach((m, i) => { const o = V.strokes[i]; if (!o) { m.visible = false; return; } drawRibbon(V, m, o); if (o.s.sharp && !o.show) strokeDrops(V, o); }); drawDots(V, R);
  // ---- drops
  V.drop = V.drop.filter((d) => (d.t += dt) < d.life); V.drop.forEach((d, i) => { d.vy -= d.g * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; const s = d.s * Math.min(1, 2.2 * (1 - d.t / d.life)); m4.makeRotationZ(d.r + d.t * 3).scale(v1.set(s, s, s)).setPosition(d.x, d.y, d.z); V.wet.setMatrixAt(i, m4); V.wet.setColorAt(i, tint.set(d.col)); }); let wet = V.drop.length;
  // ---- slime in the corner on the side of the jellyfish that stung you
  { const a = R.t - R.ink[0], on = a >= 0 && a < INK && !V.missed; V.slime.visible = on; if (on) { const s = V.slimeSide ?? 1, hh = V.unit / 2 * 0.3 / DEPTH, w = hh * cam.aspect, k = (V.por ? 0.52 : 1.1) * hh * ease(a / 0.1) * (1 - ease((a - INK + 0.25) / 0.25)); V.slime.scale.set(-s * k, k * (1 + 0.35 * a), k); V.slime.position.set(s * w * 1.01, hh * 1.01, -0.3).applyMatrix4(cam.matrixWorld); V.slime.quaternion.copy(cam.quaternion); } }
  // ---- your hands: straight fingers whose tips are the place that cuts, so the hand lies under its line; relaxed only at rest. Rested and ready to cut: water circles the fingertips
  // a finger IS the hand: no way behind it, and after it has left the glass the hand stays there for a moment
  V.hands[0].forEach((h, k) => {
    const side = k ? 1 : -1, B = R.blades[0][k], at = V.missed ? null : R.at[0][k], home = [side * 0.62, V.por ? 0.02 : -0.12], quick = V.touch && at, was = V.touch && !at && h.held > 0, to = at || (was ? h.p : home), f = quick ? 1 : at ? 1 - Math.exp(-real * 45) : 1 - Math.exp(-real * 9);
    h.held = quick ? 0.35 : Math.max(0, (h.held || 0) - real); h.p[0] += (to[0] - h.p[0]) * f; h.p[1] += (to[1] - h.p[1]) * f; const flat = quick || was || at && (B.s || h.p[1] > 0.45), o = V.hands[0][1 - k], over = (w, j) => -(j ? 1 : -1) * w.p[0] + (R.blades[0][j].s ? 0.4 : 0), sunk = !quick && !V.missed && o.p[0] * side > 0.04 && over(o, 1 - k) > over(h, k); h.sink += ((sunk ? 1 : 0) - h.sink) * Math.min(1, real * (sunk ? 16 : 7));   // arms never cross: one over the middle, the other goes down out of the picture
    h.reach += ((flat ? 1 : 0) - h.reach) * Math.min(1, real * 14); if (quick) h.sink = 0;
    const s = V.unit * (V.por ? 0.255 : 0.55), hh = V.unit / 2, low = cam.position.y + DEPTH * Math.tan(cam.rotation.x - cam.fov * Math.PI / 360) - 0.5; h.a.visible = !!flat; h.c.visible = !flat; h.b.visible = false; h.g.visible = h.arm.visible = !V.missed; if (V.missed) return; V.at(h.p[0], h.p[1], tipAt); tipAt.y -= h.sink * (tipAt.y - low + s * 0.5); if (h.sink > 0.97) { h.g.visible = h.arm.visible = false; h.swirl = 0; return; } v1.copy(tipAt); v1.y -= s * 0.2;
    for (let i = 0; i < 2; i++) { v2.set(V.por ? v1.x + side * 0.62 : lerp(v1.x, side * (hh * cam.aspect - 0.1), 0.3), low, cam.position.z - DEPTH + 0.6); seatHand(V, h, v1, v2, s, side * lerp(-0.1, -0.42, h.reach), 0.55, -0.3 * h.reach * side); if (i) break; h.g.updateMatrixWorld(); v3.set(0, flat ? 0.22 : 0.16, flat ? 0 : -0.06).applyMatrix4(h.g.matrixWorld); v2.copy(tipAt).sub(cam.position); v2.multiplyScalar((v3.z - cam.position.z) / v2.z).add(cam.position); v1.add(v2.sub(v3).multiplyScalar(2)); }   // second time: the fingertips lie exactly on the place
    h.arm.scale.x *= V.por ? 0.84 : 0.82; h.arm.scale.z *= V.por ? 0.84 : 0.82; h.wrist.value.copy(h.arm.position); h.short.value = V.por ? h.size : 99; const ready = at && h.sink < 0.1 && (B.s ? B.s.sharp : B.fit(R.t * 1000)) ? 1 : 0; h.swirl = (h.swirl || 0) + (ready - (h.swirl || 0)) * Math.min(1, real * 12);
    if (h.swirl > 0.05) for (let i = 0; i < 14; i++) { const a = V.t * 11 + i * 0.52, cut = B.s ? 1 : 0.62, r = V.size * (0.42 + 0.018 * i) * h.swirl, z = V.size * (0.13 - 0.006 * i) * h.swirl * 0.5 * cut; V.at(h.p[0], h.p[1], v1, DEPTH * 0.47); m4.makeRotationZ(a + 1.57).scale(v2.set(z * 1.8, z * 0.8, z)).setPosition(v1.x + Math.cos(a) * r * 0.5, v1.y + Math.sin(a) * r * 0.3, v1.z + Math.sin(a) * r * 0.2); V.wet.setMatrixAt(wet, m4); V.wet.setColorAt(wet++, tint.set([0xffffff, 0x7fe9fb, 0x25c3ee][i % 3])); }
  });
  V.wet.count = wet; V.wet.instanceMatrix.needsUpdate = V.wet.instanceColor.needsUpdate = true;
}
const tipAt = new T.Vector3();
// upright only hand, cuff and a short piece of forearm are drawn; below that the arm fades away
function fadeArm(h) { h.wrist = { value: new T.Vector3() }; h.short = { value: 99 }; h.arm.traverse((o) => { if (!o.isMesh) return; const m = o.material, was = m.onBeforeCompile; m.transparent = true; m.customProgramCacheKey = () => 'coco-arm'; m.onBeforeCompile = (sh, r) => { was(sh, r); sh.uniforms.uWrist = h.wrist; sh.uniforms.uShort = h.short; sh.vertexShader = 'varying vec3 vArm;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvArm = (modelMatrix * vec4(transformed, 1.0)).xyz;'); sh.fragmentShader = 'varying vec3 vArm; uniform vec3 uWrist; uniform float uShort;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\nfloat fa = 1.0 - smoothstep(0.26, 0.56, distance(vArm, uWrist) / uShort); if (fa < 0.01) discard; gl_FragColor.a *= fa;'); }; }); }
