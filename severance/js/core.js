// DON'T MOVE rules: no DOM, no three.js. The same code runs in the page and in tests/rules.test.mjs.
import { FLOORS, KINDS } from './floors.js';
export { FLOORS, KINDS };

export const MAX_HP = 5;
export const WALK_SPEED = 1.7;       // metres a second
export const WINDUP = 1.15;          // at arm's length it takes this long to get you
export const DAMAGE = { head: 4, torso: 2, lArm: 1, rArm: 1, lLeg: 1, rLeg: 1 };

// stillness and silence. motion and noise both arrive as 0..1.
export const MOVE_LIMIT = 0.34;      // more than this is moving
export const NOISE_LIMIT = 0.38;     // more than this is making a sound
export const SCREAM_LEVEL = 0.78;    // more than this, held, is a scream
export const GIVE = 0.28;            // seconds of moving or noise it takes to give you away
export const CREEP_FAST = 0.72;      // while creeping, motion above this is too fast
export const CREEP_MIN = 0.06;       // and below this you are not going anywhere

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

// ---- the slash ----

// Closest approach between two 2D segments p1-p2 and q1-q2: { d, t } with t the position along p.
export function segSeg(p1, p2, q1, q2) {
  const ux = p2[0] - p1[0], uy = p2[1] - p1[1], vx = q2[0] - q1[0], vy = q2[1] - q1[1];
  const den = ux * vy - uy * vx;
  if (Math.abs(den) > 1e-9) {
    const wx = q1[0] - p1[0], wy = q1[1] - p1[1];
    const t = (wx * vy - wy * vx) / den, s = (wx * uy - wy * ux) / den;
    if (t >= 0 && t <= 1 && s >= 0 && s <= 1) return { d: 0, t };
  }
  const pt = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    const k = L < 1e-12 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L));
    return { d: Math.hypot(px - ax - dx * k, py - ay - dy * k), k };
  };
  let best = { d: Infinity, t: 0 };
  let r = pt(p1[0], p1[1], q1[0], q1[1], q2[0], q2[1]); if (r.d < best.d) best = { d: r.d, t: 0 };
  r = pt(p2[0], p2[1], q1[0], q1[1], q2[0], q2[1]); if (r.d < best.d) best = { d: r.d, t: 1 };
  r = pt(q1[0], q1[1], p1[0], p1[1], p2[0], p2[1]); if (r.d < best.d) best = { d: r.d, t: r.k };
  r = pt(q2[0], q2[1], p1[0], p1[1], p2[0], p2[1]); if (r.d < best.d) best = { d: r.d, t: r.k };
  return best;
}

// Which parts of which bodies a blade stroke crosses. `targets` are screen-space capsules
// [{ id, zone, a: [x, y], b: [x, y], r, z }]. Only the nearest body is cut; a stroke can cross several of its parts.
export function cutBy(p1, p2, targets, assist = 0) {
  const hits = [];
  for (const c of targets) {
    const h = segSeg(p1, p2, c.a, c.b);
    if (h.d <= c.r * (1 + assist)) hits.push({ id: c.id, zone: c.zone, t: h.t, z: c.z, clean: h.d <= c.r });
  }
  if (!hits.length) return null;
  let id = hits[0].id, z = hits[0].z;
  for (const h of hits) if (h.z < z) { z = h.z; id = h.id; }
  const mine = hits.filter((h) => h.id === id);
  // with assist, take only what was truly crossed if anything was
  const clean = mine.filter((h) => h.clean);
  const use = clean.length ? clean : mine.slice(0, 1);
  use.sort((x, y) => x.t - y.t);
  return { id, zones: [...new Set(use.map((h) => h.zone))], t: use[0].t };
}

// ---- the game ----

const OVER = ['dead', 'won', 'descend'];
const m = (kind, from, after, reach) => ({ kind, from, after, reach });

export class Game {
  constructor({ seed = 1, floor = 0, ease = 1, mic = false } = {}) {
    this.rand = rng(seed);
    this.ease = ease;
    this.mic = mic;
    this.hp = MAX_HP;
    this.stats = { kills: 0, limbs: 0, heads: 0, held: 0, crept: 0, taken: 0, heard: 0, time: 0 };
    this.events = [];
    this.nextId = 1;
    this.paused = false;
    this.motion = 0; this.noise = 0; this.loud = 0; this.heardCool = 6; this.attention = 0;
    this.start(floor);
  }

