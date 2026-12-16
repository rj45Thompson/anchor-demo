// SEVERANCE PACKAGE rules: no DOM, no canvas. The same code runs in the page and in tests/rules.test.mjs.
// World units: the screen is 1000 units tall and 1000 * aspect wide. Time in seconds.

export const H = 1000;
export const GRAV = 1500;
export const MAX_STRIKES = 3;

// hit ellipse of a standard body, in sprite pixels (sprites are 300 x 420)
export const SPRITE_W = 300, SPRITE_H = 420;
export const HIT = { cx: 150, cy: 215, rx: 102, ry: 196 };

export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- geometry ----

// Keep the part of a convex polygon where a*x + b*y + c >= 0.
export function clipPoly(poly, a, b, c) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const dp = a * p[0] + b * p[1] + c, dq = a * q[0] + b * q[1] + c;
    if (dp >= 0) out.push(p);
    if ((dp >= 0) !== (dq >= 0)) {
      const t = dp / (dp - dq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

export function polyArea(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    s += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(s) / 2;
}

export function centroid(poly) {
  let x = 0, y = 0, s = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const k = p[0] * q[1] - q[0] * p[1];
    x += (p[0] + q[0]) * k; y += (p[1] + q[1]) * k; s += k;
  }
  if (Math.abs(s) < 1e-9) return [poly[0][0], poly[0][1]];
  return [x / (3 * s), y / (3 * s)];
}

// Does the segment p->q touch the ellipse of entity e? Returns null, or the cut line in sprite pixels: a point and a direction.
export function hitTest(e, px, py, qx, qy, grow = 1) {
  const s = e.scale, co = Math.cos(-e.rot), si = Math.sin(-e.rot);
  const loc = (x, y) => {
    const dx = x - e.x, dy = y - e.y;
    return [(dx * co - dy * si) / s + HIT.cx, (dx * si + dy * co) / s + HIT.cy];
  };
  const [ax, ay] = loc(px, py), [bx, by] = loc(qx, qy);
  const rx = HIT.rx * grow, ry = HIT.ry * grow;
  const ux = (ax - HIT.cx) / rx, uy = (ay - HIT.cy) / ry;
  const vx = (bx - HIT.cx) / rx, vy = (by - HIT.cy) / ry;
  const dx = vx - ux, dy = vy - uy;
  const L2 = dx * dx + dy * dy;
  let t = L2 > 1e-12 ? -(ux * dx + uy * dy) / L2 : 0;
  t = Math.max(0, Math.min(1, t));
  const nx = ux + dx * t, ny = uy + dy * t;
  if (nx * nx + ny * ny > 1) return null;
  let ldx = bx - ax, ldy = by - ay;
  const len = Math.hypot(ldx, ldy);
  if (len < 1e-6) { ldx = 1; ldy = 0; } else { ldx /= len; ldy /= len; }
  // the cut runs along the swing, pulled toward the middle so neither piece is a sliver
  let mx = ax + (bx - ax) * t, my = ay + (by - ay) * t;
  const off = (mx - HIT.cx) * -ldy + (my - HIT.cy) * ldx;
  const lim = 0.55 * Math.hypot(HIT.rx * ldy, HIT.ry * ldx);
  if (Math.abs(off) > lim) {
    const fix = off - Math.sign(off) * lim;
    mx -= -ldy * fix; my -= ldx * fix;
  }
  return { x: mx, y: my, dx: ldx, dy: ldy };
}

// The part of segment a->b inside a convex polygon, as [t0, t1] along the segment, or null.
export function segInPoly(poly, ax, ay, bx, by) {
  let t0 = 0, t1 = 1, area = 0;
  for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; area += p[0] * q[1] - q[0] * p[1]; }
  const s = area < 0 ? -1 : 1;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const nx = -(q[1] - p[1]) * s, ny = (q[0] - p[0]) * s;
    const da = nx * (ax - p[0]) + ny * (ay - p[1]), db = nx * (bx - p[0]) + ny * (by - p[1]);
    if (da < 0 && db < 0) return null;
    if (da < 0) t0 = Math.max(t0, da / (da - db));
    else if (db < 0) t1 = Math.min(t1, da / (da - db));
    if (t0 > t1) return null;
  }
  return [t0, t1];
}

// ---- the cast, as rules see it (looks and jokes are in cast.js) ----

