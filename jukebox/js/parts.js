// Parts: one chart per instrument, so a player picks guitar, bass, drums or vocals.
// Pure (tests/parts.test.mjs). A chart is the song's guitar-part format:
// [{ t, lanes: [..], len, midi }], time-ordered, so difficulty.js, chart.js and the
// renderer take any part unchanged.
//
// The built-in song's bass and drums are read straight off the backing track audio.js
// plays (backingBetween), so they are exactly what the speakers do. A song file's are
// heard in the recording: hits low down are kicks and bass notes, a burst of mid-range
// noise is a snare, the highs are the hi-hat, a big hit high and low together is a
// crash, and a low-mid hit with no snare noise is a tom.
import { backingBetween } from "./audio.js";

export const PART_LIST = ["guitar", "bass", "drums", "vocals"];
export const PART_LABEL = { guitar: "Guitar", bass: "Bass", drums: "Drums", vocals: "Vocals" };
// The five drum lanes, left to right.
export const DRUM_PADS = ["Kick", "Snare", "Hi-hat", "Tom", "Crash"];
export const KICK = 0, SNARE = 1, HAT = 2, TOM = 3, CRASH = 4;

// Lanes that follow a melody's shape: up a step when the pitch goes up, down when it
// goes down, the same lane for a repeat, a jump of two for a big leap.
export function contourLanes(notes, lanes = 5) {
  let lane = Math.floor(lanes / 2), prev = null;
  return notes.map((n) => {
    if (prev !== null && n.midi !== null && n.midi !== undefined) {
      const d = n.midi - prev;
      const step = d === 0 ? 0 : Math.sign(d) * (Math.abs(d) >= 5 ? 2 : 1);
      lane += step;
      if (lane < 0) lane = Math.min(lanes - 1, 1);
      if (lane > lanes - 1) lane = Math.max(0, lanes - 2);
    }
    if (n.midi !== null && n.midi !== undefined) prev = n.midi;
    return { t: n.t, lanes: [lane], len: n.len || 0, midi: n.midi ?? null };
  });
}

// Events closer than `within` seconds become one chord.
export function mergeChords(events, within = 0.03) {
  const out = [];
  for (const e of [...events].sort((a, b) => a.t - b.t)) {
    const last = out[out.length - 1];
    if (last && e.t - last.t < within) {
      for (const l of e.lanes) if (!last.lanes.includes(l)) last.lanes.push(l);
      last.lanes.sort((a, b) => a - b);
      last.len = Math.max(last.len, e.len);
    } else out.push({ ...e, lanes: [...e.lanes] });
  }
  return out;
}

// ---------------------------------------------------------------- the built-in song
export function partsFromBacking(song) {
  const ev = backingBetween(song, 0, song.duration);
  const beat = 60 / song.bpm;
  const bass = contourLanes(ev.filter((e) => e.kind === "bass")
    .map((e) => ({ t: e.t, midi: e.midi, len: e.len >= beat * 1.2 ? e.len * 0.8 : 0 })));
  const drums = [];
  for (const e of ev) {
    const b = Math.round(e.t / beat), bar = Math.floor(b / 4), inBar = ((b % 4) + 4) % 4;
    const fill = bar % 8 === 7 && inBar >= 2;               // a tom fill at the end of every eighth bar
    if (e.kind === "kick") drums.push({ t: e.t, lanes: [KICK], len: 0, midi: null });
    if (e.kind === "snare" && !fill) drums.push({ t: e.t, lanes: [SNARE], len: 0, midi: null });
    if (e.kind === "hat" && !e.soft && !fill) drums.push({ t: e.t, lanes: [HAT], len: 0, midi: null });
    if (e.kind === "kick" && inBar === 0 && bar % 4 === 0 && e.t > beat) drums.push({ t: e.t, lanes: [CRASH], len: 0, midi: null });
  }
  for (let bar = 7; bar * 4 * beat < song.duration; bar += 8) {
    for (let k = 0; k < 4; k++) drums.push({ t: (bar * 4 + 2) * beat + k * beat / 2, lanes: [TOM], len: 0, midi: null });
  }
  return { bass: mergeChords(bass.filter((e) => e.t < song.duration)), drums: mergeChords(drums.filter((e) => e.t < song.duration)) };
}

// ---------------------------------------------------------------- a song file
const HOP = 0.01;   // seconds between envelope readings

// The loudness of one band of the signal every HOP seconds. Band edges are two
// one-pole stages each (12 dB an octave), steep enough that a big kick does not read
// as a snare: `lo` Hz high-pass (0 = none) then `hi` Hz low-pass (0 = none).
export function bandEnvelope(samples, rate, lo, hi) {
  const hop = Math.max(1, Math.round(HOP * rate)), n = Math.floor(samples.length / hop);
  const out = new Float32Array(n);
  const aLo = lo ? Math.exp((-2 * Math.PI * lo) / rate) : 0, aHi = hi ? Math.exp((-2 * Math.PI * hi) / rate) : 0;
  let h1 = 0, h2 = 0, l1 = 0, l2 = 0;
  for (let k = 0; k < n; k++) {
    let sum = 0;
    for (let i = k * hop, end = i + hop; i < end; i++) {
      let x = samples[i];
      if (lo) { h1 = aLo * h1 + (1 - aLo) * x; x -= h1; h2 = aLo * h2 + (1 - aLo) * x; x -= h2; }
      if (hi) { l1 = aHi * l1 + (1 - aHi) * x; l2 = aHi * l2 + (1 - aHi) * l1; x = l2; }
      sum += x * x;
    }
    out[k] = Math.sqrt(sum / hop);
  }
  return out;
}

