// The aircraft, built in code: lathed fuselages, airfoil-thick wings, nacelles, props. Nose to -z, metres, span on x.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {vec3, float, uniform, mix, cos, atan, uv, length, smoothstep, color as tslColor, texture as tslTexture, normalWorld, saturate, pow} from 'three/tsl';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {paintMarkings} from './markings.js';

// the kinds that have a modelled airframe (models/, Meshy). span in metres sets the scale; yaw turns the file's nose to -z.
const MODELLED = {
  b17: {file: 'dday-b17.glb', span: 31.6, yaw: -Math.PI / 2},
  spitfire: {file: 'dday-spitfire.glb', span: 11.2, yaw: -Math.PI / 2},
  b24: {file: 'dday-b24.glb', span: 33.5, yaw: Math.PI / 2},
  p47: {file: 'dday-escort-fighter.glb', span: 12.4, yaw: -Math.PI / 2},
  bf109: {file: 'dday-enemy-fighter-a.glb', span: 9.9, yaw: -Math.PI / 2},
  fw190: {file: 'dday-enemy-fighter-b.glb', span: 10.5, yaw: -Math.PI / 2},
};
// low-detail twins (about a fifth of the triangles, 512 px skin) for the ships and escorts that fly in formation, where nobody can count rivets.
// The gunner's own ship, the enemy fighters and every cutscene hero keep the full models.
import {mergeGroup} from './merge.js';
// three detail levels where there are files: the full model, '#lod' (the formation's 12k-triangle ships, the enemy fighters' 8k) and '#far' (about 3k for a
// ship, 2k for a fighter). The level is picked from how many pixels the aircraft covers (pickLevel).
const LOD = {b17: 'dday-b17-lod.glb', b24: 'dday-b24-lod.glb', p47: 'dday-escort-fighter-lod.glb', spitfire: 'dday-spitfire-lod.glb', bf109: 'dday-enemy-fighter-a-lod.glb', fw190: 'dday-enemy-fighter-b-lod.glb'};
const FAR = {b17: 'dday-b17-far.glb', b24: 'dday-b24-far.glb', p47: 'dday-escort-fighter-far.glb', spitfire: 'dday-spitfire-far.glb', bf109: 'dday-enemy-fighter-a-far.glb', fw190: 'dday-enemy-fighter-b-far.glb'};
const models = new Map();
// the two enemy fighters close up (1.1 MB): START does not wait for them. The first fighters come ten seconds later, and until these are in one flies on his lower detail
export let foesIn = Promise.resolve();
// moonlight on the friendly formation: a little of the skin's own colour back, and a cold edge along the top surfaces, so a bomber is not a black shape on the sea sky
const moonCache = new Map();
function moonlit(mat) {
  if (!mat || !mat.map || moonCache.has(mat)) return moonCache.get(mat) || mat;
  const c = mat.clone();
  c.emissive = new THREE.Color(0x24304a); c.emissiveMap = c.map;
  c.emissiveNode = tslTexture(c.map).rgb.mul(tslColor(0x4a5a86)).mul(0.9).add(tslColor(0x9fb4ea).mul(pow(saturate(normalWorld.y), 2)).mul(0.55));
  moonCache.set(mat, c);
  return c;
}
// The modelled propellers cannot turn, so they come off. x: the engines. Metal further than `tip` from the middle of an engine and no deeper than `deep` behind the point of the spinner is a blade's end: those ends
// give the plane the propeller stands in and the line of each blade. What lies along such a line, in that plane, goes, from the hub (its radius) outwards. The engine and its cowling are behind the plane and stay whole.
const PROPS = {
  b17: {x: [-7.5, -3.7, 3.6, 7.8], extra: -10.6, hub: 0.26, tip: 1.3, clear: 1, deep: 0.95, turn: 0.45},
  b24: {x: [-11.6, -6.2, 6.2, 11.9], hub: 0.22, tip: 1.55, deep: 0.95, long: 3.2, whole: 2},
  spitfire: {x: [0], hub: 0.36, tip: 0.8, deep: 0.65, turn: 0.6},
  p47: {x: [0], hub: 0.28, tip: 1.15, deep: 0.8},
  bf109: {x: [0], hub: 0.42, tip: 0.85, deep: 0.6},
  fw190: {x: [0], hub: 0.42, tip: 1.05, deep: 0.8},
};
const hubs = new Map();   // where the turning ones go: measured off the finest model there is
// an attribute's numbers as plain floats (the files hold them packed), with room for `extra` corners more
function floats(b, extra) {
  const from = b.data ? b.data.array : b.array, step = b.data ? b.data.stride : b.itemSize, off = b.offset || 0, s = b.itemSize, to = new Float32Array((b.count + extra) * s);
  const top = !b.normalized ? 1 : from instanceof Int8Array ? 127 : from instanceof Uint8Array ? 255 : from instanceof Int16Array ? 32767 : 65535;
  for (let i = 0, k = 0; i < b.count; i++) for (let c = 0; c < s; c++) to[k++] = top === 1 ? from[i * step + off + c] : Math.max(-1, from[i * step + off + c] / top);
  return to;
}
const REACH = 3.3;   // nothing of a propeller is further from its engine's middle than this
function removeProps(kind, root, full) {
  const P = PROPS[kind];
  if (!P) return;
  root.updateMatrixWorld(true);
  const meshes = [], xs = P.extra ? [...P.x, P.extra] : P.x;   // every corner in metres, worked out once
  root.traverse((n) => {
    if (!n.isMesh) return;
    const a = n.geometry.attributes.position, w = floats(a, 0), m = n.matrixWorld.elements, idx = n.geometry.index ? n.geometry.index.array : Uint32Array.from({length: a.count}, (_, i) => i), used = new Uint32Array(a.count);
    for (let i = 0; i < w.length; i += 3) { const x = w[i], y = w[i + 1], z = w[i + 2]; w[i] = m[0] * x + m[4] * y + m[8] * z + m[12]; w[i + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; w[i + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; }
    for (let i = 0; i < idx.length; i++) used[idx[i]]++;
    // by engine: the corners that can be his, and the triangles that hold one
    const pts = xs.map((x0) => { const o = []; for (let i = 0; i < a.count; i++) if (used[i] && Math.abs(w[i * 3] - x0) < REACH + 0.7) o.push(i); return o; });
    meshes.push({geo: n.geometry, w, idx, pts, used});
  });
  const find = (x0, e) => { const [x, y] = middle(meshes, e, x0, 0, 0.7); return middle(meshes, e, x, y, 0.35, y); }, every = xs.map(find), at = every.slice(0, P.x.length), blades = every.map((h, e) => bladesOf(P, meshes, e, h, every));
  for (const m of meshes) { const off = new Uint8Array(m.idx.length / 3); let n = 0; every.forEach((h, e) => { if (blades[e]) n += cutBlades(P, m, h, blades[e], every, off); });
    const keep = new Uint32Array(m.idx.length - n * 3); for (let t = 0, k = 0; t < off.length; t++) if (!off[t]) { keep[k++] = m.idx[t * 3]; keep[k++] = m.idx[t * 3 + 1]; keep[k++] = m.idx[t * 3 + 2]; } m.geo.setIndex(new THREE.BufferAttribute(keep, 1)); }
  if (!hubs.has(kind) || full) hubs.set(kind, at);
  return at;
}
// The B-17 came with a fifth engine out on the left wing. The two wings are each other's mirror to a few centimetres, so the left one is cut off square at `CUT` and the outer part of the right one put there, turned over.
const CUT = 9.3;
function cleanWing(root, engines) {
  root.updateMatrixWorld(true); const v = new THREE.Vector3(), meshes = []; root.traverse((n) => { if (n.isMesh) meshes.push(n); });
  for (const n of meshes) {
    const g = n.geometry, ix = g.index.array, names = Object.keys(g.attributes).filter((k) => k !== 'tangent'), size = names.map((k) => g.attributes[k].itemSize), P = names.indexOf('position'), N = names.indexOf('normal'), count = g.attributes.position.count, m = n.matrixWorld.elements;
    const base = names.map((k) => floats(g.attributes[k], 0)), more = names.map(() => []), x = new Float32Array(count), cutX = []; let total = count;   // more: the corners that are made here
    for (let i = 0; i < count; i++) x[i] = m[0] * base[P][i * 3] + m[4] * base[P][i * 3 + 1] + m[8] * base[P][i * 3 + 2] + m[12];
    const X = (i) => (i < count ? x[i] : cutX[i - count]), val = (j, i, c) => (i < count ? base[j][i * size[j] + c] : more[j][(i - count) * size[j] + c]);
    // the part of a triangle inboard of (or beyond) the cut; a corner on the cut is made once for each edge
    const made = new Map(), between = (a, b, at) => { const k = `${Math.min(a, b)},${Math.max(a, b)},${at}`; if (!made.has(k)) { const t = (at - X(a)) / (X(b) - X(a)); made.set(k, total++); cutX.push(at); more.forEach((o, j) => { for (let c = 0; c < size[j]; c++) o.push(val(j, a, c) * (1 - t) + val(j, b, c) * t); }); } return made.get(k); };
    const clip = (tri, at, out) => { const p = []; for (let i = 0; i < 3; i++) { const a = tri[i], b = tri[(i + 1) % 3]; if (X(a) >= at) p.push(a); if ((X(a) >= at) !== (X(b) >= at)) p.push(between(a, b, at)); } for (let i = 2; i < p.length; i++) out.push(p[0], p[i - 1], p[i]); };
    const keep = [], right = [], turned = new Map();
    for (let i = 0; i < ix.length; i += 3) {
      const a = ix[i], b = ix[i + 1], c = ix[i + 2], low = Math.min(x[a], x[b], x[c]), high = Math.max(x[a], x[b], x[c]);
      if (low >= -CUT) keep.push(a, b, c); else if (high >= -CUT) clip([a, b, c], -CUT, keep);
      if (high >= CUT) clip([a, b, c], CUT, right);
    }
    const flip = n.matrixWorld.clone().invert().multiply(new THREE.Matrix4().makeScale(-1, 1, 1)).multiply(n.matrixWorld), turn = new THREE.Matrix3().getNormalMatrix(flip);
    const over = (i) => { if (!turned.has(i)) { turned.set(i, total++); cutX.push(0); more.forEach((o, j) => { const q = []; for (let c = 0; c < size[j]; c++) q.push(val(j, i, c)); if (j === P) v.fromArray(q).applyMatrix4(flip).toArray(q); if (j === N) v.fromArray(q).applyMatrix3(turn).normalize().toArray(q); o.push(...q); }); } return turned.get(i); };
    for (let i = 0; i < right.length; i += 3) keep.push(over(right[i]), over(right[i + 2]), over(right[i + 1]));
    // the blades' roots leave a hole about the shaft: a gear housing behind each spinner, in the spinner's own grey
    const inv = n.matrixWorld.clone().invert(), nor = new THREE.Matrix3().getNormalMatrix(inv);
    for (const [ex, ey, front] of engines) {
      let tip = -1; for (let i = 0; i < count && tip < 0; i++) if (Math.abs(x[i] - ex) < 0.3) { v.fromArray(base[P], i * 3).applyMatrix4(n.matrixWorld); if (v.z < front + 0.06 && Math.hypot(v.x - ex, v.y - ey) < 0.3) tip = i; }
      if (tip < 0) continue;
      const ring = [[0.2, 0.22], [0.3, 0.45], [0.46, 1.05]], first = total, SIDES = 12;
      for (const [r, back] of ring) for (let k = 0; k < SIDES; k++) { const c = Math.cos(k / SIDES * 2 * Math.PI), q = Math.sin(k / SIDES * 2 * Math.PI); total++; cutX.push(0); more.forEach((o, j) => { const e = Array.from(base[j].subarray(tip * size[j], (tip + 1) * size[j])); if (j === P) v.set(ex + c * r, ey + q * r, front + back).applyMatrix4(inv).toArray(e); if (j === N) v.set(c, q, -0.3).applyMatrix3(nor).normalize().toArray(e); o.push(...e); }); }
      for (let l = 0; l < 2; l++) for (let k = 0; k < SIDES; k++) { const a = first + l * SIDES + k, b = first + l * SIDES + (k + 1) % SIDES; keep.push(a, a + SIDES, b, b, a + SIDES, b + SIDES); }
    }
    const out = new THREE.BufferGeometry(); names.forEach((k, j) => { const all = new Float32Array(total * size[j]); all.set(base[j]); all.set(more[j], base[j].length); out.setAttribute(k, new THREE.BufferAttribute(all, size[j])); }); out.setIndex(new THREE.BufferAttribute(Uint32Array.from(keep), 1)); n.geometry = out;
  }
}
// one propeller: the plane it stands in (depth = a + b across + c up, from the hub) and the direction of each blade
function bladesOf(P, meshes, e, [x, y, front], every) {
  const ends = [], M = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], lines = [];
  for (const {w, pts} of meshes) for (const i of pts[e]) if (w[i * 3 + 2] < front + P.deep) { const q = [w[i * 3] - x, w[i * 3 + 1] - y, w[i * 3 + 2]], d = Math.hypot(q[0], q[1]); if (d > P.tip && d < (P.long || 2.4) && !every.some((o) => Math.hypot(w[i * 3] - o[0], w[i * 3 + 1] - o[1]) < d - 1e-6)) ends.push(q); }
  if (ends.length < 3) return null;
  for (const [p, q, z] of ends) [1, p, q].forEach((r, i) => [1, p, q, z].forEach((c, j) => { M[i][j] += r * c; }));
  M[1][1] += 1e-3; M[2][2] += 1e-3;
  for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) if (k !== i) { const f = M[k][i] / M[i][i]; for (let j = i; j < 4; j++) M[k][j] -= f * M[i][j]; }
  for (let left = ends; left.length;) {
    const [p, q] = left.reduce((m, e) => (Math.hypot(e[0], e[1]) > Math.hypot(m[0], m[1]) ? e : m)), on = new Set(left.filter((e) => e[0] * p + e[1] * q > 0 && Math.abs(e[0] * q - e[1] * p) / Math.hypot(p, q) < 0.4)); let sx = 0, sy = 0; for (const e of on) { sx += e[0]; sy += e[1]; } const l = Math.hypot(sx, sy);
    lines.push([sx / l, sy / l]); left = left.filter((e) => !on.has(e));
  }
  return {plane: M.map((r, i) => r[3] / r[i]), lines};
}
// marks in `off` the triangles of one propeller; gives back how many
function cutBlades(P, m, [x, y], b, others, off) {
  const {w, idx} = m, long = P.long || 2.4, [a, bx, by] = b.plane, n = w.length / 3, OUT = 1, IN = 2, kind = new Uint8Array(n), disc = new Uint8Array(n), near = [], all = [];
  // OUT: past the cowling, so blade for certain. IN: along a blade's line inside that; there it must hang together with what is blade already, or a piece of cowling that reaches as far forward would go too
  for (let i = 0; i < n; i++) {
    const p = w[i * 3] - x; if (p > long || p < -long) continue;
    const q = w[i * 3 + 1] - y, z = w[i * 3 + 2] - a - bx * p - by * q; if (z >= 0.45) continue;
    const d = Math.hypot(p, q); if (d < P.hub || d > long) continue;
    disc[i] = d > P.hub && d < long ? 1 : 0;
    if (z > 0.42 || others.some((o) => o[0] !== x && Math.hypot(w[i * 3] - o[0], w[i * 3 + 1] - o[1]) < 1.25)) continue;
    if (d > (P.clear || P.tip)) kind[i] = OUT;
    else if (z < (d < 0.55 ? 0.1 : d < 0.7 ? 0.22 : 0.15) && b.lines.some(([s, t]) => p * s + q * t > 0 && Math.abs(p * t - q * s) < 0.32)) kind[i] = IN;
  }
  const spot = new Map(), same = (i) => { const k = ((Math.round(w[i * 3] * 500) + 65536) * 131072 + Math.round(w[i * 3 + 1] * 500) + 65536) * 131072 + Math.round(w[i * 3 + 2] * 500) + 65536, f = spot.get(k); if (f === undefined) { spot.set(k, i); return i; } return f; };   // the paint's seams split a corner in two
  for (let t = 0, i = 0; i < idx.length; t++, i += 3) {
    const p = idx[i], q = idx[i + 1], r = idx[i + 2]; if (off[t] || !(disc[p] || disc[q] || disc[r] || kind[p] || kind[q] || kind[r])) continue;
    const c = [t, same(p), same(q), same(r)]; all.push(c); if (kind[p] || kind[q] || kind[r]) near.push(c);
  }
  const blade = new Uint8Array(n); let cut = 0, more = true; for (const c of near) for (let k = 1; k < 4; k++) if (kind[c[k]] === OUT) blade[c[k]] = 1;
  while (more) { more = false; for (const c of near) if (blade[c[1]] || blade[c[2]] || blade[c[3]]) for (let k = 1; k < 4; k++) if (kind[c[k]] && !blade[c[k]]) { blade[c[k]] = 1; more = true; } }
  for (const c of near) { let k = 0, sure = false; for (let j = 1; j < 4; j++) if (blade[c[j]]) { k++; if (kind[c[j]] === OUT) sure = true; } if (sure || k >= (P.whole || 1)) { off[c[0]] = 1; cut++; } }
  // slivers of blade left hanging in the air: whatever is joined to nothing outside the propeller's own disc
  const up = new Map(), root = (i) => { let j = i; while (up.has(j)) j = up.get(j); while (i !== j) { const k = up.get(i); up.set(i, j); i = k; } return j; }, held = new Set();
  for (const c of all) if (!off[c[0]]) for (let k = 2; k < 4; k++) { const p = root(c[1]), q = root(c[k]); if (p !== q) up.set(p, q); }
  for (const c of all) if (!off[c[0]]) for (let k = 1; k < 4; k++) if (!disc[c[k]]) held.add(root(c[k]));
  for (const c of all) if (!off[c[0]] && !held.has(root(c[1]))) { off[c[0]] = 1; cut++; }
  return cut;
}
// the point of the spinner: the middle of the most forward metal within `reach` of x0 (and of y0, when it is known), and how far forward it is
function middle(meshes, e, x0, y0, reach, y) {
  let z = Infinity, n = 0, sx = 0, sy = 0; const ok = (w, i) => Math.abs(w[i * 3] - x0) < reach && (y === undefined || Math.abs(w[i * 3 + 1] - y0) < reach);
  for (const {w, pts} of meshes) for (const i of pts[e]) if (w[i * 3 + 2] < z && ok(w, i)) z = w[i * 3 + 2];
  for (const {w, pts, used} of meshes) for (const i of pts[e]) if (w[i * 3 + 2] < z + 0.2 && ok(w, i)) { const k = used[i]; n += k; sx += w[i * 3] * k; sy += w[i * 3 + 1] * k; }   // each corner counts once for every triangle on it
  return [sx / n, sy / n, z];
}
// A request can stay without any answer, and then the loading screen never ended. When nothing at all has come for ten seconds the file is asked for once more, beside the first request, and whichever is
// there first counts: a slow line that is still bringing something is left alone. `?again`: the same address would only wait for the request that is stuck.
const QUIET = 10000, TRIES = 3;
export function fetchModel(loader, url) {
  return new Promise((done, fail) => {
    let tries = 0, open = 0, timer = 0, over = false;
    const end = (how, x) => { if (over) return; over = true; clearTimeout(timer); how(x); };
    const heard = () => { clearTimeout(timer); if (!over) timer = setTimeout(silent, QUIET); };
    const ask = () => {
      const u = tries ? url + '?again=' + tries : url; tries++; open++; heard();
      loader.loadAsync(u, heard).then((g) => end(done, g), (e) => { open--; if (over) return; if (tries < TRIES) ask(); else if (!open) end(fail, e); });
    };
    const silent = () => { if (over) return; if (tries < TRIES) { console.warn('D-Day: no answer, asking again for', url); ask(); } else end(fail, new Error('no answer for ' + url)); };
    ask();
  });
}
export async function loadModels() {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  // a phone gets the 1024 px skin of our own ship (the full one holds three 2048 px maps, about 100 MB of GPU memory)
  const phone = matchMedia('(pointer:coarse)').matches && !new URLSearchParams(location.search).has('hires');
  // the full B-24, P-47 and Spitfire are never drawn (the formation and escorts use their 12k and 3k levels): 1.3 MB less to wait for. ?allmodels loads them (the test inspector).
  const all = location.search.includes('allmodels');
  const jobs = Object.entries(MODELLED).filter(([kind]) => all || !['b24', 'p47', 'spitfire'].includes(kind)).map(([kind, m]) => [kind, m, kind === 'b17' && phone ? 'dday-b17-1k.glb' : m.file]);
  for (const [kind, file] of Object.entries(LOD)) jobs.push([kind + '#lod', MODELLED[kind], file]);
  for (const [kind, file] of Object.entries(FAR)) jobs.push([kind + '#far', MODELLED[kind], file]);
  const one = async ([key, m, file]) => {
    const kind = key.split('#')[0];   // '#far' too: its blades stayed on, standing still, and it is the model most of the formation is drawn with
    const scene = (await fetchModel(loader, new URL('../models/' + file, import.meta.url).href)).scene, t0 = performance.now();
    const size = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3());
    scene.scale.multiplyScalar(m.span / Math.max(size.x, size.z));
    scene.rotation.y = m.yaw;
    const root = new THREE.Group();
    root.add(scene);
    const at = removeProps(kind, root, !key.includes('#'));
    if (kind === 'b17') cleanWing(root, at);
    const level = key.includes('#');
    if (!level) paintMarkings(kind, root, m.span);   // the formation is too far off to read a star: its decals are four draw items a ship
    const out = level ? mergeGroup(root) : root;
    if (level && ['b17', 'b24', 'p47', 'spitfire'].includes(kind)) out.traverse((n) => { if (n.isMesh) n.material = moonlit(n.material); });
    models.set(key, out);
    performance.measure('dday work on ' + key, {start: t0});
  };
  const later = (j) => !all && (j[0] === 'bf109' || j[0] === 'fw190'), first = Promise.all(jobs.filter((j) => !later(j)).map(one));
  foesIn = first.then(async () => { for (const j of jobs.filter(later)) { await one(j); await new Promise((r) => setTimeout(r, 60)); } }); foesIn.catch((e) => console.error('D-Day: the fighters close up did not load', e));
  await first;
}

