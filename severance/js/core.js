// DON'T MOVE rules: no DOM, no three.js. The same code runs in the page and in tests/rules.test.mjs.
import { FLOORS, KINDS } from './floors.js';
export { FLOORS, KINDS };

export const MAX_HP = 5;
export const WALK_SPEED = 1.7;       // metres a second
export const WINDUP = 1.15;          // at arm's length it takes this long to get you
export const NIPS = 4;               // this many spiders reaching you cost one heart
export const DAMAGE = { head: 4, torso: 2, lArm: 1, rArm: 1, lLeg: 1, rLeg: 1 };

// stillness and silence. motion and noise both arrive as 0..1.
export const MOVE_LIMIT = 0.34;      // more than this is moving
export const NOISE_LIMIT = 0.38;     // more than this is making a sound
export const SCREAM_LEVEL = 0.78;    // more than this, held, is a scream
export const GIVE = 0.28;            // seconds of moving or noise it takes to give you away
// seconds between a cue (door, claws, thud, breath) and the moment the creature can reach you
export const LEAD = { 'door-l': 1.3, 'door-r': 1.3, 'side-l': 1.2, 'side-r': 1.2, ceiling: 1.2, low: 1.25, vent: 1.25, wall: 1.2, floor: 1.2, behind: 1.45, any: 1.15, dark: 0.95, sleep: 0, face: 0 };
export const CREEP_FAST = 0.72;      // while creeping, motion above this is too fast
// the big ones stand side by side in front of you: the middle, the left, the right. whoever finds all three taken waits behind (this far in)
export const SLOTS = 3, WAIT_U = 0.7;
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

// a torch nobody moves does not hold them for longer than this: a light that stands still is only a lamp, and they come through it
export const TORCH_HOLD = 1.8;
export class Game {
  constructor({ seed = 1, floor = 0, ease = 1, mic = false, strict = false } = {}) {
    this.rand = rng(seed);
    this.ease = ease;
    this.mercy = 0;   // how many times moving is only answered with a warning: the page gives a player's very first game one
    // strict (swipe play, where aiming is easy): a miss costs, and a cut to the body barely slows it
    this.strict = strict;
    this.recover = 0; this.freeze = null; this.lastCause = null;
    this.cd = { ring: 0, stab: 0 };
    this.mic = mic;
    this.hp = MAX_HP;
    this.stats = { kills: 0, limbs: 0, heads: 0, held: 0, crept: 0, taken: 0, heard: 0, time: 0 };
    this.events = [];
    this.nextId = 1;
    this.paused = false;
    this.torchStill = 0;   // dark stretches: seconds since the player last moved the torch (the page tells)
    this.motion = 0; this.noise = 0; this.loud = 0; this.heardCool = 6; this.attention = 0;
    this.start(floor);
  }

  // between the set pieces, small ones: where, when, how many, which and from where are different every time
  withSwarms(plan) {
    const beats = plan.beats.map((b) => b), out = [], kinds = Object.keys(KINDS).filter((k) => KINDS[k].small && !KINDS[k].swarm);
    let since = 1;
    for (let i = 0; i < beats.length; i++) {
      const b = beats[i], prev = i ? beats[i - 1] : { at: 0 };
      const end = prev.creep ? prev.at + prev.creep.length : prev.at;
      const gap = b.at - end;
      since++;
      if (i && gap >= 4.5 && since >= 2 && this.rand() < 0.75) {
        since = 0;
        const n = this.rand() < 0.45 ? 3 : 2, swarm = [];
        let after = 0.2;
        for (let k = 0; k < n; k++) {
          const kind = kinds[this.rand() * kinds.length | 0], f = KINDS[kind].froms;
          swarm.push(m(kind, f[this.rand() * f.length | 0], after, 2.6 + this.rand() * 1.6));
          after += 0.35 + this.rand() * 1.1;
        }
        out.push({ at: end + gap * (0.3 + this.rand() * 0.45), fight: swarm, swarm: true });
      }
      out.push(b);
    }
    return Object.assign({}, plan, { beats: out });
  }

