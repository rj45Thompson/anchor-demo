// The flat particle store, the DEFAULT path of fx.js (PERF_WASM_WEBGPU.md): particles as flat typed arrays instead of one object each,
// updated by the one loop below (jsUpdate). ?fxobj in the page URL brings back the one-object-per-particle path for comparison.
// (A C++/WASM build of the same loop was measured and left out: it adds only 0.05-0.07 ms at fight load.)
// Both write the instanced vertex data straight into one interleaved buffer per batch (iPos3 iVel3 iSize2 iRot iMode iCol4 iUv4 iStr2),
// which three.js uploads with one bufferSubData per batch instead of eight.
export const LAYOUT = {MAXP: 1400, PF: 20, PIF: 2, MAXL: 512, LF: 10, LIF: 12, MAXK: 16384, MAXI: 1024, IF: 6, IIF: 3, MAXB: 128, PB: 480, OF: 20};
const {MAXP, PF, PIF, MAXL, LF, LIF, MAXK, MAXI, IF, IIF, MAXB, PB, OF} = LAYOUT;
// byte sizes of the nine arrays
const SIZES = [MAXP * PF * 8, MAXP * PIF * 4, MAXL * LF * 8, MAXL * LIF * 4, MAXK * 8, MAXI * IF * 8, MAXI * IIF * 4, MAXB * PB * OF * 4, MAXB * 4];
const KINDS = [Float64Array, Int32Array, Float64Array, Int32Array, Float64Array, Float64Array, Int32Array, Float32Array, Int32Array];

function views(buffer, offs) {const v = KINDS.map((K, k) => new K(buffer, offs[k], SIZES[k] / K.BYTES_PER_ELEMENT));
 return {P: v[0], PI: v[1], LY: v[2], LYI: v[3], K: v[4], IN: v[5], INI: v[6], OUT: v[7], BN: v[8]}}

export function jsStore() {const offs = [];let o = 0;for (const s of SIZES) {offs.push(o);o += s}
 const buffer = new ArrayBuffer(o), V = views(buffer, offs);
 return {kind: 'js', buffer, ...V, update: (dt, count, perBatch, nB) => jsUpdate(V, dt, count, perBatch, nB)}}

// the per-frame loop: age, gravity, movement, size/colour over life, flipbook frame, written into the interleaved vertex buffer
const srgbToLinear = c => c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4);
function curveAt(K, o, n, t) {if (n <= 0) return 1;if (t <= K[o]) return K[o + 1];
 for (let i = 1; i < n; i++) if (t <= K[o + i * 2]) {const a = o + (i - 1) * 2, b = o + i * 2, d = K[b] - K[a];return K[a + 1] + (K[b + 1] - K[a + 1]) * ((t - K[a]) / (d > 1e-6 ? d : 1e-6))}
 return K[o + (n - 1) * 2 + 1]}
