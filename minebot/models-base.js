// The block models of the big rock: what the player builds (three steps each: green, gold, ruby), the six kinds of pirate, and the four landmarks.
// Every function gives [plain blocks, glowing blocks] (guns and mortars: [foot, head, glow]). Drawn by view-base.js.
import {Vox} from '../kit/voxel.js';

export const hash = (x, z, s = 0) => { let h = (x * 374761393 + z * 668265263 + s * 2147483) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const ACC = [0x39e75f, 0xffd166, 0xff5a8a];

export function wallVox(l) {
  const v = new Vox(), L = new Vox(), a = [0x7a86a6, 0x9aa8c8, 0xc3cde4][l], b = [0x55607f, 0x6d7a9c, 0x8b97b8][l], h = [5, 7, 9][l];
  v.box(-4, 0, -2, 4, 1, 2, b); v.box(-4, 2, -1, 4, h, 1, a);
  for (const [x0, x1] of [[-4, -3], [3, 4], [-1, 1]]) v.box(x0, h + 1, -1, x1, h + 1, 1, a);
  v.box(-3, 2, 2, -3, h - 1, 2, b); v.box(3, 2, 2, 3, h - 1, 2, b); if (l > 1) v.box(-1, 2, 2, 1, h, 2, 0xe9eefb);
  L.box(-2, h - 2, 2, 2, h - 2, 2, ACC[l]); return [v, L];
}
export function mortarVox(l) {
  const v = new Vox(), h = new Vox(), L = new Vox(), a = [0x7a6a9a, 0x8f7ab4, 0xb08fd0][l];
  v.box(-4, 0, -4, 4, 1, 4, 0x4a4468); v.box(-3, 2, -3, 3, 2, 3, 0x6a6090); for (const s of [-4, 4]) v.box(-1, 2, s, 1, 5, s, 0x4a4468);
  const R = 2.4 + l * 0.35, len = 8 + l * 2;
  for (let y = 0; y < len; y++) for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) { const q = Math.hypot(x, z), r = R + (y > len - 3 ? 0.8 : 0); if (q <= r && (q > r - 1.3 || y < 2)) h.set(x, y, z, y === len - 1 || y === 3 ? ACC[l] : a); }
  L.box(-1, len - 2, -1, 1, len - 2, 1, 0xff7a2a); return [v, h, L];
}
export function coilVox(l) {
  const v = new Vox(), L = new Vox(), h = 5 + l * 2;
  v.box(-2, 0, -2, 2, 0, 2, 0x3c4a6e); v.box(-1, 1, -1, 1, 1, 1, 0x5a6c98); v.box(0, 2, 0, 0, h, 0, 0x8fa4d0);
  for (let y = 2; y < h; y += 2) L.box(-1, y, -1, 1, y, 1, [0x4cd8ff, 0x7af0ff, 0xd08aff][l]);
  L.box(-1, h + 1, -1, 1, h + 2, 1, 0xe8fbff); return [v, L];
}
export function lampVox(l) {
  const v = new Vox(), L = new Vox(), h = 13 + l * 4;
  v.box(-2, 0, -2, 2, 1, 2, 0x55607f); v.box(0, 2, 0, 0, h, 0, 0x9aa8c8); v.box(-2, h + 1, -2, 2, h + 1, 2, 0x55607f);
  L.box(-2, h + 2, -2, 2, h + 4, 2, l ? 0xffe9a0 : 0xfff6d8); v.box(-2, h + 5, -2, 2, h + 5, 2, 0x55607f); return [v, L];
}
export function gunVox(l) {
  const v = new Vox(), h = new Vox(), L = new Vox(), up = ACC[l];
  v.box(0, 0, 0, 7, 2 + l, 7, 0x6a7a9a); v.box(1, 3 + l, 1, 6, 3 + l, 6, 0x4a5878); v.box(0, 0, 0, 7, 0, 0, up); v.box(0, 0, 7, 7, 0, 7, up);
  h.box(0, 0, 0, 5, 3, 5, [0x1fb8b0, 0xd9a53a, 0xe0567a][l]); h.box(1, 4, 1, 4, 4, 4, [0x12a6a8, 0xb07f20, 0xb03a5c][l]);
  if (!l) h.box(6, 1, 2, 12, 2, 3, 0x2a3050); else for (const z of l > 1 ? [-1, 2, 5] : [0, 4]) { h.box(6, 1, z, 12 + l, 2, z + 1, 0x2a3050); L.box(13 + l, 1, z, 13 + l, 2, z + 1, up); }
  L.box(5, 3, 2, 5, 3, 3, up); return [v, h, L];
}

