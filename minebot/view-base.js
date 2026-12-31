// The big rock, drawn: the ground (ground-base.js), the four sides of the base and what stands on them, six kinds of pirate, rails, shells, broken bits, and the
// two cameras. view3d.js owns the renderer, the light and the robot; it calls make(level) once, then update() every frame while a big rock is played.
import * as THREE from 'three';
import {Vox} from '../kit/voxel.js';
import {BASE} from './game.js';
import {sideAt, BUILD, LEVELS, PULSE, spot, frontOf, KINDS} from './base.js';
import {hash, wallVox, gunVox, mortarVox, coilVox, lampVox, foeVox, coreVox, FOE_KINDS} from './models-base.js';
import {U, X, Z, LOOK, makeGround} from './ground-base.js';

const wrap = (a) => { while (a > Math.PI) a -= 6.2832; while (a < -Math.PI) a += 6.2832; return a; };
const FSIZE = {raider: 0.062, runner: 0.064, armour: 0.066, sneak: 0.063, ram: 0.07, boss: 0.092}, FHIGH = {raider: 0.28, runner: 0.34, armour: 0.2, sneak: 0.3, ram: 0.12, boss: 0.35};

export function createBigView({scene, cam, glow, solid, lit, voxelMaterial, glowTex, oreGeo}) {
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  const D = new THREE.Object3D(), col = new THREE.Color(), BX = X(BASE.x), BZ = Z(BASE.y);
  const add = (o) => { root.add(o); return o; }, soft = (color, opacity, o = {}) => new THREE.MeshBasicMaterial({color, transparent: true, opacity, depthWrite: false, fog: false, ...o}), ADD = {blending: THREE.AdditiveBlending};
  const mesh = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; return add(m); };
  // their own shadow material: shared with the single things it would be set up anew several times a frame
  const DEPTH = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking});
  const inst = (geo, n, mat, shadow) => { const m = mesh(geo, mat, n); m.castShadow = !!shadow; if (shadow) m.customDepthMaterial = DEPTH; m.receiveShadow = true; for (let i = 0; i < n; i++) m.setColorAt(i, col.setRGB(1, 1, 1)); return m; };
  // plates and lights of one model in ONE geometry, so a pirate or a gun is one draw: a glow value on every corner says how much of the light falling on it counts
  const glowMat = (o) => { const m = voxelMaterial(THREE, o); m.onBeforeCompile = (q) => { q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;'); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, diffuseColor.rgb * 1.9, vGlow);\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'mb-glow'; return m; };
  // parts: [blocks, size, glows, matrix, origin]
  const whole = (parts) => { const P = [], N = [], C = [], G = [], I = []; for (const [v, size, isLit, mat, center = false] of parts) { const g = v.geometry(THREE, {size, jitter: isLit ? 0 : 0.04, seed: 5, center}), at = P.length / 3; if (mat) g.applyMatrix4(mat); for (const k of [[P, 'position'], [N, 'normal'], [C, 'color']]) for (const x of g.attributes[k[1]].array) k[0].push(x); const n = g.attributes.position.count; for (let i = 0; i < n; i++) G.push(isLit ? 1 : 0); if (g.index) for (const i of g.index.array) I.push(at + i); else for (let i = 0; i < n; i++) I.push(at + i); g.dispose(); }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, C.length / (P.length / 3))); o.setAttribute('glow', new THREE.Float32BufferAttribute(G, 1)); o.setIndex(I); return o; };
  const shift = (x, y, z, rz = 0) => new THREE.Matrix4().makeRotationZ(rz).setPosition(x, y, z), PLATE = glowMat(), FOEM = glowMat({fog: false});
  const flush = (m) => { m.visible = m.count > 0; if (!m.count) return; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; };
  const push = (m, x, y, z, ry = 0, s = 1, rz = 0, sy = s) => { if (m.count >= m.instanceMatrix.count) return -1; D.position.set(x, y, z); D.rotation.set(0, ry, rz); D.scale.set(s, sy, s); D.updateMatrix(); m.setMatrixAt(m.count, D.matrix); return m.count++; };
  // a pirate: turned where it goes, then rolled to the side (rx), then nose up or down (rz)
  const E = new THREE.Object3D(); E.rotation.order = 'YXZ'; const pushF = (m, x, y, z, ry, rx, rz, s = 1, sy = s) => { if (m.count >= m.instanceMatrix.count) return -1; E.position.set(x, y, z); E.rotation.set(rx, ry, rz); E.scale.set(s, sy, s); E.updateMatrix(); m.setMatrixAt(m.count, E.matrix); return m.count++; };
  const pushM = (m, mat) => { if (m.count >= m.instanceMatrix.count) return -1; m.setMatrixAt(m.count, mat); return m.count++; };
  /* what stands on the sides */
  const S = {wall: [0, 1, 2].map((l) => { const [a, b] = wallVox(l); return inst(whole([[a, 0.06], [b, 0.06, 1]]), 28, PLATE, true); }),
    gun: [0, 1, 2].map((l) => { const [a, h, b] = gunVox(l), up = shift(-0.18, 0.2 + l * 0.05, -0.18); return inst(whole([[a, 0.06, 0, null, 'bottom'], [h, 0.06, 0, up], [b, 0.06, 1, up]]), 8, PLATE, true); }),
    mortar: [0, 1, 2].map((l) => { const [a, h, b] = mortarVox(l), up = shift(0, 0.16, 0, -0.42); return inst(whole([[a, 0.058], [h, 0.058, 0, up], [b, 0.058, 1, up]]), 4, PLATE); }), trap: [0, 1, 2].map((l) => { const [a, b] = coilVox(l); return inst(whole([[a, 0.055], [b, 0.055, 1]]), 20, PLATE); }), lamp: [0, 1].map((l) => { const [a, b] = lampVox(l); return inst(whole([[a, 0.055], [b, 0.055, 1]]), 4, PLATE); })};
  const everyInst = [S.wall, S.gun, S.mortar, S.trap, S.lamp].flat();
  // only the heavy ones throw a real shadow; the small ones get a soft spot (shadows(), one draw for all of them)
  const HEAVY = {armour: 1, ram: 1, boss: 1}, foes = {}; let eyes = null;
  for (const k of FOE_KINDS) { const [a, b] = foeVox(k), n = k === 'boss' ? 3 : 40, bb = a.bounds(), q = FSIZE[k], mid = shift(-(bb.min[0] + bb.max[0] + 1) / 2 * q, 0, -(bb.min[2] + bb.max[2] + 1) / 2 * q); foes[k] = {s: inst(whole([[a, q, 0, mid], [b, q, 1, mid]]), n, FOEM, HEAVY[k]), r: (bb.max[0] - bb.min[0]) * q / 2}; if (k === 'sneak') eyes = inst(whole([[b, q, 1, mid]]), 20, FOEM); }
  const oreM = {}; for (const k of KINDS) oreM[k] = mesh(k === 'core' ? coreVox().geometry(THREE, {size: 0.045, jitter: 0, seed: 3, center: 'bottom'}) : oreGeo(k), new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false}), 48);
  /* bits that fly: plates of broken pirates and walls */
  const NB = 220, bits = Array.from({length: NB}, () => ({t: 9, life: 0})), bitM = mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({fog: false}), NB); for (let i = 0; i < NB; i++) bitM.setColorAt(i, col.set(0xffffff)); let bi = 0;
  const burst = (x, y, h, n, cols, pow = 1) => { for (let i = 0; i < n; i++) { const b = bits[bi = (bi + 1) % NB], a = Math.random() * 6.283, s = (0.6 + Math.random() * 1.9) * pow; Object.assign(b, {x: X(x), y: h, z: Z(y), vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 1.6 + Math.random() * 3 * pow, s: 0.05 + Math.random() * 0.09 * pow, t: 0, life: 0.7 + Math.random() * 0.7, r: Math.random() * 6, c: cols[i % cols.length]}); } };
  const shellM = mesh(new THREE.IcosahedronGeometry(0.1, 0), new THREE.MeshBasicMaterial({color: 0xffc060, toneMapped: false, fog: false}), 16);
  const arcM = mesh(new THREE.BoxGeometry(1, 0.03, 0.03), soft(0x9af4ff, 0.85, {...ADD, toneMapped: false}), 60);
  const ringM = add(new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 72).rotateX(-Math.PI / 2), soft(0x7df3ff, 0, ADD))); ringM.position.set(BX, 0.2, BZ); let ringT = 9;
  const shield = add(new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14, 0, 6.2832, 0, 1.5708), soft(0x5fd8ff, 0, {...ADD, side: THREE.DoubleSide, forceSinglePass: true}))); shield.position.set(BX, 0, BZ);
  const pools = [0, 1, 2, 3].map(() => { const m = add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), soft(0xffdf9a, 0.34, {...ADD, map: glowTex}))); m.visible = false; m.renderOrder = 1; return m; });
  const lampG = [0, 1, 2, 3].map(() => { const s = glow(0, 0, 0, 0xffe9b0, 1.1, 0.7, root); s.visible = false; return s; }), cloakG = Array.from({length: 14}, () => { const s = glow(0, 0, 0, 0x9a5cff, 0.7, 0.35, root); s.visible = false; return s; });
  // the plan on the ground: where the next things would stand, on the side the player builds on
  const pads = mesh(new THREE.RingGeometry(0.26, 0.31, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), soft(0x7df3ff, 0.6), 12);
  const sideM = add(new THREE.Mesh(new THREE.RingGeometry(3.98, 4.08, 40, 1, -Math.PI / 4 + 0.05, Math.PI / 2 - 0.1).rotateX(-Math.PI / 2), soft(0xffd166, 0.75))); sideM.position.set(BX, 0.03, BZ);
  /* rails */
  const railM = {slp: mesh(new THREE.BoxGeometry(0.1, 0.05, 0.5), new THREE.MeshLambertMaterial({color: 0x6a4a34}), 420), bar: mesh(new THREE.BoxGeometry(1, 0.05, 0.05), new THREE.MeshLambertMaterial({color: 0xb9c6e0}), 840), post: mesh(new THREE.BoxGeometry(0.07, 0.5, 0.07), new THREE.MeshLambertMaterial({color: 0x55607f}), 90), top: mesh(new THREE.BoxGeometry(0.11, 0.09, 0.11), new THREE.MeshBasicMaterial({color: 0x7df3ff, toneMapped: false}), 90)}, railAll = Object.values(railM);
  let odd = false, oreN = false, oddT = 0, level = -1, railSig = 'x'; const made = {}, mem = new Map(), gunYaw = new Map(), camS = {x: BX, z: BZ, k: 0, kick: 0, sx: 0, sy: 0, f: 0, fx: 0, fz: 0, w: 0, px: 0};
  function rails(w) {
    let sig = '', grow = false; for (const z in w.big.rails) { const a = Math.min(1, (w.t - w.big.rails[z].at) / 1.2); if (a < 1) grow = true; sig += z + a.toFixed(2); } if (sig === railSig) return; railSig = grow ? 'x' : sig;
    for (const m of railAll) m.count = 0;
    for (const z in w.big.rails) {
      const q = LEVELS[level].zones[z], dx = q.x - BASE.x, dy = q.y - BASE.y, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, ry = Math.atan2(-uy, ux), end = 118 + (L - 138) * Math.min(1, (w.t - w.big.rails[z].at) / 1.2); let n = 0;
      for (let s = 118; s < end; s += 13, n++) {
        const x = X(BASE.x + ux * s), zz = Z(BASE.y + uy * s), sx = Math.sin(ry), cz = Math.cos(ry); push(railM.slp, x, 0.03, zz, ry);
        for (const o of [-0.15, 0.15]) { D.position.set(x + sx * o + ux * 0.12, 0.075, zz + cz * o + uy * 0.12); D.rotation.set(0, ry, 0); D.scale.set(13 * U + 0.01, 1, 1); D.updateMatrix(); pushM(railM.bar, D.matrix); }
        if (n % 6 === 3) { push(railM.post, x + sx * 0.42, 0.25, zz + cz * 0.42, ry); push(railM.top, x + sx * 0.42, 0.53, zz + cz * 0.42, ry); }
      }
    }
    railAll.forEach(flush);
  }
  function arcs(x, z, x2, z2, py, hot) {   // one crackling line between two coils
    let px = x, pz = z, y0 = py; for (let q = 1; q <= 4; q++) {
      const u = q / 4, j = q < 4 ? 1 : 0, jx = j * (Math.random() - 0.5) * (hot ? 0.32 : 0.1), nx = x + (x2 - x) * u + jx, nz = z + (z2 - z) * u + jx, ny = py + j * (Math.random() - 0.5) * (hot ? 0.35 : 0.08), len = Math.max(1e-3, Math.hypot(nx - px, ny - y0, nz - pz));
      D.position.set((px + nx) / 2, (y0 + ny) / 2, (pz + nz) / 2); D.rotation.set(0, Math.atan2(-(nz - pz), nx - px), Math.asin(Math.max(-1, Math.min(1, (ny - y0) / len)))); D.scale.set(len, hot ? 1.6 : 0.7, hot ? 1.6 : 0.7); D.updateMatrix(); pushM(arcM, D.matrix); px = nx; pz = nz; y0 = ny;
    }
  }
  let arcN = false;
  function sides(w, dt, T) {
    const spark = arcN = !arcN; for (const m of everyInst) m.count = 0; if (spark) arcM.count = 0;   // the crackle between the coils jumps 15 times a second
    const grow = (b) => { const a = w.t - b.at; return a < 0.45 ? 0.35 + 1.5 * a + 0.35 * Math.sin(a * 7) : 1; }, tint = (m, i, b) => { if (i < 0) return; const q = b.hp <= 0 ? 0.3 : 0.62 + 0.38 * Math.min(1, b.hp / b.max * 1.3); m.setColorAt(i, col.setRGB(q, q, q)); };
    for (let s = 0; s < 4; s++) {
      const Q = w.big.sides[s], a0 = s * Math.PI / 2;
      { const b = Q.wall[0]; if (b) { const m = S.wall[b.lvl], dn = b.hp <= 0, gr = grow(b); for (let i = -3; i <= 3; i++) { const a = a0 + i * 0.205, x = BX + Math.cos(a) * BUILD.wall.r * U, z = BZ + Math.sin(a) * BUILD.wall.r * U, ry = -a + Math.PI / 2, low = dn ? 0.28 + hash(i, s, 2) * 0.2 : gr; tint(m, push(m, x, 0, z, ry + (dn ? (hash(i, s) - 0.5) * 0.5 : 0), 1, 0, low), b); } } }
      for (const b of Q.gun) if (b) {
        const m = S.gun[b.lvl], x = X(b.x), z = Z(b.y), dn = b.hp <= 0, t = b.fire, s2 = [1.15, 1.3, 1.45][b.lvl] * grow(b); let yaw = gunYaw.get(b) ?? -a0;
        yaw += t ? wrap(Math.atan2(-(Z(t.y) - z), X(t.x) - x) - yaw) * (1 - Math.exp(-14 * dt)) : wrap(-a0 - yaw) * (1 - Math.exp(-2 * dt)); gunYaw.set(b, yaw);
        { const kick = t ? -0.035 * Math.max(0, Math.sin(T * 38)) : 0; D.position.set(x + Math.cos(yaw) * kick, dn ? -0.06 : 0, z - Math.sin(yaw) * kick); D.rotation.set(dn ? 0.3 : 0, yaw, 0); D.scale.setScalar(s2); D.updateMatrix(); tint(m, pushM(m, D.matrix), b); }
      }
      for (const b of Q.mortar) if (b) { const m = S.mortar[b.lvl], x = X(b.x), z = Z(b.y), gr = grow(b) * 1.05, dn = b.hp <= 0, sh = Math.max(0, 1 - (w.t - (b.shot ?? -9)) * 4); D.position.set(x, dn ? -0.08 : 0, z); D.rotation.set(0, -a0, dn ? -0.3 : 0); D.scale.set(gr, gr * (1 - sh * 0.22), gr); D.updateMatrix(); tint(m, pushM(m, D.matrix), b); }
      { const b = Q.trap[0]; if (b) { const m = S.trap[b.lvl], gr = grow(b), py = 0.42 + b.lvl * 0.1, hot = w.pirates.some((p) => p.zap > w.t - 0.15 && Math.abs(wrap(Math.atan2(p.y - BASE.y, p.x - BASE.x) - a0)) < 0.8), P = (i) => [BX + Math.cos(a0 + i * 0.29) * BUILD.trap.r * U, BZ + Math.sin(a0 + i * 0.29) * BUILD.trap.r * U]; for (let i = -2; i <= 2; i++) { const [x, z] = P(i); push(m, x, 0, z, 0, gr); if (i < 2 && spark) { arcs(x, z, ...P(i + 1), py, hot); if (hot) arcs(x, z, ...P(i + 1), py * 0.7, hot); } } } }
      { const b = Q.lamp[0], on = !!b && b.hp > 0; pools[s].visible = on; lampG[s].visible = on; if (b) { const m = S.lamp[b.lvl], x = X(b.x), z = Z(b.y), gr = grow(b); tint(m, push(m, x, 0, z, a0, gr, on ? 0 : 0.5), b); if (on) { pools[s].position.set(BX + Math.cos(a0) * 3.9, 0.035, BZ + Math.sin(a0) * 3.9); pools[s].scale.set(7.4 + b.lvl, 1, 7.4 + b.lvl); lampG[s].position.set(x, 1.0 + b.lvl * 0.22, z); } } }
    }
    for (const m of everyInst) flush(m); if (spark) flush(arcM);
  }
  /* every kind goes its own way: [forward, sideways, up, turn, roll, nose] */
  const big1 = (p, q) => q.was - p.hp > 12, drop = (t) => (t < 0.62 ? 8 * (1 - (t / 0.62) ** 2) : 0.25 * Math.exp(-(t - 0.62) * 5) * Math.abs(Math.sin((t - 0.62) * 9)));
  function gait(p, q, T, st) {
    const u = T + p.id * 1.7, bite = !!p.bite; if (st) return [0, 0, 0.12, Math.sin(T * 9 + p.id) * 0.25, Math.sin(T * 24 + p.id) * 0.16, 0.3];
    if (p.kind === 'raider') return [bite ? Math.max(0, Math.sin(T * 10 + p.id)) * 0.14 : 0, 0, Math.sin(u * 2.6) * 0.05, 0, Math.sin(u * 2.6 + 1) * 0.2, Math.sin(u * 1.9) * 0.07];   // rolls like a boat in a swell
    if (p.kind === 'runner') { const h = Math.abs(Math.sin(u * 7)); return bite ? [h * 0.2, 0, h * 0.12, 0, 0, -0.15] : [0, Math.sin(u * 4) * 0.2, h * 0.17, Math.cos(u * 4) * 0.35, -Math.cos(u * 4) * 0.45, 0.12 - h * 0.2]; }   // hops and zigzags, leaning into every bend
    if (p.kind === 'armour') { const s = Math.sin(u * 3.4); return [bite ? Math.max(0, Math.sin(T * 5 + p.id)) * 0.12 : 0, 0, Math.abs(s) * 0.07 - 0.04, s * 0.06, s * 0.13, 0.02]; }   // stomps from side to side
    if (p.kind === 'sneak') return [bite ? Math.max(0, Math.sin(T * 14 + p.id)) * 0.2 : 0, Math.sin(u * 2.4) * 0.12, -0.14 + Math.sin(u * 1.3) * 0.03, Math.cos(u * 2.4) * 0.5, 0, -0.06];   // slides low, like a snake
    if (p.kind === 'ram') {   // backs off, then hits
      if (!bite) return [0, 0, Math.sin(u * 5) * 0.02, 0, Math.sin(u * 5) * 0.03, -0.1]; const v = (T * 0.85 + p.id * 0.37) % 1; if (v < (q.v ?? v)) api.slams.push(p); q.v = v; return v < 0.72 ? [-0.55 * Math.sin(v / 0.72 * 1.571), 0, 0, 0, 0, 0.07] : [-0.55 + 0.7 * ((v - 0.72) / 0.28) ** 2, 0, 0, 0, 0, -0.16]; }
    return [0, 0, Math.sin(T * 1.6) * 0.07, Math.sin(T * 0.7) * 0.04, Math.sin(T * 1.1) * 0.08, Math.sin(T * 1.6) * 0.04 + (p.aim ? 0.1 : 0)];
  }
  /* a beaten pirate does not vanish: it goes down in its own way, lies there and sinks */
  let fightS = -1, fightT = 0, lead = null;
  const falls = [], FALL = {raider: 1.1, runner: 0.95, armour: 1.6, sneak: 0.6, ram: 1.4, boss: 3.2};
  function fallen(dt) {
    for (let i = falls.length - 1; i >= 0; i--) {
      const f = falls[i], L = FALL[f.kind], F = foes[f.kind].s; f.t += dt; if (f.t >= L) { falls.splice(i, 1); continue; } const u = f.t / L, e = 1 - (1 - Math.min(1, u * 1.8)) ** 3, sink = Math.max(0, u - 0.7) / 0.3 * f.h; f.x += f.vx * dt; f.z += f.vz * dt; f.vx *= Math.exp(-3 * dt); f.vz *= Math.exp(-3 * dt);
      let y = f.y * (1 - e), rx = 0, rz = 0, s = 1, sy = 1;
      if (f.kind === 'raider') rx = f.s * 2.1 * e; else if (f.kind === 'runner') { rz = -f.t * 11 * (1 - u * 0.6); y = 0.1 + Math.abs(Math.sin(f.t * 8)) * 0.35 * (1 - u); } else if (f.kind === 'armour') { rz = 1.25 * e; y = 0.22 * e; } else if (f.kind === 'sneak') { s = 1 - u; sy = 1 + u * 3; y = f.y; } else if (f.kind === 'ram') { rz = -0.5 * e; rx = f.s * 0.9 * Math.max(0, e - 0.3); }
      else { rx = f.s * 0.75 * Math.min(1, u * 1.5) ** 2 + Math.sin(f.t * 40) * 0.03 * (1 - u); rz = -0.25 * u; y = f.y * (1 - u); if ((f.b = (f.b || 0) - dt) <= 0) { f.b = 0.26; burst(f.px + (Math.random() - 0.5) * 90, f.py + (Math.random() - 0.5) * 70, 0.8, 9, [0xffb347, 0x9a1c30, 0xd8a030, 0x15131e], 1.3); api.pops.push([f.px + (Math.random() - 0.5) * 80, f.py + (Math.random() - 0.5) * 60]); } }
      const i2 = pushF(F, f.x, y - sink, f.z, f.ry, rx, rz, s, sy); if (i2 >= 0) { const d = f.t < 0.09 ? 3 : Math.max(0.5, 1.05 - u * 0.7); F.setColorAt(i2, col.setRGB(d, d * 0.92, d * 0.88)); }
    }
  }
  let introS = null;
  function pirates(w, dt, T) { introS = api.introS;
    for (const k of FOE_KINDS) foes[k].s.count = 0; eyes.count = 0; let cg = 0; const live = new Set(w.pirates);
    for (const p of w.pirates) {
      let q = mem.get(p); const x = X(p.x), z = Z(p.y); if (!q) { q = {x, z, ry: Math.atan2(-(BZ - z), BX - x), hp: p.hp, was: p.hp, k: 0, f: 0}; mem.set(p, q); }
      q.x += (x - q.x) * (1 - Math.exp(-16 * dt)); q.z += (z - q.z) * (1 - Math.exp(-16 * dt)); if (p.hp < q.hp - 1e-3) q.f = 0.1; q.f -= dt; q.hp = p.hp;
      const to = p.bite || BASE; q.ry += wrap(Math.atan2(-(Z(to.y) - z), X(to.x) - x) - q.ry) * (1 - Math.exp(-7 * dt));
      const F = foes[p.kind], st = p.stun > 0; if (big1(p, q)) q.k = 0.32; q.k = Math.max(0, q.k - dt * 0.9); q.was = p.hp;
      const g = gait(p, q, T, st), c = Math.cos(q.ry), s = Math.sin(q.ry), back = q.back = (q.back || 0) + ((p.bite?.kind === 'wall' && p.kind !== 'sneak' ? F.r - 0.12 : 0) - (q.back || 0)) * (1 - Math.exp(-8 * dt)), fw = g[0] - q.k - back, px = q.x + c * fw + s * g[1], pz = q.z - s * fw + c * g[1], y = Math.max(0.02, FHIGH[p.kind] + g[2] + (introS && introS.p === p ? drop(introS.t) : 0)), ry = q.ry + g[3], rx = g[4], rz = g[5] + q.k * 0.9;
      if (p.cloak) { pushF(eyes, px, y, pz, ry, rx, rz); if (cg < cloakG.length) { const o = cloakG[cg++]; o.visible = true; o.position.set(px, y + 0.1, pz); o.material.opacity = 0.22 + 0.14 * Math.sin(T * 5 + p.id); } continue; }   // cloaked: only its eyes and a violet shimmer
      const i = pushF(F.s, px, y, pz, ry, rx, rz); if (i >= 0) F.s.setColorAt(i, q.f > 0 ? col.setRGB(3, 2.6, 2.2) : st ? col.setRGB(0.6, 1.1, 1.6) : p.slow < 1 ? col.setRGB(0.75, 1, 1.35) : introS && p.kind === 'boss' ? col.setRGB(2.3, 2, 1.9) : col.setRGB(1.12, 1.12, 1.12));
    }
    fallen(dt);
    for (; cg < cloakG.length; cg++) cloakG[cg].visible = false; for (const p of mem.keys()) if (!live.has(p)) mem.delete(p);
    for (const k of FOE_KINDS) flush(foes[k].s); flush(eyes);
  }
  const api = {
    get on() { return root.visible; }, root, mode: 'robot', burst, camS, mem, slams: [], pops: [], introS: null, hello: null, near: false, falls, fight: null, killS: null, wide: 0, plate: 0, foeR: (k) => foes[k].r,
    // where the picture goes in a fight: the side with the most of them near, and it stays there until another side is clearly worse
    lookAtFight(w) {
      const n = [0, 0, 0, 0], r = [0, 0, 0, 0], c = [0, 0, 0, 0]; for (const p of w.pirates) { const d = Math.hypot(p.x - BASE.x, p.y - BASE.y); if (d > 400) continue; const s = sideAt(p), v = d < 200 ? 2 : 1; n[s] += v; r[s] += d; c[s]++; }
      // the Captain is the picture: whole, near the middle, wherever he walks and while he sinks
      { let q = null, qd = 1e9; for (const p of w.pirates) if (p.kind === 'boss' && mem.has(p)) { const m = mem.get(p), d = Math.hypot(m.x - BX, m.z - BZ) - (p === lead ? 2 : 0); if (d < qd) { qd = d; q = m; lead = p; } } if (!q) q = falls.find((f) => f.kind === 'boss' && f.t < 2.2); api.wide = q ? 1 : 0; if (q) { const x = q.x - BX, z = q.z - BZ, d = Math.max(0.01, Math.hypot(x, z)), k = Math.max(0.55, (d - 1.1) / d); api.fight = [x * k, z * k]; fightS = -1; return; } }
      const top = n.indexOf(Math.max(...n)); if (!n[top]) { api.fight = null; fightS = -1; return; } if (fightS < 0 || !n[fightS] || (n[top] > n[fightS] * 1.6 && w.t > fightT)) { if (fightS !== top) fightT = w.t + 3; fightS = top; }
      const a = fightS * Math.PI / 2, d = Math.max(100, Math.min(190, r[fightS] / c[fightS] * 0.72)) * U; api.fight = [Math.cos(a) * d, Math.sin(a) * d];
    },
    // this one is beaten: it tumbles away from what hit it
    fall(p) { const q = mem.get(p); if (!q || falls.length > 26) return; const a = Math.atan2(q.z - BZ, q.x - BX), v = p.kind === 'boss' ? 0 : p.kind === 'runner' ? 3.2 : p.kind === 'raider' ? 2.2 : 1.5, k = q.back || 0; falls.push({kind: p.kind, x: q.x + Math.cos(a) * k, z: q.z + Math.sin(a) * k, y: FHIGH[p.kind], ry: q.ry, vx: Math.cos(a) * v, vz: Math.sin(a) * v, t: 0, s: p.id % 2 ? 1 : -1, h: p.kind === 'boss' ? 2.6 : 0.8, px: p.x, py: p.y}); },
    make(li) { if (!made[li]) root.add(made[li] = makeGround(li, {solid, lit, glow})); for (const k in made) made[k].visible = +k === li; level = li; railSig = 'x'; mem.clear(); falls.length = api.slams.length = api.pops.length = 0; api.introS = api.hello = api.fight = api.killS = null; fightS = -1; gunYaw.clear(); return LOOK[li]; },
    show(v) { root.visible = v; }, ring() { ringT = 0; }, kick(n) { camS.kick = Math.max(camS.kick, n); },
    // two pictures: near the robot with the sky behind it, and the whole ring of the base from above. pan: the player drags the picture about
    camera(dt, rx, rz, sw, sh, low = 0) {
      if (api.introS) {   // low in front of the Captain, the ground at the lens, slowly round him
        const {p, t} = api.introS, x = X(p.x), z = Z(p.y), a = Math.atan2(BZ - z, BX - x), up = sh > sw, d = (up ? 8.2 : 6.6) * (api.introS.near || 1), b = a + 0.5 - t * 0.09, sh2 = t > 0.62 ? 0.16 * Math.exp(-(t - 0.62) * 5) : 0, j = () => (Math.random() - 0.5) * sh2, m = [x + Math.cos(b) * d + j(), (0.95 + t * 0.12) * (api.introS.near || 1) + j(), z + Math.sin(b) * d + j(), x, (up ? 1.35 : 1.15) * (api.introS.near || 1), z];
        cam.fov = up ? 58 : 46; cam.aspect = sw / sh; cam.position.set(m[0], m[1], m[2]); cam.lookAt(m[3], m[4], m[5]); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return m; }
      const asp = sw / sh, up = asp < 1, want = api.mode === 'base' ? 1 : 0; camS.k += (want - camS.k) * (1 - Math.exp(-5.5 * dt)); const k = camS.k, e = k * k * (3 - 2 * k), f = 1 - Math.exp(-6 * dt), far = Math.hypot(rx - camS.x, rz - camS.z) > 9; camS.x += (rx - camS.x) * (far ? 1 : f); camS.z += (rz - camS.z) * (far ? 1 : f);
      const rob = up ? [camS.x, 5.6, camS.z + 7.4, camS.x, 0.6, camS.z - 0.6] : [camS.x, 4.0, camS.z + 6.6, camS.x, 0.9, camS.z - 1.2], bas = up ? [BX, 14.2, BZ + 9.2, BX, 0, BZ + 1.1] : [BX, 9.0, BZ + 7.4, BX, 0, BZ + 0.55];
      // it feels something: the picture comes nearer to see its face
      camS.n = (camS.n || 0) + ((api.near ? 1 : 0) - (camS.n || 0)) * (1 - Math.exp(-3.5 * dt)); if (camS.n > 0.004) { const c = up ? [camS.x, 3.7, camS.z + 4.9, camS.x, 0.6, camS.z - 0.2] : [camS.x, 2.5, camS.z + 3.9, camS.x, 0.7, camS.z - 0.5]; for (let i = 0; i < 6; i++) rob[i] += (c[i] - rob[i]) * camS.n; }
      // while they are close the picture goes to the side where the fight is, near enough to see who is who; the last one of a wave gets it alone for a second
      const F = api.fight, K = api.killS, ease = 1 - Math.exp(-3 * dt); camS.w += (api.wide - camS.w) * ease; camS.f += ((F ? 1 : 0) - camS.f) * ease; if (F) { camS.fx += (F[0] - camS.fx) * ease; camS.fz += (F[1] - camS.fz) * ease; } if (camS.f > 0.004) { const x = BX + camS.fx, z = BZ + camS.fz, m = 1 + camS.w * (up ? 0.3 : 0.35), c = up ? [x, 8.8 * m, z + 5.9 * m, x, camS.w * 0.5, z + 0.7] : [x, 5.7 * m, z + 5.1 * m, x, camS.w * 0.6, z + 0.35]; for (let i = 0; i < 6; i++) bas[i] += (c[i] - bas[i]) * camS.f; }
      if (K) { K.t += dt; if (K.t > 1.5) api.killS = null; const u = Math.min(1, K.t / 0.22) * Math.min(1, Math.max(0, (1.5 - K.t) / 0.45)), v = u * u * (3 - 2 * u) * 0.8, n = K.far || 1, c = up ? [K.x, 4.6 * n, K.z + 4.4 * n, K.x, 0.4 * n, K.z] : [K.x, 2.7 * n, K.z + 3.7 * n, K.x, 0.45 * n, K.z]; for (let i = 0; i < 6; i++) bas[i] += (c[i] - bas[i]) * v; }
      const m = rob.map((v, i) => v + (bas[i] - v) * e);
      // a plate with advice stands at the left edge (sideways): the picture moves over until the base is clear of it
      { const lx = m[3] - m[0], ly = m[4] - m[1], lz = m[5] - m[2], L = Math.hypot(lx, ly, lz), dep = Math.max(1, ((BX - m[0]) * lx - m[1] * ly + (BZ - m[2]) * lz) / L), pu = sh / 0.9326 / dep, left = sw / 2 + (BX - m[0]) * pu - 2.8 * pu; let to = 0; if (!up && api.plate && k > 0.5 && !K && left + 5.6 * pu > 0) to = Math.max(0, Math.min(sw * 0.32, api.plate + 8 - left)); camS.px += (to - camS.px) * ease; if (camS.px > 0.5) { const d = camS.px * L * 0.9326 / sh; m[0] -= d; m[3] -= d; } }
      // the first look at the robot: near, at the height of its eye, slowly back; then over into the usual picture
      let fv = 0; if (api.hello) { const h = api.hello; h.t += dt; if (h.t > h.len) h.out += dt / 0.9; if (h.out >= 1) api.hello = null; else { const o = h.out, u = 1 - o * o * (3 - 2 * o), q = Math.min(1, h.t / h.len), d = (up ? 3.2 : 2.75) + q * 0.45, c = [rx + 0.5 - q * 0.3, 0.72 + q * 0.12, rz + d, rx, up ? 0.6 : 0.4, rz]; for (let i = 0; i < 6; i++) m[i] += (c[i] - m[i]) * u; fv = u; } }
      if (camS.kick > 0.002) { m[0] += (Math.random() - 0.5) * camS.kick; m[1] += (Math.random() - 0.5) * camS.kick; camS.kick *= Math.exp(-9 * dt); }
      cam.fov = (up ? 56 : 50) - fv * 10; cam.aspect = asp; cam.position.set(m[0], m[1], m[2]); cam.lookAt(m[3], m[4], m[5]); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return m;
    },
    focus() { if (api.introS) return [X(api.introS.p.x), Z(api.introS.p.y)]; const k = camS.k; return [camS.x + (BX + camS.fx * camS.f - camS.x) * k, camS.z + (BZ + camS.fz * camS.f - camS.z) * k]; },
    update(w, dt, T) {
      const g = w.big; rails(w); shellM.count = 0; const [fx, fz] = api.focus(); odd = !odd; oddT += dt;   // the base is set out on every second frame and the ore on every fourth, what moves (pirates, shells, bits) on every one
      if (odd && (oreN = !oreN)) { for (const k of KINDS) oreM[k].count = 0;
      for (const o of w.ore) { const x = X(o.x), z = Z(o.y); if (Math.hypot(x - fx, z - fz) > 15) continue; const age = w.t - (o.born || 0), pop = age < 0.5 && o.born ? age * 2 : 1, core = o.kind === 'core'; push(oreM[o.kind], x, 0.02 + (core ? 0.12 + Math.sin(T * 2 + o.x) * 0.05 : 0), z, o.x + (core ? T : 0), (0.75 + Math.min(1.5, o.amt / 70)) * pop * (core ? 1.3 : 1)); }
      for (const k of KINDS) flush(oreM[k]); } else if (!odd) { sides(w, oddT, T); oddT = 0; }
      pirates(w, dt, T); api.lookAtFight(w);
      for (const s of g.sparks) { const u = 1 - s.t / s.len; push(shellM, X(s.fx + (s.x - s.fx) * u), 0.5 + Math.sin(u * Math.PI) * 2.1, Z(s.fy + (s.y - s.fy) * u), T * 9, 1.1); } flush(shellM);
      let n = 0; for (const b of bits) {
        if (b.t >= b.life) continue; b.t += dt; b.vy -= 9.5 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < b.s / 2) { b.y = b.s / 2; b.vy *= -0.38; b.vx *= 0.6; b.vz *= 0.6; }
        D.position.set(b.x, b.y, b.z); D.rotation.set(b.r + b.t * 7, b.r, b.t * 5); D.scale.setScalar(Math.max(0.001, b.s * Math.min(1, (b.life - b.t) * 4))); D.updateMatrix(); bitM.setMatrixAt(n, D.matrix); bitM.setColorAt(n++, col.setHex(b.c));
      } bitM.count = n; flush(bitM);
      ringT += dt; ringM.visible = ringT < 0.7; if (ringM.visible) { ringM.scale.setScalar(Math.max(0.01, PULSE.r * U * Math.min(1.1, ringT * 2.4))); ringM.material.opacity = 0.95 * (1 - ringT / 0.7); }
      const dr = 1.02 + g.dome * 0.09; shield.visible = g.dome > 0 || ringT < 0.7; shield.scale.set(dr, dr * 0.92, dr); shield.material.opacity = 0.05 + g.dome * 0.035 + (ringT < 0.7 ? 0.5 * (1 - ringT / 0.7) : 0);
      const front = frontOf(w), plan = camS.k > 0.3; sideM.visible = plan; pads.count = 0; if (plan) { sideM.rotation.y = -front * Math.PI / 2; sideM.material.opacity = 0.45 + 0.3 * Math.sin(T * 4); for (const k in BUILD) g.sides[front][k].forEach((b, i) => { if (b) return; const q = spot(k, front, i); push(pads, X(q.x), 0.05, Z(q.y), 0, k === 'wall' ? 1.5 : 1 + 0.06 * Math.sin(T * 5)); }); } flush(pads);
    },
    // soft spots under what has no real shadow (every: no real shadows at all on this device)
    shadows(put, w, every) { for (const [p, q] of mem) if (!p.cloak && (every || !HEAVY[p.kind])) put(q.x, q.z, foes[p.kind].r * 2.6, foes[p.kind].r * 2); for (const s of w.big.sides) for (const k of every ? ['gun', 'mortar'] : ['mortar']) for (const b of s[k]) if (b) put(X(b.x), Z(b.y), 0.9, 0.9); },
    icons(shot) {
      const out = {}, grp = (parts) => { const g = new THREE.Group(); for (const [v, size, isLit, y, rz] of parts) { const m = isLit ? lit(v, size) : solid(v, size, 5); m.position.y = y || 0; m.rotation.z = rz || 0; g.add(m); } return g; };
      { const [a, b] = wallVox(1), g = new THREE.Group(); for (const [dx, ry] of [[-0.5, 0.25], [0, 0], [0.5, -0.25]]) { const q = grp([[a, 0.06], [b, 0.06, true]]); q.position.set(dx, 0, Math.abs(dx) * -0.15); q.rotation.y = ry; g.add(q); } out.wall = shot(g, 0.35, 1.7, 0.45); }
      { const [a, h, b] = gunVox(0); out.gun = shot(grp([[a, 0.06], [h, 0.06, false, 0.26], [b, 0.06, true, 0.26]]), 0.6, 1.9, 0.45); }
      { const [a, h, b] = mortarVox(0); out.mortar = shot(grp([[a, 0.058], [h, 0.058, false, 0.16, -0.42], [b, 0.058, true, 0.16, -0.42]]), 0.5, 1.9, 0.4); }
      { const [a, b] = coilVox(1), g = new THREE.Group(), z = new Vox(); for (const dx of [-0.42, 0.42]) { const q = grp([[a, 0.06], [b, 0.06, true]]); q.position.x = dx; g.add(q); } for (let x = -6; x <= 6; x++) z.set(x, 6 + ((x + 20) % 4 < 2 ? 1 : 0), 0, 0x9af4ff); g.add(lit(z, 0.06)); out.trap = shot(g, 0.3, 1.8, 0.35); }
      { const [a, b] = lampVox(1); out.lamp = shot(grp([[a, 0.055], [b, 0.055, true]]), 0.6, 1.8, 0.2); }
      for (const k of FOE_KINDS) { const [a, b] = foeVox(k); out[k] = shot(grp([[a, 0.06], [b, 0.06, true]]), k === 'boss' ? 0.7 : 0.5, 1.8, 0.45); }
      for (const k of KINDS) { const g = new THREE.Group(); g.add(new THREE.Mesh(oreM[k].geometry, oreM[k].material)); out['ore_' + k] = shot(g, 0.5, 1.8, 0.35); }
      return out;
    },
    // every model once, far below the ground, so the first pirate of a kind does not cost a long frame
    warm() { const all = [...everyInst, ...FOE_KINDS.map((k) => foes[k].s), eyes, ...KINDS.map((k) => oreM[k]), bitM, shellM, arcM, ...railAll, pads]; D.position.set(0, -60, 0); D.rotation.set(0, 0, 0); D.scale.setScalar(1); D.updateMatrix(); for (const m of all) { m.setMatrixAt(0, D.matrix); m.count = 1; m.visible = true; } return () => all.forEach((m) => { m.count = 0; m.visible = false; }); },
  };
  return api;
}
