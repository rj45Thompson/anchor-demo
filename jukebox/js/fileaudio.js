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
export function createFileAudio(ctx, buffer, trim = 1) {   // trim: the source's level against the page's (Song Road songs: songs/music/level.json)
  const master = ctx.createGain();
  master.gain.value = 0.45 * levelGain(buffer) * trim;
  master.connect(ctx.destination);
  // listens to the song for the light show (show.js): how much bass and treble is playing right now
  const ear = ctx.createAnalyser();
  ear.fftSize = 512; ear.smoothingTimeConstant = 0.55;
  master.connect(ear);
  const bins = new Uint8Array(ear.frequencyBinCount);
  const band = (from, to) => { let sum = 0; for (let i = from; i < to; i++) sum += bins[i]; return sum / ((to - from) * 255); };
  let src = null, startedAt = null, wall = null;   // wall: the song runs on the wall clock, silent, when the browser never lets the sound start
  for (const f of ["miss.mp3", "cheer.wav"]) sample(ctx, f);   // fetched before the first note needs them
  chickenList.then((clips) => { for (const f of new Set(clips.map((c) => c.file))) sample(ctx, f); });
  // ---- reactive accompaniment: layers that grow with the lead player's streak ----
  // A limited bus (-26 dB under the song's own level) so nothing clips; ducked under cheers and on a miss; a player option mutes it.
  const layerMute = () => { try { return localStorage.getItem("jb-layers") === "off"; } catch { return false; } };
  const bus = ctx.createGain(); bus.gain.value = 0.025 * levelGain(buffer);
  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -14; lim.knee.value = 6; lim.ratio.value = 20; lim.attack.value = 0.003; lim.release.value = 0.15;
  bus.connect(lim); lim.connect(ctx.destination);
  const mk = () => { const g = ctx.createGain(); g.gain.value = 0; g.connect(bus); return g; };
  const L = { pad: mk(), hat: mk(), clap: mk(), shim: mk() };
  const FIFTH = [110, 164.81, 220, 329.63];            // A and E drone: sits under most rock without clashing
  const pads = FIFTH.map((f, i) => { const o = ctx.createOscillator(); o.type = i % 2 ? "triangle" : "sawtooth"; o.frequency.value = f; o.detune.value = (i - 1.5) * 4;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 520; o.connect(lp); lp.connect(L.pad); return o; });
  let padOn = false, bpm = 120, level = 0, timer = 0, nextBeat = 0, k8 = 0, duck = 1;
  let noiseBuf = null;
  const noise = () => noiseBuf || (noiseBuf = (() => { const b = ctx.createBuffer(1, ctx.sampleRate * 0.25, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })());
  const burst = (dest, t, hz, q, len, peak) => { const s = ctx.createBufferSource(); s.buffer = noise(); const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = hz; f.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + len + 0.02); };
  const SCALE = [0, 3, 5, 7, 10];
  const pluck = (t, semi, peak) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "triangle"; o.frequency.value = 440 * Math.pow(2, semi / 12);
    g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28); o.connect(g); g.connect(L.shim); o.start(t); o.stop(t + 0.3); };
  const setLayers = () => {
    const now = ctx.currentTime, m = layerMute() ? 0 : 1, f = (g, v) => { g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(v * m * duck, now, 0.35); };
    f(L.pad, Math.min(1, level / 0.3) * 0.9); f(L.hat, level > 0.3 ? 0.8 : 0); f(L.clap, level > 0.55 ? 0.9 : 0); f(L.shim, level > 0.8 ? 1 : 0);
  };
  const tick = () => {                                   // schedule beats 0.25 s ahead, locked to the song's clock
    if (startedAt === null) return;
    const beat = 60 / bpm, eighth = beat / 2, until = ctx.currentTime + 0.25;
    if (!nextBeat || nextBeat < ctx.currentTime - 0.5) { k8 = Math.max(0, Math.ceil((ctx.currentTime - startedAt) / eighth)); nextBeat = startedAt + k8 * eighth; }
    while (nextBeat < until) {
      if (!layerMute() && level > 0.3) {
        const off = k8 % 2 === 1;                         // off-beat open hat, on-beat closed
        burst(L.hat, nextBeat, off ? 7500 : 9500, 1.2, off ? 0.11 : 0.04, off ? 0.55 : 0.35);
      }
      if (!layerMute() && level > 0.55 && k8 % 4 === 2) burst(L.clap, nextBeat, 1500, 0.9, 0.12, 0.8);
      if (!layerMute() && level > 0.8 && k8 % 2 === 0) pluck(nextBeat, SCALE[(k8 / 2 + (k8 >> 3)) % SCALE.length] + (k8 % 16 < 8 ? 12 : 24), 0.5);
      k8++; nextBeat += eighth;
    }
  };
  const react = (combo, kind) => {                        // the lead seat's streak sets the target level
    level = Math.min(1, combo / 60);
    if (kind === "miss") { duck = 0.35; setTimeout(() => { duck = 1; setLayers(); }, 350); }
    if (!padOn && startedAt !== null) { pads.forEach((o) => o.start()); padOn = true; }
    setLayers();
  };
  const stopLayers = () => { clearInterval(timer); timer = 0; level = 0; nextBeat = 0; setLayers(); };
  const duckFor = (sec) => { duck = 0.3; setLayers(); setTimeout(() => { duck = 1; setLayers(); }, sec * 1000); };
  // a hit never sounds the same twice: a quiet pentatonic tick, higher on a longer streak
  let lastHit = 0;
  const hitTick = (combo) => { if (ctx.state !== "running" || layerMute()) return; const t = ctx.currentTime + 0.003; if (t - lastHit < 0.03) return; lastHit = t;
    pluck(t, SCALE[Math.floor(Math.random() * SCALE.length)] + 12 * Math.min(2, Math.floor(combo / 25)), 0.18 + Math.random() * 0.06); };
  return {
    get context() { return ctx; },
    react, hitTick, duckFor, setBpm(b) { if (b > 40 && b < 260) bpm = b; },
    layersOn() { return !layerMute(); },
    setLayersOn(on) { try { localStorage.setItem("jb-layers", on ? "on" : "off"); } catch { /* private mode */ } setLayers(); },
    levels() { ear.getByteFrequencyData(bins); return { bass: band(0, 4), high: band(40, 140) }; },
    now() { if (wall) return (wall.pausedAt ?? performance.now()) / 1000 - wall.t0 + wall.from; return startedAt === null ? 0 : ctx.currentTime - startedAt; },
    silent() { return !!wall; },
    // The browser keeps the sound off until somebody touches the page (a TV nobody touches: a phone press does not count). Tells the page
    // through "jb-sound" events (state "wait": ask for a tap in large type; "silent": 10 s passed, the song runs on the wall clock and the ask
    // shrinks to a corner; "on": the sound is on). A tap while it runs silent brings the sound in at the right place in the song.
    async start(fromSongTime = 0) {
      const say = (state) => { try { dispatchEvent(new CustomEvent("jb-sound", { detail: { state, ctx } })); } catch { /* no window */ } };
      const resumed = ctx.resume();
      if (ctx.state !== "running") await Promise.race([resumed, new Promise((r) => setTimeout(r, 200))]);
      if (ctx.state !== "running") {
        say("wait");
        const ok = await Promise.race([resumed.then(() => true), new Promise((r) => setTimeout(() => r(false), 10000))]);
        if (!ok || ctx.state !== "running") {
          wall = { t0: performance.now() / 1000, from: fromSongTime, pausedAt: null };
          say("silent");
          resumed.then(() => {   // somebody tapped later: the sound joins where the song is now
            if (!wall) return;
            // now() already counts a pause (the clock stands at pausedAt); the sound then starts and the context is held until Resume
            const paused = wall.pausedAt !== null, songT = this.now(), when = ctx.currentTime + 0.08;
            wall = null; startedAt = when - songT;
            src = ctx.createBufferSource(); src.buffer = buffer; src.connect(master);
            if (!timer) timer = setInterval(tick, 100);
            if (songT < 0) src.start(when - songT); else if (songT < buffer.duration) src.start(when, songT);
            say("on");
            if (paused) ctx.suspend();
          });
          return;
        }
        say("on");
      }
      const at = ctx.currentTime + 0.08;
      startedAt = at - fromSongTime;
      src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(master);
      if (!timer) timer = setInterval(tick, 100);
      if (fromSongTime < 0) src.start(at - fromSongTime);
      else src.start(at, fromSongTime);
    },
    stop() {
      try { if (src) src.stop(); } catch { /* already stopped */ }
      src = null;
      startedAt = null; wall = null;
      try { dispatchEvent(new CustomEvent("jb-sound", { detail: { state: "on", ctx } })); } catch { /* no window */ }
      stopLayers();
      if (padOn) { padOn = false; try { pads.forEach((o) => o.stop(ctx.currentTime + 0.5)); } catch { /* ok */ } }
    },
    async pause() { if (wall) { wall.pausedAt = performance.now(); return; } if (ctx.state === "running") await ctx.suspend(); },
    async resume() { if (wall) { if (wall.pausedAt !== null) { wall.t0 += (performance.now() - wall.pausedAt) / 1000; wall.pausedAt = null; } return; } if (ctx.state === "suspended") await ctx.resume(); },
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
      if (!miss) duckFor(1.4);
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
