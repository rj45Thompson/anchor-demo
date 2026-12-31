// The small fast ones that are not shaped like people (Tripo: skitterer, ceiling crawler, vent worm). They play their own
// clip, come at you in bursts, leap at the end, and go to a ragdoll made of their own bones when they are cut down.
import * as THREE from 'three';
import { sphereFor } from './bake.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { KINDS } from './floors.js';
import { getLoaded, anyLoaded, GROUND, LENS, rimLit } from './monsters.js';

const V = () => new THREE.Vector3();
const nudge = { x: 0, z: 0 };

// every bone a point, every parent-child pair a stick: works for anything with a skeleton
class Limp {
  constructor(root, impulse, world) {
    this.world = world; this.t = 0; this.done = false; this.acc = 0;
    root.updateMatrixWorld(true);
    this.bones = [];
    root.traverse((o) => { if (o.isBone) this.bones.push(o); });
    this.p = this.bones.map((b) => b.getWorldPosition(V()));
    const h = 1 / 120;
    this.q = this.p.map((x) => x.clone().addScaledVector(impulse.clone().multiplyScalar(0.55 + Math.random() * 0.7).add(new THREE.Vector3(Math.random() - 0.5, Math.random() * 1.6, Math.random() - 0.5)), -h));
    const idx = new Map(this.bones.map((b, i) => [b, i]));
    this.sticks = []; this.kid = this.bones.map(() => -1);
    this.bones.forEach((b, i) => {
      const j = idx.get(b.parent);
      if (j === undefined) return;
      this.sticks.push([j, i, this.p[i].distanceTo(this.p[j]), 1]);
      if (this.kid[j] < 0) this.kid[j] = i;
      const g = idx.get(b.parent.parent);
      if (g !== undefined) this.sticks.push([g, i, this.p[i].distanceTo(this.p[g]), 0.12]);
    });
    this.dir0 = this.bones.map((b, i) => (this.kid[i] < 0 ? null : b.worldToLocal(this.p[this.kid[i]].clone()).normalize()));
  }
  update(dt, camera) {
    if (this.done) return;
    this.t += dt;
    this.acc = Math.min(this.acc + dt, 0.05);
    const h = 1 / 120, P = this.p, Q = this.q, floor = GROUND + 0.04;
    while (this.acc >= h) {
      this.acc -= h;
      for (let i = 0; i < P.length; i++) {
        const p = P[i], q = Q[i], vx = (p.x - q.x) * 0.992, vy = (p.y - q.y) * 0.992, vz = (p.z - q.z) * 0.992;
        q.copy(p);
        p.x += vx; p.y += vy - 9.8 * h * h; p.z += vz;
      }
      for (let it = 0; it < 4; it++) {
        for (const [a, b, len, k] of this.sticks) {
          const x = P[a], y = P[b], dx = y.x - x.x, dy = y.y - x.y, dz = y.z - x.z, d = Math.hypot(dx, dy, dz);
          if (d < 1e-7) continue;
          const c = (d - len) / d * 0.5 * k;
          x.x += dx * c; x.y += dy * c; x.z += dz * c; y.x -= dx * c; y.y -= dy * c; y.z -= dz * c;
        }
        for (let i = 0; i < P.length; i++) {
          const p = P[i];
          if (p.y < floor) { p.y = floor; Q[i].x += (p.x - Q[i].x) * 0.08; Q[i].z += (p.z - Q[i].z) * 0.08; }
          if (p.y > 2.9) p.y = 2.9;
        }
      }
    }
    for (let i = 0; i < P.length; i++) {
      this.world.push(P[i].x, P[i].z, 0.05, nudge);
      if (nudge.x || nudge.z) { P[i].x += nudge.x; P[i].z += nudge.z; Q[i].x = P[i].x; Q[i].z = P[i].z; }
    }
    const from = V(), to = V(), qd = new THREE.Quaternion(), qp = new THREE.Quaternion(), qw = new THREE.Quaternion();
    this.bones.forEach((b, i) => {
      b.parent.updateWorldMatrix(true, false);
      if (!b.parent.isBone) b.position.copy(b.parent.worldToLocal(P[i].clone()));
      const k = this.kid[i];
      if (k < 0) return;
      b.updateWorldMatrix(false, false);
      b.getWorldQuaternion(qw);
      from.copy(this.dir0[i]).applyQuaternion(qw).normalize();
      to.copy(P[k]).sub(P[i]);
      if (to.lengthSq() < 1e-12) return;
      qd.setFromUnitVectors(from, to.normalize());
      b.parent.getWorldQuaternion(qp);
      b.quaternion.copy(qp.invert().multiply(qd.multiply(qw)));
    });
    if (this.t > 5) this.done = true;
  }
}

