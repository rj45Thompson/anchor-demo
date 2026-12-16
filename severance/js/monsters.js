// The things. Rigged Meshy bodies that walk at you, come apart where they are cut, and fall as ragdolls.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { KINDS } from './floors.js';

export const MODELS = {
  flayed: 'models/flayed.glb',
  bloated: 'models/bloated.glb',
  hollow: 'models/hollow.glb',
  gaunt: 'models/gaunt.glb',
};

const ROLES = {
  run: [/run/i, /walk/i],
  walk: [/walk/i, /run/i],
  attack: [/attack|punch|swipe|slash|claw|bite|combo/i, /run/i],
};

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const loaded = new Map();

// Loads every body that exists. A kind whose file is not there yet wears the first one that is.
export async function ready() {
  await Promise.all(Object.entries(MODELS).map(async ([k, url]) => {
    try { loaded.set(k, await loader.loadAsync(url)); } catch (e) { console.info('no body for', k, 'yet'); }
  }));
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

// ---- a piece that has come off: a rigid lump that falls, bounces once or twice and lies there ----
class Part {
  constructor(scene, mesh, vel, spin) {
    this.scene = scene; this.mesh = mesh; this.v = vel; this.w = spin;
    mesh.geometry.computeBoundingSphere();
    this.r = Math.min(0.11, mesh.geometry.boundingSphere.radius * 0.33);
    this.t = 0; this.rest = false;
    scene.add(mesh);
  }
  update(dt, fx) {
    this.t += dt;
    if (this.rest) return;
    this.v.y -= 9.8 * dt;
    this.mesh.position.addScaledVector(this.v, dt);
    const s = this.w.length();
    if (s > 1e-3) this.mesh.rotateOnWorldAxis(this.w.clone().divideScalar(s), s * dt);
    if (this.mesh.position.y < this.r) {
      this.mesh.position.y = this.r;
      if (this.v.y < -1.6) fx?.land(this.mesh.position, -this.v.y);
      this.v.set(this.v.x * 0.45, -this.v.y * 0.18, this.v.z * 0.45);
      this.w.multiplyScalar(0.4);
      if (this.v.lengthSq() < 0.08 && this.t > 0.6) { this.rest = true; fx?.pool(this.mesh.position, 0.34); }
    }
    if (fx && this.t < 1.4 && Math.random() < dt * 24) fx.drip(this.mesh.position);
  }
  dispose() { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); }
}

// ---- a whole body with the strings cut: verlet points on the joints, sticks between them ----
const RAG = ['hips', 'chest', 'neck', 'head', 'headTop', 'lArm', 'lFore', 'lHand', 'rArm', 'rFore', 'rHand', 'lUp', 'lLeg', 'lFoot', 'rUp', 'rLeg', 'rFoot'];
const STICKS = [['hips', 'chest'], ['chest', 'neck'], ['neck', 'head'], ['head', 'headTop'], ['neck', 'lArm'], ['neck', 'rArm'], ['lArm', 'rArm'], ['chest', 'lArm'], ['chest', 'rArm'],
  ['lArm', 'lFore'], ['lFore', 'lHand'], ['rArm', 'rFore'], ['rFore', 'rHand'], ['hips', 'lUp'], ['hips', 'rUp'], ['lUp', 'rUp'], ['chest', 'lUp'], ['chest', 'rUp'],
  ['lUp', 'lLeg'], ['lLeg', 'lFoot'], ['rUp', 'rLeg'], ['rLeg', 'rFoot']];
// bone -> the joint it points at, in the order they must be solved
const AIM = [['hips', 'chest'], ['chest', 'neck'], ['neck', 'head'], ['head', 'headTop'], ['lArm', 'lFore'], ['lFore', 'lHand'], ['rArm', 'rFore'], ['rFore', 'rHand'], ['lUp', 'lLeg'], ['lLeg', 'lFoot'], ['rUp', 'rLeg'], ['rLeg', 'rFoot']];

