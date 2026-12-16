// Suds & Thunder: the fighters as voxels, no DOM and no three.js. A body is ten parts, each a grid of cubes in the space of the joint that carries it.
// x is the way the fighter faces, y is up, z is across. view.js draws them; brawler.test.mjs checks them.

export const LOOKS = {
  mags:    {skin: 0xe8a57e, top: 0x2f9e97, leg: 0x24706f, shoe: 0x4a3548, hand: 0xf2c14e, hair: 0x6b3424, acc: ['bandana', 0xcf4a45], bib: 0x24706f},
  dez:     {skin: 0x8d5439, top: 0xe5862f, leg: 0x3b4a78, shoe: 0xe9e2d2, hand: 0x8d5439, hair: 0x241a1c, acc: ['cap', 0x34589f], bigfeet: true},
  pigeon:  {skin: 0xb9bdc9, top: 0x767e91, leg: 0x50566a, shoe: 0xe67a35, hand: 0xb9bdc9, acc: ['beak', 0xe67a35], bigfeet: true},
  baker:   {skin: 0xdf9a78, top: 0xefe6d2, leg: 0xa9957a, shoe: 0x5a3b2a, hand: 0xdf9a78, hair: 0x7a5236, acc: ['toque', 0xf7f1e4], belly: true},
  karate:  {skin: 0xe6b08e, top: 0x454b7a, leg: 0x30355a, shoe: 0x231e2b, hand: 0xe6b08e, hair: 0x231f28, acc: ['headband', 0xcf4a45], tie: 0xf2c14e},
  presser: {skin: 0xcc8f70, top: 0xeceaf0, leg: 0x302d3a, shoe: 0x1b1820, hand: 0xcc8f70, hair: 0x3a3038, acc: ['flat', 0x302d3a], vest: 0x302d3a},
  bigcoo:  {skin: 0xaab0c0, top: 0x596075, leg: 0x3f4456, shoe: 0xe67a35, hand: 0xaab0c0, acc: ['beak', 0xe67a35], belly: true, crown: 0xf2c14e, bigfeet: true},
  crumb:   {skin: 0xdf9a78, top: 0xe58aa0, leg: 0x84485a, shoe: 0x4a2a34, hand: 0xdf9a78, hair: 0xcfc9dc, acc: ['bun', 0xcfc9dc], belly: true},
  auditor: {skin: 0xdcab8b, top: 0x28603c, leg: 0x1d4129, shoe: 0x1a1718, hand: 0xdcab8b, hair: 0xaaa8a6, acc: ['headband', 0xf1ece2], tie: 0xcf4a45, glasses: true},
  starch:  {skin: 0xe9bb9b, top: 0xdfd8f0, leg: 0x533284, shoe: 0x241638, hand: 0xf5f1ea, hair: 0x1d191d, acc: ['tophat', 0x533284], tie: 0x533284, moustache: true},
};

export const PART_NAMES = ['hips', 'torso', 'head', 'upperR', 'foreR', 'upperL', 'foreL', 'thighR', 'shinR', 'thighL', 'shinL'];
const SIZE = {head: 0.043, torso: 0.055};   // cube edge in metres: the face gets finer cubes, so it can have a face
const LIMB = 0.05;
export const STUFFING = 0xb79bd6;           // what a fighter is made of under the paint: they are toys, they lose stuffing

// a shape: centre c, half sizes h, roundness n (2 is an egg, 4 a soft box, 8 nearly a box), colour (number, or a function of x, y, z)
const S = (c, h, color, n = 4) => ({c, h, color, n});
const inside = (s, x, y, z) => Math.abs((x - s.c[0]) / s.h[0]) ** s.n + Math.abs((y - s.c[1]) / s.h[1]) ** s.n + Math.abs((z - s.c[2]) / s.h[2]) ** s.n <= 1;