  start(floor) {
    this.floor = floor;
    this.plan = FLOORS[floor];
    this.s = 0; this.beat = 0;
    this.phase = 'walk'; this.phaseT = 0; this.hold = 0;
    this.monsters = []; this.enc = null;
    this.events.push({ type: 'floor', floor });
  }

  emit(type, extra = {}) { this.events.push({ type, ...extra }); }
  drain() { const e = this.events; this.events = []; return e; }

  // what the camera (or the thumb, or the microphone) says the player is doing right now
  sense(motion, noise) { this.motion = motion; this.noise = noise; }

  spawn(spec, extra = {}) {
    const k = KINDS[spec.kind];
    const mon = {
      id: this.nextId++, kind: spec.kind, from: spec.from, mode: 'fight',
      hp: k.hp, maxHp: k.hp, state: 'pending', wait: spec.after, t: 0, u: 0,
      reach: spec.reach * this.ease, lost: {}, crawling: false, stagger: 0, cool: 0,
      lane: this.rand() * 2 - 1, ...extra,
    };
    this.monsters.push(mon);
    return mon;
  }

  // A blade crossed these zones of this monster.
  slash(id, zones) {
    if (this.paused || OVER.includes(this.phase)) return 'no';
    const mon = this.monsters.find((x) => x.id === id);
    if (!mon || mon.state === 'pending' || mon.state === 'dead' || mon.state === 'leave' || mon.cool > 0) return 'no';
    if (mon.mode === 'still') { if (mon.state !== 'opening') { this.take(mon); return 'taken'; } mon.mode = 'fight'; this.phase = 'fight'; }
    if (mon.mode === 'sleep') { this.wake(mon); return 'woke'; }
    mon.cool = 0.16;
    let dmg = 0;
    const severed = [];
    for (const z of zones) {
      dmg = Math.max(dmg, z === 'torso' && KINDS[mon.kind].ribbed ? 0 : DAMAGE[z] || 1);
      if (z === 'torso' || mon.lost[z]) continue;
      if (z === 'head') continue;
      mon.lost[z] = true; severed.push(z);
      this.stats.limbs++;
      if (z === 'lLeg' || z === 'rLeg') mon.crawling = true;
    }
    mon.hp -= dmg + Math.max(0, severed.length - 1);
    if (mon.hp <= 0) {
      if (zones.includes('head') && !mon.lost.head) { mon.lost.head = true; severed.push('head'); this.stats.heads++; }
      mon.state = 'dead'; mon.t = 0;
      this.stats.kills++;
      this.emit('kill', { m: mon, zones, severed });
      return 'kill';
    }
    mon.stagger = 0.4;
    mon.u = Math.max(0, mon.u - 0.07);
    if (mon.state === 'strike') mon.t = Math.max(0, mon.t - 0.4);
    this.emit('hurt', { m: mon, zones, severed });
    return 'hit';
  }

  bite(mon) {
    this.hp--;
    this.emit('bite', { m: mon, hp: this.hp });
    if (this.hp <= 0) { this.hp = 0; this.phase = 'dead'; this.emit('dead', { m: mon }); }
  }

  // it saw you move, or heard you
  take(mon) {
    mon.state = 'dead'; mon.t = 0; mon.vanish = true;
    this.stats.taken++;
    this.emit('taken', { m: mon });
    this.hp -= 1;
    this.bite(mon);
    if (this.phase !== 'dead') { this.phase = 'clear'; this.phaseT = 0; }
    this.enc = null;
  }

  wake(mon) {
    mon.mode = 'fight'; mon.state = 'coming'; mon.t = 0; mon.u = 0; mon.reach = 2.6 * this.ease;
    this.phase = 'fight'; this.phaseT = 0; this.enc = null;
    this.emit('wake', { m: mon });
    this.emit('jump', { m: mon });
  }