export const FOE_KINDS = ['raider', 'runner', 'armour', 'sneak', 'ram', 'boss'];
export function foeVox(k) {
  const v = new Vox(), L = new Vox(), ship = (R, R2, len, wid) => { v.box(0, 1, 0, len, 3, wid, R); v.box(len + 1, 1, 1, len + 3, 3, wid - 1, R2); v.box(len + 4, 2, 2, len + 5, 2, wid - 2, R2); };
  if (k === 'raider') {
    ship(0xa02a38, 0x6a1a2a, 9, 6); v.box(2, 4, 2, 6, 5, 4, 0x6a1a2a); v.box(2, 2, -3, 6, 2, -1, 0x6a1a2a); v.box(2, 2, 7, 6, 2, 9, 0x6a1a2a); v.box(4, 6, 3, 4, 11, 3, 0x8a7a6a); v.box(5, 8, 3, 9, 11, 3, 0x161824);
    L.set(6, 10, 3, 0xffffff); L.set(8, 10, 3, 0xffffff); L.box(12, 2, 1, 12, 3, 2, 0xffd166); L.box(12, 2, 4, 12, 3, 5, 0xffd166);
  } else if (k === 'runner') {
    v.box(0, 1, 1, 7, 3, 3, 0x86d81e); v.box(8, 1, 2, 11, 2, 2, 0x4c8a10); v.box(-1, 2, -4, 3, 3, 0, 0xb4f03a); v.box(-1, 2, 4, 3, 3, 8, 0xb4f03a); v.box(-1, 4, -4, 0, 6, -4, 0x2a3a10); v.box(-1, 4, 8, 0, 6, 8, 0x2a3a10); v.box(1, 4, 2, 4, 5, 2, 0x2a3a10);
    L.box(-1, 1, 1, -1, 2, 3, 0xff5a1a); L.set(7, 4, 1, 0xffffff); L.set(7, 4, 3, 0xffffff);
  } else if (k === 'armour') {
    ship(0x3a56b8, 0x2a3e8a, 10, 8); v.box(1, 4, 0, 9, 5, 8, 0x5678e0); v.box(3, 6, 2, 7, 7, 6, 0x2a3e8a); v.box(11, 1, -1, 12, 5, 9, 0xdfe6f5); v.box(1, 1, -2, 8, 4, -1, 0x24346e); v.box(1, 1, 9, 8, 4, 10, 0x24346e); v.box(4, 6, 0, 5, 6, 8, 0xdfe6f5); L.box(8, 7, 3, 8, 7, 5, 0xff4a3a);
  } else if (k === 'sneak') {
    v.box(0, 1, 1, 8, 2, 5, 0x3a2a6a); v.box(2, 3, 2, 6, 3, 4, 0x55409a); v.box(-3, 1, 0, -1, 1, 6, 0x2a1e50); v.box(9, 1, 2, 11, 1, 4, 0x2a1e50); v.box(1, 1, -4, 3, 1, 0, 0x2a1e50); v.box(1, 1, 6, 3, 1, 10, 0x2a1e50);
    L.set(8, 3, 1, 0xb060ff); L.set(8, 3, 5, 0xb060ff); L.set(10, 2, 3, 0xb060ff);
  } else if (k === 'ram') {
    ship(0x3a3346, 0x26212e, 8, 8); v.box(1, 4, 1, 7, 6, 7, 0x4e4660); v.box(2, 7, 1, 3, 7, 7, 0xff9a20); v.box(5, 4, 0, 6, 6, 0, 0xff9a20); v.box(5, 4, 8, 6, 6, 8, 0xff9a20); for (let i = 0; i < 6; i++) v.box(12 + i, 1 + (i >> 1), i >> 1, 12 + i, 5 - (i >> 1), 8 - (i >> 1), i % 2 ? 0xffc030 : 0x2a2630);
    L.box(5, 7, 2, 6, 7, 3, 0xff7a2a); L.box(5, 7, 5, 6, 7, 6, 0xff7a2a); L.box(-1, 2, 2, -1, 4, 6, 0xff5a1a);
  } else {
    ship(0x7a1426, 0x4a0c1c, 22, 14); v.box(0, 4, 0, 20, 6, 14, 0x9a1c30); v.box(0, 7, 2, 8, 13, 12, 0x5a0f20); v.box(1, 14, 3, 7, 15, 11, 0xd8a030); v.box(9, 7, 0, 20, 7, 0, 0xd8a030); v.box(9, 7, 14, 20, 7, 14, 0xd8a030); v.box(13, 7, 7, 13, 26, 7, 0x8a7a6a);
    for (let y = 14; y < 26; y++) v.box(14, y, 7, 14 + Math.round(9 - Math.abs(y - 20) * 0.5), y, 7, 0x15131e);
    for (const z of [6, 8]) { L.box(17, 19, z, 18, 21, z, 0xffffff); L.box(20, 19, z, 21, 21, z, 0xffffff); L.box(17, 17, z, 21, 17, z, 0xffffff); }
    for (const z of [-1, 15]) for (const x of [4, 9, 14]) { const o = z + (z < 0 ? -1 : 1); v.box(x, 3, z, x + 2, 5, z, 0x2a2630); L.box(x, 4, o, x + 1, 4, o, 0xffb03a); }
    L.box(24, 3, 4, 24, 4, 5, 0xffe070); L.box(24, 3, 9, 24, 4, 10, 0xffe070); L.box(-1, 2, 3, -1, 5, 5, 0xff5a1a); L.box(-1, 2, 9, -1, 5, 11, 0xff5a1a); L.box(9, 10, 5, 9, 11, 9, 0xffd166);
  }
  return [v, L];
}
export function coreVox() { const v = new Vox(); for (let y = 0; y < 9; y++) { const r = 1 + Math.round(2.2 * Math.sin((y + 1) / 10 * Math.PI)); v.box(-r, y, -r, r, y, r, y % 4 === 0 ? 0xffd166 : 0x5affea); } v.box(-3, 0, -3, 3, 0, 3, 0xc8902a); v.box(-3, 8, -3, 3, 8, 3, 0xffd166); return v; }

