// core/carve/three.js: draws a Rock with three.js (any version from r128), flies the removed blocks as instanced chips, makes loose pieces into small meshes.
import {CHUNK} from './carve.js';
import {meshChunk, meshPiece, PALETTE} from './mesh.js';

const geo = (THREE, m) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3)); g.setAttribute('color', new THREE.BufferAttribute(m.color, 3));
  g.setIndex(new THREE.BufferAttribute(m.index, 1)); g.computeBoundingSphere(); return g;
};
/** Make the material for rocks, pieces: vertex colours carry the stone colour and the shade at each corner. */
export function rockMaterial(THREE, {roughness = 0.95} = {}) { return new THREE.MeshStandardMaterial({vertexColors: true, roughness, metalness: 0, flatShading: false}); }

/**
 * The rock as a group of chunk meshes. rm = new RockMesh(THREE, rock, material, {cell: 0.2}); scene.add(rm.group);
 * once per frame: rm.update() remeshes every chunk that changed since last time, in one pass, and returns how many.
 */
export class RockMesh {
  constructor(THREE, rock, material, {cell = 0.2} = {}) {
    this.T = THREE; this.rock = rock; this.material = material; this.cell = cell; this.group = new THREE.Group(); this.meshes = new Map(); this.opts = {cell};
    this.update();
  }
  update() {
    const ids = this.rock.takeDirty(), T = this.T;
    for (const id of ids) {
      const m = meshChunk(this.rock, id, this.opts), e = this.meshes.get(id);
      if (!m.faces) { if (e) { this.group.remove(e); e.geometry.dispose(); this.meshes.delete(id); } continue; }
      let mesh = e;
      if (!mesh || mesh.userData.cap < m.verts) {   // a chunk keeps its buffers and rewrites them in place; only a chunk that outgrows them gets bigger ones
        if (mesh) { this.group.remove(mesh); mesh.geometry.dispose(); }
        const cap = Math.max(m.verts, mesh ? mesh.userData.cap * 2 : 256), g = new T.BufferGeometry(), dyn = T.DynamicDrawUsage;
        const att = (n, size) => { const a = new T.BufferAttribute(new Float32Array(cap * n), size); if (dyn !== undefined) a.setUsage(dyn); return a; };
        g.setAttribute('position', att(3, 3)); g.setAttribute('normal', att(3, 3)); g.setAttribute('color', att(3, 3));
        const ia = new T.BufferAttribute(new Uint32Array(cap * 3 / 2), 1); if (dyn !== undefined) ia.setUsage(dyn); g.setIndex(ia);
        mesh = new T.Mesh(g, this.material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData.cap = cap; this.group.add(mesh); this.meshes.set(id, mesh);
      }
      const g = mesh.geometry, A = g.attributes;
      A.position.array.set(m.position); A.normal.array.set(m.normal); A.color.array.set(m.color); g.index.array.set(m.index);
      A.position.needsUpdate = A.normal.needsUpdate = A.color.needsUpdate = g.index.needsUpdate = true; g.setDrawRange(0, m.indices);
    }
    return ids.length;
  }
  /** rock cell coordinates -> world position (the rock is centred on the group's origin) */
  toWorld(x, y, z, out = [0, 0, 0]) { const S = this.rock.size; out[0] = (x - S / 2) * this.cell; out[1] = (y - S / 2) * this.cell; out[2] = (z - S / 2) * this.cell; return out; }
  /** world ray (relative to the group's origin, no rotation) -> rock.raycast */
  raycastWorld(o, d, maxT = 1e9) { const S = this.rock.size, c = this.cell; return this.rock.raycast(o.x / c + S / 2, o.y / c + S / 2, o.z / c + S / 2, d.x, d.y, d.z, maxT / c); }
  dispose() { for (const m of this.meshes.values()) m.geometry.dispose(); this.meshes.clear(); }
}

/**
 * Removed blocks as flying chips: one instanced mesh, a pool of `max`, nothing allocated per frame.
 *   const chips = new Chips(THREE, {max: 256, cell: 0.2}); scene.add(chips.mesh);
 *   chips.emit(rm, result.removed, [hx, hy, hz] (world point of the hit), {speed: 2, limit: 40});   chips.update(dt);
 */
export class Chips {
  constructor(THREE, {max = 256, cell = 0.2, gravity = 0, life = 1.4} = {}) {
    this.T = THREE; this.max = max; this.cell = cell; this.gravity = gravity; this.life0 = life; this.n = 0;
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3); this.life = new Float32Array(max); this.rot = new Float32Array(max * 3); this.spin = new Float32Array(max * 3); this.col = new Float32Array(max * 3);
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({roughness: 0.9}), max); this.mesh.count = 0; this.mesh.frustumCulled = false;
    this.seed = 1; this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._s = new THREE.Vector3(); this._pos = new THREE.Vector3(); this._c = new THREE.Color();
  }
  rnd() { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }   // cosmetic: chips need not match between devices
  emit(rm, removed, from, {speed = 2.2, limit = 48} = {}) {
    const step = Math.max(1, Math.ceil(removed.length / limit)), w = [0, 0, 0];
    for (let i = 0; i < removed.length; i += step) {
      if (this.n >= this.max) { this.n = this.max - 1; }   // the oldest slot is reused
      const k = this.n++, [x, y, z, kind] = removed[i]; rm.toWorld(x + 0.5, y + 0.5, z + 0.5, w);
      const dx = w[0] - from[0], dy = w[1] - from[1], dz = w[2] - from[2], l = Math.hypot(dx, dy, dz) || 1, s = speed * (0.5 + this.rnd());
      this.p.set(w, k * 3); this.v[k * 3] = dx / l * s + (this.rnd() - 0.5); this.v[k * 3 + 1] = dy / l * s + (this.rnd() - 0.5); this.v[k * 3 + 2] = dz / l * s + (this.rnd() - 0.5);
      this.rot.set([this.rnd() * 6, this.rnd() * 6, this.rnd() * 6], k * 3); this.spin.set([this.rnd() * 8 - 4, this.rnd() * 8 - 4, this.rnd() * 8 - 4], k * 3);
      this.life[k] = this.life0 * (0.6 + this.rnd() * 0.6);
      const c = PALETTE[kind] ?? 0x888888; this.col.set([((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255], k * 3);
    }
  }
  update(dt) {
    let alive = 0; const m = this._m, q = this._q, e = this._e, s = this._s, pos = this._pos, c = this._c;
    for (let i = 0; i < this.n; i++) {
      this.life[i] -= dt; if (this.life[i] <= 0) continue;
      const j = alive++, a = i * 3, b = j * 3;
      if (j !== i) { for (let k = 0; k < 3; k++) { this.p[b + k] = this.p[a + k]; this.v[b + k] = this.v[a + k]; this.rot[b + k] = this.rot[a + k]; this.spin[b + k] = this.spin[a + k]; this.col[b + k] = this.col[a + k]; } this.life[j] = this.life[i]; }
      this.v[b + 1] -= this.gravity * dt; for (let k = 0; k < 3; k++) { this.p[b + k] += this.v[b + k] * dt; this.rot[b + k] += this.spin[b + k] * dt; }
      const f = Math.min(1, this.life[j] / 0.4);
      pos.set(this.p[b], this.p[b + 1], this.p[b + 2]); q.setFromEuler(e.set(this.rot[b], this.rot[b + 1], this.rot[b + 2])); s.setScalar(this.cell * 0.7 * f);
      m.compose(pos, q, s); this.mesh.setMatrixAt(j, m); this.mesh.setColorAt(j, c.setRGB(this.col[b], this.col[b + 1], this.col[b + 2]));
    }
    this.n = alive; this.mesh.count = alive; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

/** A loose piece as a mesh around its centre of mass, placed where it was. The game moves it (position, rotation); `piece.v` and `piece.w` are free for velocity and spin. */
export function makePiece(THREE, rm, piece, material) {
  const m = meshPiece(piece, {cell: rm.cell}), mesh = new THREE.Mesh(geo(THREE, m), material); mesh.castShadow = true;
  const w = rm.toWorld(piece.centre[0], piece.centre[1], piece.centre[2]); mesh.position.set(w[0], w[1], w[2]);
  mesh.userData.piece = piece; return mesh;
}
export {CHUNK};