export const KINDS = {
  steve:   { salary: 185e3 },
  micro:   { salary: 140e3, splitsInto: 'mini' },
  mini:    { salary: 12e3, scale: 0.55, noMiss: true },
  karl:    { salary: 96e3, hp: 2 },
  rebecca: { salary: 88e3, zig: true },
  brad:    { salary: 410e3, fast: true, scale: 0.9 },
  pam:     { salary: 77e3, scale: 1.08 },
  chad:    { salary: 300e3, spin: true },
  intern:  { salary: 0, innocent: true, scale: 0.88 },
  dog:     { salary: 0, innocent: true, scale: 0.8 },
  vibes:   { salary: 1.2e6, boss: true, hp: 9, scale: 1.55, throwEvery: 2.6, fan: 1, minions: ['steve', 'pam'] },
  consult: { salary: 2.4e6, boss: true, hp: 14, scale: 1.6, throwEvery: 2.3, fan: 1, shield: 'intern', minions: ['micro', 'rebecca'] },
  cfo:     { salary: 6.8e6, boss: true, hp: 19, scale: 1.7, throwEvery: 2.5, fan: 3, minions: ['brad', 'karl', 'intern'] },
  ceo:     { salary: 48e6, boss: true, hp: 28, scale: 1.85, throwEvery: 2.1, fan: 2, shield: 'dog', minions: ['chad', 'steve', 'brad'] },
};

export const QUARTERS = [
  { n: 25, pool: ['steve', 'steve', 'pam', 'rebecca', 'karl'], innocent: 0.10, wave: [1, 3], gap: 1.55, staplers: 7.5, boss: 'vibes' },
  { n: 32, pool: ['steve', 'pam', 'rebecca', 'karl', 'micro', 'brad'], innocent: 0.14, wave: [1, 4], gap: 1.45, staplers: 5.5, boss: 'consult' },
  { n: 40, pool: ['steve', 'rebecca', 'karl', 'micro', 'brad', 'chad'], innocent: 0.17, wave: [2, 5], gap: 1.35, staplers: 4.3, boss: 'cfo' },
  { n: 48, pool: ['pam', 'rebecca', 'karl', 'micro', 'brad', 'chad', 'steve'], innocent: 0.20, wave: [2, 6], gap: 1.25, staplers: 3.4, boss: 'ceo' },
];

export const COMBO_NAMES = [null, null, 'DOUBLE DOWNSIZE', 'MASS LAYOFF', 'RESTRUCTURING', 'HOSTILE TAKEOVER', 'CHAPTER ELEVEN'];
export function comboName(n) { return n < 2 ? null : COMBO_NAMES[Math.min(n, 6)]; }

export function money(v) {
  if (v >= 1e9) return '$' + (v / 1e9).toFixed(1) + 'B';
  if (v >= 1e6) return '$' + (v / 1e6).toFixed(1) + 'M';
  if (v >= 1e3) return '$' + Math.round(v / 1e3) + 'K';
  return '$' + Math.round(v);
}

// How long a stapler takes to reach your face, and how close to the mark your head must still be for it to hit.
export const STAPLER = { time: 1.75, radius: 105 };

const COMBO_WINDOW = 0.38;
const START_Y = H + 260;

export class Game {
  constructor({ seed = 1, aspect = 16 / 9, body = false, features = {} } = {}) {
    this.rand = rng(seed);
    this.body = body;
    this.f = Object.assign({ staplers: true, bosses: true, innocents: true }, features);
    this.resize(aspect);
    this.t = 0;
    this.ents = [];
    this.staplers = [];
    this.nextId = 1;
    this.head = { x: this.W / 2, y: H * 0.8, ok: false };
    this.strikes = 0;
    this.saved = 0;
    this.kills = {};
    this.killCount = 0;
    this.dodges = 0;
    this.bestCombo = 0;
    this.combo = { n: 0, t: 0, x: 0, y: 0, value: 0 };
    this.year = 1;
    this.over = false;
    this.paused = false;
    this.events = [];
    this.touching = new Map();   // blade id -> Set of entity ids it is inside, so one pass through is one cut
    this.startQuarter(0);
  }

  resize(aspect) {
    this.aspect = aspect;
    this.W = H * aspect;
    // characters shrink on a narrow screen so a wave still fits
    this.base = Math.max(0.5, Math.min(0.72, this.W / 900));
  }

