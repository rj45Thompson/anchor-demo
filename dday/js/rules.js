// D-Day's rules: no DOM, no three.js. main.js draws them, dday.test.mjs checks them.
// Angles are radians. az 0 is the bomber's nose, positive to the right (starboard); el 0 is level, positive up.

import {journey} from './journey.js';

export const D2R = Math.PI / 180;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const STATIONS = {
  // pivot: where the gunner's eye is, in the bomber's frame (x right, y up, z toward the tail, metres)
  ball: {name: 'BALL TURRET', key: '1', pivot: [0, -3.45, 1.6], az: null, el: [-90 * D2R, 4 * D2R], home: [95 * D2R, -12 * D2R], slew: 2.3, ammo: 1000},
  top: {name: 'TOP TURRET', key: '2', pivot: [0, 2.25, -4.6], az: null, el: [-3 * D2R, 85 * D2R], home: [-55 * D2R, 16 * D2R], slew: 2.1, ammo: 1100},
  tail: {name: 'TAIL GUNS', key: '3', pivot: [0, 0.6, 14.5], az: [180 * D2R, 62 * D2R], el: [-32 * D2R, 42 * D2R], home: [180 * D2R, 6 * D2R], slew: 2.8, ammo: 1000},
};
export const ORDER = ['ball', 'top', 'tail'];

// keep an aim inside what a mount can reach. az: null turns all the way round; [centre, half] is a cone.
export function clampAim(st, az, el) {
  let a = wrap(az);
  if (st.az) a = wrap(st.az[0] + clamp(wrap(a - st.az[0]), -st.az[1], st.az[1]));
  return {az: a, el: clamp(el, st.el[0], st.el[1])};
}

// the turret's motor: the guns follow the wanted aim no faster than the mount turns
export function slew(cur, want, rate, dt) {
  const k = 1 - Math.exp(-18 * dt), max = rate * dt;
  const da = wrap(want.az - cur.az), de = want.el - cur.el;
  return {az: wrap(cur.az + clamp(da * k, -max, max)), el: cur.el + clamp(de * k, -max, max)};
}

export function dirOf(az, el) {
  return [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];
}

export const GUN = {rate: 13, speed: 880, heatShot: 0.011, cool: 0.2, coolLocked: 0.26, clearHeat: 0.55, tracerEvery: 5};

// the guard raid's guns: a jam is what comes of holding the trigger down for nine seconds; bursts never do it, and in the first 40 seconds nothing does (she only gets hot). From WARM on the barrels glow and hiss.
export const GUARD_GUN = {...GUN, heatShot: 1 / 120, cool: 0.26}, GREEN_GUN = {...GUARD_GUN, cap: 0.75}, GREEN = 40, WARM = 0.6;
export const guardGun = (t) => (t < GREEN ? GREEN_GUN : GUARD_GUN);
export const newGun = (ammo) => ({ammo, heat: 0, locked: false, t: 0, shots: 0});

// one frame of a twin mount. Returns how many rounds (pairs) left the barrels.
export function stepGun(g, firing, dt, o = GUN) {
  let n = 0;
  if (firing && !g.locked && g.ammo > 0) {
    g.t -= dt;
    while (g.t <= 0 && !g.locked && g.ammo > 0) {
      g.t += 1 / GUN.rate; n++; g.shots++;
      g.ammo = Math.max(0, g.ammo - 2);
      g.heat = Math.min(o.cap ?? 1, g.heat + o.heatShot);
      if (g.heat >= 1) g.locked = true;
    }
  } else g.t = Math.max(0, g.t - dt);
  if (!firing || g.locked || g.ammo <= 0) g.heat = Math.max(0, g.heat - (g.locked ? o.coolLocked : o.cool) * dt);
  return n;
}

// an overheated mount is jammed (locked), and stays jammed however cold it gets, until somebody clears it (jam.js)
export function clearJam(g) {
  Object.assign(g, {locked: false, jam: null, called: false, heat: Math.min(g.heat, GUN.clearHeat), t: 0.12});
}

// the combat box around our ship (we are at 0,0,0; nose to -z). kind is a key in planes.js.
export function formation() {
  const out = [];
  const vee = (kind, x, y, z, s) => out.push({kind, x, y, z}, {kind, x: x - s, y: y + 8, z: z + s * 0.8}, {kind, x: x + s, y: y - 8, z: z + s * 0.8});
  // lead squadron: our two wingmen
  // tight, the way a combat box was flown: the wingmen are big in the glass
  out.push({kind: 'b17', x: -40, y: 6, z: -30}, {kind: 'b17', x: 43, y: -5, z: 27});
  vee('b17', 96, 42, -112, 46);
  vee('b17', -110, -38, 84, 46);
  vee('b17', 14, -74, 176, 46);
  vee('b17', -44, 84, 224, 46);
  // a Liberator group off to starboard
  vee('b24', 620, 150, -240, 70);
  vee('b24', 780, 95, -10, 70);
  vee('b24', 690, 225, 220, 70);
  // the next box, far off to port
  vee('b17', -900, -30, -500, 80);
  vee('b17', -1080, 70, -250, 80);
  return out;
}

// escort fighters: each flies a slow weave around an anchor
export function escorts() {
  return [
    {kind: 'p51', x: -210, y: 150, z: -90, r: 70, w: 0.21, p: 0},
    {kind: 'p51', x: -260, y: 165, z: -30, r: 70, w: 0.21, p: 0.5},
    {kind: 'p38', x: 300, y: 230, z: 120, r: 95, w: 0.17, p: 2},
    {kind: 'p38', x: 365, y: 245, z: 190, r: 95, w: 0.17, p: 2.4},
    {kind: 'p47', x: 60, y: -230, z: -360, r: 120, w: 0.14, p: 4},
    {kind: 'p47', x: 135, y: -215, z: -300, r: 120, w: 0.14, p: 4.4},
    {kind: 'spitfire', x: -420, y: -130, z: 330, r: 110, w: 0.18, p: 1},
    {kind: 'spitfire', x: -350, y: -115, z: 400, r: 110, w: 0.18, p: 1.4},
  ];
}

// ---- the fighters. Positions and velocities are in the bomber's frame, metres and metres a second.
export const ENEMY = {speed: 185, hp: {bf109: 12, fw190: 16}, radius: 8, spawn: 1900, fireFrom: 720, fireTo: 170, breakAt: 165, dps: 0.8, fall: 6.5};
// a firing fighter does not hit with every burst: a burst every BURST s lands with chance HIT_P (the rest go past), and a landed one costs HIT_DMG.
// Expected damage is 0.55 per second of fire, under the old steady 0.8: the ship takes it in jolts, not a steady drain.
export const BURST = 0.3, HIT_P = 0.42, HIT_DMG = 0.4;
export const TARGET_AT = 360;   // seconds from the start of the run to the drop
export const FLAK = {from: 208, perSec: [2, 8], nearChance: 0.0125, hit: [3, 6]};
export const FALL_TIME = 11, LOST_TIME = 5;

