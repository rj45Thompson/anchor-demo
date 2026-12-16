// What each tower family does beyond "shoot the target" (ABL-01..44). ARCHER and CANNON need nothing.
// Hooks: hold, attack(g,t,target,def), hit(g,t,shot,target,def), kill(g,t,creep,overkill), tick(g,t,def),
//        mult(g,t), range(g,t), interval(g,t), bounty(t), canGround, groundFire(g,t,def).
import { TOWER, TOWER_RADIUS, hurt, splash, inRadius, fire, defaultHit, targetable, makeTower, canPlace } from './sim.js';
import { ELS } from './elements.js';
import { rand } from './rng.js';

export const DEFAULT_MODE = {
  FIRE: 'highest', 'NATURE+EARTH': 'highest', 'EARTH+LIGHT': 'highest', 'WATER+DARK': 'highest',
  'NATURE+DARK': 'lowest', 'WATER+EARTH': 'lowest', 'NATURE+LIGHT': 'lowest', 'FIRE+EARTH+LIGHT': 'lowest',
  'FIRE+WATER+NATURE': 'farthest', 'NATURE+LIGHT+DARK': 'farthest',
};

const tier = (def, a) => a[def.tier - 1];
const SLOW = [0.12, 0.28, 0.52];
// DMG-04: the same source does not stack with itself; the stronger one wins.
function slow(g, c, key, pct, secs) {
  const old = c.slows[key];
  c.slows[key] = { pct: old && old.until > g.t ? Math.max(old.pct, pct) : pct, until: g.t + secs };
}
function amp(g, c, key, pct, secs) {
  const old = c.amps[key];
  c.amps[key] = { pct: old && old.until > g.t ? Math.max(old.pct, pct) : pct, until: g.t + secs };
}
const dot = (g, c, t, def, dps, secs) => c.dots.push({ dps, el: def.el, until: g.t + secs, src: t ? t.id : 0, acc: 0 });
const pulse = (g, x, y, r, el) => g.events.push({ e: 'pulse', x, y, r, el });
function streak(t, target) {
  if (t.s.last === target.id) t.s.n = (t.s.n || 0) + 1; else { t.s.last = target.id; t.s.n = 0; }
  return t.s.n;
}
const idle = (g, t, secs) => t.s.at === undefined || g.t - t.s.at > secs;

// Support towers cast on a friend every 15 s, within 900, and keep attacking.
const SUPPORT_FAMS = ['FIRE+EARTH', 'WATER+NATURE', 'LIGHT+DARK'];
function friends(g, t, ok) {
  const R = 900 + TOWER_RADIUS;
  const list = g.towers.filter((o) => o.id !== t.id && !o.clone && o.busy <= 0 && (o.x - t.x) ** 2 + (o.y - t.y) ** 2 <= R * R && ok(o));
  const pref = list.find((o) => o.id === t.s.pref);
  if (pref) return pref;
  let best = null;
  for (const o of list) if (!SUPPORT_FAMS.includes(TOWER[o.type].fam) && (!best || o.invested > best.invested)) best = o;
  return best;
}
function support(field, pcts) {
  return {
    tick(g, t, def) {
      if (g.t < (t.s.cast || 0)) return;
      const o = friends(g, t, (q) => !(q[field] && q[field].until > g.t + 15 && q[field].pct >= tier(def, pcts)));
      if (!o) { t.s.cast = g.t + 1; return; }
      o[field] = { pct: tier(def, pcts), until: g.t + 60 };
      t.s.cast = g.t + 15;
      g.events.push({ e: 'zap', x0: t.x, y0: t.y, x: o.x, y: o.y, el: def.el });
    },
  };
}
function freeCellNear(g, t) {
  if (g.board.kind === 'maze') return [t.cx, t.cy];
  for (let r = 1; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) === r && !canPlace(g, t.cx + dx, t.cy + dy)) return [t.cx + dx, t.cy + dy];
  }
  return null;
}