const OLIVE = 0x555a36, BELLY = 0x8d9399, METAL = 0xaeb6bd, DARK = 0x191a1a, GLASS = 0x6f93a3,
  GREY = 0x7d8583, PALE = 0xa9b6bd, GREEN = 0x4b5540, STRIPE_W = 0xe8e6dc, STRIPE_B = 0x17181a;

const paint = (g, hex, under) => {
  g = g.index ? g.toNonIndexed() : g;
  if (!g.attributes.normal) g.computeVertexNormals();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3);
  const top = new THREE.Color(hex), bot = new THREE.Color(under ?? hex), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    t.copy(n.getY(i) < -0.25 ? bot : top);
    // panel-to-panel variation, so a flank is not one flat colour
    const s = Math.sin(Math.floor(p.getX(i) * 0.9) * 12.9898 + Math.floor(p.getZ(i) * 0.9) * 78.233) * 43758.5453;
    t.multiplyScalar(0.9 + 0.2 * (s - Math.floor(s)));
    c[i * 3] = t.r; c[i * 3 + 1] = t.g; c[i * 3 + 2] = t.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
};

// a body of revolution along z. rows: [z, radius, yOffset]
function body(rows, x = 0, y = 0, sx = 1, sy = 1, seg = 20) {
  const pts = rows.map(([z, r]) => new THREE.Vector2(Math.max(r, 0.001), z));
  const g = new THREE.LatheGeometry(pts, seg);
  g.rotateX(Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    let off = 0;
    for (let k = 0; k < rows.length - 1; k++) {
      const a = rows[k], b = rows[k + 1];
      if (z >= a[0] - 1e-6 && z <= b[0] + 1e-6) { off = (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * (z - a[0]) / ((b[0] - a[0]) || 1); break; }
    }
    p.setXYZ(i, p.getX(i) * sx + x, p.getY(i) * sy + y + off, z);
  }
  g.computeVertexNormals();
  return g;
}

// a flying surface from a planform: half span, root chord, tip chord, sweep, thickness, dihedral
function wing({half, root, tip, sweep = 0, t = 0.32, dih = 0, z = 0, y = 0, x0 = 0, round = 0.55}) {
  const N = 10, M = 8, pos = [], idx = [];
  for (const side of [-1, 1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const u = i / N, tipK = u > 0.86 ? Math.sqrt(Math.max(0.02, 1 - ((u - 0.86) / 0.14) ** 2 * (1 - round * 0.2))) : 1;
      const chord = (root + (tip - root) * u) * tipK, th = t * (1 - 0.65 * u) * tipK;
      const lead = z + sweep * u + ((root + (tip - root) * u) - chord) * 0.4;
      for (let j = 0; j < M; j++) {
        const a = j / M * Math.PI * 2, cx = (1 - Math.cos(a)) / 2;
        pos.push(side * (x0 + u * half), y + u * dih + Math.sin(a) * th * (1.15 - cx) , lead + cx * chord);
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const a = base + i * M + j, b = base + i * M + (j + 1) % M, c = a + M, d = b + M;
      if (side > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function fin({h, root, tip, sweep, z, y, x = 0, t = 0.16}) {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.quadraticCurveTo(sweep * 0.35, h * 0.55, sweep, h * 0.92); s.quadraticCurveTo(sweep + tip * 0.5, h * 1.08, sweep + tip, h * 0.88);
  s.lineTo(root, 0);
  const g = new THREE.ExtrudeGeometry(s, {depth: t, bevelEnabled: false, curveSegments: 6});
  g.translate(0, 0, -t / 2); g.rotateY(-Math.PI / 2); g.translate(x, y, z);
  return g;
}

const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1) => { const g = new THREE.SphereGeometry(r, 16, 10); g.scale(sx, sy, sz); g.translate(x, y, z); return g; };
const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };

function insignia(parts, kind, x, y, z, r) {
  // flat roundels on the upper and lower skin: US star, RAF roundel, or the German straight cross
  const disc = (rr, hex, dy) => { for (const s of [1, -1]) { const g = new THREE.CircleGeometry(rr, 20); g.rotateX(-Math.PI / 2 * s); g.translate(x, y + s * dy, z); parts.push(paint(g, hex)); } };
  if (kind === 'us') {
    disc(r, 0x1d2f5e, 0.02);
    const sh = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, q = i % 2 ? r * 0.38 : r * 0.96; sh[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q); }
    for (const s of [1, -1]) { const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2 * s); g.translate(x, y + s * 0.04, z); parts.push(paint(g, STRIPE_W)); }
  } else if (kind === 'raf') { disc(r, 0x23386e, 0.02); disc(r * 0.68, STRIPE_W, 0.035); disc(r * 0.34, 0xa8322b, 0.05); }
  else {
    for (const s of [1, -1]) for (const [w, d, hex, dy] of [[r * 2.1, r * 0.75, STRIPE_W, 0.02], [r * 0.75, r * 2.1, STRIPE_W, 0.02], [r * 2, r * 0.45, STRIPE_B, 0.04], [r * 0.45, r * 2, STRIPE_B, 0.04]]) {
      const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2 * s); g.translate(x, y + s * dy, z); parts.push(paint(g, hex));
    }
  }
}

function stripes(parts, from, step, y, z, chord, th, dih, half) {
  // the black and white invasion bands of June 1944, five to a wing
  for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
    const x = from + i * step, g = new THREE.BoxGeometry(step, th, chord);
    g.translate(side * x, y + x / half * dih, z); parts.push(paint(g, i % 2 ? STRIPE_W : STRIPE_B));
  }
}

