// Suds & Thunder: loose voxels, no DOM and no three.js. They fly, bounce, and come to rest on the pavement or on each other.
import {DEPTH} from './core.js';

const CELL = 0.12;
const GRAV = 20;

export class Debris {
  constructor(cap, rnd = Math.random) {
    this.cap = cap; this.rnd = rnd; this.next = 0; this.count = 0;
    this.p = new Float32Array(cap * 3); this.v = new Float32Array(cap * 3);
    this.size = new Float32Array(cap); this.color = new Uint32Array(cap);
    this.state = new Uint8Array(cap);   // 0 empty, 1 flying, 2 at rest
    this.pile = new Map();              // height of what has settled, per cell of pavement
  }
  clear() { this.state.fill(0); this.pile.clear(); this.next = 0; this.count = 0; }
  key(x, z) { return Math.floor(x / CELL) * 4096 + Math.floor(z / CELL); }
  // one cube off a fighter: where it was, how big, what colour, and the way the blow was going
  add(x, y, z, size, color, dir, force) {
    const i = this.next; this.next = (i + 1) % this.cap;   // full: the oldest cube makes room
    if (this.state[i] === 0) this.count++;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
    const r = this.rnd;
    this.v[i * 3] = dir * force * (0.35 + r() * 0.9) + (r() - 0.5) * 1.6;
    this.v[i * 3 + 1] = 1.6 + r() * (1.6 + force * 0.5);
    this.v[i * 3 + 2] = (r() - 0.5) * 2.6;
    this.size[i] = size; this.color[i] = color; this.state[i] = 1;
    return i;
  }
  step(dt) {
    const {p, v} = this;
    let moved = false;
    for (let i = 0; i < this.cap; i++) {
      if (this.state[i] !== 1) continue;
      moved = true;
      const a = i * 3, half = this.size[i] / 2;
      v[a + 1] -= GRAV * dt;
      p[a] += v[a] * dt; p[a + 1] += v[a + 1] * dt; p[a + 2] += v[a + 2] * dt;
      if (p[a + 2] < -0.3) { p[a + 2] = -0.3; v[a + 2] = Math.abs(v[a + 2]) * 0.3; }   // the shop fronts
      if (p[a + 2] > DEPTH + 0.5) { p[a + 2] = DEPTH + 0.5; v[a + 2] = -Math.abs(v[a + 2]) * 0.3; }
      const k = this.key(p[a], p[a + 2]), floor = (this.pile.get(k) || 0) + half;
      if (p[a + 1] > floor || v[a + 1] > 0) continue;
      p[a + 1] = floor;
      if (v[a + 1] < -2.2) { v[a + 1] = -v[a + 1] * 0.32; v[a] *= 0.55; v[a + 2] *= 0.55; }
      else {
        this.state[i] = 2; v[a] = v[a + 1] = v[a + 2] = 0;
        this.pile.set(k, Math.min(0.42, floor - half + this.size[i] * 0.8));   // ankle deep at most
      }
    }
    return moved;
  }
}