  start(floor) {
    this.floor = floor;
    this.plan = this.withSwarms(FLOORS[floor]);
    this.s = 0; this.beat = 0;
    this.phase = 'walk'; this.phaseT = 0; this.hold = 0;
    this.monsters = []; this.enc = null; this.freeze = null; this.recover = 0;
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
      hp: k.hp, maxHp: k.hp, state: 'pending', wait: spec.after, t: 0, u: spec.u0 || 0,
      reach: spec.reach * this.ease, lost: {}, crawling: false, stagger: 0, cool: 0,
      lane: this.rand() * 2 - 1, ...extra,
    };
    this.monsters.push(mon);
    return mon;
  }

  // which of the places in front of you a big one takes: the middle, else its own side, else the other. it keeps it until it is dead or gone
  placeFor(mon) {
    const held = (i) => this.monsters.some((x) => x !== mon && x.slot === i && x.state !== 'pending' && x.state !== 'dead' && x.state !== 'leave');
    const left = mon.from.endsWith('-l') || (!mon.from.endsWith('-r') && mon.lane < 0);
    return [0, left ? 1 : 2, left ? 2 : 1].find((i) => !held(i)) ?? -1;
  }

  // A swing that cut nothing. It heard that: they come on, and the blade takes a moment to come back.
  miss() {
    if (!this.strict || this.paused || this.phase !== 'fight' || this.recover > 0 || this.freeze?.on) return false;
    let any = false;
    if (this.monsters.some((x) => KINDS[x.kind].swarm && x.state !== 'dead')) return false;   // spiders are for flailing at
    for (const x of this.monsters) if (x.state === 'coming') { x.u = Math.min(x.slot === -1 ? WAIT_U : 1, x.u + 0.12); any = true; }
    if (!any && !this.monsters.some((x) => x.state === 'strike')) return false;
    this.recover = 0.7;
    this.emit('miss');
    return true;
  }

  // A circle: the ring goes out. Everything small dies, everything big is thrown back and stunned.
  ring() {
    if (this.paused || OVER.includes(this.phase) || this.cd.ring > 0) return 'no';
    if (this.freeze?.on) { if (this.freeze.grace > 0) return 'no'; this.caught('moved'); return 'taken'; }
    const live = this.monsters.filter((x) => (x.state === 'coming' || x.state === 'strike') && (this.phase !== 'dark' || x.lit));
    if (!live.length || (this.phase !== 'fight' && this.phase !== 'dark')) return 'no';
    this.cd.ring = 7;
    let kills = 0;
    for (const x of live) {
      if (KINDS[x.kind].small) { x.cool = 0; this.recover = 0; if (this.slash(x.id, ['torso']) === 'kill') kills++; }
      else { x.state = 'coming'; x.t = 0; x.u = Math.max(0, x.u - 0.3); x.stagger = 1.6; }
    }
    this.emit('ring', { kills });
    return 'ring';
  }

  // A tap: the spike, into whatever is under the finger. It goes through ribs, and it goes deep.
  stab(id, zones) {
    if (this.cd.stab > 0) return 'no';
    const r = this.slash(id, zones, 6);
    if (r === 'hit' || r === 'kill') this.cd.stab = 3.5;
    return r;
  }

  // the first time ever: it sees it, says so, and the hold starts again. after that it costs what it costs
  spare(e) {
    if (!(this.mercy > 0)) return false;
    this.mercy--; e.give = 0; e.t = 0; e.grace = 1.6; e.baited = 0;
    this.emit('warned');
    return true;
  }

  // moved or made a sound while they were holding still in the middle of a fight
  caught(cause) {
    const f = this.freeze;
    this.endFreeze();
    this.stats.taken++;
    this.emit('taken', {});
    this.hp -= 1;
    this.bite(null, cause);
    for (const x of this.monsters) if (x.state === 'coming') x.u = Math.max(0, x.u - 0.2);
  }

  endFreeze() {
    const f = this.freeze;
    f.on = false;
    if (f.again > 0) { f.again--; f.after = this.phaseT + 4; } else f.done = true;
  }

  updateFreeze(dt) {
    const f = this.freeze;
    if (!f || f.done) return false;
    if (!f.on) {
      // DON'T MOVE never lands on top of an entrance: something has to have been seen coming for 1.2 s first
      if (this.phaseT < f.after || !this.monsters.some((x) => x.state === 'coming' && (x.from === 'dark' || x.t > (LEAD[x.from] ?? 0.8) + 1.2))) return false;
      f.on = true; f.t = 0; f.give = 0; f.grace = 1.3; f.baited = 0;
      this.emit('freeze');
      return true;
    }
    if (f.grace > 0) { f.grace -= dt; return true; }
    const bad = this.motion > MOVE_LIMIT || this.noise > NOISE_LIMIT;
    f.give = bad ? f.give + dt : Math.max(0, f.give - dt * 0.6);
    if (f.give >= GIVE) { if (this.spare(f)) return true; this.caught(this.noise > NOISE_LIMIT ? 'heard' : 'moved'); return true; }
    f.t += dt;
    this.bait(f, f.t / f.hold);
    if (f.t >= f.hold && !bad) { this.endFreeze(); this.stats.held++; this.emit('held'); }
    return true;
  }

  // the things it does to make you move
  bait(e, k) {
    if (this.floor === 0) return;   // the first floor never tricks you: the rule is learnt before it is tested
    const at = [0.3, 0.6];
    const i = e.baited || 0;
    if (i < at.length && k >= at[i]) { e.baited = i + 1; this.emit('bait', { kind: i ? 'turn' : 'lunge' }); }
  }

  // A blade crossed these zones of this monster.
  slash(id, zones, stab = 0) {
    if (this.paused || OVER.includes(this.phase)) return 'no';
    if (this.freeze?.on) { if (this.freeze.grace > 0) return 'no'; this.caught('moved'); return 'taken'; }
    if (this.recover > 0) return 'no';
    const mon = this.monsters.find((x) => x.id === id);
    if (!mon || mon.state === 'pending' || mon.state === 'dead' || mon.state === 'leave' || mon.cool > 0) return 'no';
    if (mon.mode === 'still') { if (mon.state !== 'opening') { this.take(mon, 'moved'); return 'taken'; } mon.mode = 'fight'; this.phase = 'fight'; if (mon.state === 'opening') { mon.state = 'coming'; mon.t = 0; mon.u = 0.75; mon.reach = 3; this.enc = null; } }   // a cut in the opening must not leave it standing with its back turned (review 12-25, MOVE-4)
    const kd = KINDS[mon.kind];
    if (kd.armoured) {   // plates: only the back of the neck, and only while it sleeps or is stumbling
      if (zones.includes('head') && (mon.mode === 'sleep' || mon.exposed > 0)) { mon.mode = 'fight'; mon.state = 'coming'; mon.hp = 1; this.phase = 'fight'; this.enc = null; this.emit('neckcut', { m: mon }); }
      else { mon.cool = 0.35; this.emit('clang', { m: mon }); if (mon.mode === 'sleep') { this.wake(mon); return 'woke'; } return 'no'; }
    }
    if (kd.blind) {
      if (mon.bphase === 'listen') { this.blindSwing(mon); return 'no'; }   // it heard the cut
      if (mon.bphase !== 'exposed') return 'no';
      zones = ['torso']; stab = 1; mon.cool = 0.2; mon.u = Math.max(0, mon.u - 0.012);
    }
    if (mon.mode === 'sleep') { this.wake(mon); return 'woke'; }
    const small = KINDS[mon.kind].small;
    if (small && KINDS[mon.kind].rig === 'any') zones = ['torso'];
    const body = !small && this.strict && zones.every((z) => z === 'torso');
    mon.cool = body ? 0.6 : 0.16;
    let dmg = 0;
    const severed = [];
    for (const z of zones) {
      dmg = Math.max(dmg, z === 'torso' && KINDS[mon.kind].ribbed ? 0 : z === 'torso' && this.strict ? 1 : DAMAGE[z] || 1);
      if (z === 'torso' || mon.lost[z]) continue;
      if (z === 'head') continue;
      mon.lost[z] = true; severed.push(z);
      this.stats.limbs++;
      if (z === 'lLeg' || z === 'rLeg') mon.crawling = true;
    }
    mon.hp -= small ? mon.hp : stab || dmg + Math.max(0, severed.length - 1);
    if (mon.hp <= 0) {
      if (zones.includes('head') && !mon.lost.head) { mon.lost.head = true; severed.push('head'); this.stats.heads++; }
      mon.state = 'dead'; mon.t = 0;
      this.stats.kills++;
      this.emit('kill', { m: mon, zones, severed });
      return 'kill';
    }
    mon.stagger = body ? 0.08 : 0.4;
    if (!body) {
      mon.u = Math.max(0, mon.u - 0.07);
      if (mon.state === 'strike') mon.t = Math.max(0, mon.t - 0.4);
    }
    this.emit('hurt', { m: mon, zones, severed });
    return 'hit';
  }

  bite(mon, cause = 'reached') {
    this.hp--;
    this.lastCause = cause;
    this.emit('bite', { m: mon, hp: this.hp, cause });
    if (this.hp <= 0) { this.hp = 0; this.phase = 'dead'; this.emit('dead', { m: mon }); }
  }

  // it saw you move, or heard you
  take(mon, cause = 'moved') {
    mon.state = 'dead'; mon.t = 0; mon.vanish = true;
    this.stats.taken++;
    this.emit('taken', { m: mon });
    this.hp -= 1;
    this.bite(mon, cause);
    if (this.phase !== 'dead') { this.phase = 'clear'; this.phaseT = 0; }
    this.enc = null;
  }

  wake(mon) {
    this.lastCause = null;
    mon.mode = 'fight'; mon.state = 'coming'; mon.t = 0; mon.u = 0; mon.reach = (KINDS[mon.kind].armoured ? 1.7 : 2.6) * this.ease;
    this.phase = 'fight'; this.phaseT = 0; this.enc = null;
    this.emit('wake', { m: mon });
    this.emit('jump', { m: mon });
  }

  startBeat(b) {
    this.beat++;
    this.monsters = [];
    if (b.dark) {
      // the lights are out. they only move while your torch is off them
      this.phase = 'dark'; this.phaseT = 0; this.enc = { dark: true };
      this.freeze = b.freeze ? { after: b.freeze.after, hold: b.freeze.hold, again: b.freeze.again || 0, on: false, done: false } : null;
      const kinds = Object.keys(KINDS).filter((k) => KINDS[k].small && !KINDS[k].swarm);
      let after = 1.4;
      for (let k = 0; k < b.dark.n; k++) {
        const kind = kinds[this.rand() * kinds.length | 0], f = KINDS[kind].froms;
        this.spawn(m(kind, f[this.rand() * f.length | 0], after, 6 + this.rand() * 3), { lit: false, heat: 0 });
        after += 0.8 + this.rand() * 1.6;
      }
      this.emit('dark');
      return;
    }
    if (b.spiders) {
      this.phase = 'fight'; this.phaseT = 0; this.nips = 0;
      this.freeze = b.freeze ? { after: b.freeze.after, hold: b.freeze.hold, again: b.freeze.again || 0, on: false, done: false } : null;
      const f = KINDS.spider.froms;
      for (let k = 0; k < b.spiders; k++) this.spawn(m('spider', f[this.rand() * f.length | 0], 0.3 + this.rand() * 2.6, 4.6 + this.rand() * 4.2));
      this.emit('fight');
      this.emit('spiders', { n: b.spiders });
      return;
    }
    this.freeze = b.fight && b.freeze ? { after: b.freeze.after, hold: b.freeze.hold, again: b.freeze.again || 0, on: false, done: false } : null;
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
      this.enc = { id: mon.id, hold: b.still.hold, t: 0, give: 0, grace: 1.3 };
      this.emit('still', { m: mon });
    } else if (b.creep) {
      this.phase = 'creep'; this.phaseT = 0;
      const mon = this.spawn({ kind: b.creep.kind, from: 'sleep', after: 0, reach: 4 }, { mode: 'sleep', ahead: b.creep.length + 1.2 });
      mon.lane = KINDS[mon.kind].armoured ? 0 : this.rand() < 0.5 ? -1 : 1;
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

  blindSwing(mon) {
    mon.bphase = 'swing'; mon.bt = 0; mon.state = 'strike'; mon.t = 0; this.emit('blindswing', { m: mon });
  }

  updateBlind(mon, dt) {
    mon.bt = (mon.bt || 0) + dt;
    if (!mon.bphase) { mon.bphase = 'listen'; mon.bt = 0; this.emit('blindlisten', { m: mon }); }
    if (mon.bphase === 'listen') {
      if (mon.bt > 0.5 && (this.motion > 0.5 || this.noise > NOISE_LIMIT)) { this.blindSwing(mon); return; }
      if (mon.bt >= 2.4) { mon.bphase = 'exposed'; mon.bt = 0; mon.state = 'coming'; this.emit('blindturn', { m: mon }); }
    } else if (mon.bphase === 'exposed') {
      mon.u = Math.min(1, mon.u + dt * 0.012);
      if (mon.bt >= 2.6) { mon.bphase = 'listen'; mon.bt = 0; mon.u = Math.min(1, mon.u + 0.1); this.emit('blindlisten', { m: mon }); if (mon.u >= 1) this.blindSwing(mon); }
    } else if (mon.bphase === 'swing') {
      if (mon.bt >= WINDUP * this.ease) { this.bite(mon, 'blind'); if (this.phase === 'dead') return; mon.state = 'coming'; mon.bphase = 'listen'; mon.bt = -0.8; mon.u = Math.min(0.9, mon.u); this.emit('blindlisten', { m: mon }); }
    }
  }

  updateMonster(mon, dt) {
    if (mon.cool > 0) mon.cool -= dt;
    if (mon.exposed > 0) mon.exposed -= dt;
    if (mon.state === 'pending') {
      if ((mon.wait -= dt) <= 0) {
        mon.state = mon.mode === 'still' ? 'staring' : mon.mode === 'sleep' ? 'asleep' : 'coming'; mon.t = 0;
        // a creature that comes at you is heard before it can hurt: for this long it is on its way in and cannot reach you
        if (mon.mode === 'fight' && !KINDS[mon.kind].swarm) mon.stagger = Math.max(mon.stagger, LEAD[mon.from] ?? 0.8);
        this.emit(mon.mode === 'fight' ? 'jump' : 'appear', { m: mon });
      }
      return;
    }
    mon.t += dt;
    if (mon.mode !== 'fight' || mon.state === 'dead') return;
    if (!KINDS[mon.kind].small && !(mon.slot >= 0)) mon.slot = this.placeFor(mon);
    if (mon.stagger > 0) { mon.stagger -= dt; return; }
    if (KINDS[mon.kind].blind) { if (mon.state !== 'dead') this.updateBlind(mon, dt); return; }
    if (this.phase === 'dark' && (mon.state === 'coming' || mon.state === 'strike')) {
      if (mon.lit && this.torchStill < TORCH_HOLD) {
        // caught in the beam it locks up. hold it there long enough and it bolts back
        mon.heat += dt;
        if (mon.heat > 1.5) { mon.heat = 0; mon.u = Math.max(0, mon.u - 0.3); mon.state = 'coming'; mon.t = 0; mon.stagger = 0.5; this.emit('recoil', { m: mon }); }
        else if (mon.state === 'strike') mon.t = Math.max(0, mon.t - dt);
        return;
      }
      mon.heat = Math.max(0, mon.heat - dt * 0.5);
    }
    if (mon.state === 'coming') {
      const k = KINDS[mon.kind];
      const hunt = k.hears ? (this.noise > NOISE_LIMIT ? k.hears : 0.75) : k.hunts && this.motion > 0.5 ? k.hunts : 1;
      mon.u = Math.min(1, mon.u + dt / mon.reach * (mon.crawling ? 0.5 : 1) * hunt);
      if (mon.slot === -1) mon.u = Math.min(mon.u, WAIT_U);
      if (k.armoured && !mon.stumbled && mon.u >= 0.62) { mon.stumbled = true; mon.exposed = 0.95; mon.stagger = 0.95; this.emit('stumble', { m: mon }); return; }
      if (mon.u >= 1) { mon.state = 'strike'; mon.t = 0; this.emit('lunge', { m: mon }); }
    } else if (mon.state === 'strike' && KINDS[mon.kind].swarm) {
      if (mon.t >= 0.45 * this.ease) {
        mon.state = 'dead'; mon.t = 0; mon.vanish = true;
        this.emit('nip', { m: mon });
        if (++this.nips % NIPS === 0) this.bite(mon, 'spiders');
      }
    } else if (mon.state === 'strike' && mon.t >= WINDUP * this.ease) {
      if (KINDS[mon.kind].boss) {
        // it does not spend itself on one bite: it throws you off and comes again
        mon.state = 'coming'; mon.t = 0; mon.u = 0.3; mon.stagger = 0.9;
      } else { mon.state = 'dead'; mon.t = 0; mon.vanish = true; }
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
    if (this.recover > 0) this.recover -= dt;
    for (const k in this.cd) if (this.cd[k] > 0) this.cd[k] -= dt;
    if ((this.phase === 'fight' || this.phase === 'dark') && this.updateFreeze(dt)) return;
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
    if (this.phase === 'dark') {
      this.phaseT += dt;
      if (this.monsters.every((x) => x.state === 'dead')) { this.phase = 'clear'; this.phaseT = 0; this.enc = null; this.emit('lights'); }
    } else if (this.phase === 'fight') {
      this.phaseT += dt;
      if (this.monsters.every((x) => x.state === 'dead')) { this.phase = 'clear'; this.phaseT = 0; this.emit('clear'); }
    } else if (this.phase === 'still') {
      const e = this.enc, mon = this.monsters.find((x) => x.id === e.id);
      if (mon.state === 'pending') return;
      if (mon.state === 'staring') {
        if (e.grace > 0) { e.grace -= dt; return; }
        const bad = this.motion > MOVE_LIMIT || this.noise > NOISE_LIMIT;
        e.give = bad ? e.give + dt : Math.max(0, e.give - dt * 0.6);
        if (e.give >= GIVE) { if (this.spare(e)) return; this.take(mon, this.noise > NOISE_LIMIT ? 'heard' : 'moved'); return; }
        e.t += dt;
        this.bait(e, e.t / e.hold);
        if (e.t >= e.hold && !bad) {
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
          e.p = Math.min(KINDS[mon.kind].armoured ? 0.93 : 1, e.p + dt * 0.95 / e.length);   // Type Z is not passed: you stop behind it, and cut it or wake it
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