// Where a band's loudness jumps: the rise in log level over a few hops, above a
// threshold that follows the band's own recent level, peak-picked with a minimum gap.
// Returns [{ t, strength }].
export function onsets(env, { gap = 0.09, k = 1.6, floor = 0.06 } = {}) {
  const n = env.length, rise = new Float32Array(n);
  for (let i = 3; i < n; i++) rise[i] = Math.max(0, Math.log1p(env[i] * 40) - Math.log1p(env[i - 3] * 40));
  const W = Math.round(0.5 / HOP), out = [];
  let top = 0;
  for (let i = 0; i < n; i++) top = Math.max(top, rise[i]);
  const minRise = top * floor;
  let lastT = -Infinity;
  for (let i = 1; i < n - 1; i++) {
    if (rise[i] <= rise[i - 1] || rise[i] < rise[i + 1] || rise[i] < minRise) continue;
    let s = 0, c = 0;
    for (let j = Math.max(0, i - W); j < Math.min(n, i + W); j++) { s += rise[j]; c++; }
    if (rise[i] < (s / c) * k) continue;
    const t = (i - 2) * HOP;
    if (t - lastT < gap) continue;
    out.push({ t, strength: rise[i] / (top || 1) });
    lastT = t;
  }
  return out;
}

// The pitch of the bass at time t: autocorrelation of the low end over 1024 samples,
// searched from 40 to 260 Hz. Returns a midi number or null.
function bassPitch(low, rate, t) {
  const N = Math.min(2048, Math.round(rate * 0.06)), i0 = Math.round((t + 0.02) * rate);
  if (i0 + N + Math.round(rate / 40) >= low.length) return null;
  let best = 0, bestLag = 0, energy = 0;
  for (let i = 0; i < N; i++) energy += low[i0 + i] * low[i0 + i];
  if (energy < 1e-6) return null;
  for (let lag = Math.round(rate / 260); lag <= Math.round(rate / 40); lag++) {
    let s = 0;
    for (let i = 0; i < N; i++) s += low[i0 + i] * low[i0 + i + lag];
    if (s > best) { best = s; bestLag = lag; }
  }
  if (!bestLag || best < energy * 0.3) return null;
  return Math.round(69 + 12 * Math.log2(rate / bestLag / 440));
}

// How much each band jumps at hop i, against that band's loudest hits: the peak just
// after minus the level just before.
function jumpAt(env, top, i) {
  let after = 0, before = 0, c = 0;
  for (let j = i; j < Math.min(env.length, i + 4); j++) after = Math.max(after, env[j]);
  for (let j = Math.max(0, i - 7); j < Math.max(0, i - 2); j++) { before += env[j]; c++; }
  return Math.max(0, after - (c ? before / c : 0)) / (top || 1);
}

// A band's loudest hits (its 99.5th percentile): a hit is measured against the band's
// real hits, so the sizzle a hat leaves in the snare band reads small.
function loudest(a) {
  const s = Float32Array.from(a).sort();
  return s[Math.floor(s.length * 0.995)] || 1;
}

export function partsFromAudio(samples, rate) {
  const bands = {
    kick: bandEnvelope(samples, rate, 0, 110),
    tom: bandEnvelope(samples, rate, 150, 500),
    snare: bandEnvelope(samples, rate, 1500, 5000),
    hat: bandEnvelope(samples, rate, 7000, 0),
  };
  const top = Object.fromEntries(Object.entries(bands).map(([k, v]) => [k, loudest(v)]));
  // Every hit, from whichever band heard it, merged when they are the same moment.
  const all = [];
  for (const env of Object.values(bands)) for (const o of onsets(env, { gap: 0.09, k: 1.5 })) all.push(o.t);
  all.sort((a, b) => a - b);
  const hits = [];
  for (const t of all) if (!hits.length || t - hits[hits.length - 1] > 0.035) hits.push(t);
  // Each hit is named by which bands jumped, each against its own usual level: the
  // lows are a kick, the mids a snare, the highs alone a hat, the highs with a big
  // kick a crash, the low-mids alone a tom. A hit can be two pads at once.
  const drums = [];
  for (const t of hits) {
    const i = Math.round(t / HOP) + 2;
    const j = Object.fromEntries(Object.keys(bands).map((k) => [k, jumpAt(bands[k], top[k], i)]));
    const lanes = [];
    if (j.kick > 0.45) lanes.push(KICK);
    if (j.snare > 0.45 && j.snare > j.hat * 0.7) lanes.push(SNARE);
    else if (j.hat > 0.4) lanes.push(j.kick > 0.8 && j.hat > 0.9 ? CRASH : HAT);
    if (!lanes.length && j.tom > 0.5) lanes.push(TOM);
    if (lanes.length) drums.push({ t, lanes, len: 0, midi: null });
  }
  // The bass: low notes with their pitch, laid out by the shape of the bass line.
  // Under 260 Hz nothing is lost at an eighth of the rate, and the pitch search is
  // 60 times cheaper there.
  const D = Math.max(1, Math.floor(rate / 2400));
  const low = new Float32Array(Math.floor(samples.length / D));
  const a = Math.exp((-2 * Math.PI * 260) / rate);
  let y1 = 0, y2 = 0;
  for (let i = 0; i < samples.length; i++) {
    y1 = a * y1 + (1 - a) * samples[i]; y2 = a * y2 + (1 - a) * y1;
    if (i % D === 0 && i / D < low.length) low[i / D] = y2;
  }
  const lowRate = rate / D;
  const bassHits = onsets(bandEnvelope(samples, rate, 30, 260), { gap: 0.14, k: 1.4 });
  const bassNotes = [];
  for (const o of bassHits) {
    const midi = bassPitch(low, lowRate, o.t);
    if (midi !== null) bassNotes.push({ t: o.t, midi, len: 0 });
  }
  return { bass: contourLanes(bassNotes), drums: mergeChords(drums) };
}
