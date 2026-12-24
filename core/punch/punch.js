// core/punch/punch.js: a hit that FEELS like a hit, in one call: freeze, shake, squash, number, sparks, vibration. Plain ES module, no imports, no game words.
// It does not own the game loop and draws nothing itself: you hand it the parts your game already has (kit/juice.js for 2D, anim createImpact and vfx fx for 3D),
// it fans the call out with weights taken from `power`, and it returns the hit-stop in seconds for YOU to apply to your own clock.
//
//   const punch = createPunch({juice, impact, fx, seed: 7});                 // any part may be left out
//   const r = punch({x: 320, y: 200, power: 0.8, text: '-24', target: enemySpring, dir: {x: 1, y: 0}});   // 2D: pixels
//   const r = punch({point: [x, y, z], power: 0.8, text: '-24', dir: {x: 1, y: 0, z: 0}});                 // 3D: world
//   gameDt = realDt * (holdUntil > now ? 0 : 1);  holdUntil = max(holdUntil, now + r.stop)                  // YOU freeze your own clock
// power is 0..1 (0.3 a jab, 0.6 a punch, 1 a finisher). Same seed and same calls = same choices.

export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
function mulberry32(a) { return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** The numbers for one hit, from power: what every part receives. Exposed so a game (and the test) can see exactly what a power means. */
export function weights(power) {
  const p = clamp01(power);
  return {
    stop: lerp(0.035, 0.12, p),                 // seconds frozen
    shake: lerp(3, 26, p * p),                  // screen shake, pixels (2D)
    kick: lerp(0.03, 0.09, p),                  // camera kick (3D: createImpact has its own: this is only passed as the hit power)
    squash: lerp(5, 16, p),                     // velocity kick for a spring (kit/juice.js spring), pixels or units per second
    sparks: Math.round(lerp(5, 22, p)),         // how many particles
    ring: lerp(36, 110, p),                     // ring radius in pixels
    text: lerp(26, 52, p),                      // number size in pixels
    flash: p > 0.8 ? lerp(0.15, 0.35, (p - 0.8) / 0.2) : 0,
    vibrate: Math.round(lerp(10, 45, p)),       // milliseconds
    big: p >= 0.85,
  };
}

/**
 * parts: {juice: kit/juice.js createJuice(), impact: anim createImpact(), fx: vfx/lib Fx (play(name, {position, scale})), vibrate: true | false | function(pattern),
 *         seed, minGap: seconds between vibrations (default 0.06), maxSparksPerFrame: stops a pile-up of hits from flooding the screen (default 60)}
 */
export function createPunch({juice = null, impact = null, fx = null, popText = null, vibrate = true, seed = 1, minGap = 0.06, maxSparksPerFrame = 60, clock = () => (typeof performance !== 'undefined' ? performance.now() / 1000 : 0), colors = ['#fff2a0', '#ffd24a', '#ff9d3c']} = {}) {
  const rnd = mulberry32(seed >>> 0);
  let lastVib = -1e9, frame = -1, sparksThisFrame = 0;
  const vib = (pattern) => {
    if (vibrate === false) return false;
    const now = clock(); if (now - lastVib < minGap) return false;
    const fn = typeof vibrate === 'function' ? vibrate : (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' ? (p) => navigator.vibrate(p) : null);
    if (!fn) return false;
    try { fn(pattern); lastVib = now; return true; } catch { return false; }
  };
  /**
   * One hit. 2D: {x, y} in the juice's pixels. 3D: {point: [x, y, z]} in world units. power 0..1. Optional: text (a number or string popped up), target (a
   * kit spring: kick(v); or a function(power); or an object with squash(power)), dir ({x, y, z}: the way the blow travelled), vib: false to skip the buzz,
   * color, frame (a number that changes every frame: lets it cap particles per frame; otherwise it counts calls).
   * Returns {stop: seconds to freeze your clock (take the max over hits in a frame; 0 when an `impact` part is given, because createImpact freezes through its own
   * step()), hitStop: the weight's hit-stop whatever the parts, shake, vibrated: true/false, ...the weights}.
   */
  function punch(o = {}) {
    const w = weights(o.power ?? 0.6), is3d = !!o.point, dir = o.dir || {x: 1, y: 0, z: 0};
    if (o.frame !== undefined && o.frame !== frame) { frame = o.frame; sparksThisFrame = 0; }
    const n = Math.max(0, Math.min(w.sparks, maxSparksPerFrame - sparksThisFrame)); sparksThisFrame += n;
    const dirAngle = Math.atan2(-(dir.y || 0), dir.x || 0), color = o.color || colors[(rnd() * colors.length) | 0];
    const out = {...w, stop: impact ? 0 : w.stop, hitStop: w.stop, vibrated: false, is3d};
    if (!is3d && juice) {
      const x = o.x ?? 0, y = o.y ?? 0;
      juice.shake?.(w.shake);
      if (w.flash) juice.flash?.(w.flash);
      if (n) juice.burst?.(x, y, {n, speed: lerp(110, 260, clamp01(o.power ?? 0.6)), life: 0.45, size: 3 + 2 * clamp01(o.power ?? 0.6), color, dir: dirAngle, spread: Math.PI * 0.9});
      juice.ring?.(x, y, {r: w.ring, color, life: 0.35, width: 5});
      if (o.text !== undefined && o.text !== null) juice.pop?.(String(o.text), x + (rnd() - 0.5) * 24, y - 18, {color, size: w.text});
    }
    if (is3d) {
      if (popText && o.text !== undefined && o.text !== null) popText(o.point, String(o.text), w.text);   // 3D has no number of its own: give createPunch a popText(point, text, size) part to get one
      if (impact) { impact.hit?.(clamp01(o.power ?? 0.6), dir); if (w.big) impact.slow?.(0.35, 0.5); }
      if (fx && n) { try { fx.play(w.big ? 'sparks' : (rnd() < 0.5 ? 'sparks' : 'stars'), {position: Array.isArray(o.point) ? {x: o.point[0], y: o.point[1], z: o.point[2]} : o.point, scale: lerp(0.3, 1.1, clamp01(o.power ?? 0.6))}); } catch { /* the family is not loaded: no sparks, the rest still happens */ } }
    }
    const t = o.target;
    if (t) { if (typeof t.kick === 'function') t.kick(w.squash); else if (typeof t.squash === 'function') t.squash(clamp01(o.power ?? 0.6)); else if (typeof t === 'function') t(clamp01(o.power ?? 0.6)); }
    if (o.vib !== false) out.vibrated = vib(w.big ? [w.vibrate, 25, w.vibrate] : w.vibrate);
    out.shake = is3d ? 0 : w.shake;
    return out;
  }
  punch.weights = weights;
  return punch;
}
