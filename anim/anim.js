// anim: motion capture + active ragdoll for the arcade's three.js games. No dependencies: you pass THREE in.
// Works with the vendored r128 (brawler) and with r175 modules (severance, volley, void-titan).
// How to use it: anim/README.md.

export const BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
  'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
  'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
const BI = Object.fromEntries(BONES.map((b, i) => [b, i]));
const PARENT = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 0, 17, 18];
const MIRROR = BONES.map((b) => BI[b.startsWith('Left') ? 'Right' + b.slice(4) : b.startsWith('Right') ? 'Left' + b.slice(5) : b]);
const LAYER_MASK = BONES.map((b) => /Hips|Leg|Foot/.test(b) ? 0 : b === 'Spine' ? 0.5 : 1);
const N = BONES.length, POSE = 3 + N * 4;
// pose edits for code that animates by hand (the brawler's jump): turn one bone by euler angles (radians) about its own local axes, k = how much of it.
export function bendBone(pose, name, rx = 0, ry = 0, rz = 0, k = 1) {
  const j = BI[name]; if (j === undefined || !k) return;
  rx *= k; ry *= k; rz *= k; const i = 3 + j * 4;
  const mul = (x, y, z, w) => { const a = pose[i], b = pose[i + 1], c = pose[i + 2], d = pose[i + 3];
    pose[i] = a * w + d * x + b * z - c * y; pose[i + 1] = b * w + d * y + c * x - a * z; pose[i + 2] = c * w + d * z + a * y - b * x; pose[i + 3] = d * w - a * x - b * y - c * z; };
  if (rx) mul(Math.sin(rx / 2), 0, 0, Math.cos(rx / 2)); if (ry) mul(0, Math.sin(ry / 2), 0, Math.cos(ry / 2)); if (rz) mul(0, 0, Math.sin(rz / 2), Math.cos(rz / 2));
}

import { Life } from './life.js';

// ---------------------------------------------------------------- clips
function b64(s) {
  const bin = atob(s), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Int16Array(u8.buffer);
}

function decodePack(json, into) {
  if (json.format !== 'anim-clips/1') throw new Error('anim: not a clip pack');
  const order = json.bones.map((b) => BI[b]);
  for (const [name, c] of Object.entries(json.clips)) {
    const raw = b64(c.data), stride = 3 + order.length * 4;
    const frames = new Float32Array(c.frames * POSE);
    for (let f = 0; f < c.frames; f++) {
      const o = f * POSE, r = f * stride;
      for (let k = 0; k < 3; k++) frames[o + k] = raw[r + k] / 4096;
      // stored as world rotations; kept as parent-relative ones, which is what blends well
      const w = new Float32Array(N * 4);
      order.forEach((b, i) => { for (let k = 0; k < 4; k++) w[b * 4 + k] = raw[r + 3 + i * 4 + k] / 32767; });
      for (let b = 0; b < N; b++) {
        const p = PARENT[b], d = o + 3 + b * 4;
        if (p < 0) frames.set(w.subarray(b * 4, b * 4 + 4), d);
        else qmul(frames, d, -w[p * 4], -w[p * 4 + 1], -w[p * 4 + 2], w[p * 4 + 3], w[b * 4], w[b * 4 + 1], w[b * 4 + 2], w[b * 4 + 3]);
        // the knuckle marker exaggerates how far a wrist bends: keep about a third of it
        if (b === BI.LeftHand || b === BI.RightHand) nlerp(frames, d, IDENT, 0, frames, d, 0.35);
      }
    }
    const { data, ...meta } = c;
    into[name] = { ...meta, name, pose: frames };
  }
  return into;
}

const IDENT = [0, 0, 0, 1];

function qmul(out, o, ax, ay, az, aw, bx, by, bz, bw) {
  let x = aw * bx + ax * bw + ay * bz - az * by, y = aw * by - ax * bz + ay * bw + az * bx;
  let z = aw * bz + ax * by - ay * bx + az * bw, w = aw * bw - ax * bx - ay * by - az * bz;
  const n = 1 / (Math.hypot(x, y, z, w) || 1);
  out[o] = x * n; out[o + 1] = y * n; out[o + 2] = z * n; out[o + 3] = w * n;
}

/** Load clip packs: URLs or already-parsed JSON. Returns { name: clip }. */
export async function loadClips(...sources) {
  const lib = {};
  const packs = await Promise.all(sources.map(async (s) => {
    if (typeof s !== 'string' && !(s instanceof URL)) return s;
    const r = await fetch(s);
    if (!r.ok) throw new Error('anim: ' + s + ' -> ' + r.status);
    return r.json();
  }));
  for (const p of packs) decodePack(p, lib);
  return lib;
}

/** The packs that ship in anim/clips/, by name: clipUrl('fight'). */
export const clipUrl = (pack) => new URL(`./clips/${pack}.json`, import.meta.url);

function sample(clip, t, out, mirror) {
  const F = clip.frames;
  let x = t * clip.fps, a, b;
  if (clip.loop) { x = ((x % F) + F) % F; a = Math.floor(x); b = (a + 1) % F; }
  else { x = Math.min(Math.max(x, 0), F - 1); a = Math.floor(x); b = Math.min(a + 1, F - 1); }
  const k = x - a, P = clip.pose, ao = a * POSE, bo = b * POSE;
  for (let i = 0; i < 3; i++) out[i] = P[ao + i] * (1 - k) + P[bo + i] * k;
  for (let j = 0; j < N; j++) nlerp(out, 3 + j * 4, P, ao + 3 + j * 4, P, bo + 3 + j * 4, k);
  if (mirror) {
    const c = out.slice();
    out[0] = -c[0];
    for (let j = 0; j < N; j++) {
      const s = 3 + MIRROR[j] * 4, d = 3 + j * 4;
      out[d] = c[s]; out[d + 1] = -c[s + 1]; out[d + 2] = -c[s + 2]; out[d + 3] = c[s + 3];
    }
  }
  return out;
}

function nlerp(out, o, A, a, B, b, k) {
  const s = (A[a] * B[b] + A[a + 1] * B[b + 1] + A[a + 2] * B[b + 2] + A[a + 3] * B[b + 3]) < 0 ? -k : k;
  const x = A[a] * (1 - k) + B[b] * s, y = A[a + 1] * (1 - k) + B[b + 1] * s, z = A[a + 2] * (1 - k) + B[b + 2] * s, w = A[a + 3] * (1 - k) + B[b + 3] * s;
  const n = 1 / (Math.hypot(x, y, z, w) || 1);
  out[o] = x * n; out[o + 1] = y * n; out[o + 2] = z * n; out[o + 3] = w * n;
}

const smooth = (k) => { k = Math.min(Math.max(k, 0), 1); return k * k * (3 - 2 * k); };

// ---- inertialised transitions (Bollo, GDC 2018): at a change of clip there is no crossfade; the new clip plays from its first frame and the
// difference to the pose we were in (and to how fast that pose was moving) is added back on a critically damped spring that dies out in `blend` seconds.
// Per bone the offset is a rotation vector r, applied on the left: q = exp(r) * q_clip. Hips position has its own 3 numbers.
function qlogv(out, o, ax, ay, az, aw, bx, by, bz, bw) {   // out[o..o+2] = rotation vector of (a * inverse(b)), the short way round
  let x = aw * -bx + ax * bw + ay * -bz - az * -by, y = aw * -by - ax * -bz + ay * bw + az * -bx;
  let z = aw * -bz + ax * -by - ay * -bx + az * bw, w = aw * bw - ax * -bx - ay * -by - az * -bz;
  if (w < 0) { x = -x; y = -y; z = -z; w = -w; }
  const sn = Math.hypot(x, y, z);
  const k = sn < 1e-6 ? 2 : 2 * Math.atan2(sn, w) / sn;
  out[o] = x * k; out[o + 1] = y * k; out[o + 2] = z * k;
}
function qexpmul(P, i, rx, ry, rz) {   // P[i..i+3] = exp(r) * P[i..i+3]
  const a = Math.hypot(rx, ry, rz); if (a < 1e-7) return;
  const sn = Math.sin(a / 2) / a, ex = rx * sn, ey = ry * sn, ez = rz * sn, ew = Math.cos(a / 2);
  const x = P[i], y = P[i + 1], z = P[i + 2], w = P[i + 3];
  P[i] = ew * x + ex * w + ey * z - ez * y; P[i + 1] = ew * y - ex * z + ey * w + ez * x;
  P[i + 2] = ew * z + ex * y - ey * x + ez * w; P[i + 3] = ew * w - ex * x - ey * y - ez * z;
}

