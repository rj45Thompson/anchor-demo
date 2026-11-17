// Live charting (UC-Y, steps Y3 and Y5): a song heard through a shared browser tab
// becomes gems and a vocal line while it plays. The room hears the tab LEAD seconds late
// (capture.js holds the sound back with a DelayNode), and in that time this file listens
// ahead and writes the chart, so every gem reaches the line as its sound comes out.
//
// What it hears, and what it makes of it:
//   - a note starts where the spectrum jumps (spectral flux), above a threshold that
//     follows the music's own loudness, so quiet songs chart and silence never does;
//   - the lane follows the melody's direction (the strongest pitch class): up moves the
//     gem right, down moves it left, a repeat stays put;
//   - a big accent becomes a two-lane chord, a note that keeps ringing a sustain;
//   - a steady pitch held long enough becomes a note for the singer;
//   - the tempo is read from the gaps between notes.
// It never invents: no sound, no gem. Pure functions, no browser APIs (tests/live.test.mjs).
import { detectPitch, hzToMidi } from "../../karaoke/js/pitch.js";

export const LIVE = {
  frame: 2048,          // samples analysed at once
  hop: 512,             // samples between analyses
  lead: 3.0,            // seconds the room hears the music after the game does
  lookahead: 0.22,      // seconds of later sound a note waits for before it is called
  thresholdBack: 0.5,   // seconds before a note that the threshold's median covers
  thresholdK: 1.5,      // a note's flux must clear the local median by this factor...
  floorShare: 0.12,     // ...and this share of the loudest recent flux, so a lull stays quiet
  silenceRms: 0.004,    // below this the tab is silent
  peakWindow: 0.05,     // seconds either side a note must be the biggest jump in
  minGap: 0.15,         // seconds between gems: the densest the chart gets
  riseMin: 1.1,         // a note's level just after it over the level just before, at least
  chordFactor: 2.2,     // a note this many times stronger than the recent notes is struck as a chord
  chordGap: 1.0,        // seconds between chords at the most
  pitchFrame: 8192,     // samples a note's pitch is read from, starting at the note (~6 Hz a bin)
  sustainMin: 0.45,     // a note ringing this long becomes a sustain
  sustainKeep: 0.45,    // ...while its pitch class keeps this share of its strength
  sustainMax: 2.5,
  pitchEvery: 2,        // read the vocal pitch every this many hops
  pitchWindow: 1024,    // samples the pitch reader takes
  vocalMin: 0.18,       // a pitch held this long is a note for the singer
  vocalSpread: 0.7,     // semitones a held pitch may wander and still be one note
  tempoWindow: 8,       // seconds of notes the tempo is read from
  silenceEnd: 6,        // seconds of silence after music that end the song
  lanes: 5,
};

// ---------------------------------------------------------------- FFT
function fftTables(n) {
  const levels = Math.log2(n);
  if (!Number.isInteger(levels)) throw new Error(`frame must be a power of two, got ${n}`);
  const rev = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    let r = 0;
    for (let b = 0; b < levels; b++) r |= ((i >> b) & 1) << (levels - 1 - b);
    rev[i] = r;
  }
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos((2 * Math.PI * i) / n); sin[i] = Math.sin((2 * Math.PI * i) / n); }
  const hann = new Float64Array(n);
  for (let i = 0; i < n; i++) hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
  return { n, rev, cos, sin, hann, re: new Float64Array(n), im: new Float64Array(n) };
}

// Magnitudes of the windowed frame's first n/2 bins, into `out`.
function magnitudes(T, frame, out) {
  const { n, rev, cos, sin, hann, re, im } = T;
  for (let i = 0; i < n; i++) { re[rev[i]] = frame[i] * hann[i]; im[rev[i]] = 0; }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1, step = n / size;
    for (let start = 0; start < n; start += size) {
      for (let k = 0; k < half; k++) {
        const c = cos[k * step], s = sin[k * step];
        const a = start + k, b = a + half;
        const tr = re[b] * c + im[b] * s, ti = im[b] * c - re[b] * s;
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
      }
    }
  }
  for (let k = 0; k < n / 2; k++) out[k] = Math.hypot(re[k], im[k]) / (n / 4);
}