function single({len, span, chord, nose, color, under, mark, radial, invasion, elliptic}) {
  const p = [], props = [], L = len, h = L / 2, R = radial ? 0.72 : 0.55;
  p.push(paint(body([[-h, radial ? R * 0.92 : 0.28], [-h + 0.6, R * (radial ? 1 : 0.85)], [-h + L * 0.3, R], [-h + L * 0.6, R * 0.72, 0.1], [h - 0.3, 0.16, 0.28], [h, 0.02, 0.3]], 0, 0, 0.88, 1.08, 14), color, under));
  p.push(paint(body([[-h - 0.1, radial ? R * 0.55 : 0.2], [-h + 0.5, radial ? R * 0.88 : 0.45]], 0, 0, 1, 1, 14), nose));
  p.push(paint(wing({half: span / 2, root: chord, tip: chord * (elliptic ? 0.62 : 0.5), sweep: chord * (elliptic ? 0.22 : 0.3), t: 0.17, dih: 0.55, z: -h + L * 0.27, y: -0.28, round: elliptic ? 1 : 0.5}), color, under));
  p.push(paint(wing({half: span * 0.18, root: chord * 0.52, tip: chord * 0.3, sweep: chord * 0.14, t: 0.08, z: h - chord * 0.55, y: 0.3}), color, under));
  p.push(paint(fin({h: L * 0.17, root: L * 0.19, tip: L * 0.08, sweep: L * 0.1, z: h - L * 0.19, y: 0.32, t: 0.1}), color));
  p.push(paint(ball(0.42, 0, R * 1.0, -h + L * 0.45, 0.72, 0.75, 2.0), GLASS));
  if (invasion) stripes(p, span * 0.2, span * 0.04, -0.28 + 0.02, -h + L * 0.27 + chord * 0.55, chord * 0.92, 0.3, 0.55, span / 2);
  insignia(p, mark, -span * 0.39, -0.28 + 0.55 * 0.78 + 0.1, -h + L * 0.27 + chord * 0.52, chord * 0.22);
  insignia(p, mark, span * 0.39, -0.28 + 0.55 * 0.78 + 0.1, -h + L * 0.27 + chord * 0.52, chord * 0.22);
  props.push([0, 0, -h - 0.22, radial ? 1.85 : 1.7]);
  return {parts: p, props};
}