// ---------------------------------------------------------------- the ragdoll's points
// name, bone it sits on, offset from that bone in leg lengths (character axes: x left, y up, z forward), mass, radius in leg lengths
const POINTS = [
  ['hips', 'Hips', [0, 0, 0], 5, 0.13], ['pelvisF', 'Hips', [0, 0, 0.17], 2, 0.05],
  ['hipL', 'LeftUpLeg', [0, 0, 0], 3, 0.1], ['hipR', 'RightUpLeg', [0, 0, 0], 3, 0.1],
  ['chest', 'Spine2', [0, 0, 0], 5, 0.14], ['chestF', 'Spine2', [0, 0, 0.19], 2, 0.06],
  ['shL', 'LeftArm', [0, 0, 0], 2, 0.09], ['shR', 'RightArm', [0, 0, 0], 2, 0.09],
  ['neck', 'Neck', [0, 0, 0], 1.5, 0.07],
  ['head', 'Head', [0, 0.2, 0], 2.5, 0.12], ['face', 'Head', [0, 0.08, 0.16], 1.2, 0.05],
  ['elL', 'LeftForeArm', [0, 0, 0], 1, 0.06], ['wrL', 'LeftHand', [0, 0, 0], 0.7, 0.055], ['fiL', 'LeftHand', null, 0.3, 0.04],
  ['elR', 'RightForeArm', [0, 0, 0], 1, 0.06], ['wrR', 'RightHand', [0, 0, 0], 0.7, 0.055], ['fiR', 'RightHand', null, 0.3, 0.04],
  ['knL', 'LeftLeg', [0, 0, 0], 2, 0.075], ['anL', 'LeftFoot', [0, 0, 0], 1, 0.075], ['toL', 'LeftFoot', null, 0.5, 0.04],
  ['knR', 'RightLeg', [0, 0, 0], 2, 0.075], ['anR', 'RightFoot', [0, 0, 0], 1, 0.075], ['toR', 'RightFoot', null, 0.5, 0.04],
];
const PI_ = Object.fromEntries(POINTS.map((p, i) => [p[0], i]));
const NP = POINTS.length;
const pairs = (s) => s.split(' ').map((e) => e.split('-').map((n) => PI_[n]));
// kept at their exact length
const STICKS = pairs('hips-hipL hips-hipR hipL-hipR hips-pelvisF hipL-pelvisF hipR-pelvisF ' +
  'chest-shL chest-shR shL-shR chest-chestF shL-chestF shR-chestF hips-chest ' +
  'chest-neck shL-neck shR-neck chestF-neck neck-head neck-face head-face ' +
  'shL-elL elL-wrL wrL-fiL shR-elR elR-wrR wrR-fiR hipL-knL knL-anL anL-toL hipR-knR knR-anR anR-toR');
// kept inside a range of their starting length: these are the joint limits
const RANGES = [
  ['hipL-shL hipR-shR', 0.88, 1.05], ['hipL-shR hipR-shL', 0.9, 1.06], ['pelvisF-chestF', 0.78, 1.12], ['pelvisF-chest hips-chestF', 0.86, 1.1],
  ['chest-head', 0.9, 1.01], ['chestF-face', 0.72, 1.28], ['shL-head shR-head', 0.82, 1.18], ['shL-face shR-face', 0.78, 1.22],
  ['shL-wrL shR-wrR', 0.42, 1.0], ['elL-fiL elR-fiR', 0.75, 1.0], ['knL-toL knR-toR', 0.82, 1.12],
  ['hipL-anL hipR-anR', 0.48, 1.0], ['chest-knL chest-knR', 0.55, 1.25], ['knL-knR', 0.6, 3.2], ['anL-anR', 0.5, 3.6],
  ['chestF-elL chestF-elR', 0.55, 3], ['pelvisF-knL pelvisF-knR', 0.6, 1.45],
].flatMap(([s, lo, hi]) => pairs(s).map(([a, b]) => [a, b, lo, hi]));
// what "a little muscle left" holds on to in the first moment of a knockout
const TONE = pairs('shL-wrL shR-wrR hips-head chestF-face pelvisF-chestF chest-knL chest-knR');

// what a blow does: how much of its speed each point takes, and how much muscle each point loses
const HITS = {
  head:       { push: { head: 1, face: 1, neck: .42, chest: .12, shL: .08, shR: .08 }, loose: { head: 1, face: 1, neck: .95, chest: .45, shL: .4, shR: .4, elL: .25, elR: .25, wrL: .2, wrR: .2 } },
  jaw:        { push: { face: 1.35, head: .6, neck: .3, chest: .14, chestF: .2 }, loose: { head: 1, face: 1, neck: .95, chest: .5, chestF: .5, shL: .45, shR: .45, elL: .3, elR: .3, wrL: .25, wrR: .25 } },
  body:       { push: { chestF: 1.5, chest: 1.15, neck: .5, shL: .7, shR: .7, hips: .3, head: -.5, face: -.55 }, loose: { chest: .85, chestF: .9, neck: .8, head: .9, face: .9, shL: .7, shR: .7, elL: .5, elR: .5, wrL: .4, wrR: .4, hips: .25, pelvisF: .25 } },
  gut:        { push: { hips: .85, pelvisF: 1.2, chest: .5, head: -1.1, face: -1.2, neck: -.5 }, loose: { hips: .5, pelvisF: .5, chest: .9, chestF: .9, neck: .85, head: .95, face: .95, shL: .75, shR: .75, elL: .55, elR: .55, wrL: .45, wrR: .45 } },
  shoulder_l: { push: { shL: 1.1, chest: .25, chestF: .2, head: .12 }, loose: { shL: 1, shR: .7, chest: .7, chestF: .8, elL: .85, wrL: .8, fiL: .8, neck: .5, head: .5, face: .5, elR: .3, wrR: .3 } },
  shoulder_r: { push: { shR: 1.1, chest: .25, chestF: .2, head: .12 }, loose: { shR: 1, shL: .7, chest: .7, chestF: .8, elR: .85, wrR: .8, fiR: .8, neck: .5, head: .5, face: .5, elL: .3, wrL: .3 } },
  leg_l:      { push: { knL: 1, anL: .5, hipL: .25 }, loose: { knL: .9, anL: .75, toL: .75, hipL: .35, hips: .3, chest: .25, head: .3 } },
  leg_r:      { push: { knR: 1, anR: .5, hipR: .25 }, loose: { knR: .9, anR: .75, toR: .75, hipR: .35, hips: .3, chest: .25, head: .3 } },
};
const LIMBS = {
  arm_l: { points: ['elL', 'wrL', 'fiL'], bone: 'LeftArm' }, arm_r: { points: ['elR', 'wrR', 'fiR'], bone: 'RightArm' },
  forearm_l: { points: ['wrL', 'fiL'], bone: 'LeftForeArm' }, forearm_r: { points: ['wrR', 'fiR'], bone: 'RightForeArm' },
  leg_l: { points: ['knL', 'anL', 'toL'], bone: 'LeftUpLeg' }, leg_r: { points: ['knR', 'anR', 'toR'], bone: 'RightUpLeg' },
  shin_l: { points: ['anL', 'toL'], bone: 'LeftLeg' }, shin_r: { points: ['anR', 'toR'], bone: 'RightLeg' },
  head: { points: ['head', 'face'], bone: 'Head' },
};

const plainName = (n) => n.replace(/^.*[:|]/, '').replace(/^mixamorig\d*_?/i, '').replace(/_\d+$/, '');

// ---------------------------------------------------------------- a skeleton to hang rigid parts on (voxel fighters)
/**
 * A T-posed humanoid skeleton for characters that are not skinned (voxel bodies, rigid parts).
 * Returns { root, bones }. Put your parts round it in the T-pose, then bones.Head.attach(headMesh), and so on.
 * The character faces +Z, its left hand is +X, its feet are at y = 0.
 */
export function makeSkeleton(THREE, { height = 1.75, proportions = {} } = {}) {
  const L = height * 0.47;
  const off = {
    Hips: [0, 1.075, 0], Spine: [0, .12, 0], Spine1: [0, .13, 0], Spine2: [0, .14, 0], Neck: [0, .17, 0], Head: [0, .12, 0],
    LeftShoulder: [.04, .12, 0], LeftArm: [.16, 0, 0], LeftForeArm: [.33, 0, 0], LeftHand: [.3, 0, 0],
    RightShoulder: [-.04, .12, 0], RightArm: [-.16, 0, 0], RightForeArm: [-.33, 0, 0], RightHand: [-.3, 0, 0],
    LeftUpLeg: [.1, 0, 0], LeftLeg: [0, -.5, 0], LeftFoot: [0, -.5, 0], RightUpLeg: [-.1, 0, 0], RightLeg: [0, -.5, 0], RightFoot: [0, -.5, 0],
    ...proportions,
  };
  const root = new THREE.Group(), bones = {};
  BONES.forEach((b, i) => {
    const bone = new THREE.Bone();
    bone.name = b; bone.position.fromArray(off[b]).multiplyScalar(L);
    (PARENT[i] < 0 ? root : bones[BONES[PARENT[i]]]).add(bone);
    bones[b] = bone;
  });
  const tip = (parent, name, v) => { const t = new THREE.Bone(); t.name = name; t.position.fromArray(v).multiplyScalar(L); bones[parent].add(t); bones[name] = t; };
  tip('LeftFoot', 'LeftToeBase', [0, -.06, .17]); tip('RightFoot', 'RightToeBase', [0, -.06, .17]);
  tip('LeftHand', 'LeftHandMiddle1', [.1, 0, 0]); tip('RightHand', 'RightHandMiddle1', [-.1, 0, 0]);
  root.updateMatrixWorld(true);
  return { root, bones };
}

