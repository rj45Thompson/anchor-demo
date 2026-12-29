// Beach Keeper: from a body (or a finger) to the input of core.js: {hands:[{x,y},{x,y}]} in metres on the catching plane, throw: true once when both arms go up.
// The work is in core/motion (plane.js: a comfortable reach of the own arm covers the whole plane, child, adult and sitting equal; motion.js: 'armsup').
//   const m = new Motion({ kinds: ['armsup'], n, lock, min: MIN }), k = new Keeper(m, who);   each frame: const ev = m.read(hub, now); inputs[who] = k.read(ev, now);   (now in ms)
import { HX, Y0, Y1, REST } from './core.js';
import { Plane } from '../core/motion/plane.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const MIN = { armsup: 0.7 };   // arm lengths the lower hand must be above the shoulders for a throw; the highest catch with both hands (1.8 m) is at 0.52
export const FIELD = { w: HX, y0: Y0, y1: Y1, shoulder: 0.85, rest: REST };   // a hand at shoulder height is at 0.85 m

export class Keeper extends Plane {
  constructor(m = null, who = 0) { super(FIELD); this.m = m; this.who = who; }
  read(events, now) { return { ...super.read(this.m, this.who, now), throw: events.some((e) => e.kind === 'armsup' && e.phase === 'peak' && e.who === this.who) }; }
  /** One pose (or null) at `now` seconds, without core/motion's tracking. */
  update(p, now) { const ok = p && p.vis >= 0.25, asp = p?.asp || 4 / 3, u = Math.max(0.03, p?.span || 0); return this.feed([p?.lw, p?.rw].map((w) => (ok && w && w.v > 0.35 ? [(w.x - (p.ls.x + p.rs.x) / 2) * asp / u, (w.y - (p.ls.y + p.rs.y) / 2) / u] : null)), now * 1000, undefined, !!ok); }
}
export const handPoint = (p, w) => new Plane(FIELD).point(w.x < p.cx ? 0 : 1, (w.x - (p.ls.x + p.rs.x) / 2) * (p.asp || 4 / 3) / p.span, (w.y - (p.ls.y + p.rs.y) / 2) / p.span);

/** Fingers as hands: one finger = one hand (the nearer one), two fingers = both, one finger held still for HOLD seconds = the second hand joins it (a heavy ball).
 *  touches = [{ id, u, v }] in 0..1 of the play area, v = 0 at the top. */
export class TouchKeeper {
  static HOLD = 0.35;
  constructor() { this.hands = REST.map((h) => ({ ...h })); this.hold = 0; this.last = null; this.slot = new Map(); }
  update(touches, dt) {
    const pt = (t) => ({ x: clamp((t.u * 2 - 1) * HX, -HX, HX), y: clamp(Y0 + (1 - clamp(t.v, 0, 1)) * (Y1 - Y0), Y0, Y1) });
    const want = [null, null];
    if (touches.length >= 2) { const a = pt(touches[0]), b = pt(touches[1]); if (a.x <= b.x) { want[0] = a; want[1] = b; } else { want[0] = b; want[1] = a; } this.hold = 0; }
    else if (touches.length === 1) {
      const p = pt(touches[0]); let i = this.slot.get(touches[0].id);
      if (i == null) { const d = this.hands.map((h) => Math.hypot(h.x - p.x, h.y - p.y)); i = d[0] <= d[1] ? 0 : 1; this.slot.set(touches[0].id, i); }
      want[i] = p;
      const moved = this.last ? Math.hypot(p.x - this.last.x, p.y - this.last.y) : 9; this.hold = moved < 0.18 ? this.hold + dt : 0; this.last = p;
      if (this.hold >= TouchKeeper.HOLD) want[1 - i] = { x: clamp(p.x + (i === 0 ? 0.5 : -0.5), -HX, HX), y: p.y };    // the second hand joins the held one: a heavy ball can be caught
    } else { this.hold = 0; this.last = null; this.slot.clear(); }
    for (let i = 0; i < 2; i++) { const to = want[i] || REST[i], h = this.hands[i], a = want[i] ? Math.min(1, dt * 24) : Math.min(1, dt * 3); h.x += (to.x - h.x) * a; h.y += (to.y - h.y) * a; }
    return { hands: this.hands.map((h) => ({ x: h.x, y: h.y })), seen: true };
  }
}
