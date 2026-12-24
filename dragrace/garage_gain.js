// garage_gain.js - what each upgrade level does ALONE to each strip car (seconds, against stock): [60 ft, quarter mile] per level; the turbo is measured on top of Engine 1 (it needs it).
// Made by `node dragrace/garage_gain.mjs --write` from the sim itself; garage_gain.test.mjs fails when the sim or the upgrades move away from it.
export const GAIN = {
 "tripo_muscle": {
  "stock": { "s60": 1.792, "q": 12.733 },
  "tyres": [[-0.033, -0.1], [-0.042, -0.175], [-0.058, -0.242]],
  "weight": [[-0.008, -0.183], [-0.017, -0.325], [-0.017, -0.533]],
  "engine": [[0, -0.242], [-0.017, -0.483], [-0.017, -0.717]],
  "turbo": [[-0.008, -0.158], [-0.017, -0.358]]
 },
 "tripo_hotrod": {
  "stock": { "s60": 2.267, "q": 13.533 },
  "tyres": [[-0.125, -0.433], [-0.258, -0.808], [-0.367, -1.142]],
  "weight": [[0.008, -0.092], [0, -0.2], [0, -0.267]],
  "engine": [[0.017, -0.133], [0.017, -0.192], [0.017, -0.317]],
  "turbo": [[0, -0.075], [-0.008, -0.167]]
 }
};