// ---------------------------------------------------------------- actor
export class Actor {
  /**
   * @param THREE  the game's own three.js
   * @param root   the Object3D the game moves about, with the rigged model (or a makeSkeleton root) inside it, in its bind pose
   * @param clips  from loadClips()
   * @param opts   { groundY: 0, gravity: 9.81, fists: 1 }  fists: 0 open hands .. 1 closed, on rigs that have finger bones
   */
  constructor(THREE, root, clips, opts = {}) {
    this.T = THREE; this.root = root; this.clips = clips;
    this.groundY = opts.groundY ?? 0; this.gravity = opts.gravity ?? 9.81; this.fists = opts.fists ?? 1;
    this.state = 'anim';          // 'anim' | 'ragdoll'
    this.tracks = []; this.pose = new Float32Array(POSE); this._tmp = new Float32Array(POSE);
    for (let j = 0; j < N; j++) this.pose[3 + j * 4 + 3] = 1;
    this.settled = false; this.onSettle = null; this._events = [];
    this.seed = opts.seed ?? Math.random() * 1000;   // makes this actor different from its neighbours (cadence, idle timing)
    this.inertial = opts.inertial ?? true;      // a change of clip is inertialised, not crossfaded (play(name, {cross: true}) forces the old crossfade)
    this.turnLag = opts.turn ?? true;           // the body follows root.rotation.y with a lag: head first, then chest, then hips (M02)
    this._ix = new Float32Array(POSE); this._iv = new Float32Array(POSE); this._o1 = new Float32Array(POSE); this._o2 = new Float32Array(POSE); this._o3 = new Float32Array(POSE);
    this._dt1 = 1 / 60; this._have = 0; this._pend = null; this._iw = 30; this._turn = null;
    this._bind();
    this.life = opts.life === false ? null : new Life(this, opts.life || {});   // lean into speed, breathing, glances, look-at (anim/life.js)
    const n3 = NP * 3;
    this.x = new Float32Array(n3); this.px = new Float32Array(n3); this.tgt = new Float32Array(n3); this.tgtPrev = new Float32Array(n3); this.ref = new Float32Array(n3);
    this.loose = new Float32Array(NP); this.looseT = new Float32Array(NP); this.tau = new Float32Array(NP).fill(0.25); this.limpAmt = new Float32Array(NP);
    this.physics = false; this._haveTargets = false;
    this.severed = new Map();
  }

  _bind() {
    const T = this.T, root = this.root;
    root.updateWorldMatrix(true, true);
    const inv = new T.Matrix4().copy(root.matrixWorld).invert();
    const found = {}, extra = {};
    root.traverse((o) => {
      if (o.isMesh || o === root) return;
      const n = plainName(o.name);
      if (n in BI && !found[n]) found[n] = o;
      else if (!extra[n]) extra[n] = o;
    });
    for (const need of ['Hips', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot'])
      if (!found[need]) throw new Error('anim: this rig has no bone called ' + need);
    this.bones = found;
    const m = new T.Matrix4(), s = new T.Vector3();
    const info = (o) => {
      o.updateWorldMatrix(true, false);
      m.multiplyMatrices(inv, o.matrixWorld);
      const p = new T.Vector3(), q = new T.Quaternion();
      m.decompose(p, q, s);
      return { p, q };
    };
    const B = {};
    for (const [n, o] of Object.entries(found)) B[n] = info(o);
    // which way this rig faces, from its own hips and spine
    const up = (B.Head || B.Neck || B.Spine2 || B.Spine1).p.clone().sub(B.Hips.p).normalize();
    let left = B.LeftUpLeg.p.clone().sub(B.RightUpLeg.p);
    left.addScaledVector(up, -left.dot(up)).normalize();
    const fwd = new T.Vector3().crossVectors(left, up);
    const snap = (v) => { const a = [Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)], i = a.indexOf(Math.max(...a)); const r = new T.Vector3(); r.setComponent(i, Math.sign(v.getComponent(i))); return r; };
    const U = snap(up), F = snap(fwd), Lf = new T.Vector3().crossVectors(U, F);
    this.Qc = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(Lf, U, F));
    this.Qci = this.Qc.clone().invert();
    this.ax = { left: Lf, up: U, fwd: F };
    const d = (a, b) => B[a].p.distanceTo(B[b].p);
    this.leg = (d('LeftUpLeg', 'LeftLeg') + d('LeftLeg', 'LeftFoot') + d('RightUpLeg', 'RightLeg') + d('RightLeg', 'RightFoot')) / 2;
    const footY = Math.min(B.LeftFoot.p.dot(U), B.RightFoot.p.dot(U));
    this.ankle = Math.max(footY, this.leg * 0.04);
    if (this.ankle > this.leg * 0.25) this.ankle = this.leg * 0.09;
    this.floor0 = footY - this.ankle;
    this.hips0 = B.Hips.p.clone();

    // per bone: the swing from how this rig stands at rest to the canonical T-pose
    const CH = { LeftArm: ['LeftForeArm', [1, 0, 0]], LeftForeArm: ['LeftHand', [1, 0, 0]], RightArm: ['RightForeArm', [-1, 0, 0]], RightForeArm: ['RightHand', [-1, 0, 0]],
      LeftUpLeg: ['LeftLeg', [0, -1, 0]], LeftLeg: ['LeftFoot', [0, -1, 0]], RightUpLeg: ['RightLeg', [0, -1, 0]], RightLeg: ['RightFoot', [0, -1, 0]] };
    this.align = []; this.bindQ = [];
    for (let j = 0; j < N; j++) {
      const n = BONES[j], a = new T.Quaternion();
      const ref = n.endsWith('Hand') ? n.replace('Hand', 'ForeArm') : n;
      if (CH[ref] && B[ref] && B[CH[ref][0]]) {
        const dir = B[CH[ref][0]].p.clone().sub(B[ref].p).normalize().applyQuaternion(this.Qci);
        a.setFromUnitVectors(dir, new T.Vector3().fromArray(CH[ref][1]));
      }
      this.align.push(a);
      this.bindQ.push(B[n] ? B[n].q.clone() : null);
    }

    // finger bones, if the rig has them, with the axis each one curls about
    this.fingers = [];
    root.traverse((o) => {
      const mt = /^(Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)([123])$/.exec(plainName(o.name));
      if (!mt || !o.isBone && o.isMesh) return;
      const side = mt[1], hand = side + 'Hand';
      if (!found[hand]) return;
      const j = BI[hand], sg = side === 'Left' ? 1 : -1, unalign = this.align[j].clone().invert();
      const palm = new T.Vector3(0, -1, 0).applyQuaternion(unalign).applyQuaternion(this.Qc);
      const out = new T.Vector3(sg, 0, 0).applyQuaternion(unalign).applyQuaternion(this.Qc);
      const thumb = mt[2] === 'Thumb';
      const axis = new T.Vector3().crossVectors(out, palm).normalize().applyQuaternion(info(o).q.invert());
      const curl = thumb ? [0.7, 0.75, 0.8][mt[3] - 1] : [1.3, 1.55, 1.05][mt[3] - 1];
      this.fingers.push({ o, axis, curl, rest: o.quaternion.clone() });
    });

    // every node between the root and a mapped bone, parents first
    const need = new Set();
    for (const o of Object.values(found)) for (let k = o; k && k !== root; k = k.parent) need.add(k);
    this.chain = [];
    root.traverse((o) => {
      if (!need.has(o)) return;
      const n = plainName(o.name), j = found[n] === o && n in BI ? BI[n] : -1;
      this.chain.push({ o, j, parent: o.parent === root ? -1 : this.chain.findIndex((c) => c.o === o.parent), q: new T.Quaternion() });
    });
    this.hipNode = found.Hips;
    this.spineNode = found.Spine || found.Spine1 || found.Spine2 || null;
    this.spineRest = this.spineNode && this.spineNode.position.clone();
    const hp = found.Hips.parent;
    hp.updateWorldMatrix(true, false);
    this.hipParentInv = new T.Matrix4().multiplyMatrices(inv, hp.matrixWorld).invert();

    // where each ragdoll point sits in its bone's own space
    this.anchor = POINTS.map(([name, bone, offset]) => {
      const o = found[bone] || found.Neck || found.Spine2 || found.Spine1 || found.Spine || found.Hips;
      const b = B[plainName(o.name)];
      let p;
      if (offset) {
        const base = b.p.clone();
        if (!found[bone] && bone === 'Head') base.addScaledVector(U, this.leg * 0.14);
        p = base.addScaledVector(Lf, offset[0] * this.leg).addScaledVector(U, offset[1] * this.leg).addScaledVector(F, offset[2] * this.leg);
      } else if (bone.endsWith('Hand')) {
        const prev = B[bone.replace('Hand', 'ForeArm')].p;
        p = b.p.clone().add(b.p.clone().sub(prev).normalize().multiplyScalar(this.leg * 0.12));
      } else {
        p = b.p.clone().addScaledVector(F, this.leg * 0.17).addScaledVector(U, -this.ankle * 0.6);
      }
      return { o, local: o.worldToLocal(p.applyMatrix4(root.matrixWorld)) };
    });
    this._v = new T.Vector3(); this._v2 = new T.Vector3(); this._q = new T.Quaternion(); this._q2 = new T.Quaternion(); this._m = new T.Matrix4();
    this.W = BONES.map(() => new T.Quaternion());
    // joint limits are measured on the rig at rest, in leg lengths
    const rest = this.anchor.map((a) => { a.o.updateWorldMatrix(true, false); return a.local.clone().applyMatrix4(a.o.matrixWorld).applyMatrix4(inv); });
    this.rangeRest = RANGES.map(([a, b]) => rest[a].distanceTo(rest[b]) / this.leg);
  }

  /** One leg length of this character in world units (about 0.85 for an adult in metres). */
  get size() { this.root.updateWorldMatrix(true, false); return this.leg * this.root.matrixWorld.getMaxScaleOnAxis(); }

