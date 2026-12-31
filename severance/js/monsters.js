// The things. Rigged Tripo creatures that walk at you, come apart where they are cut, and fall as ragdolls.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { KINDS } from './floors.js';
import { sphereFor } from './bake.js';
import { loadClips, clipUrl, Actor } from '../../anim/anim.js';

// nothing of them comes closer to the lens than this, in metres along the floor
export const LENS = 0.72;
const nudge = { x: 0, z: 0 };
// where the soles and the fallen rest: the top of the floor ribs
export const GROUND = 0.03;
let clips = null;

export const MODELS = {
  flayed: 'models/the-husk.glb',
  bloated: 'models/the-gravid.glb',
  hollow: 'models/the-listener-v2.glb',
  gaunt: 'models/the-reliquary-v2.glb',
  cantor: 'models/the-cantor.glb',
  warden: 'models/the-warden-boss.glb',
  scuttler: 'models/hunched-scuttler.glb',
  skitter: 'models/skitterer.glb',
  crawler: 'models/ceiling-crawler.glb',
  worm: 'models/vent-worm.glb',
  spider: 'models/spider-rivet.glb',
  spiderBone: 'models/spider-bone.glb',
  spiderSac: 'models/spider-sac.glb',
};

const loader = new GLTFLoader();
// joints as plain numbers: as bytes, Direct3D needs a second version of every skinned program, built the moment a creature is first drawn (80 ms each, 0.4 s together)
const floatJoints = (o) => {
  const a = o.isSkinnedMesh && o.geometry.attributes.skinIndex; if (!a || a.array instanceof Float32Array) return;
  const f = new Float32Array(a.count * 4); for (let i = 0; i < a.count; i++) for (let j = 0; j < 4; j++) f[i * 4 + j] = a.getComponent(i, j);
  o.geometry.setAttribute('skinIndex', new THREE.BufferAttribute(f, 4));
};
loader.setMeshoptDecoder(MeshoptDecoder);
const loaded = new Map();
export const getLoaded = (k) => loaded.get(k);
// the body to wear when the one a creature needs did not arrive: any that did
export const anyLoaded = () => loaded.values().next().value;

// Bodies load when they are asked for: need(['flayed']) before the first one, the rest behind the game.
const asked = new Map();
export function need(keys) {
  return Promise.all(keys.map((k) => {
    // a file that fails is asked for once more, and if that fails too the next need() tries again (review 12-25, MOVE-2: one failed download used to be final)
    if (!asked.has(k)) asked.set(k, loader.loadAsync(MODELS[k]).catch(() => new Promise((r) => setTimeout(r, 800)).then(() => loader.loadAsync(MODELS[k]))).then((g) => { g.scene.traverse(floatJoints); loaded.set(k, g); }, (e) => { console.warn('no body for', k, e); asked.delete(k); }));
    return asked.get(k);
  }));
}
export const have = (k) => loaded.has(k);
let stumpAsked = null;
export function needStump() { return (stumpAsked ||= loadStump().catch((e) => console.warn('no stump', e))); }

// what the very first fight needs: the mocap and one body
export async function ready(keys = ['flayed']) {
  const all = loadClips(clipUrl('horror'), clipUrl('fight'), clipUrl('move'));
  await need(keys);
  clips = await all;
  if (!loaded.size) throw new Error('no monster models could be loaded');
}

const V = () => new THREE.Vector3();
const RED = new THREE.Color(0.55, 0.03, 0.02);
const norm = (name) => name.replace(/^mixamorig:?/i, '').toLowerCase();
const BONES = {
  hips: ['hips'], chest: ['spine02', 'spine2', 'spine1', 'spine01', 'spine'], neck: ['neck'], head: ['head'],
  headTop: ['head_end', 'headtop_end'],
  lArm: ['leftarm'], lFore: ['leftforearm'], lHand: ['lefthand'],
  rArm: ['rightarm'], rFore: ['rightforearm'], rHand: ['righthand'],
  lUp: ['leftupleg'], lLeg: ['leftleg'], lFoot: ['leftfoot'],
  rUp: ['rightupleg'], rLeg: ['rightleg'], rFoot: ['rightfoot'],
};
// where each zone can be cut through: the joints nearest the root first
const JOINTS = { head: ['head'], lArm: ['lArm', 'lFore'], rArm: ['rArm', 'rFore'], lLeg: ['lUp', 'lLeg'], rLeg: ['rUp', 'rLeg'] };
// the capsules a blade can cross: zone, from, to, radius in metres for a 1.8 m body
const CAPS = [
  ['head', 'head', 'headTop', 0.13], ['torso', 'hips', 'neck', 0.17],
  ['lArm', 'lArm', 'lFore', 0.085], ['lArm', 'lFore', 'lHand', 0.075], ['rArm', 'rArm', 'rFore', 0.085], ['rArm', 'rFore', 'rHand', 0.075],
  ['lLeg', 'lUp', 'lLeg', 0.1], ['lLeg', 'lLeg', 'lFoot', 0.085], ['rLeg', 'rUp', 'rLeg', 0.1], ['rLeg', 'rLeg', 'rFoot', 0.085],
];