function lightning() {
  const p = [], props = [];
  p.push(paint(body([[-4.6, 0.05], [-4, 0.45], [-2.2, 0.6], [0, 0.58], [1.6, 0.2]], 0, 0.1, 0.85, 1.1, 14), METAL));
  p.push(paint(ball(0.45, 0, 0.62, -1.9, 0.75, 0.7, 1.9), GLASS));
  p.push(paint(wing({half: 7.9, root: 2.9, tip: 1.4, sweep: 0.9, t: 0.22, dih: 0.45, z: -2.3}), METAL, BELLY));
  for (const s of [-1, 1]) {
    p.push(paint(body([[-5.2, 0.4], [-4.3, 0.58], [-1, 0.55], [2, 0.38], [6.2, 0.22, 0.2]], s * 2.45, 0, 0.9, 1.1, 12), METAL));
    p.push(paint(fin({h: 1.9, root: 1.7, tip: 0.8, sweep: 0.8, z: 5.1, y: -0.45, x: s * 2.45, t: 0.11}), METAL));
    props.push([s * 2.45, 0, -5.45, 1.75]);
  }
  p.push(paint(wing({half: 3.1, root: 1.1, tip: 1.05, t: 0.08, z: 5.5, y: 0.2}), METAL));
  stripes(p, 3.6, 0.55, 0.12, -0.95, 2.1, 0.3, 0.45, 7.9);
  insignia(p, 'us', -6.4, 0.55, -0.9, 0.55); insignia(p, 'us', 6.4, 0.55, -0.9, 0.55);
  return {parts: p, props};
}