function headShapes(L) {
  const face = (x, y, z) => {
    const az = Math.abs(z);
    if (x > 0.175) {
      if (L.glasses && y > 0.25 && y < 0.37 && (az < 0.03 || (az > 0.045 && az < 0.175 && (y > 0.33 || y < 0.285 || az > 0.14)))) return 0x1a1620;
      if (y > 0.265 && y < 0.345 && az > 0.062 && az < 0.122) return 0x1a1620;
      if (y > 0.365 && y < 0.405 && az > 0.045 && az < 0.155) return L.hair ?? 0x3f4456;
      if (L.moustache && y > 0.13 && y < 0.2 && az < 0.165) return 0x1d191d;
      if (y > 0.085 && y < 0.135 && az < 0.075 && L.acc[0] !== 'beak') return 0x8a3b36;
      if (y > 0.17 && y < 0.225 && az > 0.125 && az < 0.185 && L.acc[0] !== 'beak') return 0xdd7f72;
    }
    if (L.hair != null && (y > 0.425 || (x < -0.07 && y > 0.17) || (x < 0.06 && az > 0.19 && y > 0.3))) return L.hair;
    return L.skin;
  };
  const out = [S([0, 0.25, 0], [0.245, 0.265, 0.235], face, 3.6)];
  if (L.hair != null) out.push(S([-0.03, 0.47, 0], [0.23, 0.085, 0.235], L.hair, 3));
  const [kind, c] = L.acc;
  if (kind === 'bandana' || kind === 'headband') {
    out.push(S([0, 0.43, 0], [0.268, 0.055, 0.258], c, 6));
    out.push(S([-0.34, 0.38, 0.05], [0.12, 0.05, 0.035], c, 6), S([-0.33, 0.32, -0.06], [0.11, 0.045, 0.035], c, 6));
  } else if (kind === 'cap') {
    out.push(S([0, 0.49, 0], [0.265, 0.125, 0.255], c, 3.2), S([0.33, 0.445, 0], [0.16, 0.032, 0.2], 0xe9e2d2, 6));
  } else if (kind === 'beak') {
    out.push(S([0.31, 0.19, 0], [0.13, 0.085, 0.1], c, 2.6), S([0.43, 0.17, 0], [0.09, 0.05, 0.06], c, 2.6));
    for (let i = 0; i < 3; i++) out.push(S([-0.06 - i * 0.09, 0.56 - i * 0.05, 0], [0.05, 0.1, 0.05], 0x50566a, 2.4));
  } else if (kind === 'toque') {
    out.push(S([0, 0.6, 0], [0.19, 0.16, 0.19], c, 8), S([0, 0.78, 0], [0.27, 0.15, 0.26], c, 3));
  } else if (kind === 'bun') {
    out.push(S([-0.16, 0.57, 0], [0.135, 0.135, 0.135], c, 2.4));
  } else if (kind === 'flat') {
    out.push(S([0.04, 0.5, 0], [0.29, 0.065, 0.265], c, 4));
  } else if (kind === 'tophat') {
    out.push(S([0, 0.51, 0], [0.35, 0.032, 0.33], c, 3), S([0, 0.73, 0], [0.21, 0.22, 0.2], (x, y) => y < 0.6 ? 0xf2c14e : c, 8));
  }
  if (L.crown) for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; out.push(S([Math.cos(a) * 0.15, 0.6, Math.sin(a) * 0.15], [0.05, 0.14, 0.05], L.crown, 2.2)); }
  return out;
}

function torsoShapes(L) {
  const body = (x, y, z) => {
    if (L.tie && x > (L.belly ? 0.26 : 0.16) && Math.abs(z) < 0.04 && y > 0.2 && y < 0.64) return L.tie;
    if (L.vest && y < 0.5 && !(x > 0.12 && Math.abs(z) < 0.07)) return L.vest;
    if (L.bib && (y < 0.24 || (x > 0.1 && y < 0.5 && Math.abs(z) < 0.16) || (Math.abs(Math.abs(z) - 0.14) < 0.04))) return L.bib;
    return L.top;
  };
  return [S([0, 0.35, 0], L.belly ? [0.33, 0.43, 0.35] : [0.235, 0.42, 0.285], body, 3.4)];
}