  startQuarter(q) {
    this.q = q;
    this.spec = QUARTERS[q];
    this.spawned = 0;
    this.phase = 'intro';
    this.phaseT = 2.2;
    this.waveT = 0.3;
    this.stapleT = this.spec.staplers * 0.9;
    this.bossEnt = null;
    this.events.push({ type: 'quarter', q, year: this.year });
  }

  speed() { return (this.body ? 0.8 : 1) * (1 + 0.12 * (this.year - 1)); }

  make(kind, opt = {}) {
    const k = KINDS[kind], r = this.rand;
    const sp = this.speed();
    const g = GRAV * sp * sp * (k.fast ? 1.25 : 1);
    const span = this.body ? Math.min(this.W * 0.72, 1050) : this.W * 0.72;
    const x = opt.x ?? (this.W - span) / 2 + r() * span;
    const y = opt.y ?? START_Y;
    const apex = opt.apex ?? H * (0.16 + r() * 0.3);
    const vy = opt.vy ?? -Math.sqrt(2 * g * Math.max(60, y - apex));
    const air = -vy / g;
    const tx = this.W / 2 + (r() - 0.5) * span * 0.78;
    const e = {
      id: this.nextId++, kind, k, x, y, g,
      vx: opt.vx ?? (tx - x) / (air * 1.6),
      vy, rot: (r() - 0.5) * 0.6, vr: (r() - 0.5) * (k.spin ? 7 : 2.4),
      scale: this.base * (k.scale || 1),
      hp: k.hp || 1, maxHp: k.hp || 1, cool: 0, age: 0, phase: r() * 6.28,
    };
    if (k.boss) {
      e.hp = e.maxHp = Math.round(k.hp * (1 + 0.35 * (this.year - 1)));
      e.x = this.W / 2; e.y = -500; e.vx = e.vy = 0; e.rot = 0; e.vr = 0;
      e.throwT = k.throwEvery + 0.8; e.minionT = 2.5;
    }
    this.ents.push(e);
    this.events.push({ type: 'spawn', e });
    return e;
  }

  // offset moves the landing mark sideways, delay holds the stapler back a moment: that is how a volley is made
  throwStapler(fromX, fromY, offset = 0, delay = 0) {
    const tx = (this.head.ok ? this.head.x : this.W / 2) + offset, ty = this.head.ok ? this.head.y : H * 0.75;
    const dur = STAPLER.time / this.speed() * (this.body ? 1.05 : 1);
    const s = { id: this.nextId++, x0: fromX, y0: fromY, tx, ty, t: -delay / dur, dur };
    this.staplers.push(s);
    this.events.push({ type: 'throw', s });
    return s;
  }

  strike(reason, x, y) {
    if (this.over) return;
    this.strikes++;
    this.events.push({ type: 'strike', reason, x, y, strikes: this.strikes });
    if (this.strikes >= MAX_STRIKES) {
      this.over = true;
      this.phase = 'over';
      this.flushCombo();
      this.events.push({ type: 'gameover', reason });
    }
  }

  flushCombo() {
    const c = this.combo;
    if (c.n >= 2) {
      const bonus = Math.round(c.value * 0.25 * (c.n - 1));
      this.saved += bonus;
      this.events.push({ type: 'combo', n: c.n, name: comboName(c.n), bonus, x: c.x, y: c.y });
    }
    this.bestCombo = Math.max(this.bestCombo, c.n);
    c.n = 0; c.value = 0; c.t = 0;
  }

  // One blade moved from (px,py) to (qx,qy) fast enough to cut. Returns how many bodies it touched.
  swipe(blade, px, py, qx, qy) { return this.swipeSegs(blade, [[px, py, qx, qy]]); }

  // A blade with length sweeps several segments at once; a body it crosses with any of them is cut once.
  swipeSegs(blade, segs) {
    if (this.over || this.paused) return 0;
    let inside = this.touching.get(blade);
    if (!inside) this.touching.set(blade, (inside = new Set()));
    let n = 0;
    const grow = this.body ? 1.12 : 1;
    for (let i = this.ents.length - 1; i >= 0; i--) {
      const e = this.ents[i];
      if (this.over) break;
      if (!e) continue;
      let hit = null;
      for (const s of segs) if ((hit = hitTest(e, s[0], s[1], s[2], s[3], grow))) break;
      if (!hit) { inside.delete(e.id); continue; }
      if (inside.has(e.id) || e.cool > 0 || e.age < 0.12 || e.y - HIT.ry * e.scale > H) continue;
      inside.add(e.id);
      this.cut(e, hit);
      n++;
    }
    return n;
  }

