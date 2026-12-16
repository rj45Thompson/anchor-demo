// shuriken.js - a small Unity-Shuriken-style particle player for three.js.
//
// One file, no imports: pass in the THREE namespace the game already uses (the WebGL build or three.webgpu.js).
// Particles are simulated on the CPU into preallocated typed arrays and drawn as camera-facing quads, one mesh per
// (texture, blend) pair, so it needs no custom GLSL and runs under WebGLRenderer and WebGPURenderer alike.
//
//   import * as THREE from 'three';
//   import {Shuriken} from '../vfx/shuriken.js';
//   const vfx = new Shuriken(THREE, {parent: scene});
//   await vfx.load('boom', new URL('../vfx/effects/explosion.json', import.meta.url));
//   vfx.play('boom', {position: hitPoint, scale: 2});      // whenever something explodes
//   vfx.update(dt, camera);                                 // once a frame, after the camera has moved
//
// The JSON is what unity2vfx.py writes (see README.md in this folder). Emitter numbers are in Unity's units and Unity's left-handed
// axes; this file flips Z at spawn time, so everything after spawn is ordinary three.js space.

const G = 9.81, D2R = Math.PI / 180;

// ---------------------------------------------------------------- curves and gradients
function hermite(keys, t) {
  const n = keys.length;
  if (!n) return 0;
  if (t <= keys[0][0]) return keys[0][1];
  if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 1;
  while (keys[i][0] < t) i++;
  const [t0, v0, , m0] = keys[i - 1], [t1, v1, m1] = keys[i];
  if (m0 === null || m1 === null) return v0;               // a stepped key
  const d = t1 - t0, u = (t - t0) / d, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * m0 * d + (-2 * u3 + 3 * u2) * v1 + (u3 - u2) * m1 * d;
}

/** MinMaxCurve: a number, {r:[min,max]}, {k:keys,s:scale} or {k:keys,k2:keys,s:scale}. r01 is the particle's own random. */
export function curve(c, t, r01) {
  if (c === undefined || c === null) return 0;
  if (typeof c === 'number') return c;
  if (c.r) return c.r[0] + (c.r[1] - c.r[0]) * r01;
  const s = c.s ?? 1, a = hermite(c.k, t);
  return c.k2 ? s * (hermite(c.k2, t) + (a - hermite(c.k2, t)) * r01) : s * a;
}

function sampleKeys(keys, t, out, width) {
  const n = keys.length;
  if (t <= keys[0][0] || n === 1) { for (let c = 0; c < width; c++) out[c] = keys[0][c + 1]; return; }
  if (t >= keys[n - 1][0]) { for (let c = 0; c < width; c++) out[c] = keys[n - 1][c + 1]; return; }
  let i = 1;
  while (keys[i][0] < t) i++;
  const a = keys[i - 1], b = keys[i], u = (t - a[0]) / (b[0] - a[0] || 1);
  for (let c = 0; c < width; c++) out[c] = a[c + 1] + (b[c + 1] - a[c + 1]) * u;
}

const _ga = [0, 0, 0], _gb = [0], _g2 = [0, 0, 0, 0];
function gradient(g, t, out) {
  sampleKeys(g.c, t, _ga, 3); sampleKeys(g.a, t, _gb, 1);
  out[0] = _ga[0]; out[1] = _ga[1]; out[2] = _ga[2]; out[3] = _gb[0];
}

/** MinMaxGradient: [r,g,b,a], {two:[c,c]}, {g:grad}, {g:grad,g2:grad}, {pick:grad}. Values are sRGB, as Unity stores them. */
export function color(c, t, r01, out) {
  if (!c) { out[0] = out[1] = out[2] = out[3] = 1; return out; }
  if (Array.isArray(c)) { out[0] = c[0]; out[1] = c[1]; out[2] = c[2]; out[3] = c[3]; return out; }
  if (c.two) { for (let i = 0; i < 4; i++) out[i] = c.two[0][i] + (c.two[1][i] - c.two[0][i]) * r01; return out; }
  if (c.pick) { gradient(c.pick, r01, out); return out; }
  gradient(c.g, t, out);
  if (c.g2) { gradient(c.g2, t, _g2); for (let i = 0; i < 4; i++) out[i] = _g2[i] + (out[i] - _g2[i]) * r01; }
  return out;
}

const srgbToLinear = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
let toLinear = srgbToLinear;

