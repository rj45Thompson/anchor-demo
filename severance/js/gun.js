// Pose landmarks in, a gun out: where you point, when you fire, when you reload, whether you are ducking or leaning,
// and how hard you just jumped. No DOM and no camera: tests/rules.test.mjs feeds it made-up bodies.

const NOSE = 0, SH = [11, 12], WR = [15, 16], IX = [19, 20];
const seen = (p, min = 0.35) => !!p && (p.visibility === undefined || p.visibility > min);

// One Euro filter (Casiez, Roussel, Vogel 2012): steady when still, quick when the hand moves.
export class OneEuro {
  constructor(minCutoff = 1.3, beta = 2.2, dCutoff = 1) { this.minCutoff = minCutoff; this.beta = beta; this.dCutoff = dCutoff; this.reset(); }
  reset() { this.x = null; this.dx = 0; }
  filter(v, dt) {
    if (this.x === null) { this.x = v; return v; }
    const a = (c) => { const r = 2 * Math.PI * c * dt; return r / (r + 1); };
    this.dx += a(this.dCutoff) * ((v - this.x) / dt - this.dx);
    this.x += a(this.minCutoff + this.beta * Math.abs(this.dx)) * (v - this.x);
    return this.x;
  }
}

// What we measure from one frame, in shoulder widths, mirrored (your right is +x), y down.
export function read(lm, asp, hand) {
  if (!lm || !seen(lm[SH[0]], 0.25) || !seen(lm[SH[1]], 0.25)) return null;
  const p = (i) => [(1 - lm[i].x) * asp, lm[i].y];
  const a = p(SH[0]), b = p(SH[1]);
  const sw = Math.max(0.03, Math.hypot(a[0] - b[0], a[1] - b[1]));
  const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
  const hands = WR.map((w, i) => {
    if (!seen(lm[w], 0.3)) return null;
    const wp = p(w), ip = seen(lm[IX[i]], 0.3) ? p(IX[i]) : wp;
    return [(wp[0] * 0.65 + ip[0] * 0.35 - cx) / sw, (wp[1] * 0.65 + ip[1] * 0.35 - cy) / sw];
  });
  // the gun is in the hand that is up; once it is in a hand it stays there unless the other is clearly higher
  let h = hand;
  if (h === null || !hands[h]) h = hands[0] && (!hands[1] || hands[0][1] < hands[1][1]) ? 0 : hands[1] ? 1 : null;
  else if (hands[1 - h] && hands[1 - h][1] < hands[h][1] - 0.9 && hands[h][1] > 0.9) h = 1 - h;
  const nose = seen(lm[NOSE], 0.25) ? p(NOSE) : null;
  return { sw, cx, cy, hand: h, grip: h === null ? null : hands[h], head: nose && [nose[0], nose[1]] };
}

// Where the hand is, at three spots on the screen. Until calibrated, these defaults fit an arm held out in front.
export const DEFAULT_CAL = { x0: 0, y0: 0.15, gx: 0.42, gy: 0.5, head: null, sw: null };
export const SPOTS = [
  { x: 0.5, y: 0.5, say: 'POINT AT THE MIDDLE' },
  { x: 0.14, y: 0.16, say: 'NOW THE TOP LEFT' },
  { x: 0.86, y: 0.84, say: 'NOW THE BOTTOM RIGHT' },
];

export class Calibrator {
  constructor(hold = 1.0) { this.hold = hold; this.i = 0; this.t = 0; this.pts = []; this.anchor = null; this.head = null; this.sw = null; this.progress = 0; }
  update(f, dt) {
    if (!f || !f.grip || f.grip[1] > 1.35) { this.t = 0; this.anchor = null; this.progress = 0; return null; }
    const g = f.grip, last = this.pts[this.pts.length - 1];
    // the next spot only starts counting once the hand has clearly left the previous one
    if (last && Math.hypot(g[0] - last[0], g[1] - last[1]) < 0.55) { this.t = 0; this.anchor = null; this.progress = 0; return null; }
    if (!this.anchor || Math.hypot(g[0] - this.anchor[0], g[1] - this.anchor[1]) > 0.22) { this.anchor = [...g]; this.t = 0; this.progress = 0; return null; }
    this.t += dt;
    this.progress = Math.min(1, this.t / this.hold);
    if (this.t < this.hold) return null;
    this.pts.push([...g]);
    if (this.pts.length === 1) { this.head = f.head; this.sw = f.sw; }
    this.i = this.pts.length; this.t = 0; this.anchor = null; this.progress = 0;
    if (this.pts.length < SPOTS.length) return null;
    const [c, tl, br] = this.pts;
    const span = (a, b, s, t, fallback) => { const k = (t - s) / (b - a); return isFinite(k) && k > 0.12 && k < 1.6 ? k : fallback; };
    return {
      x0: c[0], y0: c[1],
      gx: span(tl[0], br[0], SPOTS[1].x, SPOTS[2].x, DEFAULT_CAL.gx),
      gy: span(tl[1], br[1], SPOTS[1].y, SPOTS[2].y, DEFAULT_CAL.gy),
      head: this.head, sw: this.sw,
    };
  }
}