// The first two attacks teach the guns: slower, straighter, closer in before they break, fewer hits to bring down, and worse shots. From the third on, full strength.
export const EASY = [
  {speed: 0.7, hp: 0.5, aim: 0.3, weave: 0.25, breakAt: 105},
  {speed: 0.84, hp: 0.7, aim: 0.6, weave: 0.6, breakAt: 130},
];
export const WAVES = [
  // two at a time for the first two minutes
  {t: 0.5, spawn: 850, kind: 'bf109', n: 2, az: 0, el: 22, call: 'Bandits, {}'},
  {t: 55, kind: 'fw190', n: 2, az: 95, el: 6, call: 'Focke-Wulfs, {}. Damn it'},
  {t: 98, kind: 'bf109', n: 2, az: -85, el: -34, call: 'Coming up under us, {}'},
  {t: 142, kind: 'fw190', n: 3, az: 180, el: 10, call: 'Three of the bastards on our tail, {}'},
  {t: 190, kind: 'bf109', n: 3, az: 35, el: -55, call: 'Damn. {}, climbing at us'},
  {t: 238, kind: 'fw190', n: 4, az: -30, el: 38, call: 'Four of them, {}'},
  {t: 288, kind: 'bf109', n: 4, az: 165, el: -18, call: 'Here come the last of the bastards, {}'},
];

// Shooting has to matter: whoever shoots nobody never sees the target, an average gunner mostly does (tests/average.mjs flies it a hundred times).
// passes: how often an attacker comes back while nobody shoots him down. mend: what the crew patches up after an attack, times the share of it that was shot down
// lone: what each lone fighter shot down gives the crew time to patch. again: a raid tried again starts with no more damage than this,
// if he has shot down at least earn fighters: trying again must not carry somebody home who does not shoot
export const RAID = {passes: 3, mend: 14, lone: 0.4, rate: 2.5, again: 35, earn: 3};

export function makeRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = s + 0x6D2B79F5 >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// a clear sky does not stay clear for long: after this many seconds with nobody to shoot, the clock runs on to the next contact
export const LULL = 6;
// somebody to shoot at: not falling, and not on his way home for good
const inTheFight = (e) => e.state !== 'down' && !e.lone && !(e.state === 'away' && e.passes <= 1 && len3(e.p) > 1300);
export function stepLull(b, dt) {
  b.lull = b.phase === 'run' && !b.enemies.some(inTheFight) ? b.lull + dt : 0;
  if (b.lull < LULL) return;
  const to = skipTo(b);
  if (to !== null) { b.t = to; b.lull = 0; }
}

export function newBattle(seed = 1944) {
  return {squad: newSquad(seed), shame: null, lull: 0, t: 0, wave: 0, enemies: [], nextId: 1, rnd: makeRandom(seed), flakRnd: makeRandom(seed + 7), hitRnd: makeRandom(seed + 13), engRnd: makeRandom(seed + 29), eng: [0, 1, 2, 3].map(() => ({s: 'ok', t: 0, tried: false})), manual: false, flakT: 0, phase: 'run', phaseT: 0, downed: [], kills: 0, hits: 0, damage: 0};
}

const len3 = (v) => Math.hypot(v[0], v[1], v[2]);

function launch(b, w, i, easy = null, wave = b.wave - 1) {
  const az = (w.az + (b.rnd() - 0.5) * 36) * D2R, el = (w.el + (b.rnd() - 0.5) * 16) * D2R;
  const d = dirOf(az, el), r = (w.spawn || ENEMY.spawn) + i * 260;
  b.enemies.push({id: b.nextId++, kind: w.kind, wave, easy, hp: Math.round(ENEMY.hp[w.kind] * (easy?.hp ?? 1)), hp0: Math.round(ENEMY.hp[w.kind] * (easy?.hp ?? 1)), p: d.map((c) => c * r), v: d.map((c) => -c * ENEMY.speed * (easy?.speed ?? 1)),
    state: 'run', passes: RAID.passes + (b.rnd() < 0.4 ? 1 : 0), aim: [(b.rnd() - 0.5) * 70, (b.rnd() - 0.5) * 50, (b.rnd() - 0.5) * 70], t: 0, firing: false, ph: b.rnd() * 7});
}

// ---- the full sky. Between and under the attacks lone fighters keep coming, one after another, from ahead of the gun the player is on: each closes in from the dark, flies
// level with us a wingspan or ten away for a few seconds, where he is big and can be hit, and breaks off. They shoot badly: they are there to be shot at.
export const SKY = {from: 14, every: [2, 3.4], most: 2, spawn: 1500, near: [60, 88], stay: [4, 6.5], arc: 34, big: 130, bare: 0.1, side: 300, want: 2, follow: 0.22, easy: {speed: 1, hp: 1, aim: 0.1, weave: 1, breakAt: 0}};
export function stepSky(b, dt, look) {
  if (b.phase !== 'run' || b.t < SKY.from || b.t > TARGET_AT - 8) return null;
  b.skyRnd ||= makeRandom(b.enemies.length + 4111); const r = b.skyRnd, mix = ([lo, hi]) => lo + r() * (hi - lo);
  b.skyIn = (b.skyIn ?? 0) - dt;
  const half = look.half ?? 0.8, turn = (a) => Math.atan2(Math.sin(a), Math.cos(a)), off = (e) => Math.abs(turn(Math.atan2(e.p[0], -e.p[2]) - look.az)), rise = (e) => Math.abs(Math.asin(clamp(e.p[1] / (len3(e.p) || 1), -1, 1)) - look.el);
  let close = 0;
  for (const e of b.enemies) {
    if (e.state === 'down') continue;
    const inView = off(e) < half * 0.92 && rise(e) < 0.42, d = len3(e.p);
    let counts = inView && d < SKY.big;
    if (!e.pace) { if (counts) close++; continue; }
    e.seenFor = inView ? (e.seenFor || 0) + dt : 0;   // he does not shoot before the gunner has had him in view for a moment
    // his place beside us keeps to where the gunner looks: he slides back in when the gun has swung away from him
    const o = turn(e.pace.az - look.az), ho = look.el - e.pace.el;
    if (Math.abs(o) > half * 0.6) e.pace.az -= Math.sign(o) * SKY.follow * dt;
    if (Math.abs(ho) > 0.25) e.pace.el = clamp(e.pace.el + Math.sign(ho) * SKY.follow * dt, -1.1, 1.1);
    if (Math.abs(turn(e.pace.az - look.az)) < half * 0.8 && d < SKY.side * 1.1) counts = true;
    if (counts) close++;
  }
  b.skyBare = close >= SKY.want ? 0 : (b.skyBare || 0) + dt;
  // fewer than two close in view or about to be (one is shot down in two seconds, and the next needs two to arrive): the next one sweeps in from just outside the edge of the glass, on the side the gun is turning to
  const swing = turn(look.az - (b.skyLook ?? look.az)); b.skyLook = look.az; if (Math.abs(swing) > 0.002) b.skySide = Math.sign(swing);
  if (b.skyBare > SKY.bare && b.enemies.length < 9 && b.enemies.filter((e) => e.lone && e.state === 'run').length < SKY.most + 1) {
    b.skyBare = 0; b.skyIn = Math.max(b.skyIn, 1.2);
    const s = b.skySide || (r() < 0.5 ? -1 : 1);
    return lone(b, r, look.az + s * (half + 0.3), clamp(look.el + (r() - 0.5) * 0.3, -1.1, 1.1), SKY.side, look.az + s * half * (0.1 + r() * 0.35), mix);
  }
  const here = b.enemies.filter((e) => e.lone && e.state === 'run').length;
  if (b.skyIn > 0 || here >= SKY.most || b.enemies.length >= 9) return null;
  b.skyIn = mix(SKY.every);
  const az = look.az + (r() - 0.5) * 2 * SKY.arc * D2R, el = clamp(look.el + (r() - 0.5) * 24 * D2R, -1.1, 1.1);
  return lone(b, r, az, el, SKY.spawn, az + (r() - 0.5) * 0.35, mix);
}
// one lone fighter: from az, el and this far out, to his place beside us at toAz
function lone(b, r, az, el, from, toAz, mix) {
  const d = dirOf(az, el), kind = r() < 0.5 ? 'bf109' : 'fw190', hp = Math.round(ENEMY.hp[kind] * SKY.easy.hp);
  const e = {id: b.nextId++, kind, lone: true, easy: SKY.easy, hp, hp0: hp, p: d.map((c) => c * from), v: d.map((c) => -c * 260), state: 'run', passes: 1, aim: [0, 0, 0], t: 0, firing: false, ph: r() * 7,
    pace: {az: toAz, el, dist: mix(SKY.near), stay: mix(SKY.stay), slide: (r() < 0.5 ? -1 : 1) * (0.05 + r() * 0.07)}};
  b.enemies.push(e);
  return e;
}
// a lone fighter's way in: fast from far, easing to our own speed at his place beside us, sliding slowly across. True when he has had enough.
function stepPace(e, dt) {
  const w = e.pace; w.az += w.slide * dt;
  const at = dirOf(w.az, w.el).map((c, k) => c * w.dist + (k === 1 ? Math.sin(e.t * 1.1 + e.ph) * 7 : Math.cos(e.t * 0.8 + e.ph) * 6)), to = at.map((c, k) => c - e.p[k]), l = len3(to) || 1, sp = Math.min(300, l * 1.1);
  for (let k = 0; k < 3; k++) e.v[k] += (to[k] / l * sp - e.v[k]) * Math.min(1, 2.6 * dt);
  // beside us he flies the way we fly, whatever his drift against us is: the nose is his speed through the air
  const near = clamp(1 - (l - 60) / 340, 0, 1); e.nose = [e.v[0], e.v[1], e.v[2] - 150 * near];
  return l < 45 && (w.stay -= dt) <= 0;
}

