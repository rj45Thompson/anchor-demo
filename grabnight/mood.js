// Grab Night: how the one who looks in through the back window feels. Only numbers, no picture (window.js draws it; mood.test.mjs tries it).
//   const m = new Mood(); each frame m.step(dt, events, { torch, wish, rival, x }) ; wish: the toy the friend asked for; rival: 1 when the face belongs to the other claw, null when it likes both.
//   m.face 'watch' | 'happy' | 'joy' | 'ouch' | 'hope'; m.up 0..1 how far the friend stands in the window; m.guard 0..1 the same for the night watchman; m.look -1..1 where the eyes go; m.t seconds since the face changed
export const LONG = { happy: 1.5, joy: 2.3, ouch: 1.5, hope: 0.9 }, RANK = { watch: 0, hope: 1, happy: 2, ouch: 2, joy: 3 };
export class Mood {
  constructor() { Object.assign(this, { face: 'watch', t: 0, up: 1, guard: 0, look: 0, n: 0 }); }
  feel(f) { if (RANK[f] < RANK[this.face]) return; this.face = f; this.t = 0; this.n++; }
  step(dt, events = [], { torch = false, wish = null, rival = 0, x = 0 } = {}) {
    this.t += dt; if (this.face !== 'watch' && this.t > LONG[this.face]) { this.face = 'watch'; this.t = 0; }
    for (const e of events) { const mine = rival === null || (e.who || 0) === rival; if (e.type === 'win') this.feel(mine ? (e.q?.kind === wish || rival ? 'joy' : 'happy') : 'ouch'); else if (e.type === 'slip' || e.type === 'miss') { if (mine) this.feel('ouch'); } else if (e.type === 'hold' && mine && e.q?.kind === wish) this.feel('hope'); }
    // one window for two: the friend goes down while the watchman comes in from the side, and comes up while he leaves; the window is never empty for long
    this.guard = Math.max(0, Math.min(1, this.guard + (torch && this.up < 0.65 ? 4 : -4) * dt)); this.up = Math.max(0, Math.min(1, this.up + (!torch && this.guard < 0.65 ? 3.4 : -5) * dt)); this.look += (Math.max(-1, Math.min(1, x)) - this.look) * Math.min(1, dt * 7); return this;
  }
}
