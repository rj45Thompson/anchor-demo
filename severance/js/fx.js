// Blood. Everything liquid you see comes from fx/blood.webp (baked by tools/make-blood.py from fluid flipbooks): splashes
// in the air, arterial jets from a wound, splats that wrap onto the walls and floor, and the blood on the lens.
import * as THREE from 'three';

const N = 420, DECALS = 140, AW = 2048, AH = 2560, C = 256;
const BURST = 0, WIDE = 1, JET = 2, WEB = 3;
const rnd = (a, b) => a + Math.random() * (b - a);
const UP = new THREE.Vector3(0, 1, 0);

let atlas = null, atlasImage = null;
export function loadBlood() {
  const get = () => new THREE.TextureLoader().loadAsync('fx/blood.webp');
  return get().catch(() => new Promise((r) => setTimeout(r, 800)).then(get)).then((t) => {   // asked twice (review 12-25, MOVE-3)
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    atlas = t; atlasImage = t.image;
  });
}

// ---- in the air: camera-facing flipbook splashes, turned along the way the blood is going ----
const VERT = `
attribute vec3 iPos; attribute vec3 iVel; attribute vec4 iA; attribute vec4 iB;
varying vec2 vUv; varying vec4 vA; varying vec3 vView; varying float vAlpha;
void main() {
  vec3 p = (viewMatrix * vec4(iPos, 1.0)).xyz;
  vec2 v = (viewMatrix * vec4(iVel, 0.0)).xy;
  float book = iA.z;
  float axis = book < 0.5 ? 1.4 : (book > 1.5 && book < 2.5 ? 0.42 : 0.0);
  float ang = (length(v) > 0.05 ? atan(v.y, v.x) : iA.w * 6.2831) - axis * iB.z + (iB.z < 0.0 ? 3.14159 : 0.0) + iB.y;
  float size = iA.x * (0.55 + 0.75 * sqrt(iA.y));
  vec2 c = position.xy;
  c.x *= iB.z;
  c = vec2(cos(axis) * c.x + sin(axis) * c.y, -sin(axis) * c.x * iB.z + cos(axis) * c.y * iB.z);
  c.x = (c.x + 0.22) * iB.x;
  float a = ang + axis * iB.z - (iB.z < 0.0 ? 3.14159 : 0.0);
  vec2 r = vec2(cos(a) * c.x - sin(a) * c.y, sin(a) * c.x + cos(a) * c.y) * size;
  vec3 q = p + vec3(r, 0.0);
  vView = q;
  vUv = uv;
  vA = iA;
  vAlpha = iB.w * smoothstep(0.18, 0.55, -p.z);
  gl_Position = projectionMatrix * vec4(q, 1.0);
}`;
const FRAG = `
uniform sampler2D uMap; uniform float uLight; uniform vec3 uDark; uniform vec3 uMid; uniform float uShine;
varying vec2 vUv; varying vec4 vA; varying vec3 vView; varying float vAlpha;
vec4 frameAt(float f) {
  float b = vA.z;
  vec2 o = vec2(mod(b, 2.0), floor(b / 2.0)) * 1024.0 + vec2(mod(f, 4.0), floor(f / 4.0)) * 256.0;
  vec2 px = o + vec2(vUv.x, 1.0 - vUv.y) * 252.0 + 2.0;
  return texture2D(uMap, vec2(px.x / ${AW}.0, 1.0 - px.y / ${AH}.0));
}
void main() {
  float f = clamp(vA.y, 0.0, 0.999) * 14.0;
  vec4 s = mix(frameAt(floor(f)), frameAt(floor(f) + 1.0), fract(f));
  float a = smoothstep(0.06, 0.42, s.a) * vAlpha * (1.0 - smoothstep(0.78, 1.0, vA.y));
  if (a < 0.01) discard;
  float l = s.r;
  float d = length(vView);
  float cone = smoothstep(0.8, 0.97, -vView.z / d);
  float lit = 0.16 + uLight * (0.25 + 0.95 * cone) / (1.0 + 0.045 * d * d);
  vec3 col = mix(uDark, uMid, l) * lit + pow(l, 3.0) * uShine * lit * vec3(1.0, 0.55, 0.5);
  col *= exp(-0.011 * d * d);
  gl_FragColor = vec4(col, a * 0.96);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Gore {
  constructor(scene, world) {
    this.scene = scene; this.world = world; this.blood = true; this.onLand = null;
    this.p = [];
    const geo = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(1, 1);
    geo.index = quad.index; geo.setAttribute('position', quad.attributes.position); geo.setAttribute('uv', quad.attributes.uv);
    const attr = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * k), k); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, a); return a; };
    this.aPos = attr('iPos', 3); this.aVel = attr('iVel', 3); this.aA = attr('iA', 4); this.aB = attr('iB', 4);
    geo.instanceCount = 0;
    this.uniforms = { uMap: { value: null }, uLight: { value: 1 }, uDark: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uShine: { value: 0.5 } };
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    scene.add(this.mesh);
    this.wounds = [];
    this.decals = []; this.di = 0; this.pools = []; this.jobs = [];
    this.ray = new THREE.Raycaster();
    this.mat = null; this.wallMats = {}; this.quads = []; this.grids = new Map();
    this.setBlood(true);
  }

  // once the atlas is in
  ready() {
    this.uniforms.uMap.value = atlas;
    const make = (amp) => {
      const m = new THREE.MeshStandardMaterial({ map: atlas, transparent: true, depthWrite: false, roughness: 0.1, metalness: 0.25, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      if (amp && this.world.max) {
        // the walls breathe; what is on them has to breathe with them
        m.onBeforeCompile = (shader) => {
          shader.uniforms.uTime = this.world.interior.time;
          shader.uniforms.uAmp = { value: amp };
          shader.vertexShader = 'uniform float uTime;\nuniform float uAmp;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          {
            float ph = position.x * 0.83 + position.z * 0.71 + position.y * 1.37;
            float breath = 0.5 + 0.5 * sin(uTime * 1.15 + ph);
            float twitch = pow(0.5 + 0.5 * sin(uTime * 0.37 + ph * 2.3), 9.0);
            transformed += normal * uAmp * (breath * (0.65 + 0.35 * sin(ph * 2.9)) + twitch * 0.8);
          }`);
        };
        m.customProgramCacheKey = () => 'blood';
      }
      return m;
    };
    this.mat = make(0);
    this.wallMats = { wall: make(0.05), ceil: make(0.045) };
    for (let v = 0; v < 16; v++) {
      const g = new THREE.PlaneGeometry(1, 1);
      cellUv(g.attributes.uv, v);
      this.quads.push(g);
    }
    this.setBlood(this.blood);
  }

  setBlood(on) {
    this.blood = on;
    this.uniforms.uDark.value.setHex(on ? 0x2e0001 : 0x000000);
    this.uniforms.uMid.value.setHex(on ? 0x8e0507 : 0x0a0a0a);
    this.uniforms.uShine.value = on ? 0.55 : 0.12;
    for (const m of [this.mat, ...Object.values(this.wallMats)]) m?.color.setHex(on ? 0x8d0a0c : 0x070707);
  }

  get floorY() { return this.world.interior?.kit ? 0.045 : 0.005; }

  emit(book, p, v, size, life, o = {}) {
    if (this.p.length >= N) this.p.shift();
    this.p.push({ book, x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, size, life, t: 0,
      g: o.g ?? 6, drag: o.drag ?? 1.8, stretch: o.stretch ?? 1, rot: o.rot ?? rnd(-0.25, 0.25), flip: Math.random() < 0.5 ? -1 : 1,
      alpha: o.alpha ?? 1, seed: Math.random(), mark: o.mark || 0 });
  }

  // The blade going through: a sheet of blood thrown along the cut, never the same twice.
  spray(p, dir, n, power = 1) {
    const d = dir.clone().normalize();
    const big = Math.round(3 + n / 55);
    for (let i = 0; i < big; i++) {
      const v = d.clone().add(new THREE.Vector3(rnd(-0.55, 0.55), rnd(-0.35, 0.6), rnd(-0.55, 0.55))).normalize().multiplyScalar(rnd(0.9, 2.8) * power);
      const book = [BURST, WIDE, WEB][Math.random() * 3 | 0];
      this.emit(book, p, v, rnd(0.55, 1.0) * power, rnd(0.55, 0.95), { g: 3.5, drag: 2.6, stretch: rnd(0.95, 1.4) });
    }
    for (let i = 0; i < big + 3; i++) {
      const v = d.clone().add(new THREE.Vector3(rnd(-0.7, 0.7), rnd(-0.2, 0.9), rnd(-0.7, 0.7))).normalize().multiplyScalar(rnd(2.6, 5.6) * power);
      this.emit(JET, p, v, rnd(0.3, 0.62), rnd(0.45, 0.8), { g: 9.8, drag: 0.5, stretch: rnd(1.2, 2.1), mark: 0.45 });
    }
    if (!this.world.group) return;
    const rays = Math.min(6, 2 + (n / 60 | 0));
    for (let i = 0; i < rays; i++) {
      const r = d.clone().add(new THREE.Vector3(rnd(-0.6, 0.6), rnd(-0.9, 0.35), rnd(-0.6, 0.6))).normalize();
      this.ray.set(p, r); this.ray.far = 4.5;
      const hit = this.ray.intersectObjects(this.world.solids, false)[0];
      if (!hit) continue;
      const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
      this.decal(hit.point, normal, rnd(0.6, 1.5) * power);
    }
  }

  // A cut artery. `where()` gives { p, d } each frame (the wound and the way out of it), or null once it is gone.
  squirt(where, seconds = 3.2, power = 1) {
    if (this.wounds.length > 10) this.wounds.shift();
    this.wounds.push({ where, t: 0, life: seconds, power, acc: 0, beat: rnd(0.36, 0.5) });
  }

  decal(point, normal, size) {
    if (!this.mat) return null;
    let d = this.decals[this.di];
    if (!d) { d = new THREE.Mesh(this.quads[0], this.mat); d.receiveShadow = !!this.world.max; this.decals[this.di] = d; this.scene.add(d); }
    this.di = (this.di + 1) % DECALS;
    this.rest = Math.max(this.rest || 0, 2);
    if (d.userData.own) { d.geometry.dispose(); d.userData.own = false; }
    const v = Math.random() * 16 | 0;
    d.userData.job = null;
    d.geometry = this.quads[v];
    d.material = this.mat;
    d.visible = true;
    d.position.copy(point).addScaledVector(normal, 0.006 + Math.random() * 0.012);
    d.quaternion.identity();
    d.lookAt(d.position.clone().add(normal));
    d.rotateZ(Math.random() * 6.28);
    d.scale.set(size * rnd(0.8, 1.25) * (Math.random() < 0.5 ? -1 : 1), size * rnd(0.8, 1.25), 1);
    // on a wall or the ceiling it is wrapped onto the real surface, a frame or two later, so it is not a sheet in the air
    if (this.world.interior?.kit && normal.y < 0.5) {
      d.visible = false;
      d.userData.job = { point: point.clone(), normal: normal.clone(), size, v, kind: normal.y < -0.5 ? 'ceil' : 'wall' };
      this.jobs.push(d);
    }
    return d;
  }

  // the decal meshes are made as blood first lands: make the whole pool now, far below the floor, hidden
  warmDecals() {
    if (!this.mat) return;
    const down = new THREE.Vector3(0, -300, 0), up = new THREE.Vector3(0, 1, 0);
    for (let i = this.decals.length; i < DECALS; i++) { const d = this.decal(down, up, 0.05); if (d) d.visible = false; }
    this.di = 0;
  }
  // the walls' triangles, sorted by place, before the first splash asks for them: one mesh a call, true while there is one left
  sortWalls() {
    for (const s of this.world.interior.sets || []) { const src = s.mesh.geometry; if (!this.grids.has(src)) { this.grids.set(src, makeGrid(src)); return true; } }
    return false;
  }

  wrap(d) {
    const j = d.userData.job;
    d.userData.job = null;
    d.visible = true;
    let set = null, best = -1, bd = 1e9;
    for (const s of this.world.interior.sets) {
      if (s.name !== j.kind) continue;
      for (let i = 0; i < s.pos.length; i++) {
        const q = s.pos[i], k = (q.x - j.point.x) ** 2 + (q.z - j.point.z) ** 2;
        if (k < bd) { bd = k; best = i; set = s; }
      }
    }
    if (best < 0) return;
    const m = set.list[best], src = set.mesh.geometry;
    let grid = this.grids.get(src);
    if (!grid) this.grids.set(src, (grid = makeGrid(src)));
    const local = j.point.clone().applyMatrix4(m.clone().invert());
    const tris = grid.near(local, j.size * 0.75 + 0.55);
    if (!tris.length) return;
    const o = new THREE.Object3D(), s = j.size;
    o.lookAt(j.normal); o.rotateZ(Math.random() * 6.28);
    const { kp, kn, ku } = project(grid, tris, m, j.point.clone().addScaledVector(j.normal, -0.1), o.quaternion, s * rnd(0.8, 1.25), s * rnd(0.8, 1.25), 1.25, j.normal);
    if (!kp.length) return;
    const fin = new THREE.BufferGeometry();
    fin.setAttribute('position', new THREE.Float32BufferAttribute(kp, 3));
    fin.setAttribute('normal', new THREE.Float32BufferAttribute(kn, 3));
    fin.setAttribute('uv', new THREE.Float32BufferAttribute(ku, 2));
    cellUv(fin.attributes.uv, j.v);
    d.geometry = fin; d.userData.own = true;
    d.material = this.wallMats[j.kind] || this.mat;
    d.position.set(0, 0, 0); d.quaternion.identity(); d.scale.set(1, 1, 1);
  }

  drip(p) {
    this.emit(JET, p, new THREE.Vector3(rnd(-0.6, 0.6), rnd(-0.4, 0.6), rnd(-0.6, 0.6)), rnd(0.14, 0.3), 0.6, { g: 9.8, drag: 0.4, stretch: 1.6, mark: 0.2 });
  }

  land(p, speed) {
    this.decal(new THREE.Vector3(p.x, this.floorY, p.z), UP, 0.6 + Math.min(1.1, speed * 0.14));
    this.onLand?.();
  }

  pool(p, size) {
    const d = this.decal(new THREE.Vector3(p.x, this.floorY, p.z), UP, 0.05);
    if (!d) return;
    const flip = Math.random() < 0.5 ? -1 : 1;
    d.geometry = this.quads[Math.random() * 4 | 0];
    this.pools.push({ d, t: 0, size, flip });
  }

  clear() {
    this.p = []; this.wounds = []; this.jobs = [];
    this.mesh.geometry.instanceCount = 0;
    this.decals.forEach((d) => { d.visible = false; d.userData.job = null; });
    this.pools = [];
  }

  update(dt) {
    // wrapping one splash onto a wall is 20 to 70 ms of work on a phone-sized page: never two frames running, never on the frame of a cut, and of a burst
    // only the newest few
    this.rest = (this.rest || 0) - 1;
    while (this.jobs.length > 6) this.jobs.shift().userData.job = null;
    if (this.jobs.length && this.rest <= 0) {
      const d = this.jobs.shift();
      if (d.userData.job) { this.wrap(d); this.rest = 5; }
    }
    for (let i = this.wounds.length - 1; i >= 0; i--) {
      const w = this.wounds[i], at = w.where();
      w.t += dt;
      if (!at || w.t > w.life) { this.wounds.splice(i, 1); continue; }
      const phase = (w.t / w.beat) % 1, amp = Math.exp(-w.t * 0.75) * w.power;
      if (phase > 0.5) continue;
      const push = Math.sin(phase * 2 * Math.PI);
      w.acc += dt * (14 + 30 * push) * Math.min(1, amp + 0.25);
      while (w.acc >= 1) {
        w.acc -= 1;
        const v = at.d.clone().add(new THREE.Vector3(rnd(-0.16, 0.16), rnd(-0.08, 0.22), rnd(-0.16, 0.16))).normalize().multiplyScalar((1.6 + 3.4 * push) * (0.45 + 0.75 * amp) * rnd(0.8, 1.15));
        this.emit(Math.random() < 0.82 ? JET : BURST, at.p, v, rnd(0.24, 0.5) * (0.6 + 0.6 * amp), rnd(0.4, 0.7), { g: 9.8, drag: 0.55, stretch: rnd(1.4, 2.3), mark: 0.3 });
      }
    }
    const P = this.aPos.array, V = this.aVel.array, A = this.aA.array, B = this.aB.array;
    let n = 0;
    for (let i = this.p.length - 1; i >= 0; i--) {
      const q = this.p[i];
      q.t += dt;
      if (q.t >= q.life) { this.p.splice(i, 1); continue; }
      const k = Math.exp(-q.drag * dt);
      q.vx *= k; q.vz *= k; q.vy = q.vy * k - q.g * dt;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.y < this.floorY) {
        if (q.mark && Math.random() < q.mark) this.decal(new THREE.Vector3(q.x, this.floorY, q.z), UP, rnd(0.25, 0.6));
        if (q.mark) { this.p.splice(i, 1); continue; }
        q.y = this.floorY; q.vy = 0;
      }
    }
    for (const q of this.p) {
      P[n * 3] = q.x; P[n * 3 + 1] = q.y; P[n * 3 + 2] = q.z;
      V[n * 3] = q.vx; V[n * 3 + 1] = q.vy; V[n * 3 + 2] = q.vz;
      A[n * 4] = q.size; A[n * 4 + 1] = q.t / q.life; A[n * 4 + 2] = q.book; A[n * 4 + 3] = q.seed;
      B[n * 4] = q.stretch; B[n * 4 + 1] = q.rot; B[n * 4 + 2] = q.flip; B[n * 4 + 3] = q.alpha;
      n++;
    }
    const geo = this.mesh.geometry;
    geo.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n) for (const a of [this.aPos, this.aVel, this.aA, this.aB]) a.needsUpdate = true;
    this.uniforms.uLight.value = 1.5 * (this.world.flashLevel ?? 1) * Math.max(0.3, this.world.clamp ?? 1);
    for (let i = this.pools.length - 1; i >= 0; i--) {
      const q = this.pools[i];
      q.t += dt;
      const s = q.size * (1 - Math.exp(-q.t * 0.55)) * 1.9;
      q.d.scale.set(s * q.flip, s, 1);
      if (q.t > 7) this.pools.splice(i, 1);
    }
  }
}