// one frame of the air battle. Returns what happened, for the screen and the sound.
export function stepBattle(b, dt) {
  const ev = [];
  if (b.phase === 'won' || b.phase === 'dead') return ev;
  b.t += dt;
  stepSquad(b, dt, ev);
  if (b.phase === 'run') {
    stepEngines(b, dt, ev);
    mend(b, dt, ev);
    if (b.damage >= 100) { b.damage = 100; b.phase = 'lost'; b.phaseT = 0; ev.push({type: 'lost'}); }
    else if (b.t >= TARGET_AT) { b.phase = 'drop'; b.phaseT = 0; ev.push({type: 'drop'}); }
    else if (b.t >= FLAK.from) flak(b, dt, ev);
  } else if (b.phase === 'shot') stepShot(b, dt, ev);
  else {
    b.phaseT += dt;
    if (b.phase === 'drop' && b.phaseT >= FALL_TIME) { b.phase = 'won'; ev.push({type: 'end'}); }
    if (b.phase === 'lost' && b.phaseT >= LOST_TIME) { b.phase = 'dead'; ev.push({type: 'end'}); }
  }
  while (b.phase !== 'shot' && b.wave < WAVES.length && b.t >= WAVES[b.wave].t) {
    const w = WAVES[b.wave++]; (b.waves ||= {})[b.wave - 1] = {n: w.n, down: 0};
    for (let i = 0; i < w.n; i++) launch(b, w, i, EASY[b.wave - 1]);
    // the call gives the clock the leader is really at
    ev.push({type: 'wave', call: waveCall(w, b.enemies[b.enemies.length - w.n].p)});
  }
  for (let i = b.enemies.length - 1; i >= 0; i--) {
    const e = b.enemies[i];
    e.t += dt; e.firing = false;
    if (e.state === 'down') {
      e.v[1] -= 42 * dt;
      e.fallT += dt;
      if (e.fallT >= ENEMY.fall) { ev.push({type: 'boom', p: [...e.p]}); b.enemies.splice(i, 1); continue; }
    } else {
      const d = len3(e.p);
      if (e.state === 'run') {
        // steer for a point beside our ship, weaving a little
        // or, for a few seconds, at one of the other bombers in the box
        const prey = e.prey !== undefined && e.prey !== null ? b.squad.ships.find((s) => s.id === e.prey) : null;
        if (prey && ((e.preyT -= dt) <= 0 || prey.state === 'gone')) e.prey = null;
        const to = (prey ? prey.pos : e.aim).map((c, k) => c - e.p[k]), l = len3(to) || 1;
        const done = e.pace && stepPace(e, dt);
        if (!e.pace) for (let k = 0; k < 3; k++) e.v[k] += (to[k] / l * ENEMY.speed * (e.easy?.speed ?? 1) - e.v[k]) * Math.min(1, 1.6 * dt);
        const wv = e.pace ? 0 : e.easy?.weave ?? 1;
        e.v[0] += Math.sin(e.t * 1.9 + e.ph) * 26 * wv * dt; e.v[1] += Math.cos(e.t * 1.5 + e.ph) * 20 * wv * dt;
        if (b.phase === 'run' && prey) e.firing = l < 1300;
        else if (b.phase === 'run' && d < ENEMY.fireFrom && d > ENEMY.fireTo && (!e.lone || e.seenFor > 0.7)) { e.firing = true; e.burst = (e.burst || 0) - dt; if (e.burst <= 0) { e.burst += BURST; if (b.hitRnd() < HIT_P * (e.easy?.aim ?? 1)) { b.damage += HIT_DMG * (0.6 + b.hitRnd() * 0.8); ev.push({type: 'hit'}); } } }
        if (e.pace ? done : d < (e.easy?.breakAt ?? ENEMY.breakAt) || l < 40) {
          e.prey = null;
          e.state = 'away'; e.t = 0;
          const s = b.rnd() < 0.5 ? -1 : 1, out = [e.v[0] * 0.55 + s * 120, (e.p[1] < 0 ? -1 : 1) * 95, e.v[2] * 0.55], ol = len3(out);
          e.out = out.map((c) => c / ol * ENEMY.speed * (e.easy?.speed ?? 1) * 1.12);
          if (e.pace) { const o = e.p.map((c, k) => c / (d || 1) * 0.8 + (k === 1 ? (e.p[1] < 0 ? -0.6 : 0.6) : 0) + (k === 2 ? 0.7 : 0)), ol2 = len3(o); e.out = o.map((c) => c / ol2 * 230); e.pace = e.nose = null; }   // up or down and away behind, never through us
          ev.push({type: 'pass', id: e.id});
        }
      } else {
        for (let k = 0; k < 3; k++) e.v[k] += (e.out[k] - e.v[k]) * Math.min(1, 2.4 * dt);
        if (e.lone && d > 1500) { b.enemies.splice(i, 1); continue; }
        if (d > 1500 && e.t > 3) {
          if (--e.passes > 0) { e.state = 'run'; e.t = 0; e.aim = [(b.rnd() - 0.5) * 70, (b.rnd() - 0.5) * 50, (b.rnd() - 0.5) * 70]; }
          else if (d > 2400) { b.enemies.splice(i, 1); continue; }
        }
      }
    }
    for (let k = 0; k < 3; k++) e.p[k] += e.v[k] * dt;
  }
  return ev;
}