const FLICK_SPEED = 2.3;     // shoulder widths a second, upward
const FLICK_RISE = 0.2;      // and at least this far
const FLICK_WINDOW = 0.28;
const DROP_Y = 1.25;         // hand this far below the shoulders is "at your side"
const DROP_HOLD = 0.35;

export class Gun {
  constructor(cal = DEFAULT_CAL) {
    this.cal = { ...DEFAULT_CAL, ...cal };
    this.fx = new OneEuro(); this.fy = new OneEuro();
    this.t = 0; this.hand = null; this.hist = [];
    this.aim = null; this.dodge = null; this.lost = 0; this.motion = 0;
    this.cool = 0; this.armed = true; this.dropT = 0; this.dropped = false;
    this.head = this.cal.head ? [...this.cal.head] : null;
    this.prevHead = null;
  }

  // Feed one detection, dt seconds after the last. Returns { fire: {x, y} | null, reload: bool }.
  update(lm, asp, dt) {
    const out = { fire: null, reload: false };
    this.t += dt;
    if (this.cool > 0) this.cool -= dt;
    const f = read(lm, asp, this.hand);
    if (!f) { this.lost += dt; this.aim = null; this.dodge = null; this.hist.length = 0; this.motion = 0; this.prevHead = null; return out; }
    this.lost = 0;
    this.hand = f.hand;

    if (f.head) {
      if (this.prevHead) this.motion = Math.hypot(f.head[0] - this.prevHead[0], f.head[1] - this.prevHead[1]) / f.sw / Math.max(dt, 1e-3);
      this.prevHead = f.head;
      this.head ||= [...f.head];
      const dx = (f.head[0] - this.head[0]) / f.sw, dy = (f.head[1] - this.head[1]) / f.sw;
      // getting out of the way is easier to keep than to start
      const on = this.dodge ? 0.3 : 0.42;
      if (dy > on && dy > Math.abs(dx) * 0.8) this.dodge = 'duck';
      else if (dx < -on) this.dodge = 'left';
      else if (dx > on) this.dodge = 'right';
      else {
        this.dodge = null;
        // standing normally: let "normal" drift to wherever they have settled
        const k = Math.min(1, dt * 0.25);
        this.head[0] += (f.head[0] - this.head[0]) * k; this.head[1] += (f.head[1] - this.head[1]) * k;
      }
    }

    const g = f.grip;
    if (!g || g[1] > DROP_Y) {
      this.aim = null; this.hist.length = 0;
      this.fx.reset(); this.fy.reset();
      if (g) {
        this.dropT += dt;
        if (this.dropT >= DROP_HOLD && !this.dropped) { this.dropped = true; out.reload = true; }
      }
      return out;
    }
    this.dropT = 0; this.dropped = false;

    const c = this.cal;
    const x = this.fx.filter(0.5 + (g[0] - c.x0) * c.gx, dt), y = this.fy.filter(0.5 + (g[1] - c.y0) * c.gy, dt);
    this.aim = { x: Math.max(0.02, Math.min(0.98, x)), y: Math.max(0.02, Math.min(0.98, y)) };

    // the trigger is a flick upward, like a pretend recoil; the shot goes where you were pointing before it
    this.hist.push({ t: this.t, raw: g[1], x: this.aim.x, y: this.aim.y });
    while (this.hist.length && this.t - this.hist[0].t > 0.7) this.hist.shift();
    let low = null;
    for (const h of this.hist) if (this.t - h.t <= FLICK_WINDOW && (!low || h.raw >= low.raw - 0.015)) low = h;
    const rise = low ? low.raw - g[1] : 0;
    if (this.armed && this.cool <= 0 && low && low.t < this.t && rise >= FLICK_RISE && rise / (this.t - low.t) >= FLICK_SPEED) {
      out.fire = { x: low.x, y: low.y };
      this.armed = false; this.cool = 0.42;
    } else if (!this.armed && this.cool <= 0 && rise < FLICK_RISE * 0.5) this.armed = true;
    return out;
  }
}

// Counts how often the player jumps when the game makes them jump.
export class Fear {
  constructor() { this.watch = 0; this.peak = 0; this.flinches = 0; this.scares = 0; this.level = 0; }
  scare() { this.watch = 1.3; this.peak = 0; this.scares++; }
  update(motion, dt) {
    this.level = Math.max(0, this.level - dt * 0.07);
    if (this.watch <= 0) return false;
    this.watch -= dt;
    this.peak = Math.max(this.peak, Math.min(8, motion));
    if (this.peak > 1.5) {
      this.watch = 0; this.flinches++;
      this.level = Math.min(1, this.level + 0.22 + this.peak * 0.035);
      return true;
    }
    return false;
  }
}
