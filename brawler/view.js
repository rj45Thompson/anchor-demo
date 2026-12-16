// Suds & Thunder: the drawing. Fighters are chunky toy puppets built in code, cel-shaded with an ink outline; the town is built the same way.
import {KINDS, MOVES, AREAS, DEPTH, maxHp} from './core.js';
import {LOOKS, STUFFING, BLOW_HEIGHT, blowSize, knock, voxelsFor, objectVoxels, exposed} from './voxel.js';
import {Debris} from './debris.js';
import {Ragdoll, BODY_STICKS, BODY_PARTS, BODY_MASS, bodyLimits, LIMB_STICKS} from './ragdoll.js';
const T = window.THREE;

const ramp = (() => {
  const t = new T.DataTexture(new Uint8Array([105, 105, 105, 175, 175, 175, 255, 255, 255]), 3, 1, T.RGBFormat);
  t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t;
})();
const INK = new T.MeshBasicMaterial({color: 0x14101c, side: T.BackSide});
const mats = new Map();
function toon(color) {
  if (!mats.has(color)) mats.set(color, new T.MeshToonMaterial({color, gradientMap: ramp}));
  return mats.get(color);
}
const geos = new Map();
function geo(key, make) { if (!geos.has(key)) geos.set(key, make()); return geos.get(key); }
const ball = () => geo('ball', () => new T.SphereGeometry(1, 20, 14));
const box = () => geo('box', () => new T.BoxGeometry(1, 1, 1));
const tube = () => geo('tube', () => new T.CylinderGeometry(1, 1, 1, 16));
const cone = () => geo('cone', () => new T.ConeGeometry(1, 1, 14));

// one inked part: sx sy sz are its half-sizes (ball) or full sizes (box)
function part(parent, g, color, [sx, sy, sz], [x, y, z] = [0, 0, 0], ink = 0.028, material = null) {
  const m = new T.Mesh(g, material || toon(color));
  m.scale.set(sx, sy, sz); m.position.set(x, y, z);
  if (ink) {
    const o = new T.Mesh(g, INK), full = g === box() ? 1 : g === ball() ? 0.5 : 0.5;
    o.scale.set(1 + ink / (sx * full), 1 + ink / (sy * (g === ball() ? 0.5 : full)), 1 + ink / (sz * full));
    m.add(o);
  }
  parent.add(m); return m;
}
function joint(parent, x, y, z) { const j = new T.Group(); j.position.set(x, y, z); parent.add(j); return j; }