export class SmallView {
  constructor(scene, mon, frame, fx) {
    this.id = mon.id; this.kind = mon.kind; this.def = KINDS[mon.kind];
    this.scene = scene; this.frame = frame; this.fx = fx;
    const gltf = getLoaded(this.def.model) || anyLoaded();   // a body that never arrived is stood in for by any other
    this.root = new THREE.Group(); this.tilt = new THREE.Group();
    this.body = cloneSkinned(gltf.scene);
    this.body.traverse((o) => { if (o.isSkinnedMesh) sphereFor(o); });
    this.tilt.add(this.body); this.root.add(this.tilt);
    this.materials = []; this.bones = [];
    this.body.traverse((o) => {
      if (o.isBone) this.bones.push(o);
      if (!o.isMesh) return;
      o.frustumCulled = false; o.castShadow = o.receiveShadow = true;
      o.material = o.material.clone();
      if ('roughness' in o.material) { o.material.roughness = Math.min(o.material.roughness, 0.5); o.material.roughnessMap = null; }
      if ('metalness' in o.material) { o.material.metalness = 0.05; o.material.metalnessMap = null; }
      o.material.transparent = true;   // always: the entrance fades it in
      rimLit(o.material, 0.9, false, this.def.look);
      this.materials.push(o.material);
    });
    this.root.updateMatrixWorld(true);
    const box = new THREE.Box3(), p = V();
    for (const b of this.bones) box.expandByPoint(b.getWorldPosition(p));
    const s = box.getSize(V()), k = this.def.length / Math.max(0.001, s.x, s.y, s.z);
    this.body.scale.multiplyScalar(k);
    this.body.position.set(-(box.min.x + box.max.x) / 2 * k, -box.min.y * k, -(box.min.z + box.max.z) / 2 * k);
    this.tall = s.y * k; this.size = 0.55;
    this.mixer = new THREE.AnimationMixer(this.body);
    if (gltf.animations[0]) { this.action = this.mixer.clipAction(gltf.animations[0]); this.action.play(); this.action.time = Math.random(); }
    this.b = {}; this.cutBones = []; this.parts = []; this.lost = {};
    this.dead = false; this.deadT = 0; this.rag = null; this.impulse = V(); this.clock = Math.random() * 10;
    this.pos = V(); this.lit = 0;
    this.spawnAt = this.anchor(mon);
    this.root.visible = false;
    scene.add(this.root);
  }

  anchor(mon) {
    const { pos, fwd, right } = this.frame.at(0), world = this.fx.world, room = this.frame.room;
    const at = (f, r) => this.frame.at(Math.min(f, Math.max(0.5, room))).pos.clone().addScaledVector(right, r);
    const side = mon.lane < 0 ? -1 : 1, deep = 3 + Math.abs(mon.lane) * 2.6;
    let v;
    if (mon.from === 'behind') {
      const near = world.zones.props.filter((q) => q.floor).map((q) => ({ q, a: (q.x - pos.x) * fwd.x + (q.z - pos.z) * fwd.z, d: Math.hypot(q.x - pos.x, q.z - pos.z) }))
        .filter((c) => c.a > 1.6 && c.d < 7.5).sort((x, y) => x.d - y.d)[0];
      if (near) { const d = Math.max(0.55, (near.q.o.userData.radius || 0) + this.def.length * 0.6); return new THREE.Vector3(near.q.x + fwd.x * d, 0, near.q.z + fwd.z * d); }
      v = at(deep, side * 1.25);
    } else if (mon.from === 'vent' || mon.from === 'side-l' || mon.from === 'side-r') v = at(deep, (mon.from === 'side-l' ? -1 : mon.from === 'side-r' ? 1 : side) * 1.3);
    else if (mon.from === 'ceiling') v = at(deep + 1.5, mon.lane * 0.8);
    else v = at(deep, mon.lane * 0.9);
    world.push(v.x, v.z, 0.2, nudge);
    v.x += nudge.x; v.z += nudge.z;
    return v;
  }

