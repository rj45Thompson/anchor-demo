// D-Day's sound. Explosions and flak are recorded clips (sound/, CC0); the engines, the .50s, the interphone and the march are still
// synthesised here and are waiting for recordings.
export function makeSound(store = globalThis.localStorage) {
  let ctx = null, master, sfx, music, engines, noise, analyser, scene = 'off', muted = false, nextBar = 0, bar = 0, timer = 0;
  const STEPS = [['quiet', 0.35], ['normal', 0.9], ['loud', 1.35]];
  let step = 1, dread = null, wasThunder = false;
  try {
    muted = store.getItem('dday.muted') === '1';
    const s = STEPS.findIndex(([n]) => n === store.getItem('dday.volume'));
    if (s >= 0) step = s;
  } catch { /* storage is shut: sound starts on, at normal */ }
  const gainNow = () => (muted ? 0 : STEPS[step][1]);
  const stats = {gun: 0, flak: 0, boom: 0, radio: 0, hit: 0, bars: 0, clips: 0};
  const clips = {};
  function loadClips() {
    for (const n of ['bombBlast-1', 'bombBlast-2', 'bombBlast-3', 'bigBombBlast'])
      fetch(new URL(`../sound/${n}.ogg`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then((b) => ctx.decodeAudioData(b)).then((b) => { clips[n] = b; }).catch((e) => console.error('D-Day sound ' + n + ' did not load', e));
  }
  function blast(t, gain, muffle, name) {
    const buf = clips[name || 'bombBlast-' + (1 + Math.floor(Math.random() * 3))];
    if (!buf) return;
    stats.clips++;
    const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = 0.88 + Math.random() * 0.24;
    // distance takes the top off
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = muffle;
    const g = ctx.createGain(); g.gain.value = gain;
    s.connect(f); f.connect(g); g.connect(sfx); s.start(t);
  }

  function build() {
    ctx = new AudioContext();
    master = ctx.createGain(); master.gain.value = gainNow();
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
    // the night's rumble: low noise that swells as the raid goes down into the storm and the guns
    const rs = ctx.createBufferSource(); rs.buffer = noise; rs.loop = true; rs.playbackRate.value = 0.35;
    const rf = ctx.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 95; rf.Q.value = 0.9;
    dread = ctx.createGain(); dread.gain.value = 0; rs.connect(rf); rf.connect(dread); dread.connect(sfx); rs.start();
    timer = setInterval(schedule, 200);
    loadClips();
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
    get volume() { return STEPS[step][0]; },
    nextVolume() {
      step = (step + 1) % STEPS.length;
      try { store.setItem('dday.volume', STEPS[step][0]); } catch { /* storage is shut */ }
      if (ctx) master.gain.setTargetAtTime(gainNow(), ctx.currentTime, 0.03);
    },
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
      if (ctx) master.gain.setTargetAtTime(gainNow(), ctx.currentTime, 0.03);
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
      blast(t, v * 1.5, 900 + 9000 / (1 + dist / 120));
    },
    flak(dist, near) {
      if (!ready()) return;
      stats.flak++;
      const t = ctx.currentTime + Math.min(1.2, dist / 700), v = near ? 0.9 : 0.34 / (1 + dist / 600);
      blast(t, v * (near ? 1.4 : 1.9), near ? 7000 : 700 + 5000 / (1 + dist / 200));
    },
    radio() {
      if (!ready()) return;
      stats.radio++;
      const t = ctx.currentTime;
      burst(t, 0.07, 0.14, 'bandpass', 2400, 1500);
      burst(t + 0.09, 0.3, 0.045, 'bandpass', 1700, 1400);
    },
    // one of ours going down: her engines winding up into a scream and away
    dying() {
      if (!ready()) return;
      const t = ctx.currentTime;
      tone(t, 6.5, 0.11, 'sawtooth', 430, 70, sfx, 1.6);
      tone(t + 0.2, 6.2, 0.08, 'sawtooth', 455, 66, sfx, 1.9);
      burst(t, 5.5, 0.07, 'bandpass', 1300, 260);
    },
    // you have killed them: a low drone and a heart going
    dread() {
      if (!ready()) return;
      const t = ctx.currentTime;
      engines.gain.setTargetAtTime(0.16, t, 0.4);
      tone(t, 9.5, 0.16, 'sawtooth', 58, 33, sfx, 1.2);
      tone(t, 9.5, 0.1, 'sawtooth', 61.5, 34, sfx, 1.2);
      for (let i = 0; i < 9; i++) { tone(t + i * 0.95, 0.28, 0.5, 'sine', 72, 34); tone(t + i * 0.95 + 0.26, 0.26, 0.34, 'sine', 64, 30); }
    },
    impacts() {
      if (!ready()) return;
      const t = ctx.currentTime;
      for (let i = 0; i < 5; i++) blast(t + i * 0.55 + Math.random() * 0.3, 0.75, 1100, 'bigBombBlast');
    },
    whistle() {
      if (!ready()) return;
      const t = ctx.currentTime;
      for (let i = 0; i < 4; i++) tone(t + i * 0.45, 3.6, 0.06, 'sine', 1650 - i * 90, 520, sfx, 0.3);
    },
    // every frame: how much rumble, and thunder when lightning has just struck
    night(info, flying) {
      if (!ready() || !dread) return;
      dread.gain.setTargetAtTime(flying ? info.dread * 0.75 : 0, ctx.currentTime, 0.8);
      if (!info.thunder || !flying) return;
      const t = ctx.currentTime + 0.25 + Math.random() * 1.3, v = info.thunder;
      burst(t, 0.5, 0.5 * v, 'lowpass', 900, 160);
      burst(t + 0.12, 1.9, 0.85 * v, 'lowpass', 260, 45);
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
