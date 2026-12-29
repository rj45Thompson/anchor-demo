// garage_gain.js - what each upgrade level does ALONE to each strip car (seconds, against stock): [60 ft, quarter mile] per level; the turbo is measured on top of Engine 1 (it needs it).
// Made by `node dragrace/garage_gain.mjs --write` from the sim itself; garage_gain.test.mjs fails when the sim or the upgrades move away from it.
export const GAIN = {
 "tripo_muscle": {
  "stock": { "s60": 2.075, "q": 12.7 },
  "tyres": [[-0.05, -0.192], [-0.067, -0.25], [-0.083, -0.325]],
  "weight": [[-0.067, -0.275], [-0.142, -0.567], [-0.217, -0.875]],
  "engine": [[-0.1, -0.425], [-0.2, -0.8], [-0.292, -1.175]],
  "turbo": [[-0.075, -0.292], [-0.142, -0.55]]
 },
 "tripo_hotrod": {
  "stock": { "s60": 1.867, "q": 11.725 },
  "tyres": [[-0.025, -0.067], [-0.042, -0.125], [-0.058, -0.2]],
  "weight": [[-0.067, -0.242], [-0.133, -0.508], [-0.2, -0.8]],
  "engine": [[-0.1, -0.392], [-0.183, -0.717], [-0.258, -1.058]],
  "turbo": [[-0.058, -0.25], [-0.117, -0.483]]
 }
};
/** what level `lvl` (1-based) of upgrade `k` is worth over the level before it on this car: [60 ft, quarter] seconds (negative = quicker), or null (nitrous, no table). The turbo's is on top of Engine 1 */
export const gainOf = (car, k, lvl) => { const t = GAIN[car] && GAIN[car][k]; if (!t || lvl < 1 || lvl > t.length) return null; const prev = lvl > 1 ? t[lvl - 2] : [0, 0]; return [t[lvl - 1][0] - prev[0], t[lvl - 1][1] - prev[1]]; };