// a fighter: the skeleton the poses drive, with a body of voxels hung on each joint
const cube = () => geo('cube', () => new T.BoxGeometry(1, 1, 1));
const tmpM = new T.Matrix4(), tmpC = new T.Color();
const painted = (vox, skin, i) => skin[i] ? vox.colors[i] : STUFFING;   // under the paint a fighter is stuffing
function paint(mesh, vox, skin, shown) {
  let n = 0;
  for (const i of shown) {
    tmpM.makeScale(vox.size, vox.size, vox.size).setPosition(vox.pos[i * 3], vox.pos[i * 3 + 1], vox.pos[i * 3 + 2]);
    mesh.setMatrixAt(n, tmpM);
    const c = painted(vox, skin, i), shade = 0.93 + ((i * 2654435761 >>> 24) / 255) * 0.12;   // no two cubes quite alike
    mesh.setColorAt(n, tmpC.setHex(c).convertSRGBToLinear().multiplyScalar(shade));
    n++;
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

function buildPuppet(kind) {
  const L = LOOKS[kind], root = new T.Group(), body = joint(root, 0, 0, 0);
  const mat = new T.MeshLambertMaterial();
  const parts = {};
  const add = (name, parent) => {
    const vox = voxelsFor(kind, name), alive = new Uint8Array(vox.count).fill(1);
    const mesh = new T.InstancedMesh(cube(), mat, vox.count);
    mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
    const skin = new Uint8Array(vox.count), shown = exposed(vox, alive);
    for (const i of shown) skin[i] = 1;
    paint(mesh, vox, skin, shown);
    parent.add(mesh);
    parts[name] = {vox, alive, skin, mesh};
  };
  const hips = joint(body, 0, 0.74, 0); add('hips', hips);
  const torso = joint(hips, 0, 0.05, 0); add('torso', torso);
  const head = joint(torso, 0, 0.75, 0); add('head', head);
  const arm = (s, side) => {
    const sh = joint(torso, 0, 0.6, s * (L.belly ? 0.42 : 0.35)); add('upper' + side, sh);
    const el = joint(sh, 0, -0.32, 0); add('fore' + side, el);
    return {sh, el};
  };
  const leg = (s, side) => {
    const hp = joint(hips, 0, -0.04, s * 0.14); add('thigh' + side, hp);
    const kn = joint(hp, 0, -0.35, 0); add('shin' + side, kn);
    return {hp, kn};
  };
  const p = {root, body, hips, torso, head, parts, hp: null, off: {}, mat, aR: arm(1, 'R'), aL: arm(-1, 'L'), lR: leg(1, 'R'), lL: leg(-1, 'L'), kind, holding: null, held: null};
  const sh = new T.Mesh(geo('shadow', () => new T.CircleGeometry(0.55, 24)), new T.MeshBasicMaterial({color: 0x2a1408, transparent: true, opacity: 0.28, depthWrite: false}));
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02; root.add(sh); p.shadow = sh;
  return p;
}
// health coming back puts the same share of the missing cubes back
function mend(p, share) {
  for (const k of Object.values(p.parts)) {
    const gone = [];
    for (let i = 0; i < k.vox.count; i++) if (!k.alive[i]) gone.push(i);
    if (!gone.length) continue;
    for (const i of gone.slice(0, Math.ceil(gone.length * share))) k.alive[i] = 1;
    paint(k.mesh, k.vox, k.skin, exposed(k.vox, k.alive));
  }
}
// hangs a voxel part between two points of a ragdoll: from the first, pointing at the second
const UP = new T.Vector3(0, 1, 0), dirV = new T.Vector3(), atV = new T.Vector3(), rotQ = new T.Quaternion(), scaleV = new T.Vector3();
function hang(mesh, rag, a, b, sign, size) {
  atV.fromArray(rag.p, a * 3);
  dirV.fromArray(rag.p, b * 3).sub(atV).normalize().multiplyScalar(sign);
  rotQ.setFromUnitVectors(UP, dirV);
  mesh.matrix.compose(atV, rotQ, scaleV.setScalar(size));
  mesh.matrixWorldNeedsUpdate = true;
}
const hangM = new T.Matrix4(), poseP = new T.Vector3(), poseQ = new T.Quaternion(), ragP = new T.Vector3(), ragQ = new T.Quaternion(), oneV = new T.Vector3();
function frameOf(out, rag, a, b) {
  atV.fromArray(rag.p, a * 3);
  dirV.fromArray(rag.p, b * 3).sub(atV).normalize();
  rotQ.setFromUnitVectors(UP, dirV);
  return out.compose(atV, rotQ, scaleV.setScalar(1));
}
// a fighter who is knocked down or out goes limp: the points start where their joints are, moving the way the blow sent them
function goLimp(scene, p, f) {
  p.root.updateMatrixWorld(true);
  const size = KINDS[f.kind].size, at = (obj, x, y, z, r) => [...obj.localToWorld(new T.Vector3(x, y, z)).toArray(), r * size];
  const pts = [at(p.hips, 0, 0, 0, 0.17), at(p.torso, 0, 0.72, 0, 0.17), at(p.head, 0, 0.45, 0, 0.2),
    at(p.aR.sh, 0, 0, 0, 0.1), at(p.aL.sh, 0, 0, 0, 0.1), at(p.aR.el, 0, 0, 0, 0.09), at(p.aL.el, 0, 0, 0, 0.09), at(p.aR.el, 0, -0.35, 0, 0.12), at(p.aL.el, 0, -0.35, 0, 0.12),
    at(p.lR.hp, 0, 0, 0, 0.12), at(p.lL.hp, 0, 0, 0, 0.12), at(p.lR.kn, 0, 0, 0, 0.1), at(p.lL.kn, 0, 0, 0, 0.1), at(p.lR.kn, 0, -0.32, 0, 0.11), at(p.lL.kn, 0, -0.32, 0, 0.11)];
  const push = f.vx || -f.face * 3, up = Math.max(f.vy, 2.5);
  // the top of the body is thrown harder than the feet, so it folds over and tumbles
  p.rag = new Ragdoll(pts, BODY_STICKS, (i) => { const h = pts[i][1] - f.y; return [push * (0.25 + h * 0.75), up * (0.55 + h * 0.3), (Math.random() - 0.5) * 2.2]; }, {mass: BODY_MASS, limits: bodyLimits(pts)});
  p.ragGroup = new T.Group(); scene.add(p.ragGroup);
  p.ragOff = {};
  for (const [name, k] of Object.entries(p.parts)) {
    const [a, b] = BODY_PARTS[name];
    p.ragOff[name] = frameOf(new T.Matrix4(), p.rag, a, b).invert().multiply(k.mesh.matrixWorld.clone());
    k.home = k.mesh.parent; k.mesh.matrixAutoUpdate = false; p.ragGroup.add(k.mesh);
  }
  p.rise = 0;
}
function getUp(scene, p) {
  for (const k of Object.values(p.parts)) { k.home.add(k.mesh); k.mesh.matrix.identity(); k.mesh.position.set(0, 0, 0); k.mesh.quaternion.identity(); k.mesh.scale.set(1, 1, 1); k.mesh.matrixAutoUpdate = true; }
  scene.remove(p.ragGroup);
  p.rag = null; p.ragGroup = null; p.root.visible = true;
}
function drawLimp(p, f, dt) {
  p.rag.step(dt);
  if (!p.rag.asleep) p.rag.shift((f.x - p.rag.p[0]) * Math.min(1, dt * 3), (f.z - p.rag.p[2]) * Math.min(1, dt * 3));   // stay with where the rules say they are
  // getting up: each part is brought back from where it lies to where the animation wants it
  p.rise = f.state === 'getup' ? ease(Math.min(1, f.t / 0.48)) : 0;
  if (p.rise > 0) p.root.updateMatrixWorld(true);
  for (const [name, [a, b]] of Object.entries(BODY_PARTS)) {
    const k = p.parts[name], m = k.mesh.matrix;
    frameOf(hangM, p.rag, a, b); m.multiplyMatrices(hangM, p.ragOff[name]);
    if (p.rise > 0) {
      m.decompose(ragP, ragQ, oneV);
      k.home.matrixWorld.decompose(poseP, poseQ, scaleV);
      m.compose(ragP.lerp(poseP, p.rise), ragQ.slerp(poseQ, p.rise), oneV);
    }
    k.mesh.matrixWorldNeedsUpdate = true;
  }
}
// an arm or a leg on its own: two voxel parts
function buildLimb(kind, of) {
  const g = new T.Group(), mat = new T.MeshLambertMaterial();
  g.userData.parts = (kind === 'arm' ? ['upperR', 'foreR'] : ['thighR', 'shinR']).map((name) => {
    const vox = voxelsFor(of, name), alive = new Uint8Array(vox.count).fill(1), skin = new Uint8Array(vox.count), shown = exposed(vox, alive);
    for (const i of shown) skin[i] = 1;
    const mesh = new T.InstancedMesh(cube(), mat, vox.count);
    mesh.frustumCulled = false; mesh.castShadow = true;
    paint(mesh, vox, skin, shown); g.add(mesh);
    return mesh;
  });
  g.userData.mat = mat;
  return g;
}
function holdLimb(g) {   // straight, as something to swing
  const [a, b] = g.userData.parts;
  a.position.set(0, 0, 0); b.position.set(0, -0.32, 0);
}
function dropPuppet(scene, p) {
  if (p.ragGroup) scene.remove(p.ragGroup);
  scene.remove(p.root);
  for (const k of Object.values(p.parts)) k.mesh.dispose();
  p.mat.dispose(); p.shadow.material.dispose();
}

const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);
// 0 -> 1 up to the hit (fast at the end, like a strike), held through the window, back to 0 by the end of the move
function strike(f, m) {
  if (f.t < m.a) { const u = f.t / m.a; return u * u * (2 - u); }
  if (f.t < m.b) return 1;
  return 1 - ease(Math.min(1, (f.t - m.b) / (m.dur - m.b)));
}

// Poses are kickboxing: orthodox stance, left side leading. Angles in radians.
//   hy hip height, hx hips forward, bz body fallen over, by body yaw, tz torso lean (negative is forward), ty torso turn, hz chin
//   aR aL shoulder [raise, out]   eR eL elbow bend   lR lL hip flex   kR kL knee bend   xR xL leg out to the side
const GUARD = {hy: 0.7, hx: 0, bz: 0, by: -0.42, tz: -0.2, ty: 0, hz: -0.16,
  aR: [0.78, -0.42], eR: 2.38, aL: [1.02, 0.34], eL: 2.08, lR: -0.3, kR: -0.5, lL: 0.4, kL: -0.46, xR: -0.08, xL: 0.08};
function mixPose(R, to, k) {
  for (const [key, v] of Object.entries(to)) {
    if (Array.isArray(v)) R[key] = [lerp(R[key][0], v[0], k), lerp(R[key][1], v[1], k)];
    else R[key] = lerp(R[key], v, k);
  }
}

function posePuppet(p, f, time) {
  const R = {...GUARD, aR: [...GUARD.aR], aL: [...GUARD.aL]};
  const s = f.state, ph = time * 10 + f.id;
  if (s === 'idle') {   // light on the feet
    const b = Math.sin(time * 5.2 + f.id);
    R.hy += b * 0.022; R.kR -= b * 0.07; R.kL -= b * 0.07; R.tz += Math.sin(time * 2.6 + f.id) * 0.035; R.aL[0] += b * 0.05; R.aR[0] -= b * 0.03;
  }
  if (s === 'walk') {   // step and slide, hands stay home
    const w = Math.sin(ph); R.lR = -0.1 + w * 0.6; R.lL = 0.15 - w * 0.6; R.kR = -0.35 - Math.max(0, -w) * 0.75; R.kL = -0.35 - Math.max(0, w) * 0.75;
    R.hy += Math.abs(Math.cos(ph)) * 0.045; R.ty = w * 0.1; R.by = -0.3;
  }
  if (s === 'block') mixPose(R, {aR: [1.38, -0.55], aL: [1.38, 0.55], eR: 2.45, eL: 2.45, tz: -0.38, hz: -0.34, hy: 0.64, kR: -0.7, kL: -0.7}, 1);
  if (s === 'jump') mixPose(R, {lR: 0.9, kR: -1.6, lL: 0.6, kL: -1.5, hy: 0.76}, 1);
  if (s === 'hurt') { const k = 1 - Math.min(1, f.t / 0.34); mixPose(R, {tz: 0.5, hz: 0.55, ty: -0.45, aR: [0.35, -0.55], aL: [0.3, 0.6], eR: 1.3, eL: 1.2, hx: -0.14, lR: -0.55}, k); }
  if (s === 'held') mixPose(R, {tz: 0.2, hz: -0.4 + Math.sin(time * 12) * 0.12, aR: [0.1, -0.2], aL: [0.1, 0.2], eR: 0.3, eL: 0.3, lR: Math.sin(time * 14) * 0.4, lL: -Math.sin(time * 14) * 0.4, hy: 0.84, by: 0}, 1);
  if (s === 'down' || s === 'ko') {
    const k = ease(Math.min(1, f.t / 0.3));
    mixPose(R, {bz: 1.45, aR: [2.6, -0.3], aL: [2.4, 0.3], eR: 0.3, eL: 0.3, lR: 0.5, lL: 0.2, kR: -0.5, kL: -0.3, hz: 0.3, by: 0, tz: 0}, k);
  }
  if (s === 'getup') { const k = ease(Math.min(1, f.t / 0.5)), mid = Math.sin(k * Math.PI); R.bz = 1.45 * (1 - k); R.tz -= 0.5 * mid; R.kR -= 0.9 * mid; R.kL -= 0.9 * mid; R.lR += 0.7 * mid; R.lL += 0.4 * mid; }
  if (s === 'attack') {
    const m = MOVES[f.move], k = strike(f, m), mv = f.move, load = f.t < m.a ? Math.sin(Math.min(1, f.t / m.a) * Math.PI) : 0;
    if (mv === 'jab') mixPose(R, {aL: [1.6, 0.06], eL: 0.04, ty: -0.42, tz: -0.3, hx: 0.17, lL: 0.58, kL: -0.55, lR: -0.46, kR: -0.38, hz: -0.24, aR: [0.84, -0.48], eR: 2.48}, k);
    if (mv === 'cross') mixPose(R, {aR: [1.62, -0.04], eR: 0.04, ty: 0.98, by: -0.12, tz: -0.38, hx: 0.26, lL: 0.66, kL: -0.7, lR: -0.62, kR: -0.22, xR: 0.12, hz: -0.26, aL: [0.95, 0.5], eL: 2.45}, k);
    if (mv === 'upper') {
      mixPose(R, {hy: 0.57, tz: -0.5, kR: -0.95, kL: -0.95, ty: -0.25, aR: [0.3, -0.3], eR: 1.9}, load * 0.9);
      mixPose(R, {aR: [2.25, -0.12], eR: 1.45, ty: 0.85, by: -0.1, tz: 0.12, hy: 0.78, hx: 0.22, lR: -0.4, kR: -0.15, kL: -0.2, aL: [1.0, 0.5], eL: 2.4}, k);
    }
    if (mv === 'kick') {   // roundhouse off the rear leg: knee up, hip turns over, shin whips through, knee folds it home
      const up = f.t < m.a ? ease(Math.min(1, f.t / (m.a * 0.55))) : f.t < m.b ? 1 : 1 - ease(Math.min(1, (f.t - m.b) / (m.dur - m.b)));
      const out = f.t < m.a * 0.55 ? 0 : f.t < m.a ? ease((f.t - m.a * 0.55) / (m.a * 0.45)) : f.t < m.b ? 1 : 1 - ease(Math.min(1, (f.t - m.b) / ((m.dur - m.b) * 0.45)));
      mixPose(R, {lR: 1.05, kR: -2.15, xR: -0.75, by: 0.15, tz: 0.12, hy: 0.76, lL: 0.05, kL: -0.3, aL: [1.15, 0.55], eL: 2.2, aR: [0.55, -0.75], eR: 1.5}, up);
      mixPose(R, {lR: 2.02, kR: -0.04, xR: -0.3, by: 0.38, ty: -0.45, tz: 0.82, hx: -0.06, hy: 0.8, lL: -0.18, kL: -0.12, hz: -0.42, aR: [-0.25, -0.95], eR: 0.45}, out);
    }
    if (mv === 'jumpkick') mixPose(R, {lR: 1.62, kR: -0.04, lL: 0.95, kL: -2.2, tz: 0.42, by: 0.1, hy: 0.78, aR: [0.3, -0.8], eR: 1.1, aL: [1.2, 0.5], eL: 2.2}, Math.min(1, f.t / 0.1));
    if (mv === 'swing') { mixPose(R, {aR: [3.05, -0.25], eR: 0.55, tz: 0.28, ty: -0.6, hx: -0.08}, load); mixPose(R, {aR: [0.75, -0.05], eR: 0.2, tz: -0.55, ty: 0.95, hx: 0.24, lL: 0.66, kL: -0.7, lR: -0.55}, k * (f.t < m.a ? k : 1)); }
    if (mv === 'toss' || mv === 'hurl') { const r = Math.min(1, f.t / m.a), after = f.t > m.a; R.aR = R.aL = [after ? lerp(1.0, 2.0, k) : lerp(1.5, 3.0, r), 0]; R.aR = [...R.aR]; R.eR = R.eL = 0.4; R.tz = after ? -0.55 * k : 0.35 * r; R.by = 0; }
    if (mv === 'spin') mixPose(R, {aR: [0.2, -1.5], aL: [0.2, 1.5], eR: 0.05, eL: 0.05, by: f.t * 17, tz: 0}, 1);
    if (mv === 'cling') mixPose(R, {aR: [1.6, -0.1], eR: 0.0, aL: [0.9, 0.45], eL: 2.3, tz: -0.75, lR: -0.6, lL: 0.7, kL: -0.8, ty: 0.7, hx: 0.3, by: 0}, k);
    if (mv === 'slam') { const up = f.t < m.a; mixPose(R, up ? {aR: [3.0, -0.2], aL: [3.0, 0.2], eR: 0.2, eL: 0.2, tz: 0.25, kR: -1.0, kL: -1.0, lR: 0.7, lL: 0.7, by: 0} : {aR: [0.6, -0.2], aL: [0.6, 0.2], eR: 0.2, eL: 0.2, tz: -0.85, kR: -1.2, kL: -1.2, lR: 0.9, lL: 0.9, hy: 0.52, by: 0}, up ? 1 : k); }
    if (mv === 'charge') { const wind = f.t < m.a; mixPose(R, {tz: wind ? -0.35 + Math.sin(f.t * 40) * 0.06 : -0.9, hz: -0.2, aR: [-0.7, -0.5], aL: [-0.7, 0.5], eR: 0.3, eL: 0.3, by: 0}, wind ? 1 : k); if (!wind) { R.lR = Math.sin(time * 22) * 0.9; R.lL = -R.lR; } }
    if (mv === 'headbutt') { const wind = f.t < m.a; mixPose(R, wind ? {tz: 0.4, hz: 0.35} : {tz: -0.95, hz: -0.55, hx: 0.3, lL: 0.7, kL: -0.8}, k); }
  }
  // what is left to stand on
  const lost = (l) => f.limbs[l] <= 0, noLegs = lost('legR') && lost('legL');
  if (!['down', 'ko', 'getup', 'held'].includes(s)) {
    if (noLegs) { R.hy = 0.3 + (s === 'walk' ? Math.abs(Math.sin(ph)) * 0.07 : 0); R.tz -= 0.25; }
    else if (lost('legR') || lost('legL')) {
      R.by += 0; R.tz += (lost('legR') ? 1 : -1) * 0.12;
      if (s === 'walk') { const hop = Math.abs(Math.sin(ph * 0.75)); R.hy += hop * 0.28; const tuck = -hop * 0.9; if (lost('legR')) { R.lL = 0.35 * hop; R.kL = tuck; } else { R.lR = 0.35 * hop; R.kR = tuck; } }
    }
  }
  if (f.held != null && s !== 'attack') { R.by = 0; R.aR = [1.45, -0.1]; R.aL = [1.45, 0.1]; R.eR = R.eL = 0.5; }
  if (f.hold && s !== 'attack' && !KINDS[f.kind].weapon && (f.hold.kind === 'crate' || f.hold.kind === 'can')) { R.aR = [2.85, -0.12]; R.aL = [2.85, 0.12]; R.eR = R.eL = 0.3; }
  p.body.rotation.set(0, R.by, 0);
  p.body.rotation.z = R.bz;
  p.body.position.set(0, R.bz * 0.2, 0);
  p.hips.position.set(R.hx, R.hy, 0);
  p.torso.rotation.set(0, R.ty, R.tz);
  p.head.rotation.z = R.hz;
  p.aR.sh.rotation.set(R.aR[1], 0, R.aR[0]); p.aL.sh.rotation.set(R.aL[1], 0, R.aL[0]);
  p.aR.el.rotation.z = R.eR; p.aL.el.rotation.z = R.eL;
  p.lR.hp.rotation.set(R.xR, 0, R.lR); p.lR.kn.rotation.z = R.kR; p.lL.hp.rotation.set(R.xL, 0, R.lL); p.lL.kn.rotation.z = R.kL;
}

function buildObject(kind) {
  const vox = objectVoxels(kind), alive = new Uint8Array(vox.count).fill(1), skin = new Uint8Array(vox.count).fill(1);
  const g = new T.Group(), mesh = new T.InstancedMesh(cube(), objMat, vox.count);
  mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
  paint(mesh, vox, skin, exposed(vox, alive)); g.add(mesh);
  return g;
}
const objMat = new T.MeshLambertMaterial();

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
}
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
function mix(a, b, k) {
  const f = (s) => Math.round(lerp((a >> s) & 255, (b >> s) & 255, k)) << s;
  return f(16) | f(8) | f(0);
}

