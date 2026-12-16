// SEVERANCE PACKAGE rules: no DOM, no three.js. The same code runs in the page and in tests/rules.test.mjs.
import { FLOORS, KINDS } from './floors.js';
export { FLOORS, KINDS };

export const MAX_HP = 5;
export const MAG = 8;
export const RELOAD_TIME = 1.25;
export const FIRE_GAP = 0.22;
export const WALK_SPEED = 2.0;      // metres a second
export const WINDUP = 1.05;         // a monster at arm's length takes this long to hit you
export const SWIPE_WINDUP = 1.7;    // a boss swipe is announced this long before it lands
export const DAMAGE = { head: 3, torso: 1, lArm: 1, rArm: 1, lLeg: 1, rLeg: 1 };
export const DODGES = ['duck', 'left', 'right'];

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

// ---- aiming ----

// Ray (origin o, unit direction d) against a capsule from a to b with radius r. Distance along the ray, or null.
export function rayCapsule(o, d, a, b, r) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [o[0] - a[0], o[1] - a[1], o[2] - a[2]];
  const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const B = dot(d, u), C = dot(u, u), D = dot(d, w), E = dot(u, w);
  let t, s;
  const den = C - B * B;
  if (C < 1e-12) { s = 0; t = -D; }
  else if (den < 1e-9) { s = E / C; s = Math.max(0, Math.min(1, s)); t = -D + B * s; }
  else {
    s = (E - B * D) / den; s = Math.max(0, Math.min(1, s));
    t = -D + B * s;
  }
  if (t < 0) { t = 0; s = C < 1e-12 ? 0 : Math.max(0, Math.min(1, E / C)); }
  const dx = w[0] + d[0] * t - u[0] * s, dy = w[1] + d[1] * t - u[1] * s, dz = w[2] + d[2] * t - u[2] * s;
  return dx * dx + dy * dy + dz * dz <= r * r ? t : null;
}

// Which part of which monster a shot lands on. `targets` is [{ id, zone, a, b, r }]. The nearest hit wins; a head
// counts as a little nearer than it is, so a shot through both a head and a shoulder takes the head.
export function pickHit(o, d, targets, grow = 1) {
  let best = null;
  for (const z of targets) {
    const t = rayCapsule(o, d, z.a, z.b, z.r * grow);
    if (t === null) continue;
    const k = z.zone === 'head' ? t - 0.18 : t;
    if (!best || k < best.k) best = { id: z.id, zone: z.zone, t, k };
  }
  return best;
}

// A shot with aim assist: exact first, then with progressively fatter targets.
export function aimAt(o, d, targets, assist = 1) {
  for (const grow of [1, 1 + 0.6 * assist, 1 + 1.5 * assist]) {
    const h = pickHit(o, d, targets, grow);
    if (h) return { id: h.id, zone: h.zone, t: h.t };
  }
  return null;
}

// ---- the game ----

export class Game {
  constructor({ seed = 1, floor = 0, ease = 1 } = {}) {
    this.rand = rng(seed);
    this.ease = ease;                 // camera players get more time than a thumb on glass
    this.hp = MAX_HP;
    this.stats = { kills: 0, headshots: 0, shots: 0, hits: 0, dodges: 0, bitten: 0, time: 0 };
    this.events = [];
    this.nextId = 1;
    this.paused = false;
    this.dodge = null;
    this.start(floor);
  }

  start(floor) {
    this.floor = floor;
    this.plan = FLOORS[floor];
    this.s = 0;
    this.beat = 0;
    this.phase = 'walk';
    this.phaseT = 0;
    this.hold = 0;
    this.monsters = [];
    this.ammo = MAG;
    this.reloadT = 0;
    this.fireT = 0;
    this.events.push({ type: 'floor', floor });
  }

  get boss() { return this.monsters.find((x) => x.boss && x.state !== 'dead') || null; }

  emit(type, extra = {}) { this.events.push({ type, ...extra }); }
  drain() { const e = this.events; this.events = []; return e; }

