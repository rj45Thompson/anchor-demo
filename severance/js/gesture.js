// Telling the shapes apart. No DOM: tests/rules.test.mjs draws them.
// pts: [[x, y], ...] in screen pixels, in the order the finger (or the hand) went.

// A circle, drawn badly on a phone: goes most of the way round its own middle, and stays roughly the same distance from it.
export function isCircle(pts, minSize) {
  if (pts.length < 8) return false;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const w = x1 - x0, h = y1 - y0;
  if (Math.min(w, h) < minSize || w / h > 2.8 || h / w > 2.8) return false;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  let turn = 0, last = null, s = 0, s2 = 0;
  for (const [x, y] of pts) {
    // measured in the shape's own box, so an oval counts
    const u = (x - cx) / (w / 2), v = (y - cy) / (h / 2), r = Math.hypot(u, v), a = Math.atan2(v, u);
    s += r; s2 += r * r;
    if (last !== null) { let d = a - last; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; turn += d; }
    last = a;
  }
  const mean = s / pts.length, dev = Math.sqrt(Math.max(0, s2 / pts.length - mean * mean));
  // and it comes back to about where it started: a half circle does not
  const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1];
  if (Math.hypot((bx - ax) / (w / 2), (by - ay) / (h / 2)) > 1.45) return false;
  return Math.abs(turn) > 4.7 && dev / mean < 0.3;
}

// While a finger is still down: has it started bending round like the beginning of a circle? Then it is not a slice.
export class Bend {
  constructor(step = 12) { this.step = step; this.reset(); }
  reset() { this.p = null; this.a = null; this.sum = 0; this.curving = false; }
  add(x, y) {
    if (!this.p) { this.p = [x, y]; return this.curving; }
    const dx = x - this.p[0], dy = y - this.p[1];
    if (Math.hypot(dx, dy) < this.step) return this.curving;
    const a = Math.atan2(dy, dx);
    if (this.a !== null) {
      let d = a - this.a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
      // a sharp turn back is somebody sawing left and right, not drawing
      if (Math.abs(d) > 1.6) this.sum = 0; else this.sum += d;
      if (Math.abs(this.sum) > 1.75) this.curving = true;
    }
    this.a = a; this.p = [x, y];
    return this.curving;
  }
}
