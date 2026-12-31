// core/first/first.js: the first minute of a game: shows ONE gesture, gives a new player more time, and comes back with help when somebody keeps failing. Plain ES module, no imports, no game words.
// It changes no rule: it says when to show the hand (`show`), how fast the game's clock should run (`slow()`), and which reason to put into words (`why`). The game draws and decides.
//
//   const first = new First({ key: 'mygame' }), hand = new Hand();
//   first.start();                                  // a round begins
//   first.touch(); first.win(); first.miss('late'); // what the player does
//   first.tick(dt); rules(dt * first.slow(near));   // near: true while the chance is there now
//   hand.show(first.show ? { kind: 'tap', at: [x, y] } : null, dt);
export class First {
  /** key: remembers per game that this person can play (then the hand is only shown after trouble). store: something like localStorage, or null. idle: seconds without a touch before the hand (again).
   *  misses: failures in a row before help. wins: successes until it counts as learned. pace: the clock before the first success. budget: real seconds of slow clock in a round, so nobody stretches a round with it. */
  constructor({ key = '', store = safe(), idle = 4, misses = 3, wins = 1, pace = 0.5, budget = 9 } = {}) {
    Object.assign(this, { key: key && 'first.' + key, store, idleMax: idle, missMax: misses, need: wins, pace, budgetMax: budget });
    this.known = false; try { this.known = !!(this.key && store && store.getItem(this.key)); } catch { /* storage is closed: everybody is new */ }
    this.start();
  }
  /** A round begins. */
  start() { this.t = this.idle = this.missed = this.won = this.spent = 0; this.touched = false; this.reasons = new Map(); this.k = 1; this.done = this.known; return this; }
  touch() { this.touched = true; this.idle = 0; }
  win() { this.won++; this.missed = 0; this.reasons.clear(); if (this.won >= this.need && !this.done) { this.done = this.known = true; try { if (this.key && this.store) this.store.setItem(this.key, '1'); } catch { /* not remembered: shown again next time */ } } }
  miss(why = '') { this.missed++; if (why) this.reasons.set(why, (this.reasons.get(why) || 0) + 1); }
  /** In trouble: nothing worked several times in a row. Also for people who can play. */
  get trouble() { return this.missed >= this.missMax; }
  /** Show the gesture now? A new player sees it from the start and until it has worked; while they are busy trying it steps aside. */
  get show() { return this.trouble || (!this.done && (!this.touched || this.idle > this.idleMax)); }
  /** The reason that came up misses times or more since the last success ('' if none): one short order can say it. */
  get why() { let w = '', n = this.missMax - 1; for (const [k, v] of this.reasons) if (v > n) { w = k; n = v; } return w; }
  /** How fast the game's clock should run (pace..1). near: the chance is there now. Only before the first success, only while the budget lasts; it goes in and out smoothly. */
  slow(near = true) { this.near = near; return this.k; }
  tick(dt) {
    this.t += dt; this.idle += dt; const on = this.near && !this.done && this.won === 0 && this.spent < this.budgetMax; if (on) this.spent += dt;
    this.k += ((on ? this.pace : 1) - this.k) * (1 - Math.exp(-dt * 9)); if (this.k > 0.995) this.k = 1; this.near = false; return this;
  }
}
function safe() { try { return globalThis.localStorage || null; } catch { return null; } }

const ease = (k) => k * k * (3 - 2 * k), clamp = (v) => Math.max(0, Math.min(1, v));
/** Where a finger is at a time t of its little film. kind: 'tap' (down and up), 'hold' (stays down), 'drag' (down, at the place you give each frame), 'stroke' (along `path`), 'two' (two fingers held side by side, `apart` px).
 *  Returns { x, y, down: 0..1 how far it is pressed, alpha, ring: 0..1 or -1 }. Pure, so a test can play it. */