  startBeat(b) {
    this.beat++;
    this.monsters = [];
    if (b.scare) {
      this.hold = b.scare === 'blackout' || b.scare === 'fakeout' || b.scare === 'repeat' ? 2.8 : 2;
      this.emit('scare', { kind: b.scare });
    } else if (b.fight) {
      this.phase = 'fight'; this.phaseT = 0;
      for (const spec of b.fight) this.spawn(spec);
      this.emit('fight');
    } else if (b.still) {
      this.phase = 'still'; this.phaseT = 0;
      const mon = this.spawn({ kind: b.still.kind, from: 'face', after: 1.3, reach: 4 }, { mode: 'still' });
      mon.lane = 0;
      this.enc = { id: mon.id, hold: b.still.hold, t: 0, give: 0, grace: 1.0 };
      this.emit('still', { m: mon });
    } else if (b.creep) {
      this.phase = 'creep'; this.phaseT = 0;
      const mon = this.spawn({ kind: b.creep.kind, from: 'sleep', after: 0, reach: 4 }, { mode: 'sleep' });
      mon.lane = this.rand() < 0.5 ? -1 : 1;
      this.enc = { id: mon.id, length: b.creep.length, p: 0, from: this.s, give: 0, look: 'asleep', t: 0, next: 2.6 + this.rand() * 1.5 };
      this.emit('creep', { m: mon });
    } else if (b.scream) {
      if (!this.mic) {
        this.phase = 'fight'; this.phaseT = 0;
        this.spawn(m(b.scream.kind, 'dark', 0.8, 4));
        this.emit('fight');
      } else {
        this.phase = 'scream'; this.phaseT = 0;
        this.enc = { kind: b.scream.kind, t: 0, limit: 7, held: 0 };
        this.emit('scream');
      }
    }
  }

  answer(screamed) {
    const kind = this.enc.kind;
    this.enc = null;
    if (screamed && this.rand() < 0.45) {
      this.hp = Math.min(MAX_HP, this.hp + 2);
      this.phase = 'clear'; this.phaseT = 0;
      this.emit('helped');
    } else {
      this.phase = 'fight'; this.phaseT = 0;
      this.spawn(m(kind, screamed ? 'side-l' : 'dark', 0.7, 3.4));
      this.emit('wrong', { screamed });
      this.emit('fight');
    }
  }

  updateMonster(mon, dt) {
    if (mon.cool > 0) mon.cool -= dt;
    if (mon.state === 'pending') {
      if ((mon.wait -= dt) <= 0) {
        mon.state = mon.mode === 'still' ? 'staring' : mon.mode === 'sleep' ? 'asleep' : 'coming'; mon.t = 0;
        this.emit(mon.mode === 'fight' ? 'jump' : 'appear', { m: mon });
      }
      return;
    }
    mon.t += dt;
    if (mon.mode !== 'fight' || mon.state === 'dead') return;
    if (mon.stagger > 0) { mon.stagger -= dt; return; }
    if (mon.state === 'coming') {
      const hunt = KINDS[mon.kind].hunts && this.motion > 0.5 ? KINDS[mon.kind].hunts : 1;
      mon.u = Math.min(1, mon.u + dt / mon.reach * (mon.crawling ? 0.5 : 1) * hunt);
      if (mon.u >= 1) { mon.state = 'strike'; mon.t = 0; this.emit('lunge', { m: mon }); }
    } else if (mon.state === 'strike' && mon.t >= WINDUP * this.ease) {
      mon.state = 'dead'; mon.t = 0; mon.vanish = true;
      this.bite(mon);
    }
  }

  descend() {
    if (this.phase !== 'descend') return;
    this.hp = Math.min(MAX_HP, this.hp + 2);
    this.start(this.floor + 1);
  }

  retry() {
    if (this.phase !== 'dead') return;
    this.hp = MAX_HP;
    this.start(this.floor);
  }

  // a scream when nothing asked for one brings one out
  listen(dt) {
    if (this.heardCool > 0) this.heardCool -= dt;
    this.loud = this.noise >= SCREAM_LEVEL ? this.loud + dt : 0;
    if (this.phase !== 'walk') { this.attention = 0; return; }
    if (this.noise > NOISE_LIMIT) this.attention += dt * (this.noise - NOISE_LIMIT) * 1.3;
    else this.attention = Math.max(0, this.attention - dt * 0.12);
    if (this.heardCool <= 0 && (this.loud >= 0.3 || this.attention >= 1)) {
      this.heardCool = 14; this.attention = 0; this.loud = 0; this.hold = 0;
      this.stats.heard++;
      this.phase = 'fight'; this.phaseT = 0; this.monsters = [];
      this.spawn(m(this.floor ? 'hollow' : 'flayed', this.rand() < 0.5 ? 'side-l' : 'side-r', 0.5, 4));
      this.emit('heard');
      this.emit('fight');
    }
  }