// a creature in a dark corridor was near invisible: every body gets a little glow of its own colour and a cold rim where the
// surface turns away from you, so its outline always reads against the wall behind it
// the shared flare: 1 normally, thrown up for a moment when a boss comes in so a light sweeps over it
export const rimBoost = { value: 1 };
// look: the kind's two colours (floors.js). wounds: { c, n }, the cuts on this body, drawn on its skin where the blade went through it
export const WOUNDS = 6;
const noCuts = { c: Array.from({ length: WOUNDS }, () => new THREE.Vector4(0, 0, 0, 0)), n: Array.from({ length: WOUNDS }, () => new THREE.Vector4(1, 0, 0, 0)) };
export function rimLit(mat, k = 1, red = false, look = null, wounds = noCuts) {
  if (!mat || mat.userData.rim) return mat;
  mat.userData.rim = true;
  // the strength and the colour are uniforms (the same two-decimal numbers the shader text used to carry), so every creature shares one program
  const a = +((look ? 0.7 : 0.32) * k).toFixed(2), bb = +((look ? 1.25 : 0.8) * k).toFixed(2), col = red ? [0.95, 0.18, 0.12] : look ? new THREE.Color(look[1]).lerp(new THREE.Color(0x9fb4cc), 0.12).toArray() : [0.50, 0.60, 0.74];   // the edge of light has the kind's own colour: far off it is all you see
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = rimBoost;
    sh.uniforms.uRimA = { value: a }; sh.uniforms.uRimB = { value: bb }; sh.uniforms.uRimCol = { value: new THREE.Vector3(...col) };
    sh.uniforms.uDeep = { value: new THREE.Color(look?.[0] ?? 0) }; sh.uniforms.uPale = { value: new THREE.Color(look?.[1] ?? 0xffffff) }; sh.uniforms.uTone = { value: look?.[2] ?? 0 };
    sh.uniforms.uCutC = { value: wounds.c }; sh.uniforms.uCutN = { value: wounds.n };
    sh.vertexShader = 'varying vec3 vRest;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_SKINNING
      vRest = (bindMatrix * vec4(position, 1.0)).xyz;
      #else
      vRest = position;
      #endif`);
    sh.fragmentShader = 'varying vec3 vRest;\nuniform vec3 uDeep;\nuniform vec3 uPale;\nuniform float uTone;\nuniform vec4 uCutC[6];\nuniform vec4 uCutN[6];\nfloat cutK = 0.0;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      {
        float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(uDeep, uPale * 0.8, smoothstep(0.0, 0.6, lum)), uTone);
        for (int i = 0; i < 6; i++) {
          if (uCutC[i].w <= 0.0) continue;
          vec3 q = vRest - uCutC[i].xyz;
          float s = uCutC[i].w, far = length(q) / s, off = abs(dot(q, uCutN[i].xyz)) / s;
          float torn = 0.045 * sin(far * 31.0 + float(i)) + 0.03 * sin(far * 67.0);
          float open = (1.0 - smoothstep(0.7, 1.0, far)) * (1.0 - smoothstep(0.1, 0.24, off + torn));
          cutK = max(cutK, open);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.0, 0.0), (1.0 - smoothstep(0.75, 1.25, far)) * (1.0 - smoothstep(0.2, 0.62, off + torn)) * 0.75);
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.015, 0.02), cutK);
      }`);
    sh.fragmentShader = 'uniform float uRim;\nuniform float uRimA;\nuniform float uRimB;\nuniform vec3 uRimCol;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
      #ifndef FLAT_SHADED
      float rimK = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 2.2);
      outgoingLight += diffuseColor.rgb * uRimA * uRim + uRimCol * rimK * uRimB * uRim * (1.0 - cutK);
      outgoingLight += vec3(0.30, 0.004, 0.006) * cutK;
      #endif
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'rimlit';
  return mat;
}

// what closes a cut: a Tripo cross-section of alien flesh, its wet face turned along `normal` (world space)
let stumpModel = null;
async function loadStump() {
  const gltf = await loader.loadAsync('models/cut-stump-cap.glb');
  const inner = gltf.scene, box = new THREE.Box3().setFromObject(inner, true), c = box.getCenter(V()), s = box.getSize(V());
  inner.position.sub(c);
  inner.traverse((o) => { if (o.isMesh) { o.material.roughness = Math.min(o.material.roughness, 0.35); o.material.roughnessMap = null; o.material.metalness = 0.05; o.material.metalnessMap = null; } });
  stumpModel = new THREE.Group();
  stumpModel.add(inner);
  stumpModel.scale.setScalar(2.3 / Math.max(s.y, s.z));
}
const FACE = new THREE.Vector3(1, 0, 0);
function cap(radius, normal) {
  const out = new THREE.Group();
  if (!stumpModel) return out;
  const m = stumpModel.clone();
  m.scale.multiplyScalar(radius);
  out.add(m);
  if (normal && normal.lengthSq() > 1e-10) out.quaternion.setFromUnitVectors(FACE, normal.clone().normalize());
  out.rotateX(Math.random() * 6.28);
  return out;
}

// ---- a piece that has come off: its own skin and bones, loose. A verlet point on each joint, so an arm folds at the
// elbow and a leg at the knee on the way down and where it lands. ----
const TRAIL = { lArm: ['lArm', 'lFore', 'lHand'], lFore: ['lFore', 'lHand'], rArm: ['rArm', 'rFore', 'rHand'], rFore: ['rFore', 'rHand'],
  lUp: ['lUp', 'lLeg', 'lFoot'], lLeg: ['lLeg', 'lFoot'], rUp: ['rUp', 'rLeg', 'rFoot'], rLeg: ['rLeg', 'rFoot'], head: ['head'] };

// a dead one, lying about: the resting body in one piece, no bones to move. size: its longest side in metres
export function carcass(key, size) {
  const src = loaded.get(key); if (!src) return null;
  const inner = cloneSkinned(src.scene), out = new THREE.Group(), fit = new THREE.Group();
  inner.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (o.isSkinnedMesh) sphereFor(o); o.material = o.material.clone(); o.material.userData = {}; o.material.roughness = 0.35; o.material.roughnessMap = null; o.material.metalness = 0.05; o.material.metalnessMap = null; o.material.transparent = true; const k = Object.values(KINDS).find((q) => q.model === key); rimLit(o.material, 0.5, false, k?.look || [0x240303, 0xc05038, 0.7]); });
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3(), p = V(); inner.traverse((o) => { if (o.isBone) box.expandByPoint(o.getWorldPosition(p)); });
  const s = box.getSize(V()), c = box.getCenter(V()), k = size / Math.max(0.001, s.x, s.y, s.z), tallest = s.y > s.x && s.y > s.z;   // the dead do not stand
  inner.position.sub(tallest ? c.setZ(box.min.z) : c.setY(box.min.y)); if (tallest) fit.rotation.x = -Math.PI / 2;
  fit.scale.setScalar(k); fit.add(inner); out.add(fit); out.userData.radius = Math.max(s.x, s.z) * k / 2; out.userData.tall = s.y * k;
  return out;
}

// a throw-away copy of what a cut makes (the loose piece's skin, double sided, and the stump cap), parked far below the floor,
// for renderer.compileAsync to build the shaders and upload the textures before the first real cut needs them
const wscale1 = (a) => 1 / (a.array instanceof Uint8Array ? 255 : a.array instanceof Uint16Array ? 65535 : a.array instanceof Int8Array ? 127 : a.array instanceof Int16Array ? 32767 : 1);
export function warmGroup(view) {
  const g = new THREE.Group();
  const c = cloneSkinned(view.body);
  c.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.userData = {}; rimLit(o.material, view.def.boss ? 1.6 : 1, !!view.def.boss, view.def.look); o.material.side = THREE.DoubleSide; o.frustumCulled = false; o.castShadow = true; if (o.isSkinnedMesh) sphereFor(o); } });
  g.add(c, cap(0.05, null));
  g.position.y = -300;
  return g;
}

// set by the page: builds the shaders for what is in the scene without stalling a frame (renderer.compileAsync)
let compiler = null;
export const setCompiler = (f) => { compiler = f; };
const coldKinds = new Set();

class Part {
  keepIn(world, camera) {
    for (let i = 0; i < this.p.length; i++) {
      const p = this.p[i], q = this.q[i];
      world.push(p.x, p.z, this.r, nudge);
      p.x += nudge.x; p.z += nudge.z; q.x += nudge.x; q.z += nudge.z;
      if (p.y > 2.8) { p.y = 2.8; q.y = 2.8; }
      clearOfLens(p, q, camera, 0.5);
    }
  }
  constructor(scene, holder, bones, size, vel) {
    this.scene = scene; this.mesh = holder; this.bones = bones; this.t = 0; this.rest = false;
    scene.add(holder);
    holder.updateMatrixWorld(true);
    this.p = bones.map((b) => b.getWorldPosition(V()));
    // the far end, so the last bone has a direction
    const last = bones[bones.length - 1];
    const tipDir = bones.length > 1 ? this.p[bones.length - 1].clone().sub(this.p[bones.length - 2]).normalize() : new THREE.Vector3(0, 1, 0).applyQuaternion(last.getWorldQuaternion(new THREE.Quaternion()));
    this.p.push(this.p[bones.length - 1].clone().addScaledVector(tipDir, (bones.length > 1 ? 0.16 : 0.2) * size));
    this.dir0 = bones.map((b, i) => b.worldToLocal(this.p[i + 1].clone()).normalize());
    this.len = bones.map((b, i) => this.p[i].distanceTo(this.p[i + 1]));
    const h = 1 / 120;
    this.q = this.p.map((x, i) => x.clone().addScaledVector(vel.clone().add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).multiplyScalar(2.2 + i * 0.6)), -h));
    this.r = (bones.length > 1 ? 0.065 : 0.11) * size;
    this.acc = 0; this.landed = false;
  }
  get position() { return this.p[0]; }
  update(dt, fx, camera) {
    this.t += dt;
    if (this.rest) return;
    if (fx) this.keepIn(fx.world, camera);
    this.acc = Math.min(this.acc + dt, 0.05);
    const h = 1 / 120, P = this.p, Q = this.q, floor = GROUND + this.r;
    let speed = 0;
    while (this.acc >= h) {
      this.acc -= h;
      for (let i = 0; i < P.length; i++) {
        const p = P[i], q = Q[i];
        const vx = (p.x - q.x) * 0.996, vy = (p.y - q.y) * 0.996, vz = (p.z - q.z) * 0.996;
        q.copy(p);
        p.x += vx; p.y += vy - 9.8 * h * h; p.z += vz;
      }
      for (let it = 0; it < 5; it++) {
        for (let i = 0; i < this.len.length; i++) {
          const a = P[i], b = P[i + 1], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1e-6, k = (d - this.len[i]) / d * 0.5;
          a.x += dx * k; a.y += dy * k; a.z += dz * k; b.x -= dx * k; b.y -= dy * k; b.z -= dz * k;
        }
        // a joint does not fold flat
        for (let i = 0; i + 2 < P.length; i++) {
          const a = P[i], b = P[i + 2], min = (this.len[i] + this.len[i + 1]) * 0.45, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1e-6;
          if (d < min) { const k = (d - min) / d * 0.25; a.x += dx * k; a.y += dy * k; a.z += dz * k; b.x -= dx * k; b.y -= dy * k; b.z -= dz * k; }
        }
        for (let i = 0; i < P.length; i++) {
          const p = P[i], q = Q[i];
          if (p.y < floor) {
            if (it === 0 && q.y - p.y > 0.018 && !this.landed) { this.landed = true; fx?.land(p, (q.y - p.y) / h); }
            p.y = floor;
            q.x += (p.x - q.x) * 0.07; q.z += (p.z - q.z) * 0.07;
          }
        }
      }
      speed = 0;
      for (let i = 0; i < P.length; i++) speed = Math.max(speed, P[i].distanceTo(Q[i]) / h);
    }
    const from = V(), to = V(), qd = new THREE.Quaternion(), qp = new THREE.Quaternion(), qw = new THREE.Quaternion();
    const b0 = this.bones[0];
    b0.parent.updateWorldMatrix(true, false);
    b0.position.copy(b0.parent.worldToLocal(P[0].clone()));
    this.bones.forEach((bone, i) => {
      bone.updateWorldMatrix(true, false);
      bone.getWorldQuaternion(qw);
      from.copy(this.dir0[i]).applyQuaternion(qw).normalize();
      to.copy(P[i + 1]).sub(P[i]);
      if (to.lengthSq() < 1e-12) return;
      qd.setFromUnitVectors(from, to.normalize());
      bone.parent.getWorldQuaternion(qp);
      bone.quaternion.copy(qp.invert().multiply(qd.multiply(qw)));
    });
    if (fx && this.t < 1.5 && Math.random() < dt * 20) fx.drip(P[0]);
    if (this.t > 1.2 && (speed < 0.25 || this.t > 6)) { this.rest = true; fx?.pool(P[0], 0.34); }
  }
  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.traverse((o) => { if (o.isSkinnedMesh) { o.geometry.dispose(); o.material.dispose(); o.skeleton.dispose(); } });
  }
}

function clearOfLens(p, q, camera, min) {
  if (!camera) return false;
  const c = camera.position, dx = p.x - c.x, dy = p.y - c.y, dz = p.z - c.z, d = Math.hypot(dx, dy, dz);
  if (d >= min || d < 1e-6) return false;
  const k = (min - d) / d;
  p.x += dx * k; p.z += dz * k; p.y += dy * k * 0.3;
  if (q) { q.x += dx * k; q.z += dz * k; q.y += dy * k * 0.3; }
  return true;
}
const HOLD = ['head', 'headTop', 'neck', 'chest', 'hips', 'lArm', 'lFore', 'lHand', 'rArm', 'rFore', 'rHand', 'lUp', 'lLeg', 'lFoot', 'rUp', 'rLeg', 'rFoot'];

// The ends of the claws and the toes: a hand or foot bone ends at the wrist or the ankle, and the skin goes on for another 0.25-0.42 m.
// Read off the model's own skin once per body: the point farthest from the wrist or ankle, and two more spread as far from those as possible.
// Each is kept in the space of the bone that carries it, so it moves with the fingers.
const TIPS = new Map();
function measureTips(v) {
  const key = v.def.model;
  if (TIPS.has(key)) return TIPS.get(key);
  const out = [], q = V();
  for (const part of ['lHand', 'rHand', 'lFoot', 'rFoot']) {
    const joint = v.b[part], pts = [];
    if (!joint) continue;
    const own = new Set(); joint.traverse((o) => { if (o.isBone) own.add(o); });
    for (const mesh of v.meshes) {
      const { position: P, skinIndex: si, skinWeight: sw } = mesh.geometry.attributes, bones = mesh.skeleton.bones, inv = mesh.skeleton.boneInverses, at = bones.indexOf(joint);
      if (!si || at < 0) continue;
      const from = V().setFromMatrixPosition(inv[at].clone().invert());
      for (let i = 0; i < P.count; i++) {
        let sum = 0, top = -1, tw = 0;
        for (let j = 0; j < 4; j++) { const b = si.getComponent(i, j), w = sw.getComponent(i, j); if (own.has(bones[b])) { sum += w; if (w > tw) { tw = w; top = b; } } }
        if (sum > 0.5) { q.fromBufferAttribute(P, i).applyMatrix4(mesh.bindMatrix); pts.push({ d: q.distanceTo(from), x: q.x, y: q.y, z: q.z, bone: bones[top].name, inv: inv[top] }); }
      }
    }
    for (let n = 0; n < 3 && pts.length; n++) {
      const t = pts.reduce((a, b) => (b.d > a.d ? b : a));
      out.push({ part, bone: t.bone, local: V().set(t.x, t.y, t.z).applyMatrix4(t.inv) });
      for (const o of pts) o.d = Math.min(o.d, Math.hypot(o.x - t.x, o.y - t.y, o.z - t.z));
    }
  }
  TIPS.set(key, out);
  return out;
}

// How far every clip of a body reaches from its root, per direction (8 sectors, metres): measured once per body from the real poses.
// Placement only accepts a spot and a turn where all of that is clear of the walls (RJ 12-25: feet in the stone).
const REACH = new Map();
const sectors = () => Array.from({ length: 8 }, () => ({ x: 0, z: 0, d: 0 }));
function addReach(sec, x, z) { const i = (Math.round(Math.atan2(x, z) / (Math.PI / 4)) + 8) % 8, d = Math.hypot(x, z); if (d > sec[i].d) { sec[i].x = x; sec[i].z = z; sec[i].d = d; } }
function measureReach(v) {
  const key = v.def.model + '|' + v.size.toFixed(2);
  if (REACH.has(key)) return REACH.get(key);
  const t0 = performance.now();
  const out = { sleep: sectors(), walk: sectors() }, p = V();
  const run = (grp, name, a, b) => {
    const c = clips[name]; if (!c) return;
    const tr = v.actor.play(name, { fade: 0, speed: 1 });
    for (let i = 0; i <= 10; i++) {
      tr.t = c.duration * (a + (b - a) * i / 10); v.actor.update(1e-4); v.root.updateMatrixWorld(true);
      for (const k of HOLD) { const bn = v.b[k]; if (!bn) continue; bn.getWorldPosition(p); addReach(out[grp], p.x - v.root.position.x, p.z - v.root.position.z); }
      if (grp === 'sleep') for (const t of v.tips) { v.tipAt(t, p); addReach(out[grp], p.x - v.root.position.x, p.z - v.root.position.z); }
    }
  };
  run('sleep', 'getup_front', SLEEP.rest, SLEEP.look);
  for (const n of ['zombie_walk', 'creep', 'crawl', 'hook_right', 'getup_front']) run('walk', n, 0, 1);
  REACH.set(key, out); (globalThis.__reachMs ||= {})[key] = +(performance.now() - t0).toFixed(1); return out;
}
// the deepest any reach point of the shape is in the walls, with the body at (x, z) turned yaw
function depthAt(world, sec, x, z, yaw, r) {
  const c = Math.cos(yaw), s = Math.sin(yaw); let worst = 0;
  for (const q of sec) {
    if (!q.d) continue;
    world.push(x + q.x * c + q.z * s, z - q.x * s + q.z * c, r, nudge);
    const w = Math.hypot(nudge.x, nudge.z); if (w > worst) worst = w;
  }
  return worst;
}

// the figure that crosses far ahead, t seconds in: there is wall on both sides, so the light dies, it is there, it crosses, the light dies
// again and it is gone. x: metres to the right of the middle. dark: the light goes out now (a moment, the last of it a flicker)
// bright: how much more light the picture takes in while it is there, so it can be made out on a phone in a lit room
export const CROSS = { speed: 1.2, dark: 0.7, bright: 1.4 };
export function crossing(t) {
  const x = -0.95 + Math.max(0, t - 0.35) * CROSS.speed, end = 0.35 + 1.55 / CROSS.speed;   // at x = 0.6 the light goes
  return { x, seen: t > 0.25, dark: t < 0.05 ? 1 : t >= end ? 2 : 0, gone: t > end + 0.25 };
}

// seconds a creature stays out of sight after its cue (the door slams, the claws scrape): then it comes up out of the fog
// the places in front of you, [metres ahead, metres to the right]: core.js hands them out, so no two big ones stand in each other. -1: all taken, it waits behind
const STAND = { 0: [1.08, 0], 1: [1.6, -0.95], 2: [1.6, 0.95], '-1': [2.9, 0] };
const HIDE = { face: 0.45, 'door-l': 0.45, 'door-r': 0.45, 'side-l': 0.35, 'side-r': 0.35, ceiling: 0.06, low: 0.4, vent: 0.4, wall: 0.35, behind: 0.6, any: 0.3, dark: 0.1, sleep: 0.1 };
export class MonsterView {
  constructor(scene, mon, frame, fx) {
    this.id = mon.id; this.kind = mon.kind; this.def = KINDS[mon.kind];
    this.scene = scene; this.frame = frame; this.fx = fx;
    const gltf = loaded.get(this.def.model) || loaded.values().next().value;
    this.root = new THREE.Group();
    this.tilt = new THREE.Group();
    this.body = cloneSkinned(gltf.scene);
    this.tilt.add(this.body); this.root.add(this.tilt);
    this.materials = []; this.meshes = [];
    this.cuts = { c: Array.from({ length: WOUNDS }, () => new THREE.Vector4(0, 0, 0, 0)), n: Array.from({ length: WOUNDS }, () => new THREE.Vector4(1, 0, 0, 0)), i: 0 };
    this.body.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      o.castShadow = o.receiveShadow = true;
      o.material = o.material.clone();
      // wet and dark: it should shine where the light catches it
      if ('roughness' in o.material) { o.material.roughness = Math.min(o.material.roughness, 0.55); o.material.roughnessMap = null; }
      if ('metalness' in o.material) { o.material.metalness = 0.05; o.material.metalnessMap = null; }
      o.material.color?.multiplyScalar(0.82 * (this.def.tint ?? 1));
      rimLit(o.material, this.def.boss ? 1.6 : this.def.armoured ? 0.08 : this.def.tint ? 0.3 : 1, !!this.def.boss, this.def.look, this.cuts);
      o.material.transparent = true;   // always: the entrance fades the creature in out of the fog, and flipping this later would rebuild the shader
      this.materials.push(o.material);
      if (o.isSkinnedMesh) { sphereFor(o); o.geometry = o.geometry.clone(); this.meshes.push(o); }
    });
    this.b = {};
    const byName = {};
    this.body.traverse((o) => { if (o.isBone) byName[norm(o.name)] ??= o; });
    for (const [k, names] of Object.entries(BONES)) this.b[k] = names.map((n) => byName[n]).find(Boolean) || null;

    this.tips = measureTips(this).map((t) => ({ part: t.part, bone: byName[norm(t.bone)], local: t.local }));

    if (this.def.armoured) this.materials.forEach((m) => { m.roughness = 0.25; m.metalness = 0.45; m.map = null; m.emissiveMap = null; m.transmission = 0; m.envMapIntensity = 0; m.vertexColors = false; m.color.set(0x15171b); m.userData.armour = true; m.needsUpdate = true; });   // dark, wet, heavy plates: not glass
    this.root.updateMatrixWorld(true);
    const box = new THREE.Box3(), p = V();
    this.body.traverse((o) => { if (o.isBone) box.expandByPoint(o.getWorldPosition(p)); });
    const s = this.def.height / Math.max(0.001, box.max.y - box.min.y) * 0.97;
    this.body.scale.multiplyScalar(s);
    this.body.position.y -= box.min.y * s;
    this.size = this.def.height / 1.8;
    this.root.updateMatrixWorld(true);
    // whichever way the file was rigged, it faces +Z from here on: read off its own hips
    if (this.b.lUp && this.b.rUp) {
      const f = this.b.lUp.getWorldPosition(V()).sub(this.b.rUp.getWorldPosition(V())).cross(new THREE.Vector3(0, 1, 0));
      this.body.rotation.y -= Math.round(Math.atan2(f.x, f.z) / (Math.PI / 2)) * (Math.PI / 2);
      this.root.updateMatrixWorld(true);
    }
    // real motion capture drives the body, and physics takes whatever is hit (anim/ is shared by the arcade's games)
    this.actor = new Actor(THREE, this.root, clips, { groundY: GROUND, fists: 0.35 });
    this.track = null;
    this.reach = this.def.armoured ? null : measureReach(this);
    this.play('zombie_walk');
    this.actor.update(0.01);
    this.lastAt = null; this.speed = 0;

    this.cutBones = []; this.parts = []; this.stumps = [];
    this.lost = {}; this.dead = false; this.deadT = 0; this.rag = null;
    this.impulse = V(); this.clock = Math.random() * 10; this.turn = 0;
    this.pos = V();
    this.spawnAt = this.anchor(mon);
    this.root.visible = false;
    scene.add(this.root);
  }

  play(name, speed = 1, opts = {}) {
    if (this.track && this.track.clip.name === name && this.actor.playing === name && !opts.again) { this.track.speed = speed; return this.track; }
    this.track = this.actor.play(name, { fade: 0.28, speed, ...opts });
    return this.track;
  }

  // the spot a creature starts at, moved (never far) to one where the whole shape of its clips is clear of the walls
  anchor(mon) {
    const v = this.anchor0(mon);
    if (!this.reach || mon.from === 'face' || mon.from === 'dark') return v;
    const world = this.fx.world, { pos, fwd, right } = this.frame.at(0), r = 0.1 * this.size;
    if (mon.from === 'sleep') {
      const base = this.frame.at(Math.min(mon.ahead || 4.6, this.frame.room)).pos, sg = mon.lane < 0 ? -1 : 1, y0 = Math.atan2(-fwd.x, -fwd.z);
      let best = null;
      for (const l of [1.25, 1, 0.7, 0.4, 0, -0.4, -0.7]) for (const yo of [0.55, 0.3, 0]) {
        const x = base.x + right.x * sg * l, z = base.z + right.z * sg * l, d = depthAt(world, this.reach.sleep, x, z, y0 - sg * yo, r);
        const score = d * 10 + (1.25 - l) * 0.1 + (0.55 - yo) * 0.1;
        if (!best || score < best.score) best = { score, x, z, yo: sg * yo };
      }
      this.sleepYaw = best.yo; v.x = best.x; v.z = best.z; this.fitDepth = best.score;
      return v;
    }
    const lat = (v.x - pos.x) * right.x + (v.z - pos.z) * right.z, fw = (v.x - pos.x) * fwd.x + (v.z - pos.z) * fwd.z;
    let best = null;
    for (const f of [0, -0.4, 0.4, -0.8, 0.8]) for (const k of [1, 0.75, 0.5, 0.25, 0]) {
      const x = pos.x + fwd.x * (fw + f) + right.x * lat * k, z = pos.z + fwd.z * (fw + f) + right.z * lat * k;
      const d = depthAt(world, this.reach.walk, x, z, Math.atan2(pos.x - x, pos.z - z), r);
      const score = d * 10 + Math.abs(f) * 0.1 + (1 - k) * 0.2;
      if (!best || score < best.score) best = { score, x, z };
    }
    v.x = best.x; v.z = best.z; this.fitDepth = best.score;
    return v;
  }

  anchor0(mon) {
    const { pos, fwd, right } = this.frame.at(0);
    const at = (f, r) => pos.clone().addScaledVector(fwd, f).addScaledVector(right, r);
    switch (mon.from) {
      // they start inside the corridor: against the wall, under the ceiling, flat on the floor. never inside the stone
      case 'door-l': return this.inside(at(3.1, -1.05));
      case 'door-r': return this.inside(at(3.1, 1.05));
      case 'side-l': return this.inside(at(2.3, -1.05));
      case 'side-r': return this.inside(at(2.3, 1.05));
      case 'ceiling': return this.inside(at(2.6, mon.lane * 0.5)).setY(Math.max(0.25, 2.75 - this.def.height));
      case 'low': return this.inside(at(2.6, mon.lane * 0.6));
      case 'face': return at(0.92, 0);
      // it lies beyond the end of the creep, so it is in front of you the whole way
      case 'sleep': return this.frame.at(Math.min(mon.ahead || 4.6, this.frame.room)).pos.clone().addScaledVector(right, mon.lane * 1.25);
      default: return this.frame.at(Math.min(6.5, this.frame.room)).pos.clone().addScaledVector(right, mon.lane * 0.6);
    }
  }

  inside(v) {
    this.fx.world.push(v.x, v.z, 0.35 * this.size, nudge);
    v.x += nudge.x; v.z += nudge.z;
    return v;
  }

  // where a claw or toe end is right now (the bones' matrices must be fresh)
  tipAt(t, out) { return out.copy(t.local).applyMatrix4(t.bone.matrixWorld); }

  // after the take has posed it: move the whole body so no part is in a wall, then so no part is in the lens
  liftFloor(mon) {
    const p = V(); let low = 1e9;
    this.root.updateMatrixWorld(true);
    for (const k of HOLD) { const b = this.b[k]; if (!b || this.cutBones.includes(b)) continue; b.getWorldPosition(p); if (p.y < low) low = p.y; }
    this.standUp(low, mon);
  }

  // up out of the floor: no joint below it, and the feet stand on their soles (they reach 0.1-0.2 m below the ankle, so the toes were always
  // buried). The height of the soles is followed softly, or the body would hop at every step.
  // Not for one that lies asleep, and not for the one that stands face to face with you: its feet are out of the picture and its face belongs under the words
  standUp(low, mon) {
    const p = V(); let sole = 1e9;
    for (const t of this.tips) if (t.part.endsWith('Foot')) sole = Math.min(sole, this.tipAt(t, p).y);
    const want = mon && ['asleep', 'staring', 'opening'].includes(mon.state) ? 0 : Math.max(0, Math.min(0.3, 0.02 - sole));
    this.lift = this.lift === undefined ? want : this.lift + (want - this.lift) * (1 - Math.exp(-(this.dt || 0) * (mon?.from === 'face' ? 3 : 10)));
    this.rise = Math.max(this.lift, 0.03 - low, 0);
    this.root.position.y += this.rise;
  }

  keepClear(camera, mon) {
    const world = this.fx.world, p = V();
    // where nobody can see a change, do not pay for it: a sleeper at rest is settled once; far ones are checked every third frame (staggered); behind the lens, not at all
    this.fc = (this.fc || 0) + 1;
    const cx = camera.position.x - this.root.position.x, cz = camera.position.z - this.root.position.z, far = Math.hypot(cx, cz);
    if (mon && mon.state === 'asleep' && !this.lookK && this.fc > 25 && !this.def.armoured && this.kept) { this.root.position.x += this.kept.x; this.root.position.z += this.kept.z; this.liftFloor(mon); return; }   // walls and lens are settled; a twitch or the breathing can still dip a hand or foot into the floor
    if (far > 8 && this.kept && (this.fc + this.id) % 3) { this.root.position.x += this.kept.x; this.root.position.z += this.kept.z; this.root.position.y += this.rise || 0; return; }   // the last push still holds, or it would jump in and out of the wall
    const fwdx = -camera.matrixWorld.elements[8], fwdz = -camera.matrixWorld.elements[10];
    if (far > 2 && (-cx * fwdx - cz * fwdz) < -0.2 * far) { this.root.position.y += this.rise || 0; return; }   // behind the camera
    world.push(this.root.position.x, this.root.position.z, 2.4 * this.size, nudge);
    const x9 = this.root.position.x, z9 = this.root.position.z;
    const nearWall = !!(nudge.x || nudge.z);   // clear of every wall: the bone passes can be skipped
    for (let pass = 0; nearWall && pass < 6; pass++) {
      this.root.updateMatrixWorld(true);
      let x0 = 0, x1 = 0, z0 = 0, z1 = 0;
      for (const k of HOLD) {
        const b = this.b[k];
        if (!b || this.cutBones.includes(b)) continue;
        b.getWorldPosition(p);
        world.push(p.x, p.z, 0.14 * this.size, nudge);
        if (nudge.x < x0) x0 = nudge.x; if (nudge.x > x1) x1 = nudge.x;
        if (nudge.z < z0) z0 = nudge.z; if (nudge.z > z1) z1 = nudge.z;
      }
      for (const t of this.tips) {   // the claws and the toes: the skin itself, so hardly any margin
        this.tipAt(t, p);
        world.push(p.x, p.z, 0.03 * this.size, nudge);
        if (nudge.x < x0) x0 = nudge.x; if (nudge.x > x1) x1 = nudge.x;
        if (nudge.z < z0) z0 = nudge.z; if (nudge.z > z1) z1 = nudge.z;
      }
      if (!x0 && !x1 && !z0 && !z1) break;
      this.root.position.x += x0 + x1; this.root.position.z += z0 + z1;
    }
    // the lens: back off along the line from it, by however much the nearest hand or head is over the line
    const c = camera.position;
    let ax = this.root.position.x - c.x, az = this.root.position.z - c.z;
    let L = Math.hypot(ax, az);
    if (L < 0.05) { ax = -camera.matrixWorld.elements[8]; az = -camera.matrixWorld.elements[10]; L = Math.hypot(ax, az) || 1; }
    ax /= L; az /= L;
    const min = LENS + 0.1 * this.size;
    this.root.updateMatrixWorld(true);
    let back = 0, low = 1e9;
    for (const k of HOLD) {
      const b = this.b[k];
      if (!b || this.cutBones.includes(b)) continue;
      b.getWorldPosition(p);
      const depth = (p.x - c.x) * ax + (p.z - c.z) * az;
      if (min - depth > back) back = min - depth;
      if (p.y < low) low = p.y;
    }
    if (back > 0) { this.root.position.x += ax * back; this.root.position.z += az * back; this.root.updateMatrixWorld(true); }
    this.kept = { x: this.root.position.x - x9, z: this.root.position.z - z9 };
    // the floor: no joint below it (a lying sleeper's legs, a small one that sinks while it comes out); the heights were read in the lens loop
    this.standUp(low, mon);
  }

  // the same for one that has gone to physics: every point of it
  holdRagdoll(camera) {
    const a = this.actor, x = a.x, px = a.px, world = this.fx.world, p = V(), q = V();
    let moved = false;
    for (let i = 0; i < x.length; i += 3) {
      p.set(x[i], x[i + 1], x[i + 2]); q.set(px[i], px[i + 1], px[i + 2]);
      world.push(p.x, p.z, 0.26 * this.size, nudge);
      if (nudge.x || nudge.z) { p.x += nudge.x; p.z += nudge.z; q.x = p.x; q.z = p.z; moved = true; }
      if (p.y > 2.85) { p.y = 2.85; q.y = 2.85; moved = true; }
      const fl = 0.1 * this.size + (this.def.height < 1.2 ? 0.1 : 0); if (p.y < fl) { p.y = fl; q.y = fl; moved = true; }   // never through the floor: a body has thickness
      if (clearOfLens(p, q, camera, LENS)) moved = true;
      x[i] = p.x; x[i + 1] = p.y; x[i + 2] = p.z; px[i] = q.x; px[i + 1] = q.y; px[i + 2] = q.z;
    }
    if (moved) a._bonesFromPoints(a.ref);
  }

  place(mon, camera, dt, enc) {
    const { pos, fwd, right } = this.frame.at(0);
    let yaw = null, lean = 0, roll = 0, sink = 0;
    if (mon.state === 'asleep') {
      this.pos.copy(this.spawnAt);
      yaw = Math.atan2(-fwd.x, -fwd.z) - (this.sleepYaw ?? mon.lane * 0.55);
      if (this.def.armoured) { yaw = Math.atan2(camera.position.x - this.pos.x, camera.position.z - this.pos.z); lean = -0.5; }   // back to you, slumped forward
    } else if (mon.state === 'staring' || mon.state === 'opening') {
      this.pos.copy(this.spawnAt).addScaledVector(fwd, (this.size - 1) * 0.3 - 0.3 * (this.lurch || 0));
      lean = 0.16;
      if (mon.state === 'opening') { this.turn = Math.min(Math.PI, this.turn + dt * 2.4); this.pos.addScaledVector(fwd, this.turn * 0.22); }
    } else if (mon.state === 'leave') {
      this.turn = Math.min(Math.PI, this.turn + dt * 2.2);
      // away down the walk, round its corners, facing the way it goes
      const way = this.frame.at(Math.min(this.frame.room, 0.92 + (this.size - 1) * 0.3 + Math.max(0, mon.t - 0.9) * 2.6));
      this.pos.copy(way.pos);
      const back = Math.atan2(this.pos.x - camera.position.x, this.pos.z - camera.position.z), d = Math.atan2(way.fwd.x, way.fwd.z) - back;
      yaw = back - Math.PI + this.turn + Math.atan2(Math.sin(d), Math.cos(d)) * this.turn / Math.PI;
    } else {
      const to = STAND[mon.slot ?? 0], G = (this.stand ||= [...to]), gk = 1 - Math.exp(-dt * 4);
      G[0] += (to[0] - G[0]) * gk; G[1] += (to[1] - G[1]) * gk;   // one that waited walks up to the place that came free
      const goal = pos.clone().addScaledVector(fwd, G[0]).addScaledVector(right, G[1]);
      // one that was asleep, or flat on the floor, has to get up before it can come at you
      const u = mon.from === 'sleep' || mon.from === 'low' ? Math.max(0, (mon.u - 0.42) / 0.58) : mon.u, e = u * u * (1.6 - 0.6 * u);
      if (mon.from === 'dark' && this.frame.room > 2.5) {
        const d = Math.min(10, this.frame.room) * (1 - e) + G[0] * e;
        this.pos.copy(this.frame.at(d).pos).addScaledVector(right, mon.lane * 0.6 * (1 - e) + G[1] * e);
      } else if (mon.from === 'sleep' || mon.from === 'face') {
        this.startAt ||= this.root.position.clone();
        this.pos.lerpVectors(this.startAt, goal, e);
      } else this.pos.lerpVectors(this.spawnAt, goal, e);
      if (!['dark', 'face', 'sleep'].includes(mon.from) && mon.t < 0.38 && u < 0.25) {
        const k = 1 - Math.pow(1 - mon.t / 0.38, 3);
        const out = this.spawnAt.clone().lerp(goal, 0.34); out.y = 0;
        this.pos.lerpVectors(this.spawnAt, out, k);
      }
      if (mon.slot > 0 && !['dark', 'face', 'sleep'].includes(mon.from)) {   // one with a place at the side gets over to that side first, clear of whoever stands in the middle
        const side = (v) => (v.x - pos.x) * right.x + (v.z - pos.z) * right.z, k = Math.max(e, THREE.MathUtils.smoothstep(mon.t - (mon.from === 'ceiling' ? 0.85 : 0), 0, 0.9));
        this.pos.addScaledVector(right, side(this.spawnAt) * (1 - k) + G[1] * k - side(this.pos));
      }
      if (mon.from === 'ceiling') this.pos.y = 0;   // down is down: the place it starts at is up there, and the walk would take it back up
      if (mon.from === 'ceiling' && !this.entered) {   // the legs hang down out of the ceiling (the body is above it), then it drops; from the very first frame, not on the floor
        const e = this.entT || 0, drop = Math.max(0, Math.min(1, (e - 0.6) / 0.22));
        this.pos.copy(this.spawnAt); this.pos.y = (2.75 - 0.8) * (1 - drop * drop);
      }
      if (mon.state === 'strike') { this.pos.addScaledVector(fwd, -0.3 * Math.min(1, mon.t / 0.9)); lean = mon.crawling ? 0 : 0.12; }
    }
    if (this.held && this.lurch) this.pos.lerp(camera.position.clone().setY(this.pos.y), 0.22 * this.lurch);
    if (this.entering > 0) this.pos.addScaledVector(fwd, this.entering * 1.6);   // coming in from deeper in the fog
    this.root.position.copy(this.pos);
    const face = Math.atan2(camera.position.x - this.pos.x, camera.position.z - this.pos.z);
    this.root.rotation.y = yaw ?? face + this.turn;
    if (this.def.blind) {   // wounds that add up: a limp, then a knee
      const st = this.steps || 0;
      if (st >= 2) roll += 0.1 * Math.sin(this.clock * 3.1);
      if (st >= 3) { sink -= 0.22; lean += 0.2; }
      if (this.band) this.tilt.rotation.z += 0;
    }
    const k = Math.min(1, dt * 7);
    this.tilt.rotation.x += (lean - this.tilt.rotation.x) * k;
    this.tilt.rotation.z += (roll - this.tilt.rotation.z) * k;
    this.tilt.position.y += (sink - this.tilt.position.y) * k;
  }

  // what makes Type Z and the Blind One read at first sight
  character(mon, dt) {
    const d = this.def; if (!d.armoured && !d.blind) return;
    const head = this.b.head; if (!head) return;
    if (!this.extra) {
      this.extra = new THREE.Group(); this.root.add(this.extra);
      if (d.armoured) {   // the neck: a bare red strip between the plates
        this.neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.06, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xff2418, side: THREE.DoubleSide, fog: false }));
        this.extra.add(this.neck);
        // breath steam off its head while it sleeps
        const n = 12; this.steamP = new Float32Array(n * 3); this.steamT = Array.from({ length: n }, (_, i) => i / n);
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.steamP, 3));
        this.steam = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xbfc8d4, size: 0.16, transparent: true, opacity: 0.0, depthWrite: false, fog: false }));
        this.steam.frustumCulled = false; this.extra.add(this.steam);
      } else {   // eyes covered: a band of old cloth, tight over the eyes
        this.band = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.11, 16, 1, true), new THREE.MeshLambertMaterial({ color: 0x5a5040, side: THREE.DoubleSide }));
        this.extra.add(this.band);
      }
    }
    const p = V(); head.getWorldPosition(p); this.root.worldToLocal(p);
    const k = this.size, m = d.armoured ? this.neck : this.band;
    m.position.set(p.x, p.y + (d.armoured ? -0.11 : 0.02) * k, p.z); m.scale.setScalar(k);
    if (d.armoured) {
      if (this.steam) {
        this.steam.material.opacity = mon.state === 'asleep' ? 0.38 : 0;
        const hp = p.clone();
        for (let i = 0; i < this.steamT.length; i++) {
          this.steamT[i] = (this.steamT[i] + dt * 0.4) % 1; const u = this.steamT[i];
          this.steamP[i * 3] = hp.x + Math.sin(i * 2.1 + this.clock) * 0.05 * k; this.steamP[i * 3 + 1] = hp.y + (0.05 + u * 0.45) * k; this.steamP[i * 3 + 2] = hp.z + Math.cos(i * 1.7) * 0.05 * k + u * 0.2 * k;
        }
        this.steam.geometry.attributes.position.needsUpdate = true;
      }
      this.neck.material.color.setRGB(0.55 + 0.45 * Math.sin(this.clock * 5), 0.05, 0.03);
      const asleep = mon.state === 'asleep';   // asleep in the dark it would be lost: a dim cold light on the plates and a bare neck
      this.materials.forEach((q) => { if (q.emissive) q.emissive.setRGB(asleep ? 0.02 : 0, asleep ? 0.025 : 0, asleep ? 0.04 : 0); });
    } else {
      // it listens with its ear to you, it shows its back when it is safe to cut; wounds add up: redder, a limp, a knee
      const want = mon.bphase === 'exposed' ? Math.PI : mon.bphase === 'listen' ? 1.15 : 0;
      this.turn += (want - this.turn) * Math.min(1, dt * 3.2);
      const hp = mon.hp ?? 18; this.steps = (hp <= 12) + (hp <= 7) + (hp <= 3);
      if (this.entered) this.materials.forEach((q) => { if (q.color && q.userData.c0) q.color.copy(q.userData.c0).lerp(RED, 0.2 * this.steps); });
    }
  }

  update(mon, camera, dt, enc) {
    for (const p of this.parts) p.update(dt, this.fx, camera);
    if (this.rag) {
      this.actor.update(dt);
      this.holdRagdoll(camera);
      for (const bone of this.cutBones) bone.scale.setScalar(0.001);
      this.deadT += dt; return;
    }
    if (!mon) { this.gone = !this.dead && !this.parts.length; if (this.dead) this.deadT += dt; return; }
    if (mon.state === 'pending') { this.root.visible = false; return; }
    if (mon.state === 'dead') {
      if (!this.dead) { this.dead = true; if (mon.vanish) this.root.visible = false; else this.fall(); }
      return;
    }
    // the entrance: never plain sight out of nowhere. the body stays SOLID and black (no see-through ghost); it is hidden a moment after its cue,
    // comes in from deeper in the fog as a dark shape, and the light comes up on it. 'face' (the lights go out first) stands there at once.
    if (!this.entered) {
      this.entT = (this.entT || 0) + dt;
      const hide = HIDE[mon.from] ?? 0.3, lit = mon.from === 'face' ? 1 : Math.max(0, Math.min(1, (this.entT - hide - 0.15) / 0.6));
      this.vis = this.entT > hide ? Math.max(0.03, lit * lit * (3 - 2 * lit)) : 0;   // how much of it can be told from the dark: what the frame test reads
      this.alpha = 1; if (lit >= 1) { this.entered = true; this.vis = 1; }
      this.materials.forEach((m) => { m.opacity = 1; if (m.color) { m.userData.c0 ??= m.color.clone(); m.color.copy(m.userData.c0).multiplyScalar(this.entered ? 1 : 0.04 + 0.96 * lit * lit); } });
      this.entering = Math.max(0, 1 - Math.min(1, this.entT / ((HIDE[mon.from] ?? 0.3) + 0.9)));
    } else this.entering = 0;
    this.root.visible = this.entered || this.entT > (HIDE[mon.from] ?? 0.3);
    this.clock += dt;
    this.character(mon, dt);
    this.place(mon, camera, dt, enc);
    // how fast it is really crossing the floor, so the feet keep up with it
    if (this.lastAt && dt > 1e-4) {
      const v = Math.hypot(this.root.position.x - this.lastAt.x, this.root.position.z - this.lastAt.z) / dt;
      if (v < 12) this.speed += (v - this.speed) * Math.min(1, dt * 5);
    }
    (this.lastAt ||= V()).copy(this.root.position);
    this.perform(mon, dt, enc);
    if ((this.held || mon.lit) && this.track) this.track.speed = 0.04;
    this.actor.update(dt);
    this.pose(mon, camera, enc);
    this.dt = dt;
    this.keepClear(camera, mon);
    for (const bone of this.cutBones) bone.scale.setScalar(0.001);
  }

  // which take it is acting out right now
  perform(mon, dt, enc) {
    const s = mon.state, lie = clips.getup_front;
    const pace = (name, lo, hi) => Math.min(hi, Math.max(lo, this.speed / Math.max(0.2, clips[name].speed * this.actor.size)));
    if (s === 'asleep' && this.def.armoured) { this.play('creep', 0.04, { fade: 0 }); return; }   // Type Z sleeps standing, slumped forward, back to you
    if (s === 'asleep') {
      // asleep it lies where it dropped. as its head turns it pushes itself up onto its arms, and sinks back after
      const look = enc ? (enc.look === 'looking' ? 1 : enc.look === 'turning' ? enc.t / 0.95 : 0) : 0;
      this.lookK = (this.lookK || 0) + (look - (this.lookK || 0)) * Math.min(1, dt * (look ? 3.2 : 1.4));
      const tr = this.play('getup_front', 0, { fade: 0 });   // lying from the first frame: it never sinks down out of a walk
      tr.t = lie.duration * SLEEP.rest + (SLEEP.look - SLEEP.rest) * lie.duration * this.lookK * this.lookK * (3 - 2 * this.lookK);
      if ((this.twitch = (this.twitch ?? 1.5) - dt) <= 0) {
        this.twitch = 1.6 + Math.random() * 2.6;
        const part = ['leg_l', 'leg_r', 'shoulder_l', 'shoulder_r', 'head'][Math.random() * 5 | 0];
        this.actor.hit({ part, dir: { x: Math.random() - 0.5, y: 0.7, z: Math.random() - 0.5 }, power: 0.16 + Math.random() * 0.14 });
      }
      return;
    }
    if (mon.from === 'low' && !this.up) {
      this.up = this.play('getup_front', 2.3, { again: true, fade: 0 });
      return;
    }
    if (mon.from === 'sleep' && !this.up && !this.def.armoured) {
      // it wakes: the rest of the same take, fast
      this.up = this.play('getup_front', 2.5, { again: true, from: lie.duration * SLEEP.rest + (SLEEP.look - SLEEP.rest) * lie.duration * (this.lookK || 0) });
      return;
    }
    if (this.up && this.up.t < lie.duration * SLEEP.up && mon.u < 0.55) return;
    if (this.def.small && (s === 'coming' || s === 'strike')) {
      // the little one comes on all fours, far too fast
      this.play('crawl', s === 'strike' ? 3.2 : pace('crawl', 1.6, 3.6));
      return;
    }
    if (s === 'strike') {
      if (mon.crawling) this.play('crawl', 2);
      else if (this.track?.clip.name !== 'hook_right') this.play('hook_right', 1, { hitIn: 1.05, fade: 0.16 });
    } else if (s === 'staring') this.play('creep', 0.04, { fade: 0 });
    else if (s === 'opening') this.play('creep', 0.22);
    else if (s === 'leave') this.play('zombie_walk', pace('zombie_walk', 0.6, 2.4));
    else if (mon.crawling) this.play('crawl', pace('crawl', 0.7, 2.6));
    else {
      const name = mon.u > 0.72 ? 'limp' : mon.hp < mon.maxHp ? 'wounded_walk' : 'zombie_walk';
      const lurch = 0.8 + 0.55 * Math.pow(Math.max(0, Math.sin(this.clock * 2.1)), 3);
      this.play(name, pace(name, 0.55, 2.4) * lurch);
    }
  }

  pose(mon, camera, enc) {
    const h = this.b.head;
    if (!h || this.lost.head || this.actor.physics) return;
    const t = this.clock, jerk = Math.pow(Math.max(0, Math.sin(t * 2.3 + this.id)), 14);
    if (mon.state === 'asleep' && this.def.armoured) {
      h.rotateX(0.7);   // head hanging; the neck strip shows
    } else if (mon.state === 'asleep') {
      h.rotateY(-mon.lane * 0.7 * this.lookK);
    } else if (mon.state === 'staring') {
      h.rotateZ(Math.sin(t * 0.7) * 0.35 + jerk * 0.5); h.rotateX(0.12 + jerk * 0.2);
    } else {
      h.rotateZ(0.42 * Math.sin(t * 1.3 + this.id) + jerk * 0.7);
      h.rotateX(0.18);
    }
    // it breathes: slow while it sleeps, hard when it has you
    const chest = this.b.chest;
    if (chest) chest.scale.setScalar(1 + Math.sin(t * (mon.state === 'asleep' ? 1.3 : 2.8)) * (mon.state === 'asleep' ? 0.035 : 0.022));
  }

  // a blow that does not put it down still moves it
  flinch(zones, dir) {
    if (this.dead || this.rag || !this.root.visible) return;
    this.actor.hit({ part: PART[zones[0]] || 'body', dir: { x: dir.x, y: 0, z: dir.z || 0.01 }, power: 0.85 });
  }

  fall(zones = []) {
    this.dead = true; this.deadT = 0;
    this.rag = this.actor;
    const d = this.impulse.lengthSq() ? this.impulse : new THREE.Vector3(0, 0, -1);
    this.actor.onSettle = (a) => this.fx?.pool(a.point('hips'), 1.15);
    let thump = false;
    const up = this.actor.update.bind(this.actor);
    this.actor.update = (dt) => {
      up(dt);
      if (!thump && this.actor.point('chest').y < GROUND + 0.3) { thump = true; this.fx?.land(this.actor.point('chest'), 5); }
    };
    // it falls where there is room: the way the shot sends it if that is clear, else the turn with the most room, and the body is moved off a near wall first (at most 0.5 m)
    const w = this.fx.world, L = (this.def.height || this.def.length || 1.5) * 0.9, rr = 0.17 * this.size, ang0 = Math.atan2(d.x, d.z || 0.01), mag = Math.max(0.3, Math.hypot(d.x, d.z));
    this.root.updateMatrixWorld(true);
    w.push(this.root.position.x, this.root.position.z, L * 0.55, nudge);
    const sx = Math.max(-0.5, Math.min(0.5, nudge.x)), sz = Math.max(-0.5, Math.min(0.5, nudge.z));
    if (sx || sz) { this.root.position.x += sx; this.root.position.z += sz; this.root.updateMatrixWorld(true); }
    let bd = null;
    for (const da of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, Math.PI]) {
      const a = ang0 + da, ex = this.root.position.x + Math.sin(a) * L, ez = this.root.position.z + Math.cos(a) * L;
      let dep = 0; for (const f of [0.4, 0.7, 1]) { w.push(this.root.position.x + (ex - this.root.position.x) * f, this.root.position.z + (ez - this.root.position.z) * f, rr, nudge); dep = Math.max(dep, Math.hypot(nudge.x, nudge.z)); }
      const score = dep * 10 + Math.abs(da) * 0.05;
      if (!bd || score < bd.score) bd = { score, a };
    }
    this.actor.knockout({ part: PART[this.killZone] || 'body', dir: { x: Math.sin(bd.a) * mag, y: 0, z: Math.cos(bd.a) * mag }, power: 0.85, tone: 0.35 });
  }

  // Cut `zone` off at the joint nearest `at` (a world position). Returns where the wound is.
  sever(zone, at, push) {
    if (this.lost[zone]) return null;
    let best = null, bd = 1e9;
    for (const key of JOINTS[zone] || []) {
      const bone = this.b[key];
      if (!bone || this.cutBones.includes(bone)) continue;
      const d = bone.getWorldPosition(V()).distanceTo(at || bone.getWorldPosition(V()));
      if (d < bd) { bd = d; best = bone; }
    }
    if (!best) return null;
    this.lost[zone] = true;
    this.root.updateMatrixWorld(true);
    const joint = best.getWorldPosition(V());
    const gone = new Set();
    best.traverse((o) => { if (o.isBone) gone.add(o); });
    const key = Object.keys(this.b).find((k) => this.b[k] === best);
    let piece = null;
    for (const mesh of this.meshes) {
      const geo = mesh.geometry, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, idx = geo.index;
      if (!si || !idx) continue;
      const bones = mesh.skeleton.bones, off = new Uint8Array(geo.attributes.position.count);
      // straight over the typed arrays: getComponent per vertex per influence was most of the 50 ms a cut cost
      const goneIdx = new Uint8Array(bones.length); for (let b = 0; b < bones.length; b++) goneIdx[b] = gone.has(bones[b]) ? 1 : 0;
      const flat = (a) => (a.isInterleavedBufferAttribute ? Float32Array.from({ length: a.count * 4 }, (_, k) => a.getComponent((k / 4) | 0, k % 4)) : a.array);
      const sia = flat(si), swa = flat(sw), wscale = sw.isInterleavedBufferAttribute || !sw.normalized ? 1 : 1 / (swa instanceof Uint8Array ? 255 : swa instanceof Uint16Array ? 65535 : 1);
      for (let i = 0, n = off.length; i < n; i++) {
        let w = 0;
        for (let j = 0; j < 4; j++) if (goneIdx[sia[i * 4 + j]]) w += swa[i * 4 + j] * wscale;
        off[i] = w > 0.5 ? 1 : 0;
      }
      const keep = [], take = [], src = idx.array;
      for (let i = 0; i < idx.count; i += 3) {
        const n = off[src[i]] + off[src[i + 1]] + off[src[i + 2]];
        (n >= 2 ? take : keep).push(src[i], src[i + 1], src[i + 2]);
      }
      if (!take.length) continue;
      if (!piece) {
        const clone = cloneSkinned(this.body);
        piece = { holder: new THREE.Group(), clone, meshes: [] };
        this.tilt.matrixWorld.decompose(piece.holder.position, piece.holder.quaternion, piece.holder.scale);
        piece.holder.add(clone);
        clone.traverse((o) => { if (o.isSkinnedMesh) { piece.meshes.push(o); o.visible = false; o.frustumCulled = false; sphereFor(o); } });
      }
      const m2 = piece.meshes[this.meshes.indexOf(mesh)];
      if (!m2) continue;
      // only this part's triangles, hanging on this part's bones alone
      const g2 = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(geo.attributes)) if (name !== 'skinIndex' && name !== 'skinWeight') g2.setAttribute(name, a.clone());
      const root = bones.indexOf(best), top1 = sw.normalized ? Math.round(1 / wscale1(sw)) : 1,
        ni = new si.array.constructor(si.count * 4), nw = new sw.array.constructor(si.count * 4);   // the same kinds of numbers as the whole body: other ones make the card build a program anew at the first draw (0.3 s)
      for (let i = 0, n = si.count; i < n; i++) {
        let sum = 0;
        for (let j = 0; j < 4; j++) {
          const b = sia[i * 4 + j], w = swa[i * 4 + j] * wscale;
          ni[i * 4 + j] = goneIdx[b] ? b : root; nw[i * 4 + j] = Math.round(w * top1 * 1e6) / 1e6; sum += w;
        }
        if (!sum) { ni[i * 4] = root; nw[i * 4] = top1; }
      }
      g2.setAttribute('skinIndex', new THREE.BufferAttribute(ni, 4, si.normalized));
      g2.setAttribute('skinWeight', new THREE.BufferAttribute(nw, 4, sw.normalized));
      g2.setIndex(take);
      m2.geometry = g2;
      m2.material = mesh.material.clone(); m2.material.userData = {}; rimLit(m2.material, this.def.boss ? 1.6 : 1, !!this.def.boss, this.def.look, this.cuts); m2.material.side = THREE.DoubleSide;
      m2.visible = true; m2.castShadow = mesh.castShadow;
      geo.setIndex(keep);
    }
    if (piece) {
      let top = null;
      const names = BONES[key];
      const find = (k) => { let out = null; piece.clone.traverse((o) => { if (!out && o.isBone && BONES[k].includes(norm(o.name))) out = o; }); return out; };
      const chain = (TRAIL[key] || [key]).map(find).filter(Boolean);
      top = chain[0];
      if (top) {
        piece.holder.updateMatrixWorld(true);
        const to = top.getWorldPosition(V());
        const back = chain[1] ? to.clone().sub(chain[1].getWorldPosition(V())) : new THREE.Vector3(0, -1, 0);
        const end = cap((zone === 'head' ? 0.065 : /Leg/.test(zone) ? 0.08 : 0.055) * this.size, back);
        this.scene.add(end);
        end.position.copy(top.getWorldPosition(V()));
        end.updateMatrixWorld(true);
        top.attach(end);
        const vel = (push || V()).clone().multiplyScalar(2.4);
        vel.y += zone === 'head' ? 2.6 : 1.4;
        this.parts.push(new Part(this.scene, piece.holder, chain, this.size, vel));
      }
    }
    const parent = best.parent;
    const stump = cap((zone === 'head' ? 0.07 : /Leg/.test(zone) ? 0.085 : 0.058) * this.size,
      zone === 'head' ? new THREE.Vector3(0, 1, 0) : joint.clone().sub(parent.getWorldPosition(V())));
    this.scene.add(stump);
    stump.position.copy(joint);
    stump.updateMatrixWorld(true);
    parent.attach(stump);
    this.stumps.push(stump);
    this.lastStump = { stump, from: parent, up: zone === 'head' };
    this.cutBones.push(best);
    best.scale.setScalar(0.001);
    // the first cut of a kind is the first time anything draws the loose piece and the caps: that used to freeze the frame for
    // a second. build their shaders in the background and show them the moment they are ready
    if (compiler && !coldKinds.has(this.kind)) {
      coldKinds.add(this.kind);
      const fresh = [stump, piece?.holder].filter(Boolean);
      const done = compiler(fresh);
      for (const o of fresh) o.visible = false;
      done.then(() => { for (const o of fresh) o.visible = true; });
    }
    return joint;
  }

  // where the newest stump is and which way it points, for as long as this body exists
  wound() {
    const { stump, from, up } = this.lastStump;
    return () => {
      if (!this.root.parent || !this.root.visible) return null;
      stump.updateWorldMatrix(true, false);
      const p = stump.getWorldPosition(V()), d = p.clone().sub(from.getWorldPosition(V()));
      if (d.lengthSq() < 1e-8) d.set(0, 1, 0);
      d.normalize();
      d.y += up ? 0.9 : 0.55;
      return { p, d: d.normalize() };
    };
  }

  // the cut itself, open on the skin: a slab through the body, along the blade and away from the eye, kept in the resting pose of the bone it is on
  scar(at, dir, eye) {
    const sk = this.meshes[0]?.skeleton;
    if (!sk) return;
    let best = -1, bd = 1e9; const p = V();
    for (const k of ['chest', 'hips', 'neck', 'head', 'lArm', 'lFore', 'rArm', 'rFore', 'lUp', 'lLeg', 'rUp', 'rLeg']) {
      const i = sk.bones.indexOf(this.b[k]); if (i < 0) continue;
      const d = this.b[k].getWorldPosition(p).distanceToSquared(at); if (d < bd) { bd = d; best = i; }
    }
    if (best < 0) return;
    const m = new THREE.Matrix4().multiplyMatrices(sk.bones[best].matrixWorld, sk.boneInverses[best]).invert();
    const c = at.clone().applyMatrix4(m), see = at.clone().sub(eye).normalize();
    const n = dir.clone().cross(see).normalize(), r = 0.27 * this.size;
    const nr = at.clone().addScaledVector(n, r).applyMatrix4(m).sub(c), i = this.cuts.i++ % WOUNDS;
    this.cuts.c[i].set(c.x, c.y, c.z, nr.length()); nr.normalize(); this.cuts.n[i].set(nr.x, nr.y, nr.z, 0);
  }

  // a cut that took nothing off still bleeds, from the place the blade went in
  gash(at, out) {
    const bone = this.b.chest || this.b.hips;
    bone.updateWorldMatrix(true, false);
    const local = bone.worldToLocal(at.clone());
    const d = out.clone().normalize();
    return () => {
      if (!this.root.parent || !this.root.visible) return null;
      bone.updateWorldMatrix(true, false);
      return { p: bone.localToWorld(local.clone()), d };
    };
  }

  // the capsules a blade can cross, projected to the screen
  targets(out, camera, W, H) {
    if (this.dead || !this.root.visible) return out;
    this.root.updateMatrixWorld(true);
    const a = V(), b = V(), f = H / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    for (const [zone, k1, k2, r] of CAPS) {
      const b1 = this.b[k1], b2 = this.b[k2] || b1;
      if (!b1 || this.lost[zone]) continue;
      b1.getWorldPosition(a); b2.getWorldPosition(b);
      if (zone === 'head' && b2 === b1) b.y += 0.18 * this.size;
      const z = (a.distanceTo(camera.position) + b.distanceTo(camera.position)) / 2;
      const pa = a.clone().project(camera), pb = b.clone().project(camera);
      if (pa.z > 1 || pb.z > 1) continue;
      out.push({ id: this.id, zone, z, a: [(pa.x + 1) / 2 * W, (1 - pa.y) / 2 * H], b: [(pb.x + 1) / 2 * W, (1 - pb.y) / 2 * H], r: r * this.size * f / Math.max(0.3, z), wa: a.clone(), wb: b.clone() });
    }
    return out;
  }

  dispose() {
    this.scene.remove(this.root);
    this.materials.forEach((m) => m.dispose());
    this.meshes.forEach((m) => m.geometry.dispose());
    this.parts.forEach((p) => p.dispose());
    this.parts = [];
  }
}

// where in the get-up take it sleeps, how far it rises to look, and when it is on its feet (fractions of the take)
const SLEEP = { rest: 0, look: 0.3, up: 0.8 };
const PART = { head: 'head', torso: 'body', lArm: 'shoulder_l', rArm: 'shoulder_r', lLeg: 'leg_l', rLeg: 'leg_r' };