  spawn(spec) {
    const k = KINDS[spec.kind];
    const mon = {
      id: this.nextId++, kind: spec.kind, from: spec.from, boss: !!k.boss,
      hp: k.hp, maxHp: k.hp, state: 'pending', wait: spec.after, t: 0, u: 0,
      reach: spec.reach * this.ease, lost: {}, crawling: false, stagger: 0,
      swipe: null, swipes: 0, lane: this.rand() * 2 - 1,
    };
    this.monsters.push(mon);
    return mon;
  }

  reload() {
    if (this.paused || this.reloadT > 0 || this.ammo === MAG || this.phase === 'dead') return false;
    this.reloadT = RELOAD_TIME;
    this.emit('reload');
    return true;
  }

  setDodge(d) { this.dodge = DODGES.includes(d) ? d : null; }

  // Pull the trigger. `hit` is what aimAt found: { id, zone } or null.
  shoot(hit) {
    if (this.paused || this.phase === 'dead' || this.phase === 'memo' || this.phase === 'won') return 'no';
    if (this.fireT > 0 || this.reloadT > 0) return 'busy';
    if (this.ammo <= 0) { this.fireT = FIRE_GAP; this.emit('dry'); return 'dry'; }
    this.ammo--;
    this.fireT = FIRE_GAP;
    this.stats.shots++;
    this.emit('shot');
    if (!hit) { this.emit('miss'); return 'miss'; }
    const mon = this.monsters.find((x) => x.id === hit.id);
    if (!mon || mon.state === 'pending' || mon.state === 'dead') { this.emit('miss'); return 'miss'; }
    this.stats.hits++;
    if (hit.zone === 'head') this.stats.headshots++;
    mon.hp -= DAMAGE[hit.zone] || 1;
    let severed = null;
    if (!mon.boss && hit.zone !== 'head' && hit.zone !== 'torso' && !mon.lost[hit.zone]) {
      mon.lost[hit.zone] = true; severed = hit.zone;
      if (hit.zone === 'lLeg' || hit.zone === 'rLeg') mon.crawling = true;
    }
    if (mon.hp <= 0) {
      mon.state = 'dead'; mon.t = 0; mon.swipe = null;
      if (hit.zone === 'head') { mon.lost.head = true; severed = 'head'; }
      this.stats.kills++;
      this.emit('kill', { m: mon, zone: hit.zone, severed });
      if (mon.boss) for (const o of this.monsters) if (o !== mon && o.state !== 'dead') { o.state = 'dead'; o.t = 0; this.emit('kill', { m: o, zone: 'torso', severed: null }); }
      return 'kill';
    }
    mon.stagger = mon.boss ? 0.12 : 0.45;
    if (!mon.boss) {
      mon.u = Math.max(0, mon.u - 0.06);
      if (mon.state === 'strike') mon.t = Math.max(0, mon.t - 0.35);
    }
    this.emit('hurt', { m: mon, zone: hit.zone, severed });
    return 'hit';
  }

  bite(mon) {
    this.hp--;
    this.stats.bitten++;
    this.emit('bite', { m: mon, hp: this.hp });
    if (this.hp <= 0) { this.hp = 0; this.phase = 'dead'; this.emit('dead', { m: mon }); }
  }