// once nobody of an attack is left (shot down, or gone home) the crew patches holes, as much as the share of it the gunner got
function mend(b, dt, ev) {
  for (const k in b.waves || {}) {
    if (b.enemies.some((e) => e.wave === +k && e.state !== 'down')) continue;
    const w = b.waves[k]; delete b.waves[k];
    const much = Math.min(b.damage, RAID.mend * w.down / w.n);
    if (much >= 1) { b.mending = (b.mending || 0) + much; ev.push({type: 'mend', much, all: w.down === w.n}); }
  }
  if (b.mending > 0) { const x = Math.min(b.mending, RAID.rate * dt, b.damage); b.damage -= x; b.mending = b.damage > 0 ? b.mending - x : 0; }
}

// the raid as it stands, kept when an attack begins, and taken up again after the ship is lost: everything is copied, the dice go on rolling
const copyOf = (v) => (Array.isArray(v) ? v.map(copyOf) : v && Object.getPrototypeOf(v) === Object.prototype ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, copyOf(x)])) : v);
export const saveRaid = (b, crew = null) => copyOf({b, crew});
export function takeUp(save) {
  const {b, crew} = copyOf(save);
  if (b.kills >= RAID.earn) b.damage = Math.min(b.damage, RAID.again); b.mending = 0; b.lull = 0;
  b.eng.forEach((e, k) => { if (b.damage < ENG_AT[k]) Object.assign(e, {s: 'ok', t: 0, tried: false}); });
  return {b, crew};
}

// while the sky is clear the gunner may skip ahead. Where to, or null if there is nothing to skip:
// never past the next wave's approach, and never past the start of the flak.
export function skipTo(b) {
  if (b.phase !== 'run' || b.t < 5 || b.t >= FLAK.from || b.enemies.some(inTheFight)) return null;
  const wave = WAVES[b.wave], to = Math.min(wave ? wave.t - 1 : FLAK.from, FLAK.from);
  return to - b.t > 3 ? to : null;
}

function flak(b, dt, ev) {
  const k = (b.t - FLAK.from) / (TARGET_AT - FLAK.from), r = b.flakRnd;
  b.flakT -= dt;
  while (b.flakT <= 0) {
    b.flakT += (0.5 + r()) / (FLAK.perSec[0] + (FLAK.perSec[1] - FLAK.perSec[0]) * k);
    const near = r() < FLAK.nearChance, dist = near ? 28 + r() * 40 : 160 + r() * 640;
    const d = dirOf(r() * Math.PI * 2, (r() - 0.5) * (near ? 2.2 : 0.9)), p = d.map((c) => c * dist);
    const hurt = near ? FLAK.hit[0] + r() * (FLAK.hit[1] - FLAK.hit[0]) : 0;
    b.damage += hurt;
    ev.push({type: 'flak', p, near});
  }
}

// how many times his real size a fighter d metres off is drawn, on a PC or a small screen; strike() uses the same number, so what is drawn is what is hit.
// PC: real size inside 250 m, d / 250 up to twice at 500 m (that keeps him the same width on the screen all the way in: he never shrinks or jumps), and a least width far out
export const SPAN = 10.5;
// SIDEWAYS: a phone held sideways shows an angle on 383 pixels where upright has 483 (390 x 844, main.js fitFov), so a far fighter there is drawn 1.26 times larger to come out the same
export const SIDEWAYS = 1.26;
// near: beside the bombers he is a hundred metres off and has to look it: at least this many times his size (js/guard.js sets it; 1 is the raid as it was)
export const NEAR = {k: 1};
export function drawnSize(d, small, held = 1) {
  const least = d * (small ? 0.046 * held : 0.015) * (1.6 - 0.2 * Math.min(1, Math.max(0, (d - 300) / 1000))) / SPAN;
  return small ? Math.max(NEAR.k, Math.min(11.2 * held, Math.max(1, least) * 1.25)) : Math.max(NEAR.k * 0.8, Math.min(11.2, Math.max(1, Math.min(2, d / 250), least)));
}
// how near a round must pass: 0.8 of the drawn half span (the last of the wing tip forgives), and never less than ENEMY.radius
export const hitRadius = (size) => Math.max(ENEMY.radius, 0.8 * SPAN / 2 * size);

// a round flew from a to c this frame: does it strike a fighter that is still flying? size(d) is how big he is drawn
export function strike(b, a, c, size = () => 1) {
  const s = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], ss = s[0] * s[0] + s[1] * s[1] + s[2] * s[2];
  for (const e of b.enemies) {
    if (e.state === 'down') continue;
    const w = [e.p[0] - a[0], e.p[1] - a[1], e.p[2] - a[2]];
    const k = ss ? clamp((w[0] * s[0] + w[1] * s[1] + w[2] * s[2]) / ss, 0, 1) : 0;
    if (Math.hypot(w[0] - s[0] * k, w[1] - s[1] * k, w[2] - s[2] * k) > hitRadius(size(Math.hypot(...e.p)))) continue;
    b.hits++;
    if (--e.hp <= 0) { e.state = 'down'; e.fallT = 0; b.kills++; if (b.waves?.[e.wave]) b.waves[e.wave].down++; else if (e.lone) b.mending = Math.min(b.damage, (b.mending || 0) + RAID.lone); b.downed.push(e.kind); return {id: e.id, kill: true, kind: e.kind, p: [...e.p]}; }
    return {id: e.id, kill: false, kind: e.kind, p: [...e.p]};
  }
  return null;
}

// where something is, the way a crew says it: "two o'clock high"
export function clockOf(p) {
  const az = Math.atan2(p[0], -p[2]), h = Math.round((az / (Math.PI * 2) * 12 + 12) % 12) || 12;
  const el = Math.atan2(p[1], Math.hypot(p[0], p[2]));
  const words = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  return `${words[h]} o'clock${el > 12 * D2R ? ' high' : el < -12 * D2R ? ' low' : ''}`;
}

export function waveCall(w, p) {
  return w.call.replace('{}', clockOf(p)).replace(/(^|\. )[a-z]/g, (m) => m.toUpperCase());
}