export function fortressParts({own = false} = {}) {
  const p = [], props = [], seg = own ? 28 : 16;
  p.push(paint(body([[-11.3, 0.3], [-10.6, 0.95], [-9.2, 1.18], [-5, 1.3], [1.5, 1.28], [6.5, 0.95, 0.25], [10.5, 0.6, 0.42], [13.0, 0.42, 0.5], [13.6, 0.05, 0.55]], 0, 0, 0.95, 1.06, seg), OLIVE, BELLY));
  p.push(paint(body([[-11.75, 0.02], [-11.3, 0.55], [-10.55, 0.97]], 0, 0, 0.95, 1.06, seg), GLASS));
  p.push(paint(ball(0.95, 0, 1.12, -7.0, 0.82, 0.55, 1.7), GLASS));
  p.push(paint(wing({half: 15.8, root: 5.6, tip: 2.3, sweep: 2.4, t: 0.55, dih: 1.25, z: -4.9, y: -0.55}), OLIVE, BELLY));
  p.push(paint(wing({half: 6.55, root: 3.0, tip: 1.5, sweep: 1.2, t: 0.22, dih: 0.1, z: 9.3, y: 0.75}), OLIVE, BELLY));
  p.push(paint(fin({h: 4.75, root: 4.2, tip: 1.6, sweep: 2.9, z: 8.9, y: 0.9, t: 0.24}), OLIVE));
  // the dorsal fillet that runs up into the big G-model fin
  p.push(paint(fin({h: 1.35, root: 6.5, tip: 0.6, sweep: 5.6, z: 3.6, y: 0.95, t: 0.2}), OLIVE));
  p.push(paint(box(0.04, 1.15, 0.9, 0.14, 4.35, 12.2), 0xd9b64a), paint(box(0.04, 1.15, 0.9, -0.14, 4.35, 12.2), 0xd9b64a));
  for (const x of [-7.6, -4.0, 4.0, 7.6]) {
    const u = Math.abs(x) / 15.8, z = -4.9 + 2.4 * u, y = -0.55 + 1.25 * u - 0.12;
    p.push(paint(body([[z - 1.75, 0.66], [z - 1.2, 0.72], [z + 1.2, 0.62], [z + 3.6, 0.3], [z + 4.6, 0.06]], x, y, 1, 1, 16), OLIVE, BELLY));
    p.push(paint(body([[z - 1.95, 0.6], [z - 1.72, 0.7]], x, y, 1, 1, 16), METAL));
    p.push(paint(body([[z - 1.88, 0.02], [z - 1.72, 0.58]], x, y, 1, 1, 16), DARK));
    props.push([x, y, z - 2.2, 1.77]);
  }
  insignia(p, 'us', -11.3, 0.62, -1.6, 1.15);
  insignia(p, 'us', 11.3, 0.62, -1.6, 1.15);
  if (!own) {
    p.push(paint(ball(0.62, 0, -1.55, 1.6), GLASS), paint(ball(0.6, 0, 1.5, -4.6), GLASS));
    for (const s of [-1, 1]) p.push(paint(box(0.06, 0.06, 1.3, s * 0.14, 0.55, 14.1), DARK));
  }
  return {parts: p, props};
}