export function shapesFor(kind, part) {
  const L = LOOKS[kind], big = L.bigfeet ? 1.2 : 1;
  switch (part.replace(/[RL]$/, '')) {
    case 'hips': return [S([0, 0, 0], [0.22, 0.18, 0.23], L.leg, 3.4)];
    case 'torso': return torsoShapes(L);
    case 'head': return headShapes(L);
    case 'upper': return [S([0, -0.15, 0], [0.105, 0.21, 0.105], L.top, 3.4)];
    case 'fore': return [S([0, -0.12, 0], [0.09, 0.17, 0.09], L.skin, 3.4), S([0.01, -0.35, 0], [0.145, 0.135, 0.13], L.hand, 3.6)];
    case 'thigh': return [S([0, -0.17, 0], [0.125, 0.23, 0.125], L.leg, 3.4)];
    case 'shin': return [S([0, -0.14, 0], [0.105, 0.2, 0.105], L.leg, 3.4), S([0.09, -0.32, 0], [0.22 * big, 0.105 * big, 0.135 * big], L.shoe, 3.6)];
    default: throw new Error('no such part ' + part);
  }
}

const cache = new Map();
// the cubes of one part: size, centres (x y z per cube) and colours. The same part of the same kind is built once.
export function voxelsFor(kind, part) {
  const key = kind + '/' + part.replace(/[RL]$/, '');
  if (cache.has(key)) return cache.get(key);
  const out = voxelise(shapesFor(kind, part), SIZE[part] || LIMB);
  cache.set(key, out);
  return out;
}
function voxelise(shapes, v) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const s of shapes) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], Math.floor((s.c[a] - s.h[a]) / v)); hi[a] = Math.max(hi[a], Math.ceil((s.c[a] + s.h[a]) / v)); }
  const pos = [], colors = [], cells = [];
  for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) {
    const x = (i + 0.5) * v, y = (j + 0.5) * v, z = (k + 0.5) * v;
    let hit = null;
    for (const s of shapes) if (inside(s, x, y, z)) hit = s;   // a later shape paints over an earlier one
    if (!hit) continue;
    pos.push(x, y, z); cells.push(i, j, k);
    colors.push(typeof hit.color === 'function' ? hit.color(x, y, z) : hit.color);
  }
  return {size: v, count: colors.length, pos: new Float32Array(pos), cells: new Int16Array(cells), colors: new Uint32Array(colors)};
}

// Where a blow lands, as a height on a fighter of size 1. Which arm or leg it takes cubes from follows from that.
export const BLOW_HEIGHT = {headbutt: 1.58, jab: 1.5, cross: 1.38, upper: 1.66, kick: 0.72, jumpkick: 1.5, swing: 1.45, spin: 1.25, cling: 1.2, slam: 0.95, charge: 1.0};
export const blowSize = (amount) => Math.min(90, Math.max(14, Math.round(amount * 4.5)));
export const KEEP = 0.45;   // the share of a part that ordinary punishment leaves on it

// takes up to n cubes off, nearest first. parts: [{vox, alive, toLocal(point) -> [x, y, z]}]. Returns [{part, n}] for what came off.
export function knock(parts, point, n) {
  const near = [], local = parts.map((pt) => pt.toLocal(point));
  // only the parts the blow can reach are searched cube by cube
  const gap = parts.map((pt, k) => { const b = box(pt.vox), [x, y, z] = local[k]; return Math.hypot(Math.max(b[0] - x, 0, x - b[3]), Math.max(b[1] - y, 0, y - b[4]), Math.max(b[2] - z, 0, z - b[5])); });
  const nearest = Math.min(...gap);
  parts.forEach((pt, part) => {
    if (gap[part] > nearest + 0.3) return;
    const [x, y, z] = local[part], {vox, alive} = pt;
    for (let i = 0; i < vox.count; i++) if (alive[i]) {
      const dx = vox.pos[i * 3] - x, dy = vox.pos[i * 3 + 1] - y, dz = vox.pos[i * 3 + 2] - z;
      near.push([dx * dx + dy * dy + dz * dz, part, i]);
    }
  });
  near.sort((a, b) => a[0] - b[0]);
  const left = parts.map((pt) => pt.alive.reduce((s, v) => s + v, 0)), out = [];
  for (const [, part, i] of near) {
    if (out.length >= n) break;
    if (left[part] <= Math.ceil(parts[part].vox.count * KEEP)) continue;
    left[part]--; parts[part].alive[i] = 0; out.push({part, n: i});
  }
  return out;
}

