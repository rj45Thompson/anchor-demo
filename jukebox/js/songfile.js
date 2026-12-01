// Song Road: a song file the player chose, turned into everything the game needs:
// the notes (the live charter's own rules, run over the whole song in one go), the
// singer's line, the tempo and the road. Nothing leaves the device: the browser decodes
// the file and this reads the samples. Pure apart from yielding to keep the page alive
// (tests/songfile.test.mjs).
import { createCharter, feed } from "./live.js";
import { buildRoad, levels } from "./roadmap.js";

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
  const guitar = guitarFrom(st.gems.filter((g) => g.t < duration - 0.3));
  if (guitar.length < 8) throw new Error("no beat could be heard in that song");
  const song = {
    title, artist: "Your music", bpm: st.bpm || 120, lanes: 5, duration,
    guitar, vocals: st.vocals.filter((v) => v.end < duration), lyrics: [],
  };
  const road = buildRoad(levels(samples, rate));
  return { song, road };
}