export function gestureAt({ kind = 'tap', at = [0, 0], path = null, period = kind === 'stroke' ? 1.5 : kind === 'tap' ? 0.9 : 1.8 }, t) {
  const u = (t % period) / period, fade = clamp(Math.min(u / 0.12, (1 - u) / 0.12));
  if (kind === 'stroke' && path && path.length > 1) {
    const L = [0]; for (let i = 1; i < path.length; i++) L.push(L[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    const s = ease(clamp((u - 0.18) / 0.56)) * L.at(-1); let i = 1; while (i < path.length - 1 && L[i] < s) i++; const f = clamp((s - L[i - 1]) / (L[i] - L[i - 1] || 1)), a = path[i - 1], b = path[i];
    return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, down: clamp((u - 0.06) / 0.1), alpha: fade, ring: u < 0.3 ? clamp((u - 0.12) / 0.18) : -1 };
  }
  if (kind === 'drag') return { x: at[0], y: at[1], down: 1, alpha: clamp(t / 0.12), ring: -1 };
  const press = kind === 'tap' ? clamp(1 - Math.abs(u - 0.4) / 0.22) : clamp((u - 0.12) / 0.14);
  return { x: at[0], y: at[1], down: ease(press), alpha: kind === 'tap' ? 1 : fade, ring: u > 0.36 && u < 0.8 ? (u - 0.36) / 0.44 : -1 };
}

const SIDES = { below: [0, 1, 0], above: [0, -1, 180], left: [-1, 0, 90], right: [1, 0, -90] };
/** The hand itself: one or two small pictures over the page. They take no touches, move by transform only, and are not there until needed. */
export class Hand {
  constructor({ size = 58, z = 2147480000, art = new URL('./finger.svg', import.meta.url).href, ringArt = new URL('./ring.svg', import.meta.url).href } = {}) { Object.assign(this, { size, z, art, ringArt }); this.t = 0; this.last = ''; this.el = null; }
  make() {
    const img = (src, w, h) => { const i = document.createElement('img'); i.src = src; i.alt = ''; i.className = 'firstHand'; i.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px;z-index:${this.z};pointer-events:none;visibility:hidden;will-change:transform`; document.body.appendChild(i); return i; };
    const s = this.size; this.el = [0, 1].map(() => ({ ring: img(this.ringArt, s, s), hand: img(this.art, s, s * 1.25) }));
  }
  /** what: { kind, at | path, apart, from } or null for nothing. Page pixels; the finger's TIP is at the place. from: the side the hand lies on ('below', 'above', 'left', 'right'), so it never covers what the player has to read next. */
  show(what, dt = 0.016) {
    if (!what) { if (this.last) { this.last = ''; for (const e of this.el) e.hand.style.visibility = e.ring.style.visibility = 'hidden'; } return; }
    if (!this.el) this.make(); if (this.last !== what.kind) { this.last = what.kind; this.t = 0; } this.t += dt; const g = gestureAt(what, this.t), s = this.size, two = what.kind === 'two', d = (what.apart || s * 1.5) / 2;
    // at the bottom edge the hand would hang out of the picture: there it comes from above
    this.el.forEach((e, i) => { const on = i === 0 || two, x = g.x + (two ? (i ? d : -d) : 0); if (!on) { e.hand.style.visibility = e.ring.style.visibility = 'hidden'; return; }
      const side = SIDES[what.from], over = !side && g.y > innerHeight - s ? -1 : 1, back = (1 - g.down) * s * 0.3, dx = side ? side[0] * back : 0, up = side ? side[1] * back : over * back, k = 1.08 - 0.12 * g.down, m = two && i === 0 ? -1 : 1; e.hand.style.visibility = 'visible'; e.hand.style.opacity = g.alpha; e.hand.style.transformOrigin = '44% 4%'; e.hand.style.transform = `translate(${(x - s * 0.44 + dx).toFixed(1)}px,${(g.y - s * 0.05 + up).toFixed(1)}px) scale(${(k * m).toFixed(3)},${(k * over).toFixed(3)}) rotate(${((side ? side[2] : 0) - 14 + 6 * g.down).toFixed(1)}deg)`;
      e.ring.style.visibility = g.ring < 0 ? 'hidden' : 'visible'; if (g.ring >= 0) { e.ring.style.opacity = (1 - g.ring) * g.alpha; e.ring.style.transform = `translate(${(x - s / 2).toFixed(1)}px,${(g.y - s / 2).toFixed(1)}px) scale(${(0.5 + g.ring * 0.9).toFixed(3)})`; } });
  }
  remove() { if (this.el) for (const e of this.el) { e.hand.remove(); e.ring.remove(); } this.el = null; this.last = ''; }
}
