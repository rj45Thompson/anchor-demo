// Ring Roll rules, no DOM: the lobby's Skee ball (arcade/play3d/skee): 9 balls, rings 100/50/40/30/20/10.
// Roll a ball: how hard sets how far up the board it lands, how straight sets how near the middle. Too soft and it dies in the gutter, too hard and it flies over.
export const BALLS = 9, RINGS = [[0.24, 100], [0.45, 50], [0.66, 40], [0.88, 30], [1.12, 20], [1.6, 10]];
export function roll(p, a) {
  if (p <= 0.3) return { kind: 'short', pts: 0, lx: 0, ly: 1.7 };
  if (p >= 1.2) return { kind: 'long', pts: 0, lx: 0, ly: -1.9 };
  const lx = Math.max(-1.7, Math.min(1.7, a * 1.1)), ly = (p - 0.75) * -2.2, d = Math.hypot(lx, ly);   // ly up the board is negative
  let pts = 0; for (const [rr, v] of RINGS) if (d <= rr) { pts = v; break; }
  return { kind: pts ? 'ring' : 'miss', pts, lx, ly };
}
export class Lane {
  constructor() { this.left = BALLS; this.score = 0; this.shot = null; this.last = null; this.over = false; this.best = 0; this.cool = 0; }
  get busy() { return !!this.shot; }
  shoot(p, a) { if (this.over || this.shot || this.left <= 0) return null; this.left--; this.shot = { ...roll(p, a), t: 0 }; return this.shot; }
  update(dt, on = {}) {
    if (!this.shot) return;
    this.shot.t += dt;
    if (this.shot.t >= 1.5) { const s = this.shot; this.score += s.pts; this.last = s; this.shot = null; on.land?.(s, this); if (this.left === 0) { this.over = true; this.best = this.score; } }
  }
}
/** What the Roller reads (p x 3.4 = shoulder widths a second) to how hard the ball rolls. A real swing is 7 to 13 a second: easy lands low on the rings, wild lands high; before, all of them flew over the board. */
export const power = (p) => 0.75 * Math.pow(p * 3.4 / 9, 0.6);
/** The underhand roll: the hand starts LOW (below the belt), swings up and forward fast and lets go still below the chest. Feeds one hand per camera frame. */
export class Roller {
  constructor() { this.py = null; this.act = false; this.peak = 0; this.sy = 0; this.t = 0; this.cool = 0; }
  feed(y, x, shX, shY, span, dt) {
    if (this.py == null || dt <= 0) { this.py = y; return null; }
    const v = (this.py - y) / dt / span; this.py = y; this.cool = Math.max(0, this.cool - dt);
    if (!this.act) { if (v > 1.2 && this.cool === 0 && y > shY + 0.9 * span) { this.act = true; this.peak = v; this.sy = y + v * dt * span; this.t = 0; } return null; }
    this.t += dt; this.peak = Math.max(this.peak, v);
    if (v < 0.4 * this.peak || this.t > 0.7) {
      this.act = false; this.cool = 0.6;
      const low = y > shY + 0.35 * span, far = this.sy - y > 0.3 * span;   // never above the chest, a real swing
      if (low && far && this.peak > 1.5) return { p: this.peak / 3.4, a: Math.max(-1, Math.min(1, (x - shX) / (1.6 * span))) };
    }
    return null;
  }
}
