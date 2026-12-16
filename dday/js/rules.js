// D-Day's rules: no DOM, no three.js. main.js draws them, dday.test.mjs checks them.
// Angles are radians. az 0 is the bomber's nose, positive to the right (starboard); el 0 is level, positive up.

export const D2R = Math.PI / 180;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const STATIONS = {
  // pivot: where the gunner's eye is, in the bomber's frame (x right, y up, z toward the tail, metres)
  ball: {name: 'BALL TURRET', key: '1', pivot: [0, -2.15, 1.6], az: null, el: [-90 * D2R, 4 * D2R], home: [95 * D2R, -12 * D2R], slew: 2.3, ammo: 1000},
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
  out.push({kind: 'b17', x: -58, y: 9, z: -46}, {kind: 'b17', x: 62, y: -7, z: 42});
  vee('b17', 135, 62, -150, 58);
  vee('b17', -150, -55, 110, 58);
  vee('b17', 20, -105, 265, 58);
  vee('b17', -60, 120, 330, 58);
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