  step(dt) {
    if (this.paused || OVER.includes(this.phase)) return;
    this.stats.time += dt;
    this.listen(dt);
    const beats = this.plan.beats;
    const ph = this.phase;
    if (ph === 'walk') {
      if (this.hold > 0) { this.hold -= dt; return; }
      const b = beats[this.beat];
      if (!b) { this.phase = 'clear'; this.phaseT = 0; return; }
      this.s = Math.min(b.at, this.s + WALK_SPEED * dt);
      if (this.s >= b.at) this.startBeat(b);
      return;
    }
    for (const mon of [...this.monsters]) {
      this.updateMonster(mon, dt);
      if (this.phase === 'dead') return;
    }
    if (this.phase === 'fight') {
      this.phaseT += dt;
      if (this.monsters.every((x) => x.state === 'dead')) { this.phase = 'clear'; this.phaseT = 0; this.emit('clear'); }
    } else if (this.phase === 'still') {
      const e = this.enc, mon = this.monsters.find((x) => x.id === e.id);
      if (mon.state === 'pending') return;
      if (mon.state === 'staring') {
        if (e.grace > 0) { e.grace -= dt; return; }
        const bad = this.motion > MOVE_LIMIT || this.noise > NOISE_LIMIT;
        e.give = bad ? e.give + dt : Math.max(0, e.give - dt * 0.6);
        if (e.give >= GIVE) { this.take(mon); return; }
        e.t += dt;
        if (e.t >= e.hold) {
          this.stats.held++;
          if (this.rand() < 0.5) { mon.state = 'leave'; mon.t = 0; this.emit('leaves', { m: mon }); }
          else { mon.state = 'opening'; mon.t = 0; this.emit('opening', { m: mon }); }
        }
      } else if (mon.state === 'leave') {
        if (mon.t >= 3.2) { mon.state = 'dead'; mon.t = 0; mon.vanish = true; this.phase = 'clear'; this.phaseT = 0; this.enc = null; }
      } else if (mon.state === 'opening' && mon.t >= 2.6) {
        mon.mode = 'fight'; mon.state = 'coming'; mon.t = 0; mon.u = 0.75; mon.reach = 3;
        this.phase = 'fight'; this.enc = null;
        this.emit('jump', { m: mon });
      }
    } else if (this.phase === 'creep') {
      const e = this.enc, mon = this.monsters.find((x) => x.id === e.id);
      e.t += dt;
      const noisy = this.noise > NOISE_LIMIT;
      if (e.look === 'asleep') {
        const bad = this.motion > CREEP_FAST || noisy;
        e.give = bad ? e.give + dt : Math.max(0, e.give - dt);
        if (!bad && this.motion >= CREEP_MIN) {
          e.p = Math.min(1, e.p + dt * 0.95 / e.length);
          this.s = e.from + e.p * e.length;
        }
        if (e.t >= e.next) { e.look = 'turning'; e.t = 0; this.emit('turning', { m: mon }); }
      } else if (e.look === 'turning') {
        e.give = noisy ? e.give + dt : e.give;
        if (e.t >= 0.95) { e.look = 'looking'; e.t = 0; e.give = 0; }
      } else {
        const bad = this.motion > MOVE_LIMIT || noisy;
        e.give = bad ? e.give + dt : Math.max(0, e.give - dt * 0.6);
        if (e.t >= 2.3) { e.look = 'asleep'; e.t = 0; e.give = 0; e.next = 2.2 + this.rand() * 2; this.emit('settles', { m: mon }); }
      }
      if (e.give >= GIVE) { this.wake(mon); return; }
      if (e.p >= 1) {
        this.stats.crept++;
        mon.state = 'dead'; mon.t = 0; mon.vanish = true;
        this.phase = 'clear'; this.phaseT = 0; this.enc = null;
        this.emit('crept');
      }
    } else if (this.phase === 'scream') {
      const e = this.enc;
      e.t += dt;
      e.held = this.noise >= SCREAM_LEVEL ? e.held + dt : Math.max(0, e.held - dt);
      if (e.held >= 0.45) this.answer(true);
      else if (e.t >= e.limit) this.answer(false);
    } else if (this.phase === 'clear') {
      this.phaseT += dt;
      for (const mon of this.monsters) if (mon.state === 'dead') mon.t += dt;
      const last = this.beat >= beats.length;
      if (this.phaseT >= (last ? 4 : 2.6)) {
        if (!last) { this.phase = 'walk'; }
        else if (this.floor + 1 < FLOORS.length) { this.phase = 'descend'; this.emit('descend', { floor: this.floor + 1 }); }
        else { this.phase = 'won'; this.emit('won'); }
      }
    }
  }
}
