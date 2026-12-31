// Grab Night: the rules of the claw machine without a page. Metres of the case: x -1..1 (left, right), z -0.98..0.98 (back, front), y up from the floor. Seeded, fixed step, no three.js.
//   const G = new Case({ seed, toys: ['bear', ...], claws: 1 | 2, grip, calm, len }); each step: for (const e of G.step([{ x, z, tap }, ...])) ...; G.toys, G.claws, G.won[who]
//   A hand moves its claw, a tap sends it down; it closes by itself, comes up, and the hand carries the toy to the chute: whoever hurries makes it swing, and what swings too far falls. Over the chute it opens by itself.
import { mulberry32 } from '../kit/rng.js';
export const DT = 1 / 60, BOX = { x: 1, z: 0.98 }, CHUTE = { x: -0.28, z: 0.24, y: 0.34 }, TOP = 1.36, REACH = 0.3, SPEED = 1.7, FALLS = 2.6, LIFTS = 1.5;   // the chute is the front left corner, with a rim as high as y
/** r: how big, w: how heavy (a heavy one swings out sooner), pay: points, act: what it does by itself. */
export const TOYS = {
  bear: { r: 0.21, w: 1, pay: 10 }, duck: { r: 0.17, w: 0.7, pay: 10 }, cat: { r: 0.19, w: 0.9, pay: 20, act: 'flee' }, dino: { r: 0.25, w: 1.55, pay: 30 }, ghost: { r: 0.2, w: 0.6, pay: 30, act: 'fade' },
  robot: { r: 0.21, w: 1.2, pay: 20, act: 'walk' }, rocket: { r: 0.19, w: 1, pay: 30, act: 'jump' }, pizza: { r: 0.2, w: 0.8, pay: 20 }, secret: { r: 0.2, w: 1.3, pay: 50 },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), HOME = [{ x: 0.1, z: 0 }, { x: 0.6, z: 0 }];