class Ragdoll {
  constructor(b, impulse) {
    this.b = b;
    this.p = {}; this.q = {}; this.sticks = []; this.t = 0; this.done = false;
    for (const k of RAG) {
      if (!b[k]) continue;
      this.p[k] = b[k].getWorldPosition(V());
      const push = impulse.clone().multiplyScalar(0.012 + (/head|neck|chest|Arm/.test(k) ? 0.022 : 0.006) + Math.random() * 0.008);
      this.q[k] = this.p[k].clone().sub(push);
    }
    for (const [x, y] of STICKS) if (this.p[x] && this.p[y]) this.sticks.push([x, y, this.p[x].distanceTo(this.p[y])]);
  }
  update(dt, fx) {
    if (this.done) return;
    this.t += dt;
    const h = Math.min(dt, 1 / 40), g = -9.8 * h * h;
    let energy = 0;
    for (const k in this.p) {
      const p = this.p[k], q = this.q[k];
      const vx = (p.x - q.x) * 0.99, vy = (p.y - q.y) * 0.99, vz = (p.z - q.z) * 0.99;
      energy += vx * vx + vy * vy + vz * vz;
      q.copy(p);
      p.x += vx; p.y += vy + g; p.z += vz;
    }
    for (let it = 0; it < 7; it++) {
      for (const [x, y, len] of this.sticks) {
        const a = this.p[x], c = this.p[y];
        const dx = c.x - a.x, dy = c.y - a.y, dz = c.z - a.z, d = Math.hypot(dx, dy, dz) || 1e-6, k = (d - len) / d * 0.5;
        a.x += dx * k; a.y += dy * k; a.z += dz * k; c.x -= dx * k; c.y -= dy * k; c.z -= dz * k;
      }
      for (const k in this.p) {
        const p = this.p[k], q = this.q[k];
        if (p.y < 0.07) {
          if (it === 0 && q.y - p.y > 0.035 && k === 'chest') fx?.land(p, 4);
          p.y = 0.07; q.x += (p.x - q.x) * 0.3; q.z += (p.z - q.z) * 0.3;
        }
      }
    }
    if ((this.t > 1.2 && energy < 2e-4) || this.t > 6) { this.done = true; if (this.p.hips) fx?.pool(this.p.hips, 1.15); }
  }
  // turn the bones so the skeleton follows the points
  apply() {
    const b = this.b;
    if (b.hips && this.p.hips) {
      b.hips.parent.updateWorldMatrix(true, false);
      b.hips.position.copy(b.hips.parent.worldToLocal(this.p.hips.clone()));
    }
    const from = V(), to = V(), qd = new THREE.Quaternion(), qp = new THREE.Quaternion(), qw = new THREE.Quaternion();
    for (const [k, c] of AIM) {
      const bone = b[k], child = b[c];
      if (!bone || !child || !this.p[c]) continue;
      bone.updateWorldMatrix(true, false); child.updateWorldMatrix(true, false);
      bone.getWorldPosition(from); child.getWorldPosition(to); to.sub(from);
      if (to.lengthSq() < 1e-10) continue;
      to.normalize();
      from.copy(this.p[c]).sub(this.p[k]);
      if (from.lengthSq() < 1e-10) continue;
      qd.setFromUnitVectors(to, from.normalize());
      bone.parent.getWorldQuaternion(qp);
      bone.getWorldQuaternion(qw);
      bone.quaternion.copy(qp.invert().multiply(qd.multiply(qw)));
    }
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
      this.materials.push(o.material);
      if (o.isSkinnedMesh) { o.geometry = o.geometry.clone(); this.meshes.push(o); }
    });
    this.b = {};
    const byName = {};
    this.body.traverse((o) => { if (o.isBone) byName[norm(o.name)] ??= o; });
    for (const [k, names] of Object.entries(BONES)) this.b[k] = names.map((n) => byName[n]).find(Boolean) || null;

    this.mixer = new THREE.AnimationMixer(this.body);
    this.actions = {};
    for (const [role, tests] of Object.entries(ROLES)) {
      for (const re of tests) {
        const clip = gltf.animations.find((a) => re.test(a.name));
        if (clip) { this.actions[role] = this.mixer.clipAction(inPlace(clip)); break; }
      }
    }
    this.playing = null;
    this.play('walk', 1);
    this.mixer.update(0.01);

    this.body.updateMatrixWorld(true);
    const box = new THREE.Box3(), p = V();
    this.body.traverse((o) => { if (o.isBone) box.expandByPoint(o.getWorldPosition(p)); });
    const s = this.def.height / Math.max(0.001, box.max.y - box.min.y) * 0.97;
    this.body.scale.multiplyScalar(s);
    this.body.position.y -= box.min.y * s;
    this.size = this.def.height / 1.8;

    this.cutBones = []; this.parts = []; this.stumps = [];
    this.lost = {}; this.dead = false; this.deadT = 0; this.rag = null;
    this.impulse = V(); this.clock = Math.random() * 10; this.turn = 0;
    this.pos = V();
    this.spawnAt = this.anchor(mon);
    this.root.visible = false;
    scene.add(this.root);
  }

  play(role, speed = 1) {
    const a = this.actions[role] || this.actions.walk;
    if (!a) return;
    if (this.playing === a) { a.timeScale = speed; return; }
    a.reset(); a.timeScale = speed;
    if (this.playing) a.crossFadeFrom(this.playing, 0.2, false);
    a.play();
    this.playing = a;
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
      case 'sleep': return this.frame.at(Math.min(4.6, this.frame.room)).pos.clone().addScaledVector(right, mon.lane * 1.25);
      default: return this.frame.at(Math.min(10, this.frame.room)).pos.clone().addScaledVector(right, mon.lane * 0.6);
    }
  }

  place(mon, camera, dt, enc) {
    const { pos, fwd, right } = this.frame.at(0);
    let yaw = null, lean = 0, roll = 0, sink = 0;
    if (mon.state === 'asleep') {
      this.pos.copy(this.spawnAt);
      yaw = Math.atan2(-fwd.x, -fwd.z);
      roll = mon.lane * 1.42; sink = 0.28;
    } else if (mon.state === 'staring' || mon.state === 'opening') {
      this.pos.copy(this.spawnAt).addScaledVector(fwd, (this.size - 1) * 0.3);
      lean = 0.16;
      if (mon.state === 'opening') { this.turn = Math.min(Math.PI, this.turn + dt * 2.4); this.pos.addScaledVector(fwd, this.turn * 0.22); }
    } else if (mon.state === 'leave') {
      this.turn = Math.min(Math.PI, this.turn + dt * 2.2);
      this.pos.copy(this.spawnAt).addScaledVector(fwd, Math.max(0, mon.t - 0.9) * 2.6);
    } else {
      const goal = pos.clone().addScaledVector(fwd, 1.08).addScaledVector(right, mon.lane * 0.28);
      const u = mon.u, e = u * u * (1.6 - 0.6 * u);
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
      if (mon.state === 'strike') { this.pos.addScaledVector(fwd, -0.3 * Math.min(1, mon.t / 0.9)); lean = 0.3; }
      if (mon.crawling) lean = 1.25;
    }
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
    if (this.rag) { this.rag.update(dt, this.fx); this.rag.apply(); this.deadT += dt; return; }
    if (!mon) { this.gone = !this.dead && !this.parts.length; if (this.dead) this.deadT += dt; return; }
    if (mon.state === 'pending') { this.root.visible = false; return; }
    if (mon.state === 'dead') {
      if (!this.dead) { this.dead = true; if (mon.vanish) this.root.visible = false; else this.fall(); }
      return;
    }
    this.root.visible = true;
    this.clock += dt;
    this.place(mon, camera, dt, enc);
    const s = mon.state;
    if (s === 'asleep' || s === 'staring') this.play('walk', 0.02);
    else if (s === 'strike') this.play('attack', 1.35);
    else if (s === 'leave') this.play('walk', 0.8);
    else if (s === 'opening') this.play('walk', 0.3);
    else if (mon.crawling) this.play('walk', 0.8);
    else {
      // a lurch: dragging, then a few quick steps, then dragging again; the last metres are a run
      const lurch = 0.45 + 1.25 * Math.pow(Math.max(0, Math.sin(this.clock * 2.1)), 3);
      this.play(mon.u > 0.72 ? 'run' : 'walk', mon.u > 0.72 ? 1.2 : lurch);
    }
    this.mixer.update(dt);
    this.pose(mon, camera, enc);
    for (const bone of this.cutBones) bone.scale.setScalar(0.001);
  }

  pose(mon, camera, enc) {
    const h = this.b.head;
    if (!h || this.lost.head) return;
    const t = this.clock, jerk = Math.pow(Math.max(0, Math.sin(t * 2.3 + this.id)), 14);
    if (mon.state === 'asleep') {
      const look = enc ? (enc.look === 'looking' ? 1 : enc.look === 'turning' ? enc.t / 0.95 : 0) : 0;
      this.lookK = (this.lookK || 0) + (look - (this.lookK || 0)) * 0.12;
      h.rotateY(-mon.lane * 1.25 * this.lookK); h.rotateX(-0.5 * this.lookK);
      this.body.scale.z = this.body.scale.x * (1 + Math.sin(t * 1.5) * 0.02);
    } else if (mon.state === 'staring') {
      h.rotateZ(Math.sin(t * 0.7) * 0.35 + jerk * 0.5); h.rotateX(0.12 + jerk * 0.2);
      this.body.scale.z = this.body.scale.x * (1 + Math.sin(t * 2.6) * 0.025);
    } else {
      h.rotateZ(0.42 * Math.sin(t * 1.3 + this.id) + jerk * 0.7);
      h.rotateX(0.18);
    }
  }

  fall() {
    this.dead = true; this.deadT = 0;
    this.mixer.stopAllAction();
    this.root.updateMatrixWorld(true);
    this.mixer.update(0);
    this.rag = new Ragdoll(this.b, this.impulse.lengthSq() ? this.impulse : new THREE.Vector3(0, 0, -1));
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
    for (const mesh of this.meshes) {
      mesh.skeleton.update();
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
      const pos = new Float32Array(take.length * 3), uv = geo.attributes.uv ? new Float32Array(take.length * 2) : null;
      const v = V(), c = V();
      for (let i = 0; i < take.length; i++) {
        mesh.getVertexPosition(take[i], v);
        mesh.localToWorld(v);
        pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
        c.add(v);
        if (uv) { uv[i * 2] = geo.attributes.uv.getX(take[i]); uv[i * 2 + 1] = geo.attributes.uv.getY(take[i]); }
      }
      c.divideScalar(take.length);
      for (let i = 0; i < take.length; i++) { pos[i * 3] -= c.x; pos[i * 3 + 1] -= c.y; pos[i * 3 + 2] -= c.z; }
      const g2 = new THREE.BufferGeometry();
      g2.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      if (uv) g2.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g2.computeVertexNormals();
      const mat = mesh.material.clone(); mat.side = THREE.DoubleSide;
      const piece = new THREE.Mesh(g2, mat);
      piece.position.copy(c);
      const end = cap((zone === 'head' ? 0.065 : /Up|Leg/.test(zone) || /Leg/.test(zone) ? 0.08 : 0.055) * this.size);
      end.position.copy(joint).sub(c);
      piece.add(end);
      const vel = (push || V()).clone().multiplyScalar(2.4);
      vel.y += zone === 'head' ? 2.6 : 1.4;
      this.parts.push(new Part(this.scene, piece, vel, new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14)));
      geo.setIndex(keep);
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
    this.mixer.stopAllAction();
    this.materials.forEach((m) => m.dispose());
    this.meshes.forEach((m) => m.geometry.dispose());
    this.parts.forEach((p) => p.dispose());
    this.parts = [];
  }
}

function inPlace(clip) {
  const c = clip.clone();
  for (const t of c.tracks) {
    if (/hips\.position$/i.test(t.name)) {
      const v = t.values;
      for (let i = 0; i < v.length; i += 3) { v[i] = v[0]; v[i + 2] = v[2]; }
    }
  }
  c.tracks = c.tracks.filter((t) => !/\.scale$/.test(t.name));
  return c;
}