// ---- a tracer on the glass: how wide it may be drawn, as a share of its true width; 0 = not at all. It runs from p back along d by `back` metres and on by `ahead`.
// Nothing nearer than 8 m to the eye and nothing with an end behind it (look; null: not asked): there a hair of a line becomes a wedge over half the screen. And never more than 6 pixels wide.
// min: at least so many pixels. Our own streak is a third of a pixel at 300 m: every one was drawn and none was seen.
export const STREAK = {near: 8, px: 6, ours: 3.5, far: 2};
// ... and thinner far out, so that the end of it does not lie over the fighter he is shooting at
export const oursPx = (m) => STREAK.ours - (STREAK.ours - STREAK.far) * Math.max(0, Math.min(1, (m - 150) / 250));
export function streak(p, d, back, ahead, wide, {eye, look, f}, min = 0, max = STREAK.px) {
  const w = [p.x - eye.x, p.y - eye.y, p.z - eye.z], D = [d.x, d.y, d.z], L = look && [look.x, look.y, look.z], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], along = dot(w, D);
  if (L && (dot(w, L) - back * dot(D, L) < 0 || dot(w, L) + ahead * dot(D, L) < 0)) return 0;
  const t = Math.max(-back, Math.min(ahead, -along)), near = Math.hypot(w[0] + D[0] * t, w[1] + D[1] * t, w[2] + D[2] * t);
  return near < STREAK.near ? 0 : Math.min(Math.max(1, min * near / (f * wide)), max * near / (f * wide));
}

// ---- the instruments and the crew on the interphone

export function instruments(t, damage, eng) {
  const hurt = clamp(damage / 100, 0, 1);
  return {
    altitude: journey(t).feet + Math.sin(t * 0.13) * 140 + Math.sin(t * 0.41) * 45 - hurt * 1600,
    airspeed: 158 + Math.sin(t * 0.19 + 1) * 4 + Math.sin(t * 0.77) * 1.5 - hurt * 28 - (eng ? eng.filter((e) => e.s === 'out').length * 12 + eng.filter((e) => e.s === 'mal').length * 4 : 0),
    toTarget: Math.max(0, TARGET_AT - t),
  };
}

// which of our engines are trailing smoke (and which are alight) at this much damage. x is the nacelle, metres right of the nose.
export function engineFires(damage, eng) {
  const out = [];
  if (eng) {   // the real engines: one that is failing trails smoke, one that is lost burns once the ship is in her third stage
    eng.forEach((e, k) => { if (e.s !== 'ok') out.push({x: ENG_X[k], fire: e.s === 'out' && stageOf(damage) === 3}); });
    return out;
  }
  if (damage >= 40) out.push({x: 4.3, fire: damage >= 70});
  if (damage >= 62) out.push({x: -7.9, fire: damage >= 88});
  if (damage >= 84) out.push({x: 7.9, fire: false});
  return out;
}

// ---- damage in three stages, and the engines inside them
// stage 1 (under 33): hits and calls. stage 2 (33 to 66): engines start to fail. stage 3 (66 and up): lost engines burn and she sinks fast.
export const STAGE_AT = [33, 66];
export const stageOf = (damage) => damage >= STAGE_AT[1] ? 3 : damage >= STAGE_AT[0] ? 2 : 1;
export const ENG_X = [-7.9, -4.3, 4.3, 7.9];            // nacelle, metres right of the nose; engine one is the left outboard
export const ENG_AT = [28, 46, 62, 78];                 // the damage at which each engine malfunctions
export const MAL_AUTO = 7, MAL_MANUAL = 9, RESTART_P = 0.45;   // seconds a malfunction runs before it resolves; chance an unattended restart takes
export const ENG_WORD = ['one', 'two', 'three', 'four'];
// a malfunction resolves by restart (running again, a little damage shaken off) or is lost for good. ok=true is a restart that took.
export function restartEngine(b, k, ok, ev = []) {
  const e = b.eng[k];
  if (e.s !== 'mal') return false;
  e.t = 0; e.tried = true;
  if (ok) { e.s = 'ok'; b.damage = Math.max(0, b.damage - 3); ev.push({type: 'engine', k, to: 'ok'}); }
  else { e.s = 'out'; ev.push({type: 'engine', k, to: 'out'}); }
  return true;
}
export const enginesOut = (b) => b.eng.filter((e) => e.s === 'out').length;
function stepEngines(b, dt, ev) {
  b.eng.forEach((e, k) => {
    if (e.s === 'ok' && !e.tried && b.damage >= ENG_AT[k]) { e.s = 'mal'; e.t = 0; ev.push({type: 'engine', k, to: 'mal'}); }
    else if (e.s === 'mal' && (e.t += dt) >= (b.manual ? MAL_MANUAL : MAL_AUTO)) restartEngine(b, k, !b.manual && b.engRnd() < RESTART_P, ev);
  });
}

export const mmss = (s) => { const n = Math.ceil(s); return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); };

const SCHEDULE = [
  [0.5, 'PILOT', 'Pilot to crew. Test your guns, then keep your eyes open.'],
  [30, 'NAVIGATOR', 'Five and a half minutes to the target.'],
  [132, 'PILOT', 'Pilot to crew. We go down through this to bomb. Stay on your guns.'],
  [174, 'BALL', "I can't see a thing. I can't see our own wingtips."],
  [198, 'TAIL', 'Something was just behind us. I saw it in the lightning.'],
  [219, 'NAVIGATOR', "We're under it. That's the city. Searchlights, all over it."],
  [120, 'NAVIGATOR', 'Four minutes. That is the invasion fleet under this cloud.'],
  [180, 'NAVIGATOR', 'Three minutes to the target.'],
  [240, 'RADIO', 'Two minutes. Group says the landing craft are running in.'],
  [300, 'BOMBARDIER', 'One minute. Bomb bay doors coming open.'],
  [330, 'BOMBARDIER', 'Bombardier has the ship. Keep them off me.'],
  [350, 'BOMBARDIER', 'Ten seconds.'],
  [FLAK.from + 2, 'PILOT', 'Flak. They know we are here. Hold on to something.'],
  [TARGET_AT, 'BOMBARDIER', 'Bombs away! Bombs away!'],
].sort((a, b) => a[0] - b[0]);
const WAVE_WHO = ['TOP', 'WAIST', 'BALL', 'TAIL', 'BALL', 'PILOT', 'TAIL'];
const HURT = [
  [25, 'WAIST', "Damn it, we're taking hits back here."],
  [50, 'PILOT', 'Number three is streaming oil. Get those bastards off us!'],
  [75, 'PILOT', "She won't take much more of this."],
];
const KILLS = ['Got him! {} going down', 'Scratch one {}', '{} is on fire, he is finished', 'You got him. {} breaking up', 'That {} is out of it'];
const NAMES = {bf109: 'one-oh-nine', fw190: 'Focke-Wulf'};

// under fire they swear, and say where it is coming from
const FIRED_ON = [['WAIST', 'Hell, {}!'], ['TAIL', "He's shooting us to hell, {}!"], ['RADIO', 'Goddammit, {}! Kill that bastard!'],
  ['BALL', 'Damn, he got close. {}!'], ['WAIST', 'Somebody get him, {}!'], ['TOP', 'Look out, {}!'], ['TAIL', 'Get him off us! {}, get him the hell off us!']];
export const FIRED_GAP = 11;

