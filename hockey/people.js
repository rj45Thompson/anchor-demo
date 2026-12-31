// The people of Chunky Puck. Small pixel sprites (strings, drawn for this game) are turned into blocks: a head is carved from its side view and its front view,
// limbs and sticks are thick lines of blocks between hand-set points. Every frame of movement is its own set of blocks, like the frames of an old sprite.
// Local space: +x is where the player looks, +y up, +z the right hand. One block is U.
import { Vox } from '../kit/voxel.js';
export const U = 0.1;

// ---- heads: rows from the top, S side view (looking right), F front view (his right hand on the right of the picture)
const HEADS = [
  { S: ['..WW...', '.WWWW..', '.UUUUU.', 'TTTTTT.', 'TTTTTTT', 'UUUUUUU', 'HSSSSKS', 'HSSSSKS', 'HSSSSSS', '.SSSSS.', '..SSSS.'],
    F: ['..WW..', '.WWWW.', '.UUUU.', 'TTTTTT', 'TTTTTT', 'UUUUUU', 'SKSSKS', 'SKSSKS', 'SSSSSS', '.SMMS.', '..SS..'], nose: [3, 7, 2, 2] },
  { S: ['..TTTTT.', '.TTTTTTT', '.UUUUUUU', '.TTTTTTT', '.TTSSSSS', '.TSSSSKS', '.TSSSSKS', '.HHSSSSS', '.HHHHHHH', '..HHHHH.'],
    F: ['.TTTTTT.', 'TTTTTTTT', 'UUUUUUUU', 'TTTTTTTT', 'TSSSSSST', 'TSKSSKST', 'TSKSSKST', 'HHSSSSHH', 'HHHWWHHH', '.HHHHHH.'], nose: [2, 6, 3, 2] },
  { S: ['..TTTTT..', '.TTTTTTT.', '.UUUUUUU.', '.SSSSSSS.', 'SSSSSSKS.', 'SSSSSSKS.', 'SSSSSHHHH', 'SSSSSSSH.', '.SSSSSSS.'],
    F: ['...TTTT...', '..TTTTTT..', '..UUUUUU..', '.SSSSSSSS.', '.SKSSSSKS.', 'SSKSSSSKSS', 'SHHHHHHHHS', 'SHSSMMSSHS', '.SSSSSSSS.'], nose: [2, 5, 4, 2] },
];
const MASK = { S: ['..TTTTT.', '.TTTTTTT', '.TWWWWWW', '.TWWWWWW', '.TWWKKKK', '.TWWWWWW', '.TWWKKKK', '.TWWWWWW', '..WWWWW.'], F: ['.TTTTTT.', 'TTUTTUTT', 'TWWWWWWT', 'TWWWWWWT', 'WKKWWKKW', 'WWWWWWWW', 'WKWKKWKW', 'WWWWWWWW', '.WWWWWW.'] };
// ---- bodies: hip height, torso height, width (z) and depth (x), leg and arm thickness
const DIM = [{ hip: 9, th: 8, w: 6, d: 4, leg: 2, arm: 2, step: 1.25 }, { hip: 7, th: 8, w: 8, d: 5, leg: 3, arm: 3, step: 1 }, { hip: 5, th: 10, w: 13, d: 10, leg: 4, arm: 3, step: 0.8 }];
const DIGITS = { 0: '757', 1: '232', 2: '625', 3: '727' };

