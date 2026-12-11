// gorelevel.js - the pure part of the GORE meter's stored value (no DOM, no storage), so save.js (migration) and goremeter.js can both use it without importing each other.
export const clamp01 = (v) => Math.max(0, Math.min(1, v));

// the stored settings record -> a gore level. {gore} wins; an old {blood} maps off -> 0, normal -> .5, extra -> 1; nothing stored = 1 (max)
export function goreFromRecord(rec) {
  if (rec && typeof rec.gore === 'number' && Number.isFinite(rec.gore)) return clamp01(rec.gore);
  if (rec && rec.blood !== undefined) {
    const m = {off: 0, normal: .5, extra: 1}[rec.blood];
    if (m === undefined) throw new Error('goremeter: unknown stored blood setting ' + JSON.stringify(rec.blood));
    return m;
  }
  return 1;
}