// ---------------------------------------------------------------- shapes (Unity axes: emitters point along +Z)
function sampleShape(s, rnd, p, d) {
  p[0] = p[1] = p[2] = 0; d[0] = d[1] = 0; d[2] = 1;
  if (!s) return;
  const R = s.radius ?? 1, th = s.thickness ?? 1, arc = (s.arc ?? 360) * D2R;
  const shell = (dim) => Math.pow(Math.pow(1 - th, dim) + (1 - Math.pow(1 - th, dim)) * rnd(), 1 / dim);
  switch (s.type) {
    case 'sphere': case 'hemisphere': {
      let z = rnd() * 2 - 1;
      if (s.type === 'hemisphere') z = Math.abs(z);
      const a = rnd() * arc, q = Math.sqrt(1 - z * z), r = R * shell(3);
      d[0] = q * Math.cos(a); d[1] = q * Math.sin(a); d[2] = z;
      p[0] = d[0] * r; p[1] = d[1] * r; p[2] = d[2] * r; break;
    }
    case 'cone': case 'coneVolume': {
      const a = rnd() * arc, rr = shell(2), ang = (s.angle ?? 25) * D2R;
      const tilt = ang * rr, sn = Math.sin(tilt);
      d[0] = sn * Math.cos(a); d[1] = sn * Math.sin(a); d[2] = Math.cos(tilt);
      p[0] = R * rr * Math.cos(a); p[1] = R * rr * Math.sin(a);
      if (s.type === 'coneVolume') { const l = rnd() * (s.length ?? 5) / d[2]; p[0] += d[0] * l; p[1] += d[1] * l; p[2] += d[2] * l; }
      break;
    }
    case 'circle': case 'donut': {
      const a = rnd() * arc, c = Math.cos(a), n = Math.sin(a);
      if (s.type === 'donut') {
        const b = rnd() * 2 * Math.PI, tr = (s.donut ?? 0.2) * shell(2);
        p[0] = c * (R + tr * Math.cos(b)); p[1] = n * (R + tr * Math.cos(b)); p[2] = tr * Math.sin(b);
      } else { const r = R * shell(2); p[0] = c * r; p[1] = n * r; }
      d[0] = c; d[1] = n; d[2] = 0; break;
    }
    case 'box': p[0] = rnd() - 0.5; p[1] = rnd() - 0.5; p[2] = rnd() - 0.5; break;
    case 'rect': p[0] = rnd() - 0.5; p[1] = rnd() - 0.5; break;
    case 'edge': p[0] = (rnd() * 2 - 1) * R; d[1] = 1; d[2] = 0; break;
  }
}

// Unity Euler angles (degrees), applied Z then X then Y
function eulerUnity(v, e) {
  if (!e) return;
  let [x, y, z] = v, c, s, t;
  c = Math.cos(e[2] * D2R); s = Math.sin(e[2] * D2R); t = x * c - y * s; y = x * s + y * c; x = t;
  c = Math.cos(e[0] * D2R); s = Math.sin(e[0] * D2R); t = y * c - z * s; z = y * s + z * c; y = t;
  c = Math.cos(e[1] * D2R); s = Math.sin(e[1] * D2R); t = x * c + z * s; z = -x * s + z * c; x = t;
  v[0] = x; v[1] = y; v[2] = z;
}

function rotQ(v, q) {
  if (!q) return;
  const [x, y, z, w] = q, vx = v[0], vy = v[1], vz = v[2];
  const tx = 2 * (y * vz - z * vy), ty = 2 * (z * vx - x * vz), tz = 2 * (x * vy - y * vx);
  v[0] = vx + w * tx + (y * tz - z * ty); v[1] = vy + w * ty + (z * tx - x * tz); v[2] = vz + w * tz + (x * ty - y * tx);
}