const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
function jsUpdate({P, PI, LY, LYI, K, IN, INI, OUT, BN}, dt, count, perBatch, nB) {
 for (let b = 0; b < nB; b++) BN[b] = 0;
 for (let i = count - 1; i >= 0; i--) {const p = i * PF, pi = i * PIF;
  P[p] += dt;
  if (P[p] >= P[p + 1]) {INI[PI[pi + 1] * IIF + 2]--;const last = count - 1;
   if (i !== last) {P.copyWithin(p, last * PF, last * PF + PF);PI[pi] = PI[last * PIF];PI[pi + 1] = PI[last * PIF + 1]}
   count--;continue}
  const li = PI[pi], ii = PI[pi + 1], L = li * LF, Li = li * LIF, I = ii * IF, Ii = ii * IIF;
  P[p + 6] -= P[p + 11] * dt;
  if (LYI[Li + 1] && INI[Ii]) {P[p + 8] += P[p + 5] * dt;P[p + 9] += P[p + 6] * dt;P[p + 10] += P[p + 7] * dt;P[p + 2] = IN[I] + P[p + 8];P[p + 3] = IN[I + 1] + P[p + 9];P[p + 4] = IN[I + 2] + P[p + 10]}
  else {P[p + 2] += P[p + 5] * dt;P[p + 3] += P[p + 6] * dt;P[p + 4] += P[p + 7] * dt}
  const b = LYI[Li];if (BN[b] >= perBatch) continue;
  const j = BN[b]++, u = P[p] / P[p + 1], o = (b * PB + j) * OF;
  const so = LYI[Li + 3] >= 0 ? curveAt(K, LYI[Li + 2], LYI[Li + 3], u) : 1;
  OUT[o] = P[p + 2];OUT[o + 1] = P[p + 3];OUT[o + 2] = P[p + 4];OUT[o + 3] = P[p + 5];OUT[o + 4] = P[p + 6];OUT[o + 5] = P[p + 7];
  OUT[o + 6] = P[p + 12] * so;OUT[o + 7] = P[p + 13] * so;OUT[o + 8] = P[p + 14];OUT[o + 9] = LY[L];
  let r = P[p + 15] * LY[L + 3], g = P[p + 16] * LY[L + 4], bl = P[p + 17] * LY[L + 5], a = P[p + 18] * LY[L + 6];
  if (LYI[Li + 8]) {let cr = 1, cg = 1, cb = 1, ca = 1;
   const cn = LYI[Li + 5];if (cn > 0) {const C = LYI[Li + 4];let k = 0;while (k < cn - 1 && u > K[C + (k + 1) * 4]) k++;
    const P0 = C + k * 4, Q = C + Math.min(k + 1, cn - 1) * 4, w = K[Q] > K[P0] ? clamp01((u - K[P0]) / (K[Q] - K[P0])) : 0;
    cr = K[P0 + 1] + (K[Q + 1] - K[P0 + 1]) * w;cg = K[P0 + 2] + (K[Q + 2] - K[P0 + 2]) * w;cb = K[P0 + 3] + (K[Q + 3] - K[P0 + 3]) * w}
   const an = LYI[Li + 7];if (an > 0) {const A = LYI[Li + 6];let k = 0;while (k < an - 1 && u > K[A + (k + 1) * 2]) k++;
    const P0 = A + k * 2, Q = A + Math.min(k + 1, an - 1) * 2, w = K[Q] > K[P0] ? clamp01((u - K[P0]) / (K[Q] - K[P0])) : 0;ca = K[P0 + 1] + (K[Q + 1] - K[P0 + 1]) * w}
   r *= srgbToLinear(cr);g *= srgbToLinear(cg);bl *= srgbToLinear(cb);a *= ca}
  if (INI[Ii + 1]) {const l = .2126 * r + .7152 * g + .0722 * bl;r = l * IN[I + 3] * 1.4;g = l * IN[I + 4] * 1.4;bl = l * IN[I + 5] * 1.4}
  const mx = Math.max(r, g, bl);if (mx > 1) {r /= mx;g /= mx;bl /= mx}
  OUT[o + 10] = r;OUT[o + 11] = g;OUT[o + 12] = bl;OUT[o + 13] = a;
  if (LYI[Li + 9]) {const sx = LY[L + 7], sy = LY[L + 8], n = sx * sy, cy = LY[L + 9];
   const fv = LYI[Li + 11] >= 0 ? curveAt(K, LYI[Li + 10], LYI[Li + 11], (u * cy) % 1) : 0;
   const fi = (Math.min(n - 1, Math.floor(Math.min(.9999, Math.max(0, fv)) * n)) + P[p + 19]) % n, cx = fi % sx, ry = Math.floor(fi / sx);
   OUT[o + 14] = cx / sx;OUT[o + 15] = 1 - (ry + 1) / sy;OUT[o + 16] = 1 / sx;OUT[o + 17] = 1 / sy} else {OUT[o + 14] = 0;OUT[o + 15] = 0;OUT[o + 16] = 1;OUT[o + 17] = 1}
  OUT[o + 18] = LY[L + 1];OUT[o + 19] = LY[L + 2]}
 return count}
