// Every sound in the game is made here with Web Audio: no recordings. The building hums, breathes and screams.
let ctx = null, master = null, sfxBus = null, amb = null, noiseBuf = null, meter = null, verb = null;
let enabled = true, lastSfx = 0, mood = null, timer = null, nextBeat = 0, nextCreak = 0, fear = 0, duckUntil = 0;

function init() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = enabled ? 0.9 : 0;
  const comp = ctx.createDynamicsCompressor();
  meter = ctx.createAnalyser(); meter.fftSize = 2048;
  master.connect(comp); comp.connect(meter); meter.connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.connect(master);
  // a long concrete echo, made from decaying noise
  verb = ctx.createConvolver();
  const len = Math.floor(ctx.sampleRate * 2.4), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  verb.buffer = ir;
  const wet = ctx.createGain(); wet.gain.value = 0.34;
  verb.connect(wet); wet.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return true;
}

function env(t, peak, attack, dur, out = sfxBus, echo = 0) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(out);
  if (echo) { const s = ctx.createGain(); s.gain.value = echo; g.connect(s); s.connect(verb); }
  return g;
}
function tone(type, f0, f1, t, dur, peak, o2 = {}) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  o.connect(env(t, peak, o2.attack ?? 0.008, dur, o2.out ?? sfxBus, o2.echo ?? 0));
  o.start(t); o.stop(t + dur + 0.05);
  return o;
}
function noise(type, f0, f1, t, dur, peak, q = 1, o2 = {}) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  s.connect(f); f.connect(env(t, peak, o2.attack ?? 0.01, dur, o2.out ?? sfxBus, o2.echo ?? 0));
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}
// a throat: a rough saw through two vowel filters, with a wobble
function throat(t, f0, f1, dur, peak, formants, wobble = 23) {
  const o = ctx.createOscillator(), lfo = ctx.createOscillator(), depth = ctx.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  lfo.type = 'square'; lfo.frequency.value = wobble; depth.gain.value = f0 * 0.16;
  lfo.connect(depth); depth.connect(o.frequency);
  const out = env(t, peak, 0.04, dur, sfxBus, 0.7);
  for (const [a, b] of formants) {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 5;
    bp.frequency.setValueAtTime(a, t); bp.frequency.exponentialRampToValueAtTime(b, t + dur);
    o.connect(bp); bp.connect(out);
  }
  o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
}

