// UC-SBF23 (RJ 12-10): the GORE meter and the windshield WIPER.
//
//   GORE meter  one vertical slider on the right edge of the fight HUD, 0..1, default 1 (max). It REPLACES the old Blood Off / Normal / Extra
//               setting: ONE control scales every blood visual (screenblood.js lens blood; gore.js sprays, splats, decals, wounds, limbs) and the gore
//               sound effects (sfx.js: GORE_SFX) together, continuously. Stored in the 'sbf_settings' record as {gore}; an old {blood} record maps
//               off -> 0, normal -> .5, extra -> 1, so nothing a player chose is lost. At 1 everything is EXACTLY what Extra was.
//               At 0 there is no blood, no gore sound and NO limbs come off (a bloodless dismemberment would read as a different game).
//   WIPER       when the meter is at FULL a button (and the Q key, and gamepad Back) runs a car-wiper sweep: an arm pivots under the bottom edge of the
//               screen from the left to the right in WIPE_S seconds and clears the lens blood (screenblood.js wipe) under the blade as it passes.
//
// The maths is here, with no DOM and no three, so the node tests (gore.test.mjs) and the browser run the same functions.
export const SET_KEY = 'sbf_settings';
export const WIPE_S = .42, WIPE_COOLDOWN = .25, WIPE_PIVOT = [.5, -.2];   // pivot in screen units (u 0..1 across, v 0..1 up; below the bottom edge)
export const clamp01 = (v) => Math.max(0, Math.min(1, v));

// a three-point curve through the three old settings: Off at 0, Normal at .5, Extra at 1 (so 1 is exactly what Extra was)
export const lerp3 = (L, off, normal, extra) => { L = clamp01(L); return L <= .5 ? off + (normal - off) * (L / .5) : normal + (extra - normal) * ((L - .5) / .5); };

// the stored record -> a gore level. {gore} wins; an old {blood} maps; nothing stored = max
export function goreFromRecord(rec) {
  if (rec && typeof rec.gore === 'number' && Number.isFinite(rec.gore)) return clamp01(rec.gore);
  if (rec && rec.blood !== undefined) {
    const m = {off: 0, normal: .5, extra: 1}[rec.blood];
    if (m === undefined) throw new Error('goremeter: unknown stored blood setting ' + JSON.stringify(rec.blood));
    return m;
  }
  return 1;
}

// the sounds the meter scales: the wet hits and the saw in flesh. Everything else (voices, swings, specials, music) is untouched.
export const GORE_SFX = new Set(['hurt', 'down', 'saw_gore', 'saw_cut']);
export const goreSfxGain = (name, L) => GORE_SFX.has(name) ? clamp01(L) : 1;

export const isFull = (L) => L >= .999;

// ---- the wiper sweep (pure) ----
// angle of the blade at time t (s) since the press: pi (pointing left) -> 0 (pointing right), eased in and out like a motor
export const ease = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const wipeAngle = (t, dur = WIPE_S) => Math.PI * (1 - ease(t / dur));
// is the screen point (u, v) between the blade's previous angle a0 and its new angle a1 (a0 >= a1)? asp = width / height
export function inWipe(u, v, asp, a0, a1) {
  const x = (u - WIPE_PIVOT[0]) * asp, y = v - WIPE_PIVOT[1];
  const a = Math.atan2(y, x);   // 0..pi for every point above the pivot
  return a <= a0 && a >= a1;
}
// the CPU twin of the shader: zero every cell of a W x H buffer (row 0 = bottom) the blade passed from a0 to a1. Returns how many cells it cleared.
export function clearWiped(buf, W, H, asp, a0, a1) {
  let n = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (buf[y * W + x] && inWipe((x + .5) / W, (y + .5) / H, asp, a0, a1)) { buf[y * W + x] = 0; n++; }
  }
  return n;
}
// the arm's length so it reaches the farthest corner, in screen heights
export const wipeReach = (asp) => Math.hypot(.5 * asp, 1 - WIPE_PIVOT[1]) + .05;

// ---- the level (browser only past this line; every import of this file in node still works) ----
let level = 1;
const ls = () => (typeof localStorage !== 'undefined' && localStorage && typeof localStorage.getItem === 'function' ? localStorage : null);   // newer node defines a localStorage that throws
function readRecord() {
  const s = ls(); if (!s) return {};
  try { return JSON.parse(s.getItem(SET_KEY) || '{}') || {}; } catch (e) { console.error('goremeter: settings record unreadable, using the default', e); return {}; }
}
level = goreFromRecord(readRecord());
export const getGore = () => level;
// the one place the level changes: persist it with the other settings and tell everyone (menus.js keeps its copy, the slider and the options row redraw)
export function setGore(L) {
  L = clamp01(+L); if (!Number.isFinite(L)) throw new Error('goremeter: not a number');
  level = L;
  const rec = readRecord(); rec.gore = +L.toFixed(3); delete rec.blood;
  const s = ls(); if (s) { try { s.setItem(SET_KEY, JSON.stringify(rec)); } catch (e) { console.error('goremeter: could not save the gore level', e); } }
  if (typeof dispatchEvent === 'function') dispatchEvent(new CustomEvent('sbf-settings', {detail: rec}));
}
// menus.js (which owns the record's other keys) dispatches the same event with its own copy: follow it
if (typeof addEventListener === 'function') addEventListener('sbf-settings', (e) => { const d = e.detail; if (d && (d.gore !== undefined || d.blood !== undefined)) level = goreFromRecord(d); });
