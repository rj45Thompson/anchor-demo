// The match camera's framing: your kid, the ball and the place where it comes down stay in the picture. Pure numbers (no three.js), so camera.test.mjs can film whole matches in node.
// A flight is known from the moment the ball is hit, so the picture moves ONCE at each hit, to a frame that already holds the landing, instead of running after the ball.
//   const F = new Framing(); F.update(m, dt, {portrait, aspect, base}) -> F.x (along the court), F.lift (look higher), F.zoom (the lens, 1 = close)
import { G, whenAt, L, D } from './core.js';
export const NEAR = { land: { half: 3.95 / 24, max: 1.75 }, port: { half: 4.7 / 24, max: 2.05 } };
/** A super slam on a phone: how far the lens pushes in and how low the camera dives. More than this and the ball or your kid leaves the picture. (Two players share a wide picture: there it is the full .38 and 1.) */
export const DIVE = { push: 0.14, low: 0.6 };
/** Where the camera stands and looks for a place along the court. low: the dive while a super slam flies. */
export const stand = (x, lift, up, low = 0) => { const ld = 1 - up; return { pos: [x * 0.8 - 2.6 * (1 - 0.25 * ld), 8.2 - ld * 1.5 + up * 9.3 - low * (3.6 + up * 4), 22.6 - ld * 3.4 - up * 2.4 - low * 2.6], at: [x + 0.15, 3.1 - ld - up * 1.5 + low * 0.3 + lift, 0] }; };
const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** A place of the court as [right, up] from the middle of the picture, in tangents of the angle, and its distance. */
export function seen(cam, p) { const f = norm(cam.at.map((v, i) => v - cam.pos[i])), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), d = p.map((v, i) => v - cam.pos[i]), z = dot(d, f); return [dot(d, r) / z, dot(d, u) / z, z]; }
const near = (v, to, dt, s) => v + (to - v) * (1 - Math.exp(-dt / s)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Sideways: how far down the picture may be used (1 = the edge). Lower than this the landing place would lie under the stick and the buoys. */
export const LOW = 0.8;
/** Sideways the pause button stands in the upper right corner: right of and above this (parts of half the picture) no ball is shown. */
export const CORNER = [0.84, 0.66];
/** The opening shot of a match on an upright phone: the lens is this much wider (OPEN), and the picture starts at the place that also holds your kid behind the back line when he serves. */
export const OPEN = 0.85;
export function opening(m) { const me = m.players[m.me || 0], w = NEAR.port.half * (1 + OPEN) * 0.93; let x = 0;
  for (let k = 0; k < 4; k++) { const cam = stand(x, 0, 1), q = [-0.65, 0.65].map((d) => seen(cam, [me.x + d, 1, me.z])), out = q[1][0] > w ? q[1][0] - w : q[0][0] < -w ? q[0][0] + w : 0; x += out * q[0][2] * 1.05; }
  return x; }
export class Framing {
  constructor() { this.x = this.lift = 0; this.zoom = 1; this.vx = this.vl = this.vz = 0; }
  /** The things that have to be seen now: [must, wish], each a list of places. */
  points(m) {
    const me = m.players[m.me || 0], b = m.ball, must = [[me.x - 0.65, me.y, me.z], [me.x + 0.65, me.y, me.z], [me.x, me.y + 2.45, me.z]], wish = [];
    if (!b.held) { wish.push([b.x - 0.35, b.y, b.z], [b.x + 0.35, b.y + 0.35, b.z]); if (m.phase === 'rally') { const w = whenAt(b, 0.28), t = b.vy / G; if (w) wish.push([clamp(w.x, -L - 1.5, L + 1.5), 0.1, clamp(w.z, -D - 1, D + 1)]); if (t > 0) wish.push([b.x + b.vx * t, b.y + b.vy * t / 2 + 0.35, b.z + b.vz * t]); }
      const s = m.players[m.server]; if (m.phase === 'serve' && b.tossed && s.human !== null) wish.push([s.team ? -5.6 : 5.6, 0.1, 0]); }   // your toss is up: the ring where the serve will land
    return [must, wish];
  }
  /** The frame that holds them all: closest lens, least way from `x0`. If it cannot, your kid wins. low, mag: the dive and the push-in of a super slam, which may only take the room that is left. */
  solve(must, wish, x0, { portrait, aspect, low = 0, mag = 1 }) {
    const up = portrait ? 1 : 0, N = portrait ? NEAR.port : NEAR.land, base = (portrait ? N.half / aspect : Math.max(7.2 / 24 / aspect, N.half)) / mag, all = [...must, ...wish]; let x = x0, lift = 0, zoom = 1;
    const mx = 0.93, top = portrait ? 0.8 : 0.93, bot = portrait ? 0.62 : LOW;   // the lower part belongs to the thumbs, upright the upper edge to the score
    const box = (P) => { const cam = stand(x, lift, up, low), q = P.map((p) => seen(cam, p)); return { l: Math.min(...q.map((v) => v[0])), r: Math.max(...q.map((v) => v[0])), b: Math.min(...q.map((v) => v[1])), t: Math.max(...q.map((v) => v[1])), z: q[0][2] }; };
    for (let k = 0; k < 7; k++) {
      const a = box(all); zoom = clamp(Math.max((a.r - a.l) / 2 / (base * aspect * mx), (a.t - a.b) / (base * (top + bot))), 1, N.max * mag); const w = base * aspect * mx * zoom, up1 = base * top * zoom, dn = base * bot * zoom;
      const push = (B) => { let dx = B.r > w ? B.r - w : 0, dy = B.t > up1 ? B.t - up1 : 0; if (B.l < -w + dx) dx = B.l + w; if (B.b < -dn + dy) dy = B.b + dn; x += dx * a.z * 0.95; lift += dy * a.z; }; push(a);
      if (!portrait) { const cam = stand(x, lift, up, low), wide = base * aspect * zoom, high = base * zoom; let dx = 0; for (const p of wish) { const s = seen(cam, p); if (s[1] > high * CORNER[1]) dx = Math.max(dx, (s[0] - wide * CORNER[0]) * s[2]); } x += dx; }
      push(box(must)); }
    return { x: clamp(x, -11, 11), lift: clamp(lift, -3, 4), zoom };
  }
  update(m, dt, o) {
    const [must, wish] = this.points(m), me = m.players[m.me || 0], x0 = o.home ?? me.x * 0.85 + m.ball.x * 0.15, T = this.want = this.solve(must, wish, x0, o);
    // springs without overshoot: the picture starts and stops softly. The lens opens in time and closes slowly
    const go = (v, s, to, time) => { const w = 2 / time, e = Math.exp(-w * dt), d = v - to, q = (s + w * d) * dt; return [to + (d + q) * e, (s - w * q) * e]; };
    [this.x, this.vx] = go(this.x, this.vx, T.x, 0.34); [this.lift, this.vl] = go(this.lift, this.vl, T.lift, 0.42); [this.zoom, this.vz] = go(this.zoom, this.vz, T.zoom, T.zoom > this.zoom ? 0.34 : 2.2);
    // a sudden sprint or dive: your kid is brought back at once, before the springs would
    const up = o.portrait ? 1 : 0, N = o.portrait ? NEAR.port : NEAR.land, w = 1 / (o.mag || 1) * (o.portrait ? N.half / o.aspect : Math.max(7.2 / 24 / o.aspect, N.half)) * o.aspect * this.zoom * 0.96, q = must.map((p) => seen(stand(this.x, this.lift, up, o.low), p)), r = Math.max(...q.map((v) => v[0])), l = Math.min(...q.map((v) => v[0])), out = r > w ? r - w : l < -w ? l + w : 0;
    this.x += out * q[0][2] * (1 - Math.exp(-14 * dt));
    return this;
  }
  /** No way there: a new match begins. */
  jump(m, o) { const [must, wish] = this.points(m); Object.assign(this, this.solve(must, wish, o.home ?? m.players[m.me || 0].x, o)); this.vx = this.vl = this.vz = 0; }
}
