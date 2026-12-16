// Pose landmarks in; out come the hands on the screen, the slashes they make, and how much the player is moving.
// No DOM and no camera: tests/rules.test.mjs feeds it made-up bodies.

const NOSE = 0, SH = [11, 12], WR = [15, 16], IX = [19, 20];
const seen = (p, min = 0.3) => !!p && (p.visibility === undefined || p.visibility > min);

export class OneEuro {
  constructor(minCutoff = 2, beta = 5, dCutoff = 1) { this.minCutoff = minCutoff; this.beta = beta; this.dCutoff = dCutoff; this.reset(); }
  reset() { this.x = null; this.dx = 0; }
  filter(v, dt) {
    if (this.x === null) { this.x = v; return v; }
    const a = (c) => { const r = 2 * Math.PI * c * dt; return r / (r + 1); };
    this.dx += a(this.dCutoff) * ((v - this.x) / dt - this.dx);
    this.x += a(this.minCutoff + this.beta * Math.abs(this.dx)) * (v - this.x);
    return this.x;
  }
}

// One frame, mirrored (your right is +x), in units of the picture's height.
export function read(lm, asp) {
  if (!lm || !seen(lm[SH[0]], 0.25) || !seen(lm[SH[1]], 0.25)) return null;
  const p = (i) => [(1 - lm[i].x) * asp, lm[i].y];
  const a = p(SH[0]), b = p(SH[1]);
  const sw = Math.max(0.03, Math.hypot(a[0] - b[0], a[1] - b[1]));
  const hands = WR.map((w, i) => {
    if (!seen(lm[w])) return null;
    const wp = p(w), ip = seen(lm[IX[i]]) ? p(IX[i]) : wp;
    return [wp[0] * 0.5 + ip[0] * 0.5, wp[1] * 0.5 + ip[1] * 0.5];
  });
  return { sw, cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, hands, head: seen(lm[NOSE], 0.25) ? p(NOSE) : null, sh: [a, b] };
}

// Calibration is one gesture: raise a hand above your shoulders and hold it there. That gives us your size.
export class Calibrator {
  constructor(hold = 1.1) { this.hold = hold; this.t = 0; this.progress = 0; this.sws = []; }
  update(f, dt) {
    const up = f && f.hands.some((h) => h && h[1] < f.cy - f.sw * 0.25);
    if (!up) { this.t = Math.max(0, this.t - dt * 2); this.progress = this.t / this.hold; if (!this.t) this.sws.length = 0; return null; }
    this.t += dt; this.sws.push(f.sw);
    this.progress = Math.min(1, this.t / this.hold);
    if (this.t < this.hold) return null;
    const s = [...this.sws].sort((x, y) => x - y);
    return { sw: s[s.length >> 1] };
  }
}

const SLASH_SPEED = 3.4;      // shoulder widths a second
const SLASH_MIN = 0.16;       // and at least this far in one step

export class Body {
  constructor(cal = null) {
    this.cal = cal;
    this.f = [[new OneEuro(), new OneEuro()], [new OneEuro(), new OneEuro()]];
    this.hands = [null, null];
    this.prev = null;
    this.raw = 0; this.motion = 0; this.lost = 0; this.head = null; this.lean = 0;
  }

  // Feed one detection for a W x H screen. Returns the blade strokes since the last one: [{ a: [x,y], b: [x,y] }].
  update(lm, asp, dt, W, H) {
    const out = [];
    const f = read(lm, asp);
    if (!f) { this.lost += dt; this.hands = [null, null]; this.prev = null; this.motion = 0; this.raw = 0; return out; }
    this.lost = 0;
    const sw = this.cal ? this.cal.sw * 0.5 + f.sw * 0.5 : f.sw;
    // an arm's reach (about 1.7 shoulder widths) spans most of the screen
    const k = Math.min(H * 0.34, W * 0.36) / sw;
    const toScreen = (q) => [W / 2 + (q[0] - f.cx) * k, H * 0.56 + (q[1] - f.cy) * k];

    if (this.prev) {
      // movement is how fast the head, shoulders and hands travel, in shoulder widths a second
      let sum = 0, n = 0;
      const add = (p, q, w) => { if (p && q) { sum += Math.hypot(p[0] - q[0], p[1] - q[1]) / sw / dt * w; n += w; } };
      add(f.head, this.prev.head, 2); add(f.sh[0], this.prev.sh[0], 1.5); add(f.sh[1], this.prev.sh[1], 1.5);
      add(f.hands[0], this.prev.hands[0], 0.6); add(f.hands[1], this.prev.hands[1], 0.6);
      const speed = n ? sum / n : 0;
      this.raw = Math.max(0, Math.min(1, (speed - 0.16) / 1.1));
      // quick to notice, a little slower to forgive
      const a = 1 - Math.exp(-dt * (this.raw > this.motion ? 9 : 3.5));
      this.motion += (this.raw - this.motion) * a;
    }
    this.prev = f;
    this.head = f.head ? toScreen(f.head) : null;

    for (let i = 0; i < 2; i++) {
      const h = f.hands[i];
      if (!h) { this.hands[i] = null; this.f[i][0].reset(); this.f[i][1].reset(); continue; }
      const s = toScreen(h);
      const p = [this.f[i][0].filter(s[0] / H, dt) * H, this.f[i][1].filter(s[1] / H, dt) * H];
      const last = this.hands[i];
      if (last) {
        const d = Math.hypot(p[0] - last[0], p[1] - last[1]) / k;
        if (d / dt > SLASH_SPEED * sw && d > SLASH_MIN * sw && d < 4.5 * sw) out.push({ a: [last[0], last[1]], b: p, hand: i });
      }
      this.hands[i] = p;
    }
    return out;
  }
}