const SKINS = [['f3c7a2', 'e2a77c', 'f0b795'], ['8a5a3a', 'f0c09a', 'd9986e']], HAIRS = [['c86a2a', '4a2d1c', '8a5a34'], ['1f1a1c', 'e0b050', '5a3420']];
function palette(kit, team, type) {
  const n = (h) => parseInt(h, 16);
  return { T: kit.main, U: kit.trim, P: kit.pants, W: 0xf6f4ea, K: 0x1c1a26, S: n(SKINS[team][type]), H: n(HAIRS[team][type]), N: 0xe8836a, M: 0x9c3b3b, B: 0x2a2733, I: 0xb9c6d6, O: 0xc47a2e, D: 0x3a2a22, G: kit.glove, L: 0x7a4a2a, R: 0x111118, Y: 0xffd34a };
}
// one figure under construction; a rotate function lays it down for the falls
class Fig {
  constructor(pal) { this.v = new Vox(); this.p = pal; this.map = null; }
  set(x, y, z, k) { x = Math.round(x); y = Math.round(y); z = Math.round(z); if (this.map) [x, y, z] = this.map(x, y, z); if (y < 0) return; this.v.set(x, y, z, this.p[k] ?? k); }
  box(x, y, z, w, h, d, k) { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) for (let l = 0; l < d; l++) this.set(x + i, y + j, z + l, k); }
  limb(a, b, r, k, end) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2])))); for (let i = 0; i <= n; i++) { const t = i / n, o = (r - 1) / 2, c = end && t > 0.66 ? end : k; this.box(Math.round(a[0] + (b[0] - a[0]) * t - o), Math.round(a[1] + (b[1] - a[1]) * t - o), Math.round(a[2] + (b[2] - a[2]) * t - o), r, r, r, c); } }
  carve(H, x, y, z) {                                                             // side view and front view cut one block of a head
    const hy = H.S.length, dx = H.S[0].length, dz = H.F[0].length;
    for (let r = 0; r < hy; r++) { let front = -1; for (let i = 0; i < dx; i++) if (H.S[r][i] !== '.') front = i; for (let i = 0; i < dx; i++) for (let k = 0; k < dz; k++) { const s = H.S[r][i], f = H.F[r][k]; if (s === '.' || f === '.') continue; this.set(x + i - Math.floor(dx / 2), y + hy - 1 - r, z + k - Math.floor(dz / 2), i === front ? f : s === 'K' && k > 0 && k < dz - 1 ? 'S' : s); } }
    if (H.nose) { const [w, row, k, h] = H.nose; this.box(x + dx - Math.floor(dx / 2), y + hy - row - h + 1, z + k - Math.floor(dz / 2), w - 1, h, 2, 'N'); }
  }
}
function torso(f, D, y0, x0, lean, num, ref) {
  for (let y = 0; y < D.th; y++) {
    const t = y / (D.th - 1), sx = Math.round(x0 + lean * t), belly = D.w > 10 ? Math.sin(Math.min(1, t * 1.15) * Math.PI) : 0.6, w = Math.round(D.w * (D.w > 10 ? 0.78 + 0.22 * belly : 1)), d = Math.round(D.d * (D.w > 10 ? 0.72 + 0.28 * belly : 1));
    for (let i = 0; i < d; i++) for (let k = 0; k < w; k++) {
      const edge = (i === 0 || i === d - 1) && (k === 0 || k === w - 1), big = D.w > 10 && Math.hypot((i - (d - 1) / 2) / (d / 2), (k - (w - 1) / 2) / (w / 2)) > 1.12; if (edge || big) continue;
      let c = y < 2 ? 'P' : y === 3 || y === D.th - 1 ? 'U' : 'T'; if (ref) c = y < 2 ? 'B' : k % 2 ? 'B' : 'W';
      f.set(sx + i - Math.floor(d / 2), y0 + y, k - Math.floor(w / 2), c);
      if (i === 0 && !ref && num !== undefined) { const r = D.th - 3 - y, kk = k - Math.floor(w / 2) + 1; if (r >= 0 && r < 3 && kk >= 0 && kk < 3 && (+DIGITS[num][r] >> kk) & 1) f.set(sx - Math.floor(d / 2), y0 + y, k - Math.floor(w / 2), 'W'); }
    }
  }
}
function skate(f, x, y, z, w) { f.box(x - 1, y + 1, z - Math.floor(w / 2), 4, 2, Math.min(3, w), 'B'); f.box(x - 2, y, z, 6, 1, 1, 'I'); }
function stick(f, a, b, tip, wide) {                                               // from the upper hand over the lower hand to the blade on the ice
  f.limb(a, tip, 1, 'O'); f.box(Math.round(tip[0]), Math.round(tip[1]), Math.round(tip[2]), wide ? 4 : 4, wide ? 3 : 2, 1, 'D'); f.box(Math.round(a[0]), Math.round(a[1]), Math.round(a[2]), 1, 2, 1, 'W');
}
// ---- the frames: f = feet [x, lift, sideways], lean, up = body up or down, hr / hl = hands, tip = the blade, head = head moved
const lay = (x, y, z) => [y - 12, -x + 5, z];
const POSES = {
  stand0: { f: [[0, 0, 0], [0, 0, 0]], lean: 1, hr: [6, 6, 4], hl: [3, 9, -1], tip: [9, 0, 3] },
  stand1: { f: [[0, 0, 0], [0, 0, 0]], lean: 1, up: -1, hr: [6, 5, 4], hl: [3, 8, -1], tip: [9, 0, 3] },
  skate0: { f: [[-6, 1, -3], [3, 0, 0]], lean: 4, up: -1, hr: [8, 5, 4], hl: [4, 8, -1], tip: [11, 0, 3] },
  skate1: { f: [[-2, 1, -1], [1, 0, 0]], lean: 3, hr: [7, 6, 4], hl: [4, 9, -1], tip: [10, 0, 3] },
  skate2: { f: [[3, 0, 0], [-6, 1, 3]], lean: 4, up: -1, hr: [8, 5, 3], hl: [5, 8, -2], tip: [11, 0, 2] },
  skate3: { f: [[1, 0, 0], [-2, 1, 1]], lean: 3, hr: [7, 6, 3], hl: [4, 9, -2], tip: [10, 0, 2] },
  wind0: { f: [[2, 0, -1], [-3, 0, 1]], lean: 0, hr: [-3, 9, 5], hl: [2, 10, 1], tip: [-9, 8, 7] },
  wind1: { f: [[3, 0, -1], [-4, 0, 1]], lean: -2, up: -1, hr: [-5, 13, 4], hl: [-1, 11, 1], tip: [-10, 19, 5] },
  shot0: { f: [[4, 0, -1], [-5, 1, 1]], lean: 5, up: -2, hr: [9, 4, 3], hl: [6, 7, -1], tip: [13, 0, 1] },
  shot1: { f: [[4, 0, -1], [-6, 2, 1]], lean: 3, up: -1, hr: [9, 9, 0], hl: [5, 9, -3], tip: [15, 12, -4] },
  pass: { f: [[2, 0, 0], [-4, 0, 1]], lean: 4, up: -1, hr: [9, 5, 2], hl: [5, 8, -2], tip: [13, 1, 0] },
  check: { f: [[-5, 0, 0], [3, 0, 0]], lean: 7, up: -1, hr: [8, 9, 4], hl: [8, 9, -4], tip: [8, 10, 8], head: [1, -1] },
  push0: { f: [[-5, 0, 0], [-1, 0, 0]], lean: 6, up: -1, hr: [9, 9, 3], hl: [9, 8, -3], tip: [10, 9, 7], head: [0, -1] },
  push1: { f: [[-3, 0, 0], [-6, 0, 0]], lean: 7, up: -2, hr: [10, 8, 3], hl: [9, 9, -3], tip: [11, 9, 7], head: [1, -1] },
  punch0: { f: [[2, 0, -1], [-3, 0, 1]], lean: 2, hr: [-3, 11, 5], hl: [7, 10, -3], free: true },
  punch1: { f: [[-3, 0, -1], [2, 0, 1]], lean: 4, hr: [11, 11, 2], hl: [2, 11, -5], free: true },
  cheer0: { f: [[0, 0, -1], [0, 0, 1]], lean: 0, hr: [1, 19, 6], hl: [1, 17, -6], tip: [2, 30, 8] },
  cheer1: { f: [[0, 4, -2], [0, 4, 2]], lean: 0, up: 3, hr: [1, 20, 8], hl: [1, 20, -8], tip: [2, 32, 12] },
  sad: { f: [[0, 0, 0], [0, 0, 0]], lean: 3, up: -1, hr: [5, 4, 4], hl: [4, 3, -4], tip: [8, 0, 5], head: [2, -2] },
  fall0: { f: [[8, 5, -1], [7, 7, 1]], lean: -6, up: -2, hr: [-4, 15, 6], hl: [-4, 14, -7], free: true },
  fall1: { f: [[1, 0, -2], [0, 0, 2]], lean: 0, hr: [2, 13, 10], hl: [2, 12, -10], free: true, lie: true },
  up: { f: [[2, 0, -1], [-5, 0, 1]], lean: 5, up: -3, hr: [7, 2, 4], hl: [5, 6, -3], tip: [9, 0, 5] },
  sit: { f: [[4, 0, 0], [4, 0, 0]], lean: 1, up: -3, hr: [4, 5, 3], hl: [4, 5, -3], free: true, head: [1, -1] },
};
export const FRAMES = Object.keys(POSES);

