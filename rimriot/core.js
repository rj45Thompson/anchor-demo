// Rim Riot rules and ball physics, no DOM and no three.js, so node can test them. Ball physics from the arcade's Hoops machine (arcade/play3d/hoops).
export const RIM = { x: 0, y: 2.268, z: -0.276 }, RR = 0.24, TUBE = 0.022, BR = 0.105, BOARD = { z: -0.585, hw: 0.58 }, G = 9.8, START = { x: 0, y: 1.35, z: 1.55 };
export function launch(p, a) {
  p = Math.max(0.1, Math.min(1.4, p)); if (Math.abs(p - 0.9) < 0.05) p = 0.9 + (p - 0.9) * 0.25;   // a near-perfect throw is helped home
  a = Math.max(-1, Math.min(1, a)); if (Math.abs(a) < 0.08) a *= 0.3;
  const v = 5.39 * (0.6 + 0.55 * p), th = 58 * Math.PI / 180;
  return { x: START.x, y: START.y, z: START.z, vx: a * 1.5, vy: v * Math.sin(th), vz: -v * Math.cos(th), t: 0, scored: false, rim: false, spin: 0 };
}
export function step(b, dt, on = {}) {
  b.t += dt; b.vy -= G * dt;
  const y0 = b.y; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  if (b.z < BOARD.z + BR && b.vz < 0 && b.y > 0.3 && Math.abs(b.x) < BOARD.hw) { b.z = BOARD.z + BR; b.vz *= -0.52; b.vx *= 0.85; b.board = true; on.board?.(b); }
  const dx = b.x - RIM.x, dz = b.z - RIM.z, h = Math.hypot(dx, dz);
  if (h > 1e-6) {
    const cx = RIM.x + dx / h * RR, cz = RIM.z + dz / h * RR;
    let nx = b.x - cx, ny = b.y - RIM.y, nz = b.z - cz; const d = Math.hypot(nx, ny, nz);
    if (d < BR + TUBE && d > 1e-6) {
      nx /= d; ny /= d; nz /= d; b.x = cx + nx * (BR + TUBE); b.y = RIM.y + ny * (BR + TUBE); b.z = cz + nz * (BR + TUBE);
      const vn = b.vx * nx + b.vy * ny + b.vz * nz;
      if (vn < 0) { b.vx -= 1.5 * vn * nx; b.vy -= 1.5 * vn * ny; b.vz -= 1.5 * vn * nz; }
      b.vx *= 0.9; b.vy *= 0.9; b.vz *= 0.9; b.rim = true; if (vn < -0.6) on.rim?.(b);
    }
  }
  if (!b.scored && y0 >= RIM.y && b.y < RIM.y && h < RR - BR * 0.45) { b.scored = true; on.basket?.(b); }
  if (b.scored && b.y < RIM.y && b.y > RIM.y - 0.35) { b.vx *= 0.9; b.vz *= 0.9; b.vy *= 0.985; }   // the net takes the pace off
  return b.t < 3.4 && b.y > -0.5;
}
export const BALLS = 5, PAY_STREAK = 3, PAY_SMALL = 1, PAY_PERFECT = 3;
export const payout = (best) => (best >= BALLS ? PAY_PERFECT : best >= PAY_STREAK ? PAY_SMALL : 0);
// Same round as the lobby's HOOPS machine (arcade/hoops.js): 5 balls, a clean swish scores 3, any other make 2, a streak of 3 pays a token back, all 5 pays 3.
export class Lane {
  constructor() { this.left = BALLS; this.score = 0; this.streak = 0; this.best = 0; this.over = false; this.cool = 0; this.balls = []; this.msg = null; this.made = 0; this.paid = 0; this.row = []; }
  get started() { return this.left < BALLS; }
  shoot(p, a) {
    if (this.over || this.cool > 0 || this.left <= 0) return null;
    this.left--; this.cool = 0.55;
    const b = launch(p, a); b.idx = this.row.push(null) - 1; this.balls.push(b); return b;
  }
  // The streak follows the order of the throws, not the order in which balls come down: a ball still in the air holds back the ones thrown after it.
  settle(b, made) {
    if (this.row[b.idx] !== null) return; this.row[b.idx] = made; this.streak = 0;
    for (const m of this.row) { if (m === null) break; this.streak = m ? this.streak + 1 : 0; this.best = Math.max(this.best, this.streak); }
  }
  update(dt, on = {}) {
    this.cool = Math.max(0, this.cool - dt);
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i]; let alive = true;
      for (let k = 0; k < 4 && alive; k++) alive = step(b, dt / 4, { ...on, basket: (q) => { this.settle(q, true); this.made++; this.score += q.rim ? 2 : 3; this.msg = this.best >= BALLS ? 'PERFECT!' : this.streak >= 3 ? this.streak + ' IN A ROW' : q.rim ? 'IN!' : 'SWISH!'; on.basket?.(q, this); } });
      if (!b.scored && (!alive || b.vy < 0 && b.y < RIM.y - BR - TUBE - 0.01)) this.settle(b, false);   // fallen past the rim: a miss for good
      if (!alive) { this.balls.splice(i, 1); on.gone?.(b, this); }
    }
    if (!this.over && this.left === 0 && !this.balls.length) { this.over = true; this.paid = payout(this.best); }
  }
}
/** The throw detector: feed it one hand's height (picture y), its x and the player's shoulder x, every camera frame. Calls back with (power, aim) when a push-up throw is released. */
export class Thrower {
  constructor() { this.py = null; this.act = false; this.peak = 0; this.sy = 0; this.t = 0; this.cool = 0; }
  feed(y, x, shoulderX, span, dt) {
    if (this.py == null || dt <= 0) { this.py = y; return null; }
    const v = (this.py - y) / dt / span;            // upward speed, in shoulder-widths per second
    this.py = y; this.cool = Math.max(0, this.cool - dt);
    if (!this.act) { if (v > 1.8 && this.cool === 0) { this.act = true; this.peak = v; this.sy = y + v * dt * span; this.t = 0; } return null; }
    this.t += dt; this.peak = Math.max(this.peak, v);
    if (v < 0.4 * this.peak || this.t > 0.6) {
      this.act = false; this.cool = 0.5;
      if (this.peak > 2.2 && (this.sy - y) > 0.3 * span) return { p: this.peak / 5.5, a: Math.max(-1, Math.min(1, (x - shoulderX) / (1.6 * span))) };
    }
    return null;
  }
}
