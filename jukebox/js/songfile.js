// Song Road: a song file the player chose, turned into everything the game needs:
// the notes (the live charter's own rules, run over the whole song in one go), the
// singer's line, the tempo and the road. Nothing leaves the device: the browser decodes
// the file and this reads the samples. Pure apart from yielding to keep the page alive
// (tests/songfile.test.mjs).
import { createCharter, feed } from "./live.js";
import { buildRoad, levels } from "./roadmap.js";
import { partsFromAudio } from "./parts.js";

// The decoded audio, mixed down to one channel.
export function mono(buffer) {
  const n = buffer.length, ch = buffer.numberOfChannels;
  if (ch === 1) return buffer.getChannelData(0);
  const out = new Float32Array(n);
  for (let c = 0; c < ch; c++) {
    const d = buffer.getChannelData(c);
    for (let i = 0; i < n; i++) out[i] += d[i] / ch;
  }
  return out;
}

// Gems from the charter, grouped back into the song's guitar part: one event per moment,
// with every lane struck at that moment.
function guitarFrom(gems) {
  const byT = new Map();
  for (const g of gems) {
    const key = Math.round(g.t * 1000);
    const e = byT.get(key) || { t: g.t, lanes: [], len: 0, midi: g.midi ?? 60 };
    if (!e.lanes.includes(g.lane)) e.lanes.push(g.lane);
    e.len = Math.max(e.len, g.len || 0);
    byT.set(key, e);
  }
  return [...byT.values()].sort((a, b) => a.t - b.t).map((e) => ({ ...e, lanes: e.lanes.sort((a, b) => a - b) }));
}

// Dense, distorted music (metal, a wall of guitars) has few sharp attacks, so the
// charter can leave long loud stretches empty. Those stretches get notes on the song's
// own beat grid: the beat length from the tempo, its phase from the notes that were
// found (a circular mean), placed only where the music is loud and nothing is near.
// Lanes walk up and down by a step, the way a riff moves. Returns the filled part.
export function fillBeats(guitar, bpm, energyAt, duration, { loud = 0.45, keepAway = 0.6 } = {}) {
  if (!(bpm > 0) || guitar.length < 4) return guitar;
  const p = 60 / bpm;
  let sx = 0, sy = 0;
  for (const e of guitar) { const a = (2 * Math.PI * e.t) / p; sx += Math.cos(a); sy += Math.sin(a); }
  const phase = ((Math.atan2(sy, sx) / (2 * Math.PI)) * p + p) % p;
  const times = guitar.map((e) => e.t);
  const out = guitar.slice();
  let j = 0, lane = 2, step = 1, n = 0;
  for (let t = phase; t < duration - 0.5; t += p) {
    while (j < times.length && times[j] < t - p) j++;
    let near = false;
    for (let k = j; k < times.length && times[k] < t + p; k++) if (Math.abs(times[k] - t) < p * keepAway) { near = true; break; }
    if (near || energyAt(t) < loud) continue;
    if (lane + step < 0 || lane + step > 4 || (n++ % 4 === 3)) step = -step;
    lane = Math.max(0, Math.min(4, lane + step));
    out.push({ t, lanes: [lane], len: 0, midi: 60, filled: true });
  }
  return out.sort((a, b) => a.t - b.t);
}

// A song with no clear voice (an instrumental) still gets a line to sing: the lead
// melody the charter heard, moved into a singing range, one note at a time and never
// faster than a singer can follow.
export function vocalsFromMelody(guitar, { low = 55, high = 72, minGap = 0.3, maxLen = 0.7 } = {}) {
  const out = [];
  const notes = guitar.filter((e) => e.midi !== null && e.midi !== undefined && !e.filled);
  for (let i = 0; i < notes.length; i++) {
    const e = notes[i];
    if (out.length && e.t - out[out.length - 1].t < minGap) continue;
    let midi = e.midi;
    while (midi < low) midi += 12;
    while (midi > high) midi -= 12;
    const next = notes.slice(i + 1).find((n) => n.t - e.t >= minGap);
    out.push({ t: e.t, end: Math.min(e.t + maxLen, next ? next.t - 0.05 : e.t + maxLen), midi });
  }
  return out;
}

// `buffer`: an AudioBuffer (or anything with sampleRate, length, numberOfChannels,
// getChannelData). Returns { song, road }. `onProgress(share)` is told how far it got.
export async function chartFile(buffer, { title = "Your song", onProgress = () => {}, chunk = 16384, yieldEvery = 0.12 } = {}) {
  // Notes and beats need nothing above ~10 kHz: halve a CD-rate song first (averaging
  // pairs is a gentle low-pass), which halves the work.
  let rate = buffer.sampleRate;
  let samples = mono(buffer);
  if (rate > 30000) {
    const half = new Float32Array(samples.length >> 1);
    for (let i = 0; i < half.length; i++) half[i] = (samples[2 * i] + samples[2 * i + 1]) * 0.5;
    samples = half;
    rate /= 2;
  }
  const duration = samples.length / rate;
  if (duration < 10) throw new Error("that song is under ten seconds long");
  const st = createCharter(rate, { silenceEnd: Infinity, pitchEvery: 4 });
  let last = Date.now();
  for (let i = 0; i < samples.length; i += chunk) {
    feed(st, samples.subarray(i, Math.min(samples.length, i + chunk)), i / rate);
    if (Date.now() - last > yieldEvery * 1000) {
      onProgress(i / samples.length);
      await new Promise((r) => setTimeout(r, 0));
      last = Date.now();
    }
  }
  onProgress(1);
  const found = guitarFrom(st.gems.filter((g) => g.t < duration - 0.3));
  if (found.length < 8) throw new Error("no beat could be heard in that song");
  const lv = levels(samples, rate);
  const energyAt = (t) => lv.energy[Math.max(0, Math.min(lv.energy.length - 1, Math.round(t / lv.step)))];
  const guitar = fillBeats(found, st.bpm || 120, energyAt, duration);
  const heard = partsFromAudio(samples, rate);
  const voice = st.vocals.filter((v) => v.end < duration);
  const song = {
    title, artist: "Your music", bpm: st.bpm || 120, lanes: 5, duration,
    guitar, vocals: voice.length >= 8 ? voice : vocalsFromMelody(found), lyrics: [],
    parts: { guitar, bass: fillBeats(heard.bass, st.bpm || 120, energyAt, duration, { loud: 0.5, keepAway: 0.9 }), drums: heard.drums },
  };
  const road = buildRoad(lv);
  return { song, road };
}
