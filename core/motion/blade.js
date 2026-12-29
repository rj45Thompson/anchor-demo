// core/motion/blade.js: a hand as a blade. Strokes out of hand places, one feed per camera picture (or finger move). Pure, any unit (speeds are units a second), t in ms.
// const b = new Blade({ on: 2.6 }); const s = b.feed([x, y] or null, t): the stroke going on (or just ended: s.done), else null. s = { sharp, pts: [[x, y, t], ...], len, peak, done }. pts is what to draw AND what cuts: the line between two pictures.
// A stroke ends when the hand slows or turns back. sharp: before it the hand had stayed within `calm` of one spot for `rest` ms (a place, not a speed: a tracker trembles, a resting hand must not lose its rest by that). Under `min` long it was a twitch and costs nothing.
// A tracker that loses the hand for a blink breaks a stroke in two: pieces less than `join` ms apart in the same direction are one stroke, so `done` comes that much later.
export class Blade {
  constructor({ on = 2.6, rest = 200, min = 0.5, calm = 0.25, join = 120 } = {}) { Object.assign(this, { on, rest, min, calm, join }); this.gap = null; this.need = rest; this.ready = true; this.left = -1e9; this.spot = null; this.h = []; this.s = null; this.speed = 0; }
  /** Is the hand good for a sharp stroke. */
  fit(t) { return this.ready || t - this.left < 160; }
  /** After this the hand has to rest for so many ms once. */
  tire(ms) { this.need = ms; this.ready = false; this.left = -1e9; if (this.spot) this.spot[2] = Math.max(this.spot[2], this.h.at(-1)?.[2] ?? 0); }
  settle(p, t) { const q = this.spot; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > this.calm) { if (this.ready) this.left = t; this.ready = false; this.spot = [p[0], p[1], t]; return; } q[0] += (p[0] - q[0]) * 0.15; q[1] += (p[1] - q[1]) * 0.15; if (t - q[2] >= this.need) { this.ready = true; this.need = this.rest; } }
  /** Over for good, also what was still waiting to be joined. */
  flush() { const g = this.gap, s = this.s || g?.s; if (this.s) this.end(); this.gap = null; if (s) s.done = true; return s || null; }
  end() { const s = this.s; this.s = null; if (s.len >= this.min) { this.ready = false; this.left = -1e9; this.spot = null; } return s; }
  /** The hand is gone (a finger lifted): that is resting too. */
  lift(t) { this.h.length = 0; this.speed = 0; this.up = t; }
  open(pts, sp, v, t) { this.s = { sharp: this.fit(t), pts, len: 0, peak: sp, way: v, t0: pts[0][2], done: false }; this.far(); return this.s; }
  far() { const s = this.s, a = s.pts[0], b = s.pts.at(-1); s.len = Math.max(s.len, Math.hypot(b[0] - a[0], b[1] - a[1])); }
  feed(p, t) {
    if (p && this.up != null) { if (t - this.up >= this.need) { this.ready = true; this.need = this.rest; } this.spot = [p[0], p[1], this.ready ? t - this.need : t]; this.up = null; }
    const h = this.h, last = h.at(-1); if (!p || (last && t - last[2] > 250)) { if (last && t - last[2] > 200) { h.length = 0; this.speed = 0; const o = this.flush(); if (o || !p) return o; } if (!p) return this.s; }
    const e = [p[0], p[1], t]; h.push(e); while (h.length > 2 && t - h[1][2] >= 55) h.shift(); if (h.length < 2) { this.spot ||= [...e]; return null; }
    const a = h[0], d = Math.max(0.02, (t - a[2]) / 1000), v = [(e[0] - a[0]) / d, (e[1] - a[1]) / d], sp = this.speed = Math.hypot(...v), s = this.s; this.settle(p, t);
    const g = this.gap; if (g) { g.pts.push(e); const same = v[0] * g.s.way[0] + v[1] * g.s.way[1] > 0.5 * sp * Math.hypot(...g.s.way), late = t - g.t > this.join;
      if (sp > this.on && same && !late) { this.s = g.s; this.s.pts.push(...g.pts); this.gap = null; this.far(); return this.s; }
      if (!late && (sp <= this.on || g.pts.length < 2)) return null; this.gap = null; g.s.done = true; if (sp > this.on) this.open(g.turn ? [g.s.pts.at(-1), ...g.pts] : [...h], sp, v, t); return g.s; }
    if (!s) return sp > this.on ? this.open([...h], sp, v, t) : null;
    if (v[0] * s.way[0] + v[1] * s.way[1] < -0.1 * sp * Math.hypot(...s.way)) { this.end(); this.gap = { s, t, pts: [e], turn: true }; return s; }
    s.way = [s.way[0] + (v[0] - s.way[0]) * 0.6, s.way[1] + (v[1] - s.way[1]) * 0.6]; s.pts.push(e); s.peak = Math.max(s.peak, sp); this.far(); return sp < 0.35 * s.peak || sp < 0.6 * this.on ? (this.end(), this.gap = { s, t, pts: [] }, s) : s;
  }
}
/** Does the line a -> b (each [x, y, t]) come nearer than r to something that moves: at(t) gives its [x, y]. Fast hands and slow cameras included. */
export function crosses(a, b, at, r) { const p = at(a[2]), q = at(b[2]), x = a[0] - p[0], y = a[1] - p[1], dx = b[0] - q[0] - x, dy = b[1] - q[1] - y, k = Math.max(0, Math.min(1, -(x * dx + y * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x + dx * k, y + dy * k) < r; }
