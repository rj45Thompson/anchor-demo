// The beat-grid backing of a written chart: what parts.js reads bass and drum charts from. Nothing here makes a
// sound; the game plays recordings (tests/audio.test.mjs).
import { beatSeconds } from "./chart.js";


// A minor, four bars round: the chart was written over this.
const PROGRESSION = [45, 41, 48, 43];   // A2 F2 C3 G2

export function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Every backing event in [from, to): drums and bass, worked out from the tempo rather
// than stored, so a chart of any length has a band behind it.
export function backingBetween(song, from, to) {
  const beat = beatSeconds(song);
  const out = [];
  // Walk a beat wider than the window at each end: a beat whose downbeat falls
  // outside it can still own an off-beat event inside it, and skipping the beat would
  // drop that event for good. The filter at the end is what decides what is in.
  const first = Math.max(0, Math.floor(from / beat) - 1);
  const last = Math.ceil(to / beat) + 1;
  for (let b = first; b < last; b++) {
    const t = b * beat;
    const inBar = b % 4;
    const bar = Math.floor(b / 4);
    if (inBar === 0 || inBar === 2) out.push({ t, kind: "kick" });
    if (inBar === 1 || inBar === 3) out.push({ t, kind: "snare" });
    out.push({ t, kind: "hat" });
    out.push({ t: t + beat / 2, kind: "hat", soft: true });
    // The bass walks the progression, one chord a bar, with a push on the and of 3.
    const root = PROGRESSION[bar % PROGRESSION.length];
    if (inBar === 0) out.push({ t, kind: "bass", midi: root, len: beat * 1.6 });
    if (inBar === 2) out.push({ t, kind: "bass", midi: root, len: beat * 0.7 });
    if (inBar === 3) out.push({ t: t + beat / 2, kind: "bass", midi: root + 7, len: beat * 0.4 });
  }
  return out.filter((e) => e.t >= from && e.t < to).sort((a, b) => a.t - b.t);
}

// The guitar line the chart is written for: one voice per strum, so a chord sounds as
// one note rather than as a cluster.
export function melodyBetween(song, from, to) {
  const out = [];
  for (const e of song.guitar) {
    if (e.t < from || e.t >= to) continue;
    out.push({ t: e.t, kind: "lead", midi: e.midi === null ? 57 : e.midi, len: Math.max(0.12, e.len || beatSeconds(song) * 0.45) });
  }
  return out;
}

export function eventsBetween(song, from, to) {
  return [...backingBetween(song, from, to), ...melodyBetween(song, from, to)].sort((a, b) => a.t - b.t);
}