function liberator() {
  const p = [], props = [];
  p.push(paint(body([[-10.3, 0.15], [-9.6, 1.15, -0.1], [-7.5, 1.42], [2.5, 1.4], [7, 0.95, 0.4], [10.4, 0.45, 0.7], [10.9, 0.05, 0.75]], 0, 0, 0.82, 1.28), OLIVE, BELLY));
  p.push(paint(ball(0.8, 0, 1.55, -6.6, 0.85, 0.55, 1.6), GLASS), paint(ball(0.85, 0, -0.1, -10, 1, 1, 0.8), GLASS));
  p.push(paint(wing({half: 16.8, root: 4.3, tip: 1.7, sweep: 1.6, t: 0.42, dih: 0.9, z: -3.3, y: 1.35, round: 0.3}), OLIVE, BELLY));
  p.push(paint(wing({half: 4.1, root: 2.3, tip: 1.7, sweep: 0.3, t: 0.16, z: 8.2, y: 0.95}), OLIVE, BELLY));
  for (const s of [-1, 1]) { const g = fin({h: 3.3, root: 2.5, tip: 1.5, sweep: 0.55, z: 8.2, y: -0.55, x: s * 4.15, t: 0.2}); p.push(paint(g, OLIVE)); }
  for (const x of [-8.2, -4.3, 4.3, 8.2]) {
    const u = Math.abs(x) / 16.8, z = -3.3 + 1.6 * u, y = 1.35 + 0.9 * u - 0.25;
    p.push(paint(body([[z - 1.7, 0.64], [z - 1.1, 0.7], [z + 1.6, 0.55], [z + 4, 0.08]], x, y, 0.95, 1.12, 14), OLIVE, BELLY));
    p.push(paint(body([[z - 1.82, 0.02], [z - 1.68, 0.56]], x, y, 0.95, 1.12, 14), DARK));
    props.push([x, y, z - 2.1, 1.75]);
  }
  insignia(p, 'us', -12, 2.2, -0.9, 1.1); insignia(p, 'us', 12, 2.2, -0.9, 1.1);
  return {parts: p, props};
}

