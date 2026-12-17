// The storm as numbers: how hard it rains, how much is between us and the sky, how far a gunner can see, and when lightning strikes.
// Functions of the run's clock (and, for lightning, a random source). No DOM, no three.js, so dday.test.mjs can hold them to account.

const smooth = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const bump = (t, at, w) => Math.exp(-(((t - at) / w) ** 2));

export function weather(t) {
  // showers over the city, two of them heavy, gone by the drop
  const city = smooth(246, 262, t) * (1 - smooth(350, 366, t));
  const showers = city * (0.16 + 0.55 * Math.max(bump(t, 286, 17), bump(t, 327, 14)));
  const main = smooth(104, 150, t) * (1 - 0.6 * smooth(222, 252, t)) * (1 - smooth(252, 268, t));
  // what is between us and everything else: the front from 98, the heart of it 172 to 212, ragged under the cloud
  const front = (0.55 * smooth(98, 146, t) + 0.45 * smooth(148, 174, t)) * (1 - 0.72 * smooth(212, 236, t)) * (1 - smooth(244, 266, t));
  return {
    rain: Math.max(main, showers),
    veil: Math.max(front, 0.66 * showers),
    storm: Math.max(smooth(92, 140, t) * (1 - 0.7 * smooth(230, 262, t)) * (1 - smooth(256, 275, t)), 0.6 * showers),
  };
}

// the murk comes in banks: a slow, uneven 0..1 that opens and shuts over a few seconds
export function bank(clock) {
  const s = 0.5 + 0.27 * Math.sin(clock * 0.53) + 0.17 * Math.sin(clock * 0.97 + 2.1) + 0.1 * Math.sin(clock * 1.83 + 4.7);
  return Math.min(1, Math.max(0, s));
}

export function fogDensity(veil, clock) {
  return 0.000001 + veil ** 2.2 * (0.0075 + 0.026 * bank(clock));
}

// how far off a fighter still gets his red box. He always has it while he is shooting, and everyone has it in a lightning flash.
export function markRange(density, flash) {
  if (flash > 0.08 || density < 0.0015) return Infinity;
  return Math.max(400, 9 / density);
}

// Lightning. A strike is one to three return strokes at least STROKE_GAP apart, and strikes are at least STRIKE_GAP apart,
// so the screen never flashes more than three times in any second.
export const STROKE_GAP = 0.36, STRIKE_GAP = 1.5;
export function newStrike(rnd, storm, calm = false) {
  const n = calm ? 1 : 1 + Math.floor(rnd() * 3), strokes = [];
  let at = 0;
  for (let i = 0; i < n; i++) {
    strokes.push({at, a: (0.55 + rnd() * 0.75) * (i ? 0.75 : 1) * (calm ? 0.35 : 1), decay: 4.5 + rnd() * 4});
    at += STROKE_GAP + rnd() * 0.22;
  }
  const fork = rnd() < 0.5, dist = fork ? 700 + rnd() ** 1.6 * 4800 : 500 + rnd() * 6500;
  return {strokes, fork, dist, az: rnd() * Math.PI * 2, el: fork ? 0 : -0.15 + rnd() * 0.6, power: (0.55 + 0.45 * rnd()) * Math.min(1, 0.35 + storm), thunderIn: Math.min(16, dist / 343)};
}
export function strikeLight(s, age) {
  let f = 0;
  for (const k of s.strokes) {
    const x = age - k.at;
    if (x > 0) f += k.a * Math.min(1, x / 0.035) * Math.exp(-x * k.decay);
  }
  return f * s.power;
}
export function newLightning(rnd = Math.random) {
  return {rnd, next: 2, age: 99, strike: null, thunder: []};
}
// advances the sky by dt; returns a new strike when one has just begun. Thunder that has arrived is in L.heard.
export function stepLightning(L, dt, storm, calm = false) {
  L.age += dt;
  L.heard = [];
  for (let i = L.thunder.length - 1; i >= 0; i--) {
    const q = L.thunder[i];
    if ((q.in -= dt) <= 0) { L.heard.push(q); L.thunder.splice(i, 1); }
  }
  if (storm < 0.05) { L.next = Math.min(L.next, 2); return null; }
  L.next -= dt;
  if (L.next > 0) return null;
  const s = newStrike(L.rnd, storm, calm);
  L.strike = s; L.age = 0;
  L.next = s.strokes[s.strokes.length - 1].at + STRIKE_GAP + (0.3 + -Math.log(1 - L.rnd() * 0.97) * 2.6) / Math.max(0.3, storm) * (calm ? 2 : 1);
  L.thunder.push({in: s.thunderIn, dist: s.dist, power: s.power, az: s.az});
  return s;
}