const SFX = {
  swing(t) { noise('bandpass', 900, 4200, t, 0.2, 0.22, 2.2, { attack: 0.04 }); },
  cut(t) {
    noise('lowpass', 4800, 200, t, 0.38, 0.85, 0.8, { attack: 0.002, echo: 0.3 });
    noise('bandpass', 1400, 300, t + 0.02, 0.3, 0.6, 7);
    tone('sine', 190, 42, t, 0.22, 0.6, { attack: 0.002 });
  },
  thud(t) { noise('lowpass', 900, 70, t, 0.4, 0.55, 1, { attack: 0.003, echo: 0.6 }); tone('sine', 110, 34, t, 0.3, 0.55, { attack: 0.003 }); },
  sniff(t) {
    for (let i = 0; i < 3; i++) noise('bandpass', 2600, 1500, t + i * 0.42, 0.26, 0.2, 3.5, { attack: 0.1 });
    throat(t + 1.35, 90, 60, 1.4, 0.16, [[420, 330], [800, 620]], 13);
  },
  wake(t) { throat(t, 90, 240, 1.0, 0.5, [[500, 900], [1100, 1900]], 26); },
  laugh(t) {
    for (let i = 0; i < 9; i++) throat(t + i * (0.21 + i * 0.012), 205 - i * 13, 120 - i * 7, 0.19, 0.6 - i * 0.04, [[760, 560], [1250, 900]], 33);
    noise('lowpass', 1200, 90, t, 2.6, 0.2, 1, { echo: 1 });
  },
  flesh(t) { noise('lowpass', 2400, 180, t, 0.28, 0.6); tone('sine', 210, 55, t, 0.18, 0.4); },
  sever(t) { noise('lowpass', 3800, 120, t, 0.6, 0.75, 1, { echo: 0.4 }); noise('bandpass', 900, 250, t + 0.05, 0.35, 0.5, 6); },
  jump(t) {
    // the sting: a fistful of notes that do not belong together, and a scream on top
    for (const f of [233, 247, 311, 466, 494]) tone('sawtooth', f * 2, f * 1.9, t, 1.1, 0.085, { attack: 0.006, echo: 0.8 });
    throat(t, 640, 310, 1.05, 0.55, [[1100, 800], [2300, 1700]], 31);
    noise('highpass', 2500, 600, t, 0.7, 0.35, 0.7, { attack: 0.003, echo: 0.5 });
    tone('sine', 90, 32, t, 0.8, 0.75, { attack: 0.004 });
  },
  groan(t) { throat(t, 140, 85, 1.2, 0.3, [[600, 450], [1150, 900]], 17); },
  die(t) { throat(t, 300, 70, 1.3, 0.42, [[850, 400], [1500, 800]], 27); },
  roar(t) {
    throat(t, 130, 48, 2.4, 0.75, [[520, 300], [980, 600]], 19);
    throat(t + 0.08, 196, 70, 2.1, 0.4, [[800, 400], [1800, 900]], 29);
    noise('lowpass', 900, 60, t, 2.2, 0.6, 1, { echo: 0.8 });
  },
  bite(t) {
    noise('lowpass', 6500, 90, t, 0.9, 0.95, 0.7, { attack: 0.002, echo: 0.6 });
    tone('sine', 120, 26, t, 1.0, 0.95, { attack: 0.003 });
    noise('highpass', 5000, 8000, t + 0.04, 0.5, 0.3);
  },
  swipe(t) { noise('bandpass', 300, 2200, t, 1.4, 0.4, 2.5, { attack: 0.5 }); tone('sawtooth', 70, 190, t, 1.5, 0.12, { attack: 0.6 }); },
  dodged(t) { noise('bandpass', 3000, 300, t, 0.5, 0.5, 2, { echo: 0.4 }); },
  door(t) {
    const o = tone('sawtooth', 95, 310, t, 1.25, 0.11, { attack: 0.3, echo: 0.8 });
    o.detune.setValueAtTime(0, t); o.detune.linearRampToValueAtTime(700, t + 1.2);
    noise('lowpass', 1800, 80, t + 1.3, 0.5, 0.55, 1, { echo: 1 });
  },
  breath(t) {
    noise('bandpass', 900, 500, t, 1.3, 0.22, 1.6, { attack: 0.6, echo: 0.5 });
    noise('bandpass', 620, 380, t + 1.5, 1.5, 0.26, 1.6, { attack: 0.7, echo: 0.5 });
  },
  whisper(t) {
    for (let i = 0; i < 7; i++) noise('bandpass', 2400 + Math.random() * 2600, 1400 + Math.random() * 1500, t + i * 0.21, 0.24, 0.17, 7, { attack: 0.07, echo: 1 });
  },
  printer(t) {
    for (let i = 0; i < 26; i++) noise('bandpass', 1800 + (i % 3) * 700, 1500, t + i * 0.055, 0.045, 0.24, 9, { echo: 0.5 });
  },
  blackout(t) { tone('square', 120, 30, t, 0.5, 0.25, { echo: 0.8 }); noise('lowpass', 500, 60, t, 0.7, 0.4, 1, { echo: 1 }); },
  figure(t) { tone('sine', 1244, 1180, t, 2.4, 0.07, { attack: 1.4, echo: 1 }); tone('sine', 1318, 1270, t, 2.4, 0.06, { attack: 1.6, echo: 1 }); },
  step(t) { noise('lowpass', 420, 90, t, 0.16, 0.16, 1, { echo: 0.6 }); },
  lift(t) { tone('sine', 988, 988, t, 1.6, 0.2, { echo: 1 }); tone('sine', 784, 784, t + 0.45, 2.0, 0.2, { echo: 1 }); },
  dead(t) {
    tone('sawtooth', 110, 27, t, 3.2, 0.3, { attack: 0.02, echo: 0.8 }); tone('sawtooth', 116, 29, t, 3.2, 0.3, { attack: 0.02 });
  },
  won(t) { [392, 466, 523, 622].forEach((f, i) => tone('triangle', f, f, t + i * 0.5, 2.6, 0.14, { attack: 0.08, echo: 1 })); },
};

export function sfx(name) {
  if (!enabled || !ctx || ctx.state !== 'running' || !SFX[name]) return;
  lastSfx = performance.now();
  SFX[name](ctx.currentTime + 0.005);
}

// seconds since the game last made a noise of its own (the microphone only keeps what it hears in these gaps)
export function quietFor() { return (performance.now() - lastSfx) / 1000; }

// a line in a horrible voice, where the browser can speak
export function speak(text) {
  if (!enabled || !window.speechSynthesis) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.pitch = 0.1; u.rate = 0.62; u.volume = 1;
    lastSfx = performance.now() + 3500;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch { /* no voice on this device; the laugh still plays */ }
}

