// Band party on an untouched TV: the sound is switched on while the game is paused.
// The song must start where the (frozen) clock stands, and the context must stay held until Resume.
import assert from "node:assert/strict";
const stub = () => new Proxy(function () {}, { get: (t, k) => (k === "value" ? 0 : stub()), set: () => true, apply: () => stub() });
globalThis.fetch = () => new Promise(() => {});
const { createFileAudio } = await import("../js/fileaudio.js");
let release, started = [], suspended = 0;
const ctx = {
  state: "suspended", currentTime: 100, destination: stub(),
  createGain: () => stub(), createAnalyser: () => ({ ...stub(), fftSize: 0, frequencyBinCount: 64, getByteFrequencyData() {} }),
  createBufferSource: () => ({ connect() {}, start: (...a) => started.push(a), stop() {}, set buffer(b) {} }),
  createBiquadFilter: () => stub(), createOscillator: () => stub(), createDynamicsCompressor: () => stub(),
  resume: () => (release ? (ctx.state = "running", Promise.resolve()) : new Promise((r) => { release = () => { ctx.state = "running"; r(); }; })),
  suspend: async () => { suspended++; ctx.state = "suspended"; },
};
const buffer = { numberOfChannels: 1, duration: 200, getChannelData: () => new Float32Array(8).fill(0.1) };
try {
const a = createFileAudio(ctx, buffer);
const realSet = globalThis.setTimeout;
globalThis.setTimeout = (f, ms, ...r) => realSet(f, ms >= 10000 ? 300 : ms, ...r);   // the 10 s wait, shortened
await a.start(-3); 
await a.pause(); 
const frozen = a.now();
await new Promise((r) => realSet(r, 50));
release(); // somebody taps the TV
await new Promise((r) => realSet(r, 50));
assert.equal(started.length, 1, "the source started");
const songT = started[0].length === 1 ? -(started[0][0] - (ctx.currentTime + 0.08)) : started[0][1];
assert.ok(Math.abs(songT - frozen) < 0.05, `starts at the frozen clock (${songT} vs ${frozen}), not at the wall's start (-3)`);
assert.ok(suspended >= 1, "the context is held while the game is paused");
await a.resume();
assert.equal(ctx.state, "running", "Resume lets it play");
console.log("fileaudio pause ok");
  process.exit(0);
} catch (e) { console.error(e.message); process.exit(1); }
