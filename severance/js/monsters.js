// The dead bosses: loading their rigged models, moving them at you, taking them apart.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { KINDS } from './floors.js';

// Which file is which body, and which of its animations to use for what. The first clip name that exists wins.
export const MODELS = {
  docfee: { url: 'models/docfee.glb' },
  buyer: { url: 'models/buyer.glb' },
  sidekick: { url: 'models/sidekick.glb' },
  bookie: { url: 'models/bookie.glb' },
};
const ROLES = {
  run: [/^running$/i, /run/i, /walk/i],
  walk: [/casual_walk/i, /walk/i, /run/i],
  attack: [/punch_combo|straight_punch|slash|attack|boxing_guard_prep/i, /chest_pound/i, /punch/i],
  taunt: [/chest_pound|taunt|scream|cheer/i, /combat/i],
  hurt: [/face_punch_reaction|hit_reaction/i],
  die: [/dying|fall_down|dead|death/i],
};

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();

export function load(name) {
  let p = cache.get(name);
  if (!p) {
    p = loader.loadAsync(MODELS[name].url);
    p.catch(() => cache.delete(name));
    cache.set(name, p);
  }
  return p;
}
export function loadAll(onProgress) {
  const names = Object.keys(MODELS);
  let n = 0;
  return Promise.all(names.map((k) => load(k).then((g) => { onProgress?.(++n / names.length); return g; })));
}

const loaded = new Map();
export async function ready() {
  const all = await loadAll();
  Object.keys(MODELS).forEach((k, i) => loaded.set(k, all[i]));
}

const bare = (name) => name.replace(/^mixamorig:?/i, '');
// how each kind of dead holds its head: [tip forward, turn, broken sideways], in radians
const NECK = { temp: [0.25, 0.1, 0.62], rebecca: [-0.3, -0.15, -0.75], manager: [0.35, 0.2, -0.5], auditor: [0.15, -0.3, 0.7], karl: [0.3, 0, 0.45], steve: [-0.2, 0.2, -0.55], gordon: [0.4, -0.1, 0.5], ceo: [0.2, 0, -0.35] };
const BONES = {
  head: 'Head', headTop: 'HeadTop_End', headFront: 'headfront', neck: 'Neck', hips: 'Hips',
  lArm: 'LeftArm', lFore: 'LeftForeArm', lHand: 'LeftHand', rArm: 'RightArm', rFore: 'RightForeArm', rHand: 'RightHand',
  lUp: 'LeftUpLeg', lLeg: 'LeftLeg', lFoot: 'LeftFoot', rUp: 'RightUpLeg', rLeg: 'RightLeg', rFoot: 'RightFoot',
};
// what disappears when a part is shot off
const SEVER = { head: 'head', lArm: 'lFore', rArm: 'rFore', lLeg: 'lLeg', rLeg: 'rLeg' };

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

const eyeGeo = new THREE.SphereGeometry(1, 10, 8);
const V = () => new THREE.Vector3();