export const SPECIALS = {
  FIRE: {
    hold: true,
    attack(g, t, target) { fire(g, t, target, { grow: streak(t, target) * 30 }); },
    hit(g, t, s, target, def) {
      const full = def.splash[0] + s.grow, half = def.splash[1] + s.grow;
      g.events.push({ e: 'splash', x: s.tx, y: s.ty, r: half, el: s.el });
      splash(g, t, s.tx, s.ty, s.dmg, s.el, full, half);
    },
  },
  WATER: {
    hit(g, t, s, target, def) {
      defaultHit(g, t, s, target, def);
      let best = null, bd = 250 * 250;
      for (const c of inRadius(g, s.tx, s.ty, 250)) {
        if (target && c.id === target.id) continue;
        const d = (c.x - s.tx) ** 2 + (c.y - s.ty) ** 2;
        if (d <= bd) { bd = d; best = c; }
      }
      if (best) { g.events.push({ e: 'zap', x0: s.tx, y0: s.ty, x: best.x, y: best.y, el: s.el }); hurt(g, best, s.dmg * 0.25, s.el, t); }
    },
  },
  NATURE: {
    hit(g, t, s, target) {
      if (!target) return;
      const others = inRadius(g, target.x, target.y, 125).filter((c) => c.id !== target.id).length;
      g.events.push({ e: 'hit', id: target.id, x: s.tx, y: s.ty, el: s.el });
      hurt(g, target, Math.floor(s.dmg * (1 + 0.15 * others)), s.el, t);
    },
  },
  EARTH: {
    hit(g, t, s, target, def) {
      for (const c of defaultHit(g, t, s, target, def)) c.stunUntil = Math.max(c.stunUntil, g.t + 0.1);
      g.areas.push({ kind: 'aftershock', x: s.tx, y: s.ty, at: g.t + 1, dmg: s.dmg * 0.5, el: s.el, full: def.splash[0], half: def.splash[1], src: s.src });
    },
  },
  LIGHT: {
    attack(g, t, target, def) { fire(g, t, target, { dmg: def.dmg + streak(t, target) * tier(def, [5, 35, 250, 2500]) }); },
  },
  DARK: {
    kill(g, t, c, overkill) {
      if (!(overkill > 0)) return;
      const near = inRadius(g, c.x, c.y, 500).filter((q) => q.id !== c.id);
      if (!near.length) return;
      const o = near[Math.floor(rand(g) * near.length)];
      g.events.push({ e: 'zap', x0: c.x, y0: c.y, x: o.x, y: o.y, el: 'dark' });
      hurt(g, o, overkill, 'dark', null, { pure: true });
    },
  },
  PRISM: {
    attack(g, t, target, def) {
      const R = (def.range + TOWER_RADIUS) ** 2;
      const near = g.creeps.filter((c) => targetable(c) && (c.x - t.x) ** 2 + (c.y - t.y) ** 2 <= R)
        .sort((a, b) => ((a.x - t.x) ** 2 + (a.y - t.y) ** 2) - ((b.x - t.x) ** 2 + (b.y - t.y) ** 2) || a.id - b.id);
      for (let i = 0; i < 6; i++) fire(g, t, near[i % near.length], { el: ELS[i] });
    },
    hit(g, t, s, target, def) {
      if (['water', 'fire', 'earth'].includes(s.el)) return defaultHit(g, t, s, target, def);
      if (target) hurt(g, target, s.dmg, s.el, t);
    },
  },
  'FIRE+EARTH': support('buffDmg', [0.15, 0.3, 1]),
  'WATER+NATURE': support('buffSpeed', [0.15, 0.3, 1]),
  'LIGHT+DARK': {
    tick(g, t, def) {
      if (t.clone || g.t < (t.s.cast || 0)) return;
      const o = friends(g, t, (q) => !(q.clonedAt !== undefined && g.t < q.clonedAt + 60));
      const cell = o && freeCellNear(g, o);
      if (!cell) { t.s.cast = g.t + 1; return; }
      const k = makeTower(g, o.type, cell[0], cell[1]);
      if (g.board.kind === 'maze') { k.x = o.x + 40; k.y = o.y + 40; }
      Object.assign(k, { clone: true, cloneUntil: g.t + tier(def, [10, 20, 75]), invested: 0, busy: 0 });
      g.towers.push(k);
      o.clonedAt = g.t; t.s.cast = g.t + 15;
      g.events.push({ e: 'zap', x0: t.x, y0: t.y, x: k.x, y: k.y, el: def.el });
    },
  },
  'NATURE+DARK': {
    hit(g, t, s, target) {
      if (!target) return;
      const k = target.max / Math.max(1, target.hp);
      g.events.push({ e: 'hit', id: target.id, x: s.tx, y: s.ty, el: s.el });
      hurt(g, target, s.dmg * k * (1 + k / 10), s.el, t);
    },
  },
  'FIRE+LIGHT': {
    attack(g, t, target, def) {
      let dmg = tier(def, [240, 1200, 6000]), reach = 300, cur = target, px = t.x, py = t.y;
      const done = new Set();
      for (let i = 0; cur && i <= 7; i++) {
        done.add(cur.id);
        const x = cur.x, y = cur.y;
        g.events.push({ e: 'zap', x0: px, y0: py, x, y, el: def.el });
        hurt(g, cur, dmg, def.el, t);
        dmg *= 1.2; px = x; py = y;
        let best = null, bd = reach * reach;
        for (const c of g.creeps) {
          if (!targetable(c) || done.has(c.id)) continue;
          const d = (c.x - x) ** 2 + (c.y - y) ** 2;
          if (d <= bd) { bd = d; best = c; }
        }
        cur = best; reach *= 0.75;
      }
    },
  },
  'FIRE+NATURE': {
    hit(g, t, s, target, def) {
      g.areas.push({ kind: 'burn', on: target ? target.id : 0, x: s.tx, y: s.ty, r: 200, dps: tier(def, [60, 300, 1500]), el: s.el, until: g.t + 5, acc: 0, src: s.src });
      defaultHit(g, t, s, target, def);
    },
  },
  'EARTH+DARK': {
    canGround: true,
    hit(g, t, s, target, def) {
      g.events.push({ e: 'splash', x: s.tx, y: s.ty, r: 200, el: s.el });
      for (const c of inRadius(g, s.tx, s.ty, 200)) hurt(g, c, s.dmg, s.el, t);
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2;
        g.areas.push({ kind: 'boom', x: s.tx + Math.cos(a) * 140, y: s.ty + Math.sin(a) * 140, r: 200, at: g.t + 0.2 + i * 0.07, dmg: tier(def, [50, 250, 1250]), el: s.el, src: s.src });
      }
    },
  },
  'WATER+EARTH': {
    kill(g, t, c) {
      const def = TOWER[t.type];
      g.areas.push({ kind: 'boom', x: c.x, y: c.y, r: 300, at: g.t + 0.05, dmg: tier(def, [700, 3500, 17500]), el: def.el, src: t.id });
    },
  },
  'WATER+LIGHT': {
    hit(g, t, s, target, def) {
      defaultHit(g, t, s, target, def);
      if (target && targetable(target) && g.t >= target.noStunUntil && g.t >= target.immuneUntil) {
        target.stunUntil = g.t + tier(def, [0.15, 0.25, 0.4]);
        target.noStunUntil = g.t + 1.2;
      }
    },
  },
  'NATURE+LIGHT': {
    mult: (g) => (g.lives <= g.startLives ? 1.5 : 1),
    kill(g, t) {
      t.s.k = (t.s.k || 0) + 1;
      if (t.s.k >= tier(TOWER[t.type], [8, 6, 2])) {
        t.s.k = 0;
        if (g.lives < 70) { g.lives++; g.events.push({ e: 'life', lives: g.lives }); }
      }
    },
  },
  'FIRE+DARK': {
    range: (g, t) => Math.max(700, 1500 - 25 * (idle(g, t, 2) ? 0 : t.s.n || 0)),
    attack(g, t, target) {
      if (idle(g, t, 2)) t.s.n = 0;
      fire(g, t, target);
      t.s.n = Math.min(32, (t.s.n || 0) + 1); t.s.at = g.t;
    },
  },
  'NATURE+EARTH': { hold: true },
  'WATER+DARK': {
    hit(g, t, s, target, def) {
      for (const c of defaultHit(g, t, s, target, def)) if (targetable(c)) dot(g, c, t, def, tier(def, [80, 400, 2000]), 10);
    },
  },
  'EARTH+LIGHT': {
    hold: true,
    attack(g, t, target, def) {
      if (t.s.last === target.id) t.s.n = Math.min(11, (t.s.n || 0) + 1);
      else { t.s.n = Math.floor((t.s.n || 0) / 2); t.s.last = target.id; }
      fire(g, t, target, { dmg: def.dmg * (1 + 0.15 * t.s.n) });
    },
  },
  'FIRE+WATER': {
    attack(g, t, target, def) {
      const near = inRadius(g, t.x, t.y, def.range + TOWER_RADIUS);
      const dmg = tier(def, [60, 300, 1500]) + tier(def, [30, 150, 750]) * near.length;
      pulse(g, t.x, t.y, def.range, def.el);
      for (const c of near) hurt(g, c, dmg, def.el, t);
    },
  },
  'NATURE+EARTH+LIGHT': {
    hit(g, t, s, target, def) {
      for (const c of defaultHit(g, t, s, target, def)) {
        if (!targetable(c)) continue;
        const alone = inRadius(g, c.x, c.y, 150).length <= 3;
        amp(g, c, 'curse', tier(def, alone ? [0.18, 0.42, 1.4] : [0.1, 0.23, 0.8]), 10);
      }
    },
  },
  'WATER+NATURE+EARTH': {
    attack(g, t, target, def) {
      if (idle(g, t, 2)) t.s.from = g.t;
      t.s.at = g.t;
      const lost = Math.min(tier(def, [0.6, 0.4, 0.2]), 0.1 * Math.floor(g.t - t.s.from + 1e-6));
      fire(g, t, target, { dmg: def.dmg * (1 - lost) });
    },
  },
  'FIRE+WATER+DARK': {
    hit(g, t, s, target, def) {
      g.events.push({ e: 'splash', x: s.tx, y: s.ty, r: 400, el: s.el });
      for (const c of inRadius(g, s.tx, s.ty, 400)) {
        if (g.t < c.immuneUntil) continue;
        dot(g, c, t, def, tier(def, [100, 500, 1500]), 7.5);
        amp(g, c, 'acid', tier(def, [0.15, 0.36, 1.2]), 7.5);
      }
    },
  },
  'FIRE+EARTH+DARK': {
    hit(g, t, s, target, def) {
      for (const c of inRadius(g, s.tx, s.ty, def.splash[1])) {
        if (g.t < c.immuneUntil) continue;
        c.napalm = { n: (c.napalm && c.napalm.until > g.t ? c.napalm.n : 0) + 1, per: tier(def, [180, 900, 2700]), until: g.t + 5, el: def.el, src: s.src };
      }
      defaultHit(g, t, s, target, def);
    },
  },
  'WATER+NATURE+DARK': {
    hit(g, t, s, target, def) {
      g.areas.push({ kind: 'pool', x: s.tx, y: s.ty, r: 400, dmg: tier(def, [220, 1100, 3600]), el: s.el, next: g.t + 1, until: g.t + 4, src: s.src });
    },
  },
  'FIRE+EARTH+LIGHT': { bounty: () => 1.35 },
  'WATER+LIGHT+DARK': {
    attack(g, t, target, def) {
      t.s.n = (t.s.n || 0) + 1;
      if (t.s.n % tier(def, [14, 13, 12]) === 0) {
        pulse(g, t.x, t.y, 1750, def.el);
        for (const c of inRadius(g, t.x, t.y, 1750)) hurt(g, c, def.dmg * (rand(g) < tier(def, [0.15, 0.2, 0.25]) ? 5 : 1), def.el, t);
      } else fire(g, t, target);
    },
    hit(g, t, s, target, def) {
      defaultHit(g, t, s, target, def, s.dmg * (rand(g) < tier(def, [0.15, 0.2, 0.25]) ? 5 : 1));
    },
  },
  'FIRE+WATER+EARTH': {
    interval: (g, t) => Math.round(Math.max(0.18, TOWER[t.type].interval - 0.03 * (idle(g, t, 4) ? 0 : t.s.n || 0)) * 1000) / 1000,
    attack(g, t, target) {
      if (idle(g, t, 4)) t.s.n = 0; else t.s.n = Math.min(16, (t.s.n || 0) + 1);
      t.s.at = g.t;
      fire(g, t, target);
    },
  },
  'FIRE+WATER+NATURE': {
    hit(g, t, s, target, def) {
      if (!target) return;
      const flown = Math.hypot(s.tx - s.x0, s.ty - s.y0);
      g.events.push({ e: 'hit', id: target.id, x: s.tx, y: s.ty, el: s.el });
      hurt(g, target, flown / 1000 * tier(def, [3300, 16500, 50000]), s.el, t);
    },
  },
  'FIRE+NATURE+DARK': {
    hit(g, t, s, target, def) {
      defaultHit(g, t, s, target, def);
      const hp = {};
      for (const c of inRadius(g, s.tx, s.ty, 300)) {
        if (c.jinxUntil > g.t || g.t < c.immuneUntil) continue;
        c.jinxUntil = g.t + 7.5; hp[c.id] = c.hp;
      }
      if (Object.keys(hp).length) g.areas.push({ kind: 'jinx', hp, born: g.t, next: g.t + 2.5, ticks: 3, pct: tier(def, [0.06, 0.15, 0.45]), el: s.el, src: s.src });
    },
  },
  'EARTH+LIGHT+DARK': {
    hit(g, t, s, target) {
      if (!target) return;
      const others = inRadius(g, target.x, target.y, 100).filter((c) => c.id !== target.id).length;
      g.events.push({ e: 'zap', x0: s.x0, y0: s.y0, x: s.tx, y: s.ty, el: s.el });
      hurt(g, target, s.dmg * Math.max(0.5, 1 - 0.1 * others), s.el, t);
    },
  },
  'WATER+EARTH+DARK': {
    hit(g, t, s, target, def) {
      defaultHit(g, t, s, target, def);
      for (const c of inRadius(g, s.tx, s.ty, 300)) if (g.t >= c.immuneUntil) slow(g, c, 'mud', tier(def, SLOW), 5);
    },
  },
  'FIRE+NATURE+LIGHT': {
    attack(g, t, target, def) {
      pulse(g, t.x, t.y, def.range, def.el);
      for (const c of inRadius(g, t.x, t.y, def.range + TOWER_RADIUS)) {
        if (g.t >= c.immuneUntil) slow(g, c, 'cracker', tier(def, SLOW), 3);
        hurt(g, c, tier(def, [300, 1500, 6000]), def.el, t);
      }
    },
  },
  'NATURE+LIGHT+DARK': {
    attack(g, t, target) { fire(g, t, target, { speed: 1000 }); },
    hit(g, t, s) {
      const r = 200 + 200 * Math.min(1, Math.hypot(s.tx - s.x0, s.ty - s.y0) / 1150);
      g.events.push({ e: 'splash', x: s.tx, y: s.ty, r, el: s.el });
      for (const c of inRadius(g, s.tx, s.ty, r)) hurt(g, c, s.dmg, s.el, t);
    },
  },
  'WATER+EARTH+LIGHT': {
    hit(g, t, s, target, def) {
      defaultHit(g, t, s, target, def);
      if (target && targetable(target) && !target.frost && g.t >= target.immuneUntil) {
        const take = Math.min(target.hp - 1, Math.round(target.hp * tier(def, [0.12, 0.27, 0.6])));
        if (take > 0) { target.hp -= take; target.frost = { hp: take, until: g.t + 10 }; }
      }
    },
  },
  'FIRE+NATURE+EARTH': {
    attack(g, t, target, def) {
      t.s.n = (t.s.n || 0) + 1;
      if (t.s.n % 5 === 0) {
        pulse(g, t.x, t.y, def.range, def.el);
        for (const c of inRadius(g, t.x, t.y, def.range + TOWER_RADIUS)) hurt(g, c, tier(def, [1800, 9000, 27000]) + c.hp * tier(def, [0.01, 0.025, 0.04]), def.el, t);
      } else fire(g, t, target);
    },
  },
  'NATURE+EARTH+DARK': {
    canGround: true,
    attack(g, t, target, def) { roots(g, t, def, target.x, target.y); },
    groundFire(g, t, def) { roots(g, t, def, t.ground[0], t.ground[1]); },
  },
  'FIRE+LIGHT+DARK': {
    attack(g, t, target, def) {
      if (g.t >= (t.s.ready || 0)) { t.s.until = g.t + 3; t.s.ready = g.t + 9; }
      fire(g, t, target);
      if (g.t < t.s.until) for (const c of inRadius(g, target.x, target.y, 150)) if (c.id !== target.id) fire(g, t, c, { dmg: def.dmg * 0.5 });
    },
  },
  'WATER+NATURE+LIGHT': {
    attack(g, t, target, def) {
      if (idle(g, t, 2)) t.s.n = 0; else t.s.n = Math.min((def.splash[0] - 100) / 10, (t.s.n || 0) + 1);
      t.s.at = g.t;
      fire(g, t, target, { dmg: def.dmg + t.s.n * tier(def, [45, 225, 675]), full: def.splash[0] - 10 * t.s.n, half: def.splash[1] - 10 * t.s.n });
    },
    hit(g, t, s) {
      g.events.push({ e: 'splash', x: s.tx, y: s.ty, r: s.half, el: s.el });
      splash(g, t, s.tx, s.ty, s.dmg, s.el, s.full, s.half);
    },
  },
  'FIRE+WATER+LIGHT': {
    canGround: true,
    attack(g, t, target, def) { tornado(g, t, def, target.x, target.y, target.id, false); },
    groundFire(g, t, def) { tornado(g, t, def, t.ground[0], t.ground[1], 0, true); },
  },
};