const THEMES = {
  spin:   {sky: ['#05060f', '#2a1238'], walls: [0x3a2830, 0x22303b, 0x3b3128, 0x2d2438], walk: 0x1b1a21, road: 0x15151c, lit: '#c98b3a', neon: ['#ff2d6f', '#22e4ff'], signs: ['PAWN', 'HOTEL', 'BAIL BONDS', 'LIQUOR', '24 HRS'], rest: "NANA BEA'S"},
  yards:  {sky: ['#04070d', '#142a3a'], walls: [0x1f313d, 0x3b2326, 0x3a3224, 0x23352c], walk: 0x181a1e, road: 0x101418, lit: '#8fb4c8', neon: ['#22e4ff', '#ffb020'], signs: ['PIER 3', 'KEEP OUT', 'FREIGHT', 'COLD STORE', 'PIER 5'], containers: true},
  market: {sky: ['#0b0509', '#3a0f1d'], walls: [0x3d2624, 0x302630, 0x2b3230, 0x3b2b1f], walk: 0x1d181c, road: 0x171116, lit: '#e09a4a', neon: ['#ff3b30', '#ff2d6f'], signs: ['MEATS', 'CASH', 'TATTOO', 'CARDS', 'OPEN LATE'], awnings: true},
  ledger: {sky: ['#03050e', '#111f45'], walls: [0x1f2a3f, 0x272c3a, 0x1b2638, 0x2c3344], walk: 0x191c24, road: 0x11141d, lit: '#7fb4e6', neon: ['#3d7bff', '#22e4ff'], signs: ['LOANS', 'CAPITAL', 'SECURITY', 'HOLDINGS', 'LINE 4'], rest: 'STREET CLINIC', tall: true},
  pit:    {sky: ['#0d0306', '#3a070d'], walls: [0x2e1417, 0x1f1a1d, 0x35171a, 0x221b1f], walk: 0x1c1416, road: 0x0f0a0b, lit: '#d0453a', neon: ['#ff3b30', '#ffb020'], signs: ['NO RULES', 'THE PIT', 'BETS', 'EXIT']},
  tower:  {sky: ['#07030f', '#2b0b45'], walls: [0x241838, 0x30203f, 0x1d1230, 0x35264a], walk: 0x1a1623, road: 0x120d1c, lit: '#c47ae0', neon: ['#b23bff', '#ff2d6f'], signs: ['STARK', 'PRIVATE', 'VAULT', 'NO ENTRY', 'STARK'], tall: true},
};
const SHOP_SIGNS = {dumpling: ['LUCKY NOODLE', 0xff3b30], gym: ['IRON LUNG GYM', 0x22e4ff], books: ['BACK ROOM DOJO', 0xb23bff]};