  // the blade stopped or slowed: it may cut the same body again on its next swing
  rest(blade) { this.touching.delete(blade); }

  cut(e, hit) {
    const k = e.k;
    e.hp--;
    if (e.hp > 0) {
      e.cool = k.boss ? 0.22 : 0.4;
      if (!k.boss) { e.vy = -520 * this.speed(); e.vx *= 0.5; }
      this.events.push({ type: 'wound', e, hit });
      return;
    }
    this.ents.splice(this.ents.indexOf(e), 1);
    this.events.push({ type: 'kill', e, hit });
    if (k.innocent) { this.strike(e.kind, e.x, e.y); return; }
    this.killCount++;
    this.kills[e.kind] = (this.kills[e.kind] || 0) + 1;
    this.saved += k.salary;
    if (!k.boss) {
      const c = this.combo;
      c.n++; c.t = COMBO_WINDOW; c.x = e.x; c.y = e.y; c.value += k.salary;
    }
    if (k.splitsInto) {
      for (let j = -1; j <= 1; j++) {
        this.make(k.splitsInto, { x: e.x + j * 60, y: e.y, vx: j * 270 * this.base + (this.rand() - 0.5) * 80, vy: -(620 + this.rand() * 220) * this.speed() });
      }
    }
    if (k.boss) {
      // whoever he was hiding behind is free to go
      for (const o of this.ents) if (o.orbit) { o.orbit = null; o.g = GRAV; o.vx = 0; o.vy = -300; }
      this.bossEnt = null;
      this.staplers.length = 0;
      this.phase = 'cleared';
      this.phaseT = 4.2;
      if (this.strikes > 0) { this.strikes--; this.events.push({ type: 'forgiven', strikes: this.strikes }); }
      this.events.push({ type: 'bossdown', kind: e.kind, q: this.q });
    }
  }

  nextYear() {
    if (this.phase !== 'yearend') return;
    this.year++;
    this.startQuarter(0);
  }

  wave() {
    const s = this.spec, r = this.rand;
    let n = s.wave[0] + Math.floor(r() * (s.wave[1] - s.wave[0] + 1));
    n = Math.min(n, s.n - this.spawned);
    if (this.W < 700) n = Math.min(n, 4);
    for (let i = 0; i < n; i++) {
      const kind = s.pool[Math.floor(r() * s.pool.length)];
      const e = this.make(kind);
      e.y += i * (40 + r() * 110);
    }
    this.spawned += n;
    if (this.f.innocents && r() < s.innocent * n) this.make(r() < 0.5 ? 'intern' : 'dog');
    this.waveT = s.gap / this.speed() * (0.75 + 0.22 * n);
  }

