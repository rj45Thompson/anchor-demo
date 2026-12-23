// the 3-2-1-GO count-in shared by the camera games: a big number per play cell, a beep per step, and `on` so a game holds its clock and throws until it is over
import { beep } from '../audio/arcade/api.js';
export class CountIn {
  constructor(skip) { this.t = 0; this.skip = !!skip; }
  start(d = 2.4) { this.t = this.skip ? 0 : d; }
  get on() { return this.t > 0; }
  tick(dt) { if (this.t <= 0) return false; const was = Math.ceil(this.t); this.t -= dt; if (this.t <= 0) beep(880, 0.25, 'square', 0.06); else if (Math.ceil(this.t) !== was) beep(520, 0.1, 'square', 0.05); return true; }
  draw(g, cells) {
    if (this.t <= 0) return; const fr = this.t % 1, txt = this.t > 0.4 ? `${Math.ceil(this.t)}` : 'GO!';
    for (const c of cells) { g.save(); g.textAlign = 'center'; g.globalAlpha = Math.min(1, fr * 3 + 0.3); g.font = `700 ${Math.round(Math.min(c.w, c.h) * (0.3 + 0.12 * fr))}px Impact,sans-serif`; g.lineWidth = 10; g.strokeStyle = '#14100c'; g.fillStyle = '#fff2a0'; g.strokeText(txt, c.x + c.w / 2, c.y + c.h * 0.45); g.fillText(txt, c.x + c.w / 2, c.y + c.h * 0.45); g.restore(); }
  }
}