const KINDS = {
  b17: () => fortressParts(),
  b24: liberator,
  p51: () => single({len: 9.8, span: 11.3, chord: 2.5, nose: 0xc8342b, color: METAL, under: BELLY, mark: 'us', invasion: true}),
  p47: () => single({len: 11, span: 12.4, chord: 2.8, nose: 0xe6dfc8, color: GREEN, under: BELLY, mark: 'us', radial: true, invasion: true}),
  p38: lightning,
  spitfire: () => single({len: 9.1, span: 11.2, chord: 2.45, nose: 0x30343a, color: GREEN, under: PALE, mark: 'raf', invasion: true, elliptic: true}),
  bf109: () => single({len: 8.9, span: 9.9, chord: 2.1, nose: 0xe2b023, color: GREY, under: PALE, mark: 'de'}),
  fw190: () => single({len: 9, span: 10.5, chord: 2.3, nose: 0xe2b023, color: 0x5d6660, under: PALE, mark: 'de', radial: true}),
};
export const KIND_NAMES = {b17: 'B-17G Flying Fortress', b24: 'B-24 Liberator', p51: 'P-51D Mustang', p47: 'P-47 Thunderbolt', p38: 'P-38 Lightning', spitfire: 'Spitfire Mk IX', bf109: 'Bf 109G', fw190: 'Fw 190A'};