export function newCrew() { return {at: 0, hurt: 0, kills: 0, lastKill: -99, swore: -99, swears: 0}; }
export const JAMMED = "It's jammed!";
// a different one each time until all have been heard (no-repeat bag)
const JAMMED_LINES = [JAMMED, "Goddamn it, the gun's jammed!", "Jammed! The damn thing's seized up!", "Damn! Damn! She's jammed solid!", "The damn gun's jammed! Clear it, clear it!", "Hell, it's jammed!"];
export function jammedLine(c) {
  if (!c.jamBag?.length) c.jamBag = JAMMED_LINES.slice().sort(() => Math.random() - 0.5).filter((l) => l !== c.jamLast);
  return (c.jamLast = c.jamBag.pop());
}

// what the crew says this frame: [{who, text}]. ev is stepBattle's events, gun the mount being manned.
export function stepCrew(c, b, ev, gun) {
  const out = [];
  while (b.phase !== 'shot' && c.at < SCHEDULE.length && b.t >= SCHEDULE[c.at][0]) { const [, who, text] = SCHEDULE[c.at++]; out.push({who, text}); }
  let w = b.wave - ev.filter((e) => e.type === 'wave').length;
  for (const e of ev) if (e.type === 'wave') out.push({who: WAVE_WHO[w++], text: e.call});
  while (c.kills < b.kills) {
    const kind = b.downed[c.kills], line = KILLS[c.kills++ % KILLS.length].replace('{}', NAMES[kind]);
    out.push({who: 'CREW', text: line.replace(/(^|! )[a-z]/g, (m) => m.toUpperCase())});
    if (b.t - c.lastKill < 2.5) out.push({who: 'TOP', text: 'Two of them! Double kill!'});
    c.lastKill = b.t;
  }
  if (ev.some((e) => e.type === 'mend')) out.push({who: 'WAIST', text: ev.some((e) => e.type === 'mend' && e.all) ? 'Got them all. Patching the holes while it is quiet.' : 'Patching what we can.'});
  for (const e of ev) if (e.type === 'engine') {
    const n = ENG_WORD[e.k];
    out.push(e.to === 'mal' ? {who: 'TOP', text: `Engine ${n} malfunction, attempting restart.`}
      : e.to === 'ok' ? {who: 'TOP', text: `Engine ${n} is running again.`} : {who: 'PILOT', text: `Lost engine ${n}, emergency!`});
  }
  if (ev.some((e) => e.type === 'lost')) out.push({who: 'PILOT', text: "We've had it. Everybody out, bail out!"});
  while (c.hurt < HURT.length && b.phase === 'run' && b.damage >= HURT[c.hurt][0]) { const [, who, text] = HURT[c.hurt++]; out.push({who, text}); }
  const at = b.phase === 'run' && b.t - c.swore >= FIRED_GAP && b.enemies.filter((e) => e.firing && e.prey == null).sort((x, y) => len3(x.p) - len3(y.p))[0];
  if (at && !out.length) {
    const [who, line] = FIRED_ON[c.swears++ % FIRED_ON.length], text = line.replace('{}', clockOf(at.p));
    out.push({who, text: text[0].toUpperCase() + text.slice(1)});
    c.swore = b.t;
  }
  // once a jam: the man on that gun, not again for coming back to it
  if (gun.locked && !gun.called && b.phase === 'run') { gun.called = true; out.push({who: 'GUNNER', text: jammedLine(c)}); }
  return out;
}

// ---- sending the gunner to the right gun. When no fighter coming in can be reached from the mount he is on, somebody tells him
// which one can, and that position's plate is lit until he goes or it stops mattering.
export const SEND = {range: 1500, hold: 1.2, gap: 15, slack: 6 * D2R};
const SEND_LINES = {
  top: ['Get to the top gun!', "They're above us. Get your ass up to the top gun!", "Damn it, they're up top. Top turret, now!"],
  ball: ["They're going underneath, switch to the ball!", "They're under us, goddammit. Get in the ball!", "Damn, they're coming up underneath. Ball turret!"],
  tail: ['Switch to rear gunner! Switch to rear gunner!', "They're on our ass. Get back to the tail guns!", 'Goddammit, they are behind us. Switch to the tail!'],
};
const SEND_WHO = {top: 'PILOT', ball: 'WAIST', tail: 'PILOT'};

// this gun is empty or jammed: which other one? One that shoots, and of those the one that reaches the most fighters; with nobody in reach the fullest. null: none of them has a round left
export function otherGun(station, guns, enemies) {
  const live = enemies.filter((e) => e.state !== 'down' && !e.leave), can = ORDER.filter((k) => k !== station && guns[k].ammo > 0 && !guns[k].locked).map((k) => ({k, n: live.filter((e) => canReach(k, e.p)).length}));
  return can.sort((a, b) => b.n - a.n || guns[b.k].ammo - guns[a.k].ammo)[0]?.k || null;
}
export function canReach(id, p) {
  const st = STATIONS[id], d = p.map((c, k) => c - st.pivot[k]);
  const az = Math.atan2(d[0], -d[2]), el = Math.atan2(d[1], Math.hypot(d[0], d[2])), c = clampAim(st, az, el);
  return Math.abs(wrap(c.az - az)) * Math.cos(el) < SEND.slack && Math.abs(c.el - el) < SEND.slack;
}

export function newSender() { return {blind: 0, wait: 0, to: null, told: null, n: 0}; }

// one frame. s.to is the position to light up (or null). Returns a call {who, text, key} when somebody speaks.
export function stepSender(s, b, dt, station) {
  s.wait = Math.max(0, s.wait - dt);
  if (b.phase !== 'run') { s.blind = 0; s.to = s.told = null; return null; }
  if (s.told && station === s.told) { s.blind = 0; s.to = s.told = null; return {who: 'PILOT', text: 'Roger.', key: 'roger'}; }
  const live = b.enemies.filter((e) => e.state === 'run' && e.prey == null && len3(e.p) < SEND.range);
  if (!live.length || live.some((e) => canReach(station, e.p))) { s.blind = 0; s.to = null; return null; }
  s.blind += dt;
  if (s.blind < SEND.hold) return null;
  let best = null, most = 0;
  // the tail first: where it and a turret reach the same fighters, the fin is in the turret's way
  for (const id of ['tail', 'top', 'ball']) {
    if (id === station) continue;
    const n = live.filter((e) => canReach(id, e.p)).length;
    if (n > most) { most = n; best = id; }
  }
  s.to = best;
  if (!best || s.wait > 0) return null;
  s.wait = SEND.gap; s.told = best;
  const lines = SEND_LINES[best];
  return {who: SEND_WHO[best], text: lines[s.n++ % lines.length], key: 'to-' + best};
}

// ---- the box around us: our squadmates can be shot down, by them and by you
// Losses come by the plan, at about these seconds, never two within `gap` of each other however far the clock jumps.
export const LOSSES = [
  {t: 26, cause: 'fighter', fate: 'burn'},
  {t: 110, cause: 'fighter', fate: 'explode'},
  {t: 176, cause: 'fighter', fate: 'burn'},
  {t: 236, cause: 'flak', fate: 'burn'},
  {t: 284, cause: 'flak', fate: 'explode'},
  {t: 326, cause: 'flak', fate: 'burn'},
];
export const SQUAD = {gap: 14, strafe: 2.4, hit: 4.5, fire: 5, fall: 16, near: 330,
  // your own rounds: how many it takes for the first shout, the second, smoke, fire, and the end of her
  ff: {warn: 5, angry: 40, smoke: 70, fire: 100, kill: 135}, ffEscort: {warn: 4, angry: 14, smoke: 22, fire: 32, kill: 45},
  forgetAfter: 2.5, forget: 6};