function seeded(n) { let s = n; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// cubes for the town, gathered and drawn as one mesh per street
class Bricks {
  constructor() { this.a = []; }
  add(x, y, z, w, h, d, color) { this.a.push(x, y, z, w, h, d, color); }
  mesh(r) {
    const n = this.a.length / 7, m = new T.InstancedMesh(cube(), new T.MeshLambertMaterial(), n), a = this.a;
    for (let i = 0; i < n; i++) {
      tmpM.makeScale(a[i * 7 + 3], a[i * 7 + 4], a[i * 7 + 5]).setPosition(a[i * 7], a[i * 7 + 1], a[i * 7 + 2]);
      m.setMatrixAt(i, tmpM);
      m.setColorAt(i, tmpC.setHex(a[i * 7 + 6]).convertSRGBToLinear().multiplyScalar(0.92 + r() * 0.14));
    }
    m.frustumCulled = false; m.receiveShadow = true;
    return m;
  }
}
const B = 0.25, FRONT = -0.55;   // a brick, and where the shop fronts stand

function signBoard(text, w, color) {   // a neon sign: dark box, lit tube round it, lit letters
  const tex = canvasTexture(512, 96, (g, cw, ch) => {
    g.fillStyle = '#07070b'; g.fillRect(0, 0, cw, ch);
    g.shadowColor = color; g.shadowBlur = 16; g.strokeStyle = color; g.lineWidth = 4; g.strokeRect(9, 9, cw - 18, ch - 18);
    let px = 58; g.textAlign = 'center'; g.textBaseline = 'middle';
    do { g.font = `900 ${px}px "Arial Black", Impact, sans-serif`; px -= 2; } while (g.measureText(text).width > cw - 56 && px > 16);
    g.fillStyle = color; g.fillText(text, cw / 2, ch / 2 + 3); g.fillText(text, cw / 2, ch / 2 + 3);
    g.shadowBlur = 4; g.globalAlpha = 0.55; g.fillStyle = '#ffffff'; g.fillText(text, cw / 2, ch / 2 + 3);
  });
  return new T.Mesh(new T.PlaneGeometry(w, w * 96 / 512), new T.MeshBasicMaterial({map: tex}));
}

let glow = null;
function glowTex() {
  return glow ||= canvasTexture(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  });
}
// one shop front in bricks: a window and a door below, the sign over them, flats with flower boxes above
function front(bk, g, x0, w, h, wall, lit, sign, r, door, awning, neon) {
  const cols = Math.round(w / B), rows = Math.round(h / B);
  const dark = mix(wall, 0x000000, 0.4), trim = mix(wall, 0x8a8f9c, 0.22), glass = door ? mix(door, 0x0a0a10, 0.55) : mix(wall, 0x05080d, 0.6);
  const doorC = door || mix(wall, 0x3a1d14, 0.55);
  const winTop = rows - 3;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = x0 + (i + 0.5) * B, y = (j + 0.5) * B;
    let c = (i + j) % 7 === 3 ? mix(wall, 0x000000, 0.1) : wall, z = FRONT - B / 2;
    if (i === 0 || i === cols - 1) { c = trim; z += 0.09; }
    else if (j < 10) {   // the shop itself
      const du = cols - 6;
      if (i >= du && i < du + 4 && j < 9) { c = i === du + 3 && j === 4 ? 0xf2c14e : doorC; z -= B; }
      else if (i > 1 && i < du - 1 && j > 1 && j < 9) { c = (i - 2) % 6 === 5 ? dark : glass; z -= B; }
      else if (j < 2) c = dark;
    } else if (j >= 15 && j < winTop) {   // the flats
      const u = (i - 2) % 6, v = (j - 15) % 7;
      if (i > 1 && i < cols - 2 && u < 4 && v < 5) {
        const on = ((Math.floor((i - 2) / 6) * 7 + Math.floor((j - 15) / 7) * 11 + Math.round(x0)) % 7) < 2;
        c = on ? parseInt(lit.slice(1), 16) : mix(wall, 0x1d2740, 0.6); z -= B;
        if (v === 0) bk.add(x, y, FRONT + 0.06, B, B * 0.5, 0.24, 0x17171d);
      }
    }
    bk.add(x, y, z, B, B, B, c);
  }
  for (let i = -1; i <= cols; i++) { bk.add(x0 + (i + 0.5) * B, h + B / 2, FRONT + 0.02, B, B, B * 1.6, trim); bk.add(x0 + (i + 0.5) * B, h + B * 1.5, FRONT - 0.2, B, B, B * 3, dark); }
  bk.add(x0 + w / 2, h / 2, FRONT - 1.7, w, h, 2.4, dark);   // the building behind its face
  if (awning) for (let i = 1; i < cols - 1; i++) for (let k = 0; k < 4; k++) bk.add(x0 + (i + 0.5) * B, 2.42 - k * 0.09, FRONT + 0.12 + k * B, B, 0.12, B, Math.floor(i / 2) % 2 ? 0x23222a : 0x5e1820);
  const color = door ? hex(door) : neon[Math.floor(r() * neon.length)];
  const board = signBoard(sign, Math.min(w - 0.7, 4.6), color);
  board.position.set(x0 + w / 2, 3.12, FRONT + 0.1); g.add(board);
  // the sign again, in the wet of the pavement
  const wet = new T.Mesh(new T.PlaneGeometry(Math.min(w - 0.9, 4.2), 2.6), new T.MeshBasicMaterial({map: glowTex(), color: new T.Color(color), transparent: true, opacity: 0.3, depthWrite: false, blending: T.AdditiveBlending}));
  wet.rotation.x = -Math.PI / 2; wet.position.set(x0 + w / 2, 0.035, FRONT + 1.55); g.add(wet);
}