// ---------------------------------------------------------------- the charter
export function createCharter(sampleRate, options = {}) {
  const o = { ...LIVE, ...options };
  if (!(sampleRate > 0)) throw new Error(`sample rate must be above 0, got ${sampleRate}`);
  const T = fftTables(o.frame);
  const bins = o.frame / 2;
  // Which pitch class each bin belongs to, for bins from 55 Hz to 2 kHz; -1 outside.
  const pcOf = new Int8Array(bins).fill(-1);
  for (let k = 1; k < bins; k++) {
    const hz = (k * sampleRate) / o.frame;
    if (hz >= 55 && hz <= 2000) pcOf[k] = ((Math.round(hzToMidi(hz)) % 12) + 12) % 12;
  }
  const fluxTop = Math.min(bins, Math.round((8000 * o.frame) / sampleRate));
  return {
    o, sampleRate, T, bins, pcOf, fluxTop,
    hopSec: o.hop / sampleRate,
    ring: new Float32Array(o.frame),   // the last `frame` samples
    pending: new Float32Array(o.hop),  // samples waiting to make up the next hop
    hist: new Float32Array(Math.max(o.pitchFrame * 2, 16384)),   // recent samples, circular
    histCount: 0,                      // samples ever written to hist
    t0: null,                          // song time of the first sample fed
    P: fftTables(o.pitchFrame),        // the note-pitch FFT
    pmag: new Float64Array(o.pitchFrame / 2),
    noteStrengths: [],                 // flux of recent notes, for telling an accent
    pendingCount: 0,
    filled: 0,
    mag: new Float64Array(bins),
    prevLog: new Float64Array(bins),
    hops: [],                          // { t, flux, rms, chroma }
    next: 0,                           // first hop not yet considered for a note
    loud: 0,                           // the loudest recent flux, decaying
    gems: [],                          // the chart, time-ordered, appended to as it is written
    vocals: [],                        // the singer's notes, likewise
    lastNote: -Infinity, lastChord: -Infinity,
    lane: Math.floor(o.lanes / 2), lastMidi: null,
    holding: null,                     // the sustain being measured: { gem, pc, strength }
    run: null,                         // the vocal pitch being followed: { t, midis, note }
    hopCount: 0,
    noteTimes: [],
    bpm: null,
    heardAt: null, quietSince: null, ended: null,
  };
}

function chromaOf(st) {
  const c = new Float64Array(12);
  for (let k = 1; k < st.bins; k++) {
    const pc = st.pcOf[k];
    if (pc >= 0) c[pc] += st.mag[k] * st.mag[k];
  }
  return c;
}

function median(values) {
  const s = [...values].sort((a, b) => a - b);
  return s.length ? s[s.length >> 1] : 0;
}

// Feeds `samples` (mono, any length) whose first sample was at song time `t`. Samples
// collect a hop at a time, so the chart is the same however the input is chunked.
// Returns what this call added to the chart: { gems, vocals }.
export function feed(st, samples, t) {
  const added = { gems: [], vocals: [] };
  const { o } = st;
  if (st.t0 === null) st.t0 = t;
  let i = 0;
  while (i < samples.length) {
    const take = Math.min(o.hop - st.pendingCount, samples.length - i);
    st.pending.set(samples.subarray(i, i + take), st.pendingCount);
    st.pendingCount += take;
    i += take;
    if (st.pendingCount < o.hop) break;
    st.ring.copyWithin(0, o.hop);
    st.ring.set(st.pending, o.frame - o.hop);
    for (let k = 0; k < o.hop; k++) st.hist[(st.histCount + k) % st.hist.length] = st.pending[k];
    st.histCount += o.hop;
    st.pendingCount = 0;
    st.filled += o.hop;
    // The frame's time is its centre: its last sample was just before sample i.
    if (st.filled >= o.frame) analyse(st, t + i / st.sampleRate - o.frame / 2 / st.sampleRate, added);
  }
  return added;
}

function analyse(st, t, added) {
  const { o } = st;
  magnitudes(st.T, st.ring, st.mag);
  let flux = 0, sq = 0;
  for (let k = 1; k < st.fluxTop; k++) {
    const lg = Math.log1p(100 * st.mag[k]);
    const d = lg - st.prevLog[k];
    if (d > 0) flux += d;
    st.prevLog[k] = lg;
  }
  for (let i = 0; i < o.frame; i++) sq += st.ring[i] * st.ring[i];
  const rms = Math.sqrt(sq / o.frame);
  const chroma = chromaOf(st);
  st.hops.push({ t, flux, rms, chroma });
  st.loud = Math.max(flux, st.loud * Math.exp(-st.hopSec / 4));
  st.hopCount++;

  // Silence: when the music started, and when it stopped for good.
  if (rms >= o.silenceRms) {
    if (st.heardAt === null) st.heardAt = t;
    st.quietSince = null;
  } else if (st.heardAt !== null) {
    if (st.quietSince === null) st.quietSince = t;
    if (st.ended === null && st.gems.length && t - st.quietSince >= o.silenceEnd) st.ended = st.quietSince;
  }

  growSustain(st, t, chroma);
  readPitch(st, t, added);

  // Call notes on hops old enough to have their lookahead heard.
  const ready = st.hops.length - 1 - Math.ceil(o.lookahead / st.hopSec);
  while (st.next <= ready) pickNote(st, st.next++, added);

  // Forget hops nothing will look at again.
  const keep = Math.ceil((o.thresholdBack + 1) / st.hopSec);
  if (st.next > keep * 2) {
    const drop = st.next - keep;
    st.hops.splice(0, drop);
    st.next -= drop;
  }
}

