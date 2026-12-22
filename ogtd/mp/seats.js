// Hands for the seats that sit at this screen: the keyboard (and mouse and touch, in coop.js) is one seat, each gamepad is another.
// Phones are the third kind (mp/phones.js). All three speak the same standard button numbers, so a Pilot cannot tell them apart.
import { BTN } from './pilot.js';

// Keyboard: the arrows or WASD move, the rest are the buttons. Shown on the how-to page, so keep them in step with HOW_KEYS.
export const KEYMAP = { enter: BTN.A, f: BTN.A, r: BTN.B, e: BTN.X, x: BTN.Y, delete: BTN.Y, t: BTN.LB, n: BTN.RB, escape: BTN.START, p: BTN.START };
export const MOVEKEYS = { arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1] };
export const HOW_KEYS = 'Arrows or WASD move your square. Enter builds or upgrades, R picks another, E elements, X sells, T aims, N calls the next wave, Esc pauses.';

export class Keys {
  constructor(target) {
    this.held = new Set(); this.presses = [];
    target.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k in MOVEKEYS) { e.preventDefault(); this.held.add(k); this.used = true; }
      else if (k in KEYMAP) { e.preventDefault(); if (!e.repeat) { this.presses.push(KEYMAP[k]); this.used = true; } }
    });
    target.addEventListener('keyup', (e) => this.held.delete(e.key.toLowerCase()));
    target.addEventListener('blur', () => this.held.clear());
  }
  axes() { let x = 0, y = 0; for (const k of this.held) { x += MOVEKEYS[k][0]; y += MOVEKEYS[k][1]; } return [Math.sign(x), Math.sign(y)]; }
  poll() { return this.presses.splice(0); }
}

// Gamepads: edge-detect the buttons on every pad the browser shows. `pads` is navigator.getGamepads() (or a fake, in tests).
export class Pads {
  constructor(read = () => (navigator.getGamepads ? navigator.getGamepads() : [])) { this.read = read; this.was = new Map(); }
  list() { return [...this.read()].filter((p) => p && p.connected !== false); }
  // -> [[padIndex, button], ...] for buttons that went down since the last call
  poll() {
    const out = [];
    for (const p of this.list()) {
      const was = this.was.get(p.index) || [];
      const now = p.buttons.map((b) => !!(b && (b.pressed || b.value > 0.6)));
      now.forEach((d, i) => { if (d && !was[i] && i <= 9) out.push([p.index, i]); });
      this.was.set(p.index, now);
    }
    return out;
  }
  axes(index) {
    const p = this.list().find((q) => q.index === index);
    if (!p) return [0, 0];
    const b = (i) => !!(p.buttons[i] && p.buttons[i].pressed);
    const dx = (b(15) ? 1 : 0) - (b(14) ? 1 : 0), dy = (b(13) ? 1 : 0) - (b(12) ? 1 : 0);
    return dx || dy ? [dx, dy] : [p.axes[0] || 0, p.axes[1] || 0];
  }
}