function roots(g, t, def, ax, ay) {
  const L = def.range + TOWER_RADIUS, d = Math.hypot(ax - t.x, ay - t.y) || 1, ux = (ax - t.x) / d, uy = (ay - t.y) / d;
  g.events.push({ e: 'zap', x0: t.x, y0: t.y, x: t.x + ux * L, y: t.y + uy * L, el: def.el });
  for (const c of g.creeps) {
    if (!targetable(c) || g.t < c.immuneUntil) continue;
    const rx = c.x - t.x, ry = c.y - t.y, along = rx * ux + ry * uy, off = Math.abs(rx * uy - ry * ux);
    if (along < 0 || along > L || off > 150) continue;
    slow(g, c, 'bramble', tier(def, SLOW), 5);
    dot(g, c, t, def, tier(def, [100, 500, 2500]), 5);
  }
}
function tornado(g, t, def, x, y, follow, fixed) {
  g.areas.push({ kind: 'tornado', x, y, follow, fixed, r: 450, dmg: tier(def, [600, 3000, 9000]), slow: tier(def, SLOW), el: def.el, next: g.t + 1, until: g.t + 5, src: t.id });
}

// Area kinds that belong to one family. Return true to keep the area.
export const AREAS = {
  jinx(g, a, t) {
    if (g.t < a.next - 1e-9) return true;
    a.next += 2.5; a.ticks--;
    for (const c of g.creeps) {
      if (!(c.id in a.hp) || !targetable(c) || (c.purgedAt || -1) >= a.born) continue;
      const lost = a.hp[c.id] - c.hp;
      if (lost > 0) hurt(g, c, lost * a.pct, a.el, t, { pure: true });
    }
    return a.ticks > 0;
  },
};