function pickNote(st, i, added) {
  const { o } = st;
  const h = st.hops[i];
  if (h.rms < o.silenceRms) return;
  const w = Math.max(1, Math.round(o.peakWindow / st.hopSec));
  for (let j = Math.max(0, i - w); j <= Math.min(st.hops.length - 1, i + w); j++) {
    if (j !== i && st.hops[j].flux > h.flux) return;   // not the biggest jump around here
  }
  const back = Math.round(o.thresholdBack / st.hopSec);
  const ahead = Math.round(o.lookahead / st.hopSec);
  const around = [];
  for (let j = Math.max(0, i - back); j <= Math.min(st.hops.length - 1, i + ahead); j++) around.push(st.hops[j].flux);
  const threshold = Math.max(median(around) * o.thresholdK, st.loud * o.floorShare, 1e-6);
  if (h.flux < threshold) return;
  if (h.t - st.lastNote < o.minGap) return;
  // A note brings sound in: the level just after it must be above the level just before.
  // A note that is fading out splashes the spectrum too, but the level falls.
  const before = st.hops[Math.max(0, i - 3)].rms, after = st.hops[Math.min(st.hops.length - 1, i + 2)].rms;
  if (after < before * o.riseMin) return;

  // The lane follows the melody: the note's pitch, read from the note itself. Up moves
  // right, down moves left, a repeat stays; a jump of more than a fifth is read as the
  // same note an octave away, which is what an octave slip in the reading usually is.
  const midi = notePitch(st, h.t);
  if (midi !== null && st.lastMidi !== null) {
    let step = midi - st.lastMidi;
    while (step > 7) step -= 12;
    while (step < -7) step += 12;
    const move = Math.abs(step) < 0.5 ? 0 : Math.sign(step) * (Math.abs(step) > 2.5 ? 2 : 1);
    let lane = st.lane + move;
    if (lane < 0) lane = Math.min(o.lanes - 1, -lane);           // bounce off the edges
    if (lane > o.lanes - 1) lane = Math.max(0, 2 * (o.lanes - 1) - lane);
    st.lane = lane;
  }
  if (midi !== null) st.lastMidi = midi;
  const pc = midi === null ? 0 : ((Math.round(midi) % 12) + 12) % 12;
  const sum = new Float64Array(12);
  for (let j = i; j <= Math.min(st.hops.length - 1, i + 3); j++) for (let p = 0; p < 12; p++) sum[p] += st.hops[j].chroma[p];

  // An accent is a note much stronger than the notes around it, not just over the hush
  // between them.
  const recent = st.noteStrengths.length >= 4 ? median(st.noteStrengths) : Infinity;
  st.noteStrengths.push(h.flux);
  if (st.noteStrengths.length > 16) st.noteStrengths.shift();
  const lanes = [st.lane];
  if (h.flux >= recent * o.chordFactor && h.t - st.lastChord >= o.chordGap) {
    lanes.push(st.lane <= 1 ? st.lane + 2 : st.lane - 2);
    lanes.sort((a, b) => a - b);
    st.lastChord = h.t;
  }
  // A new note ends the sustain before it, and cuts its tail short of this note so a
  // player can let go and strike again; a tail that would be too short is no sustain.
  if (st.holding) {
    for (const g of st.holding.gems) {
      const room = h.t - g.t - o.minGap;
      g.len = Math.min(g.len, room) >= o.sustainMin ? Math.min(g.len, room) : 0;
    }
  }
  st.holding = null;
  const chord = st.gems.length ? st.gems[st.gems.length - 1].chord + 1 : 0;
  let first = null;
  for (const lane of lanes) {
    const gem = { id: st.gems.length, chord, chordSize: lanes.length, lane, t: h.t, len: 0, midi, strength: h.flux / threshold };
    st.gems.push(gem);
    added.gems.push(gem);
    first = first || gem;
  }
  st.holding = { gems: st.gems.slice(-lanes.length), pc, strength: sum[pc] / Math.min(4, st.hops.length - i), from: h.t };
  st.lastNote = h.t;
  st.noteTimes.push(h.t);
  while (st.noteTimes.length && st.noteTimes[0] < h.t - o.tempoWindow) st.noteTimes.shift();
  st.bpm = tempoOf(st.noteTimes) ?? st.bpm;
}