export class MonsterView {
  constructor(scene, mon, frame, world) {
    this.id = mon.id; this.kind = mon.kind; this.def = KINDS[mon.kind];
    this.scene = scene; this.frame = frame; this.world = world;
    const gltf = loaded.get(this.def.model);
    this.root = new THREE.Group();
    this.tilt = new THREE.Group();
    this.body = cloneSkinned(gltf.scene);
    this.tilt.add(this.body); this.root.add(this.tilt);
    this.materials = [];
    this.body.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      o.material = o.material.clone();
      // dead skin: drained, a little green
      o.material.color?.multiply(this.def.tint ? new THREE.Color(this.def.tint) : new THREE.Color(0.5, 0.58, 0.48));
      if ('roughness' in o.material) o.material.roughness = Math.max(o.material.roughness, 0.72);
      if ('metalness' in o.material) o.material.metalness = Math.min(o.material.metalness, 0.15);
      this.materials.push(o.material);
    });
    this.b = {};
    const byName = {};
    this.body.traverse((o) => { if (o.isBone || o.type === 'Object3D') byName[bare(o.name).toLowerCase()] ??= o; });
    for (const [k, n] of Object.entries(BONES)) this.b[k] = byName[n.toLowerCase()] || null;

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

    // size it from its own skeleton, so any model comes out the right height
    this.body.updateMatrixWorld(true);
    const box = new THREE.Box3(), p = V();
    this.body.traverse((o) => { if (o.isBone) box.expandByPoint(o.getWorldPosition(p)); });
    const s = this.def.height / Math.max(0.01, box.max.y - box.min.y) * 0.96;
    this.body.scale.multiplyScalar(s);
    this.body.position.y -= box.min.y * s;
    this.body.updateMatrixWorld(true);
    this.size = this.def.height / 1.75;

    this.addEyes();
    this.lost = {};
    this.deadT = 0; this.dead = false; this.hurtT = 0;
    this.pos = V();
    this.spawnAt = this.anchor(mon);
    this.root.visible = false;
    scene.add(this.root);
  }

  addEyes() {
    const h = this.b.head;
    if (!h || !this.def.boss) return;   // only the bosses' eyes burn; everyone else's are dead
    const color = this.def.eyes;
    const mat = new THREE.MeshBasicMaterial({ color, fog: false });
    this.eyeMat = mat;
    const hp = h.getWorldPosition(V());
    const top = this.b.headTop ? this.b.headTop.getWorldPosition(V()) : hp.clone().add(new THREE.Vector3(0, 0.2 * this.size, 0));
    const span = Math.max(0.12 * this.size, top.distanceTo(hp));
    for (const side of [-1, 1]) {
      const e = new THREE.Mesh(eyeGeo, mat);
      e.position.set(hp.x + side * span * 0.19, hp.y + span * 0.42, hp.z + span * 0.52);
      e.scale.setScalar(span * 0.055);
      this.scene.add(e);
      e.updateMatrixWorld(true);
      h.attach(e);
    }
    if (this.def.crown) {
      const gold = new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.9, roughness: 0.3, emissive: 0x3a2b00 });
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(span * 0.62, span * 0.52, span * 0.5, 7, 1, true), gold);
      gold.side = THREE.DoubleSide;
      crown.position.set(hp.x, top.y + span * 0.12, hp.z);
      this.scene.add(crown);
      crown.updateMatrixWorld(true);
      h.attach(crown);
    }
  }

  play(role, speed = 1, once = false) {
    const a = this.actions[role] || this.actions.walk || this.actions.run;
    if (!a) return;
    if (this.playing === a) { a.timeScale = speed; return; }
    a.reset();
    a.timeScale = speed;
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
    a.clampWhenFinished = once;
    if (this.playing) { a.crossFadeFrom(this.playing, 0.18, false); }
    a.play();
    this.playing = a;
  }

  anchor(mon) {
    const { pos, fwd, right } = this.frame.at(0);
    const at = (f, r) => pos.clone().addScaledVector(fwd, f).addScaledVector(right, r);
    switch (mon.from) {
      case 'door-l': return at(3.1, -1.75);
      case 'door-r': return at(3.1, 1.75);
      case 'side-l': return at(1.9, -1.8);
      case 'side-r': return at(1.9, 1.8);
      case 'ceiling': return at(2.5, mon.lane * 0.5).setY(3.1);
      case 'low': return at(2.3, mon.lane * 0.6).setY(-this.def.height * 0.95);
      default: return this.frame.at(Math.min(10.5, this.frame.room)).pos.clone().addScaledVector(right, mon.lane * 0.6);
    }
  }

  place(mon, camera, dt) {
    const { pos, fwd, right } = this.frame.at(0);
    const close = mon.boss ? 1.75 : 1.12;
    const goal = pos.clone().addScaledVector(fwd, close).addScaledVector(right, mon.boss ? 0 : mon.lane * 0.3);
    let u = mon.u, e = u * u * (1.6 - 0.6 * u);
    if (mon.from === 'dark' && this.frame.room > 2.5) {
      const d = Math.min(10.5, this.frame.room) * (1 - e) + close * e;
      this.pos.copy(this.frame.at(d).pos).addScaledVector(right, mon.lane * 0.6 * (1 - e) + mon.lane * 0.3 * e);
    } else this.pos.lerpVectors(this.spawnAt, goal, e);
    // the jump itself: they are out of cover in a third of a second
    if (mon.from !== 'dark' && mon.state === 'coming' && mon.t < 0.38 && mon.u < 0.25) {
      const k = 1 - Math.pow(1 - mon.t / 0.38, 3);
      const out = this.spawnAt.clone().lerp(goal, 0.34);
      out.y = 0;
      this.pos.lerpVectors(this.spawnAt, out, k);
    } else if (mon.from === 'ceiling' || mon.from === 'low') this.pos.y *= Math.max(0, 1 - (u + 0.1) * 6);
    if (mon.state === 'strike') this.pos.addScaledVector(fwd, -0.28 * Math.min(1, mon.t / 0.9));
    if (mon.state === 'swipe') this.pos.addScaledVector(fwd, -0.22 * Math.min(1, mon.t / 1.5));
    if (!this.dead) {
      this.root.position.copy(this.pos);
      this.root.rotation.y = Math.atan2(camera.position.x - this.pos.x, camera.position.z - this.pos.z);
    }
    const lean = mon.crawling ? 1.2 : 0;
    this.tilt.rotation.x += (lean - this.tilt.rotation.x) * Math.min(1, dt * 7);
  }

  update(mon, camera, dt) {
    if (!mon) { this.gone = true; return; }
    if (mon.state === 'pending') { this.root.visible = false; return; }
    this.root.visible = true;
    if (mon.state === 'dead') {
      if (!this.dead) {
        this.dead = true; this.deadT = 0;
        this.hasDeathClip = !!this.actions.die && !mon.vanish;
        if (this.hasDeathClip) this.play('die', 1.5, true);
        if (mon.vanish) this.materials.forEach((m) => { m.transparent = true; });
      }
      this.deadT += dt;
      if (mon.vanish) {
        this.materials.forEach((m) => { m.opacity = Math.max(0, 1 - this.deadT * 4); });
        if (this.deadT > 0.3) this.root.visible = false;
      } else {
        if (!this.hasDeathClip) this.tilt.rotation.x = -Math.min(1.5, this.deadT * this.deadT * 6);
        if (this.deadT > 2.4) this.root.position.y -= dt * 0.7;
      }
    } else {
      this.place(mon, camera, dt);
      if (this.hurtT > 0) { this.hurtT -= dt; }
      else if (mon.state === 'strike' || mon.state === 'swipe') this.play('attack', mon.boss ? 1.1 : 1.5);
      else if (mon.crawling) this.play('walk', 0.9);
      else if (mon.boss) this.play('walk', 1.25);
      else this.play(mon.from === 'dark' && mon.u < 0.3 ? 'walk' : 'run', 1.05);
    }
    this.mixer.update(dt);
    if (this.b.head && !this.dead) {
      // the neck is broken, and it jerks now and then
      const [fx, fy, fz] = NECK[this.kind] || NECK.temp;
      const t = performance.now() / 1000 + this.id * 1.7, jerk = Math.pow(Math.max(0, Math.sin(t * 2.3)), 14) * 0.5;
      this.b.head.rotateX(fx); this.b.head.rotateY(fy + jerk * 0.6); this.b.head.rotateZ(fz + jerk);
    }
    for (const zone in mon.lost) {
      const bone = this.b[SEVER[zone]];
      if (bone) bone.scale.setScalar(0.001);
    }
    if (this.eyeMat && this.dead) this.eyeMat.color.multiplyScalar(Math.exp(-dt * 2.5));
  }

  flinch() {
    if (this.actions.hurt && !this.def.boss) { this.playing = null; this.play('hurt', 1.8, true); this.hurtT = 0.45; }
  }

  // capsules a bullet can hit, in world space
  targets(out) {
    if (this.dead || !this.root.visible) return out;
    this.root.updateMatrixWorld(true);
    const P = (k) => (this.b[k] ? this.b[k].getWorldPosition(V()) : null);
    const add = (zone, a, b, r) => { if (a && b) out.push({ id: this.id, zone, a: a.toArray(), b: b.toArray(), r: r * this.size }); };
    const head = P('head'), top = P('headTop') || (head && head.clone().add(new THREE.Vector3(0, 0.18 * this.size, 0)));
    if (head) { const c = head.clone().lerp(top, 0.45); add('head', c, c, 0.15); }
    add('torso', P('hips'), P('neck') || head, 0.19);
    const lost = this.lost;
    add('lArm', P('lArm'), P(lost.lArm ? 'lFore' : 'lHand'), 0.095);
    add('rArm', P('rArm'), P(lost.rArm ? 'rFore' : 'rHand'), 0.095);
    add('lLeg', P('lUp'), P(lost.lLeg ? 'lLeg' : 'lFoot'), 0.11);
    add('rLeg', P('rUp'), P(lost.rLeg ? 'rLeg' : 'rFoot'), 0.11);
    return out;
  }

  point(zone) {
    const key = { head: 'head', torso: 'neck', lArm: 'lFore', rArm: 'rFore', lLeg: 'lLeg', rLeg: 'rLeg' }[zone];
    this.root.updateMatrixWorld(true);
    return this.b[key] ? this.b[key].getWorldPosition(V()) : this.root.position.clone().add(new THREE.Vector3(0, 1.3, 0));
  }

  dispose() {
    this.scene.remove(this.root);
    this.mixer.stopAllAction();
    this.materials.forEach((m) => m.dispose());
    this.eyeMat?.dispose();
  }
}
