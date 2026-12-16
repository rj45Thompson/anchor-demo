/* minions.js - UC-SBF31: the minions as bodies you can beat up. The view side only; the sim (sim.js "minions") decides every hit,
   death and knock-back, and this file turns them into motion. view.js calls create() once and draw() / event() / clear().

   Step 1 - the models: each kind is an original armoured figure built from 11 shaped parts on the ragdoll's own 15-point skeleton
   (ragdoll.js BODIES), so the body you see and the ragdoll are one thing (no skin to drift off its bones). Its clips are procedural
   poses (CLIPS) chased by springs. Step 2 - a hit kicks additive springs on the spine and head the way the hit went. Steps 3-4 - a
   heavy (the sim's launcher) or a kill turns it into a Ragdoll; a hit on a flying one adds its impulse (the juggle). A dying shield-
   bearer drops its shield as a Shield rigid body. Alternate 3a: everything is seeded from the snapshot's minion row and the sim's
   'mh' event. 3b: live ragdolls capped (4 on a phone, 8 on a desktop), stepped at 60 Hz with a substep cap. 3c: no blood here. */
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {makeSkin} from './minionskin.js';
import {posePoints, Ragdoll, Shield, J, NP, BODIES, DIMS, pelvisFrame, chestFrame} from './ragdoll.js';

// the two kinds (UC-SBF31 1): an original look, ancient bronze over a void body with a lit visor; no other game's characters
export const KINDS = {
 grunt: {scale: .92, skin: '#3a1d5c', dark: '#1c0d2e', metal: '#a9824a', glow: '#ff5ad8', horns: true, claws: true},
 shield: {scale: 1.04, skin: '#22345e', dark: '#101a33', metal: '#c29a5b', glow: '#5ee7ff', crest: true, core: true, shield: true}};
export const CAP = {phone: 4, desktop: 8}, SUBSTEPS = {phone: 2, desktop: 3};
const SHIELD_R = .62;