function cellUv(uv, v) {
  const x0 = (v % 8) * C + 2, y0 = 2048 + (v >> 3) * C + 2, s = C - 4;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (x0 + uv.getX(i) * s) / AW, 1 - (y0 + (1 - uv.getY(i)) * s) / AH);
  uv.needsUpdate = true;
}

// which triangles of a kit piece are near a point, without walking all of them every time
const cell = (x, y, z) => ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512);
function makeGrid(geo) {
  const B = 0.4, map = new Map(), pos = geo.attributes.position, idx = geo.index;
  const n = (idx ? idx.count : pos.count) / 3, flat = new Float32Array(n * 9);   // every triangle's three corners in a row: no index and no attribute to ask later
  for (let t = 0; t < n; t++) {
    let x = 0, y = 0, z = 0;
    for (let c = 0; c < 3; c++) { const i = idx ? idx.getX(t * 3 + c) : t * 3 + c, k = t * 9 + c * 3; x += (flat[k] = pos.getX(i)) / 3; y += (flat[k + 1] = pos.getY(i)) / 3; z += (flat[k + 2] = pos.getZ(i)) / 3; }
    const k = cell(Math.floor(x / B), Math.floor(y / B), Math.floor(z / B));
    let l = map.get(k); if (!l) map.set(k, (l = []));
    l.push(t);
  }
  return {
    flat,
    near(p, r) {
      const out = [];
      for (let x = Math.floor((p.x - r) / B); x <= Math.floor((p.x + r) / B); x++)
        for (let y = Math.floor((p.y - r) / B); y <= Math.floor((p.y + r) / B); y++)
          for (let z = Math.floor((p.z - r) / B); z <= Math.floor((p.z + r) / B); z++) { const l = map.get(cell(x, y, z)); if (l) for (const t of l) out.push(t); }
      return out;
    },
  };
}
// a splash laid over the wall: the wall's triangles that face the corridor, cut to a box of w x h x d round `at`. (three.js has this as DecalGeometry, but it makes
// a dozen objects a triangle and took 30 to 90 ms a splash: a stop in the middle of a fight. This is plain numbers.)
function project(grid, tris, m, at, q, w, h, d, n) {
  const kp = [], kn = [], ku = [], e = m.elements, F = grid.flat, half = [w / 2, h / 2, d / 2];
  const X = new THREE.Vector3(1, 0, 0).applyQuaternion(q), Y = new THREE.Vector3(0, 1, 0).applyQuaternion(q), Z = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
  const c = new Float64Array(9);
  let A = new Float64Array(60), B = new Float64Array(60);
  for (const t of tris) {
    for (let i = 0; i < 9; i += 3) {
      const x = F[t * 9 + i], y = F[t * 9 + i + 1], z = F[t * 9 + i + 2];
      c[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; c[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; c[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    }
    const ax = c[3] - c[0], ay = c[4] - c[1], az = c[5] - c[2], bx = c[6] - c[0], by = c[7] - c[1], bz = c[8] - c[2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const len = Math.hypot(nx, ny, nz) || 1; nx /= len; ny /= len; nz /= len;
    if (nx * n.x + ny * n.y + nz * n.z < 0.05) continue;   // only what faces out into the corridor
    for (let i = 0; i < 9; i += 3) {
      const x = c[i] - at.x, y = c[i + 1] - at.y, z = c[i + 2] - at.z;
      A[i] = x * X.x + y * X.y + z * X.z; A[i + 1] = x * Y.x + y * Y.y + z * Y.z; A[i + 2] = x * Z.x + y * Z.y + z * Z.z;
    }
    let k = 3;
    for (let ax2 = 0; ax2 < 3 && k; ax2++) for (const side of [1, -1]) {   // six cuts, one a side of the box
      let out = 0; const H = half[ax2];
      for (let i = 0; i < k; i++) {
        const p = i * 3, r = ((i + 1) % k) * 3, dp = H - side * A[p + ax2], dr = H - side * A[r + ax2];
        if (dp >= 0) { B[out++] = A[p]; B[out++] = A[p + 1]; B[out++] = A[p + 2]; }
        if (dp >= 0 !== dr >= 0) { const f = dp / (dp - dr); for (let u = 0; u < 3; u++) B[out++] = A[p + u] + (A[r + u] - A[p + u]) * f; }
      }
      k = out / 3; const swap = A; A = B; B = swap;
      if (!k) break;
    }
    for (let i = 1; i + 1 < k; i++) for (const v of [0, i, i + 1]) {
      const x = A[v * 3], y = A[v * 3 + 1], z = A[v * 3 + 2];
      kp.push(at.x + X.x * x + Y.x * y + Z.x * z + n.x * 0.006, at.y + X.y * x + Y.y * y + Z.y * z + n.y * 0.006, at.z + X.z * x + Y.z * y + Z.z * z + n.z * 0.006);
      kn.push(nx, ny, nz); ku.push(0.5 + x / w, 0.5 + y / h);
    }
  }
  return { kp, kn, ku };
}

// ---- the lens ----

let tinted = null;
function splats(blood) {
  if (!atlasImage) return null;
  tinted ||= {};
  const key = blood ? 'red' : 'black';
  if (tinted[key]) return tinted[key];
  const out = [];
  for (let v = 0; v < 16; v++) {
    const c = document.createElement('canvas'); c.width = c.height = C;
    const g = c.getContext('2d');
    g.drawImage(atlasImage, (v % 8) * C, 2048 + (v >> 3) * C, C, C, 0, 0, C, C);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = blood ? '#8f0608' : '#0b0b0b'; g.fillRect(0, 0, C, C);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(atlasImage, (v % 8) * C, 2048 + (v >> 3) * C, C, C, 0, 0, C, C);
    out.push(c);
  }
  return (tinted[key] = out);
}

// the blood-splat canvases are built on first use: build them while the game loads instead of under the first cut
export const warmSplats = (blood) => splats(blood);

// the swipe mark's helpers: a smooth path through the finger's points (two rounds of corner cutting), and a stable pseudo-random number
const hash = (x) => { const v = Math.sin(x * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
function smoothPath(pts) {
  let P = [pts[0]]; for (let i = 1; i < pts.length; i++) if (Math.hypot(pts[i][0] - P[P.length - 1][0], pts[i][1] - P[P.length - 1][1]) >= 3 || i === pts.length - 1) P.push(pts[i]);
  for (let r = 0; r < 2 && P.length > 2; r++) { const Q = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; Q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } Q.push(P[P.length - 1]); P = Q; }
  return P;
}
export class Lens {
  constructor() {
    this.drops = []; this.hurt = 0; this.dark = 0; this.darkHold = 0; this.blades = [];
    this.grain = document.createElement('canvas');
    this.grain.width = this.grain.height = 160;
    const g = this.grain.getContext('2d'), d = g.createImageData(160, 160);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255 | 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0);
    this.pattern = null;
    this.reduce = false; this.blood = true;
  }

  add(x, y, size, alpha, life, v) {
    if (this.drops.length >= 28) this.drops.shift();
    this.drops.push({ x, y, size, alpha, life, t: 0, v: v ?? (Math.random() * 16 | 0), rot: Math.random() * 6.28, sx: rnd(0.8, 1.3) * (Math.random() < 0.5 ? -1 : 1) });
  }

  // it got you: blood across the glass, see-through, gone in about a second
  hit(w, h, blood) {
    this.hurt = 1; this.blood = blood;
    const m = Math.min(w, h);
    for (let i = 0; i < 9; i++) {
      const a = (i + Math.random()) / 9 * Math.PI * 2, r = rnd(0.55, 0.95);
      this.add(w / 2 + Math.cos(a) * w * 0.5 * r, h / 2 + Math.sin(a) * h * 0.55 * r, m * rnd(0.55, 1.15), rnd(0.42, 0.62), rnd(0.85, 1.15));
    }
  }

  // spatter thrown at the glass along a cut
  splash(w, h, n, blood, at = null, dir = null) {
    if (!blood) return;
    this.blood = true;
    const m = Math.min(w, h), k = Math.min(7, 2 + Math.round(n / 8));
    for (let i = 0; i < k; i++) {
      let x = Math.random() * w, y = Math.random() * h;
      if (at && dir) { const d = rnd(0.05, 0.9) * m, s = rnd(-0.2, 0.2) * m; x = at[0] + dir[0] * d - dir[1] * s; y = at[1] + dir[1] * d + dir[0] * s; }
      this.add(x, y, m * rnd(0.14, 0.38), rnd(0.34, 0.55), rnd(0.65, 1.05));
    }
  }

  // the edge of the blade, for the length of a blink
  bump(k = 1) { this.flash = Math.max(this.flash || 0, k); }
  // one swipe = ONE stroke: consecutive pieces of the finger's path join the stroke that is still being drawn
  blade(a, b) {
    const s = this.blades[this.blades.length - 1];
    if (s && s.idle < 0.12 && Math.hypot(a[0] - s.pts[s.pts.length - 1][0], a[1] - s.pts[s.pts.length - 1][1]) < 8) { s.pts.push([...b]); s.idle = 0; s.t = 0; return; }
    this.blades.push({ pts: [[...a], [...b]], t: 0, idle: 0, seed: Math.random() * 1000 });
  }

  clear() { this.drops = []; this.blades = []; this.hurt = 0; this.dark = 0; }

  draw(g, w, h, dt, t, hp) {
    const imgs = this.drops.length || !this.warmed ? splats(this.blood) : null;
    // the trace of the first cut: its longest task (290 ms) was the GPU rasterising these canvases the first time they are drawn. draw
    // each once, tiny and nearly clear, in the first frames, so that happens before anyone is cutting
    if (imgs && !this.warmed) { this.warmed = true; g.save(); g.globalAlpha = 0.02; for (const im of imgs) g.drawImage(im, 0, 0, 8, 8);
      // the blade's own paint too (a gradient fill): the browser builds that pipeline the first time anything uses it
      const gr = g.createLinearGradient(0, 0, 40, 40); gr.addColorStop(0, 'rgba(220,230,240,0)'); gr.addColorStop(1, 'rgba(255,255,255,.95)');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(40, 10); g.lineTo(0, 20); g.fill(); g.restore(); }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.t += dt;
      if (d.t > d.life) { this.drops.splice(i, 1); continue; }
      if (!imgs) continue;
      const k = d.t / d.life, fade = k < 0.3 ? 1 : 1 - (k - 0.3) / 0.7;
      g.save();
      g.globalAlpha = d.alpha * fade * fade * Math.min(1, d.t * 25 + 0.3);
      g.translate(d.x, d.y + k * d.size * 0.1);
      g.rotate(d.rot);
      g.scale(d.sx, 1 + k * 0.12);
      g.drawImage(imgs[d.v], -d.size / 2, -d.size / 2, d.size, d.size);
      g.restore();
    }
    g.globalAlpha = 1;
    for (let i = this.blades.length - 1; i >= 0; i--) {
      const s = this.blades[i];
      s.idle += dt; if (s.idle > 0.03) s.t += dt;   // it holds while the finger is still drawing it, then it is gone in a blink: what you cut has to be seen
      if (s.t > 0.15) { if (s.idle > 0.15) this.blades.splice(i, 1); continue; }
      const k = 1 - s.t / 0.15, al = Math.min(1, k * 1.7);
      const P = smoothPath(s.pts); if (P.length < 2) continue;
      let len = 0; const cum = [0]; for (let q = 1; q < P.length; q++) { len += Math.hypot(P[q][0] - P[q - 1][0], P[q][1] - P[q - 1][1]); cum.push(len); }
      if (len < 4) continue;
      const W = Math.min(w, h) * 0.06 * (0.35 + 0.65 * k);   // about 24 px across the middle at 844x390, and it closes as it goes
      const N = P.map((p, q) => { const a = P[Math.max(0, q - 1)], b = P[Math.min(P.length - 1, q + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return [-dy / L, dx / L]; });
      const ribbon = (mul, rag, off = 0, from = 0, to = 1) => {   // a ribbon thin at both ends; rag > 0 makes its edge ragged (a painted, torn border stretched along the whole length)
        const L = [], R = [];
        for (let q = 0; q < P.length; q++) {
          const u = cum[q] / len; if (u < from || u > to) continue; const v = (u - from) / (to - from), prof = Math.pow(Math.sin(Math.PI * v), 0.65);
          const n1 = 1 + rag * (hash(s.seed + q * 1.7) - 0.5) * 1.1, n2 = 1 + rag * (hash(s.seed + q * 2.9 + 40) - 0.5) * 1.1;
          L.push([P[q][0] + N[q][0] * (W * mul * prof * n1 + off), P[q][1] + N[q][1] * (W * mul * prof * n1 + off)]);
          R.push([P[q][0] - N[q][0] * (W * mul * prof * n2 - off), P[q][1] - N[q][1] * (W * mul * prof * n2 - off)]);
        }
        if (L.length < 2) return; g.beginPath(); g.moveTo(L[0][0], L[0][1]); for (const p of L) g.lineTo(p[0], p[1]); for (let q = R.length - 1; q >= 0; q--) g.lineTo(R[q][0], R[q][1]); g.closePath(); g.fill();
      };
      g.globalAlpha = al;
      g.fillStyle = 'rgb(46,0,8)'; ribbon(0.95, 0.9);     // the ragged dark red edge
      g.fillStyle = 'rgb(176,16,26)'; ribbon(0.7, 0.35);
      g.fillStyle = 'rgb(236,92,58)'; ribbon(0.34, 0.15);  // the hot core: a thin line of light, not a white slab
      g.fillStyle = 'rgb(255,232,214)'; ribbon(0.1, 0);
      g.fillStyle = 'rgb(150,12,22)';                      // two thin scratches beside it, like claws
      ribbon(0.07, 0.2, W * 0.95, 0.08, 0.92); ribbon(0.07, 0.2, -W * 1.05, 0.15, 0.8);
      // a few drops fly off along the swipe
      const e = P[P.length - 1], d0 = P[Math.max(0, P.length - 5)], ex = e[0] - d0[0], ey = e[1] - d0[1], eL = Math.hypot(ex, ey) || 1;
      for (let q = 0; q < 7; q++) { const sp = 220 + hash(s.seed + q * 5) * 380, ang = (hash(s.seed + q * 3 + 9) - 0.5) * 0.9, c = Math.cos(ang), sn = Math.sin(ang), t = Math.min(0.5, s.t + 0.05);
        const vx = (ex / eL) * c - (ey / eL) * sn, vy = (ex / eL) * sn + (ey / eL) * c;
        g.beginPath(); g.fillStyle = 'rgb(170,14,22)'; g.arc(e[0] + vx * sp * t, e[1] + vy * sp * t + 260 * t * t, Math.max(1.5, W * 0.09 * (1 - t)), 0, 7); g.fill(); }
      g.globalAlpha = 1;
    }
    if (this.flash > 0.01) { g.fillStyle = `rgba(255,245,235,${this.flash * 0.35})`; g.fillRect(0, 0, w, h); this.flash *= Math.exp(-dt * 12); }
    const low = 5 - hp, beat = low >= 3 ? 0.22 + 0.16 * Math.pow(Math.max(0, Math.sin(t * 4.2)), 6) : low * 0.05;
    const red = Math.max(this.hurt * (this.reduce ? 0.45 : 0.8), beat);
    const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, Math.max(w, h) * 0.72);
    v.addColorStop(0, `rgba(${90 * red | 0},0,0,${red * 0.18})`);
    v.addColorStop(1, `rgba(${120 * red | 0},0,0,${0.5 + red * 0.3})`);
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    this.hurt = Math.max(0, this.hurt - dt * 1.4);
    if (this.dark > 0.01) { g.fillStyle = `rgba(0,0,0,${Math.min(1, this.dark)})`; g.fillRect(0, 0, w, h); }
    if (this.darkHold > 0) { this.darkHold -= dt; this.dark = Math.max(this.dark, 1); } else this.dark *= Math.exp(-dt * 4.5);
    this.pattern ||= g.createPattern(this.grain, 'repeat');
    g.save();
    g.globalAlpha = 0.06;
    const ox = Math.random() * 160 | 0, oy = Math.random() * 160 | 0;
    g.translate(-ox, -oy);
    g.fillStyle = this.pattern; g.fillRect(0, 0, w + 160, h + 160);
    g.restore();
  }
}