/* ---------- landmarks ---------- */
export function freighter() {
  const v = new Vox(), L = new Vox(), h1 = 0x8a8078, h2 = 0x6a5f58, red = 0xb0472f, yel = 0xe0a030;
  for (let x = -34; x <= -4; x++) for (let y = -9; y <= 9; y++) for (let z = -10; z <= 10; z++) {   // the back half: the hole in its side shows the hold
    const q = Math.hypot(y, z * 0.86); if (q > 9 || q < 7.4 || 6 + y < 0) continue;
    if ((x > -20 && x < -9 && z > 3 && y > -5) || (x > -7 && hash(x, y * 7 + z, 3) > 0.5)) continue;
    v.set(x, 6 + y, z, x % 7 === 0 ? h2 : y > 1 && y < 4 ? red : hash(x, z + y * 31, 7) > 0.86 ? 0x54463e : h1);
  }
  v.box(-19, 0, -3, -9, 1, 5, 0x4a423e); for (let x = -19; x <= -9; x += 3) { v.box(x, 0, 6, x, 12, 6, h2); L.set(x, 13, 5, 0x5affea); }
  for (const z of [-6, 0, 6]) { for (let a = 0; a < 6.28; a += 0.35) for (let x = -39; x < -34; x++) { const r = 2 + (-34 - x) * 0.35; v.set(x, Math.max(0, Math.round(7 + Math.sin(a) * r)), z + Math.round(Math.cos(a) * r), 0x4c4a58); } L.box(-35, 6, z - 1, -35, 8, z + 1, 0x2a6a7a); }
  v.box(-30, 15, -1, -22, 24, 1, red); v.box(-33, 22, -1, -26, 30, 1, yel); v.box(-28, 14, -16, -20, 15, -8, h2);
  for (let i = 0; i < 5; i++) v.box(-2 + i * 2, 0, -8 + i * 3, -1 + i * 2, 5 - i, -6 + i * 3, h2);
  for (let x = 6; x <= 24; x++) { const r = 8 - Math.max(0, x - 14) * 0.62; for (let y = -9; y <= 9; y++) for (let z = -9; z <= 9; z++) {   // the nose, thrown aside
    const q = Math.hypot(y, z); if (q > r || (q < r - 1.6 && x < 23)) continue; const Y = Math.round(4 + y + (x - 6) * 0.34); if (Y < 0) continue;
    v.set(x, Y, 5 + z + Math.round((x - 6) * 0.3), x > 17 && y > 1 ? 0x2c4a5c : x % 6 === 0 ? h2 : y > 1 && y < 4 ? red : h1); } }
  for (let i = 0; i < 46; i++) { const a = hash(i, 5) * 6.28, r = 12 + hash(i, 6) * 26, s = 1 + (hash(i, 7) * 3 | 0), px = Math.round(-4 + Math.cos(a) * r * 1.3), pz = Math.round(Math.sin(a) * r); v.box(px, 0, pz, px + s, (hash(i, 8) * 3) | 0, pz + s, [h1, h2, 0x54463e, red][i % 4]); }
  return [v, L];
}
export function spires() {
  const v = new Vox(), L = new Vox();
  const col = (x, z, h, w, lean) => { for (let y = 0; y < h; y++) { const q = Math.max(0, Math.round(w * (1 - y / h * 0.75))), sx = Math.round(lean * y * y / h); v.box(x + sx - q, y, z - q, x + sx + q, y, z + q, y % 5 === 4 ? 0x9fb0cc : (x + y) % 3 ? 0xc4d2e8 : 0xdbe6f6); if (y % 9 === 5) L.box(x + sx - q, y, z + q, x + sx + q, y, z + q, 0xf4fbff); } };
  for (const a of [[-26, -6, 34, 4, 0.35], [-17, -12, 22, 3, 0.2], [24, -8, 38, 5, -0.3], [15, -14, 25, 3, -0.15], [-34, 2, 16, 3, 0], [33, 0, 20, 3, 0.1], [2, -18, 30, 4, 0], [-8, 14, 7, 2, 0], [18, 13, 9, 2, 0]]) col(...a);
  for (let i = -9; i <= 9; i++) { const y = 34 + Math.round(5 * Math.cos(i / 9 * 1.5)); v.box(i * 2 - 1, y - 2, -7, i * 2 + 1, y, -5, i % 3 ? 0xc4d2e8 : 0xe9f2ff); }
  return [v, L];
}
export function geodes() {
  const v = new Vox(), L = new Vox();
  const one = (cx, cz, r, open) => {
    for (let x = -r; x <= r; x++) for (let y = 0; y <= r + 2; y++) for (let z = -r; z <= r; z++) { const q = Math.hypot(x, y - 1, z); if (q > r || q < r - 2.4 || z * 0.8 + y * 0.55 + x * open > r * 0.42) continue; const inner = q < r - 1.2; (inner ? L : v).set(cx + x, y, cz + z, inner ? (hash(x + 40, y * 3 + z, 2) > 0.5 ? 0x24c9b0 : 0x7af5dc) : hash(x, y + z * 5, 4) > 0.8 ? 0x4c5c58 : 0x36443f); }
    for (let i = 0; i < r * 1.6; i++) { const a = hash(i, cx) * 6.28, d = hash(i, cz) * (r - 4), h = 2 + hash(i, 3) * r * 0.55, px = cx + Math.round(Math.cos(a) * d), pz = cz + Math.round(Math.sin(a) * d) - 1; for (let y = 1; y < h; y++) { const w = y < h * 0.6 ? 1 : 0; L.box(px, y, pz, px + w, y, pz + w, y % 3 ? 0x3fe0c4 : 0xc8fff2); } }
  };
  one(-15, -8, 13, 0.25); one(13, -13, 10, -0.3); one(27, 2, 6, -0.2); one(-30, 5, 5, 0.3); return [v, L];
}
export function rift() {
  const v = new Vox(), L = new Vox();
  for (let i = 0; i < 46; i++) { const a = -Math.PI * (0.02 + 0.96 * i / 45), r = 38 + hash(i, 4) * 9, x = Math.round(Math.cos(a) * r * 1.15), z = Math.round(Math.sin(a) * r * 0.8), h = 8 + Math.round(hash(i, 5) * 17), w = 2 + (hash(i, 6) * 2 | 0); v.box(x - w, 0, z - w, x + w, h - 1, z + w, i % 3 ? 0x2a1626 : 0x3c2034); v.box(x - w, h, z - w, x + w, h, z + w, 0x57304a); }
  const gem = (cx, cz, h, w0, lean) => { for (let y = 0; y < h; y++) { const w = Math.max(0, Math.round((y < h * 0.3 ? 0.6 + y / h * 1.4 : (h - y) / h * 1.45) * w0)), s = Math.round(lean * y); L.box(cx + s - w, y, cz - w, cx + s + w, y, cz + w, y % 5 === 1 ? 0xff5a80 : y % 2 ? 0x9a0018 : 0xd00a2a); } };
  for (const g of [[-20, -19, 34, 4, 0.12], [-12, -23, 22, 3, -0.1], [18, -21, 40, 5, -0.08], [27, -15, 20, 3, 0.15], [2, -27, 26, 3, 0], [-36, -2, 14, 2, 0.1], [38, 0, 16, 2, -0.1], [8, 21, 7, 1, 0], [-17, 19, 8, 1, 0.1]]) gem(...g);
  return [v, L];
}
