// Lots of spiders (three Tripo models of about four thousand triangles). They come off the walls, the floor and the ceiling, one
// swipe goes through as many as it crosses, and each one either bursts flat or flips over and curls up its legs.
import * as THREE from 'three';
import { sphereFor } from './bake.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { KINDS } from './floors.js';
import { getLoaded, anyLoaded, GROUND, LENS, rimLit } from './monsters.js';

const V = () => new THREE.Vector3();
const nudge = { x: 0, z: 0 };
const KIN = ['spider', 'spiderBone', 'spiderSac'], protos = new Map();

function prepare(def, key) {
  if (protos.has(key)) return protos.get(key);
  const gltf = getLoaded(key) || anyLoaded();   // stand-in when the file never arrived; not remembered, so a later retry can replace it
  const scene = gltf.scene;
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3(), p = V();
  scene.traverse((o) => {
    if (o.isBone) box.expandByPoint(o.getWorldPosition(p));
    if (!o.isMesh) return;
    // one material for all of them, and no shadows: there can be twenty on screen
    o.frustumCulled = false; o.castShadow = o.receiveShadow = false;
    o.material.roughness = 0.4; o.material.roughnessMap = null; o.material.metalness = 0.05; o.material.metalnessMap = null;
    // thin and dark against the wall: a strong rim and a glow of their own so they read at any distance
    o.material.color?.multiplyScalar(0.5);   // dark bodies, and the rim carries the shape
    rimLit(o.material, 2.2, false, { spiderBone: [0x140e08, 0xe2cf9c, 0.8], spiderSac: [0x240303, 0xd8442e, 0.8] }[key] || [0x07090d, 0x7d9ab4, 0.8]);
  });
  const s = box.getSize(V());
  const proto = { gltf, box, k: def.length / Math.max(0.001, s.x, s.y, s.z) };
  if (getLoaded(key)) protos.set(key, proto);
  return proto;
}

export class SpiderView {
  constructor(scene, mon, frame, fx) {
    this.id = mon.id; this.kind = mon.kind; this.def = KINDS[mon.kind];
    this.scene = scene; this.frame = frame; this.fx = fx;
    const P = prepare(this.def, KIN[mon.id % KIN.length]);
    this.root = new THREE.Group(); this.tilt = new THREE.Group();
    this.body = cloneSkinned(P.gltf.scene);
    this.body.traverse((o) => { if (o.isSkinnedMesh) sphereFor(o); });
    const k = P.k * (0.75 + Math.random() * 0.55);
    this.body.scale.multiplyScalar(k);
    this.body.position.set(-(P.box.min.x + P.box.max.x) / 2 * k, -P.box.min.y * k, -(P.box.min.z + P.box.max.z) / 2 * k);
    this.tilt.add(this.body); this.root.add(this.tilt);
    this.legs = [];
    this.body.traverse((o) => { if (o.isBone && /Limb_[0-3]$/.test(o.name.replace(/:/g, ''))) this.legs.push({ o, q: null }); });
    this.mixer = new THREE.AnimationMixer(this.body);
    if (P.gltf.animations[0]) { this.action = this.mixer.clipAction(P.gltf.animations[0]); this.action.play(); this.action.time = Math.random(); this.action.timeScale = 2.2 + Math.random(); }
    this.b = {}; this.bones = []; this.cutBones = []; this.parts = []; this.lost = {};
    this.dead = false; this.deadT = 0; this.rag = null; this.gone = false; this.impulse = V();
    this.seed = Math.random() * 20; this.pos = V(); this.size = 0.3;
    this.spawnAt = this.anchor(mon);
    this.root.visible = false;
    scene.add(this.root);
  }

  anchor(mon) {
    const deep = 2.6 + Math.random() * 4.6, room = this.frame.room;
    const f = this.frame.at(Math.min(deep, Math.max(0.8, room))), side = Math.random() < 0.5 ? -1 : 1;
    let v;
    if (mon.from === 'wall') { v = f.pos.clone().addScaledVector(f.right, side * 1.45); v.y = 0.5 + Math.random() * 1.7; this.roll = side * Math.PI / 2; }
    else if (mon.from === 'ceiling') { v = f.pos.clone().addScaledVector(f.right, (Math.random() - 0.5) * 2.4); v.y = 2.86; this.roll = Math.PI; }
    else { v = f.pos.clone().addScaledVector(f.right, (Math.random() - 0.5) * 2.6); v.y = 0; this.roll = 0; }
    this.fx.world.push(v.x, v.z, 0.1, nudge);
    v.x += nudge.x; v.z += nudge.z;
    return v;
  }