  // ------------------------------------------------------------ clips
  /**
   * Play a clip. opts: fade (s, 0.15), speed (1), from (s into the clip), mirror (bool),
   * hitIn (s until the blow lands: the wind-up is time-warped to fit), onHit(actor, clip), onEnd(actor).
   */
  play(name, opts = {}) {
    const clip = this.clips[name];
    if (!clip) throw new Error('anim: no clip called ' + name);
    const tr = { clip, t: opts.from ?? 0, speed: opts.speed ?? 1, mirror: !!opts.mirror, fade: opts.fade ?? 0.15, age: 0,
      onHit: opts.onHit, onEnd: opts.onEnd, hitDone: false, ended: false, windup: 1 };
    if (opts.hitIn && clip.contact != null) tr.windup = Math.max(0.02, clip.contact - tr.t) / (opts.hitIn * tr.speed);
    if (!this.tracks.length) tr.fade = 0;
    else if (this.inertial && !opts.cross && this._have > 1) { this.tracks.length = 0; this._pend = { D: Math.max(0.04, opts.fade ?? 0.15) }; tr.fade = 0; tr.inert = true; }
    this.tracks.push(tr);
    return tr;
  }

  /** Name of the clip on top, or null. */
  get playing() { const t = this.tracks[this.tracks.length - 1]; return t && t.clip.name || null; }

  // advance one track: the wind-up is time-warped so the fist lands on the clip's contact time
  _step(k, dt) {
    const c = k.clip.contact, hitting = c != null && k.t < c;
    let step = dt * k.speed * (hitting ? k.windup : 1);
    if (hitting && k.t + step > c) { const used = (c - k.t) / (k.speed * k.windup); step = c - k.t + (dt - used) * k.speed; }
    k.t += step; k.age += dt;
  }

  /**
   * An upper-body layer over whatever the legs are doing (walk while punching, block while moving). Hips and legs stay with the base,
   * the spine takes half, chest/arms/head take all. opts as for play(), plus hold (true: stays until stopLayer), out (fade-out s, 0.12).
   */
  playLayer(name, opts = {}) {
    const clip = this.clips[name];
    if (!clip) throw new Error('anim: no clip called ' + name);
    const k = { clip, t: opts.from ?? 0, speed: opts.speed ?? 1, mirror: !!opts.mirror, fade: opts.fade ?? 0.08, age: 0, out: opts.out ?? 0.12, hold: !!opts.hold,
      onHit: opts.onHit, onEnd: opts.onEnd, hitDone: false, ended: false, windup: 1, leaving: 0, name };
    if (opts.hitIn && clip.contact != null) k.windup = Math.max(0.02, clip.contact - k.t) / (opts.hitIn * k.speed);
    (this.layers ||= []).push(k);
    return k;
  }
  /** Let the layer go (fades out). Without a name, all of them. */
  stopLayer(name) { for (const k of this.layers || []) if (!name || k.name === name) k.hold = false, k.ended = true; }
  get layered() { return (this.layers || []).length > 0; }

  _applyLayers(dt) {
    const L = this.layers; if (!L || !L.length) return;
    for (let i = L.length - 1; i >= 0; i--) {
      const k = L[i];
      this._step(k, dt);
      if (!k.hitDone && k.clip.contact != null && k.t >= k.clip.contact - 1e-6) { k.hitDone = true; if (k.onHit) this._events.push(() => k.onHit(this, k.clip)); }
      const over = !k.clip.loop && !k.hold && k.t >= k.clip.duration;
      if ((over || k.ended) && !k.leaving) { k.leaving = 1; if (k.onEnd && over) this._events.push(() => k.onEnd(this)); }
      if (k.leaving) { k.leaving -= dt / Math.max(0.01, k.out); if (k.leaving <= 0) { L.splice(i, 1); continue; } }
      let w = smooth(Math.min(1, k.age / Math.max(0.01, k.fade)));
      if (k.leaving) w *= smooth(Math.max(0, k.leaving));
      const S = sample(k.clip, k.t, this._tmp, k.mirror);
      for (let j = 0; j < N; j++) { const m = LAYER_MASK[j] * w; if (m > 0) nlerp(this.pose, 3 + j * 4, this.pose, 3 + j * 4, S, 3 + j * 4, m); }
    }
  }

  /**
   * A recorded reaction laid over whatever is playing: how far the clip has moved from its own first frame is added to the running pose, so a walking body keeps walking.
   * opts: k (how much, 1), speed (1), legs (how much of it the hips and legs take, 1; may be changed while it plays), mirror. Returns the reaction; actor.reacting is null when it is over.
   */
  react(name, opts = {}) {
    const clip = this.clips[name];
    if (!clip) throw new Error('anim: no clip called ' + name);
    const first = sample(clip, 0, new Float32Array(POSE), !!opts.mirror), old = this.reacting;
    return (this.reacting = { clip, first, t: 0, k: opts.k ?? 1, speed: opts.speed ?? 1, legs: opts.legs ?? 1, mirror: !!opts.mirror, out: 1, from: old ? old.now.slice() : null, now: new Float32Array(POSE) });
  }
  _applyReaction(dt) {
    const r = this.reacting; if (!r) return;
    r.t += dt * r.speed; if (r.leave) r.out = Math.max(0, r.out - dt / r.leave);
    const left = r.clip.duration - r.t; if (left <= 0 || r.out <= 0) { this.reacting = null; return; }
    const w = r.k * smooth(Math.min(1, left / 0.18)) * smooth(r.out), S = sample(r.clip, r.t, this._tmp, r.mirror), A = r.first, P = this.pose, D = r.now, mix = r.from ? smooth(Math.min(1, r.t / 0.07)) : 1;
    for (let c = 0; c < 3; c++) { D[c] = (S[c] - A[c]) * w * r.legs; if (mix < 1) D[c] = r.from[c] * (1 - mix) + D[c] * mix; P[c] += D[c]; }
    for (let j = 0; j < N; j++) {
      const i = 3 + j * 4, m = LAYER_MASK[j] === 0 ? w * r.legs : w;
      qmul(D, i, -A[i], -A[i + 1], -A[i + 2], A[i + 3], S[i], S[i + 1], S[i + 2], S[i + 3]);   // the bone's own turn since the blow
      nlerp(D, i, IDENT, 0, D, i, m); if (mix < 1) nlerp(D, i, r.from, i, D, i, mix);
      qmul(P, i, P[i], P[i + 1], P[i + 2], P[i + 3], D[i], D[i + 1], D[i + 2], D[i + 3]);
    }
  }

  _animate(dt) {
    const tr = this.tracks;
    if (!tr.length) return false;
    for (const k of tr) this._step(k, dt);
    let top = tr.length - 1;
    while (top > 0 && !(tr[top].age >= tr[top].fade)) top--;
    if (top > 0) tr.splice(0, top);
    sample(tr[0].clip, tr[0].t, this.pose, tr[0].mirror);
    for (let i = 1; i < tr.length; i++) {
      const k = tr[i], w = smooth(k.age / k.fade), S = sample(k.clip, k.t, this._tmp, k.mirror);
      for (let c = 0; c < 3; c++) this.pose[c] += (S[c] - this.pose[c]) * w;
      for (let j = 0; j < N; j++) nlerp(this.pose, 3 + j * 4, this.pose, 3 + j * 4, S, 3 + j * 4, w);
    }
    this._applyLayers(dt);
    this._inertia(dt, tr);
    this._turnBody(dt);
    if (this.life) this.life.apply(this.pose, dt);
    this._applyReaction(dt);
    if (this.poseMod) this.poseMod(this.pose);   // hand-made pose edits on top of the clips (see bendBone)
    const last = tr[tr.length - 1];
    if (!last.hitDone && last.clip.contact != null && last.t >= last.clip.contact - 1e-6) {
      last.hitDone = true;
      if (last.onHit) this._events.push(() => last.onHit(this, last.clip));
    }
    if (!last.ended && !last.clip.loop && last.t >= last.clip.duration) {
      last.ended = true;
      if (last.onEnd) this._events.push(() => last.onEnd(this));
    }
    return true;
  }