// The bed under everything: a drone that never resolves, and in a fight a heart and a pulse.
function startBed(kind) {
  const t = ctx.currentTime, g = ctx.createGain(), nodes = [];
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + 2);
  g.connect(master);
  const level = kind === 'boss' ? 0.075 : kind === 'fight' ? 0.055 : 0.04;
  const roots = kind === 'boss' ? [41.2, 43.65, 61.74, 87.3] : [36.7, 38.9, 55, 73.4];
  roots.forEach((f, i) => {
    const o = ctx.createOscillator(), og = ctx.createGain(), lp = ctx.createBiquadFilter();
    o.type = i < 2 ? 'sawtooth' : 'triangle'; o.frequency.value = f; o.detune.value = (i - 1.5) * 7;
    lp.type = 'lowpass'; lp.frequency.value = kind === 'calm' ? 210 : 420;
    og.gain.value = level / (1 + i * 0.5);
    o.connect(lp); lp.connect(og); og.connect(g);
    o.start(t); nodes.push(o);
  });
  const n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), ng = ctx.createGain(), lfo = ctx.createOscillator(), ld = ctx.createGain();
  n.buffer = noiseBuf; n.loop = true; bp.type = 'bandpass'; bp.frequency.value = 320; bp.Q.value = 1.4; ng.gain.value = 0.02;
  lfo.frequency.value = 0.07; ld.gain.value = 190; lfo.connect(ld); ld.connect(bp.frequency);
  n.connect(bp); bp.connect(ng); ng.connect(g);
  n.start(t); lfo.start(t); nodes.push(n, lfo);
  return { g, nodes };
}

function tick() {
  if (!ctx || ctx.state !== 'running' || !mood || !enabled) return;
  const now = ctx.currentTime;
  if (amb) amb.g.gain.setTargetAtTime(now < duckUntil ? 0.02 : 1, now, 0.25);
  if (now >= nextBeat && (mood !== 'calm' || fear > 0.45) && now >= duckUntil) {
    const v = mood === 'calm' ? 0.22 : 0.42;
    tone('sine', 62, 38, now + 0.02, 0.2, v); tone('sine', 55, 34, now + 0.27, 0.22, v * 0.75);
    if (mood === 'boss') noise('lowpass', 260, 60, now + 0.02, 0.5, 0.25, 1, { echo: 0.5 });
    nextBeat = now + (mood === 'boss' ? 0.62 : mood === 'fight' ? 0.8 : 1.15) * (1 - fear * 0.3);
  }
  if (now >= nextCreak && now >= duckUntil) {
    if (nextCreak) {
      const r = Math.random();
      if (r < 0.4) tone('sine', 300 + Math.random() * 500, 120, now + 0.02, 1.4, 0.04, { attack: 0.4, echo: 1 });
      else if (r < 0.75) noise('lowpass', 700, 70, now + 0.02, 0.45, 0.14, 1, { echo: 1 });
      else throat(now + 0.02, 110, 80, 1.6, 0.05, [[500, 380], [900, 700]], 9);
    }
    nextCreak = now + 3.5 + Math.random() * 6;
  }
}

export function setMood(kind) {
  if (kind === mood) return;
  mood = kind;
  if (!ctx) return;
  if (amb) {
    const old = amb, t = ctx.currentTime;
    old.g.gain.cancelScheduledValues(t); old.g.gain.setTargetAtTime(0.0001, t, 0.4);
    old.nodes.forEach((n) => { try { n.stop(t + 2.5); } catch { /* already stopped */ } });
    amb = null;
  }
  if (kind) amb = startBed(kind);
  if (!timer) timer = setInterval(tick, 90);
}

export function hush(seconds) { if (ctx) duckUntil = ctx.currentTime + seconds; }
export function setFear(v) { fear = v; }
export function unlock() {
  const fresh = !ctx;
  if (!init()) return;
  if (ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => {});
  if (fresh && mood) { const k = mood; mood = null; setMood(k); }
}
export function suspend(on) {
  if (!ctx) return;
  if (on) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {});
}
export function setEnabled(on) {
  enabled = on;
  if (master) master.gain.value = on ? 0.9 : 0;
}
// for the tests: how loud the output is right now
export function probe() {
  if (!ctx) return { state: 'none', rms: 0, mood };
  const d = new Float32Array(meter.fftSize);
  meter.getFloatTimeDomainData(d);
  let s = 0;
  for (const v of d) s += v * v;
  return { state: ctx.state, rms: Math.sqrt(s / d.length), mood };
}