export const SHOT_TIME = 10, SHOT_CUT = 1.6, SHOT_HIT = 4.8;
const SHIP_NAMES = ['Sweet Sue', 'Lucky Lady', 'Memphis Belle', 'Hell\'s Angel', 'Dixie Doll', 'Mary Lou', 'Old Faithful', 'Iron Maiden', 'Little Joe', 'Paper Doll',
  'Miss Carry', 'Texas Ranger', 'Wee Willie', 'Lady Luck', 'Big Barn Smell', 'Queen Jean', 'Home James', 'Heavenly Body', 'Witchcraft', 'Ruby Mae',
  'Tondelayo', 'Princess Pat', 'Sack Time Sally', 'Ramblin\' Wreck', 'Flak Bait', 'Sky Wolf', 'Ole Gappy', 'Lone Star', 'Patches'];
const ESCORT_NAMES = ['Red One', 'Red Two', 'Blue One', 'Blue Two', 'White One', 'White Two', 'Yellow One', 'Yellow Two'];

export function newSquad(seed = 1944) {
  const rnd = makeRandom(seed + 31);
  const ship = (s, id, name, escort) => ({...s, id, name, escort, ph: escort ? 0 : id * 1.7, pos: [s.x, s.y, s.z], off: [0, 0, 0], roll: 0,
    state: 'ok', t: 0, by: null, fate: null, ff: 0, ffT: 99, ffSaid: 0, chutes: 0, out: 0});
  const ships = [...formation().map((f, i) => ship(f, i, SHIP_NAMES[i], false)), ...escorts().map((e, i) => ship(e, 100 + i, ESCORT_NAMES[i], true))];
  const s = {ships, rnd, clock: 0, next: 0, gap: 0, look: null, pending: [], plan: LOSSES.map((l) => ({...l, t: l.t + (rnd() - 0.5) * 12}))};
  poseSquad(s, 0);
  return s;
}

// where every friendly aircraft is now, in our ship's frame
export function poseSquad(sq, dt) {
  sq.clock += dt;
  const t = sq.clock;
  for (const s of sq.ships) {
    if (s.escort) {
      const a = t * s.w + s.p;
      s.pos = [s.x + Math.sin(a) * s.r + s.off[0], s.y + Math.sin(a * 2.1) * s.r * 0.18 + s.off[1], s.z + Math.cos(a) * s.r * 0.55 + s.off[2]];
    } else s.pos = [s.x + Math.sin(t * 0.31 + s.ph) * 2.2 + s.off[0], s.y + Math.sin(t * 0.47 + s.ph * 2) * 2.6 + s.off[1], s.z + Math.sin(t * 0.23 + s.ph * 3) * 3 + s.off[2]];
  }
}

export const bombersLost = (b) => b.squad.ships.filter((s) => !s.escort && (s.state === 'falling' || s.state === 'gone' || (s.fate && s.state !== 'ok'))).length;

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
const who = (s) => s.name.toUpperCase();
const say = (ev, w, text) => ev.push({type: 'say', who: w, text});
const pick = (r, list) => list[Math.floor(r() * list.length)];
const HIT_LINES = ['This is {}. We are hit! We are hit!', '{} here. They got our number two, the co-pilot is dead.', 'This is {}, we have wounded. There is blood everywhere up here.'];
const FIRE_LINES = ['We are on fire! The wing is on fire!', 'It is in the cockpit, I cannot see, I cannot see!', 'Fire in the bomb bay. Oh hell, the bombs are still in her!'];
const FALL_LINES = ['{} is falling out of formation. Come on. Get out of there.', '{} is going down. Jump, for God\'s sake, jump!', 'There goes {}. She is in a spin, they are pinned in there.'];
const BOOM_LINES = ['{} just blew up. There is nothing left of her.', '{} is gone. Ten men. Just gone.', 'Oh God, {}. She came apart. I knew those boys.'];

function chooseVictim(sq) {
  let best = null, score = Infinity;
  for (const s of sq.ships) {
    if (s.escort || s.state !== 'ok' || s.ff >= SQUAD.ff.warn) continue;
    const d = len3(s.pos);
    if (d > SQUAD.near) continue;
    // whichever ship a gunner is looking nearest to, so the loss is seen; a little chance in it
    let off = sq.rnd() * 0.5;
    if (sq.look) off += Math.min(...sq.look.map((l) => {
      const to = s.pos.map((c, k) => c - l.o[k]);
      return Math.acos(clamp((to[0] * l.d[0] + to[1] * l.d[1] + to[2] * l.d[2]) / (len3(to) || 1), -1, 1));
    }));
    if (off < score) { score = off; best = s; }
  }
  return best;
}

function stepSquad(b, dt, ev) {
  const sq = b.squad, r = sq.rnd;
  ev.push(...sq.pending.splice(0));
  if (b.phase === 'run') {
    sq.gap -= dt;
    const L = sq.plan[sq.next];
    if (L && b.t >= L.t && sq.gap <= 0) {
      let cause = L.cause, raider = null;
      if (cause === 'fighter') {
        raider = b.enemies.find((e) => e.state === 'run' && !e.prey && !e.lone && len3(e.p) < 1700) || null;
        if (!raider && b.t >= FLAK.from) cause = 'flak';
      }
      const s = cause === 'flak' || raider ? chooseVictim(sq) : null;
      if (s) {
        sq.next++; sq.gap = SQUAD.gap;
        s.by = cause; s.fate = L.fate; s.t = 0; s.chutes = L.fate === 'explode' ? 0 : Math.floor(r() * 6);
        if (raider) {
          raider.prey = s.id; raider.preyT = SQUAD.strafe + 0.6;
          s.state = 'marked';
          say(ev, 'WAIST', `They're going after ${s.name}, ${clockOf(s.pos)}!`);
        } else {
          s.state = 'hit';
          ev.push({type: 'flak', p: [s.pos[0] + 6, s.pos[1] + 4, s.pos[2]], near: false});
          say(ev, who(s), pick(r, HIT_LINES).replace('{}', s.name));
        }
      }
    }
  }
  for (const s of sq.ships) {
    s.ffT += dt;
    if (s.ff > 0 && s.state === 'ok' && s.ffT > SQUAD.forgetAfter) { s.ff = Math.max(0, s.ff - SQUAD.forget * dt); if (!s.ff) s.ffSaid = 0; }
    if (s.state === 'ok' || s.state === 'gone') continue;
    s.t += dt;
    if (b.phase === 'shot' && b.shame.id === s.id) continue;
    if (s.by === 'you') { s.off[1] -= (s.state === 'fire' ? 2.2 : 0.8) * dt; continue; }
    if (s.state === 'marked') {
      if (s.t >= SQUAD.strafe) { s.state = 'hit'; s.t = 0; say(ev, who(s), pick(r, HIT_LINES).replace('{}', s.name)); }
    } else if (s.state === 'hit') {
      s.off[1] -= 1.2 * dt; s.off[2] += 1.5 * dt;
      if (s.t >= SQUAD.hit) { s.state = 'fire'; s.t = 0; say(ev, who(s), pick(r, FIRE_LINES)); }
    } else if (s.state === 'fire') {
      s.off[1] -= (2 + s.t * 2.4) * dt; s.off[2] += (3 + s.t * 2) * dt; s.roll += 0.05 * s.t * dt * (s.x < 0 ? -1 : 1);
      if (s.t >= SQUAD.fire) {
        if (s.fate === 'explode') {
          s.state = 'gone';
          ev.push({type: 'shipboom', p: [...s.pos], id: s.id, big: true});
          say(ev, 'TAIL', pick(r, BOOM_LINES).replace('{}', s.name));
        } else { s.state = 'falling'; s.t = 0; say(ev, 'BALL', pick(r, FALL_LINES).replace('{}', s.name)); }
      }
    } else if (s.state === 'falling') {
      const side = s.x < 0 ? -1 : 1;
      s.off[0] += side * (3 + s.t * 1.5) * dt; s.off[1] -= (14 + s.t * 5) * dt; s.off[2] += (16 + s.t * 3) * dt;
      s.roll += side * (0.35 + s.t * 0.12) * dt;
      // the chutes come out one at a time, and somebody counts them
      while (s.out < s.chutes && s.t >= 3 + s.out * 1.7) {
        s.out++;
        ev.push({type: 'chute', p: [...s.pos]});
        if (s.out === 1) say(ev, 'BALL', 'I see a chute. One. Come on, come on...');
      }
      if (s.t >= SQUAD.fall) {
        s.state = 'gone';
        ev.push({type: 'shipboom', p: [...s.pos], id: s.id, big: false});
        say(ev, 'BALL', s.chutes ? `${WORDS[s.chutes]} chute${s.chutes > 1 ? 's' : ''} from ${s.name}. There were ten men in her.` : `No chutes. I don't see any chutes from ${s.name}.`);
      }
    }
  }
}