// one landmark per area, against the wall, so each street is known at a glance
function landmark(g, id, x) {
  const l = new T.Group(); l.position.set(x, 0, -0.35);
  const lit = (color, s, p) => { const m = new T.Mesh(box(), new T.MeshBasicMaterial({color})); m.scale.set(...s); m.position.set(...p); l.add(m); };
  if (id === 'spin') {   // the burning barrel on the corner
    part(l, tube(), 0x3b2a24, [0.45, 1.0, 0.45], [0, 0.5, 0.3], 0.02);
    for (let i = 0; i < 9; i++) lit([0xff6a00, 0xffb020, 0xff3b30][i % 3], [0.2, 0.3 + (i % 4) * 0.16, 0.2], [Math.sin(i * 2.4) * 0.26, 1.12 + (i % 4) * 0.08, 0.3 + Math.cos(i * 2.4) * 0.26]);
  } else if (id === 'yards') {   // the dock crane
    part(l, box(), 0x6b4a12, [0.5, 6.2, 0.5], [0, 3.1, 0], 0.035);
    part(l, box(), 0x6b4a12, [5.4, 0.42, 0.45], [1.9, 5.9, 0], 0.035);
    part(l, box(), 0x07070a, [0.06, 2.6, 0.06], [3.9, 4.4, 0], 0);
    part(l, box(), 0x3b2326, [1.5, 1.1, 0.8], [3.9, 2.6, 0], 0.03);
    lit(0xff2020, [0.22, 0.22, 0.22], [4.5, 6.25, 0]);
  } else if (id === 'market') {   // the gate of Meat Row
    for (const s of [-1, 1]) { part(l, box(), 0x17171d, [0.4, 4.6, 0.4], [s * 2.1, 2.3, 0], 0.03); lit(0xff2d6f, [0.1, 4.2, 0.1], [s * 2.1, 2.3, 0.25]); }
    part(l, box(), 0x17171d, [4.9, 0.55, 0.45], [0, 4.75, 0], 0.03);
    lit(0xff2d6f, [4.4, 0.1, 0.1], [0, 4.75, 0.28]);
  } else if (id === 'ledger') {   // a dead billboard with one eye on the street
    part(l, box(), 0x10131c, [4.6, 2.6, 0.3], [0, 4.2, 0], 0.03);
    for (const s of [-1, 1]) part(l, box(), 0x17171d, [0.25, 3, 0.25], [s * 1.6, 1.5, 0], 0.02);
    lit(0x22e4ff, [3.4, 0.14, 0.1], [0, 4.2, 0.2]); lit(0x22e4ff, [0.6, 0.6, 0.1], [0, 4.2, 0.21]);
  } else {   // the spire over Stark Tower
    part(l, box(), 0x1d1230, [3.2, 1.2, 0.9], [0, 0.6, 0], 0.03);
    part(l, box(), 0x241838, [2.0, 3.4, 0.7], [0, 2.9, 0], 0.03);
    part(l, box(), 0x30203f, [0.9, 3.0, 0.5], [0, 6.1, 0], 0.03);
    lit(0xb23bff, [0.14, 6.2, 0.1], [0, 4.0, 0.48]);
  }
  g.add(l);
}
const LANDMARK_X = {spin: 22, yards: 28, market: 51, ledger: 36, tower: 31, pit: 10};