/* ---- clips (UC-SBF31 1): poses as joint angles (ragdoll.js posePoints); t = clock, ph = stride phase, u = 0..1 through a move ---- */
const lerpP = (A, B, u) => {const o = {}; for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) {const a = A[k] ?? 0, b = B[k] ?? 0; o[k] = typeof a === 'boolean' ? (u < .5 ? a : b) : a + (b - a) * u} return o};
const keys = (K, u) => {u = Math.max(0, Math.min(1, u)); for (let i = 1; i < K.length; i++) if (u <= K[i][0]) {const [u0, A] = K[i - 1], [u1, B] = K[i], v = (u - u0) / (u1 - u0); return lerpP(A, B, v * v * (3 - 2 * v))} return K[K.length - 1][1]};
export const CLIPS = {
 idle: {grunt: t => ({lean: .38 + Math.sin(t * 2.4) * .04, tilt: -.25, t1: .35, k1: .6, t2: -.08, k2: .45, a1: .55 + Math.sin(t * 2.4) * .06, e1: 1.15, a2: .4, e2: 1.25, o1: .25, o2: .25}),
  shield: t => ({lean: .12 + Math.sin(t * 1.8) * .02, tilt: -.05, t1: .25, k1: .35, t2: -.2, k2: .25, a1: .95, e1: 1.2, o1: .2, a2: .25, e2: .5, o2: .18})},
 // the grunt runs in hunched, claws trailing; the shield-bearer walks behind its shield
 run: {grunt: (t, ph) => {const s = Math.sin(ph), c = Math.cos(ph); return {lean: .6, tilt: -.45, t1: .95 * s, k1: .25 + 1.25 * Math.max(0, -c), t2: -.95 * s, k2: .25 + 1.25 * Math.max(0, c), a1: -.9 * s + .2, e1: 1.2, a2: .9 * s + .2, e2: 1.2, o1: .3, o2: .3, tw: .15 * s}},
  shield: (t, ph) => {const s = Math.sin(ph), c = Math.cos(ph); return {lean: .18, tilt: -.05, t1: .55 * s + .05, k1: .2 + .8 * Math.max(0, -c), t2: -.55 * s + .05, k2: .2 + .8 * Math.max(0, c), a1: 1.0, e1: 1.15, o1: .2, a2: .35 * s + .2, e2: .5, o2: .18}}},
 guard: {shield: t => ({lean: .22, tilt: .05, t1: .5, k1: .85, t2: -.35, k2: .45, a1: 1.45, e1: .95, o1: .15, a2: .1, e2: .6, o2: .2})},
 windup: {grunt: u => ({lean: -.05 + u * .1, tilt: -.1, tw: -.65 * u, t1: .5, k1: .7, t2: -.35, k2: .4, a1: .7, e1: 1.1, o1: .3, a2: -1.0 * u + .2, e2: 1.2 + .5 * u, o2: .45}),
  shield: u => ({lean: .05, tilt: 0, tw: -.5 * u, t1: .45, k1: .7, t2: -.35, k2: .4, a1: .5 - .3 * u, e1: 1.5, o1: .3, a2: .3, e2: .6})},
 strike: {grunt: u => ({lean: .55, tilt: -.2, tw: .55, t1: .85, k1: .5, t2: -.65, k2: .2, a1: .4, e1: 1.2, o1: .25, a2: 1.65, e2: .15, o2: .1}),
  shield: u => ({lean: .45, tilt: -.1, tw: .3, t1: .8, k1: .45, t2: -.6, k2: .2, a1: 1.55, e1: .35, o1: .1, a2: .2, e2: .7})},
 // a broken guard: reeling, head down, arms hanging, knees going
 stagger: {any: t => ({lean: .35 + Math.sin(t * 7) * .15, tilt: .45, tw: Math.sin(t * 4.3) * .3, t1: .45 + Math.sin(t * 7) * .1, k1: .9, t2: -.25, k2: .6, a1: .15 + Math.sin(t * 5) * .1, e1: .25, o1: .35, a2: .05, e2: .3, o2: .35})},
 // the spawn drop from the Brood: arms up, knees tucked
 fall: {any: t => ({air: true, lean: .1, tilt: .2, t1: .7, k1: 1.1, t2: .2, k2: .8, a1: 2.3 + Math.sin(t * 9) * .2, e1: .4, a2: 2.1 + Math.cos(t * 9) * .2, e2: .5, o1: .5, o2: .5})},
 // get-up after a ragdoll it lived through: lying -> pushing up on its hands -> one knee -> standing
 getup: {any: (u, up) => keys([[0, {roll: up ? 1.45 : -1.45, lean: 0, t1: .1, k1: .2, t2: 0, k2: .1, a1: up ? -.3 : 1.5, e1: .4, a2: up ? -.3 : 1.5, e2: .4}],
  [.35, {roll: up ? .9 : -.9, lean: .5, tilt: -.3, t1: 1.2, k1: 2.2, t2: .3, k2: 1.6, a1: .9, e1: .3, a2: .9, e2: .3, o1: .3, o2: .3}],
  [.7, {roll: 0, lean: .55, tilt: -.2, t1: 1.3, k1: 1.6, t2: -.5, k2: 1.9, a1: .7, e1: .5, a2: .4, e2: .6}],
  [1, {roll: 0, lean: .3, tilt: -.1, t1: .35, k1: .55, t2: -.1, k2: .4, a1: .6, e1: 1.1, a2: .4, e2: 1.2}]], u)}};
const clip = (name, k) => CLIPS[name][k] || CLIPS[name].any;

