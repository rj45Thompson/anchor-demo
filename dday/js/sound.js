// D-Day's sound, all synthesised here: four radials, the .50s, flak, the interphone click and a slow march. Nothing is downloaded.
export function makeSound(store = globalThis.localStorage) {
  let ctx = null, master, sfx, music, engines, noise, analyser, scene = 'off', muted = false, nextBar = 0, bar = 0, timer = 0;
  try { muted = store.getItem('dday.muted') === '1'; } catch { /* storage is shut: sound starts on */ }
  const stats = {gun: 0, flak: 0, boom: 0, radio: 0, hit: 0, bars: 0};

  function build() {
    ctx = new AudioContext();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9;
    const comp = ctx.createDynamicsCompressor();
    analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
    master.connect(comp); comp.connect(analyser); analyser.connect(ctx.destination);
    sfx = ctx.createGain(); sfx.connect(master);
    music = ctx.createGain(); music.gain.value = 0; music.connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    engines = ctx.createGain(); engines.gain.value = 0; engines.connect(master);
    const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 340; low.connect(engines);
    // four engines, never quite in step: the beat between them is the sound of a heavy bomber
    for (const f of [52.0, 52.9, 54.1, 55.3]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = 0.075; o.connect(g); g.connect(low); o.start();
    }
    const air = ctx.createBufferSource(); air.buffer = noise; air.loop = true;
    const ab = ctx.createBiquadFilter(); ab.type = 'bandpass'; ab.frequency.value = 620; ab.Q.value = 0.5;
    const ag = ctx.createGain(); ag.gain.value = 0.05; air.connect(ab); ab.connect(ag); ag.connect(engines); air.start();
    timer = setInterval(schedule, 200);
  }

  function burst(t, dur, gain, type, f0, f1, dest = sfx) {
    const s = ctx.createBufferSource(); s.buffer = noise;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random(), dur + 0.02);
  }
  function tone(t, dur, gain, type, f0, f1, dest = sfx, attack = 0.005) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0008, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
  }

  // the march: D minor, eight bars round, low brass under a field drum
  const CHORDS = [[38, 50, 53, 57], [38, 50, 53, 57], [34, 50, 53, 58], [36, 48, 52, 55], [38, 50, 53, 57], [31, 50, 55, 58], [33, 49, 52, 57], [38, 50, 53, 57]];
  const BEAT = 0.72;
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  function schedule() {
    if (!ctx || ctx.state !== 'running' || scene !== 'music') return;
    if (nextBar < ctx.currentTime) nextBar = ctx.currentTime + 0.05;
    while (nextBar < ctx.currentTime + 0.6) {
      const c = CHORDS[bar++ % CHORDS.length], t = nextBar;
      stats.bars++;
      for (const m of c) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m);
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(900, t + BEAT * 1.5); f.frequency.linearRampToValueAtTime(320, t + BEAT * 4);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0008, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.5); g.gain.setValueAtTime(0.05, t + BEAT * 3); g.gain.exponentialRampToValueAtTime(0.0008, t + BEAT * 4.3);
        o.connect(f); f.connect(g); g.connect(music); o.start(t); o.stop(t + BEAT * 4.4);
      }
      for (const [at, v] of [[0, 0.16], [1, 0.07], [2, 0.12], [2.75, 0.05], [3, 0.08], [3.5, 0.06]]) burst(t + at * BEAT, 0.16, v, 'highpass', 1800, 900, music);
      tone(t, 0.5, 0.22, 'sine', 90, 40, music);
      nextBar += BEAT * 4;
    }
  }

  const ready = () => ctx && ctx.state === 'running';
  return {
    stats,
    get muted() { return muted; },
    get running() { return !!ready(); },
    // call from a click or key press: browsers only start sound on a gesture
    wake() {
      if (!ctx) build();
      if (ctx.state === 'suspended' && scene !== 'paused') ctx.resume();
    },
    mood(next) {
      scene = next;
      if (!ctx) return;
      if (next === 'paused') { ctx.suspend(); return; }
      if (ctx.state === 'suspended') ctx.resume();
      const t = ctx.currentTime;
      engines.gain.setTargetAtTime(next === 'fly' ? 0.75 : 0.28, t, 0.6);
      music.gain.setTargetAtTime(next === 'music' ? 0.8 : 0, t, next === 'music' ? 0.8 : 0.35);
    },
    toggle() {
      muted = !muted;
      try { store.setItem('dday.muted', muted ? '1' : '0'); } catch { /* storage is shut */ }
      if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.03);
      return muted;
    },
    gun() {
      if (!ready()) return;
      stats.gun++;
      const t = ctx.currentTime;
      burst(t, 0.11, 0.5, 'lowpass', 3200, 240);
      tone(t, 0.09, 0.3, 'square', 145, 52);
    },
    hit() {
      if (!ready()) return;
      stats.hit++;
      tone(ctx.currentTime, 0.12, 0.11, 'triangle', 1900, 900);
    },
    boom(dist) {
      if (!ready()) return;
      stats.boom++;
      const t = ctx.currentTime + Math.min(1.2, dist / 900), v = 0.75 / (1 + dist / 500);
      burst(t, 1.3, v, 'lowpass', 900, 70);
      tone(t, 0.7, v * 0.7, 'sine', 85, 28);
    },
    flak(dist, near) {
      if (!ready()) return;
      stats.flak++;
      const t = ctx.currentTime + Math.min(1.2, dist / 700), v = near ? 0.9 : 0.34 / (1 + dist / 600);
      burst(t, near ? 0.9 : 0.6, v, 'lowpass', near ? 2400 : 600, 60);
      if (near) { tone(t, 0.6, 0.5, 'sine', 110, 30); burst(t + 0.08, 0.7, 0.2, 'bandpass', 4200, 1800); }
    },
    radio() {
      if (!ready()) return;
      stats.radio++;
      const t = ctx.currentTime;
      burst(t, 0.07, 0.14, 'bandpass', 2400, 1500);
      burst(t + 0.09, 0.3, 0.045, 'bandpass', 1700, 1400);
    },
    whistle() {
      if (!ready()) return;
      const t = ctx.currentTime;
      for (let i = 0; i < 4; i++) tone(t + i * 0.45, 3.6, 0.06, 'sine', 1650 - i * 90, 520, sfx, 0.3);
    },
    level() {
      if (!ready()) return 0;
      const a = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(a);
      return Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
    },
    stop() { clearInterval(timer); ctx?.close(); },
  };
}
