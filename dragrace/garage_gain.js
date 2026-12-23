// garage_gain.js - what each upgrade level does ALONE to each strip car (seconds, against stock): [60 ft, quarter mile] per level; the turbo is measured on top of Engine 1 (it needs it).
// Made by `node dragrace/garage_gain.mjs --write` from the sim itself; garage_gain.test.mjs fails when the sim or the upgrades move away from it.
export const GAIN = {
 "tripo_muscle": {
  "stock": { "s60": 1.792, "q": 12.733 },
  "tyres": [[-0.025, -0.033], [-0.025, -0.05], [-0.025, -0.058]],
  "weight": [[-0.008, -0.183], [-0.017, -0.308], [-0.017, -0.475]],
  "engine": [[0, -0.242], [-0.017, -0.483], [-0.017, -0.717]],
  "turbo": [[-0.008, -0.175], [0, -0.133]]
 },
 "tripo_hotrod": {
  "stock": { "s60": 2.267, "q": 13.533 },
  "tyres": [[-0.125, -0.4], [-0.25, -0.742], [-0.367, -1.025]],
  "weight": [[0.008, -0.092], [0, -0.2], [0, -0.208]],
  "engine": [[0.017, -0.133], [0.017, -0.192], [0.017, -0.317]],
  "turbo": [[0, 0.008], [0, 0.008]]
 }
};
