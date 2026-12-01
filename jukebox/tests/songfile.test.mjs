// A song file becomes notes on its beats and a road, quickly enough to wait for.
import { suite } from "./harness.mjs";
import { chartFile, mono } from "../js/songfile.js";
import { buildGems } from "../js/chart.js";
import { forLevel } from "../js/difficulty.js";

const t = suite("songfile");
const rate = 22050, seconds = 40, bpm = 120;
// A test song: a drum hit and a note on every beat, quiet for 15 s and loud after.
const left = new Float32Array(rate * seconds), right = new Float32Array(rate * seconds);
const beats = [];
for (let b = 0; b * (60 / bpm) < seconds - 1; b++) {
  const bt = 0.5 + b * (60 / bpm);
  beats.push(bt);
  const amp = bt < 15 ? 0.15 : 0.7;
  const midi = 57 + [0, 3, 5, 7, 10, 7, 5, 3][b % 8];
  const hz = 440 * 2 ** ((midi - 69) / 12);
  for (let i = 0; i < rate * 0.3; i++) {
    const k = Math.floor(bt * rate) + i;
    if (k >= left.length) break;
    const env = Math.exp(-i / (rate * 0.08));
    const v = amp * env * (Math.sin((2 * Math.PI * hz * i) / rate) + 0.6 * Math.sin((2 * Math.PI * 55 * i) / rate));
    left[k] += v; right[k] += v * 0.9;
  }
}
const buffer = { sampleRate: rate, length: left.length, numberOfChannels: 2, getChannelData: (c) => (c ? right : left) };
t.check("stereo mixes to one channel", Math.abs(mono(buffer)[Math.floor(0.52 * rate)] - (left[Math.floor(0.52 * rate)] + right[Math.floor(0.52 * rate)]) / 2) < 1e-6);

const t0 = Date.now();
let progress = 0;
const { song, road } = await chartFile(buffer, { title: "Test", onProgress: (p) => { progress = p; } });
const took = (Date.now() - t0) / 1000;
t.check(`a 40 s song charts in under 8 s (${took.toFixed(1)} s)`, took < 8);
t.eq("progress reaches the end", progress, 1);
t.check(`notes were written (${song.guitar.length})`, song.guitar.length > 30);
const near = song.guitar.filter((e) => beats.some((b) => Math.abs(b - e.t) < 0.06)).length;
t.check(`notes land on the beats (${near}/${song.guitar.length})`, near / song.guitar.length > 0.85);
t.check(`the tempo is heard (${song.bpm})`, Math.abs(song.bpm - bpm) <= 3 || Math.abs(song.bpm - bpm * 2) <= 6);
t.check("every level can be built from it", ["easy", "medium", "hard"].every((l) => buildGems(forLevel(song, l)).length > 10));
t.check("the road follows the song", road.y.length > 0 && Math.abs(road.duration - seconds) < 0.2);
let threw = false;
try { await chartFile({ sampleRate: rate, length: rate * 5, numberOfChannels: 1, getChannelData: () => new Float32Array(rate * 5) }); } catch { threw = true; }
t.check("a clip under ten seconds is refused", threw);
t.done();
