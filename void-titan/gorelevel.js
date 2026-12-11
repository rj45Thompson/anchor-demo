// gorelevel.js - the pure part of the GORE meter's stored value (no DOM, no storage), so save.js (migration) and goremeter.js can both use it without importing each other.
export const clamp01 = (v) => Math.max(0, Math.min(1, v));

// UC-SBF23b (RJ 12-10, players' feedback "it's hard to see"): a new player starts at a level where the screen stays clear; the slider lives in Options only
export const DEFAULT_GORE = .6;    // world blood and gore sounds on, light screen blood that clears fast (screenblood.js FADE_SPEED); screen blood starts above LENS_FROM
export const LENS_FROM = .4;      // the lens (blood on the screen) is off up to here and reaches the old Extra at 1
export const lensLevel = (L) => clamp01((clamp01(L) - LENS_FROM) / (1 - LENS_FROM));
export const GORE_V = 2;          // settings.goreV below this held the old default (max): moved once to DEFAULT_GORE

// the stored settings record -> a gore level. {gore} wins; an old {blood} maps off -> 0, normal -> .5, extra -> 1; nothing stored = DEFAULT_GORE
export function goreFromRecord(rec) {
  if (rec && typeof rec.gore === 'number' && Number.isFinite(rec.gore)) return clamp01(rec.gore);
  if (rec && rec.blood !== undefined) {
    const m = {off: 0, normal: .5, extra: 1}[rec.blood];
    if (m === undefined) throw new Error('goremeter: unknown stored blood setting ' + JSON.stringify(rec.blood));
    return m;
  }
  return DEFAULT_GORE;
}