// the last of it: the ship you killed comes over burning, into ours
function stepShot(b, dt, ev) {
  const was = b.phaseT;
  b.phaseT += dt;
  const s = b.squad.ships.find((x) => x.id === b.shame.id), t = b.phaseT, from = b.shame.from;
  if (s.state !== 'gone') {
    const k = clamp((t - SHOT_CUT) / (SHOT_HIT - SHOT_CUT), 0, 1), e = k * k, to = [0, 1, 0];
    for (let i = 0; i < 3; i++) s.off[i] += from[i] + (to[i] - from[i]) * e + (i === 1 ? -Math.min(t, SHOT_CUT) * 1.5 * (1 - e) : 0) - s.pos[i];
    poseSquad(b.squad, 0);
    s.roll += (0.25 + k * 1.6) * dt;
  }
  if (was < SHOT_CUT && t >= SHOT_CUT) say(ev, 'TAIL', `She's rolling over. She's coming at us. ${s.name} is coming right at us!`);
  if (was < SHOT_HIT && t >= SHOT_HIT) { s.state = 'gone'; ev.push({type: 'shipboom', p: [0, 0, 0], id: s.id, big: true}, {type: 'shothit'}); }
  if (t >= SHOT_TIME) { b.phase = 'dead'; ev.push({type: 'end'}); }
}

// does the segment a-c pass through the box lo-hi?
function throughBox(a, c, o, lo, hi) {
  let t0 = 0, t1 = 1;
  for (let k = 0; k < 3; k++) {
    const p = a[k] - o[k], d = c[k] - a[k];
    if (!d) { if (p < lo[k] || p > hi[k]) return null; continue; }
    let u = (lo[k] - p) / d, v = (hi[k] - p) / d;
    if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u); t1 = Math.min(t1, v);
    if (t0 > t1) return null;
  }
  return t0;
}
const BOMBER_BOXES = [
  [[-1.6, -1.8, -11.6], [1.6, 2, 13.6]],   // fuselage
  [[-16.2, -1.4, -5.2], [16.2, 2.4, 1.6]],  // wing and nacelles
  [[-6.4, -0.3, 8.6], [6.4, 1.6, 12.8]],    // tailplane
  [[-0.5, 0.8, 8], [0.5, 5.4, 13.4]],       // fin
];
const ESCORT_BOXES = [[[-0.9, -1, -5.5], [0.9, 1.2, 5.5]], [[-6.2, -0.8, -2.6], [6.2, 0.8, 0.6]]];

// a round of ours flew from a to c this frame: does it strike one of our own aircraft? owner is the seat that fired it.
export function strikeFriend(b, a, c, owner = 0) {
  if (b.phase !== 'run') return null;
  let best = null, at = Infinity;
  for (const s of b.squad.ships) {
    if (s.state === 'gone' || s.state === 'falling') continue;
    const reach = s.escort ? 8 : 18;
    if (Math.min(a[0], c[0]) > s.pos[0] + reach || Math.max(a[0], c[0]) < s.pos[0] - reach || Math.min(a[2], c[2]) > s.pos[2] + reach || Math.max(a[2], c[2]) < s.pos[2] - reach) continue;
    for (const [lo, hi] of s.escort ? ESCORT_BOXES : BOMBER_BOXES) {
      const k = throughBox(a, c, s.pos, lo, hi);
      if (k !== null && k < at) { at = k; best = s; }
    }
  }
  if (!best) return null;
  const s = best, p = a.map((x, i) => x + (c[i] - x) * at), ev = b.squad.pending;
  // she was already going down by their hand: the rounds do not make it yours
  if (s.state !== 'ok' && s.by !== 'you') return {id: s.id, p, kill: false};
  const F = s.escort ? SQUAD.ffEscort : SQUAD.ff, n = ++s.ff;
  s.ffT = 0;
  if (s.ffSaid < 1 && n >= F.warn) { s.ffSaid = 1; say(ev, 'PILOT', `Check your fire! Check your fire! That's ${s.name}, that's one of ours!`); }
  if (s.ffSaid < 2 && n >= F.angry) { s.ffSaid = 2; say(ev, who(s), 'You are hitting us, you stupid bastard! Cease fire!'); }
  if (s.state === 'ok' && n >= F.smoke) { s.state = 'hit'; s.by = 'you'; s.t = 0; say(ev, who(s), 'We\'re on your side! You\'ve killed our waist gunner!'); }
  if (s.state === 'hit' && n >= F.fire) { s.state = 'fire'; s.t = 0; say(ev, who(s), 'We\'re burning! Stop shooting!'); }
  if (n >= F.kill) {
    b.phase = 'shot'; b.phaseT = 0;
    b.shame = {id: s.id, name: s.name, escort: s.escort, owner, from: [...s.pos]};
    s.state = 'fire'; s.by = 'you'; s.fate = 'you';
    say(ev, 'PILOT', `Oh God. That was ${s.name}. You've killed them. You've killed all of them.`);
    ev.push({type: 'shot', id: s.id});
    return {id: s.id, p, kill: true};
  }
  return {id: s.id, p, kill: false};
}
