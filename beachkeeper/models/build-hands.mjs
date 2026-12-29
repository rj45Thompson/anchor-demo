// Builds the keeper's right hand (seen from its back) three times - hand-open, hand-rest, hand-closed (its fingers lie on a ball) - and the sleeve.   node beachkeeper/models/build-hands.mjs   then pack each file: npx @gltf-transform/cli meshopt x.glb x.glb
// Axes: +Y fingers up, +Z the back of the hand (towards you), -Z the palm. Origin: the middle of the wrist band. One unit = 0.01. The sleeve hangs from its cuff at the origin, 1 long, and is stretched by the game.
// One closed skin over all bones (a distance field, surface nets), so there is no gap at a joint; squarish fingers and small flat faces keep it a relative of the block people.
// Three materials (skin, sleeve, band); the vertex colour carries the skin tones, nails, creases, folds and the soft darkening, so the game recolours by material.color. Left hand = scale.x -1.
import fs from 'node:fs';
const U = 0.01, CELL = 1.18, lin = (h) => [16, 8, 0].map((s) => (((h >> s) & 255) / 255) ** 2.2), HERE = new URL('./', import.meta.url);
const SKIN = 0xffe4d6, TONE = { light: 0xf3bea1, main: 0xf0b99c, deep: 0xedb497, nail: 0xf9cbb8, nailEdge: 0xfbd8c8 };
export const BALL = { r: 24.5, y: 23, z: -25.5 };   // the ball the closed hand lies on, in units from the wrist (view.js draws the held ball exactly there)
const hash = (x, y, z) => { const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return v - Math.floor(v); }, RAD = Math.PI / 180;
const add3 = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// a bone: from a to b, half width and half depth at both ends, `back` = where its upper side looks; a rounded box, not a sausage
function bone(a, b, w, d, back, o = {}) { const ax = norm(add3(b, a, -1)), len = Math.hypot(...add3(b, a, -1)), n = norm(add3(back, ax, -dot(back, ax))), sd = cross(ax, n), e = o.end || 2.4, pw = o.p || 3.2;
  const at = (p) => { const q = add3(p, a, -1), y = dot(q, ax), t = Math.max(0, Math.min(1, y / len)); return { t, x: dot(q, sd), z: dot(q, n), y, over: y < 0 ? -y : Math.max(0, y - len), W: w[0] + (w[1] - w[0]) * t, D: d[0] + (d[1] - d[0]) * t }; };
  return { ...o, at, dist: (p) => { const l = at(p); return (Math.pow(Math.pow(Math.abs(l.x) / l.W, pw) + Math.pow(Math.abs(l.z) / l.D, pw) + Math.pow(l.over / e, 2.6), 1 / 2.8) - 1) * Math.min(l.W, l.D); } }; }
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
function hand(pose) {
  const shut = pose === 'closed', Z = [0, 0, 1], ball = (az, el, h) => { const r = BALL.r + h, c = Math.cos(el * RAD); return [r * Math.sin(az * RAD) * c, BALL.y + r * Math.sin(el * RAD), BALL.z + r * Math.cos(az * RAD) * c]; }, out = (p) => norm([p[0], p[1] - BALL.y, p[2] - BALL.z]);
  const palm = shut ? [bone([0, 2, -2.5], [0, 16, 2.6], [8.4, 11], [4.4, 4.2], Z, { p: 3.4, end: 3 }), bone([-5, 4, -3], [-9.6, 10.5, -1.2], [4.4, 4], [4, 3.4], Z)] : [bone([0, 2, -0.5], [0, 16.5, 0], [8.4, 11.2], [4.4, 4.4], Z, { p: 3.4, end: 3 }), bone([-5, 4, -1.6], [-9.5, 11, -1.8], [4.4, 3.9], [4, 3.5], Z)];
  palm.push(bone([0, -8, -0.6], [0, 3, -0.6], [7.2, 8], [4.2, 4.4], Z, { p: 3 }));
  const F = [[-8, 18.2, 2.65, 17.5, 15, -27, 40], [-2.7, 19.4, 2.85, 19.5, 4, -9, 47], [2.8, 19, 2.8, 18.5, -6, 10, 45], [8, 17.2, 2.45, 14.5, -17, 28, 34]];   // x, y of the knuckle, half width, length, lean when open; on the ball: round it, up it
  const bend = { open: [5, 9, 9], rest: [20, 34, 26] }[pose], lk = { open: 1, rest: 0.4 }[pose], G = [];
  for (const [x, y, w, L, lean, az, el] of F) { const P = [], N = []; if (shut) for (let i = 0; i < 4; i++) { const u = [0, 0.44, 0.75, 1][i], p = ball(az * (0.86 + 0.3 * u), -6 + (el + 6) * u, 2.5 - 0.3 * u); P.push(p); N.push(out(p)); }
    else { let p = [x, y - 1.5, 0], a = 0; P.push(p); for (let i = 0; i < 3; i++) { a += bend[i]; const l = L * [0.46, 0.3, 0.24][i], c = Math.cos(a * RAD), s = Math.sin(a * RAD), r = lean * lk * RAD; p = add3(p, [-Math.sin(r) * c, Math.cos(r) * c, -s], l); P.push(p); N.push([0, s, c]); } N.push(N[2]); }
    G.push([0, 1, 2].map((i) => bone(P[i], P[i + 1], [w * (1 - 0.05 * i), w * (0.95 - 0.05 * i)], [2.75 - 0.18 * i, 2.57 - 0.18 * i], N[i], { seg: i, tip: i === 2, end: i === 2 ? 2.2 : 1.6 }))); }
  { const T = shut ? [ball(-27, -36, 1.5), ball(-47, -19, 2.7), ball(-60, 6, 2.4)] : pose === 'open' ? [[-8.5, 8, -1.6], [-14.4, 16.6, -2], [-18, 24.6, -3]] : [[-8.5, 8, -1.6], [-13, 16, -4], [-13.6, 23.5, -8]], b = (i) => (shut ? out(T[i]) : [-0.35, 0, 1]);
    G.push([bone(T[0], T[1], [3.5, 3.1], [3.2, 2.9], b(0), { seg: 1, end: 2 }), bone(T[1], T[2], [3.1, 2.8], [2.9, 2.5], b(1), { seg: 2, tip: true, end: 2.4 })]); }
  const one = (g, p) => g.reduce((d, b) => smin(d, b.dist(p), 0.9), 99), D = (p) => { const m = palm.reduce((d, b) => smin(d, b.dist(p), 4), 99); let r = m; G.forEach((g, i) => { r = Math.min(r, smin(m, one(g, p), i === 4 ? 4 : 2.2)); }); return r; }, bones = [...palm, ...G.flat()];
  const skin = net(D, [-27, -7, -26], [27, 48, 10], (p, N, c) => { let best = null, bd = 99; for (const b of bones) { const d = b.dist(p); if (d < bd) { bd = d; best = b; } } const l = best.at(p), h = hash(Math.floor(c[0] / 2), Math.floor(c[1] / 2), Math.floor(c[2] / 2)), up = l.z / l.D;
    if (best.tip && up > 0.5 && l.y > 1.2 && Math.abs(l.x) < l.W * 0.66 && l.over < 1.9) return l.over > 0.9 ? 'nailEdge' : 'nail';
    return h > 0.8 ? 'light' : h < 0.2 ? 'deep' : 'main'; }, (p) => { let s = 0; for (const b of bones) if (b.seg != null) { const l = b.at(p); if (Math.abs(l.x) < l.W * 1.2 && l.z > 0) s = Math.max(s, Math.exp(-((l.y / (b.seg ? 1.5 : 2.6)) ** 2)) * Math.min(1, l.z / l.D)); } return 1 - 0.1 * s; });   // one even tone; a soft shade lies over the knuckles
  const B = bone([0, -5.2, -0.6], [0, 0.2, -0.6], [8.8, 8.8], [5, 5], Z, { p: 4, end: 1.1 });
  return { skin, band: net((p) => B.dist(p), [-12, -9, -9], [12, 4, 8], null) };
}
// surface nets: one corner per cell the skin passes through, one square per grid edge it crosses; so the skin is closed by construction
function net(D, lo, hi, paint, shade = () => 1) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / CELL) + 1), at = (i, j, k) => [lo[0] + i * CELL, lo[1] + j * CELL, lo[2] + k * CELL], id = (i, j, k) => (k * n[1] + j) * n[0] + i, f = new Float32Array(n[0] * n[1] * n[2]), V = new Map(), m = q(), base = lin(SKIN);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) f[id(i, j, k)] = D(at(i, j, k));
  const grad = (p) => norm([0, 1, 2].map((a) => { const e = [0, 0, 0]; e[a] = 0.35; return D(add3(p, e)) - D(add3(p, e, -1)); }));
  const corner = (i, j, k) => { const key = id(i, j, k); let v = V.get(key); if (v) return v; let c = 0, s = [0, 0, 0]; for (let a = 0; a < 3; a++) for (let u = 0; u < 2; u++) for (let w = 0; w < 2; w++) { const o = [0, 0, 0]; o[(a + 1) % 3] = u; o[(a + 2) % 3] = w; const e = [...o]; e[a] = 1; const x = f[id(i + o[0], j + o[1], k + o[2])], y = f[id(i + e[0], j + e[1], k + e[2])]; if (x < 0 === y < 0) continue; const t = x / (x - y), p = at(i + o[0], j + o[1], k + o[2]); p[a] += t * CELL; s = add3(s, p); c++; }
    const p = s.map((x) => x / c), N = grad(p); let dark = 0; for (const e of [0.8, 1.6, 3, 5]) dark += Math.max(0, e - D(add3(p, N, e))) / e / 4; v = { p, N, s: Math.max(0.4, 1 - 0.95 * dark) * shade(p) }; V.set(key, v); return v; };
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) for (let a = 0; a < 3; a++) { const e = [i, j, k]; e[a]++; const x = f[id(i, j, k)], y = f[id(...e)]; if (x < 0 === y < 0) continue;
    const b = (a + 1) % 3, c = (a + 2) % 3, cell = (u, w) => { const g = [i, j, k]; g[b] -= u; g[c] -= w; return corner(...g); }; let Q = [cell(1, 1), cell(0, 1), cell(0, 0), cell(1, 0)]; if (x >= 0) Q.reverse();
    const face = norm(cross(add3(Q[1].p, Q[0].p, -1), add3(Q[2].p, Q[0].p, -1))); if (face[2] < -0.5 && Q.every((v) => v.N[2] < -0.4)) continue;   // what looks away from you is never seen
    const mid = [0, 1, 2].map((w) => (Q[0].p[w] + Q[1].p[w] + Q[2].p[w] + Q[3].p[w]) / 4), t = paint ? lin(TONE[paint(mid, face, [i, j, k])]).map((v, w) => v / base[w]) : [1, 1, 1], r = 1 - 0.015 * hash(i, j, k), st = m.P.length / 3;
    for (const v of Q) { m.P.push(...v.p.map((w) => w * U)); m.N.push(...norm(add3(v.N, face, 0.7))); m.C.push(...t.map((w, z) => Math.max(0.03, Math.min(1, w * r * Math.pow(v.s, [0.8, 1, 1.05][z])))), 1); } m.I.push(st, st + 1, st + 2, st, st + 2, st + 3); }
  return m;
}
function q() { return { P: [], N: [], C: [], I: [] }; }
// the sleeve: one piece of cloth, wider towards the elbow, a folded-back cuff with one seam, two soft folds that run a little askew
function sleeve() {
  const m = q(), A = 28, rows = [[0.012, 0, 0.3], [0.012, 0.122, 0.45], [0, 0.134, 1], [-0.012, 0.139, 1], [-0.085, 0.142, 1], [-0.1, 0.139, 0.95], [-0.108, 0.13, 0.62], [-0.118, 0.124, 0.7], [-0.14, 0.124, 0.9]]; for (let y = 0.18; y < 1.001; y += 0.0405) rows.push([-y, 0.124 + 0.034 * y, 1]);
  const R = rows.map(([y, w, s]) => Array.from({ length: A }, (_, i) => { const a = (i / A) * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), k = Math.pow(Math.pow(Math.abs(c), 3) + Math.pow(Math.abs(n), 3), -1 / 3), yy = -y + 0.05 * c; let r = w, d = s; if (y < -0.15) for (const [at, dir] of [[0.36, 1], [0.66, -1]]) { const z = (yy + 0.03 * c * dir - at) / 0.05; r += 0.013 * Math.exp(-z * z) - 0.006 * Math.exp(-((z - 1.9) ** 2)); d -= 0.42 * Math.exp(-((z - 1.7) ** 2)); } if (y < -0.085 && y > -0.099) d = 0.8; return { p: [c * k * r, y, n * k * r * 0.72], s: d }; }));
  R.forEach((row, r) => row.forEach((v, i) => { const a = R[Math.max(0, r - 1)][i].p, b = R[Math.min(R.length - 1, r + 1)][i].p, l = row[(i + A - 1) % A].p, o = row[(i + 1) % A].p; let N = cross(add3(a, b, -1), add3(o, l, -1)); if (r < 2) N = [0, 1, 0]; else { N = norm(N); if (N[0] * v.p[0] + N[2] * v.p[2] < 0) N = N.map((x) => -x); } m.P.push(...v.p); m.N.push(...N); m.C.push(v.s, v.s, v.s, 1); }));
  for (let r = 0; r + 1 < R.length; r++) for (let i = 0; i < A; i++) { const j = (i + 1) % A, a = (i + 0.5) / A * Math.PI * 2; if (Math.sin(a) < -0.6 && r > 2) continue; const w = r * A; m.I.push(w + i, w + j, w + A + i, w + j, w + A + j, w + A + i); }
  return { sleeve: m };
}
const MAT = { skin: SKIN, sleeve: 0x3b6fd0, band: 0xffd21f };
function glb(name, parts) {
  const chunks = [], views = [], acc = [], prim = []; let size = 0, tris = 0; const push = (arr, target, stride) => { const b = Buffer.from(arr.buffer), pad = Buffer.alloc((4 - b.length % 4) % 4); views.push({ buffer: 0, byteOffset: size, byteLength: b.length, target, ...(stride ? { byteStride: stride } : {}) }); chunks.push(b, pad); size += b.length + pad.length; return views.length - 1; };
  const names = Object.keys(parts); names.forEach((n, k) => { const m = parts[n], c = m.P.length / 3, nor = new Int8Array(c * 4), pos = new Float32Array(m.P), mn = [9, 9, 9], mx = [-9, -9, -9]; for (let i = 0; i < c; i++) for (let j = 0; j < 3; j++) { nor[i * 4 + j] = Math.round(m.N[i * 3 + j] * 127); mn[j] = Math.min(mn[j], pos[i * 3 + j]); mx[j] = Math.max(mx[j], pos[i * 3 + j]); } tris += m.I.length / 3;
    const a = acc.length; acc.push({ bufferView: push(pos, 34962), componentType: 5126, count: c, type: 'VEC3', min: mn, max: mx }, { bufferView: push(nor, 34962, 4), componentType: 5120, normalized: true, count: c, type: 'VEC3' }, { bufferView: push(new Uint8Array(m.C.map((v) => Math.round(v * 255))), 34962), componentType: 5121, normalized: true, count: c, type: 'VEC4' }, { bufferView: push(new Uint16Array(m.I), 34963), componentType: 5123, count: m.I.length, type: 'SCALAR' }); prim.push({ attributes: { POSITION: a, NORMAL: a + 1, COLOR_0: a + 2 }, indices: a + 3, material: k }); });
  const bin = Buffer.concat(chunks), json = { asset: { version: '2.0', generator: 'build-hands.mjs' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name }], meshes: [{ name, primitives: prim }], materials: names.map((n) => ({ name: n, pbrMetallicRoughness: { baseColorFactor: [...lin(MAT[n]).map((v) => +v.toFixed(4)), 1], metallicFactor: 0, roughnessFactor: 0.85 } })), accessors: acc, bufferViews: views, buffers: [{ byteLength: bin.length }] };
  let js = Buffer.from(JSON.stringify(json)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]); const w = (...n) => { const b = Buffer.alloc(n.length * 4); n.forEach((v, i) => b.writeUInt32LE(v, i * 4)); return b; };
  fs.writeFileSync(new URL(name + '.glb', HERE), Buffer.concat([w(0x46546c67, 2, 28 + js.length + bin.length, js.length, 0x4e4f534a), js, w(bin.length, 0x004e4942), bin])); console.log(name, tris, 'triangles', (bin.length / 1024) | 0, 'KB');
}
for (const p of ['open', 'rest', 'closed']) glb('hand-' + p, hand(p)); glb('sleeve', sleeve());
