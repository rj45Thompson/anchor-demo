// Turning pose landmarks into blades and a head. No DOM, no camera: tests/rules.test.mjs runs this in Node.
import { H } from './core.js';

const NOSE = 0, SH = [11, 12], EL = [13, 14], WR = [15, 16];
const seen = (p, min = 0.35) => !!p && (p.visibility === undefined || p.visibility > min);

// One Euro filter (Casiez, Roussel, Vogel 2012): steady when still, quick when the hand moves.
export class OneEuro {
  constructor(minCutoff = 2.2, beta = 6, dCutoff = 1) { this.minCutoff = minCutoff; this.beta = beta; this.dCutoff = dCutoff; this.x = null; this.dx = 0; }
  reset() { this.x = null; this.dx = 0; }
  filter(v, dt) {
    if (this.x === null) { this.x = v; return v; }
    const a = (c) => { const r = 2 * Math.PI * c * dt; return r / (r + 1); };
    const d = (v - this.x) / dt;
    this.dx += a(this.dCutoff) * (d - this.dx);
    this.x += a(this.minCutoff + this.beta * Math.abs(this.dx)) * (v - this.x);
    return this.x;
  }
}

// Landmarks come normalised to the video. "iso" coordinates are mirrored (you move right, it moves right) and both
// axes are in units of the video's height, so lengths mean the same in any direction.
export const iso = (p, asp) => [(1 - p.x) * asp, p.y];

export class Calibrator {
  constructor(hold = 1.2) { this.hold = hold; this.t = 0; this.samples = []; }
  update(lm, asp, dt) {
    const out = { body: false, hands: false, up: false, progress: 0, ref: null };
    if (!lm || !seen(lm[SH[0]]) || !seen(lm[SH[1]]) || !seen(lm[NOSE])) { this.t = Math.max(0, this.t - dt * 2); out.progress = this.t / this.hold; return out; }
    out.body = true;
    out.hands = seen(lm[WR[0]]) && seen(lm[WR[1]]);
    out.up = out.hands && lm[WR[0]].y < lm[NOSE].y && lm[WR[1]].y < lm[NOSE].y;
    if (out.up) {
      this.t += dt;
      this.samples.push(measure(lm, asp));
    } else {
      this.t = Math.max(0, this.t - dt * 2);
      if (this.t === 0) this.samples.length = 0;
    }
    out.progress = Math.min(1, this.t / this.hold);
    if (out.progress >= 1 && this.samples.length) out.ref = median(this.samples);
    return out;
  }
}

export function measure(lm, asp) {
  const [ax, ay] = iso(lm[SH[0]], asp), [bx, by] = iso(lm[SH[1]], asp);
  const sw = Math.hypot(ax - bx, ay - by);
  let arm = 0, n = 0;
  for (let i = 0; i < 2; i++) {
    const s = lm[SH[i]], e = lm[EL[i]], w = lm[WR[i]];
    if (!seen(e) || !seen(w)) continue;
    const S = iso(s, asp), E = iso(e, asp), W = iso(w, asp);
    arm += Math.hypot(S[0] - E[0], S[1] - E[1]) + Math.hypot(E[0] - W[0], E[1] - W[1]); n++;
  }
  arm = n ? arm / n : 0;
  // an arm pointed at the camera looks short; shoulders do not, so they set a floor
  arm = Math.min(Math.max(arm, sw * 1.15), sw * 2.2);
  return { cx: (ax + bx) / 2, cy: (ay + by) / 2, arm: Math.max(arm, 0.08) };
}

function median(list) {
  const mid = (k) => { const v = list.map((s) => s[k]).sort((a, b) => a - b); return v[v.length >> 1]; };
  return { cx: mid('cx'), cy: mid('cy'), arm: mid('arm') };
}

// ref (from calibration) -> the one scale and offset that put the player on the screen: shoulders a bit below the
// middle, a raised hand near the top. The camera picture is drawn with the same numbers, so blades sit in your hands.
export function view(ref, W) {
  const k = Math.min(H * 0.34, W * 0.52) / ref.arm;   // a narrow phone screen gets a shorter reach, so hands stay on it
  return { k, ox: W / 2 - ref.cx * k, oy: H * 0.57 - ref.cy * k };
}

export class BodyTracker {
  constructor() {
    this.f = new Map();
    this.hands = [null, null];
    this.head = { x: 0, y: 0, ok: false };
    this.lost = 0;
    this.shoulders = null;
  }
  pt(key, x, y, dt) {
    let f = this.f.get(key);
    if (!f) this.f.set(key, (f = [new OneEuro(), new OneEuro()]));
    return [f[0].filter(x, dt), f[1].filter(y, dt)];
  }
  drop(key) { this.f.delete(key); }

  // Feed one detection. Returns the blade strokes since the last one: [{ id, segs, speed }]
  update(lm, asp, v, dt) {
    const strokes = [];
    if (!lm || !seen(lm[SH[0]], 0.25) || !seen(lm[SH[1]], 0.25)) {
      this.lost += dt;
      this.hands = [null, null]; this.head.ok = false; this.shoulders = null;
      return strokes;
    }
    this.lost = 0;
    const map = (p) => { const [x, y] = iso(p, asp); return [x * v.k + v.ox, y * v.k + v.oy]; };
    this.shoulders = [map(lm[SH[0]]), map(lm[SH[1]])];
    if (seen(lm[NOSE], 0.3)) {
      const [x, y] = this.pt('head', ...map(lm[NOSE]).map((q) => q / H), dt);
      this.head.x = x * H; this.head.y = y * H; this.head.ok = true;
    } else { this.head.ok = false; this.drop('head'); }
    for (let i = 0; i < 2; i++) {
      const w = lm[WR[i]], e = lm[EL[i]];
      if (!seen(w, 0.3) || !seen(e, 0.15)) { this.hands[i] = null; this.drop('w' + i); this.drop('e' + i); continue; }
      let [wx, wy] = this.pt('w' + i, ...map(w).map((q) => q / H), dt);
      let [ex, ey] = this.pt('e' + i, ...map(e).map((q) => q / H), dt);
      wx *= H; wy *= H; ex *= H; ey *= H;
      let dx = wx - ex, dy = wy - ey;
      const fore = Math.hypot(dx, dy);
      if (fore < 1) { dx = 0; dy = -1; } else { dx /= fore; dy /= fore; }
      const len = Math.max(150, Math.min(260, fore * 1.05));
      const hand = { wx, wy, dx, dy, tx: wx + dx * len, ty: wy + dy * len, speed: 0 };
      const prev = this.hands[i];
      if (prev) {
        hand.speed = Math.hypot(hand.tx - prev.tx, hand.ty - prev.ty) / Math.max(dt, 1e-3);
        const segs = [];
        for (const u of [0, 0.35, 0.7, 1]) segs.push([prev.wx + (prev.tx - prev.wx) * u, prev.wy + (prev.ty - prev.wy) * u, wx + (hand.tx - wx) * u, wy + (hand.ty - wy) * u]);
        // a jump of most of the screen in one frame is the tracker swapping hands, not a swing
        if (hand.speed * dt < H * 0.75) strokes.push({ id: 'hand' + i, segs, speed: hand.speed });
      }
      this.hands[i] = hand;
    }
    return strokes;
  }
}