  place(mon, camera, dt) {
    const { pos, fwd, right } = this.frame.at(0);
    const goal = pos.clone().addScaledVector(fwd, 1.25).addScaledVector(right, mon.lane * 0.5);
    // in bursts: a dart, a beat of nothing, a dart
    const u = mon.u, steps = 3, f = u * steps, i = Math.floor(f), r = f - i;
    const e = Math.min(1, (i + Math.min(1, r / 0.62) ** 1.6) / steps);
    this.pos.lerpVectors(this.spawnAt, goal, e);
    this.pos.addScaledVector(right, Math.sin(e * 7.5 + this.id) * 0.5 * (1 - e) * e * 2);
    const worm = this.kind === 'worm', ceiling = mon.from === 'ceiling';
    let y = 0, flip = 0, pitch = 0;
    if (ceiling) { const drop = Math.min(1, Math.max(0, (u - 0.66) / 0.3)); y = 2.88 * (1 - drop * drop) + drop * 0.5 * (1 - drop); flip = Math.PI * (1 - drop); }
    if (mon.state === 'strike') {
      const k = Math.min(1, mon.t / 0.85);
      y = Math.sin(k * Math.PI * 0.55) * 1.02; pitch = -0.7 * k;
    }
    this.pos.y = y;
    this.root.position.copy(this.pos);
    let yaw = Math.atan2(camera.position.x - this.pos.x, camera.position.z - this.pos.z);
    if (worm) { yaw += Math.sin(this.clock * 9) * 0.38; this.tilt.position.y = Math.abs(Math.sin(this.clock * 4.5)) * 0.06; }
    this.root.rotation.y = yaw;
    this.tilt.rotation.set(pitch, 0, flip);
  }

  keepClear(camera) {
    const p = V(), world = this.fx.world, c = camera.position;
    // round the furniture, by the size of the piece as drawn (the walking obstacles are smaller than the models)
    for (let pass = 0; pass < 3; pass++) for (const q of world.zones.props) {
      if (!q.floor) continue;
      for (const o of q.spots || [q]) {
        const dx = this.root.position.x - o.x, dz = this.root.position.z - o.z, d = Math.hypot(dx, dz), m = (o.r ?? q.o.userData.radius ?? 0) + this.def.length * 0.45;
        if (d < m && this.root.position.y < q.h) { const k = m / (d || 1e-6); this.root.position.x = o.x + (d ? dx * k : m); this.root.position.z = o.z + dz * k; }
      }
    }
    for (let pass = 0; pass < 2; pass++) {
      this.root.updateMatrixWorld(true);
      let x0 = 0, x1 = 0, z0 = 0, z1 = 0;
      for (const b of this.bones) {
        b.getWorldPosition(p);
        world.push(p.x, p.z, 0.04, nudge);
        if (nudge.x < x0) x0 = nudge.x; if (nudge.x > x1) x1 = nudge.x;
        if (nudge.z < z0) z0 = nudge.z; if (nudge.z > z1) z1 = nudge.z;
      }
      if (!x0 && !x1 && !z0 && !z1) break;
      this.root.position.x += x0 + x1; this.root.position.z += z0 + z1;
    }
    let ax = this.root.position.x - c.x, az = this.root.position.z - c.z, back = 0;
    const L = Math.hypot(ax, az) || 1; ax /= L; az /= L;
    this.root.updateMatrixWorld(true);
    for (const b of this.bones) {
      b.getWorldPosition(p);
      const depth = (p.x - c.x) * ax + (p.z - c.z) * az;
      if (LENS - depth > back) back = LENS - depth;
    }
    if (back > 0) { this.root.position.x += ax * back; this.root.position.z += az * back; }
    this.root.updateMatrixWorld(true);
  }