function buildArea(id) {
  const A = AREAS[id], th = THEMES[id], g = new T.Group(), r = seeded(id.length * 7919 + 13);
  const L = A.length;
  const ground = (color, z0, z1, y) => { const m = new T.Mesh(new T.PlaneGeometry(L + 60, z1 - z0), toon(color)); m.receiveShadow = true; m.rotation.x = -Math.PI / 2; m.position.set(L / 2, y, (z0 + z1) / 2); g.add(m); };
  ground(th.walk, -3, DEPTH + 0.55, 0);
  ground(th.road, DEPTH + 0.55, DEPTH + 14, -0.12);
  part(g, box(), mix(th.walk, 0x000000, 0.25), [L + 60, 0.14, 0.18], [L / 2, -0.05, DEPTH + 0.62], 0);
  for (let x = -20; x < L + 25; x += 2.4) part(g, box(), mix(th.walk, 0x000000, 0.18), [0.05, 0.02, DEPTH + 1.1], [x, 0.012, (DEPTH - 0.5) / 2], 0);
  for (let x = -20; x < L + 25; x += 4.5) part(g, box(), 0xf2e8c9, [1.9, 0.02, 0.16], [x, -0.1, DEPTH + 4.2], 0);
  // the row of buildings, with the shops and the rest spot at their places
  const special = [], bk = new Bricks(), edges = [];
  for (const [sid, x] of A.shops || []) special.push({x, sign: SHOP_SIGNS[sid][0], door: SHOP_SIGNS[sid][1]});
  if (A.rest != null) special.push({x: A.rest, sign: th.rest, door: id === 'ledger' ? 0x2a9d4a : 0x1fb5ab});
  let x = -12, i = 0;
  while (x < L + 14) {
    let w = 5 + r() * 3, sp = special.find((s) => s.x > x - 1 && s.x < x + w + 3);
    if (sp) {
      if (sp.x - 3 > x + 2) { w = sp.x - 3 - x; sp = null; }
      else { w = sp.x + 3.2 - x; special.splice(special.indexOf(sp), 1); }
    }
    const h = (th.tall ? 8 : 5.75) + r() * (th.tall ? 5 : 2.5);
    front(bk, g, x, w, h, th.walls[i % th.walls.length], th.lit, sp ? sp.sign : th.signs[i % th.signs.length], r, sp && sp.door, th.awnings, th.neon);
    edges.push(x);
    if (sp) {   // a doormat of light shows where to stand
      const mat = new T.Mesh(new T.PlaneGeometry(2.6, 1.25), new T.MeshBasicMaterial({color: 0xfff2a8, transparent: true, opacity: 0.38, depthWrite: false}));
      mat.rotation.x = -Math.PI / 2; mat.position.set(sp.x, 0.025, 0.62); g.add(mat);
      (g.userData.mats ||= []).push(mat);
    }
    x += w; i++;
  }
  // paving slabs and the kerb
  for (let px = -20; px < L + 25; px += 0.5) {
    bk.add(px + 0.25, -0.1, DEPTH + 0.68, 0.48, 0.26, 0.26, mix(th.walk, 0x000000, 0.22));
    if (r() < 0.14) bk.add(px, 0.015, r() * DEPTH, 0.5, 0.03, 0.5, mix(th.walk, r() < 0.5 ? 0xffffff : 0x000000, 0.1));
    if (r() < 0.05) bk.add(px, 0.06, 0.1 + r() * 0.2, 0.14, 0.14, 0.14, [0x6b9a4f, 0x5d8a4a][Math.floor(r() * 2)]);
  }
  // far skyline
  for (let k = -3; k < L / 4 + 6; k++) {
    const h = 9 + r() * 14;
    part(g, box(), mix(th.walls[1], 0x1a1030, 0.6), [3 + r() * 2.5, h, 2], [k * 4.4, h / 2, -13 - r() * 6], 0);
  }
  // lamp posts stand where two buildings meet, clear of the signs
  for (let k = 1; k < edges.length; k += 2) {
    const px = edges[k], pz = FRONT + 0.3;
    for (let y = 0; y < 15; y++) bk.add(px, y * B + B / 2, pz, 0.14, B, 0.14, 0x3b3540);
    bk.add(px, 4.26, pz, 0.56, 0.2, 0.56, 0x17171d);
    const bulb = new T.Mesh(box(), new T.MeshBasicMaterial({color: 0xffc46b})); bulb.scale.set(0.42, 0.42, 0.42); bulb.position.set(px, 3.95, pz); g.add(bulb);
    const pool = new T.Mesh(new T.PlaneGeometry(5.2, 4.6), new T.MeshBasicMaterial({map: glowTex(), color: 0xff9d3b, transparent: true, opacity: 0.22, depthWrite: false, blending: T.AdditiveBlending}));
    pool.rotation.x = -Math.PI / 2; pool.position.set(px, 0.03, pz + 1.6); g.add(pool);
  }
  g.add(bk.mesh(r));
  if (th.containers) for (let px = 6; px < L; px += 14) {
    const c = [0xbc4749, 0x2f6690, 0xe09f3e, 0x3a7d44][Math.floor(r() * 4)];
    part(g, box(), c, [4.6, 1.9, 1.3], [px, 0.95, -0.62], 0.03);
    for (let k = -4; k <= 4; k++) part(g, box(), mix(c, 0x000000, 0.25), [0.1, 1.7, 0.05], [px + k * 0.48, 0.95, 0.06], 0);
  }
  // cables sagging between the buildings
  for (let px = 1; px < L; px += 7) for (let k = 0; k < 8; k++) part(g, box(), 0x07070a, [0.8, 0.035, 0.035], [px + k * 0.78, 5.45 - Math.sin((k + 0.5) / 8 * Math.PI) * 0.55, -0.4], 0);
  landmark(g, id, LANDMARK_X[id]);
  // exits
  const arrow = (ax, dir) => {
    const a = new T.Group(); a.position.set(ax, 0, FRONT + 0.3);
    part(a, tube(), 0x2b2b3a, [0.07, 2.6, 0.07], [0, 1.3, 0], 0.02);
    const to = dir > 0 ? A.right : A.left;
    const tex = canvasTexture(256, 96, (c, w, h) => {
      c.fillStyle = '#07070b'; c.fillRect(0, 0, w, h); c.strokeStyle = th.neon[1]; c.lineWidth = 4; c.strokeRect(5, 5, w - 10, h - 10);
      c.fillStyle = th.neon[1]; c.textAlign = 'center'; c.textBaseline = 'middle';
      const txt = AREAS[to].name.toUpperCase(), words = txt.split(' ');
      c.font = '900 30px "Arial Black", Impact, sans-serif';
      c.fillText(dir > 0 ? words[0] + '  ▶' : '◀  ' + words[0], w / 2, 32, w - 24); c.fillText(words.slice(1).join(' '), w / 2, 67, w - 24);
    });
    const p = new T.Mesh(new T.PlaneGeometry(2.3, 0.86), new T.MeshBasicMaterial({map: tex, side: T.DoubleSide}));
    p.position.set(0, 2.95, 0); a.add(p); g.add(a);
  };
  if (A.right) arrow(L - 1.6, 1);
  if (A.left) arrow(1.6, -1);
  return {group: g, sky: th.sky};
}