export const inChute = (x, z, m = 0) => x < CHUTE.x - m && z > CHUTE.z + m;
/** A ghost can only be held while it is there: 2.4 s there, 1.2 s gone. */
export const there = (q, t, lit = false) => q.act !== 'fade' || lit || (t + q.id * 0.7) % 3.6 < 2.4;
export class Case {
  constructor({ seed = 1, toys = ['bear'], claws = 1, grip = 1, calm = 1, len = 60, watch = false, keep = 0 } = {}) {
    Object.assign(this, { r: mulberry32(seed), t: 0, len, grip, calm, watch, keep, deal: toys, dealt: toys.length, streak: Array(claws).fill(0), over: false, id: 0, toys: [], won: Array(claws).fill(0), got: Array.from({ length: claws }, () => []), out: [] });
    this.claws = Array.from({ length: claws }, (_, i) => ({ who: i, x: HOME[i].x, z: HOME[i].z, vx: 0, vz: 0, y: TOP, sx: 0, sz: 0, ux: 0, uz: 0, state: 'aim', st: 0, held: null, slip: 0, tries: 0 }));
    toys.forEach((k, i) => this.add(k, 0.3 + 0.28 * Math.floor(i / 5))); for (let i = 0; i < 240; i++) this.heap(DT); this.out.length = 0;
  }
  add(kind, y = 1.3) { const k = TOYS[kind]; let x, z, n = 0; do { x = (this.r() * 2 - 1) * (BOX.x - k.r); z = (this.r() * 2 - 1) * (BOX.z - k.r); } while (inChute(x, z, -k.r - 0.02) && ++n < 60); const q = { id: ++this.id, kind, ...k, x, y, z, vx: 0, vy: 0, vz: 0, by: null, turn: this.r() * 6.28, next: 2 + this.r() * 3 }; this.toys.push(q); return q; }
  /** Toys fall, push each other apart and lie still; the rim keeps them out of the chute unless they come from above. */
  heap(dt) {
    const T = this.toys.filter((q) => !q.by); for (const q of T) { q.vy -= 6 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vx *= 0.94; q.vz *= 0.94; }
    for (let n = 0; n < 3; n++) { for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], b = T[j]; let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; const m = (a.r + b.r) * 0.92, d = Math.hypot(dx, dy, dz) || 0.001; if (d >= m) continue; const k = (m - d) / d / 2; dx *= k; dy *= k; dz *= k; a.x -= dx; a.y -= dy; a.z -= dz; b.x += dx; b.y += dy; b.z += dz; if (dy > 0.001 && b.vy < 0) b.vy *= 0.5; if (dy < -0.001 && a.vy < 0) a.vy *= 0.5; }
      for (const q of T) { if (q.y < q.r && !inChute(q.x, q.z)) { q.y = q.r; if (q.vy < 0) q.vy = 0; } q.x = clamp(q.x, -BOX.x + q.r, BOX.x - q.r); q.z = clamp(q.z, -BOX.z + q.r, BOX.z - q.r); if (!q.free && q.y < CHUTE.y + q.r && inChute(q.x, q.z, -q.r)) { const a = CHUTE.x + q.r - q.x, b = q.z - (CHUTE.z - q.r); if (a < b) q.x += a; else q.z -= b; } } }
    for (const q of [...T]) if (q.free && q.y < 0.1) { this.toys.splice(this.toys.indexOf(q), 1); const who = q.from; this.won[who] += q.pay; this.got[who].push(q.kind); this.streak[who]++; this.out.push({ type: 'win', who, q }); }
  }
  /** The night watchman: every nine seconds his torch shines into the case for three; then every toy that moves plays dead. */
  get torch() { return this.watch && this.t > 5 && this.t % 9 < 3; }
  /** What the toys do by themselves: the cat runs from the shadow of a claw, the robot walks, the rocket jumps. */
  acts(dt) {
    if (this.torch) return;
    for (const q of this.toys) { if (q.by || q.free || !q.act) continue; if (q.act === 'flee') { for (const c of this.claws) { const dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz) || 0.01; if (c.state === 'aim' && d < 0.34 && this.t > (q.tired || 0)) { q.vx += dx / d * 3.2 * dt; q.vz += dz / d * 3.2 * dt; q.ran = (q.ran || 0) + dt; if (q.ran > 0.9) { q.ran = 0; q.tired = this.t + 1.8; } } } }
      else if (q.act === 'walk') { q.vx += Math.cos(q.turn) * 0.9 * dt; q.vz += Math.sin(q.turn) * 0.9 * dt; if ((q.next -= dt) < 0) { q.next = 2 + this.r() * 2; q.turn += 1.5 + this.r() * 3; } } else if (q.act === 'jump' && (q.next -= dt) < 0) { q.next = 4 + this.r() * 3; q.vy = 2.6; q.vx = (this.r() - 0.5) * 1.4; q.vz = (this.r() - 0.5) * 1.4; this.out.push({ type: 'jump', q }); } }
  }
  /** The toy a claw at this place would close on, and how well it would sit (0..1). */
  under(c) { let best = null; for (const q of this.toys) { if (q.by || q.free || !there(q, this.t, this.torch)) continue; const d = Math.hypot(q.x - c.x, q.z - c.z), fit = 1 - d / ((q.r + 0.03) * this.grip); if (fit > 0 && (!best || q.y + q.r * 0.6 + fit * 0.3 > best.top)) best = { q, fit, top: q.y + q.r * 0.6 + fit * 0.3 }; } return best; }
  step(hands) {
    if (this.over) return []; const dt = DT; this.t += dt;
    this.claws.forEach((c, i) => { const h = hands[i], move = c.state === 'aim' || c.state === 'carry', px = c.vx, pz = c.vz; c.st += dt;
      if (h && move) { const dx = clamp(h.x, -BOX.x + 0.12, BOX.x - 0.12) - c.x, dz = clamp(h.z, -BOX.z + 0.12, BOX.z - 0.12) - c.z, d = Math.hypot(dx, dz), v = Math.min(SPEED, d * 9), k = d > 1e-4 ? v / d : 0; c.vx += (dx * k - c.vx) * 0.22; c.vz += (dz * k - c.vz) * 0.22; } else { c.vx *= 0.8; c.vz *= 0.8; }
      if (this.claws.length > 1) { const o = this.claws[1 - i], d = c.x + c.vx * dt - o.x; if (Math.abs(d) < 0.26 && Math.sign(c.vx) === -Math.sign(d) && Math.abs(c.z - o.z) < 0.26) c.vx = 0; } c.x += c.vx * dt; c.z += c.vz * dt;
      c.ux += (-26 * c.sx - 1.8 * c.ux - (c.vx - px) / dt * 0.55) * dt; c.uz += (-26 * c.sz - 1.8 * c.uz - (c.vz - pz) / dt * 0.55) * dt; c.sx += c.ux * dt; c.sz += c.uz * dt;   // the claw hangs on a rope
      if (c.state === 'aim') { if (h?.tap && c.st > 0.15) { c.state = 'down'; c.st = 0; c.tries++; this.out.push({ type: 'drop', who: i }); } }
      else if (c.state === 'down') { c.y -= FALLS * dt; const u = this.under(c), floor = inChute(c.x, c.z) ? CHUTE.y + 0.1 : 0.16; if (c.y <= Math.max(floor, u ? u.q.y + u.q.r * 0.35 : 0)) { c.state = 'close'; c.st = 0; c.pick = u; this.out.push({ type: 'close', who: i }); } }
      else if (c.state === 'close') { if (c.st > 0.28) { c.state = 'up'; c.st = 0; const u = c.pick; c.pick = null; if (u && !u.q.by && !u.q.free && Math.hypot(u.q.x - c.x, u.q.z - c.z) < u.q.r + 0.12) { c.held = u.q; c.fit = u.fit; c.slip = 0; u.q.by = c; this.out.push({ type: 'hold', who: i, q: u.q, fit: u.fit }); } else { this.streak[i] = 0; this.out.push({ type: 'miss', who: i }); } } }
      else if (c.state === 'up') { c.y = Math.min(TOP, c.y + LIFTS * dt); if (c.y >= TOP) { c.state = c.held ? 'carry' : 'aim'; c.st = 0; } }
      else if (c.state === 'carry') { const q = c.held; if (!q) { c.state = 'aim'; c.st = 0; } else if (inChute(c.x + c.sx, c.z + c.sz, 0.07)) this.open(c, true); }
      if (c.held) { const q = c.held; q.x = c.x + c.sx; q.z = c.z + c.sz; q.y = c.y - q.r * 0.5; q.vx = q.vy = q.vz = 0; const s = Math.hypot(c.sx, c.sz), hold = this.hold(c); c.slip = clamp(c.slip + (s > hold ? dt / 0.22 : -dt / 0.6), 0, 1); if (c.slip >= 1) this.open(c, false); } });
    this.acts(dt); this.heap(dt); if (this.keep && this.toys.length < this.keep) this.add(this.deal[this.dealt++ % this.deal.length]); if (this.t >= this.len) { this.over = true; this.out.push({ type: 'over' }); } const o = this.out; this.out = []; return o;
  }
  /** How far the claw may swing before what it holds begins to slip. */
  hold(c) { return c.held ? (0.03 + 0.085 * c.fit) / c.held.w * this.calm : 1; }
  open(c, home) { const q = c.held; c.held = null; q.by = null; q.vx = c.vx; q.vz = c.vz; if (home) { q.free = true; q.from = c.who; q.vx = q.vz = 0; q.x = Math.min(q.x, CHUTE.x - q.r * 0.6); q.z = Math.max(q.z, CHUTE.z + q.r * 0.6); } if (!home) this.streak[c.who] = 0; c.state = 'aim'; c.st = 0; this.out.push({ type: home ? 'let' : 'slip', who: c.who, q }); }
}
/** A made-up person: skill 0 clumsy .. 1 perfect. Goes to a toy, waits until it stands well, drops, carries it home as fast as it dares. */
export class Hand {
  constructor(seed, skill = 0.5, who = 0, want = null) { Object.assign(this, { r: mulberry32(seed), k: skill, who, want, goal: null, wait: 0, e: [0, 0], p: null }); }
  hand(G) {
    const c = G.claws[this.who], k = this.k, p = this.p ||= { x: c.x, z: c.z }, go = (x, z, v) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), s = Math.min(d, v * DT); if (d > 1e-5) { p.x += dx / d * s; p.z += dz / d * s; } return d; };
    if (c.state === 'carry') { this.goal = null; go(-0.64, 0.6, 0.6 + 0.8 * (1 - k)); return { ...p }; } if (c.state !== 'aim') return { ...p };
    if (!this.goal || !G.toys.includes(this.goal) || this.goal.by || this.goal.free) { const L = G.toys.filter((q) => !q.by && !q.free && q.y > q.r * 0.8).sort((a, b) => this.worth(b, c) - this.worth(a, c)); this.goal = L[k > 0.7 ? 0 : (this.r() * Math.min(4, L.length)) | 0] || null; this.wait = 0; const a = () => (this.r() + this.r() - 1) * 0.36 * (1 - k); this.e = [a(), a()]; } const q = this.goal; if (!q) return { ...p };
    const tx = clamp(q.x + this.e[0], -0.88, 0.88), tz = clamp(q.z + this.e[1], -0.86, 0.86), d = go(tx, tz, 0.9 + 0.5 * k); this.wait += DT; const near = Math.hypot(c.x - tx, c.z - tz); if (d < 0.03 && near < 0.04 + 0.05 * (1 - k) && this.wait > 0.5 + 0.6 * (1 - k) && (k < 0.5 || there(q, G.t + 0.7))) { this.wait = -1; this.goal = null; return { ...p, tap: true }; } return { ...p };
  }
  worth(q, c) { return (this.want && this.want.includes(q.kind) ? 3 : 0) + q.y - 0.4 * Math.hypot(q.x - c.x, q.z - c.z) - (q.act === 'flee' ? 0.3 : 0); }
}