function figure(type, name, pal, { ref = false, num } = {}) {
  const D = DIM[type], P0 = POSES[name], P = { ...P0, lean: P0.lean > 0 ? P0.lean * (type === 2 ? 0.6 : 0.8) : P0.lean }, f = new Fig(pal), up = P.up || 0, hip = D.hip + up, k = D.hip / 7, sh = hip + D.th - 2; if (P.lie) f.map = lay;
  const hz = Math.max(1.5, D.w / 2 - D.leg / 2 - (D.w > 10 ? 1 : 0));
  P.f.forEach((q, i) => {
    const s = i ? 1 : -1, foot = [Math.round(q[0] * D.step), q[1], Math.round(s * hz + q[2])], knee = [(foot[0]) / 2 + 1.4, Math.max(3, (hip + foot[1] + 2) / 2), (s * hz + foot[2]) / 2];
    f.limb([0, hip, s * hz], knee, D.leg, ref ? 'B' : 'P'); f.limb(knee, [foot[0], foot[1] + 3, foot[2]], D.leg, ref ? 'B' : 'T', ref ? 'B' : 'U'); skate(f, foot[0], foot[1], foot[2], D.leg);
  });
  torso(f, D, hip, 0, P.lean, num, ref);
  const lean = P.lean * 0.85, hands = [P.hl, P.hr].map((h, i) => [h[0] + (D.d - 5) * 0.35 + (D.w > 10 && h[0] > 3 ? 2 : 0), h[1] * (h[1] > 12 ? 1 : k) + up * 0.5 + (D.w > 10 ? 2 : 0), h[2] + (i ? 1 : -1) * Math.max(0, (D.w - 8) / 2)]);
  hands.forEach((h, i) => { const s = i ? 1 : -1, a = [lean, sh, s * (D.w / 2 + D.arm / 2 - 0.6)], e = [(a[0] + h[0]) / 2 - 1, (a[1] + h[1]) / 2 - 0.6, (a[2] + h[2]) / 2 + s * 1.2]; f.limb(a, e, D.arm, ref ? (i ? 'W' : 'B') : 'T'); f.limb(e, h, D.arm, ref ? 'W' : 'T', ref ? 'W' : 'U'); f.box(h[0] - 1, h[1] - 1, h[2] - 1, 3, 3, 3, ref ? 'S' : 'G'); });
  if (P.tip && !ref) { const t = [P.tip[0] + (D.w > 10 ? 2 : 0), P.tip[1], P.tip[2] + Math.max(0, (D.w - 8) / 4)]; stick(f, hands[0], hands[1], t); }
  const h = P.head || [0, 0]; f.carve(HEADS[type], Math.round(P.lean + 1 + h[0]), hip + D.th + h[1] - (D.w > 10 ? 1 : 0), 0);
  if (type === 0 && !ref) { f.box(Math.round(P.lean) - 2, hip + D.th - 1, -3, 5, 2, 6, 'U'); f.limb([P.lean - 2, hip + D.th - 1, -2], [P.lean - 6, hip + D.th - 4 + (name === 'skate0' || name === 'skate2' ? 3 : 0), -2], 2, 'U'); }   // the thin one wears a scarf
  if (P.lie) { const y = 7; for (const [x, z] of [[-16, -3], [-13, 5], [-20, 1]]) { f.map = null; f.set(x, y + 1, z, 'Y'); } }
  return f.v;
}
const GPOSE = { ready0: { y: 0, s: 0 }, ready1: { y: 1, s: 1 }, save: { y: -3, s: 3 }, hold: { y: -1, s: 0 }, sad: { y: -1, s: 0 } };
export const GFRAMES = Object.keys(GPOSE);
function keeper(name, pal) {
  const P = GPOSE[name], f = new Fig(pal), low = name === 'save', hip = 7 + P.y;
  for (const s of [-1, 1]) { const z = s * (3 + P.s); if (low) { f.box(0, 0, s > 0 ? 1 : -10, 3, 5, 10, 'W'); f.box(3, 1, s > 0 ? 3 : -9, 1, 3, 1, 'U'); f.box(3, 1, s > 0 ? 7 : -5, 1, 3, 1, 'U'); } else { f.box(-1, 1, z - 2, 4, 8, 4, 'W'); f.box(3, 2, z - 1, 1, 1, 2, 'U'); f.box(3, 5, z - 1, 1, 2, 2, 'U'); f.box(-2, 0, z, 6, 1, 1, 'I'); f.box(-2, 1, z - 1, 2, 2, 3, 'B'); } }
  torso(f, { th: 9, w: 11, d: 7 }, hip, 0, 2, 1);
  const glove = low ? [4, hip + 9, -10] : name === 'hold' ? [6, hip + 4, -1] : [4, hip + 3, -8], block = low ? [4, hip + 5, 9] : [4, hip + 3, 8];
  f.limb([1, hip + 6, -6], glove, 3, 'T'); f.limb([1, hip + 6, 6], block, 3, 'T'); f.box(glove[0], glove[1] - 2, glove[2] - 2, 3, 5, 5, 'L'); f.box(glove[0] + 3, glove[1] - 1, glove[2] - 1, 1, 3, 3, name === 'hold' ? 'R' : 'D'); f.box(block[0], block[1] - 2, block[2] - 1, 3, 5, 3, 'W');
  const tip = [7, 0, low ? 5 : 2]; f.limb([block[0] + 1, block[1] + 4, block[2]], tip, 1, 'O'); f.box(tip[0], 0, tip[2] - 5, 1, 3, 6, 'O'); f.box(tip[0] + 1, 0, tip[2] - 5, 1, 3, 6, 'D');
  f.carve(MASK, name === 'sad' ? 4 : 3, hip + 9 - (name === 'sad' ? 2 : 0), 0); return f.v;
}
export function toGeometry(THREE, v, u = U, origin = true) {
  const a = v.arrays({ size: u, jitter: 0.035, seed: 5, center: origin ? null : 'bottom' }), g = new THREE.BufferGeometry();
  const c = new Float32Array(a.color.length); for (let i = 0; i < c.length; i++) c[i] = Math.pow(a.color[i], 2.2);
  if (origin) for (let i = 0; i < a.position.length; i += 3) { a.position[i] -= u / 2; a.position[i + 2] -= u / 2; }
  g.setAttribute('position', new THREE.Float32BufferAttribute(a.position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(a.normal, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(a.index); g.computeBoundingSphere(); return g;
}
// all frames of one side's bodies, made when first needed: cast.get(team, type, frame)
export function makeCast(THREE, kits) {
  const store = new Map(), get = (key, make) => { let g = store.get(key); if (!g) { g = toGeometry(THREE, make()); store.set(key, g); } return g; };
  return {
    get: (team, type, name) => get(team + '/' + type + '/' + name, () => figure(type, name, palette(kits[team], team, type), { num: type + 1 })),
    keeper: (team, name) => get('g' + team + '/' + name, () => keeper(name, palette(kits[team], team, 1))),
    ref: (name) => get('ref/' + name, () => figure(1, name, { ...palette(kits[0], 0, 1), T: 0x22202c, U: 0x22202c, H: 0x5a3a26 }, { ref: true })),
    dispose() { for (const g of store.values()) g.dispose(); store.clear(); },
  };
}
// the same blocks seen flat from the front: the pixel portrait on the line-up cards
export function portrait(canvas, kit, team, type, name = 'stand0') {
  const v = figure(type, name, palette(kit, team, type), {}), best = new Map(); let z0 = 99, z1 = -99, y1 = 0;
  for (const [k, c] of v.m) { const [x, y, z] = k.split(',').map(Number), q = z + ',' + y, b = best.get(q); if (!b || b.x < x) best.set(q, { x, c }); z0 = Math.min(z0, z); z1 = Math.max(z1, z); y1 = Math.max(y1, y); }
  const W = 24, H = 32; canvas.width = W; canvas.height = H; const g = canvas.getContext('2d'); g.clearRect(0, 0, W, H); const ox = Math.floor((W - (z1 - z0 + 1)) / 2);
  for (const [q, { x, c }] of best) { const [z, y] = q.split(',').map(Number), s = Math.min(1.06, 0.86 + x * 0.025); g.fillStyle = 'rgb(' + [16, 8, 0].map((b) => Math.min(255, Math.round(((c >> b) & 255) * s))).join() + ')'; g.fillRect(ox + z - z0, H - 1 - y, 1, 1); }
}
