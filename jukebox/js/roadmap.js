// Song Road: the road's shape, read from the song itself. Pure (tests/road.test.mjs).
//
// The rule is Audiosurf's, as its players describe it: the quiet parts climb, the loud
// parts go downhill, and a drop (the music suddenly getting much louder) is a plunge.
// The bass raises the hills either side, and the balance between treble and bass leans
// the road into gentle curves. Everything is a function of the music at that moment,
// so the same song always makes the same road.
//
// levels(samples, rate)  -> how loud, how much bass, how much treble, every STEP seconds
// buildRoad(levels)      -> the road: height, sideways position and lean at each step
// roadAt(road, t)        -> the road at song time t (between steps, interpolated)
// bender(road, now, speed) -> for the renderer: a point `z` units down the road from the
//                          hit line moves by the road's rise and turn between now and the
//                          moment that point stands for, so the road ahead visibly rises
//                          and falls while the hit line stays put.

export const STEP = 0.05;                 // seconds between road samples
export const ROAD = {
  climb: 2.6,        // units of height a second, at full quiet or full loud
  plunge: 5,         // extra drop per unit of sudden loudness a second
  curve: 1.0,        // how hard the treble/bass balance turns the road
  settle: 0.35,      // how quickly a turn straightens out (a second)
  smooth: 0.8,       // seconds the loudness is smoothed over
  slowSmooth: 3,     // seconds the turn signal is smoothed over
};

function percentile(a, p) {
  const s = Float32Array.from(a).sort();
  return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0;
}

// Centred moving average over `w` samples each side.
function smooth(a, w) {
  const n = a.length, out = new Float32Array(n);
  if (!n) return out;
  const pre = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + a[i];
  for (let i = 0; i < n; i++) {
    const lo = Math.max(0, i - w), hi = Math.min(n, i + w + 1);
    out[i] = (pre[hi] - pre[lo]) / (hi - lo);
  }
  return out;
}

// Loudness, bass and treble every STEP seconds, each scaled so the song's own loud
// moments read about 1 (the 95th percentile), whatever the recording's volume.
export function levels(samples, rate, step = STEP) {
  if (!(rate > 0)) throw new Error(`sample rate must be above 0, got ${rate}`);
  const hop = Math.max(1, Math.round(step * rate));
  const n = Math.floor(samples.length / hop);
  const energy = new Float32Array(n), bass = new Float32Array(n), treble = new Float32Array(n);
  // One-pole filters: below ~150 Hz is bass, above ~2.5 kHz is treble.
  const aLow = Math.exp((-2 * Math.PI * 150) / rate), aHigh = Math.exp((-2 * Math.PI * 2500) / rate);
  let low = 0, lowForHigh = 0;
  for (let k = 0; k < n; k++) {
    let e = 0, b = 0, tr = 0;
    for (let i = k * hop, end = i + hop; i < end; i++) {
      const x = samples[i];
      low = aLow * low + (1 - aLow) * x;
      lowForHigh = aHigh * lowForHigh + (1 - aHigh) * x;
      const high = x - lowForHigh;
      e += x * x; b += low * low; tr += high * high;
    }
    energy[k] = Math.sqrt(e / hop); bass[k] = Math.sqrt(b / hop); treble[k] = Math.sqrt(tr / hop);
  }
  const norm = (a) => {
    const top = percentile(a, 0.95) || 1;
    for (let i = 0; i < a.length; i++) a[i] = Math.min(1.5, a[i] / top);
    return a;
  };
  return { step, duration: n * step, energy: norm(energy), bass: norm(bass), treble: norm(treble) };
}

export function buildRoad(lv, opts = {}) {
  const o = { ...ROAD, ...opts };
  const { step } = lv;
  const n = lv.energy.length;
  const e = smooth(lv.energy, Math.round(o.smooth / step / 2));
  const bass = smooth(lv.bass, Math.round(0.25 / step));
  const lean = smooth(Float32Array.from(lv.treble, (t, i) => t - lv.bass[i]), Math.round(o.slowSmooth / step / 2));
  let mean = 0;
  for (const v of e) mean += v;
  mean = n ? mean / n : 0;
  const y = new Float32Array(n), x = new Float32Array(n), roll = new Float32Array(n), slope = new Float32Array(n);
  let h = 0, side = 0, heading = 0;
  for (let i = 0; i < n; i++) {
    const rise = i > 0 ? (e[i] - e[i - 1]) / step : 0;
    // Quiet climbs, loud descends, and a sudden surge drops away under you.
    const s = -(e[i] - mean) * o.climb - Math.max(0, rise) * o.plunge;
    h += s * step;
    heading = heading * Math.exp(-o.settle * step) + lean[i] * o.curve * step;
    side += heading * step * 6;
    y[i] = h; x[i] = side; slope[i] = s;
    roll[i] = Math.max(-0.1, Math.min(0.1, -heading * 0.35));
  }
  return { step, duration: n * step, y, x, roll, slope, energy: e, bass };
}

function sample(a, step, t) {
  if (!a.length) return 0;
  const f = Math.max(0, Math.min(a.length - 1, t / step));
  const i = Math.floor(f), k = f - i;
  return i + 1 < a.length ? a[i] * (1 - k) + a[i + 1] * k : a[i];
}

export function roadAt(road, t) {
  const s = road.step;
  return { y: sample(road.y, s, t), x: sample(road.x, s, t), roll: sample(road.roll, s, t),
    slope: sample(road.slope, s, t), energy: sample(road.energy, s, t), bass: sample(road.bass, s, t) };
}

// For the renderer: z (negative = ahead of the hit line) -> [dx, dy].
export function bender(road, now, speed) {
  const here = roadAt(road, now);
  return (z) => {
    const at = roadAt(road, now - z / speed);
    return [at.x - here.x, at.y - here.y];
  };
}