  update(mon, camera, dt) {
    if (this.dead) return this.die(dt);
    if (!mon) { this.gone = true; return; }
    if (mon.state === 'pending') { this.root.visible = false; return; }
    if (mon.state === 'dead') {
      if (mon.vanish) { this.gone = true; return; }
      this.fall();
      return;
    }
    // they come out of the vent small and grow to size over a moment: never whole and plain out of nowhere
    this.entT = (this.entT || 0) + Math.min(dt, 1 / 30); const gs = Math.min(1, Math.max(0, (this.entT - 0.15) / 0.5)); this.root.scale.setScalar(Math.max(0.001, gs * gs * (3 - 2 * gs)));
    this.root.visible = gs > 0.01; if (gs >= 1) this.entered = true;
    if (this.held || mon.lit) dt *= 0.05;
    const { pos, fwd, right } = this.frame.at(0);
    const u = mon.u, t = performance.now() / 1000 + this.seed;
    const goal = pos.clone().addScaledVector(fwd, 1.05).addScaledVector(right, mon.lane * 0.75);
    const e = u * u * (3 - 2 * u);
    this.pos.lerpVectors(this.spawnAt, goal, e);
    this.pos.addScaledVector(right, Math.sin(t * 2.6) * 0.3 * (1 - e));
    // down off the wall or the ceiling first, then across the floor
    const off = Math.min(1, u / 0.38);
    this.pos.y = this.spawnAt.y * (1 - off * off);
    const roll = this.roll * (1 - off * off * (3 - 2 * off));
    if (mon.state === 'strike') this.pos.y = Math.min(1, mon.t / 0.4) * 0.85;
    this.fx.world.push(this.pos.x, this.pos.z, 0.1, nudge);
    this.pos.x += nudge.x; this.pos.z += nudge.z;
    const c = camera.position, dx = this.pos.x - c.x, dz = this.pos.z - c.z, d = Math.hypot(dx, dz) || 1e-6, min = LENS + 0.12;
    if (d < min) { this.pos.x = c.x + dx / d * min; this.pos.z = c.z + dz / d * min; }
    this.root.position.copy(this.pos);
    this.root.rotation.y = Math.atan2(c.x - this.pos.x, c.z - this.pos.z) + Math.sin(t * 3.1) * 0.35;
    this.tilt.rotation.z = roll;
    this.mixer.update(dt);
  }

  fall() {
    this.dead = true; this.deadT = 0;
    this.splat = Math.random() < 0.5;
    this.from = this.root.position.clone();
    this.roll0 = this.tilt.rotation.z;
    for (const l of this.legs) l.q = l.o.quaternion.clone();
    const at = this.root.position;
    this.fx.spray(at.clone().setY(at.y + 0.15), this.impulse.lengthSq() ? this.impulse.clone().normalize() : new THREE.Vector3(0, 1, 0), 30, 0.42);
    if (this.splat) this.fx.decal(new THREE.Vector3(at.x, this.fx.floorY, at.z), new THREE.Vector3(0, 1, 0), 0.55 + Math.random() * 0.5);
  }

  die(dt) {
    const t = (this.deadT += dt);
    if (t > 3.2) { this.gone = true; return; }
    const fallK = Math.min(1, t / 0.32), k = fallK * fallK;
    let y = this.from.y * (1 - k) + GROUND * k;
    this.tilt.rotation.z = this.roll0 * (1 - k);
    if (this.splat) {
      const flat = Math.min(1, t / 0.14);
      this.tilt.scale.set(1 + 0.55 * flat, 1 - 0.84 * flat, 1 + 0.55 * flat);
    } else {
      // over onto its back with a hop, and the legs come in
      const flip = Math.min(1, t / 0.38), s = flip * flip * (3 - 2 * flip);
      this.tilt.rotation.z += Math.PI * s;
      y += Math.sin(flip * Math.PI) * 0.28 + 0.2 * s;
      const twitch = Math.sin(t * 31) * 0.12 * Math.max(0, 1 - t / 1.4);
      for (const l of this.legs) { l.o.quaternion.copy(l.q); l.o.rotateX(1.05 * s + twitch); }
    }
    this.root.position.set(this.from.x, y - Math.max(0, t - 2.5) * 0.4, this.from.z);
  }

  flinch() {}
  sever() { return null; }
  wound() { return () => null; }
  gash() { return () => null; }
  point() { return this.root.position.clone().setY(this.root.position.y + 0.15); }

  targets(out, camera, W, H) {
    if (this.dead || !this.root.visible) return out;
    const f = H / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const mid = this.point(), z = mid.distanceTo(camera.position), p = mid.clone().project(camera);
    if (p.z > 1) return out;
    const s = [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H];
    out.push({ id: this.id, zone: 'torso', swarm: true, z, a: s, b: [s[0], s[1] + 1], r: Math.max(Math.min(W, H) * 0.04, this.def.length * 0.6 * f / Math.max(0.3, z)), wa: mid, wb: mid.clone() });
    return out;
  }

  dispose() {
    this.scene.remove(this.root);
    this.mixer.stopAllAction();
    this.body.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); });
  }
}
