// The night journey: where the cloud layer and the ground are around the ship, as a function of the run's clock alone,
// so a clock that jumps forward (next contact, a lull) lands in the right sky. No DOM, no three.js. Heights in metres from our ship.

const smooth = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

// [seconds, height of the cloud tops]: stars until 128, down to the tops, through them, out underneath at 214
const TOPS = [[128, -1900], [160, -330], [172, 0], [210, 610], [214, 700], [245, 1500]];
export const THICK = 700, GROUND = -2200, SEA = -5200;

export function journey(t) {
  let top = TOPS[0][1];
  for (let i = 1; i < TOPS.length && t > TOPS[i - 1][0]; i++) {
    const [t0, y0] = TOPS[i - 1], [t1, y1] = TOPS[i];
    top = y0 + (y1 - y0) * smooth(t0, t1, t);
  }
  const bottom = top - THICK;
  const murk = smooth(-110, 90, top) * (1 - smooth(-90, 130, bottom));
  return {
    top, bottom, murk,
    under: smooth(20, 260, bottom),                                    // out below the cloud
    ground: SEA + (GROUND - SEA) * smooth(128, 236, t),
    city: smooth(176, 214, t),                                         // the sea gives way to the city
    storm: smooth(140, 168, t) * (1 - 0.8 * smooth(218, 246, t)),      // lightning
    buffet: Math.max(murk, 0.4 * smooth(150, 168, t) * (1 - smooth(216, 240, t))),
    feet: 20000 - 12500 * smooth(128, 240, t),                         // what the altimeter says
  };
}
