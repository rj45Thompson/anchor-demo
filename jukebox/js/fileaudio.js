// Song Road: plays the chosen song file, with the same clock and controls as the
// built-in song's audio (audio.js): now() is song time from the audio clock, start()
// can begin in the count-in (negative time), and pause freezes the clock.
// The songs were mastered 9 dB apart. Play each at about -17 dBFS RMS, without pushing its peak past full scale.
export function levelGain(buffer) {
  let sq = 0, n = 0, peak = 0;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const d = buffer.getChannelData(c);
    for (let i = 0; i < d.length; i += 4) {
      const a = Math.abs(d[i]); if (a > peak) peak = a; sq += a * a; n++;
    }
  }
  if (!n || !sq) return 1;
  return Math.min(Math.pow(10, -17 / 20) / Math.sqrt(sq / n), 1.08 / peak, 1.6);
}
import { cluck, createChickens } from "./chickens.js";
// Chicken clips (../sfx/chickens.json): a miss clucks when there are any, else it is the plain miss thud.
let chickens = null;
const chickenList = fetch(new URL("../sfx/chickens.json", import.meta.url))
  .then((r) => (r.ok ? r.json() : []))
  .then((clips) => { chickens = createChickens(clips); return clips; })
  .catch(() => { chickens = createChickens([]); return []; });
// Recorded effects (sources in ../sfx/SOURCES.md). A file that fails to load is an error, never a synthetic stand-in.
const samples = new WeakMap();
function sample(ctx, file) {
  let m = samples.get(ctx);
  if (!m) samples.set(ctx, (m = new Map()));
  if (!m.has(file)) m.set(file, fetch(new URL("../sfx/" + file, import.meta.url)).then((r) => {
    if (!r.ok) throw new Error(file + ": HTTP " + r.status);
    return r.arrayBuffer();
  }).then((a) => ctx.decodeAudioData(a)));
  return m.get(file);
}
export function createFileAudio(ctx, buffer) {
  const master = ctx.createGain();
  master.gain.value = 0.9 * levelGain(buffer);
  master.connect(ctx.destination);
  // listens to the song for the light show (show.js): how much bass and treble is playing right now
  const ear = ctx.createAnalyser();
  ear.fftSize = 512; ear.smoothingTimeConstant = 0.55;
  master.connect(ear);
  const bins = new Uint8Array(ear.frequencyBinCount);
  const band = (from, to) => { let sum = 0; for (let i = from; i < to; i++) sum += bins[i]; return sum / ((to - from) * 255); };
  let src = null, startedAt = null;
  for (const f of ["miss.mp3", "cheer.wav"]) sample(ctx, f);   // fetched before the first note needs them
  chickenList.then((clips) => { for (const f of new Set(clips.map((c) => c.file))) sample(ctx, f); });
  return {
    get context() { return ctx; },
    levels() { ear.getByteFrequencyData(bins); return { bass: band(0, 4), high: band(40, 140) }; },
    now() { return startedAt === null ? 0 : ctx.currentTime - startedAt; },
    async start(fromSongTime = 0) {
      await ctx.resume();
      const at = ctx.currentTime + 0.08;
      startedAt = at - fromSongTime;
      src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(master);
      if (fromSongTime < 0) src.start(at - fromSongTime);
      else src.start(at, fromSongTime);
    },
    stop() {
      try { if (src) src.stop(); } catch { /* already stopped */ }
      src = null;
      startedAt = null;
    },
    async pause() { if (ctx.state === "running") await ctx.suspend(); },
    async resume() { if (ctx.state === "suspended") await ctx.resume(); },
    sfx(kind) {
      if (ctx.state !== "running") return;
      if (kind === "miss" && chickens && chickens.clips.length) {
        const c = cluck(chickens, ctx.currentTime);
        if (!c) return;                          // too soon after the last cluck: quiet
        sample(ctx, c.clip.file).then((b) => {
          const s = ctx.createBufferSource(), g = ctx.createGain();
          s.buffer = b; s.playbackRate.value = c.rate;
          const t0 = ctx.currentTime + 0.005, len = c.clip.len / c.rate;
          g.gain.setValueAtTime(0.5 * c.gain, t0);
          g.gain.setValueAtTime(0.5 * c.gain, t0 + len * 0.8);
          g.gain.linearRampToValueAtTime(0, t0 + len);
          s.connect(g); g.connect(ctx.destination); s.start(t0, c.clip.at, c.clip.len); s.stop(t0 + len + 0.02);
        });
        return;
      }
      const miss = kind === "miss", at = ctx.currentTime + 0.005;
      sample(ctx, miss ? "miss.mp3" : "cheer.wav").then((b) => {
        const s = ctx.createBufferSource(), g = ctx.createGain();
        s.buffer = b;
        const peak = miss ? 0.3 : 0.35, long = miss ? 0.35 : kind === "roar" ? b.duration : 1.6;
        const t0 = Math.max(at, ctx.currentTime);
        g.gain.setValueAtTime(peak, t0);
        g.gain.setValueAtTime(peak, t0 + long * 0.6);
        g.gain.linearRampToValueAtTime(0, t0 + long);
        s.connect(g); g.connect(ctx.destination); s.start(t0); s.stop(t0 + long);
      });
    },
    setLeadGain() { /* a recording has no separate lead to drop */ },
    async close() { this.stop(); },
  };
}