  updateMonster(mon, dt) {
    if (mon.state === 'pending') {
      if ((mon.wait -= dt) <= 0) { mon.state = 'coming'; mon.t = 0; this.emit('jump', { m: mon }); }
      return;
    }
    mon.t += dt;
    if (mon.state === 'dead') return;
    if (mon.stagger > 0) { mon.stagger -= dt; if (!mon.boss) return; }
    if (mon.state === 'coming') {
      const slow = mon.crawling ? 0.55 : 1;
      const stopAt = mon.boss ? 0.78 : 1;
      mon.u = Math.min(stopAt, mon.u + dt / mon.reach * slow * (mon.stagger > 0 ? 0.25 : 1));
      if (mon.u >= stopAt) {
        mon.t = 0;
        if (mon.boss) {
          mon.state = 'swipe';
          mon.swipe = DODGES[Math.floor(this.rand() * DODGES.length)];
          this.emit('swipe', { m: mon, dodge: mon.swipe });
        } else { mon.state = 'strike'; this.emit('lunge', { m: mon }); }
      }
      return;
    }
    if (mon.state === 'strike') {
      if (mon.t >= WINDUP * this.ease) {
        mon.state = 'dead'; mon.t = 0; mon.vanish = true;
        this.bite(mon);
      }
      return;
    }
    if (mon.state === 'swipe') {
      if (mon.t >= SWIPE_WINDUP * this.ease) {
        if (this.dodge === mon.swipe) { this.stats.dodges++; this.emit('dodged', { m: mon }); }
        else this.bite(mon);
        mon.swipes++;
        mon.swipe = null;
        mon.state = 'coming'; mon.t = 0; mon.u = 0.3;
        if (mon.swipes % 2 === 0 && this.phase === 'fight') {
          const adds = mon.kind === 'ceo' ? ['door-l', 'door-r'] : ['side-l'];
          for (const from of adds) this.spawn({ kind: mon.kind === 'ceo' ? 'manager' : 'temp', from, after: 0.6, reach: 3.6 });
        }
      }
    }
  }

  nextFloor() {
    if (this.phase !== 'memo') return;
    this.hp = Math.min(MAX_HP, this.hp + 2);
    this.start(this.floor + 1);
  }

  // After being killed: the same floor again, from the lift.
  retry() {
    if (this.phase !== 'dead') return;
    this.hp = MAX_HP;
    this.start(this.floor);
  }

  step(dt) {
    if (this.paused || this.phase === 'dead' || this.phase === 'memo' || this.phase === 'won') return;
    this.stats.time += dt;
    if (this.fireT > 0) this.fireT -= dt;
    if (this.reloadT > 0 && (this.reloadT -= dt) <= 0) { this.reloadT = 0; this.ammo = MAG; this.emit('loaded'); }

    const beats = this.plan.beats;
    if (this.phase === 'walk') {
      if (this.hold > 0) { this.hold -= dt; return; }
      const b = beats[this.beat];
      const target = b ? b.at : this.s;
      this.s = Math.min(target, this.s + WALK_SPEED * dt);
      if (b && this.s >= b.at) {
        this.beat++;
        if (b.scare) {
          this.hold = b.scare === 'blackout' || b.scare === 'fakeout' ? 2.6 : b.scare === 'figure' || b.scare === 'eyes' ? 2.2 : 1.6;
          this.emit('scare', { kind: b.scare });
        } else {
          this.phase = 'fight'; this.phaseT = 0;
          this.monsters = [];
          for (const spec of b.fight) this.spawn(spec);
          this.emit('fight', { boss: b.fight.some((x) => KINDS[x.kind].boss), kind: b.fight[0].kind });
        }
      }
      return;
    }
    if (this.phase === 'fight') {
      this.phaseT += dt;
      for (const mon of [...this.monsters]) {
        this.updateMonster(mon, dt);
        if (this.phase === 'dead') return;
      }
      if (this.monsters.every((x) => x.state === 'dead')) { this.phase = 'clear'; this.phaseT = 0; this.emit('clear'); }
      return;
    }
    if (this.phase === 'clear') {
      this.phaseT += dt;
      for (const mon of this.monsters) mon.t += dt;
      const bossBeat = this.beat >= beats.length;
      if (this.phaseT >= (bossBeat ? 3.6 : 1.5)) {
        if (bossBeat) {
          if (this.floor + 1 < FLOORS.length) { this.phase = 'memo'; this.emit('memo', { floor: this.floor + 1 }); }
          else { this.phase = 'won'; this.emit('won'); }
        } else { this.phase = 'walk'; this.monsters = []; }
      }
    }
  }
}