/* ---- the models (UC-SBF31 1): each part authored in its bone's frame: +x forward, +y along the bone (0..length), +z the body's right ---- */
const col = c => new THREE.Color(c);
function painted(g, c) {g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) {a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b} g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); return g}
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
// a tapered limb from y 0 to L with a ball joint at its root
const limbG = (L, r0, r1, c) => [painted(at(new THREE.CylinderGeometry(r1, r0, L, 9, 1), 0, L / 2, 0), c), painted(new THREE.SphereGeometry(r0 * 1.08, 10, 8), c)];
function buildKind(kind) {const K = KINDS[kind], s = K.scale, D = DIMS, skin = col(K.skin), dark = col(K.dark), metal = col(K.metal), body = {}, glow = {};
 const L = n => D[n] * s;
 // pelvis: origin at the pelvis point, its own frame. A bronze belt and a kilt of plates front and back
 body.pelvis = [painted(at(new THREE.CylinderGeometry(.22 * s, .2 * s, .2 * s, 12), 0, -.1 * s, 0, 0, 0, 0, .8, 1, 1.15), dark),
  painted(at(new THREE.CylinderGeometry(.235 * s, .235 * s, .07 * s, 14), 0, -.02 * s, 0, 0, 0, 0, .82, 1, 1.18), metal),
  painted(at(new THREE.BoxGeometry(.05 * s, .34 * s, .3 * s), .17 * s, -.22 * s, 0, 0, 0, .12), metal),
  painted(at(new THREE.BoxGeometry(.05 * s, .3 * s, .32 * s), -.16 * s, -.2 * s, 0, 0, 0, -.12), dark)];
 // spine: a torso that widens to the chest, a bronze chest plate; a shield-bearer's has a lit core
 body.spine = [painted(at(new THREE.CylinderGeometry(.27 * s, .19 * s, L('spine'), 12), 0, L('spine') / 2, 0, 0, 0, 0, .72, 1, 1), skin),
  painted(at(new THREE.BoxGeometry(.08 * s, .36 * s, .42 * s), .17 * s, L('spine') * .68, 0, 0, 0, -.12), metal),
  painted(at(new THREE.SphereGeometry(.2 * s, 10, 8), 0, L('spine') - .04 * s, 0, 0, 0, 0, .9, .6, 1.5), skin)];
 if (K.core) glow.spine = at(new THREE.CylinderGeometry(.07 * s, .07 * s, .03 * s, 12), .22 * s, L('spine') * .7, 0, 0, 0, Math.PI / 2);
 // head: neck, a dark face, a bronze helm with a lit visor slit; horns (grunt) or a crest (shield-bearer)
 const n = L('neck'), hr = .21 * s;
 body.head = [painted(at(new THREE.CylinderGeometry(.08 * s, .1 * s, n * .6, 8), 0, n * .3, 0), dark), painted(at(new THREE.SphereGeometry(hr * .92, 14, 10), .02 * s, n, 0), dark),
  painted(at(new THREE.SphereGeometry(hr, 16, 10, 0, Math.PI * 2, 0, Math.PI * .62), 0, n + .01 * s, 0, 0, 0, 0, 1.05, 1.1, 1), metal),
  painted(at(new THREE.BoxGeometry(.06 * s, .12 * s, .16 * s), .2 * s, n - .1 * s, 0, 0, 0, .25), metal)];
 if (K.horns) for (const z of [-1, 1]) body.head.push(painted(at(new THREE.ConeGeometry(.06 * s, .34 * s, 7), -.02 * s, n + .2 * s, z * .16 * s, z * .9, 0, -.35), metal));
 if (K.crest) body.head.push(painted(at(new THREE.BoxGeometry(.42 * s, .16 * s, .04 * s), -.04 * s, n + .25 * s, 0), col('#b91c1c')));
 glow.head = at(new THREE.BoxGeometry(.04 * s, .045 * s, .26 * s), hr * .98, n + .03 * s, 0);
 // arms: shoulder guards, upper arms, bronze bracers on the forearms, claws or a fist
 for (const sd of ['L', 'R']) {
  body['uarm' + sd] = [...limbG(L('ua'), .095 * s, .08 * s, skin), painted(at(new THREE.SphereGeometry(.15 * s, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0, .02 * s, 0, 0, 0, 0, 1, .7, 1.1), metal)];
  const fa = L('fa'); body['farm' + sd] = [...limbG(fa, .08 * s, .065 * s, skin), painted(at(new THREE.CylinderGeometry(.085 * s, .095 * s, fa * .45, 10), 0, fa * .62, 0), metal), painted(at(new THREE.SphereGeometry(.085 * s, 10, 8), 0, fa, 0), dark)];
  if (K.claws) for (const z of [-.05, 0, .05]) body['farm' + sd].push(painted(at(new THREE.ConeGeometry(.022 * s, .18 * s, 5), .06 * s, fa + .1 * s, z * s, 0, 0, -.5), col('#e9d5ff')));
  // legs: thighs, shins with bronze greaves, feet
  body['thigh' + sd] = limbG(L('thigh'), .12 * s, .095 * s, dark);
  const sh = L('shin'); body['shin' + sd] = [...limbG(sh, .095 * s, .075 * s, dark), painted(at(new THREE.CylinderGeometry(.09 * s, .105 * s, sh * .5, 10), .015 * s, sh * .4, 0), metal),
   painted(at(new THREE.BoxGeometry(.3 * s, .08 * s, .13 * s), .09 * s, sh + .01 * s, 0), dark)]}
 const out = {};
 for (const k in body) out[k] = mergeGeometries(body[k].map(g => {const h = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(h.attributes)) if (!['position', 'normal', 'color'].includes(a)) h.deleteAttribute(a); return h}));
 const gl = {}; for (const k in glow) gl[k] = glow[k];
 // the shield (step 3: it drops as its own body): a bronze disc with a raised boss and a hex rim, its face along +x
 let shield = null;
 if (K.shield) {const R = SHIELD_R * s, parts = [painted(at(new THREE.CylinderGeometry(R, R, .07 * s, 6), 0, 0, 0, 0, 0, Math.PI / 2), col('#2a3c66')),
   painted(at(new THREE.TorusGeometry(R * .97, .045 * s, 6, 6), 0, 0, 0, 0, Math.PI / 2, 0), metal), painted(at(new THREE.SphereGeometry(.15 * s, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), .03 * s, 0, 0, 0, 0, -Math.PI / 2), metal),
   painted(at(new THREE.TorusGeometry(R * .55, .025 * s, 6, 6), .04 * s, 0, 0, 0, Math.PI / 2, 0), metal)];
  shield = mergeGeometries(parts.map(g => {for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(a)) g.deleteAttribute(a); return g}))}
 return {body: out, glow: gl, shield, scale: s}}

