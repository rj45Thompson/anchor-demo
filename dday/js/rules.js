// D-Day's rules: no DOM, no three.js. main.js draws them, dday.test.mjs checks them.
// Angles are radians. az 0 is the bomber's nose, positive to the right (starboard); el 0 is level, positive up.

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

export const GUN = {rate: 13, speed: 880, heatShot: 0.011, cool: 0.2, coolLocked: 0.26, unlockAt: 0.35, tracerEvery: 2};

export const newGun = (ammo) => ({ammo, heat: 0, locked: false, t: 0, shots: 0});

// one frame of a twin mount. Returns how many rounds (pairs) left the barrels.
export function stepGun(g, firing, dt) {
  let n = 0;
  if (firing && !g.locked && g.ammo > 0) {
    g.t -= dt;
    while (g.t <= 0 && !g.locked && g.ammo > 0) {
      g.t += 1 / GUN.rate; n++; g.shots++;
      g.ammo = Math.max(0, g.ammo - 2);
      g.heat = Math.min(1, g.heat + GUN.heatShot);
      if (g.heat >= 1) g.locked = true;
    }
  } else g.t = Math.max(0, g.t - dt);
  if (!firing || g.locked || g.ammo <= 0) g.heat = Math.max(0, g.heat - (g.locked ? GUN.coolLocked : GUN.cool) * dt);
  if (g.locked && g.heat <= GUN.unlockAt) g.locked = false;
  return n;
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
export const TARGET_AT = 360;   // seconds from the start of the run to the drop
export const FLAK = {from: 208, perSec: [2, 8], nearChance: 0.0125, hit: [3, 6]};
export const FALL_TIME = 11, LOST_TIME = 5;

export const WAVES = [
  {t: 5, kind: 'bf109', n: 3, az: 0, el: 22, call: "Bandits, twelve o'clock high"},
  {t: 55, kind: 'fw190', n: 3, az: 95, el: 6, call: "Focke-Wulfs, three o'clock"},
  {t: 98, kind: 'bf109', n: 3, az: -85, el: -34, call: 'Coming up under us, nine o\'clock low'},
  {t: 142, kind: 'fw190', n: 4, az: 180, el: 10, call: "Four on our tail, six o'clock"},
  {t: 190, kind: 'bf109', n: 4, az: 35, el: -55, call: 'Low, one o\'clock, climbing at us'},
  {t: 238, kind: 'fw190', n: 5, az: -30, el: 38, call: "Five of them, eleven o'clock high"},
  {t: 288, kind: 'bf109', n: 5, az: 165, el: -18, call: "Last lot, six o'clock low"},
];

export function makeRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = s + 0x6D2B79F5 >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// a clear sky does not stay clear for long: after this many seconds with nobody to shoot, the clock runs on to the next contact
export const LULL = 9;
export function stepLull(b, dt) {
  b.lull = b.phase === 'run' && !b.enemies.some((e) => e.state !== 'down') ? b.lull + dt : 0;
  if (b.lull < LULL) return;
  const to = skipTo(b);
  if (to !== null) { b.t = to; b.lull = 0; }
}

export function newBattle(seed = 1944) {
  return {lull: 0, t: 0, wave: 0, enemies: [], nextId: 1, rnd: makeRandom(seed), flakRnd: makeRandom(seed + 7), flakT: 0, phase: 'run', phaseT: 0, downed: [], kills: 0, hits: 0, damage: 0};
}

const len3 = (v) => Math.hypot(v[0], v[1], v[2]);

function launch(b, w, i) {
  const az = (w.az + (b.rnd() - 0.5) * 36) * D2R, el = (w.el + (b.rnd() - 0.5) * 16) * D2R;
  const d = dirOf(az, el), r = ENEMY.spawn + i * 260;
  b.enemies.push({id: b.nextId++, kind: w.kind, hp: ENEMY.hp[w.kind], p: d.map((c) => c * r), v: d.map((c) => -c * ENEMY.speed),
    state: 'run', passes: 2 + (b.rnd() < 0.4 ? 1 : 0), aim: [(b.rnd() - 0.5) * 70, (b.rnd() - 0.5) * 50, (b.rnd() - 0.5) * 70], t: 0, firing: false, ph: b.rnd() * 7});
}

// one frame of the air battle. Returns what happened, for the screen and the sound.
export function stepBattle(b, dt) {
  const ev = [];
  if (b.phase === 'won' || b.phase === 'dead') return ev;
  b.t += dt;
  if (b.phase === 'run') {
    if (b.damage >= 100) { b.damage = 100; b.phase = 'lost'; b.phaseT = 0; ev.push({type: 'lost'}); }
    else if (b.t >= TARGET_AT) { b.phase = 'drop'; b.phaseT = 0; ev.push({type: 'drop'}); }
    else if (b.t >= FLAK.from) flak(b, dt, ev);
  } else {
    b.phaseT += dt;
    if (b.phase === 'drop' && b.phaseT >= FALL_TIME) { b.phase = 'won'; ev.push({type: 'end'}); }
    if (b.phase === 'lost' && b.phaseT >= LOST_TIME) { b.phase = 'dead'; ev.push({type: 'end'}); }
  }
  while (b.wave < WAVES.length && b.t >= WAVES[b.wave].t) {
    const w = WAVES[b.wave++];
    for (let i = 0; i < w.n; i++) launch(b, w, i);
    ev.push({type: 'wave', call: w.call});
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
        const to = e.aim.map((c, k) => c - e.p[k]), l = len3(to) || 1;
        for (let k = 0; k < 3; k++) e.v[k] += (to[k] / l * ENEMY.speed - e.v[k]) * Math.min(1, 1.6 * dt);
        e.v[0] += Math.sin(e.t * 1.9 + e.ph) * 26 * dt; e.v[1] += Math.cos(e.t * 1.5 + e.ph) * 20 * dt;
        if (b.phase === 'run' && d < ENEMY.fireFrom && d > ENEMY.fireTo) { e.firing = true; b.damage += ENEMY.dps * dt; }
        if (d < ENEMY.breakAt || l < 40) {
          e.state = 'away'; e.t = 0;
          const s = b.rnd() < 0.5 ? -1 : 1, out = [e.v[0] * 0.55 + s * 120, (e.p[1] < 0 ? -1 : 1) * 95, e.v[2] * 0.55], ol = len3(out);
          e.out = out.map((c) => c / ol * ENEMY.speed * 1.12);
          ev.push({type: 'pass', id: e.id});
        }
      } else {
        for (let k = 0; k < 3; k++) e.v[k] += (e.out[k] - e.v[k]) * Math.min(1, 2.4 * dt);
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

// while the sky is clear the gunner may skip ahead. Where to, or null if there is nothing to skip:
// never past the next wave's approach, and never past the start of the flak.
export function skipTo(b) {
  if (b.phase !== 'run' || b.t < 5 || b.t >= FLAK.from || b.enemies.some((e) => e.state !== 'down')) return null;
  const wave = WAVES[b.wave], to = Math.min(wave ? wave.t - 3 : FLAK.from, FLAK.from);
  return to - b.t > 6 ? to : null;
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

// a round flew from a to c this frame: does it strike a fighter that is still flying?
export function strike(b, a, c) {
  const s = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], ss = s[0] * s[0] + s[1] * s[1] + s[2] * s[2];
  for (const e of b.enemies) {
    if (e.state === 'down') continue;
    const w = [e.p[0] - a[0], e.p[1] - a[1], e.p[2] - a[2]];
    const k = ss ? clamp((w[0] * s[0] + w[1] * s[1] + w[2] * s[2]) / ss, 0, 1) : 0;
    if (Math.hypot(w[0] - s[0] * k, w[1] - s[1] * k, w[2] - s[2] * k) > ENEMY.radius) continue;
    b.hits++;
    if (--e.hp <= 0) { e.state = 'down'; e.fallT = 0; b.kills++; b.downed.push(e.kind); return {id: e.id, kill: true, kind: e.kind, p: [...e.p]}; }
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

// ---- the instruments and the crew on the interphone

export function instruments(t, damage) {
  const hurt = clamp(damage / 100, 0, 1);
  return {
    altitude: 20000 + Math.sin(t * 0.13) * 140 + Math.sin(t * 0.41) * 45 - hurt * 1600,
    airspeed: 158 + Math.sin(t * 0.19 + 1) * 4 + Math.sin(t * 0.77) * 1.5 - hurt * 28,
    toTarget: Math.max(0, TARGET_AT - t),
  };
}

// which of our engines are trailing smoke (and which are alight) at this much damage. x is the nacelle, metres right of the nose.
export function engineFires(damage) {
  const out = [];
  if (damage >= 40) out.push({x: 4.3, fire: damage >= 70});
  if (damage >= 62) out.push({x: -7.9, fire: damage >= 88});
  if (damage >= 84) out.push({x: 7.9, fire: false});
  return out;
}

export const mmss = (s) => { const n = Math.ceil(s); return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); };

const SCHEDULE = [
  [1.5, 'PILOT', 'Pilot to crew. Test your guns, then keep your eyes open.'],
  [30, 'NAVIGATOR', 'Five and a half minutes to the target.'],
  [120, 'NAVIGATOR', 'Four minutes. That is the invasion fleet under this cloud.'],
  [180, 'NAVIGATOR', 'Three minutes to the target.'],
  [240, 'RADIO', 'Two minutes. Group says the landing craft are running in.'],
  [300, 'BOMBARDIER', 'One minute. Bomb bay doors coming open.'],
  [330, 'BOMBARDIER', 'Bombardier has the ship. Keep them off me.'],
  [350, 'BOMBARDIER', 'Ten seconds.'],
  [FLAK.from + 2, 'PILOT', 'Flak. That is the coast. Hold on to something.'],
  [TARGET_AT, 'BOMBARDIER', 'Bombs away! Bombs away!'],
].sort((a, b) => a[0] - b[0]);
const WAVE_WHO = ['TOP', 'WAIST', 'BALL', 'TAIL', 'BALL', 'PILOT', 'TAIL'];
const HURT = [
  [25, 'WAIST', "We're taking hits back here."],
  [50, 'PILOT', 'Number three is streaming oil. Get those fighters off us.'],
  [75, 'PILOT', "She won't take much more of this."],
];
const KILLS = ['Got him! {} going down', 'Scratch one {}', '{} is on fire, he is finished', 'You got him. {} breaking up', 'That {} is out of it'];
const NAMES = {bf109: 'one-oh-nine', fw190: 'Focke-Wulf'};

export function newCrew() { return {at: 0, hurt: 0, kills: 0, hot: false, lastKill: -99}; }

// what the crew says this frame: [{who, text}]. ev is stepBattle's events, gun the mount being manned.
export function stepCrew(c, b, ev, gun) {
  const out = [];
  while (c.at < SCHEDULE.length && b.t >= SCHEDULE[c.at][0]) { const [, who, text] = SCHEDULE[c.at++]; out.push({who, text}); }
  let w = b.wave - ev.filter((e) => e.type === 'wave').length;
  for (const e of ev) if (e.type === 'wave') out.push({who: WAVE_WHO[w++], text: e.call});
  while (c.kills < b.kills) {
    const kind = b.downed[c.kills], line = KILLS[c.kills++ % KILLS.length].replace('{}', NAMES[kind]);
    out.push({who: 'CREW', text: line.replace(/(^|! )[a-z]/g, (m) => m.toUpperCase())});
    if (b.t - c.lastKill < 2.5) out.push({who: 'TOP', text: 'Two of them! Double kill!'});
    c.lastKill = b.t;
  }
  if (ev.some((e) => e.type === 'lost')) out.push({who: 'PILOT', text: "We've had it. Everybody out, bail out!"});
  while (c.hurt < HURT.length && b.phase === 'run' && b.damage >= HURT[c.hurt][0]) { const [, who, text] = HURT[c.hurt++]; out.push({who, text}); }
  if (gun.locked && !c.hot) out.push({who: 'ENGINEER', text: 'Ease off, your barrels are cooking. Short bursts.'});
  c.hot = gun.locked;
  return out;
}