// the things in the street, in the same cubes as the people
function objectShapes(kind) {
  switch (kind) {
    case 'crate': return [S([0, 0.36, 0], [0.41, 0.36, 0.36], (x, y, z) => (Math.abs(y - 0.6) < 0.06 || Math.abs(y - 0.12) < 0.06 || (Math.abs(x) > 0.33 && Math.abs(z) > 0.28)) ? 0x8a5a2b : 0xc98f4a, 10)];
    case 'can': return [S([0, 0.41, 0], [0.33, 0.43, 0.33], (x, y) => (Math.floor(y / 0.12) % 2 ? 0x8fa3ad : 0x7d929d), 3), S([0, 0.88, 0], [0.37, 0.07, 0.37], 0x5f707a, 3), S([0, 0.99, 0], [0.11, 0.07, 0.06], 0x5f707a, 6)];
    case 'barrel': return [S([0, 0.47, 0], [0.37, 0.5, 0.37], (x, y) => (Math.abs(y - 0.24) < 0.055 || Math.abs(y - 0.7) < 0.055) ? 0x4e545c : 0xa6522f, 3)];
    case 'planter': return [S([0, 0.22, 0], [0.38, 0.24, 0.32], 0xc4704f, 6), S([0, 0.66, 0], [0.42, 0.33, 0.36], (x, y, z) => ((Math.floor(x / 0.09) * 7 + Math.floor(y / 0.09) * 13 + Math.floor(z / 0.09) * 5) % 9 === 0 ? 0xf2c14e : (Math.floor(x / 0.09) + Math.floor(z / 0.09)) % 2 ? 0x5d8a4a : 0x4b7a3f), 2.6)];
    case 'pipe': return [S([0, 0.08, 0], [0.63, 0.075, 0.075], (x) => x > 0.46 ? 0xd97a2b : 0xaab3bf, 8)];
    case 'baguette': return [S([0, 0.11, 0], [0.68, 0.11, 0.12], (x, y) => (y > 0.14 && Math.abs((x + 2) % 0.24 - 0.12) < 0.04) ? 0xf2d091 : 0xcf8f3c, 3)];
    default: throw new Error('no voxels for ' + kind);
  }
}
export function objectVoxels(kind) {
  const key = 'object/' + kind;
  if (!cache.has(key)) cache.set(key, voxelise(objectShapes(kind), kind === 'pipe' || kind === 'baguette' ? 0.045 : 0.065));
  return cache.get(key);
}

function box(vox) {
  if (!vox.box) {
    const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (let n = 0; n < vox.count; n++) for (let a = 0; a < 3; a++) { b[a] = Math.min(b[a], vox.pos[n * 3 + a]); b[a + 3] = Math.max(b[a + 3], vox.pos[n * 3 + a]); }
    vox.box = b;
  }
  return vox.box;
}
function neighbours(vox) {   // for each cube, the index of the cube on each of its six sides, or -1. Worked out once per part.
  if (vox.next) return vox.next;
  const key = (i, j, k) => ((i + 64) * 128 + (j + 64)) * 128 + (k + 64), at = new Map();
  for (let n = 0; n < vox.count; n++) at.set(key(vox.cells[n * 3], vox.cells[n * 3 + 1], vox.cells[n * 3 + 2]), n);
  const next = vox.next = new Int32Array(vox.count * 6);
  for (let n = 0; n < vox.count; n++) {
    const i = vox.cells[n * 3], j = vox.cells[n * 3 + 1], k = vox.cells[n * 3 + 2];
    [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach(([a, b, c], s) => { next[n * 6 + s] = at.get(key(i + a, j + b, k + c)) ?? -1; });
  }
  return next;
}
// which cubes can be seen: those with at least one of their six sides open. alive: Uint8Array over the part's cubes.
export function exposed(vox, alive) {
  const next = neighbours(vox), out = [];
  for (let n = 0; n < vox.count; n++) {
    if (!alive[n]) continue;
    for (let s = n * 6, e = s + 6; s < e; s++) if (next[s] < 0 || !alive[next[s]]) { out.push(n); break; }
  }
  return out;
}
