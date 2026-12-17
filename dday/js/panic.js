// How it sounds when the ship is being hit: men shouting over each other on the interphone, ears ringing after a close burst,
// the engines dragging as damage mounts, and aircraft howling on their way down. Built on sound.js's own audio graph.
const VOICES = ['watch-out', 'get-out', 'on-him', 'engine-fire', 'oxygen', 'get-ball', 'six-high', 'three-watch', 'one-high', 'nine', 'eleven'];
const MEN = ['man-1', 'man-2'];

export function makePanic(sound) {
  let bufs = null, panic = 0, wait = 0, dmg = 0, downs = 0, falling = 0, run = null;
  const stats = {shouts: 0, rings: 0, howls: 0};
  function load(ctx) {
    bufs = {};
    const get = (name, path) => fetch(new URL(path, import.meta.url)).then((r) => { if (!r.ok) throw new Error(path + ' ' + r.status); return r.arrayBuffer(); })
      .then((b) => ctx.decodeAudioData(b)).then((b) => { bufs[name] = b; }).catch((e) => console.error('D-Day sound', e));
    for (const n of VOICES) get(n, `../voice/${n}.mp3`);
    for (const n of MEN) get(n, `../sound/${n}.wav`);
  }
  function shout(ctx, out, name, delay) {
    const b = bufs[name];
    if (!b) return;
    const man = MEN.includes(name), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), sh = ctx.createWaveShaper(), g = ctx.createGain(), p = ctx.createStereoPanner();
    s.buffer = b; s.playbackRate.value = man ? 0.98 + Math.random() * 0.32 : 1.08 + Math.random() * 0.22;
    f.type = 'bandpass'; f.frequency.value = 1300 + Math.random() * 700; f.Q.value = 0.7;
    const c = new Float32Array(256);
    for (let i = 0; i < 256; i++) c[i] = Math.tanh((i / 128 - 1) * (2.5 + panic * 3));   // an interphone driven past what it can carry
    sh.curve = c; g.gain.value = (man ? 0.5 : 0.75) * (0.6 + 0.4 * panic); p.pan.value = Math.random() * 1.2 - 0.6;
    s.connect(f); f.connect(sh); sh.connect(g); g.connect(p); p.connect(out);
    s.onended = () => p.disconnect();
    s.start(ctx.currentTime + delay);
    stats.shouts++;
  }
  function howl(ctx, out, near) {
    const t = ctx.currentTime, g = ctx.createGain(), f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.setValueAtTime(1700, t); f.frequency.exponentialRampToValueAtTime(280, t + 4.2);
    g.gain.setValueAtTime(0.0008, t); g.gain.exponentialRampToValueAtTime(near ? 0.16 : 0.07, t + 0.7); g.gain.exponentialRampToValueAtTime(0.0008, t + 4.4);
    for (const [hz, d] of [[262, 0], [269, 9], [131, -6]]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = d;
      o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(hz * 1.35, t + 0.8); o.frequency.exponentialRampToValueAtTime(hz * 0.3, t + 4.3);
      o.connect(f); o.start(t); o.stop(t + 4.5);
    }
    f.connect(g); g.connect(out);
    stats.howls++;
  }
  return {
    stats,
    near() {
      panic = Math.min(1, panic + 0.7);
      const ctx = sound.ctx;
      if (!ctx || ctx.state !== 'running') return;
      // deafened for a moment, and a whine in the ears that takes its time to go
      sound.deafen();
      const t = ctx.currentTime, g = ctx.createGain();
      g.gain.setValueAtTime(0.0008, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0008, t + 3.4);
      for (const hz of [6840, 7310]) { const o = ctx.createOscillator(); o.frequency.value = hz; o.connect(g); o.start(t); o.stop(t + 3.5); }
      g.connect(sound.dry);
      stats.rings++;
    },
    update(dt, battle, mode) {
      const ctx = sound.ctx;
      if (!ctx || ctx.state !== 'running') return;
      if (!bufs) load(ctx);
      if (battle !== run) { run = battle; panic = 0; dmg = 0; downs = 0; falling = 0; }
      const live = mode === 'play' && battle.phase === 'run';
      sound.engine(live ? battle.damage : 0, performance.now() / 1000);
      if (mode !== 'play') return;
      if (battle.damage > dmg) panic = Math.min(1, panic + (battle.damage - dmg) * 0.09);
      dmg = battle.damage;
      if (battle.downed.length > downs) howl(ctx, sound.dry, false);
      downs = battle.downed.length;
      const n = battle.squad.ships.filter((s) => s.state === 'falling').length;
      if (n > falling) { howl(ctx, sound.dry, true); panic = Math.min(1, panic + 0.5); shout(ctx, sound.dry, 'get-out', 0.3); }
      falling = n;
      panic *= Math.exp(-0.3 * dt);
      if ((wait -= dt) <= 0 && panic > 0.3 && live) {
        wait = 2.4 - 1.9 * panic;
        const pool = Math.random() < 0.35 ? MEN : VOICES;
        shout(ctx, sound.dry, pool[Math.floor(Math.random() * pool.length)], 0);
        if (panic > 0.65) shout(ctx, sound.dry, VOICES[Math.floor(Math.random() * VOICES.length)], 0.18 + Math.random() * 0.4);
      }
    },
  };
}