// While the note's pitch class keeps ringing, its gems grow a tail.
function growSustain(st, t, chroma) {
  const h = st.holding;
  if (!h) return;
  if (chroma[h.pc] < h.strength * st.o.sustainKeep || t - h.from > st.o.sustainMax) {
    st.holding = null;
    return;
  }
  const len = t - h.from;
  if (len >= st.o.sustainMin) for (const g of h.gems) g.len = Math.min(st.o.sustainMax, len);
}

// The singer's line: a pitch held steady long enough becomes a note, and grows while held.
function readPitch(st, t, added) {
  const { o } = st;
  if (st.hopCount % o.pitchEvery) return;
  // YIN compares the window with itself up to its longest period later, so it is handed
  // the whole frame and told to judge `pitchWindow` samples of it.
  const hz = detectPitch(st.ring, st.sampleRate, { pitchMinHz: 80, pitchMaxHz: 1000, yinThreshold: 0.15, minRms: 0.01, window: o.pitchWindow });
  const midi = hz === null ? null : hzToMidi(hz);
  const r = st.run;
  if (r && midi !== null && Math.abs(midi - median(r.midis)) <= o.vocalSpread) {
    r.midis.push(midi);
    r.last = t;
  } else {
    st.run = midi === null ? null : { t, last: t, midis: [midi], note: null };
  }
  const run = st.run;
  if (!run || run.last - run.t < o.vocalMin) return;
  const target = Math.round(median(run.midis));
  if (!run.note) {
    run.note = { t: run.t, end: run.last, midi: target };
    st.vocals.push(run.note);
    added.vocals.push(run.note);
  } else {
    run.note.end = run.last;
    run.note.midi = target;
  }
}

// The pitch of the note that starts at song time `t`, in MIDI, from `pitchFrame` samples
// beginning just after it: each candidate from C2 to C7 scores the strength of its first
// six harmonics, and an octave above wins a near tie (summing harmonics favours the
// octave below). Null when those samples are not in the history yet or are silent.
function notePitch(st, t) {
  const { o } = st;
  const n = o.pitchFrame;
  const start = Math.round((t - st.t0 + 0.012) * st.sampleRate);
  if (start < st.histCount - st.hist.length || start + n > st.histCount) return null;
  const frame = new Float32Array(n);
  let sq = 0;
  for (let k = 0; k < n; k++) { const v = st.hist[(start + k) % st.hist.length]; frame[k] = v; sq += v * v; }
  if (Math.sqrt(sq / n) < o.silenceRms) return null;
  magnitudes(st.P, frame, st.pmag);
  const binHz = st.sampleRate / n;
  const peak = (hz) => {
    const k = Math.round(hz / binHz);
    if (k < 1 || k + 1 >= st.pmag.length) return 0;
    return Math.max(st.pmag[k - 1], st.pmag[k], st.pmag[k + 1]);
  };
  const score = new Float64Array(97);
  for (let m = 36; m <= 96; m++) {
    const f0 = 440 * Math.pow(2, (m - 69) / 12);
    let sc = 0;
    for (let hn = 1; hn <= 6; hn++) sc += Math.pow(0.84, hn - 1) * peak(f0 * hn);
    score[m] = sc;
  }
  let best = 36;
  for (let m = 37; m <= 96; m++) if (score[m] > score[best]) best = m;
  if (best + 12 <= 96 && score[best + 12] >= 0.8 * score[best]) best += 12;
  return score[best] > 0 ? best : null;
}

// Beats per minute from the gaps between recent notes. Each tempo from 70 to 180 scores
// how well the gaps land on whole beats (1 to 4), a gap of k beats counting 1/k, so the
// tempo that makes the common gaps single beats wins over one that only divides them.
// Null with too few notes.
export function tempoOf(times) {
  if (times.length < 8) return null;
  let best = null, bestScore = -Infinity;
  for (let bpm = 70; bpm <= 180; bpm += 0.5) {
    const beat = 60 / bpm;
    let score = 0;
    for (let a = 0; a < times.length; a++) {
      for (let b = a + 1; b < Math.min(times.length, a + 6); b++) {
        const beats = (times[b] - times[a]) / beat;
        const k = Math.round(beats);
        if (k < 1 || k > 4) continue;
        const off = Math.abs(beats - k) * beat;                   // seconds off a whole beat
        score += Math.exp(-((off / 0.02) ** 2)) / k;
      }
    }
    // Ties go to the tempo nearest 120, the most common in popular music.
    score -= Math.abs(bpm - 120) * 1e-6;
    if (score > bestScore) { bestScore = score; best = bpm; }
  }
  return best;
}
