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
  carve(H, x, y, z, bare) {                                                             // side view and front view cut one block of a head
    const hy = H.S.length, dx = H.S[0].length, dz = H.F[0].length, cap = H.S.findIndex((r) => r.includes('S'));
    for (let r = bare ? Math.max(1, cap - 3) : 0; r < hy; r++) { const hair = bare && r < cap; let front = -1; for (let i = 0; i < dx; i++) if (H.S[r][i] !== '.') front = i; for (let i = 0; i < dx; i++) for (let k = 0; k < dz; k++) { const s = H.S[r][i], f = H.F[r][k]; if (s === '.' || f === '.') continue; this.set(x + i - Math.floor(dx / 2), y + hy - 1 - r, z + k - Math.floor(dz / 2), hair ? 'H' : i === front ? f : s === 'K' && k > 0 && k < dz - 1 ? 'S' : s); } }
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
  up: { f: [[4, 0, -1], [-5, 0, 1]], lean: 3, up: -4, hr: [7, 3, 4], hl: [5, 6, -3], free: true },
  sit: { f: [[4, 0, 0], [4, 0, 0]], lean: 1, up: -3, hr: [4, 5, 3], hl: [4, 5, -3], free: true, head: [1, -1] },
  glide: { f: [[3, 0, 0], [-1, 0, 0]], lean: 2, up: -1, hr: [7, 6, 4], hl: [4, 8, -1], tip: [10, 0, 3] },
  stop: { f: [[4, 0, -1], [2, 0, 2]], lean: -3, up: -2, hr: [6, 6, 4], hl: [2, 9, -2], tip: [9, 0, 5], head: [2, 0] },
  wrist0: { f: [[2, 0, -1], [-4, 0, 1]], lean: 3, up: -2, hr: [-1, 5, 6], hl: [3, 8, 1], tip: [-4, 0, 9] },
  wrist1: { f: [[4, 0, -1], [-5, 0, 1]], lean: 5, up: -2, hr: [9, 5, 3], hl: [4, 8, -1], tip: [12, 1, 2] },
  wrist2: { f: [[4, 0, -1], [-5, 1, 1]], lean: 4, up: -1, hr: [10, 7, 1], hl: [5, 8, -3], tip: [16, 6, -2] },
  wind2: { f: [[3, 0, -1], [-4, 0, 1]], lean: -3, up: -2, hr: [-6, 13, 3], hl: [-2, 11, 1], tip: [-12, 18, 3] },
  cheer2: { f: [[5, 0, 0], [-5, 0, 0]], lean: -1, up: -3, hr: [2, 18, 6], hl: [5, 7, -5], free: true },
  cheer3: { f: [[5, 0, 0], [-5, 0, 0]], lean: -3, up: -2, hr: [6, 13, 5], hl: [3, 17, -7], free: true, head: [-1, 0] },
  cheer4: { f: [[0, 2, -1], [0, 0, 1]], lean: 1, hr: [6, 7, 1], hl: [4, 7, -1], tip: [-9, 4, 0] },
  cheer5: { f: [[0, 0, -1], [0, 3, 1]], lean: 0, up: 1, hr: [6, 8, 1], hl: [4, 8, -1], tip: [-9, 7, 0] },
  // posed after moves in our animation library: up from the ice over hands and one knee, the cup from the chest to over the head (ACCAD, CC BY 3.0), the overjoyed run (100STYLE, CC BY 4.0)
  up0: { f: [[-6, 0, -2], [-7, 0, 2]], lean: 8, up: -5, hr: [9, 1, 5], hl: [8, 1, -5], free: true, head: [1, -1] },
  lift0: { f: [[1, 0, -1], [-1, 0, 1]], lean: 1, up: -1, hr: [7, 11, 4], hl: [7, 11, -4], free: true },
  lift1: { f: [[1, 0, -1], [-1, 0, 1]], lean: -1, up: 1, hr: [2, 21, 5], hl: [2, 21, -5], free: true, head: [-1, 0] },
  run0: { f: [[5, 3, 0], [-6, 3, 0]], lean: 2, up: 1, hr: [-5, 9, 7], hl: [6, 18, -6], tip: [-10, 6, 11] },
  run1: { f: [[-6, 3, 0], [5, 3, 0]], lean: 2, up: 1, hr: [6, 18, 6], hl: [-5, 9, -7], tip: [9, 28, 7] },
  sad1: { f: [[4, 0, 0], [-5, 0, 0]], lean: 4, up: -3, hr: [5, 2, 5], hl: [6, 2, -4], tip: [9, 0, 7], head: [2, -2] },
};
// frames in between: half way from one hand-set frame to the next
const half = (a, b, t = 0.5) => { const m = (p, q) => (Array.isArray(p) ? p.map((v, i) => m(v, q[i])) : p + (q - p) * t), o = { f: m(a.f, b.f), lean: m(a.lean, b.lean), up: m(a.up || 0, b.up || 0), hr: m(a.hr, b.hr), hl: m(a.hl, b.hl) }; if (a.tip && b.tip) o.tip = m(a.tip, b.tip); else o.free = true; return o; };
{ const P = POSES, [a, b, c, d] = [P.skate0, P.skate1, P.skate2, P.skate3]; [a, half(a, b), b, half(b, c), c, half(c, d), d, half(d, a)].forEach((q, i) => (P['skate' + i] = q)); P.shotm = half(P.wind1, P.shot0, 0.62); P.up2 = half(P.up, P.stand0); P.pushm = half(P.push0, P.push1); P.fall1.bare = P.up0.bare = P.up.bare = P.up2.bare = true; }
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
  const h = P.head || [0, 0]; f.carve(HEADS[type], Math.round(P.lean + 1 + h[0]), hip + D.th + h[1] - (D.w > 10 ? 1 : 0), 0, P.bare && !ref);
  if (type === 0 && !ref) { f.box(Math.round(P.lean) - 2, hip + D.th - 1, -3, 5, 2, 6, 'U'); f.limb([P.lean - 2, hip + D.th - 1, -2], [P.lean - 6, hip + D.th - 4 + (/skate[0157]/.test(name) ? 3 : name === 'stop' ? 5 : 0), -2], 2, 'U'); }   // the thin one wears a scarf
  if (P.lie) { const y = 7; for (const [x, z] of [[-16, -3], [-13, 5], [-20, 1]]) { f.map = null; f.set(x, y + 1, z, 'Y'); } }
  return f.v;
}
// ---- the goalkeeper: pads [sideways, lying down], glove and blocker hands [forward, up, sideways]
const GPOSE = {
  ready0: { y: 0, L: [-3, 0], R: [3, 0], gl: [4, 3, -8], bl: [4, 3, 8] }, ready1: { y: 1, L: [-5, 0], R: [3, 0], gl: [4, 4, -8], bl: [4, 3, 8] }, ready2: { y: 1, L: [-3, 0], R: [5, 0], gl: [4, 3, -8], bl: [4, 4, 8] },
  save: { y: -3, L: [-1, 1], R: [1, 1], gl: [4, 6, -10], bl: [4, 5, 9] }, padL: { y: -3, L: [-4, 1], R: [2, 0], gl: [5, 3, -11], bl: [3, 7, 7], lean: 3 }, padR: { y: -3, L: [-2, 0], R: [4, 1], gl: [3, 8, -7], bl: [5, 3, 11], lean: 3 },
  glove: { y: 1, L: [-4, 0], R: [4, 0], gl: [4, 14, -9], bl: [3, 2, 9] }, block: { y: 1, L: [-4, 0], R: [4, 0], gl: [3, 3, -9], bl: [5, 13, 8] }, poke: { y: -2, L: [-4, 0], R: [4, 1], gl: [4, 4, -8], bl: [9, 1, 5], lean: 5 },
  hold: { y: -1, L: [-3, 0], R: [3, 0], gl: [6, 4, -1], bl: [4, 3, 8] }, sad: { y: -3, L: [-1, 1], R: [1, 1], gl: [5, -1, -7], bl: [5, -1, 7], lean: 5, head: -3 }, cheer0: { y: 0, L: [-3, 0], R: [3, 0], gl: [2, 16, -8], bl: [2, 12, 9], lean: 0 }, cheer1: { y: 2, L: [-4, 0], R: [4, 0], gl: [2, 13, -9], bl: [2, 17, 8], lean: 0 },
};
export const GFRAMES = Object.keys(GPOSE);
function keeper(name, pal) {
  const P = GPOSE[name], f = new Fig(pal), hip = 7 + P.y, lean = P.lean ?? 2;
  for (const [s, [z, low]] of [[-1, P.L], [1, P.R]]) { if (low) { const z0 = s > 0 ? z : z - 9; f.box(0, 0, z0, 3, 5, 10, 'W'); f.box(3, 1, z0 + 2, 1, 3, 1, 'U'); f.box(3, 1, z0 + 6, 1, 3, 1, 'U'); f.box(1, 1, s > 0 ? z0 + 10 : z0 - 2, 3, 2, 2, 'B'); } else { f.box(-1, 1, z - 2, 4, 8, 4, 'W'); f.box(3, 2, z - 1, 1, 1, 2, 'U'); f.box(3, 5, z - 1, 1, 2, 2, 'U'); f.box(-2, 0, z, 6, 1, 1, 'I'); f.box(-2, 1, z - 1, 2, 2, 3, 'B'); } }
  torso(f, { th: 9, w: 11, d: 7 }, hip, 0, lean, 1);
  const glove = [P.gl[0], hip + P.gl[1], P.gl[2]], block = [P.bl[0], hip + P.bl[1], P.bl[2]];
  f.limb([1, hip + 6, -6], glove, 3, 'T'); f.limb([1, hip + 6, 6], block, 3, 'T'); f.box(glove[0], glove[1] - 2, glove[2] - 2, 3, 5, 5, 'L'); f.box(glove[0] + 3, glove[1] - 1, glove[2] - 1, 1, 3, 3, name === 'hold' ? 'R' : 'D'); f.box(block[0], block[1] - 2, block[2] - 1, 3, 5, 3, 'W');
  const up = /cheer|block/.test(name), tip = up ? [6, block[1] + 9, block[2] - 3] : name === 'poke' ? [16, 0, 3] : [7, 0, P.R[1] ? 5 : 2]; f.limb([block[0] + 1, block[1] + (up ? 1 : 4), block[2]], tip, 1, 'O'); f.box(tip[0], tip[1], tip[2] - 5, 1, 3, 6, 'O'); f.box(tip[0] + 1, tip[1], tip[2] - 5, 1, 3, 6, 'D');
  f.carve(MASK, lean + 1, hip + 9 + (P.head || 0), 0); return f.v;
}
// ---- what flies off in a big hit, and what the cup winners lift
function helmet(type, pal) { const H = HEADS[type], cap = H.S.findIndex((r) => r.includes('S')), f = new Fig(pal); f.carve({ S: H.S.slice(0, cap), F: H.F.slice(0, cap) }, 0, 0, 0); return f.v; }
function looseStick(pal) { const f = new Fig(pal); f.box(-9, 0, 0, 16, 1, 1, 'O'); f.box(-9, 0, 0, 2, 1, 1, 'W'); f.box(7, 0, 0, 1, 1, 1, 'O'); f.box(7, 0, 1, 2, 1, 4, 'D'); return f.v; }
export function trophy() {
  const v = new Vox(), G = 0xffc93a, L = 0xfff0a0, D = 0xd9902a, disc = (y, r, k) => { for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) if (Math.hypot(x, z) <= r + 0.3) v.set(x, y, z, typeof k === 'number' ? k : k(x, z)); };
  disc(0, 5, 0x3a2a24); disc(1, 5, 0x5a3c2c); disc(2, 4, 0x3a2a24); disc(3, 2, D); disc(4, 1, G); disc(5, 1, G); disc(6, 2, D); [3, 4, 5, 5, 6, 6, 6].forEach((r, i) => disc(7 + i, r, (x, z) => (x + z > r * 0.9 ? L : x + z < -r * 0.9 ? D : G))); disc(14, 6, (x, z) => (Math.hypot(x, z) > 4.6 ? L : 0x8a5a1c));
  for (const s of [-1, 1]) { v.box(s > 0 ? 6 : -8, 13, 0, s > 0 ? 8 : -6, 13, 0, G); v.box(s * 9, 10, 0, s * 9, 12, 0, G); v.box(s > 0 ? 6 : -8, 9, 0, s > 0 ? 8 : -6, 9, 0, D); } v.box(-1, 9, 6, 1, 11, 6, 0xffffff); return v;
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
    helmet: (team, type) => get('h' + team + '/' + type, () => helmet(type, palette(kits[team], team, type))),
    stick: (team) => get('s' + team, () => looseStick(palette(kits[team], team, 1))),
    cup: () => get('cup', () => trophy()),
    ref: (name) => get('ref/' + name, () => figure(1, name, { ...palette(kits[0], 0, 1), T: 0x22202c, U: 0x22202c, H: 0x5a3a26 }, { ref: true })),
    dispose() { for (const g of store.values()) g.dispose(); store.clear(); },
  };
}
/** the cup as a flat pixel picture for the menus */
export function cupPicture(canvas) { const best = new Map(); for (const [k, c] of trophy().m) { const [x, y, z] = k.split(',').map(Number), b = best.get(x + ',' + y); if (!b || z > b.z) best.set(x + ',' + y, { z, c }); } canvas.width = 21; canvas.height = 17; const g = canvas.getContext('2d'); for (const [q, { c }] of best) { const [x, y] = q.split(',').map(Number); g.fillStyle = '#' + c.toString(16).padStart(6, '0'); g.fillRect(x + 10, 15 - y, 1, 1); } canvas.className = 'cupic'; return canvas; }
// the same blocks seen flat from the front: the pixel portrait on the line-up cards
export function portrait(canvas, kit, team, type, name = 'stand0') {
  const v = figure(type, name, palette(kit, team, type), {}), best = new Map(); let z0 = 99, z1 = -99, y1 = 0;
  for (const [k, c] of v.m) { const [x, y, z] = k.split(',').map(Number), q = z + ',' + y, b = best.get(q); if (!b || b.x < x) best.set(q, { x, c }); z0 = Math.min(z0, z); z1 = Math.max(z1, z); y1 = Math.max(y1, y); }
  const W = 24, H = 32; canvas.width = W; canvas.height = H; const g = canvas.getContext('2d'); g.clearRect(0, 0, W, H); const ox = Math.floor((W - (z1 - z0 + 1)) / 2);
  for (const [q, { x, c }] of best) { const [z, y] = q.split(',').map(Number), s = Math.min(1.06, 0.86 + x * 0.025); g.fillStyle = 'rgb(' + [16, 8, 0].map((b) => Math.min(255, Math.round(((c >> b) & 255) * s))).join() + ')'; g.fillRect(ox + z - z0, H - 1 - y, 1, 1); }
}