  // the offset that replaces a crossfade (see the note above qlogv). Records the pose it ends with, for the next transition's start.
  _inertia(dt, tr) {
    const P = this.pose, X = this._ix, V = this._iv;
    if (this._pend) {
      const D = this._pend.D; this._pend = null; this._iw = 6.5 / D;
      const top = tr[tr.length - 1], o1 = this._o1, o2 = this._o2, d2 = this._o3;
      // where the new clip was one frame ago, to know how fast it is moving
      sample(top.clip, top.t - Math.max(dt, 1e-3) * top.speed, d2, top.mirror);
      const idt = 1 / Math.max(this._dt1, 1e-3), kd = 1 / Math.max(dt, 1e-3);
      for (let c = 0; c < 3; c++) { X[c] = o1[c] - P[c]; V[c] = (o1[c] - o2[c]) * idt - (P[c] - d2[c]) * kd; }
      const tmp = this._r || (this._r = new Float32Array(3)), tmp2 = this._r2 || (this._r2 = new Float32Array(3));
      for (let j = 0; j < N; j++) {
        const i = 3 + j * 4, m = 3 + j * 3;
        qlogv(tmp, 0, o1[i], o1[i + 1], o1[i + 2], o1[i + 3], P[i], P[i + 1], P[i + 2], P[i + 3]);   // how far the old pose was from the new one
        // add the old offset still decaying: o1 already contains it, so nothing more to carry
        qlogv(tmp2, 0, o1[i], o1[i + 1], o1[i + 2], o1[i + 3], o2[i], o2[i + 1], o2[i + 2], o2[i + 3]);   // old angular velocity (per frame)
        const tv = this._r3 || (this._r3 = new Float32Array(3)); qlogv(tv, 0, P[i], P[i + 1], P[i + 2], P[i + 3], d2[i], d2[i + 1], d2[i + 2], d2[i + 3]);
        for (let c = 0; c < 3; c++) { X[m + c] = tmp[c]; V[m + c] = tmp2[c] * idt - tv[c] * kd; }
      }
      this._have = 2;
    }
    // decay (closed form of a critically damped spring) then apply
    if (dt > 0) {
      const w = this._iw, e = Math.exp(-w * dt), n = 3 + N * 3;
      for (let i = 0; i < n; i++) { const x0 = X[i], v0 = V[i], j1 = v0 + w * x0; X[i] = e * (x0 + j1 * dt); V[i] = e * (v0 - w * j1 * dt); }
    }
    for (let c = 0; c < 3; c++) P[c] += X[c];
    for (let j = 0; j < N; j++) { const m = 3 + j * 3; if (X[m] || X[m + 1] || X[m + 2]) qexpmul(P, 3 + j * 4, X[m], X[m + 1], X[m + 2]); }
    if (dt > 0) { const t = this._o2; this._o2 = this._o1; this._o1 = t; this._dt1 = dt; }
    this._o1.set(P); this._have = Math.min(this._have + 1, 9);
  }