  update(mon, camera, dt) {
    if (this.rag) { this.rag.update(dt, camera); this.deadT += dt; return; }
    if (!mon) { this.gone = !this.dead; if (this.dead) this.deadT += dt; return; }
    if (mon.state === 'pending') { this.root.visible = false; return; }
    if (mon.state === 'dead') {
      if (!this.dead) { this.dead = true; if (mon.vanish) this.root.visible = false; else this.fall(); }
      return;
    }
    // the entrance (as in monsters.js): a solid dark shape first, the light comes up on it
    if (!this.entered) {
      this.entT = (this.entT || 0) + dt;
      const hide = mon.from === 'dark' ? 0.1 : 0.3, lit = mon.from === 'face' ? 1 : Math.max(0, Math.min(1, (this.entT - hide - 0.15) / 0.6));
      this.vis = this.entT > hide ? Math.max(0.03, lit * lit * (3 - 2 * lit)) : 0; this.alpha = 1; if (lit >= 1) { this.entered = true; this.vis = 1; }
      this.materials.forEach((m) => { m.opacity = 1; if (m.color) { m.userData.c0 ??= m.color.clone(); m.color.copy(m.userData.c0).multiplyScalar(this.entered ? 1 : 0.04 + 0.96 * lit * lit); } });
    }
    // caught in the torch it stands out from the ceiling and the wall it is on
    else if (Math.abs((mon.lit ? 2.2 : 1) - (this.glow ??= 1)) > 0.01) { this.glow += ((mon.lit ? 2.2 : 1) - this.glow) * Math.min(1, dt * 9); this.materials.forEach((m) => { if (m.userData.c0) m.color.copy(m.userData.c0).multiplyScalar(this.glow); }); }
    this.root.visible = this.entered || this.entT > 0.3;
    this.clock += dt;
    if (this.held || mon.lit) dt *= 0.05;
    this.place(mon, camera, dt);
    if (this.action) this.action.timeScale = mon.state === 'strike' ? 2.4 : 1.7;
    this.mixer.update(dt);
    this.keepClear(camera);
  }

  fall() {
    this.dead = true; this.deadT = 0;
    this.mixer.stopAllAction();
    const d = this.impulse.lengthSq() ? this.impulse : new THREE.Vector3(0, 0, -1);
    this.rag = new Limp(this.body, d.clone().setY(0.6), this.fx.world);
    this.fx.pool(this.root.position, 0.6);
  }

  flinch() {}
  sever() { return null; }
  wound() { return () => null; }
  gash(at, out) {
    const d = out.clone().normalize(), off = at.clone().sub(this.root.position);
    return () => (this.root.parent && this.root.visible ? { p: this.root.position.clone().add(off), d } : null);
  }
  point() { return this.root.position.clone().setY(this.root.position.y + this.tall * 0.5); }

  targets(out, camera, W, H) {
    if (this.dead || !this.root.visible) return out;
    this.root.updateMatrixWorld(true);
    const f = H / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const mid = this.body.localToWorld(V().set(0, 0, 0)), up = V();
    if (this.bones.length) { mid.set(0, 0, 0); for (const b of this.bones) mid.add(b.getWorldPosition(up)); mid.divideScalar(this.bones.length); }
    const half = this.def.length * 0.3;
    const a = mid.clone(), b = mid.clone();
    a.y -= half * 0.6; b.y += half * 0.6;
    const z = mid.distanceTo(camera.position);
    const pa = a.clone().project(camera), pb = b.clone().project(camera);
    if (pa.z > 1 || pb.z > 1) return out;
    out.push({ id: this.id, zone: 'torso', z, a: [(pa.x + 1) / 2 * W, (1 - pa.y) / 2 * H], b: [(pb.x + 1) / 2 * W, (1 - pb.y) / 2 * H], r: this.def.length * 0.42 * f / Math.max(0.3, z), wa: a, wb: b });
    return out;
  }

  dispose() {
    this.scene.remove(this.root);
    this.mixer.stopAllAction();
    this.materials.forEach((m) => m.dispose());
  }
}