export function skinMaterial() {
  return new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.52, metalness: 0.45, side: THREE.DoubleSide});
}

// A turning propeller, as the eye has it at cruising speed: a thin soft disc with three faint smeared blades going round in it. All of an aeroplane's propellers are one mesh, and the turning is
// done in the shader (propTurn, the angle), so a ship costs one more thing to draw. Pale where the moon takes the disc, dark where a blade is: it reads against the night and against a cloud.
export const propTurn = uniform(0);
const propMat = new THREE.MeshBasicNodeMaterial({transparent: true, side: THREE.DoubleSide, depthWrite: false});
{ const q = uv().sub(0.5).mul(2), r = length(q), blade = pow(cos(atan(q.y, q.x).sub(propTurn).mul(1.5)).abs(), 7), rim = float(1).sub(smoothstep(0.9, 1, r)), hub = smoothstep(0.1, 0.24, r);
  propMat.colorNode = mix(vec3(0.42, 0.47, 0.56), vec3(0.035, 0.04, 0.05), blade);
  propMat.opacityNode = mix(float(0.11), float(0.5), blade).mul(rim).mul(hub); }
// the size of the real ones, in metres from the hub to the tip; back: how far behind the point of the spinner they turn
const BLADE = {b17: 1.77, b24: 1.77, p47: 1.98, spitfire: 1.62, bf109: 1.5, fw190: 1.65}, propGeo = new Map(), propOf = new WeakMap();
function addProps(g, kind) {
  const at = hubs.get(kind)?.map(([x, y, z]) => [x, y, z + 0.12 + (PROPS[kind].turn ?? 0.3), BLADE[kind]]) || geos(kind).props;
  if (!propGeo.has(kind)) propGeo.set(kind, mergeGeometries(at.map(([x, y, z, r]) => new THREE.CircleGeometry(r, 32).translate(x, y, z))));
  const m = new THREE.Mesh(propGeo.get(kind), propMat); m.name = 'propellers'; m.renderOrder = 1; g.add(m); propOf.set(g, m);
}

const cache = new Map();
function geos(kind) {
  if (!cache.has(kind)) {
    const {parts, props} = KINDS[kind]();
    cache.set(kind, {skin: mergeGeometries(parts), props});
  }
  return cache.get(kind);
}

// one aircraft: a merged skin and its turning propellers
// lod: false = the full model only (hero shots, the cutscene copies); 'ship' = formation and escorts (12k, then 3k); 'enemy' = full, 8k, 2k
export function makePlane(kind, mat, lod = false) {
  const G = geos(kind), g = new THREE.Group();
  const keys = !(models.has(kind) || models.has(kind + '#lod')) ? [] : lod === 'enemy' ? [kind, kind + '#lod', kind + '#far'] : lod ? [kind + '#lod', kind + '#far'] : [kind];
  const levels = [];
  for (const k of keys) if (models.has(k)) { const o = models.get(k).clone(); o.visible = levels.length === 0; g.add(o); levels.push(o); }
  if (!levels.length) g.add(new THREE.Mesh(G.skin, mat));
  addProps(g, kind);
  g.userData = {kind, levels, tier: lod || 'full'};
  return g;
}
// how many detail levels an enemy of this kind would be built with by now: his close-up model comes in after START
export const enemyLevels = (kind) => ['', '#lod', '#far'].filter((k) => models.has(kind + k)).length;
// which detail level to draw for an aircraft px pixels across (cut: a cutscene or kill cam is looking, so the best one)
export function pickLevel(g, px, cut = false) {
  const L = g.userData.levels, p = propOf.get(g); if (p) p.visible = cut || px > 12;   // smaller than that a propeller is less than a pixel
  if (!L || L.length < 2) return;
  const i = cut ? 0 : g.userData.tier === 'enemy' ? (px >= 110 ? 0 : px >= 40 ? 1 : 2) : (px >= 150 ? 0 : 1);
  for (let k = 0; k < L.length; k++) L[k].visible = k === Math.min(i, L.length - 1);
}
// the outline of an aircraft: its coarsest level's triangles as one position-only geometry, drawn inflated and back-facing behind the plane
const hulls = new Map();
export function hullOf(kind) {
  if (hulls.has(kind)) return hulls.get(kind);
  const root = models.get(kind + '#far') || models.get(kind + '#lod') || models.get(kind); let geo = null;
  if (root) {
    const list = [];
    root.updateMatrixWorld(true);
    root.traverse((n) => { if (n.isMesh) { let g = n.geometry.index ? n.geometry.toNonIndexed() : n.geometry.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k); list.push(g); } });
    try { geo = list.length === 1 ? list[0] : mergeGeometries(list); } catch (e) { console.warn('D-Day: no outline for', kind, e); }
  }
  hulls.set(kind, geo);
  return geo;
}
// the world size of a loaded model, for the test that every level of a ship is the size of the ship
export function modelSize(key) {
  if (!models.has(key)) return null;
  const root = models.get(key); root.updateMatrixWorld(true);
  const s = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  return [s.x, s.y, s.z];
}

export function makeOwnShip(mat) {
  const {parts, props} = fortressParts({own: true}), g = new THREE.Group();
  g.add(models.has('b17') ? models.get('b17').clone() : new THREE.Mesh(mergeGeometries(parts), mat));
  addProps(g, 'b17');
  g.userData = {kind: 'b17'};
  return g;
}