/* ---- the manager ---- */
export function createMinions({scene, MOB, floor, coarse, reduce, puff, Z, arena, dirty}) {
 const geos = {grunt: buildKind('grunt'), shield: buildKind('shield')}, objs = new Map(), deadIds = new Set(), dead = [];
 const cap = coarse ? CAP.phone : CAP.desktop, maxSub = coarse ? SUBSTEPS.phone : SUBSTEPS.desktop;
 const box = [-arena - 1, arena + 1, -3.8, 3];
 const pipMat = new THREE.MeshBasicMaterial({color: 0xfef3c7}), pipGeo = new THREE.SphereGeometry(.15, 12, 10);
 const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _o = new THREE.Vector3(), Fp = {f: [0, 0, 0], u: [0, 0, 0], s: [0, 0, 0]}, Fc = {f: [0, 0, 0], u: [0, 0, 0], s: [0, 0, 0]};
 let clock = 0;
 // the skinned bodies, once view.js has loaded them; a minion made before that keeps the shape-built body for its short life
 const skins = {};
 // minions-janky-popping: one hidden body per kind stays in the scene from load, so its shader is linked before the first wave; unwarmed, the
 // shader gate hid the first minion of each kind for ~0.7 s while it was already walking
 const setSkin = (k, template) => {skins[k] = template; const w = makeSkin(template, 1); w.root.visible = false; scene.add(w.root); if (dirty) dirty()};
 // draw the skin from the minion's state: clips while it is on its feet, its bones along the points while it tumbles
 function skinDraw(o, row, dt) {const S = o.skin, y = row ? row[3] : 0, stun = row ? row[9] : 0, hurt = row ? row[8] : 0;
  // minions-janky-popping: it grows in over .35 s, and turns round through the camera side in .16 s (it used to flip 180 degrees in one frame)
  o.born += dt; const gk = o.state === 'anim' ? 1 - .92 * Math.pow(1 - Math.min(1, o.born / .35), 3) : 1; S.root.scale.setScalar(gk);
  const ty = o.face > 0 ? Math.PI / 2 : -Math.PI / 2; if (o.yaw == null || o.state !== 'anim') o.yaw = ty; else {const s = dt * Math.PI / .16; o.yaw += Math.max(-s, Math.min(s, ty - o.yaw))}
  if (o.state !== 'anim') S.aim(o.pts);
  else {S.root.position.set(o.x, y, o.z); S.root.rotation.set(0, o.yaw, 0); const v = Math.abs(o.vx || 0);
   if (stun > 0 || o.flash > 0) S.play('hit', 1.3, true, dt);
   else if (row && (row[7] > 0 || o.strikeT > 0)) S.play('strike', 1.6, true, dt);
   else if (v > 2.2) S.play('run', Math.min(1.6, v / 4), false, dt);
   else if (v > .6) S.play('walk', Math.max(.7, v / 1.6), false, dt);
   else S.play('idle', 1, false, dt)}
  S.glow(o.flash > 0 ? .25 : hurt > 0 ? .12 : 0);
  // the shield rides the skin's own left forearm, its face to the front
  if (o.sh && !o.shieldBody && o.state === 'anim') {S.root.updateMatrixWorld(true); const b = S.root.getObjectByName('mixamorigLeftHand') || S.root.getObjectByName('mixamorig:LeftHand');
   if (b) {b.getWorldPosition(_o); _x.set(o.face, 0, .35).normalize(); _y.set(0, 1, 0); _z.crossVectors(_x, _y).normalize(); _x.crossVectors(_y, _z); o.sh.matrix.makeBasis(_x, _y, _z).setPosition(_o.x + o.face * .12, _o.y, _o.z + .12); if (gk < 1) o.sh.matrix.scale(_x.setScalar(gk)); o.sh.matrixWorldNeedsUpdate = true}}}
 function make(id, k) {const G = geos[k], K = KINDS[k], skin = skins[k] ? makeSkin(skins[k], 2.35 * G.scale) : null;
  const mat = new THREE.MeshStandardMaterial({vertexColors: true, roughness: .5, metalness: .35}), gmat = new THREE.MeshBasicMaterial({color: K.glow});
  const g = new THREE.Group(), parts = {};
  for (const [name] of BODIES) {const m = new THREE.Mesh(G.body[name], mat); m.castShadow = true; m.matrixAutoUpdate = false; m.frustumCulled = false; if (!skin) g.add(m); parts[name] = [m];
   if (G.glow[name]) {const q = new THREE.Mesh(G.glow[name], gmat); q.matrixAutoUpdate = false; q.frustumCulled = false; if (!skin) g.add(q); parts[name].push(q)}}
  if (skin) g.add(skin.root);
  let sh = null; if (G.shield) {sh = new THREE.Mesh(G.shield, mat); sh.castShadow = true; sh.matrixAutoUpdate = false; sh.frustumCulled = false; g.add(sh)}
  scene.add(g);
  const pips = K.shield ? [0, 1, 2].map(() => {const p = new THREE.Mesh(pipGeo, pipMat); p.visible = false; scene.add(p); return p}) : [];
  const ang = {}, av = {};
  return {born: 0, yaw: null, skin, id, k, g, parts, mat, gmat, sh, pips, ang, av, x: null, z: Z + ((id % 3) - 1) * .16, t: 0, ph: 0, state: 'anim', wind: 0, strikeT: 0, flash: 0,
   hr: {lean: {x: 0, v: 0}, tilt: {x: 0, v: 0}, tw: {x: 0, v: 0}, arm: {x: 0, v: 0}}, pts: null, prev: null, face: 1, rag: null, shieldBody: null, scale: G.scale}}
 const spring = (o, k, d, dt) => {let t = Math.min(dt, .1); while (t > 0) {const h = Math.min(t, 1 / 120); t -= h; o.v += (-k * o.x - 2 * Math.sqrt(k) * d * o.v) * h; o.x += o.v * h} if (!(Math.abs(o.x) < 2)) {o.x = Math.max(-2, Math.min(2, o.x || 0)); o.v = 0}};

 // draw a body from its 15 points: each part placed in its bone's frame (a right-handed basis, so nothing is ever drawn inside out)
 function place(o, P) {pelvisFrame(P, Fp); chestFrame(P, Fc);
  for (const [name, a, b, fr] of BODIES) {const F = fr === 'p' ? Fp : Fc, A = J[a] * 3, B = J[b] * 3;
   if (name === 'pelvis') {_o.set(P[J.pel * 3], P[J.pel * 3 + 1], P[J.pel * 3 + 2]); _x.fromArray(Fp.f); _y.fromArray(Fp.u); _z.fromArray(Fp.s)}
   else {const a0 = name === 'spine' ? J.pel * 3 : A; _o.set(P[a0], P[a0 + 1], P[a0 + 2]); _y.set(P[B] - P[a0], P[B + 1] - P[a0 + 1], P[B + 2] - P[a0 + 2]).normalize();
    _z.fromArray(F.s); _x.crossVectors(_y, _z); if (_x.lengthSq() < 1e-6) _x.fromArray(F.f); _x.normalize(); _z.crossVectors(_x, _y).normalize()}
   for (const m of o.parts[name]) {m.matrix.makeBasis(_x, _y, _z).setPosition(_o); m.matrixWorldNeedsUpdate = true}}
  // the shield rides the left forearm, its face forward of the arm and a little outward, until it is dropped
  // (its face takes the CHEST's frame, turned out a little to the shield side: strapped flat to the forearm it lay like a tray, seen)
  if (o.sh && !o.shieldBody) {const s = o.scale, i = J.elL * 3, j = J.haL * 3, u = .6, c = [P[i] + (P[j] - P[i]) * u, P[i + 1] + (P[j + 1] - P[i + 1]) * u, P[i + 2] + (P[j + 2] - P[i + 2]) * u];
   _x.fromArray(Fc.f); _z.fromArray(Fc.s); _x.addScaledVector(_z, -.35).normalize(); _y.fromArray(Fc.u); _z.crossVectors(_x, _y).normalize(); _y.crossVectors(_z, _x);
   o.sh.matrix.makeBasis(_x, _y, _z).setPosition(c[0] + _x.x * .14 * s, c[1] + _x.y * .14 * s, c[2] + _x.z * .14 * s); o.sh.matrixWorldNeedsUpdate = true}}

 // UC-SBF31 2: the additive hit reaction - the spine and head bend the way the hit pushes (dir = the hit's x direction)
 function flinch(o, dir, w, what) {const along = dir * (o.face || 1), h = o.hr, k = reduce ? .5 : 1;
  if (what === 3 || what === 4) {h.arm.v += (what === 4 ? 9 : 6) * k; h.lean.v -= along * 2 * k; return}
  h.lean.v += along * (5 + 4 * w) * k; h.tilt.v += along * (9 + 6 * w) * k; h.tw.v += (Math.random() - .5) * 6 * k; o.flash = .09}
 // UC-SBF31 3: into a ragdoll from the pose it is in, with the speed it already had, plus the hit
 function toRagdoll(o, dir, w, alive) {
  const r = new Ragdoll(o.pts, {floor, box, scale: o.scale}); if (o.prev) r.seedFrom(o.prev, o.prevDt || 1 / 60);
  const c = J.chs * 3, P = o.pts, kick = alive ? [dir * 5.5, 8.5] : w === 2 ? [dir * 9, 7.5] : [dir * 6.5, 4.5];
  r.impulse(kick[0], kick[1], (Math.random() - .5) * 1.2, P[c], P[c + 1], P[c + 2], .55);
  // a little spin: the head snaps further than the hips
  r.impulse(dir * 2.5, 1.5, 0, P[J.hed * 3], P[J.hed * 3 + 1], P[J.hed * 3 + 2], .25);
  o.rag = r; o.state = alive ? 'rag' : 'dead'; o.ragT = 0; o.groundT = 0; o.landed = false; return r}
 // UC-SBF31 4: a hit on a body that is already flying adds to it
 function juggle(o, dir, w) {const r = o.rag, c = J.pel * 3; r.anchor = null; r.impulse(dir * (4 + 3 * w), 5.5 + 3 * w, 0, r.p[c], r.p[c + 1], r.p[c + 2], .7); o.flash = .12; o.juggled = (o.juggled || 0) + 1}
 // UC-SBF31 3: the shield-bearer's shield leaves its arm as its own rigid body, with the arm's speed and a share of the hit
 function dropShield(o, dir) {if (!o.sh || o.shieldBody) return; const e = o.sh.matrix.elements, c = [e[12], e[13], e[14]], n = [e[0], e[1], e[2]], a = [e[4], e[5], e[6]];
  const s = new Shield(c, n, a, SHIELD_R * o.scale, {floor, box}); const v = o.rag ? [(o.rag.p[J.haL * 3] - o.rag.q[J.haL * 3]) * 60, (o.rag.p[J.haL * 3 + 1] - o.rag.q[J.haL * 3 + 1]) * 60] : [0, 0];
  s.setVel(v[0] * .6 + dir * 2.5, Math.max(1.5, v[1] * .5 + 2), (Math.random() - .5)); s.impulse(0, 0, 1.2, c[0] + a[0] * .5, c[1] + a[1] * .5, c[2] + a[2] * .5, .2); o.shieldBody = s;
  o.pips.forEach(p => {scene.remove(p)}); o.pips = []}
 function live() {let n = 0; for (const o of objs.values()) if (o.rag) n++; return n + dead.filter(d => !d.fading).length}
 function kill(o, dir, w) {objs.delete(o.id); deadIds.add(o.id); o.pips.forEach(p => scene.remove(p)); o.pips = [];
  if (!o.pts) {scene.remove(o.g); return}
  if (o.rag) {o.state = 'dead'; o.rag.anchor = null; juggle(o, dir, w)} else toRagdoll(o, dir, w, false);
  dropShield(o, dir); o.deadT = 0; o.restT = 0; dead.push(o);
  // UC-SBF31 3b: over the cap, the oldest body fades out now
  while (live() > cap) {const d = dead.find(x => !x.fading); if (!d) break; d.fading = .3}}

 // the sim's word on a hit (alternate 3a): ['mh', id, dir, weight, what]
 function event(ev) {if (ev[0] !== 'mh') return; const [, id, dir, w, what] = ev;
  const o = objs.get(id) || dead.find(d => d.id === id);
  if (!o) return;
  if (o.state === 'dead') {if (what !== 3 && what !== 4 && !o.killHit) {o.killHit = 1; juggle(o, dir, w)} return}
  if (what === 2) {kill(o, dir, w); return}
  if (o.state === 'rag' && (what === 0 || what === 1)) {juggle(o, dir, w); return}
  if (what === 1 && o.pts && live() < cap) {toRagdoll(o, dir, w, true); return}
  flinch(o, dir, w, what)}

 function poseFor(o, row, dt) {const [, k, , y, face, , guard, wind, hurt, stun] = row, W = MOB[k].wind;
  if (o.wind > 0 && wind <= 0 && !(stun > 0)) o.strikeT = .24;
  o.wind = wind; o.strikeT = Math.max(0, o.strikeT - dt);
  let P;
  if (y > .05) P = clip('fall', k)(o.t);
  else if (stun > 0) P = clip('stagger', k)(o.t);
  else if (wind > 0) P = clip('windup', k)(Math.min(1, 1 - wind / W));
  else if (o.strikeT > 0) P = clip('strike', k)(1 - o.strikeT / .24);
  else if (Math.abs(o.vx) > .6) P = clip('run', k)(o.t, o.ph);
  else if (k === 'shield' && guard > 0) P = clip('guard', k)(o.t);
  else P = clip('idle', k)(o.t);
  if (k === 'shield' && guard > 0 && !(wind > 0) && Math.abs(o.vx) > .6) {P.a1 = 1.4; P.e1 = .95}   // the guard stays up while it walks
  return P}

 // minions-stack-into-one-body: the sim lets minions share one x (one cleave takes them all, and the fights are tuned to that), so the view
 // stands the ones on their feet .55 apart, at most .9 off where the sim has them: a wave is several bodies you can count
 function spread(list) {const out = new Map(), L = (list || []).filter(r => !deadIds.has(r[0]) && r[3] <= .05 && objs.get(r[0])?.state !== 'rag').sort((a, b) => a[2] - b[2] || a[0] - b[0]);
  const n = L.length, p = [], q = [], G = .55;
  for (let i = 0; i < n; i++) p[i] = i ? Math.max(L[i][2], p[i - 1] + G) : L[i][2];
  for (let i = n - 1; i >= 0; i--) q[i] = i < n - 1 ? Math.min(L[i][2], q[i + 1] - G) : L[i][2];
  L.forEach((r, i) => out.set(r[0], Math.max(-.9, Math.min(.9, (p[i] + q[i]) / 2 - r[2])))); return out}
 function draw(list, dt, heroes) {clock += dt; const seen = new Set(), apart = spread(list);
  for (const row of list || []) {const [id, k, x, y, face, hp, guard, wind, hurt, stun] = row; if (deadIds.has(id)) continue; seen.add(id);
   let o = objs.get(id); if (!o) {o = make(id, k); objs.set(id, o)}
   o.t += dt; if (o.x == null) o.x = x; o.off = (o.off || 0) + ((apart.get(id) || 0) - (o.off || 0)) * Math.min(1, dt * 6); const px = o.x; o.x += (x + o.off - o.x) * Math.min(1, dt * 20); o.vx = (o.x - px) / Math.max(dt, 1e-3); o.ph += dt * (2 + Math.abs(o.vx) * 2.2); o.face = face || o.face;
   o.prev = o.pts ? Float64Array.from(o.pts) : null; o.prevDt = dt;
   if (o.state === 'rag') {const r = o.rag; o.ragT += dt;
    // UC-SBF31 3: alive and launched - it tumbles, its pelvis steered toward where the sim has it; down on the walkway it lies a moment
    r.anchor = y > .05 ? {x: o.x, y: y + 1.15 * o.scale, k: .12} : {x: o.x, y: null, k: .05};
    if (y <= .05) o.groundT += dt;
    r.update(dt, maxSub);
    if (o.groundT > .55 || o.ragT > 4) {pelvisFrame(r.p, Fp); o.state = 'getup'; o.gu = 0; o.from = Float64Array.from(r.p); o.faceUp = Fp.f[1] > 0; o.rag = null}
    o.pts = r.p}
   else if (o.state === 'getup') {o.gu += dt / .8; const P = clip('getup', k)(o.gu, o.faceUp), tgt = posePoints(P, o.x, 0, o.z, o.face, o.scale), b = Math.min(1, o.gu * 3);
    o.pts = new Float64Array(NP * 3); for (let i = 0; i < NP * 3; i++) o.pts[i] = o.from[i] + (tgt[i] - o.from[i]) * b;
    if (o.gu >= 1) {o.state = 'anim'; for (const n in P) {o.ang[n] = P[n]; o.av[n] = 0}}}
   else {const T = poseFor(o, row, dt), stiff = wind > 0 || o.strikeT > 0 ? 700 : 300;
    for (const n in T) {if (typeof T[n] !== 'number') continue; if (o.ang[n] == null) {o.ang[n] = T[n]; o.av[n] = 0} const s = {x: o.ang[n] - T[n], v: o.av[n]}; spring(s, stiff, .65, dt); o.ang[n] = T[n] + s.x; o.av[n] = s.v}
    for (const n in o.ang) if (T[n] == null) {const s = {x: o.ang[n], v: o.av[n]}; spring(s, stiff, .65, dt); o.ang[n] = s.x; o.av[n] = s.v}
    for (const n in o.hr) spring(o.hr[n], n === 'tilt' ? 160 : 260, .45, dt);
    const P = {...o.ang, air: !!T.air}; P.lean = (P.lean || 0) + o.hr.lean.x; P.tilt = (P.tilt || 0) + o.hr.tilt.x; P.tw = (P.tw || 0) + o.hr.tw.x; P.a1 = (P.a1 || 0) + o.hr.arm.x * .35; P.e1 = (P.e1 || 0) + o.hr.arm.x * .2;
    o.pts = posePoints(P, o.x, T.air ? y + 1.2 * o.scale : y, o.z, o.face, o.scale)}
   // a hit flashes warm, not white: a white-out hid the flinch itself (seen in the first strip)
   place(o, o.pts); o.flash = Math.max(0, o.flash - dt);
   o.mat.emissive.setRGB(o.flash > 0 ? .22 : hurt > 0 ? .12 : 0, o.flash > 0 ? .16 : hurt > 0 ? .08 : 0, o.flash > 0 ? .16 : hurt > 0 ? .08 : 0);
   o.mat.color.setScalar(.55 + .45 * hp);
   if (o.skin) skinDraw(o, row, dt);
   o.pips.forEach((p, i) => {p.visible = i < guard; p.position.set(o.x + (i - 1) * .3, o.pts[J.hed * 3 + 1] + .55, 1.35)})}
  // a minion that left the snapshot with no kill event reaching us (a guest's trimmed fx): it still dies, thrown away from the nearest hero
  for (const [id, o] of objs) if (!seen.has(id)) {if (!dt || !o.pts) {objs.delete(id); scene.remove(o.g); o.pips.forEach(p => scene.remove(p)); continue}
   let dir = -(o.face || 1), best = Infinity; for (const h of heroes || []) {const d = Math.abs(h.x - o.x); if (d < best) {best = d; dir = Math.sign(o.x - h.x) || dir}}
   kill(o, dir, 1)}
  // the dead: tumble, slide, rest, lie a while, fade
  for (let i = dead.length - 1; i >= 0; i--) {const o = dead[i], r = o.rag; o.deadT += dt;
   r.update(dt, maxSub); if (o.shieldBody) o.shieldBody.update(dt, maxSub);
   if (!o.landed && r.p[J.pel * 3 + 1] < .45 * o.scale) {o.landed = true; if (puff) puff(r.p[J.pel * 3], .1, r.p[J.pel * 3 + 2], 6)}
   if (r.asleep) o.restT += dt;
   if (!o.fading && (o.restT > 2.5 || o.deadT > 7)) o.fading = .7;
   place(o, r.p);
   if (o.shieldBody) {const S = o.shieldBody.pose(); _x.fromArray(S.n); _y.fromArray(S.a); _z.crossVectors(_x, _y).normalize(); _y.crossVectors(_z, _x); o.sh.matrix.makeBasis(_x, _y, _z).setPosition(S.c[0], S.c[1], S.c[2]); o.sh.matrixWorldNeedsUpdate = true}
   o.mat.emissive.setScalar(0); o.mat.color.setScalar(.5);
   if (o.skin) skinDraw(o, null, dt);
   if (o.fading) {o.fadeT = (o.fadeT || 0) + dt; const a = Math.max(0, 1 - o.fadeT / o.fading); o.mat.transparent = true; o.gmat.transparent = true; o.mat.opacity = a; o.gmat.opacity = a; o.mat.depthWrite = a > .5; if (o.skin) o.skin.fade(a);
    if (a <= 0) {scene.remove(o.g); o.mat.dispose(); o.gmat.dispose(); if (o.skin) o.skin.dispose(); dead.splice(i, 1); deadIds.delete(o.id)}}}}

 function clear() {for (const o of objs.values()) {scene.remove(o.g); o.pips.forEach(p => scene.remove(p))} for (const o of dead) scene.remove(o.g); objs.clear(); dead.length = 0; deadIds.clear()}
 // for the tools (polish/tools/shot_ragdoll.py) and the frame-time probe
 const debug = {get live() {return live()}, get dead() {return dead.length}, objs, cap, maxSub,
  // where the newest dead body lies, and its dropped shield (for framing a strip)
  last() {const d = dead[dead.length - 1]; if (!d) return null; const r = d.rag.p, S = d.shieldBody && d.shieldBody.pose(); return {pel: [r[J.pel * 3], r[J.pel * 3 + 1]], shield: S ? [S.c[0], S.c[1], S.n[1]] : null, asleep: d.rag.asleep}},
  energy() {return dead.map(d => d.rag.energy())}, asleep() {return dead.map(d => d.rag.asleep)}};
 // guard-arrow-on-pips: the world point just above a guarded minion's middle pip, so a pointer can sit over the pips and not on them
  const pipTop = id => {const o = objs.get(id); if (!o || !o.pips.length || !o.pips[0].visible) return null; const p = o.pips[1].position; return [p.x, p.y + pipGeo.parameters.radius, p.z]};
  return {draw, event, clear, debug, setSkin, pipTop}}