export class View {
  constructor(canvas) {
    this.touch = matchMedia('(pointer: coarse)').matches;
    this.r = new T.WebGLRenderer({canvas, antialias: !this.touch, powerPreference: 'high-performance'});
    this.r.outputEncoding = T.sRGBEncoding;
    this.scene = new T.Scene();
    this.cam = new T.PerspectiveCamera(30, 1, 0.5, 120);
    // night: a cold fill, a sodium key light from the left and a magenta rim from the right; soft shadows where the machine can afford them
    this.scene.add(new T.HemisphereLight(0x5c6da6, 0x241626, 0.6));
    const rim = this.rim = new T.DirectionalLight(0xff3b8a, 0.5); rim.position.set(6, 4, 2); this.scene.add(rim, rim.target);
    const sun = this.sun = new T.DirectionalLight(0xffb066, 0.88); sun.position.set(-5, 9, 7);
    this.scene.add(sun, sun.target);
    if (!matchMedia('(pointer: coarse)').matches) {
      this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFSoftShadowMap;
      sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
      Object.assign(sun.shadow.camera, {left: -11, right: 11, top: 8, bottom: -4, near: 1, far: 30}); sun.shadow.camera.updateProjectionMatrix();
    }
    this.puppets = new Map(); this.objs = new Map(); this.coins = new Map(); this.sparks = []; this.area = null; this.areaId = null;
    this.camX = null; this.shake = 0; this.v = new T.Vector3();
    this.debris = new Debris(matchMedia('(pointer: coarse)').matches ? 700 : 2600);
    this.loose = new T.InstancedMesh(cube(), new T.MeshLambertMaterial(), this.debris.cap);
    this.loose.frustumCulled = false; this.loose.castShadow = true; this.loose.receiveShadow = true;
    for (let i = 0; i < this.debris.cap; i++) { this.loose.setMatrixAt(i, tmpM.makeScale(0, 0, 0)); this.loose.setColorAt(i, tmpC.setHex(0)); }
    this.scene.add(this.loose);
    this.resize();
  }
  // an arm or a leg that has given out comes apart where it is; one that has been healed is whole again
  limbs(p, f) {
    for (const limb of ['armR', 'armL', 'legR', 'legL']) {
      const gone = f.limbs[limb] <= 0;
      if (!!p.off[limb] === gone) continue;
      p.off[limb] = gone;
      const side = limb.slice(3), names = limb.startsWith('arm') ? ['upper' + side, 'fore' + side] : ['thigh' + side, 'shin' + side];
      for (const name of names) {
        const k = p.parts[name];
        k.mesh.visible = !gone;
        if (!gone) { k.alive.fill(1); paint(k.mesh, k.vox, k.skin, exposed(k.vox, k.alive)); continue; }
        p.root.updateMatrixWorld(true);
        const w = new T.Vector3(), size = KINDS[f.kind].size, shown = exposed(k.vox, k.alive);
        for (let n = 0; n < shown.length; n += 7) {
          const c = shown[n];
          w.fromArray(k.vox.pos, c * 3); k.mesh.localToWorld(w);
          const i = this.debris.add(w.x, w.y, w.z, k.vox.size * size, painted(k.vox, k.skin, c), f.face * -1, 3.2);
          this.loose.setColorAt(i, tmpC.setHex(this.debris.color[i]).convertSRGBToLinear());
        }
        k.alive.fill(0);
        this.loose.instanceColor.needsUpdate = true; this.looseDirty = true;
        this.shake = Math.max(this.shake, 0.28);
      }
    }
  }
  // a blow: the nearest cubes come off the fighter and join the loose ones
  knockOff(e, f) {
    const p = this.puppets.get(e.id);
    if (!p || !f) return;
    const size = KINDS[f.kind].size;
    (p.rag ? p.ragGroup : p.root).updateMatrixWorld(true);
    const zone = p.parts[e.zone] && p.parts[e.zone].mesh.visible ? p.parts[e.zone] : p.parts.torso;
    // the blow lands on the near side of that part, somewhere along it
    const i0 = Math.floor(Math.random() * zone.vox.count) * 3;
    const at = zone.mesh.localToWorld(new T.Vector3().fromArray(zone.vox.pos, i0));
    at.x -= (e.dir || 1) * 0.1 * size; at.z += 0.08 * size;
    const list = Object.values(p.parts).filter((k) => k.mesh.visible);
    const as = (k) => ({vox: k.vox, alive: k.alive, toLocal: (pt) => k.mesh.worldToLocal(pt.clone()).toArray()});
    const n = blowSize(e.amount), on = knock([as(zone)], at, Math.ceil(n * 0.75)).map((o) => ({part: list.indexOf(zone), n: o.n}));
    const off = [...on, ...knock(list.map(as), at, n - on.length)];
    const touched = new Set(), w = new T.Vector3();
    for (const {part, n} of off) {
      const k = list[part]; touched.add(k);
      w.fromArray(k.vox.pos, n * 3); k.mesh.localToWorld(w);
      const i = this.debris.add(w.x, w.y, w.z, k.vox.size * size, painted(k.vox, k.skin, n), e.dir || 1, e.heavy ? 5 : 2.8);
      this.loose.setColorAt(i, tmpC.setHex(this.debris.color[i]).convertSRGBToLinear());
    }
    for (const k of touched) paint(k.mesh, k.vox, k.skin, exposed(k.vox, k.alive));
    if (off.length) { this.loose.instanceColor.needsUpdate = true; this.looseDirty = true; }
  }
  burst(kind, x, z) {
    const vox = objectVoxels(kind), shown = exposed(vox, new Uint8Array(vox.count).fill(1));
    for (let n = 0; n < shown.length; n += 2) {
      const c = shown[n];
      const i = this.debris.add(x + vox.pos[c * 3], vox.pos[c * 3 + 1] + 0.1, z + vox.pos[c * 3 + 2], vox.size, vox.colors[c], vox.pos[c * 3] < 0 ? -1 : 1, 2.6);
      this.loose.setColorAt(i, tmpC.setHex(this.debris.color[i]).convertSRGBToLinear());
    }
    this.loose.instanceColor.needsUpdate = true; this.looseDirty = true;
  }
  drawLoose(dt) {
    const d = this.debris;
    if (!d.step(dt) && !this.looseDirty) return;
    this.looseDirty = false;
    for (let i = 0; i < d.cap; i++) {
      if (d.state[i] === 0) { tmpM.makeScale(0, 0, 0); }
      else tmpM.makeScale(d.size[i], d.size[i], d.size[i]).setPosition(d.p[i * 3], d.p[i * 3 + 1], d.p[i * 3 + 2]);
      this.loose.setMatrixAt(i, tmpM);
    }
    this.loose.instanceMatrix.needsUpdate = true;
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.touch ? 1.35 : 2));
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.fov = w < h ? 46 : 30;
    this.cam.updateProjectionMatrix();
  }
  setArea(id) {
    if (this.area) this.scene.remove(this.area.group);
    this.area = buildArea(id); this.areaId = id; this.scene.add(this.area.group);
    document.body.style.setProperty('--sky1', this.area.sky[0]); document.body.style.setProperty('--sky2', this.area.sky[1]);
    this.scene.background = canvasTexture(4, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, this.area.sky[0]); gr.addColorStop(0.62, this.area.sky[1]); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
    this.camX = null;
  }
  spark(x, y, z, heavy, color = 0xfff2a8) {
    if (!this.starTex) this.starTex = canvasTexture(128, 128, (c) => {
      c.beginPath();
      for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, r = i % 2 ? 30 : 60; c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
      c.closePath(); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#14101c'; c.stroke();
    });
    const star = new T.Sprite(new T.SpriteMaterial({map: this.starTex, color, transparent: true, depthTest: false, rotation: Math.random() * 6}));
    star.position.set(x, y, z + 0.6); star.scale.setScalar(heavy ? 1.7 : 1.05); star.renderOrder = 5;
    this.scene.add(star); this.sparks.push({m: star, vx: 0, vy: 0, t: 0, life: heavy ? 0.24 : 0.16});
    const n = heavy ? 9 : 5;
    for (let i = 0; i < n; i++) {
      const m = new T.Mesh(box(), new T.MeshBasicMaterial({color, transparent: true}));
      const a = Math.random() * Math.PI * 2, sp = (heavy ? 7 : 4.5) * (0.6 + Math.random() * 0.7);
      m.position.set(x, y, z + 0.3); m.scale.set(0.34, 0.09, 0.09); m.rotation.z = a;
      this.scene.add(m); this.sparks.push({m, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 0.28});
    }
  }
  events(g) {
    for (const e of g.events) {
      if (e.type === 'hit') { this.knockOff(e, g.fighters.find((o) => o.id === e.id)); this.spark(e.x, e.y, e.z, e.heavy); this.shake = Math.max(this.shake, e.heavy ? 0.22 : 0.09); }
      if (e.type === 'block') { this.knockOff(e, g.fighters.find((o) => o.id === e.id)); this.spark(e.x, e.y, e.z, false, 0x9be7ff); }
      if (e.type === 'break') { if (e.kind !== 'arm' && e.kind !== 'leg') this.burst(e.kind, e.x, e.z); this.spark(e.x, 0.8, e.z, true, 0xc98a3e); this.shake = Math.max(this.shake, 0.16); }
      if (e.type === 'slam') { this.spark(e.x, 0.4, e.z, true, 0xffffff); this.shake = 0.42; }
      if (e.type === 'thud') this.shake = Math.max(this.shake, 0.12);
    }
  }
  draw(g, dt, time) {
    if (this.areaId !== g.area) { this.setArea(g.area); this.debris.clear(); this.looseDirty = true; }
    this.drawLoose(dt);
    const seen = new Set();
    for (const f of g.fighters) {
      seen.add(f.id);
      let p = this.puppets.get(f.id);
      if (p && p.kind !== f.kind) { dropPuppet(this.scene, p); p = null; }
      if (p?.rag && !['ko', 'down', 'getup'].includes(f.state)) getUp(this.scene, p);
      if (!p) { p = buildPuppet(f.kind); this.puppets.set(f.id, p); this.scene.add(p.root); }
      const size = KINDS[f.kind].size;
      if (p.hp !== null && f.hp > p.hp) mend(p, (f.hp - p.hp) / Math.max(1, maxHp(f) - p.hp));
      p.hp = f.hp;
      if ((f.state === 'ko' || f.state === 'down') && !p.rag) { p.root.position.set(f.x, f.y, f.z); p.root.scale.setScalar(size); goLimp(this.scene, p, f); }
      if (p.rag) {
        posePuppet(p, f, time); this.limbs(p, f);
        p.root.position.set(f.x, f.y, f.z); p.root.visible = false;
        drawLimp(p, f, dt);
        p.ragGroup.visible = !(f.state === 'ko' && f.t > 3.8 && f.team === 1 && Math.floor(time * 12) % 2);
        continue;
      }
      posePuppet(p, f, time);
      this.limbs(p, f);
      p.root.position.set(f.x, f.y, f.z);
      p.root.scale.setScalar(size);
      // three-quarter turn toward the camera, so faces read
      p.root.rotation.y = f.face > 0 ? -0.38 : Math.PI + 0.38;
      p.shadow.position.y = (0.02 - f.y) / size;
      p.shadow.scale.setScalar(1 / (1 + f.y * 0.35));
      const fl = f.flash > 0 ? 0.75 : 0;
      p.mat.emissive.setRGB(fl * 0.55, fl * 0.42, fl * 0.3);
      p.root.visible = !(f.state === 'ko' && f.t > 1.5 && f.team === 1 && Math.floor(time * 12) % 2) && !(f.team === 0 && f.inv > 0 && f.state !== 'getup' && Math.floor(time * 10) % 3 === 0);
      const hk = f.hold ? f.hold.kind : null;
      if (p.holding !== hk) {
        if (p.held) p.held.parent.remove(p.held);
        p.held = null; p.holding = hk;
        if (hk) {
          if (hk === 'arm' || hk === 'leg') { p.held = buildLimb(hk, f.hold.of); holdLimb(p.held); p.held.position.set(0, -0.36, 0); p.held.rotation.z = Math.PI * 0.62; p.aR.el.add(p.held); continue; }
          p.held = buildObject(hk);
          if (hk === 'pipe' || hk === 'baguette') { p.held.position.set(0, -0.42, 0); p.held.rotation.z = -Math.PI / 2; const inner = p.held.children; inner.forEach((c) => { c.position.x += 0.42; }); p.aR.el.add(p.held); }
          else { p.held.position.set(0, 1.25, 0); p.torso.add(p.held); }
        }
      }
    }
    for (const [id, p] of this.puppets) if (!seen.has(id)) { dropPuppet(this.scene, p); this.puppets.delete(id); }
    seen.clear();
    for (const o of [...g.objects, ...g.flying]) {
      seen.add(o.id);
      let m = this.objs.get(o.id);
      const limb = o.kind === 'arm' || o.kind === 'leg';
      if (!m) {
        m = limb ? buildLimb(o.kind, o.of) : buildObject(o.kind);
        if (limb && o.vx === undefined) {   // it flops down where it fell
          const d = o.dir || 1, x = o.x - d * 0.3, y = 1.05;
          m.userData.rag = new Ragdoll([[x, y, o.z, 0.11], [x, y - 0.32, o.z, 0.1], [x, y - 0.66, o.z, 0.13]], LIMB_STICKS, (i) => [d * (2.4 - i), 2.6, (i - 1) * 1.2]);
          m.userData.parts.forEach((part) => { part.matrixAutoUpdate = false; });
        } else if (limb) holdLimb(m);
        this.objs.set(o.id, m); this.scene.add(m);
      }
      if (m.userData.rag) {
        const rag = m.userData.rag;
        rag.step(dt);
        hang(m.userData.parts[0], rag, 0, 1, -1, 1); hang(m.userData.parts[1], rag, 1, 2, -1, 1);
        continue;
      }
      m.position.set(o.x, o.y || 0, o.z);
      if (o.vx !== undefined) m.rotation.z -= o.vx * dt * 0.9;
    }
    for (const [id, m] of this.objs) if (!seen.has(id)) { this.scene.remove(m); this.objs.delete(id); }
    seen.clear();
    for (const c of g.coins) {
      seen.add(c.id);
      let m = this.coins.get(c.id);
      if (!m) {
        m = new T.Group();
        if (c.heal) {   // a dumpling
          part(m, ball(), 0xfff1d0, [0.25, 0.19, 0.2], [0, 0.06, 0], 0.02);
          part(m, cone(), 0xfff1d0, [0.11, 0.17, 0.09], [0, 0.29, 0], 0.016);
        } else part(m, tube(), 0xffd23f, [0.19, 0.06, 0.19], [0, 0, 0], 0.02).rotation.x = Math.PI / 2;
        this.coins.set(c.id, m); this.scene.add(m);
      }
      m.position.set(c.x, c.y + 0.12, c.z); m.rotation.y = time * 6 + c.id;
    }
    for (const [id, m] of this.coins) if (!seen.has(id)) { this.scene.remove(m); this.coins.delete(id); }
    for (const s of this.sparks) {
      s.t += dt; s.m.position.x += s.vx * dt; s.m.position.y += s.vy * dt; s.vx *= Math.exp(-7 * dt); s.vy *= Math.exp(-7 * dt);
      s.m.material.opacity = 1 - s.t / s.life;
      if (s.t >= s.life) { this.scene.remove(s.m); s.m.material.dispose(); }
    }
    this.sparks = this.sparks.filter((s) => s.t < s.life);
    for (const c of this.area.group.userData.cloth || []) c.rotation.x = Math.sin(time * 1.7 + c.userData.sway) * 0.22;
    for (const m of this.area.group.userData.mats || []) m.material.opacity = 0.3 + Math.sin(time * 3) * 0.14;

    const up = g.players.filter((p) => p.state !== 'ko'), ps = up.length ? up : g.players;
    const cx = ps.reduce((s, p) => s + p.x, 0) / ps.length, spread = Math.max(...ps.map((p) => p.x)) - Math.min(...ps.map((p) => p.x));
    const L = AREAS[g.area].length, tall = this.cam.aspect < 1;
    const half = Math.tan(this.cam.fov * Math.PI / 360) * this.cam.aspect;
    let dist = tall ? 13.5 : 12.6;
    dist = Math.max(dist, (spread / 2 + 1.8) / half);
    const halfW = dist * half;
    const want = L + 3 < halfW * 2 ? L / 2 : Math.min(L + 1.5 - halfW, Math.max(halfW - 1.5, cx));
    this.camX = this.camX == null ? want : lerp(this.camX, want, 1 - Math.exp(-5 * dt));
    this.sun.position.set(this.camX - 5, 9, 7); this.sun.target.position.set(this.camX, 0, 1.5);
    this.rim.position.set(this.camX + 6, 4, 2); this.rim.target.position.set(this.camX, 1, 2);
    this.rainStep(dt);
    this.shake *= Math.exp(-9 * dt);
    const sx = (Math.random() - 0.5) * this.shake, sy = (Math.random() - 0.5) * this.shake;
    this.cam.position.set(this.camX + sx, (tall ? 4.6 : 4.1) + sy, DEPTH / 2 + dist);
    this.cam.lookAt(this.camX + sx, tall ? 1.3 : 1.75 + sy, 1.2);
    this.r.render(this.scene, this.cam);
  }
  rainStep(dt) {
    const n = this.touch ? 140 : 420;
    if (!this.rain) {
      this.rain = new T.InstancedMesh(box(), new T.MeshBasicMaterial({color: 0x9fb8e0, transparent: true, opacity: 0.32, depthWrite: false}), n);
      this.rain.frustumCulled = false;
      this.drops = Array.from({length: n}, () => [Math.random() * 30 - 15, Math.random() * 9, Math.random() * 7 - 0.5, 13 + Math.random() * 7]);
      this.scene.add(this.rain);
    }
    for (let i = 0; i < n; i++) {
      const d = this.drops[i];
      d[1] -= d[3] * dt; if (d[1] < 0) d[1] += 9;
      tmpM.makeScale(0.018, 0.42, 0.018).setPosition(this.camX + d[0] + d[1] * 0.12, d[1], d[2]);
      this.rain.setMatrixAt(i, tmpM);
    }
    this.rain.instanceMatrix.needsUpdate = true;
  }
  // a point in the world as CSS pixels
  screen(x, y, z) {
    this.v.set(x, y, z).project(this.cam);
    return {x: (this.v.x + 1) / 2 * innerWidth, y: (1 - this.v.y) / 2 * innerHeight};
  }
}