  // M02: the body follows the facing the game sets on root.rotation.y with a lag: head first, then chest, then hips. Done in the pose, so the feet turn with the hips.
  _turnBody(dt) {
    if (!this.turnLag || this.state === 'ragdoll') return;
    const target = this.root.rotation.y, tn = this._turn || (this._turn = { y: [target, target, target], v: [0, 0, 0], last: target });
    if (dt <= 0 && tn.drawn) { this._yawPose(tn, target); return; }
    // a restless target (the game turning the root a little every frame) is followed closely; a flip is spread over about 0.3 s
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), rate = this.turnRate || 1, hz = [26 * rate, 17 * rate, 11 * rate], vmax = [17 * rate, 12.5 * rate, 9 * rate];
    const n = Math.max(1, Math.ceil(dt / (1 / 120)));
    for (let k = 0; k < 3; k++) {
      // a critically damped spring on the angle, with a speed limit so even a half turn is eased in and out instead of thrown
      let x = wrap(tn.y[k] - target), v = tn.v[k], w = hz[k]; const h = dt / n;
      for (let i = 0; i < n; i++) { v += (-w * w * x - 2 * w * v) * h; v = Math.max(-vmax[k], Math.min(vmax[k], v)); x += v * h; }
      tn.v[k] = v; tn.y[k] = target + x;
    }
    tn.drawn = true; this._yawPose(tn, target);
  }
  _yawPose(tn, target) {
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), P = this.pose, yh = wrap(tn.y[0] - target), yc = wrap(tn.y[1] - target), yr = wrap(tn.y[2] - target);
    if (Math.abs(yh) + Math.abs(yc) + Math.abs(yr) < 1e-4) return;
    const yaw = (name, a) => { const j = BI[name], i = 3 + j * 4, h = a / 2; if (Math.abs(a) < 1e-5) return; const sn = Math.sin(h), cs = Math.cos(h), x = P[i], y = P[i + 1], z = P[i + 2], w = P[i + 3];
      P[i] = cs * x + sn * z; P[i + 1] = cs * y + sn * w; P[i + 2] = cs * z - sn * x; P[i + 3] = cs * w - sn * y; };   // exp(a about up) * q
    yaw('Hips', yr);                                   // hips lag most
    const dc = (yc - yr) / 3; yaw('Spine', dc); yaw('Spine1', dc); yaw('Spine2', dc);   // chest between
    const dh = (yh - yc) / 2; yaw('Neck', dh); yaw('Head', dh);                          // head leads
  }

  _motionReset() { this._pend = null; this._have = 0; this._ix.fill(0); this._iv.fill(0); this._turn = null; }

  _writePose() {
    const P = this.pose, W = this.W, q = this._q;
    for (let j = 0; j < N; j++) {                  // parent-relative -> canonical world
      if (PARENT[j] < 0) W[j].set(P[3], P[4], P[5], P[6]);
      else { q.set(P[3 + j * 4], P[4 + j * 4], P[5 + j * 4], P[6 + j * 4]); W[j].copy(W[PARENT[j]]).multiply(q); }
    }
    for (let j = 0; j < N; j++) {
      if (!this.bindQ[j]) continue;
      q.copy(this.Qc).multiply(W[j]).multiply(this.align[j]).multiply(this.Qci).multiply(this.bindQ[j]);
      W[j].copy(q);                                // now: this rig's bone, in root space
    }
    if (this.armOut) this._armsOut(W);
    this._applyRootSpace(W);
    if (this.spineNode) this.spineNode.position.copy(this.spineRest);
    for (const f of this.fingers) f.o.quaternion.copy(f.rest).multiply(q.setFromAxisAngle(f.axis, f.curl * this.fists));
    const ax = this.ax, hip = this._v.copy(ax.left).multiplyScalar(P[0] * this.leg + this.hips0.dot(ax.left))
      .addScaledVector(ax.fwd, P[2] * this.leg + this.hips0.dot(ax.fwd))
      .addScaledVector(ax.up, this.floor0 + this.ankle + P[1] * this.leg);
    this.hipNode.position.copy(hip.applyMatrix4(this.hipParentInv));
  }

  // swing both upper arms away from the body by armOut radians (about the facing axis, whichever way is outward for each side): for a model whose arms pass through its own chest
  _armsOut(W) {
    const q = this._q2, v = this._v2 || (this._v2 = new this.T.Vector3());
    for (const [name, side] of [['LeftArm', 1], ['RightArm', -1]]) {
      const j = BONES.indexOf(name); if (j < 0 || !this.bindQ[j]) continue;
      q.setFromAxisAngle(this.ax.fwd, this.armOut); v.copy(this.ax.up).negate().applyQuaternion(q);
      if (v.dot(this.ax.left) * side < 0) q.setFromAxisAngle(this.ax.fwd, -this.armOut);
      W[j].premultiply(q);
    }
  }

  _applyRootSpace(W) {
    const q = this._q2;
    for (const c of this.chain) {
      if (c.j >= 0 && this.bindQ[c.j]) {
        if (c.parent < 0) c.o.quaternion.copy(W[c.j]);
        else { q.copy(this.chain[c.parent].q).invert(); c.o.quaternion.copy(q.multiply(W[c.j])); }
        c.q.copy(W[c.j]);
      } else if (c.parent < 0) c.q.copy(c.o.quaternion);
      else c.q.copy(this.chain[c.parent].q).multiply(c.o.quaternion);
    }
  }

  _readPoints(out) {
    const v = this._v;
    this.root.updateWorldMatrix(true, false);
    this.hipNode.parent.updateWorldMatrix(true, false);
    this.hipNode.updateWorldMatrix(false, true);
    for (let i = 0; i < NP; i++) {
      const a = this.anchor[i];
      v.copy(a.local).applyMatrix4(a.o.matrixWorld);
      out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z;
    }
    return out;
  }

  // ------------------------------------------------------------ physics, public
  /**
   * A blow that does not put them down. part: head, jaw, body, gut, shoulder_l, shoulder_r, leg_l, leg_r.
   * dir: the way the blow travels, world space ({x,y,z}). power: 0 (tap) to 1 (as hard as it gets).
   */
  hit({ part = 'head', dir, power = 0.6 } = {}) {
    if (this.state === 'ragdoll') { this._push(part, dir, power); this.settled = false; this._still = 0; this._koT = Math.min(this._koT, 4); return; }
    this._wake();
    const h = HITS[part] || HITS.head;
    for (const [n, amt] of Object.entries(h.loose)) {
      const i = PI_[n], l = Math.min(1, amt * (0.55 + 0.45 * power));
      if (l > this.loose[i] * Math.exp(-this.looseT[i] / this.tau[i])) { this.loose[i] = l; this.looseT[i] = 0; this.tau[i] = 0.075 + 0.125 * power; }
    }
    this._push(part, dir, power);
  }

  _push(part, dir, power) {
    const h = HITS[part] || HITS.head, s = this.size;
    const n = Math.hypot(dir.x, dir.y || 0, dir.z) || 1, v = (this.state === 'ragdoll' ? 5.2 : 8.4) * power * (s / 0.85) * (1 / 240);
    for (const [name, w] of Object.entries(h.push)) {
      const i = PI_[name] * 3;
      this.px[i] -= dir.x / n * v * w; this.px[i + 1] -= (dir.y || 0) / n * v * w; this.px[i + 2] -= dir.z / n * v * w;
    }
  }

  _wake() {
    if (this.physics) return;
    this._readPoints(this.x); this.px.set(this.x); this.tgt.set(this.x); this.tgtPrev.set(this.x);
    this.loose.fill(0);
    this._measure();
    this.physics = true;
  }

  _measure() {
    const x = this.x, d = (a, b) => Math.hypot(x[a * 3] - x[b * 3], x[a * 3 + 1] - x[b * 3 + 1], x[a * 3 + 2] - x[b * 3 + 2]);
    this.stickLen = STICKS.map(([a, b]) => d(a, b));
    const s = this.size;
    this.rangeLen = this.rangeRest.map((r) => r * s);
    this.toneLen = TONE.map(([a, b]) => d(a, b));
  }

  /**
   * Out cold: the whole body goes to physics, keeping the speed it already had.
   * part / dir / power as for hit(). tone: seconds of muscle left as they go down (0.6): more falls like a plank, less folds up.
   */
  knockout({ part = 'jaw', dir, power = 1, tone = 0.6 } = {}) {
    if (this.state === 'ragdoll') return;
    if (!this.physics) {
      this._readPoints(this.x); this.px.set(this.x);
      if (this._haveTargets) for (let i = 0; i < NP * 3; i++) this.px[i] = this.x[i] - (this.x[i] - this.tgtPrev[i]) * ((1 / 240) / (this._lastDt || 1 / 60));
      this.physics = true;
    }
    this._measure();
    this._readPoints(this.ref);
    this.refW = this.chain.map((c) => c.q.clone());
    this.root.updateWorldMatrix(true, false);
    this.refRootQ = new this.T.Quaternion();
    this.root.matrixWorld.decompose(this._v, this.refRootQ, this._v2);
    this.state = 'ragdoll'; this.settled = false; this._still = 0; this._koT = 0; this._tone = tone;
    this.tracks.length = 0; this._motionReset();
    this._push(part, dir, power);
    // the blow also tips the whole body over, top more than bottom, and the knees give
    const s = this.size, n = Math.hypot(dir.x, dir.z) || 1, h = 1 / 240;
    const f = this._axis('pelvisF', 'hips');
    for (let i = 0; i < NP; i++) {
      const up = Math.max(0, (this.x[i * 3 + 1] - this.groundY) / (s * 1.9));
      const v = 3.7 * power * (s / 0.85) * up * up * h;
      this.px[i * 3] -= dir.x / n * v; this.px[i * 3 + 2] -= dir.z / n * v;
    }
    for (const k of ['knL', 'knR']) { const i = PI_[k] * 3; this.px[i] -= f[0] * 1.3 * h; this.px[i + 2] -= f[2] * 1.3 * h; }
  }

  _axis(a, b) {
    const x = this.x, i = PI_[a] * 3, j = PI_[b] * 3;
    const X = x[i] - x[j], Y = x[i + 1] - x[j + 1], Z = x[i + 2] - x[j + 2];
    const n = Math.hypot(X, Y, Z) || 1;
    return [X / n, Y / n, Z / n];
  }

  /** Let a limb hang (arm_l, arm_r, forearm_l, forearm_r, leg_l, leg_r, shin_l, shin_r, head). amount 0 = normal, 1 = dead weight. */
  limp(limb, amount = 1) {
    const L = LIMBS[limb];
    if (!L) throw new Error('anim: no limb called ' + limb);
    if (amount > 0) this._wake();
    for (const p of L.points) this.limpAmt[PI_[p]] = amount;
  }

  /**
   * Take a limb off the body: its bone shrinks to nothing from that joint down. Returns { position, direction } in
   * world space, for the stump's blood and for the loose piece your game throws.
   */
  sever(limb) {
    const L = LIMBS[limb], o = L && this.bones[L.bone];
    if (!o) return null;
    o.updateWorldMatrix(true, false);
    const position = new this.T.Vector3().setFromMatrixPosition(o.matrixWorld);
    const par = new this.T.Vector3().setFromMatrixPosition(o.parent.matrixWorld);
    if (!this.severed.has(o)) this.severed.set(o, o.scale.clone());
    o.scale.setScalar(0.001);
    return { position, direction: position.clone().sub(par).normalize() };
  }

  /** Put severed limbs back and stop all physics. */
  reset() {
    for (const [o, s] of this.severed) o.scale.copy(s);
    this.severed.clear();
    this.state = 'anim'; this.physics = false; this._haveTargets = false; this.settled = false;
    this.loose.fill(0); this.limpAmt.fill(0); this.tracks.length = 0; this.reacting = null; this._motionReset();
  }

  /**
   * Get up from a knockout or knockdown: picks face-up or face-down, moves root under the body, and blends from how it
   * lies into the get-up clip. Needs the 'move' pack. opts as for play() (speed defaults to 1.9).
   */
  getUp(opts = {}) {
    if (this.state !== 'ragdoll') return null;
    const T = this.T, x = this.x, at = (n) => new T.Vector3(x[PI_[n] * 3], x[PI_[n] * 3 + 1], x[PI_[n] * 3 + 2]);
    const front = at('chestF').sub(at('chest'));
    const name = opts.clip || (front.y > 0 ? 'getup_back' : 'getup_front');
    const clip = this.clips[name];
    if (!clip) throw new Error('anim: load the move pack before getUp()');
    const spine = at('neck').sub(at('hips')); spine.y = 0;
    const first = sample(clip, 0, new Float32Array(POSE), false);
    const cs = new T.Vector3(0, 1, 0).applyQuaternion(new T.Quaternion(first[3], first[4], first[5], first[6])).applyQuaternion(this.Qc);
    const lying = this._poseFromBones();
    const oldQ = new T.Quaternion(); this.root.matrixWorld.decompose(this._v, oldQ, this._v2);
    const yawNew = Math.atan2(spine.x, spine.z) - Math.atan2(cs.x, cs.z);
    const newQ = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yawNew);
    const hipW = at('hips');
    if (this.root.parent) {
      this.root.parent.updateWorldMatrix(true, false);
      const pq = new T.Quaternion(); this.root.parent.matrixWorld.decompose(this._v, pq, this._v2);
      this.root.quaternion.copy(pq.invert().multiply(newQ));
    } else this.root.quaternion.copy(newQ);
    const ax = this.ax, sc = this.size / this.leg;
    const off = new T.Vector3().copy(ax.left).multiplyScalar(first[0] * this.leg + this.hips0.dot(ax.left))
      .addScaledVector(ax.fwd, first[2] * this.leg + this.hips0.dot(ax.fwd)).multiplyScalar(sc).applyQuaternion(newQ);
    const pos = new T.Vector3(hipW.x - off.x, this.groundY, hipW.z - off.z);
    if (this.root.parent) this.root.parent.worldToLocal(pos);
    this.root.position.copy(pos);
    this.root.updateWorldMatrix(true, true);
    // the pose it lies in, re-expressed in the turned root
    const turn = newQ.clone().invert().multiply(oldQ);
    const tc = this.Qci.clone().multiply(turn).multiply(this.Qc), hq = new T.Quaternion(lying[3], lying[4], lying[5], lying[6]).premultiply(tc);
    lying[3] = hq.x; lying[4] = hq.y; lying[5] = hq.z; lying[6] = hq.w;
    const loc = this.root.worldToLocal(hipW.clone());
    lying[0] = (loc.dot(ax.left) - this.hips0.dot(ax.left)) / this.leg;
    lying[2] = (loc.dot(ax.fwd) - this.hips0.dot(ax.fwd)) / this.leg;
    lying[1] = (loc.dot(ax.up) - this.floor0 - this.ankle) / this.leg;
    this.state = 'anim'; this.physics = false; this._haveTargets = false; this.loose.fill(0); this.settled = false;
    this.tracks.length = 0; this._motionReset();
    this.tracks.push({ clip: { fps: 1, frames: 1, loop: true, pose: lying, duration: 1 }, t: 0, speed: 1, fade: 0, age: 1, windup: 1 });
    return this.play(name, { fade: 0.7, speed: 1.9, ...opts });
  }

  // current bones -> a pose in clip form
  _poseFromBones() {
    const T = this.T, out = new Float32Array(POSE), D = [];
    const byJ = {};
    for (const c of this.chain) if (c.j >= 0) byJ[c.j] = c.q;
    for (let j = 0; j < N; j++) {
      if (!this.bindQ[j]) { D.push(PARENT[j] < 0 ? new T.Quaternion() : D[PARENT[j]].clone()); continue; }
      const a = this.align[j].clone().invert(), b = this.bindQ[j].clone().invert();
      D.push(this.Qci.clone().multiply(byJ[j]).multiply(b).multiply(this.Qc).multiply(a));
    }
    for (let j = 0; j < N; j++) {
      let q = D[j];
      if (PARENT[j] >= 0) q = D[PARENT[j]].clone().invert().multiply(D[j]);
      out[3 + j * 4] = q.x; out[4 + j * 4] = q.y; out[5 + j * 4] = q.z; out[6 + j * 4] = q.w;
    }
    return out;
  }

  // ------------------------------------------------------------ the frame
  /** Call once a frame with the game's dt in seconds (0 during hit-stop). */
  update(dt) {
    this._events = [];
    if (this.state === 'ragdoll') {
      if (dt > 0 && !this.settled) this._simulate(Math.min(dt, 1 / 20));
      this._bonesFromPoints(this.ref);
    } else {
      if (this._animate(dt)) { this._writePose(); this._footLock(); }
      this._readPoints(this.tgt);
      if (this.physics) {
        if (dt > 0) this._simulate(Math.min(dt, 1 / 20));
        this._bonesFromPoints(this.tgt);
        if (this._calm()) this.physics = false;
      }
      if (dt > 0) { this.tgtPrev.set(this.tgt); this._lastDt = dt; this._haveTargets = true; }
    }
    for (const e of this._events) e();
  }

  /**
   * Foot lock: while a foot is on the ground it is pinned where it landed and the leg is solved to it (two-bone IK, the knee keeps its bend plane),
   * so the body travels over a planted foot instead of skating. Set actor.footLock = true while walking or running. Fades in and out with the foot's height.
   */
  _footLock() {
    if (!this.footLock) { if (this._fl) this._fl = null; return; }
    const T = this.T, fl = this._fl || (this._fl = {}), root = this.root;
    root.updateWorldMatrix(true, true);
    const sc = root.matrixWorld.getMaxScaleOnAxis(), size = this.leg * sc, floor = new T.Vector3().setFromMatrixPosition(root.matrixWorld).y + this.ankle * sc;
    for (const side of ['Left', 'Right']) {
      const th = this.bones[side + 'UpLeg'], sh = this.bones[side + 'Leg'], ft = this.bones[side + 'Foot'];
      if (!th || !sh || !ft) continue;
      const A = new T.Vector3().setFromMatrixPosition(th.matrixWorld), B = new T.Vector3().setFromMatrixPosition(sh.matrixWorld), C = new T.Vector3().setFromMatrixPosition(ft.matrixWorld);
      const h = C.y - floor, st = fl[side] || (fl[side] = {pin: null});
      if (h > 0.09 * size) { st.pin = null; continue; }
      if (!st.pin) st.pin = C.clone();
      const w = smooth(Math.min(1, (0.09 * size - Math.max(0, h)) / (0.05 * size)));
      const tgt = C.clone().lerp(new T.Vector3(st.pin.x, C.y, st.pin.z), w);
      const l1 = A.distanceTo(B), l2 = B.distanceTo(C), reach = (l1 + l2) * 0.985;
      if (A.distanceTo(tgt) > reach || Math.hypot(st.pin.x - C.x, st.pin.z - C.z) > (globalThis.__relK || 0.8) * size) { st.pin = null; continue; }   // out of reach: let the foot go
      const footQ = ft.getWorldQuaternion(new T.Quaternion());
      const d = Math.max(Math.abs(l1 - l2) + 1e-4, A.distanceTo(tgt)), u = tgt.clone().sub(A).normalize();
      const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
      const bend = B.clone().sub(A); bend.addScaledVector(u, -bend.dot(u));
      if (bend.lengthSq() < 1e-8) continue;
      const nB = A.clone().addScaledVector(u, a).addScaledVector(bend.normalize(), hh);
      const turn = (bone, from, to) => {
        const q = new T.Quaternion().setFromUnitVectors(from.clone().normalize(), to.clone().normalize()), wq = bone.getWorldQuaternion(new T.Quaternion()), pq = bone.parent.getWorldQuaternion(new T.Quaternion());
        bone.quaternion.copy(pq.invert().multiply(q.multiply(wq))); bone.updateWorldMatrix(false, true);
      };
      turn(th, B.clone().sub(A), nB.clone().sub(A));
      const B2 = new T.Vector3().setFromMatrixPosition(sh.matrixWorld), C2 = new T.Vector3().setFromMatrixPosition(ft.matrixWorld);
      turn(sh, C2.sub(B2), tgt.clone().sub(B2));
      ft.quaternion.copy(sh.getWorldQuaternion(new T.Quaternion()).invert().multiply(footQ)); ft.updateWorldMatrix(false, true);
    }
  }

  _calm() {
    const x = this.x, t = this.tgt, eps = this.size * 0.012;
    for (let i = 0; i < NP; i++) {
      if (this.limpAmt[i] > 0 || this.loose[i] * Math.exp(-this.looseT[i] / this.tau[i]) > 0.01) return false;
      if (Math.abs(x[i * 3] - t[i * 3]) + Math.abs(x[i * 3 + 1] - t[i * 3 + 1]) + Math.abs(x[i * 3 + 2] - t[i * 3 + 2]) > eps) return false;
    }
    return true;
  }

  _simulate(dt) {
    const sub = Math.max(1, Math.round(dt * 240)), h = dt / sub;
    const x = this.x, px = this.px, rag = this.state === 'ragdoll', s = this.size;
    const free = this._free || (this._free = new Float32Array(NP));
    if (!rag) {               // on their feet the clip changes the body's measurements a little every frame
      const t = this.tgt;
      for (let c = 0; c < STICKS.length; c++) {
        const a = STICKS[c][0] * 3, b = STICKS[c][1] * 3;
        this.stickLen[c] = Math.hypot(t[a] - t[b], t[a + 1] - t[b + 1], t[a + 2] - t[b + 2]);
      }
    }
    for (let step = 0; step < sub; step++) {
      const a = (step + 1) / sub;
      if (!rag) for (let i = 0; i < NP; i++) {
        this.looseT[i] += h;
        const u = this.looseT[i] / this.tau[i];
        if (this.loose[i] > 0 && u > 14) this.loose[i] = 0;
        free[i] = Math.max(this.loose[i] * Math.exp(-u) * (1 + u), this.limpAmt[i]);
      }
      for (let i = 0; i < NP; i++) {
        const k = i * 3, lim = rag ? 1 : this.limpAmt[i];
        const vx = (x[k] - px[k]) * 0.998, vy = (x[k + 1] - px[k + 1]) * 0.998, vz = (x[k + 2] - px[k + 2]) * 0.998;
        let ax = 0, ay = 0, az = 0;
        if (rag) ay = -this.gravity;
        else {
          const m = 1 - free[i], w = 9 + 122 * m * m * m, w2 = w * w * (1 - lim * 0.985), c = 2 * (0.42 + 0.58 * m) * w * (1 - lim * 0.9);
          const T0 = this.tgtPrev, T1 = this.tgt;
          for (let d = 0; d < 3; d++) {
            const T = T0[k + d] + (T1[k + d] - T0[k + d]) * a, vt = (T1[k + d] - T0[k + d]) / dt;
            const v = (x[k + d] - px[k + d]) / h;
            const f = w2 * (T - x[k + d]) - c * (v - vt);
            if (d === 0) ax = f; else if (d === 1) ay = f; else az = f;
          }
          ay -= this.gravity * lim;
        }
        px[k] = x[k]; px[k + 1] = x[k + 1]; px[k + 2] = x[k + 2];
        x[k] += vx + ax * h * h; x[k + 1] += vy + ay * h * h; x[k + 2] += vz + az * h * h;
      }
      const tone = rag ? 0.035 * Math.max(0, 1 - this._koT / this._tone) : 0;
      for (let it = 0; it < 4; it++) {
        for (let c = 0; c < STICKS.length; c++) this._dist(STICKS[c][0], STICKS[c][1], this.stickLen[c], this.stickLen[c], 1);
        for (let c = 0; c < RANGES.length; c++) {
          const r = RANGES[c], k = rag ? 0.6 : 0.3 * Math.min(1, 1.5 * (free[r[0]] + free[r[1]]));
          if (k > 0.003) this._dist(r[0], r[1], this.rangeLen[c] * r[2], this.rangeLen[c] * r[3], k);
        }
        if (tone > 0) for (let c = 0; c < TONE.length; c++) this._dist(TONE[c][0], TONE[c][1], this.toneLen[c], this.toneLen[c], tone);
        if (rag) { this._knee('hipL', 'knL', 'anL'); this._knee('hipR', 'knR', 'anR'); }
        for (let i = 0; i < NP; i++) {
          if (!rag && this.limpAmt[i] === 0) continue;
          const k = i * 3, floor = this.groundY + POINTS[i][4] * s;
          if (x[k + 1] < floor) {
            x[k + 1] = floor;
            if (it === 3) { px[k] += (x[k] - px[k]) * 0.12; px[k + 2] += (x[k + 2] - px[k + 2]) * 0.12; if (px[k + 1] < floor) px[k + 1] = floor + (floor - px[k + 1]) * 0.15; }
          }
        }
      }
      if (rag) this._koT += h;
    }
    if (rag) {
      let v = 0;
      for (let i = 0; i < NP * 3; i++) v = Math.max(v, Math.abs(x[i] - px[i]) / h);
      this._still = v < 0.22 * (s / 0.85) && this._koT > 0.8 ? this._still + dt : 0;
      if ((this._still > 0.5 || this._koT > 6) && !this.settled) {
        this.settled = true; px.set(x);
        if (this.onSettle) this._events.push(() => this.onSettle(this));
      }
    }
  }

  _dist(i, j, lo, hi, stiff) {
    const x = this.x, a = i * 3, b = j * 3;
    const dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2];
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if ((d >= lo && d <= hi) || d < 1e-9) return;
    const wa = 1 / POINTS[i][3], wb = 1 / POINTS[j][3];
    const c = (d - (d < lo ? lo : hi)) / d / (wa + wb) * stiff;
    x[a] += dx * c * wa; x[a + 1] += dy * c * wa; x[a + 2] += dz * c * wa;
    x[b] -= dx * c * wb; x[b + 1] -= dy * c * wb; x[b + 2] -= dz * c * wb;
  }

  _knee(hip, knee, ankle) {       // knees only fold one way
    const x = this.x, f = this._axis('pelvisF', 'hips'), h = PI_[hip] * 3, k = PI_[knee] * 3, a = PI_[ankle] * 3;
    let d = 0;
    for (let c = 0; c < 3; c++) d += (x[k + c] - (x[h + c] + x[a + c]) / 2) * f[c];
    const need = this.size * 0.015;
    if (d >= need) return;
    const push = (need - d) * 0.25;
    for (let c = 0; c < 3; c++) { x[k + c] += f[c] * push; x[h + c] -= f[c] * push * 0.2; x[a + c] -= f[c] * push * 0.3; }
  }

  _frame(P, a, b, c, d, out) {   // rotation of the frame: primary a->b, secondary c->d
    const v = (i, j) => [P[PI_[j] * 3] - P[PI_[i] * 3], P[PI_[j] * 3 + 1] - P[PI_[i] * 3 + 1], P[PI_[j] * 3 + 2] - P[PI_[i] * 3 + 2]];
    const p = this._v.fromArray(v(a, b)).normalize(), s = this._v2.fromArray(v(c, d));
    s.addScaledVector(p, -s.dot(p)).normalize();
    const t = new this.T.Vector3().crossVectors(p, s);
    return out.setFromRotationMatrix(this._m.makeBasis(p, s, t));
  }

  // points -> bones. ref: the points of the pose the bones are being turned away from
  _bonesFromPoints(ref) {
    const T = this.T, x = this.x, rag = this.state === 'ragdoll';
    this.root.updateWorldMatrix(true, false);
    const rootQ = new T.Quaternion(); this.root.matrixWorld.decompose(this._v, rootQ, this._v2);
    const rootQi = rootQ.clone().invert();
    const W0 = [], refQ = rag ? this.refRootQ : rootQ;
    this.chain.forEach((c, i) => { if (c.j >= 0 && this.bindQ[c.j]) W0[c.j] = refQ.clone().multiply(rag ? this.refW[i] : c.q); });
    const delta = (a, b, c, d) => {
      const q1 = this._frame(x, a, b, c, d, new T.Quaternion()), q0 = this._frame(ref, a, b, c, d, new T.Quaternion());
      return q1.multiply(q0.invert());
    };
    const D = new Array(N);
    D[0] = delta('hips', 'pelvisF', 'hipR', 'hipL');
    D[BI.Spine2] = delta('chest', 'chestF', 'shR', 'shL');
    // the spine follows the line from hips to chest, however the body has folded, and takes its twist from both ends
    const c = PI_.chest * 3;
    const u0 = new T.Vector3(ref[c] - ref[0], ref[c + 1] - ref[1], ref[c + 2] - ref[2]).normalize().applyQuaternion(D[0]);
    const u1 = new T.Vector3(x[c] - x[0], x[c + 1] - x[1], x[c + 2] - x[2]).normalize();
    const low = new T.Quaternion().setFromUnitVectors(u0, u1).multiply(D[0]);
    const rest = u1.clone().applyQuaternion(low.clone().invert());
    const along = (k) => {
      const b = low.clone().slerp(D[BI.Spine2], k);
      return new T.Quaternion().setFromUnitVectors(rest.clone().applyQuaternion(b), u1).multiply(b);
    };
    D[BI.Spine] = along(0.3);
    D[BI.Spine1] = along(0.65);
    D[BI.Head] = delta('neck', 'head', 'head', 'face');
    D[BI.Neck] = D[BI.Spine2].clone().slerp(D[BI.Head], 0.5);
    const limb = (bone, parent, from, to) => {
      const i = PI_[from] * 3, j = PI_[to] * 3;
      const d0 = new T.Vector3(ref[j] - ref[i], ref[j + 1] - ref[i + 1], ref[j + 2] - ref[i + 2]).normalize().applyQuaternion(D[parent]);
      const d1 = new T.Vector3(x[j] - x[i], x[j + 1] - x[i + 1], x[j + 2] - x[i + 2]).normalize();
      D[BI[bone]] = new T.Quaternion().setFromUnitVectors(d0, d1).multiply(D[parent]);
    };
    for (const [S, s] of [['Left', 'L'], ['Right', 'R']]) {
      D[BI[S + 'Shoulder']] = D[BI.Spine2];
      limb(S + 'Arm', BI.Spine2, 'sh' + s, 'el' + s);
      limb(S + 'ForeArm', BI[S + 'Arm'], 'el' + s, 'wr' + s);
      limb(S + 'Hand', BI[S + 'ForeArm'], 'wr' + s, 'fi' + s);
      limb(S + 'UpLeg', 0, 'hip' + s, 'kn' + s);
      limb(S + 'Leg', BI[S + 'UpLeg'], 'kn' + s, 'an' + s);
      limb(S + 'Foot', BI[S + 'Leg'], 'an' + s, 'to' + s);
    }
    const W = this.W;
    for (let j = 0; j < N; j++) if (W0[j]) W[j].copy(rootQi).multiply(D[j]).multiply(W0[j]);
    this._applyRootSpace(W);
    const hp = this._v.set(x[0], x[1], x[2]);
    const par = this.hipNode.parent; par.updateWorldMatrix(true, false);
    this.hipNode.position.copy(par.worldToLocal(hp));
    const sp = this.spineNode;
    if (sp) sp.position.copy(this.spineRest);
    this.hipNode.updateWorldMatrix(false, true);
    if (sp) {                 // a folded back shortens differently in bones than in points: put the chest where its point is
      const a = this.anchor[PI_.chest], c = PI_.chest * 3;
      const d = this._v2.copy(a.local).applyMatrix4(a.o.matrixWorld);
      d.set(x[c] - d.x, x[c + 1] - d.y, x[c + 2] - d.z);
      const w = this._v.setFromMatrixPosition(sp.matrixWorld).add(d);
      sp.position.copy(sp.parent.worldToLocal(w));
      sp.updateWorldMatrix(false, true);
    }
  }

  // ------------------------------------------------------------ helpers for games
  /** World position of a bone, e.g. 'RightHand' for where a punch is. */
  where(bone, out = new this.T.Vector3()) {
    const o = this.bones[bone];
    o.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(o.matrixWorld);
  }

  /**
   * Where the fist or foot of a strike will be at the moment it lands, in world space, if this actor stayed where it
   * stands now. Use it to step in so the blow lands on the target: root.position += target - contactPoint.
   */
  contactPoint(name, { mirror = false } = {}, out = new this.T.Vector3()) {
    const clip = this.clips[name], keep = this.pose.slice();
    let ev = clip.effector || 'RightHand';
    if (mirror) ev = ev.startsWith('Left') ? 'Right' + ev.slice(4) : 'Left' + ev.slice(5);
    const pt = { LeftHand: 'fiL', RightHand: 'fiR', LeftFoot: 'toL', RightFoot: 'toR' }[ev];
    sample(clip, clip.contact ?? 0, this.pose, mirror);
    this._writePose();
    const P = this._readPoints(this._pts || (this._pts = new Float32Array(NP * 3))), i = PI_[pt] * 3;
    out.set(P[i], P[i + 1], P[i + 2]);
    this.pose.set(keep);
    if (this.tracks.length) this._writePose();
    return out;
  }

  /** World position of a ragdoll point: head, face, chest, chestF, hips, shL, wrR, knL, ... */
  point(name, out = new this.T.Vector3()) {
    const P = this.physics || this.state === 'ragdoll' ? this.x : this._readPoints(this._pts || (this._pts = new Float32Array(NP * 3))), i = PI_[name] * 3;
    return out.set(P[i], P[i + 1], P[i + 2]);
  }

  /** How far in front of this actor a strike lands, in world units. Stand about this far from the target. */
  reach(name) { return (this.clips[name].reach ?? 0.8) * this.size; }
}