function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- one draw call: every quad with this texture and blend
class Batch {
  constructor(T, map, blend, cap, order, opts) {
    this.T = T; this.cap = cap; this.n = 0; this.additive = blend === 'add';
    const g = this.geo = new T.BufferGeometry();
    this.pos = new Float32Array(cap * 12); this.uv = new Float32Array(cap * 8); this.col = new Float32Array(cap * 16);
    this.ero = new Float32Array(cap * 4);
    const idx = new Uint32Array(cap * 6);
    for (let i = 0; i < cap; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    g.setIndex(new T.BufferAttribute(idx, 1));
    for (const [name, arr, size] of [['position', this.pos, 3], ['uv', this.uv, 2], ['color', this.col, 4], ['erode', this.ero, 1]]) {
      const a = new T.BufferAttribute(arr, size);
      a.setUsage(T.DynamicDrawUsage); g.setAttribute(name, a);
    }
    g.setDrawRange(0, 0);
    const p = {
      transparent: true, depthWrite: false, depthTest: opts.depthTest, side: T.DoubleSide, toneMapped: false, fog: false,
      blending: this.additive ? T.AdditiveBlending : T.NormalBlending,
    };
    if (T.MeshBasicNodeMaterial && T.TSL) {   // three.webgpu.js: node materials drop vertex alpha unless asked for it
      this.mat = new T.MeshBasicNodeMaterial(p);
      const X = T.TSL, tex = X.texture(map), e = X.attribute('erode', 'float');
      this.mat.colorNode = X.vec4(tex.rgb, tex.a.mul(X.smoothstep(e.sub(1), e.sub(0.65), tex.a))).mul(X.attribute('color', 'vec4'));
    } else {
      this.mat = new T.MeshBasicMaterial({...p, map, vertexColors: true});
      const uvName = parseInt(T.REVISION) < 151 ? 'vUv' : 'vMapUv';
      this.mat.onBeforeCompile = (sh) => {
        sh.vertexShader = 'attribute float erode;\nvarying float vErode;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvErode = erode;');
        sh.fragmentShader = 'varying float vErode;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= smoothstep(vErode - 1.0, vErode - 0.65, texture2D(map, ' + uvName + ').a);');
      };
      this.mat.customProgramCacheKey = () => 'shuriken';
    }
    this.mesh = new T.Mesh(g, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false;
    this.mesh.matrixAutoUpdate = false;
  }
  flush() {
    const g = this.geo, n = this.n;
    this.mesh.visible = n > 0;
    g.setDrawRange(0, n * 6);
    if (n) for (const [k, w] of [['position', 12], ['uv', 8], ['color', 16], ['erode', 4]]) {
      const a = g.attributes[k];
      if (a.clearUpdateRanges) { a.clearUpdateRanges(); a.addUpdateRange(0, n * w); }
      a.needsUpdate = true;
    }
    this.n = 0;
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}

// particle record layout in the flat store
const PX = 0, PY = 1, PZ = 2, VX = 3, VY = 4, VZ = 5, AGE = 6, LIFE = 7, SX = 8, SY = 9, ROT = 10,
  CR = 11, CG = 12, CB = 13, CA = 14, R0 = 15, R1 = 16, R2 = 17, R3 = 18, RS = 19, AX = 20, AY = 21, AZ = 22, DM = 23, F = 24;

class EmitterState {
  constructor(sys, inst, def) {
    this.sys = sys; this.inst = inst; this.d = def;
    this.cap = Math.min(def.max ?? 256, sys.emitterCap);
    this.p = new Float32Array(this.cap * F); this.n = 0;
    this.t = -curve(def.delay ?? 0, 0, inst.rnd()); this.acc = 0; this.bi = 0; this.fired = []; this.cycle = 0;
    this.last = null; this.batch = def.render && (def.render.tex || def.render.rect) ? sys._batch(inst.fx, def.render) : null;
  }
  emit(count, burst = false) {
    const d = this.d, I = this.inst, rnd = I.rnd, dur = d.duration || 1, et = Math.min(1, Math.max(0, this.t / dur));
    const sp = [0, 0, 0], dir = [0, 0, 0], tr = d.t || {}, ts = tr.s || [1, 1, 1], world = d.space === 'world';
    const asked = count;
    count = Math.round(count * this.sys.density + (rnd() - 0.5) * (this.sys.density < 1 ? 0.99 : 0));
    if (burst && asked >= 1 && count < 1) count = 1;   // thinning must not delete a one-particle flash or flipbook
    for (let k = 0; k < count; k++) {
      if (this.n >= this.cap || this.sys.live >= this.sys.maxParticles) { this.sys.dropped++; return; }
      const s = d.shape;
      sampleShape(s, rnd, sp, dir);
      if (s) {
        const ss = s.scale || [1, 1, 1];
        sp[0] *= ss[0]; sp[1] *= ss[1]; sp[2] *= ss[2];
        eulerUnity(sp, s.rot); eulerUnity(dir, s.rot);
        if (s.pos) { sp[0] += s.pos[0]; sp[1] += s.pos[1]; sp[2] += s.pos[2]; }
        if (s.randomDir) {
          const z = rnd() * 2 - 1, a = rnd() * 2 * Math.PI, q = Math.sqrt(1 - z * z), m = s.randomDir;
          dir[0] += (q * Math.cos(a) - dir[0]) * m; dir[1] += (q * Math.sin(a) - dir[1]) * m; dir[2] += (z - dir[2]) * m;
        }
      }
      sp[0] *= ts[0]; sp[1] *= ts[1]; sp[2] *= ts[2];
      rotQ(sp, tr.q); rotQ(dir, tr.q);
      const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
      const speed = curve(d.speed, et, rnd()) * (tr.vs ?? 1) / dl;
      if (tr.p) { sp[0] += tr.p[0]; sp[1] += tr.p[1]; sp[2] += tr.p[2]; }
      // Unity (left-handed) -> three (right-handed)
      sp[2] = -sp[2]; dir[2] = -dir[2];
      const o = this.n * F, p = this.p;
      let vx = dir[0] * speed, vy = dir[1] * speed, vz = dir[2] * speed;
      if (world) {
        const e = I.m.elements, x = sp[0], y = sp[1], z = sp[2], a = vx, b = vy, c = vz;
        sp[0] = e[0] * x + e[4] * y + e[8] * z + e[12]; sp[1] = e[1] * x + e[5] * y + e[9] * z + e[13]; sp[2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        vx = e[0] * a + e[4] * b + e[8] * c; vy = e[1] * a + e[5] * b + e[9] * c; vz = e[2] * a + e[6] * b + e[10] * c;
      }
      p[o + PX] = sp[0]; p[o + PY] = sp[1]; p[o + PZ] = sp[2]; p[o + VX] = vx; p[o + VY] = vy; p[o + VZ] = vz;
      p[o + AGE] = 0; p[o + LIFE] = Math.max(1e-3, curve(d.life ?? 1, et, rnd()));
      const rs = rnd(), size = curve(d.size ?? 1, et, rs) * (tr.ss ?? 1);
      p[o + SX] = size; p[o + SY] = d.sizeY !== undefined ? curve(d.sizeY, et, rs) * (tr.ss ?? 1) : size;
      let rot = curve(d.rot ?? 0, et, rnd());
      if (d.flipRot && rnd() < d.flipRot) rot = -rot;
      p[o + ROT] = rot;
      const c4 = color(d.color, et, rnd(), _c);
      p[o + CR] = c4[0]; p[o + CG] = c4[1]; p[o + CB] = c4[2]; p[o + CA] = c4[3];
      p[o + R0] = rnd(); p[o + R1] = rnd(); p[o + R2] = rnd(); p[o + R3] = rnd(); p[o + RS] = rs;
      p[o + AX] = p[o + AY] = p[o + AZ] = 0; p[o + DM] = 1;
      this.n++; this.sys.live++;
    }
  }
  step(dt) {
    const d = this.d, I = this.inst;
    dt *= d.simSpeed ?? 1;
    const t0 = this.t;
    this.t += dt;
    if (this.t >= 0 && !I.stopped) {
      const dur = d.duration || 1;
      const active = d.loop || t0 < dur;
      if (active) {
        const span = this.t - Math.max(0, t0);
        const rate = curve(d.rate ?? 0, Math.min(1, (this.t % dur) / dur), 0.5);
        this.acc += rate * span;
        if (d.rateDistance) {
          const e = I.m.elements;
          if (this.last) this.acc += d.rateDistance * Math.hypot(e[12] - this.last[0], e[13] - this.last[1], e[14] - this.last[2]) / I.scale;
          this.last = [e[12], e[13], e[14]];
        }
        const whole = Math.floor(this.acc);
        if (whole > 0) { this.acc -= whole; this.emit(whole); }
        const bs = d.bursts || [];
        const cyc = d.loop ? Math.floor(this.t / dur) : 0;
        if (cyc !== this.cycle) { this.cycle = cyc; this.fired.length = 0; }
        const lt = d.loop ? this.t - cyc * dur : this.t;
        for (let i = 0; i < bs.length; i++) {
          const b = bs[i], cycles = b.cycles || 1e9;
          let done = this.fired[i] || 0;
          while (done < cycles && b.time + done * (b.interval || 0.01) <= lt && b.time + done * (b.interval || 0.01) < dur + 1e-6) {
            if (I.rnd() < (b.p ?? 1)) this.emit(Math.round(curve(b.count, 0, I.rnd())), true);
            done++;
          }
          this.fired[i] = done;
        }
      }
    }
    const p = this.p, world = d.space === 'world';
    const grav = d.gravity, lim = d.limit, vel = d.vel, force = d.force, noise = d.noise;
    for (let i = this.n - 1; i >= 0; i--) {
      const o = i * F;
      p[o + AGE] += dt;
      if (p[o + AGE] >= p[o + LIFE]) {
        const l = --this.n; this.sys.live--;
        if (i !== l) p.copyWithin(o, l * F, l * F + F);
        continue;
      }
      const u = p[o + AGE] / p[o + LIFE];
      if (grav) {
        const g = -G * curve(grav, u, p[o + R0]) * dt;
        if (world) p[o + VY] += g * I.scale;
        else { p[o + VX] += I.down[0] * g; p[o + VY] += I.down[1] * g; p[o + VZ] += I.down[2] * g; }
      }
      if (force) {
        p[o + VX] += curve(force.x, u, p[o + R1]) * dt; p[o + VY] += curve(force.y, u, p[o + R1]) * dt; p[o + VZ] -= curve(force.z, u, p[o + R1]) * dt;
      }
      let ax = 0, ay = 0, az = 0, sm = 1;
      if (vel) {
        const r = p[o + R3];
        _v3[0] = curve(vel.x, u, r); _v3[1] = curve(vel.y, u, r); _v3[2] = curve(vel.z, u, r);
        rotQ(_v3, vel.q);
        ax = _v3[0]; ay = _v3[1]; az = -_v3[2];
        if (vel.radial) {
          const l = Math.hypot(p[o + PX], p[o + PY], p[o + PZ]) || 1, q = curve(vel.radial, u, r) / l;
          ax += p[o + PX] * q; ay += p[o + PY] * q; az += p[o + PZ] * q;
        }
        if (vel.speed !== undefined) sm = curve(vel.speed, u, r);
      }
      if (noise) {
        const f = noise.freq ?? 0.5, sc = (noise.scroll ?? 0) * this.t, s = curve(noise.strength ?? 1, u, p[o + R2]);
        ax += s * Math.sin(p[o + PY] * f * 6.1 + p[o + R0] * 6.28 + sc); ay += s * Math.sin(p[o + PZ] * f * 5.3 + p[o + R1] * 6.28 + sc); az += s * Math.sin(p[o + PX] * f * 4.7 + p[o + R2] * 6.28 + sc);
      }
      ax *= sm; ay *= sm; az *= sm;
      let k = 1;
      if (lim) {   // Unity limits the particle's whole velocity, velocity-over-lifetime included
        const s = Math.hypot(p[o + VX] * sm + ax, p[o + VY] * sm + ay, p[o + VZ] * sm + az), max = curve(lim.max, u, p[o + R2]);
        if (s > max && s > 1e-6) k = (s + (max - s) * (1 - Math.pow(1 - (lim.dampen ?? 1), dt * 30))) / s;
        p[o + VX] *= k; p[o + VY] *= k; p[o + VZ] *= k; ax *= k; ay *= k; az *= k;
        if (lim.drag) {   // drag is remembered per particle, and by default grows with size and speed, as in Unity
          let rate = curve(lim.drag, u, p[o + R2]);
          if (lim.bySize) { const sz = p[o + SX] * (d.sizeLife !== undefined ? curve(d.sizeLife, u, p[o + RS]) : 1) / 2; rate *= Math.PI * sz * sz; }
          if (lim.byVel) rate *= s * p[o + DM];
          const m = p[o + DM] *= Math.exp(-rate * dt);
          p[o + AX] = m;
          ax = (p[o + VX] * sm + ax) * m - p[o + VX] * sm; ay = (p[o + VY] * sm + ay) * m - p[o + VY] * sm; az = (p[o + VZ] * sm + az) * m - p[o + VZ] * sm;
        }
      }
      p[o + AX] = ax + p[o + VX] * (sm - 1); p[o + AY] = ay + p[o + VY] * (sm - 1); p[o + AZ] = az + p[o + VZ] * (sm - 1);
      p[o + PX] += (p[o + VX] + p[o + AX]) * dt; p[o + PY] += (p[o + VY] + p[o + AY]) * dt; p[o + PZ] += (p[o + VZ] + p[o + AZ]) * dt;
      if (d.spin !== undefined) p[o + ROT] += curve(d.spin, u, p[o + R1]) * dt;
    }
  }
  get done() {
    if (this.n) return false;
    if (this.inst.stopped) return true;
    return !this.d.loop && this.t > (this.d.duration || 1);
  }
  draw(cam) {
    const B = this.batch;
    if (!B || !this.n) return;
    const d = this.d, I = this.inst, R = d.render, p = this.p, e = I.m.elements, world = d.space === 'world';
    const sheet = d.sheet, tx = sheet ? sheet.x : 1, ty = sheet ? sheet.y : 1, tint = R.tint || [1, 1, 1, 1], gain = (R.gain ?? 1) * I.gain;
    const piv = R.pivot || [0, 0], maxS = R.maxSize ? R.maxSize * 2 * cam.tan : 0, sscale = I.scale;
    for (let i = 0; i < this.n && B.n < B.cap; i++) {
      const o = i * F, u = p[o + AGE] / p[o + LIFE];
      let x = p[o + PX], y = p[o + PY], z = p[o + PZ], vx = p[o + VX] + p[o + AX], vy = p[o + VY] + p[o + AY], vz = p[o + VZ] + p[o + AZ];
      if (!world) {
        const a = x, b = y, c = z, q = vx, r = vy, s = vz;
        x = e[0] * a + e[4] * b + e[8] * c + e[12]; y = e[1] * a + e[5] * b + e[9] * c + e[13]; z = e[2] * a + e[6] * b + e[10] * c + e[14];
        vx = e[0] * q + e[4] * r + e[8] * s; vy = e[1] * q + e[5] * r + e[9] * s; vz = e[2] * q + e[6] * r + e[10] * s;
      }
      let w = p[o + SX] * sscale, h = p[o + SY] * sscale;
      if (d.sizeLife !== undefined) {
        const k = curve(d.sizeLife, u, p[o + RS]);
        w *= k; h *= d.sizeLifeY !== undefined ? curve(d.sizeLifeY, u, p[o + RS]) : k;
      }
      if (w === 0 || h === 0) continue;
      let rx, ry, rz, ux, uy, uz, ox = 0, oy = 0, oz = 0;
      const mode = R.mode || 'billboard';
      if (mode === 'stretch') {
        const sp = Math.hypot(vx, vy, vz);
        const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
        let ax = vx, ay = vy, az = vz;
        if (sp < 1e-5) { ax = cam.u[0]; ay = cam.u[1]; az = cam.u[2]; } else { ax /= sp; ay /= sp; az /= sp; }
        let sx = ay * dz - az * dy, sy = az * dx - ax * dz, sz = ax * dy - ay * dx;
        const sl = Math.hypot(sx, sy, sz) || 1;
        const len = Math.abs(w * (R.length ?? 2) + sp * (R.speedScale ?? 0));
        // texture U runs along the motion, head at the particle
        rx = ax * len; ry = ay * len; rz = az * len;
        ux = sx / sl * h; uy = sy / sl * h; uz = sz / sl * h;
        ox = -rx * 0.5; oy = -ry * 0.5; oz = -rz * 0.5;
      } else {
        const a = -p[o + ROT], c = Math.cos(a), s = Math.sin(a);
        let R0x, R0y, R0z, U0x, U0y, U0z;
        if (mode === 'horizontal') { R0x = 1; R0y = 0; R0z = 0; U0x = 0; U0y = 0; U0z = -1; }
        else if (mode === 'vertical') { const l = Math.hypot(cam.r[0], cam.r[2]) || 1; R0x = cam.r[0] / l; R0y = 0; R0z = cam.r[2] / l; U0x = 0; U0y = 1; U0z = 0; }
        else { R0x = cam.r[0]; R0y = cam.r[1]; R0z = cam.r[2]; U0x = cam.u[0]; U0y = cam.u[1]; U0z = cam.u[2]; }
        if (maxS && mode === 'billboard') {
          const lim = maxS * Math.hypot(x - cam.x, y - cam.y, z - cam.z), big = Math.max(w, h);
          if (big > lim) { w *= lim / big; h *= lim / big; }
        }
        rx = (R0x * c + U0x * s) * w; ry = (R0y * c + U0y * s) * w; rz = (R0z * c + U0z * s) * w;
        ux = (U0x * c - R0x * s) * h; uy = (U0y * c - R0y * s) * h; uz = (U0z * c - R0z * s) * h;
      }
      x += ox - piv[0] * rx - piv[1] * ux; y += oy - piv[0] * ry - piv[1] * uy; z += oz - piv[0] * rz - piv[1] * uz;
      const q = B.n * 12, P = B.pos;
      P[q] = x - (rx + ux) / 2; P[q + 1] = y - (ry + uy) / 2; P[q + 2] = z - (rz + uz) / 2;
      P[q + 3] = x + (rx - ux) / 2; P[q + 4] = y + (ry - uy) / 2; P[q + 5] = z + (rz - uz) / 2;
      P[q + 6] = x + (rx + ux) / 2; P[q + 7] = y + (ry + uy) / 2; P[q + 8] = z + (rz + uz) / 2;
      P[q + 9] = x - (rx - ux) / 2; P[q + 10] = y - (ry - uy) / 2; P[q + 11] = z - (rz - uz) / 2;
      let u0 = 0, v0 = 0, du = 1, dv = 1;
      if (sheet) {
        const row = sheet.row !== undefined, total = row ? tx : tx * ty;
        let f = curve(sheet.frame ?? {k: [[0, 0, 1, 1], [1, 1, 1, 1]]}, u, p[o + R0]) * (sheet.cycles ?? 1);
        f = (f >= 1 ? (f % 1 || 0.999999) : f) * total + curve(sheet.start ?? 0, u, p[o + R1]) * total;
        let fi = Math.floor(f) % total;
        if (row) fi += (sheet.row < 0 ? Math.floor(p[o + R2] * ty) : sheet.row) * tx;
        du = 1 / tx; dv = 1 / ty; u0 = (fi % tx) * du; v0 = 1 - (Math.floor(fi / tx) + 1) * dv;
      }
      if (R.rect) { const k = R.rect; u0 = k[0] + u0 * k[2]; v0 = 1 - k[1] - k[3] + v0 * k[3]; du *= k[2]; dv *= k[3]; }
      const t = B.n * 8, U = B.uv;
      U[t] = u0; U[t + 1] = v0; U[t + 2] = u0 + du; U[t + 3] = v0; U[t + 4] = u0 + du; U[t + 5] = v0 + dv; U[t + 6] = u0; U[t + 7] = v0 + dv;
      const glow = gain * (d.glow !== undefined ? 1 + 0.15 * Math.max(0, curve(d.glow, u, p[o + R1])) : 1);
      const er = d.erode !== undefined ? curve(d.erode, u, p[o + R2]) : 0;
      B.ero.fill(er, B.n * 4, B.n * 4 + 4);
      const col = color(d.colorLife, u, p[o + R3], _c);
      const cr = toLinear(Math.min(1, col[0] * p[o + CR])) * tint[0] * glow * Math.max(1, p[o + CR]);
      const cg = toLinear(Math.min(1, col[1] * p[o + CG])) * tint[1] * glow * Math.max(1, p[o + CG]);
      const cb = toLinear(Math.min(1, col[2] * p[o + CB])) * tint[2] * glow * Math.max(1, p[o + CB]);
      const ca = Math.min(1, col[3] * p[o + CA] * tint[3]) * I.opacity, C = B.col, k = B.n * 16;
      for (let j = 0; j < 16; j += 4) { C[k + j] = cr * I.tint[0]; C[k + j + 1] = cg * I.tint[1]; C[k + j + 2] = cb * I.tint[2]; C[k + j + 3] = ca; }
      B.n++;
    }
  }
}
const _c = [1, 1, 1, 1], _v3 = [0, 0, 0];

class Instance {
  constructor(sys, fx, o) {
    const T = sys.T;
    this.sys = sys; this.fx = fx; this.stopped = false; this.dead = false;
    this.rnd = mulberry32(o.seed ?? (Math.random() * 4294967296) >>> 0);
    this.position = new T.Vector3(); this.quaternion = new T.Quaternion();
    if (o.position) Array.isArray(o.position) ? this.position.fromArray(o.position) : this.position.copy(o.position);
    if (o.quaternion) this.quaternion.copy(o.quaternion);
    this.scale = o.scale ?? 1; this.speed = o.speed ?? 1; this.follow = o.follow || null;
    this.tint = o.tint ? [o.tint[0], o.tint[1], o.tint[2]] : [1, 1, 1];
    this.gain = o.gain ?? 1; this.opacity = o.opacity ?? 1;
    this.m = new T.Matrix4(); this.down = [0, 1, 0]; this._s = new T.Vector3(); this._q = new T.Quaternion();
    this._matrix();
    this.emitters = fx.def.emitters.map((d) => new EmitterState(sys, this, d));
  }
  _matrix() {
    if (this.follow) {
      this.follow.updateWorldMatrix(true, false);
      this.follow.matrixWorld.decompose(this.position, this.quaternion, this._s);
    }
    this.m.compose(this.position, this.quaternion, this._s.setScalar(this.scale));
    // world +Y expressed in the effect's own axes, for gravity on locally simulated particles
    this._q.copy(this.quaternion).invert();
    const v = this._s.set(0, 1, 0).applyQuaternion(this._q);
    this.down[0] = v.x; this.down[1] = v.y; this.down[2] = v.z;
  }
  /** Stop emitting; particles already out finish their lives. stop(true) removes them now. */
  stop(now = false) {
    this.stopped = true;
    if (now) for (const e of this.emitters) { this.sys.live -= e.n; e.n = 0; }
    return this;
  }
}

export class Shuriken {
  /**
   * @param T      the three.js namespace
   * @param opts   parent: Object3D the draw meshes are added to (the scene; keep it untransformed)
   *               maxParticles: alive at once, all effects (default 2400, 700 on a touch device)
   *               density: multiplies every emission count (default 1, 0.55 on a touch device)
   *               maxEffects: playing at once; the oldest is dropped (default 48, 16 on touch)
   *               depthTest: default true
   */
  constructor(T, opts = {}) {
    const phone = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.T = T; this.parent = opts.parent || null;
    toLinear = T.SRGBColorSpace ? srgbToLinear : (v) => v;   // before r152 three draws in gamma space
    this.maxParticles = opts.maxParticles ?? (phone ? 700 : 2400);
    this.density = opts.density ?? (phone ? 0.55 : 1);
    this.maxEffects = opts.maxEffects ?? (phone ? 16 : 48);
    this.emitterCap = opts.emitterCap ?? (phone ? 128 : 512);
    this.depthTest = opts.depthTest ?? true;
    this.effects = new Map(); this.batches = new Map(); this.playing = []; this.live = 0; this.dropped = 0;
    this._order = opts.renderOrder ?? 10;
    this._v = new T.Vector3();
  }
  /** Fetch an effect's JSON and its textures (paths in the JSON are relative to the JSON). */
  async load(name, url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`vfx: ${res.status} for ${url}`);
    const def = await res.json(), base = new URL(url, typeof location !== 'undefined' ? location.href : undefined);
    const loader = new this.T.TextureLoader(), maps = {};
    await Promise.all(Object.entries(def.textures || {}).map(async ([id, file]) => {
      maps[id] = await loader.loadAsync(new URL(file, base).href);
    }));
    return this.register(name, def, maps);
  }
  /** Register an effect whose textures you already have: maps = {id: THREE.Texture}. */
  register(name, def, maps) {
    for (const [id, t] of Object.entries(maps)) {
      if (this.T.SRGBColorSpace) t.colorSpace = this.T.SRGBColorSpace;
      if ((def.pixelated || []).includes(id)) { t.magFilter = t.minFilter = this.T.NearestFilter; t.generateMipmaps = false; }
    }
    this.effects.set(name, {name, def, maps});
    return this;
  }
  _batch(fx, R) {
    // an emitter with a rect draws from its family's packed atlas: the whole family is one draw call per blend mode
    const atlas = !!R.rect, tex = atlas ? 'atlas' : R.tex, map = fx.maps[tex];
    if (!map) throw new Error(`vfx: effect "${fx.name}" has no texture "${tex}"`);
    const key = atlas ? map.uuid + '|' + R.blend : fx.name + '|' + R.tex + '|' + R.blend + '|' + (R.order ?? 0);
    let b = this.batches.get(key);
    if (!b) {
      const order = atlas ? (R.blend === 'add' ? 0.5 : 0) : (R.order ?? 0) * 0.01;
      b = new Batch(this.T, map, R.blend, atlas ? this.maxParticles : this.emitterCap * 2, this._order + order, {depthTest: this.depthTest});
      this.batches.set(key, b);
      if (this.parent) this.parent.add(b.mesh);
    }
    return b;
  }
  /** Start an effect. Options: position, quaternion, scale, speed, tint [r,g,b], gain, opacity, follow (Object3D), seed. */
  play(name, opts = {}) {
    const fx = this.effects.get(name);
    if (!fx) throw new Error(`vfx: no effect "${name}" (load or register it first)`);
    if (this.playing.length >= this.maxEffects) this.playing.shift().stop(true);
    const i = new Instance(this, fx, opts);
    this.playing.push(i);
    return i;
  }
  /** Build every batch and its shader now (behind a loading screen), so the first explosion does not hitch. */
  warm(renderer, scene, camera) {
    for (const [name, fx] of this.effects) for (const e of fx.def.emitters) if (e.render && (e.render.tex || e.render.rect)) this._batch(fx, e.render);
    for (const b of this.batches.values()) b.mesh.visible = true;
    const p = renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve(renderer.compile(scene, camera));
    return Promise.resolve(p).then(() => { for (const b of this.batches.values()) b.mesh.visible = false; });
  }
  update(dt, camera) {
    dt = Math.min(dt, 0.1);
    camera.updateMatrixWorld();
    const e = camera.matrixWorld.elements;
    const cam = {r: [e[0], e[1], e[2]], u: [e[4], e[5], e[6]], x: e[12], y: e[13], z: e[14],
      tan: camera.isPerspectiveCamera ? Math.tan(camera.fov * D2R / 2) / camera.zoom : 0};
    for (let k = this.playing.length - 1; k >= 0; k--) {
      const I = this.playing[k];
      if (I.follow) I._matrix();
      let done = true;
      for (const em of I.emitters) { em.step(dt * I.speed); if (!em.done) done = false; }
      if (done) { I.dead = true; this.playing.splice(k, 1); }
    }
    for (const I of this.playing) for (const em of I.emitters) em.draw(cam);
    for (const b of this.batches.values()) b.flush();
  }
  clear() { for (const i of this.playing) i.stop(true); this.playing.length = 0; this.live = 0; for (const b of this.batches.values()) b.flush(); }
  dispose() {
    this.clear();
    for (const b of this.batches.values()) { b.mesh.removeFromParent(); b.dispose(); }
    for (const fx of this.effects.values()) for (const t of Object.values(fx.maps)) t.dispose();
    this.batches.clear(); this.effects.clear();
  }
}
