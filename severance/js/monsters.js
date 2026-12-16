// The things. Rigged Meshy bodies that walk at you, come apart where they are cut, and fall as ragdolls.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { KINDS } from './floors.js';
import { loadClips, clipUrl, Actor } from '../../anim/anim.js';

// Until the Giger creatures are made (POLISH.md), the four bodies wear the walls: the Meshy bone-and-cable texture wrapped
// over them in their bind pose, black and oiled, with the face kept in shadow.
let hide = null;
export function setHide(texture) { hide = texture; }
const uniformsFor = new Map();
function measure(mesh) {
  // which way is up in this mesh's own units, from where its head skin and its foot skin are
  const geo = mesh.geometry, p = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, bones = mesh.skeleton.bones;
  const head = V(), feet = V(), v = V(); let nh = 0, nf = 0;
  for (let i = 0; i < p.count; i++) {
    let best = 0;
    for (let j = 1; j < 4; j++) if (sw.getComponent(i, j) > sw.getComponent(i, best)) best = j;
    const n = norm(bones[si.getComponent(i, best)].name);
    if (/^head/.test(n)) { head.add(v.fromBufferAttribute(p, i)); nh++; }
    else if (/foot|toe/.test(n)) { feet.add(v.fromBufferAttribute(p, i)); nf++; }
  }
  const up = head.divideScalar(nh || 1).sub(feet.divideScalar(nf || 1));
  const a = [Math.abs(up.x), Math.abs(up.y), Math.abs(up.z)], k = a.indexOf(Math.max(...a)), axis = V();
  axis.setComponent(k, Math.sign(up.getComponent(k)) || 1);
  let lo = 1e9, hi = -1e9;
  for (let i = 0; i < p.count; i++) { const d = v.fromBufferAttribute(p, i).dot(axis); if (d < lo) lo = d; if (d > hi) hi = d; }
  return { uUp: { value: axis }, uLow: { value: lo }, uTall: { value: Math.max(1e-6, hi - lo) }, uHide: { value: hide } };
}
function wear(mat, U) {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = 'varying vec3 vBindP; varying vec3 vBindN;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vBindP = position; vBindN = normal;`);
    let f = 'varying vec3 vBindP; varying vec3 vBindN; uniform sampler2D uHide; uniform vec3 uUp; uniform float uLow; uniform float uTall;\n' + shader.fragmentShader;
    f = f.replace('#include <map_fragment>', `#include <map_fragment>
      vec3 hp = vBindP / uTall * 2.6;
      vec3 hw = pow(abs(normalize(vBindN)), vec3(4.0)); hw /= hw.x + hw.y + hw.z;
      vec3 bone = texture2D(uHide, hp.yz).rgb * hw.x + texture2D(uHide, hp.xz).rgb * hw.y + texture2D(uHide, hp.xy).rgb * hw.z;
      float bl = dot(bone, vec3(0.3, 0.59, 0.11));
      float own = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
      vec3 chitin = mix(vec3(0.010, 0.011, 0.013), vec3(0.105, 0.09, 0.07), pow(clamp(bl * 1.7, 0.0, 1.0), 1.7)) * (0.5 + 1.3 * sqrt(own));
      diffuseColor.rgb = mix(chitin, diffuseColor.rgb * vec3(0.55, 0.1, 0.08), 0.16);
      float high = (dot(vBindP, uUp) - uLow) / uTall;
      diffuseColor.rgb *= mix(1.0, 0.3, smoothstep(0.855, 0.9, high));`);
    f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(0.48, 0.27, clamp(bl * 2.0, 0.0, 1.0));`);
    shader.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => 'hide';
  return mat;
}

// where the soles and the fallen rest: the top of the floor ribs
const GROUND = 0.03;
let clips = null;

export const MODELS = {
  flayed: 'models/flayed.glb',
  bloated: 'models/bloated.glb',
  hollow: 'models/hollow.glb',
  gaunt: 'models/gaunt.glb',
};

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const loaded = new Map();

// Loads every body that exists. A kind whose file is not there yet wears the first one that is.
export async function ready() {
  const all = loadClips(clipUrl('horror'), clipUrl('fight'), clipUrl('move'));
  await Promise.all(Object.entries(MODELS).map(async ([k, url]) => {
    try { loaded.set(k, await loader.loadAsync(url)); } catch (e) { console.info('no body for', k, 'yet'); }
  }));
  clips = await all;
  if (!loaded.size) throw new Error('no monster models could be loaded');
}

const V = () => new THREE.Vector3();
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

let meatMat = null;
function meat() {
  if (meatMat) return meatMat;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#3d0103'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 420; i++) {
    g.fillStyle = ['#7a0509', '#560205', '#9b1a14', '#240001', '#b86b4a'][Math.random() * (i < 30 ? 5 : 4) | 0];
    g.beginPath(); g.ellipse(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 9, 1 + Math.random() * 4, Math.random() * 3, 0, 7); g.fill();
  }
  g.fillStyle = '#cfc3a6'; g.beginPath(); g.arc(64, 64, 17, 0, 7); g.fill();
  g.fillStyle = '#4a0a06'; g.beginPath(); g.arc(64, 64, 8, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  meatMat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.22, metalness: 0.1, side: THREE.DoubleSide, emissive: 0x160000 });
  return meatMat;
}
// a lumpy disc of muscle with bone in the middle, to close a cut
function cap(radius) {
  const geo = new THREE.SphereGeometry(radius, 18, 8);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.82 + Math.random() * 0.36;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * 0.42 * k, p.getZ(i) * k);
  }
  geo.computeVertexNormals();
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / radius * 0.45 + 0.5, p.getZ(i) / radius * 0.45 + 0.5);
  return new THREE.Mesh(geo, meat());
}

// ---- a piece that has come off: its own skin and bones, loose. A verlet point on each joint, so an arm folds at the
// elbow and a leg at the knee on the way down and where it lands. ----
const TRAIL = { lArm: ['lArm', 'lFore', 'lHand'], lFore: ['lFore', 'lHand'], rArm: ['rArm', 'rFore', 'rHand'], rFore: ['rFore', 'rHand'],
  lUp: ['lUp', 'lLeg', 'lFoot'], lLeg: ['lLeg', 'lFoot'], rUp: ['rUp', 'rLeg', 'rFoot'], rLeg: ['rLeg', 'rFoot'], head: ['head'] };

class Part {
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
  update(dt, fx) {
    this.t += dt;
    if (this.rest) return;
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
    this.body.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      o.castShadow = o.receiveShadow = true;
      o.material = o.material.clone();
      // wet and dark: it should shine where the light catches it
      if ('roughness' in o.material) { o.material.roughness = Math.min(o.material.roughness, 0.55); o.material.roughnessMap = null; }
      if ('metalness' in o.material) { o.material.metalness = 0.05; o.material.metalnessMap = null; }
      o.material.color?.multiplyScalar(0.82);
      if (hide && o.isSkinnedMesh) {
        const key = this.def.model + '/' + this.meshes.length;
        if (!uniformsFor.has(key)) uniformsFor.set(key, measure(o));
        o.material.userData.hide = uniformsFor.get(key);
        wear(o.material, o.material.userData.hide);
      }
      this.materials.push(o.material);
      if (o.isSkinnedMesh) { o.geometry = o.geometry.clone(); this.meshes.push(o); }
    });
    this.b = {};
    const byName = {};
    this.body.traverse((o) => { if (o.isBone) byName[norm(o.name)] ??= o; });
    for (const [k, names] of Object.entries(BONES)) this.b[k] = names.map((n) => byName[n]).find(Boolean) || null;

    this.root.updateMatrixWorld(true);
    const box = new THREE.Box3(), p = V();
    this.body.traverse((o) => { if (o.isBone) box.expandByPoint(o.getWorldPosition(p)); });
    const s = this.def.height / Math.max(0.001, box.max.y - box.min.y) * 0.97;
    this.body.scale.multiplyScalar(s);
    this.body.position.y -= box.min.y * s;
    this.size = this.def.height / 1.8;
    this.root.updateMatrixWorld(true);
    // real motion capture drives the body, and physics takes whatever is hit (anim/ is shared by the arcade's games)
    this.actor = new Actor(THREE, this.root, clips, { groundY: GROUND, fists: 0.35 });
    this.track = null;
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

  anchor(mon) {
    const { pos, fwd, right } = this.frame.at(0);
    const at = (f, r) => pos.clone().addScaledVector(fwd, f).addScaledVector(right, r);
    switch (mon.from) {
      case 'door-l': return at(3.1, -1.75);
      case 'door-r': return at(3.1, 1.75);
      case 'side-l': return at(2.0, -1.8);
      case 'side-r': return at(2.0, 1.8);
      case 'ceiling': return at(2.6, mon.lane * 0.5).setY(3.1);
      case 'low': return at(2.4, mon.lane * 0.6).setY(-this.def.height * 0.95);
      case 'face': return at(0.92, 0);
      // it lies beyond the end of the creep, so it is in front of you the whole way
      case 'sleep': return this.frame.at(Math.min(mon.ahead || 4.6, this.frame.room)).pos.clone().addScaledVector(right, mon.lane * 1.25);
      default: return this.frame.at(Math.min(10, this.frame.room)).pos.clone().addScaledVector(right, mon.lane * 0.6);
    }
  }

  place(mon, camera, dt, enc) {
    const { pos, fwd, right } = this.frame.at(0);
    let yaw = null, lean = 0, roll = 0, sink = 0;
    if (mon.state === 'asleep') {
      this.pos.copy(this.spawnAt);
      yaw = Math.atan2(-fwd.x, -fwd.z) - mon.lane * 0.55;
    } else if (mon.state === 'staring' || mon.state === 'opening') {
      this.pos.copy(this.spawnAt).addScaledVector(fwd, (this.size - 1) * 0.3 - 0.3 * (this.lurch || 0));
      lean = 0.16;
      if (mon.state === 'opening') { this.turn = Math.min(Math.PI, this.turn + dt * 2.4); this.pos.addScaledVector(fwd, this.turn * 0.22); }
    } else if (mon.state === 'leave') {
      this.turn = Math.min(Math.PI, this.turn + dt * 2.2);
      this.pos.copy(this.spawnAt).addScaledVector(fwd, Math.max(0, mon.t - 0.9) * 2.6);
    } else {
      const goal = pos.clone().addScaledVector(fwd, 1.08).addScaledVector(right, mon.lane * 0.28);
      // one that was asleep has to get off the floor before it can come at you
      const u = mon.from === 'sleep' ? Math.max(0, (mon.u - 0.42) / 0.58) : mon.u, e = u * u * (1.6 - 0.6 * u);
      if (mon.from === 'dark' && this.frame.room > 2.5) {
        const d = Math.min(10, this.frame.room) * (1 - e) + 1.08 * e;
        this.pos.copy(this.frame.at(d).pos).addScaledVector(right, mon.lane * 0.6 * (1 - e) + mon.lane * 0.28 * e);
      } else if (mon.from === 'sleep' || mon.from === 'face') {
        this.startAt ||= this.root.position.clone();
        this.pos.lerpVectors(this.startAt, goal, e);
      } else this.pos.lerpVectors(this.spawnAt, goal, e);
      if (!['dark', 'face', 'sleep'].includes(mon.from) && mon.t < 0.38 && u < 0.25) {
        const k = 1 - Math.pow(1 - mon.t / 0.38, 3);
        const out = this.spawnAt.clone().lerp(goal, 0.34); out.y = 0;
        this.pos.lerpVectors(this.spawnAt, out, k);
      } else if (mon.from === 'ceiling' || mon.from === 'low') this.pos.y *= Math.max(0, 1 - (u + 0.1) * 6);
      if (mon.state === 'strike') { this.pos.addScaledVector(fwd, -0.3 * Math.min(1, mon.t / 0.9)); lean = mon.crawling ? 0 : 0.12; }
    }
    if (this.held && this.lurch) this.pos.lerp(camera.position.clone().setY(this.pos.y), 0.22 * this.lurch);
    this.root.position.copy(this.pos);
    const face = Math.atan2(camera.position.x - this.pos.x, camera.position.z - this.pos.z);
    this.root.rotation.y = yaw ?? face + this.turn;
    const k = Math.min(1, dt * 7);
    this.tilt.rotation.x += (lean - this.tilt.rotation.x) * k;
    this.tilt.rotation.z += (roll - this.tilt.rotation.z) * k;
    this.tilt.position.y += (sink - this.tilt.position.y) * k;
  }

  update(mon, camera, dt, enc) {
    for (const p of this.parts) p.update(dt, this.fx);
    if (this.rag) {
      this.actor.update(dt);
      for (const bone of this.cutBones) bone.scale.setScalar(0.001);
      this.deadT += dt; return;
    }
    if (!mon) { this.gone = !this.dead && !this.parts.length; if (this.dead) this.deadT += dt; return; }
    if (mon.state === 'pending') { this.root.visible = false; return; }
    if (mon.state === 'dead') {
      if (!this.dead) { this.dead = true; if (mon.vanish) this.root.visible = false; else this.fall(); }
      return;
    }
    this.root.visible = true;
    this.clock += dt;
    this.place(mon, camera, dt, enc);
    // how fast it is really crossing the floor, so the feet keep up with it
    if (this.lastAt && dt > 1e-4) {
      const v = Math.hypot(this.root.position.x - this.lastAt.x, this.root.position.z - this.lastAt.z) / dt;
      if (v < 12) this.speed += (v - this.speed) * Math.min(1, dt * 5);
    }
    (this.lastAt ||= V()).copy(this.root.position);
    this.perform(mon, dt, enc);
    if (this.held && this.track) this.track.speed = 0.04;
    this.actor.update(dt);
    this.pose(mon, camera, enc);
    for (const bone of this.cutBones) bone.scale.setScalar(0.001);
  }

  // which take it is acting out right now
  perform(mon, dt, enc) {
    const s = mon.state, lie = clips.getup_front;
    const pace = (name, lo, hi) => Math.min(hi, Math.max(lo, this.speed / Math.max(0.2, clips[name].speed * this.actor.size)));
    if (s === 'asleep') {
      // asleep it lies where it dropped. as its head turns it pushes itself up onto its arms, and sinks back after
      const look = enc ? (enc.look === 'looking' ? 1 : enc.look === 'turning' ? enc.t / 0.95 : 0) : 0;
      this.lookK = (this.lookK || 0) + (look - (this.lookK || 0)) * Math.min(1, dt * (look ? 3.2 : 1.4));
      const tr = this.play('getup_front', 0);
      tr.t = lie.duration * SLEEP.rest + (SLEEP.look - SLEEP.rest) * lie.duration * this.lookK * this.lookK * (3 - 2 * this.lookK);
      if ((this.twitch = (this.twitch ?? 1.5) - dt) <= 0) {
        this.twitch = 1.6 + Math.random() * 2.6;
        const part = ['leg_l', 'leg_r', 'shoulder_l', 'shoulder_r', 'head'][Math.random() * 5 | 0];
        this.actor.hit({ part, dir: { x: Math.random() - 0.5, y: 0.7, z: Math.random() - 0.5 }, power: 0.16 + Math.random() * 0.14 });
      }
      return;
    }
    if (mon.from === 'sleep' && !this.up) {
      // it wakes: the rest of the same take, fast
      this.up = this.play('getup_front', 2.5, { again: true, from: lie.duration * SLEEP.rest + (SLEEP.look - SLEEP.rest) * lie.duration * (this.lookK || 0) });
      return;
    }
    if (this.up && this.up.t < lie.duration * SLEEP.up && mon.u < 0.55) return;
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
    if (mon.state === 'asleep') {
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
    this.actor.knockout({ part: PART[this.killZone] || 'body', dir: { x: d.x, y: 0, z: d.z || 0.01 }, power: 0.85, tone: 0.35 });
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
      for (let i = 0; i < off.length; i++) {
        let w = 0;
        for (let j = 0; j < 4; j++) if (gone.has(bones[si.getComponent(i, j)])) w += sw.getComponent(i, j);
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
        clone.traverse((o) => { if (o.isSkinnedMesh) { piece.meshes.push(o); o.visible = false; o.frustumCulled = false; } });
      }
      const m2 = piece.meshes[this.meshes.indexOf(mesh)];
      if (!m2) continue;
      // only this part's triangles, hanging on this part's bones alone
      const g2 = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(geo.attributes)) if (name !== 'skinIndex' && name !== 'skinWeight') g2.setAttribute(name, a.clone());
      const root = bones.indexOf(best), ni = new Uint16Array(si.count * 4), nw = new Float32Array(si.count * 4);
      for (let i = 0; i < si.count; i++) {
        let sum = 0;
        for (let j = 0; j < 4; j++) {
          const b = si.getComponent(i, j), w = sw.getComponent(i, j);
          ni[i * 4 + j] = gone.has(bones[b]) ? b : root; nw[i * 4 + j] = w; sum += w;
        }
        if (!sum) { ni[i * 4] = root; nw[i * 4] = 1; }
      }
      g2.setAttribute('skinIndex', new THREE.BufferAttribute(ni, 4));
      g2.setAttribute('skinWeight', new THREE.BufferAttribute(nw, 4));
      g2.setIndex(take);
      m2.geometry = g2;
      m2.material = mesh.material.clone(); m2.material.side = THREE.DoubleSide;
      if (hide) wear(m2.material, uniformsFor.get(this.def.model + '/' + this.meshes.indexOf(mesh)));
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
        const end = cap((zone === 'head' ? 0.065 : /Leg/.test(zone) ? 0.08 : 0.055) * this.size);
        this.scene.add(end);
        end.position.copy(top.getWorldPosition(V()));
        end.updateMatrixWorld(true);
        top.attach(end);
        const vel = (push || V()).clone().multiplyScalar(2.4);
        vel.y += zone === 'head' ? 2.6 : 1.4;
        this.parts.push(new Part(this.scene, piece.holder, chain, this.size, vel));
      }
    }
    const stump = cap((zone === 'head' ? 0.07 : /Leg/.test(zone) ? 0.085 : 0.058) * this.size);
    const parent = best.parent;
    this.scene.add(stump);
    stump.position.copy(joint);
    stump.updateMatrixWorld(true);
    parent.attach(stump);
    this.stumps.push(stump);
    this.lastStump = { stump, from: parent, up: zone === 'head' };
    this.cutBones.push(best);
    best.scale.setScalar(0.001);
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