// ---------------------------------------------------------------- impact feel: hit-stop, slow motion, camera kick
export function createImpact({ stopMin = 0.06, stopMax = 0.1, kick = 0.055 } = {}) {
  let stop = 0, slowT = 0, slowTo = 1, slowLen = 1, age = 9, amp = 0, dx = 0, dy = 0, dz = 0, applied = null;
  return {
    /** A blow landed. power 0..1, dir: the way it travelled (world space). */
    hit(power = 0.7, dir = { x: 0, y: 0, z: 1 }) {
      stop = Math.max(stop, stopMin + (stopMax - stopMin) * power);
      age = 0; amp = kick * (0.35 + 0.65 * power);
      const n = Math.hypot(dir.x, dir.y || 0, dir.z) || 1;
      dx = dir.x / n; dy = (dir.y || 0) / n; dz = dir.z / n;
    },
    /** Slow motion, for a knockout. */
    slow(scale = 0.3, seconds = 1.2) { slowTo = scale; slowT = slowLen = seconds; },
    /** Real dt in, game dt out. Feed the result to every actor and to your game logic. */
    step(dt) {
      age += dt;
      if (stop > 0) { stop -= dt; return 0; }
      if (slowT > 0) { slowT -= dt; const k = 1 - slowT / slowLen; return dt * (slowTo + (1 - slowTo) * smooth((k - 0.65) / 0.35)); }
      return dt;
    },
    get frozen() { return stop > 0; },
    /** Call right before rendering; call release(camera) right after. */
    apply(camera) {
      const e = amp * Math.exp(-age * 11) * Math.cos(age * 38);
      applied = [dx * e, dy * e, dz * e];
      camera.position.x += applied[0]; camera.position.y += applied[1]; camera.position.z += applied[2];
    },
    release(camera) {
      if (!applied) return;
      camera.position.x -= applied[0]; camera.position.y -= applied[1]; camera.position.z -= applied[2];
      applied = null;
    },
  };
}
