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
export function createFileAudio(ctx, buffer) {
  const master = ctx.createGain();
  master.gain.value = 0.9 * levelGain(buffer);
  master.connect(ctx.destination);
  let src = null, startedAt = null;
  // A short burst of noise for the crowd and the dead-string clunk.
  const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.4), ctx.sampleRate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  return {
    get context() { return ctx; },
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
      const at = ctx.currentTime + 0.005;
      if (kind === "miss") {
        const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
        o.type = "sawtooth"; o.frequency.setValueAtTime(95, at); o.frequency.exponentialRampToValueAtTime(76, at + 0.14);
        f.type = "lowpass"; f.frequency.value = 650;
        g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.25, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.15);
        o.connect(f); f.connect(g); g.connect(ctx.destination); o.start(at); o.stop(at + 0.2);
        return;
      }
      const long = kind === "roar" ? 2.6 : 1.5;
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise; s.loop = true;
      f.type = "bandpass"; f.Q.value = 0.6; f.frequency.value = 1000;
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.18, at + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, at + long);
      s.connect(f); f.connect(g); g.connect(ctx.destination); s.start(at); s.stop(at + long + 0.1);
    },
    setLeadGain() { /* a recording has no separate lead to drop */ },
    async close() { this.stop(); },
  };
}