  step(dt) {
    if (this.paused || this.over) return;
    this.t += dt;
    if (this.combo.n && (this.combo.t -= dt) <= 0) this.flushCombo();
    const sp = this.speed();

    if (this.phase === 'intro') {
      if ((this.phaseT -= dt) <= 0) this.phase = 'waves';
    } else if (this.phase === 'waves') {
      if (this.spawned < this.spec.n) {
        if ((this.waveT -= dt) <= 0) this.wave();
        if (this.f.staplers && this.spawned > 4 && (this.stapleT -= dt) <= 0) {
          this.throwStapler(this.rand() < 0.5 ? -100 : this.W + 100, H * (0.1 + this.rand() * 0.3));
          this.stapleT = this.spec.staplers * (0.8 + this.rand() * 0.5);
        }
      } else if (!this.ents.length && !this.staplers.length) {
        if (this.f.bosses) {
          this.phase = 'boss';
          this.bossEnt = this.make(this.spec.boss);
          this.events.push({ type: 'boss', kind: this.spec.boss });
        } else { this.phase = 'cleared'; this.phaseT = 2; }
      }
    } else if (this.phase === 'cleared') {
      if ((this.phaseT -= dt) <= 0 && !this.ents.length) {
        if (this.q + 1 < QUARTERS.length) this.startQuarter(this.q + 1);
        else {
          this.phase = 'yearend';
          this.events.push({ type: 'year', year: this.year });
        }
      }
    }

    for (let i = this.ents.length - 1; i >= 0; i--) {
      const e = this.ents[i];
      e.age += dt;
      if (e.cool > 0) e.cool -= dt;
      if (e.orbit) {
        // a human shield circles the boss who is hiding behind them
        const b = e.orbit, a = e.age * 1.55 * sp + e.phase, R = 330 * this.base * 1.5;
        e.x = b.x + Math.cos(a) * Math.min(R, this.W * 0.36); e.y = b.y + Math.sin(a) * R * 0.8;
        e.rot = Math.sin(a * 2) * 0.25;
        continue;
      }
      if (e.k.boss) {
        if (e.k.shield && this.f.innocents && e.age > 3.5 && !this.ents.some((o) => o.orbit === e) && (e.shieldT = (e.shieldT ?? 0) - dt) <= 0) {
          const s = this.make(e.k.shield);
          s.orbit = e; s.age = 0; s.x = e.x; s.y = e.y;
          e.shieldT = 6;
          this.events.push({ type: 'shield', e, kind: e.k.shield });
        }
        if (!e.enraged && e.hp <= e.maxHp / 2) { e.enraged = true; this.events.push({ type: 'enrage', e }); }
        const a = e.age * (0.55 + 0.5 * (1 - e.hp / e.maxHp)) * sp;
        const tx = this.W / 2 + Math.sin(a * 1.1 + e.phase) * Math.min(this.W * 0.3, this.body ? 380 : 1e9);
        const ty = H * 0.34 + Math.sin(a * 1.7) * H * 0.14;
        const ease = 1 - Math.exp(-dt * 2.2);
        e.x += (tx - e.x) * ease; e.y += (ty - e.y) * ease;
        e.rot = Math.sin(a * 2.3) * 0.18;
        if ((e.throwT -= dt) <= 0 && e.age > 1.5) {
          const n = this.f.staplers ? (e.k.fan || 1) + (e.enraged ? 1 : 0) : 0;
          // a volley lands in a row, one mark after another, so there is always a way out
          const dir = e.x < this.W / 2 ? 1 : -1;
          for (let j = 0; j < n; j++) this.throwStapler(e.x, e.y, j * dir * 215, j * 0.5);
          e.throwT = (e.k.throwEvery + (n - 1) * 0.55) / sp * (e.enraged ? 0.85 : 1);
        }
        if ((e.minionT -= dt) <= 0 && this.ents.length < 7) {
          const m = e.k.minions[Math.floor(this.rand() * e.k.minions.length)];
          if (!KINDS[m].innocent || this.f.innocents) this.make(m);
          e.minionT = (2.4 + this.rand() * 1.6) / sp;
        }
        continue;
      }
      e.vy += e.g * dt;
      e.x += e.vx * dt;
      if (e.k.zig) e.x += Math.cos(e.age * 5.5 + e.phase) * 330 * this.base * dt;
      e.y += e.vy * dt;
      e.rot += e.vr * dt;
      const margin = 90 * this.base;
      if (e.x < margin && e.vx < 0) e.vx = -e.vx;
      if (e.x > this.W - margin && e.vx > 0) e.vx = -e.vx;
      if (e.vy > 0 && e.y > START_Y) {
        this.ents.splice(i, 1);
        const boss = this.phase === 'boss';
        if (!e.k.innocent && !e.k.noMiss && !boss) this.strike('miss', e.x, H);
        else this.events.push({ type: 'gone', e });
        if (this.over) return;
      }
    }

    for (let i = this.staplers.length - 1; i >= 0; i--) {
      const s = this.staplers[i];
      s.t += dt / s.dur;
      if (s.t >= 1) {
        if (s.gone) continue;
        this.staplers.splice(i, 1);
        const d = Math.hypot(this.head.x - s.tx, this.head.y - s.ty);
        if (this.head.ok && d < STAPLER.radius) this.strike('stapler', s.tx, s.ty);
        else {
          this.dodges++; this.saved += 25e3;
          this.events.push({ type: 'dodge', x: s.tx, y: s.ty });
        }
        if (this.over) return;
      }
    }
  }

  drain() { const e = this.events; this.events = []; return e; }
}
