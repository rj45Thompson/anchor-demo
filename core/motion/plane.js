// core/motion/plane.js: the two hands of a person on a play field. Pure. const f = new Plane({ w: 1.5, y0: 0.1, y1: 2, shoulder: 0.85 }), each screen frame: f.read(m, who, now) -> { hands: [{ x, y }, { x, y }], seen, lost: [bool, bool] }
// Field: x from -w to w (right on the screen is +), y from y0 up to y1. A comfortable reach (never a stretched arm) covers all of it, corners too, measured by the person's own arm: child, adult, sitting are equal.
// Arms hanging or hands in the lap = the bottom edge. Hands are drawn ahead by m.at(). A lost hand stays `hold` ms, then goes to its rest.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const REACH = { out: 0.8, up: 0.62, down: 0.65 };      // parts of an arm's length from the own shoulder to the edge of the field
export class Plane {
  constructor({ w = 1, y0 = 0, y1 = 1, shoulder = y0 + (y1 - y0) * 0.4, rest = null, cross = 0.7, hold = 450, reach = REACH } = {}) { Object.assign(this, { w, y0, y1, shoulder, cross, hold, reach, rest: rest || [{ x: -0.37 * w, y: y0 }, { x: 0.37 * w, y: y0 }] }); this.reset(); }
  reset() { this.hands = this.rest.map((h) => ({ ...h })); this.lost = [0, 0]; this.t = null; }
  own(arm) { return this.w * 0.5 / (0.5 + this.reach.out * arm); }                      // where the own shoulder is on the field
  /** Hand i (0 left, 1 right) at x, y in shoulder widths from between the shoulders (y down) -> place on the field. */
  point(i, x, y, arm = 1.45) {
    const s = i ? 1 : -1, o = this.own(arm); let a = (x * s - 0.5) / arm / this.reach.out, b = -y / arm / (y < 0 ? this.reach.up : this.reach.down); const k = Math.hypot(a, b) / (Math.max(Math.abs(a), Math.abs(b)) || 1); a *= k; b *= k;   // an arm draws a circle, the field has corners
    return { x: clamp(s * (o + a * (a > 0 ? this.w - o : o + this.w * this.cross)), -this.w, this.w), y: clamp(this.shoulder + b * (b > 0 ? this.y1 - this.shoulder : this.shoulder - this.y0), this.y0, this.y1) };
  }
  /** The other way round: where hand i has to be, in shoulder widths, for a place on the field (helpers, tests). */
  body(i, x, y, arm = 1.45) {
    const s = i ? 1 : -1, o = this.own(arm), d = x * s - o, e = y - this.shoulder, a = d / (d > 0 ? this.w - o : o + this.w * this.cross), b = e / (e > 0 ? this.y1 - this.shoulder : this.shoulder - this.y0), k = Math.max(Math.abs(a), Math.abs(b)) / (Math.hypot(a, b) || 1);
    return [s * (0.5 + a * k * arm * this.reach.out), -b * k * arm * (b > 0 ? this.reach.up : this.reach.down)];
  }
  read(m, who, now) {
    const v = m.view(who), fresh = v && now - v.t < this.hold;
    return this.feed(['lh', 'rh'].map((k) => { const q = fresh && m.at(who, k, now); return q && [(q.x * v.pose.asp - v.c[0]) / v.u, (q.y - v.c[1]) / v.u]; }), now, v?.arm, !!fresh);
  }
  /** Where the camera saw the hands in its last picture, not drawn ahead and not steadied: for cutting and hitting. null = not seen. */
  raw(m, who, now) { const v = m.view(who), p = v && now - v.t < 60 ? v.pose : null; return ['lh', 'rh'].map((k, i) => { const q = p?.[k]; if (!q || (q.v ?? 1) <= 0.3) return null; const o = this.point(i, (q.x * p.asp - v.c[0]) / v.u, (q.y - v.c[1]) / v.u, v.arm); return [o.x, o.y]; }); }
  /** Hands in shoulder widths, or null where one is not seen. A resting hand is held steady, a fast one is never held back. */
  feed(pts, now, arm = 1.45, seen = true) {
    const dt = this.t == null ? 9 : Math.max(0, (now - this.t) / 1000); this.t = now;
    pts.forEach((q, i) => { const h = this.hands[i]; let to = this.rest[i], k = 1 - Math.exp(-dt * 3);
      if (q) { this.lost[i] = 0; to = this.point(i, q[0], q[1], arm); const far = Math.hypot(to.x - h.x, to.y - h.y) / this.w; k = 1 - Math.exp(-dt / (0.06 * clamp(1 - (far - 0.06) / 0.14, 0, 1) + 1e-6)); }
      else { this.lost[i] += dt * 1000; if (this.lost[i] <= this.hold) return; }
      h.x += (to.x - h.x) * k; h.y += (to.y - h.y) * k; });
    return { hands: this.hands.map((h) => ({ ...h })), seen, lost: this.lost.map((l) => l > 50) };
  }
}
