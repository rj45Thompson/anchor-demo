// Help in somebody's first match (seat 0, one person against the computer). The rules, the ball and the other three kids know nothing of it: it only turns what the person pressed into what they meant.
//   const E = new Ease(); step(m, [E.help(m, input)])
// 1. The ball comes to you and falls on your side: your kid runs to the ring, your stick bends the way. 2. You pressed HIT too early: the press waits until the ball is in reach, so it is no swing at the air.
// 3. Nobody pressed at all: at the last moment the kid keeps the ball up by itself. That stops first (after LEARN own hits).
import { whenAt, claimant, canReach } from './core.js';
export const RUN = 0.9, WAIT = 1.1;   // how much of the way is the kid's own; how early a press may be (seconds)
export const LEARN = 6, DONE = 14;   // own hits until the kid stops playing the ball alone; until all help has begun to fade
export class Ease {
  constructor() { this.kept = false; this.on = 1; this.own = 0; this.auto = 0; }
  help(m, inp) {
    this.on = Math.max(0, Math.min(1, 1 - (this.own - DONE) / 8)); if (!this.on) return inp; const p = m.players[0], b = m.ball;
    if (m.phase === 'serve') {   // your toss is up: a press on its way up waits for the drop
      if (m.server !== 0 || !b.tossed) { this.kept = false; return inp; } const drop = b.vy < 0 && b.y < 2.75; if (inp.a && !drop) this.kept = true; else if (this.kept && drop) { this.kept = false; return { ...inp, a: true }; }
      return inp.a && !drop ? { ...inp, a: false } : inp; }
    if (m.phase !== 'rally' || claimant(m, p.team) !== 0) { this.kept = false; return inp.a && canReach(p, b, 1.15) < 0 ? { ...inp, a: false } : inp; }
    const land = whenAt(b, 1.2), low = whenAt(b, 0.5), out = { ...inp }; if (!land || !low) return inp;
    const dx = land.x - p.x, dz = land.z - p.z, d = Math.hypot(dx, dz), k = RUN * this.on, go = d > 0.12 ? Math.min(1, d / 0.5) / d : 0; out.mx = inp.mx * (1 - k) + dx * go * k; out.mz = inp.mz * (1 - k) + dz * go * k;
    const near = canReach(p, b) >= 0 && b.vy < 2 && b.y < 2.6;
    if (inp.a && !near && p.y === 0 && low.t < WAIT) { this.kept = true; out.a = false; } else if (this.kept && near) { this.kept = false; out.a = true; this.own++; } else if (inp.a && near) this.own++; else if (near && this.own < LEARN && b.vy < 0 && b.y < 1.7) { out.a = true; this.auto++; }
    if (inp.b && m.touches < 2 && m.poss === p.team && low.t < WAIT) out.b = false;
    return out;
  }
}
