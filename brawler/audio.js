// Suds & Thunder: sound effects and music, synthesised here. The tunes were written for this game.
let ctx = null, master = null, musicGain = null, sfxGain = null, noiseBuf = null;
let song = null, nextNote = 0, stepN = 0, timer = null;
let muted = localStorage.getItem('suds.muted') === '1';

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { console.warn('Suds & Thunder: this browser has no Web Audio, the game is silent'); return; }
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination);
  musicGain = ctx.createGain(); musicGain.gain.value = 0.22; musicGain.connect(master);
  sfxGain = ctx.createGain(); sfxGain.gain.value = 0.55; sfxGain.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  timer = setInterval(pump, 40);
}
export function isMuted() { return muted; }
export function toggleMute() {
  muted = !muted; localStorage.setItem('suds.muted', muted ? '1' : '0');
  if (master) master.gain.value = muted ? 0 : 0.8;
  return muted;
}

function tone(type, f0, f1, dur, vol, out, at = 0) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(freq, dur, vol, out, at = 0, type = 'lowpass') {
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.5, dur + 0.02);
}

const SFX = {
  hit: (e) => { noise(e.heavy ? 900 : 1800, e.heavy ? 0.24 : 0.12, 0.9, sfxGain); tone('square', e.heavy ? 170 : 260, 50, e.heavy ? 0.22 : 0.11, 0.4, sfxGain); },
  block: () => { tone('triangle', 900, 500, 0.12, 0.35, sfxGain); },
  swing: () => { noise(2600, 0.12, 0.22, sfxGain, 0, 'bandpass'); },
  jump: () => { tone('square', 280, 620, 0.16, 0.16, sfxGain); },
  coin: () => { tone('square', 988, 990, 0.07, 0.2, sfxGain); tone('square', 1319, 1320, 0.16, 0.2, sfxGain, 0.07); },
  break: () => { noise(700, 0.35, 0.9, sfxGain); },
  thunk: () => { noise(420, 0.16, 0.55, sfxGain); },
  thud: () => { noise(260, 0.2, 0.6, sfxGain); },
  throw: () => { noise(1500, 0.3, 0.35, sfxGain, 0, 'bandpass'); },
  grab: () => { tone('triangle', 220, 340, 0.12, 0.3, sfxGain); },
  pickup: () => { tone('triangle', 330, 660, 0.14, 0.3, sfxGain); },
  ko: () => { tone('sawtooth', 420, 70, 0.55, 0.3, sfxGain); },
  slam: () => { noise(380, 0.6, 1, sfxGain); tone('sine', 120, 35, 0.6, 0.8, sfxGain); },
  boss: () => { [196, 233, 311].forEach((f, i) => tone('sawtooth', f, f * 0.98, 0.45, 0.25, sfxGain, i * 0.22)); },
  buy: () => { [523, 659, 784].forEach((f, i) => tone('square', f, f, 0.12, 0.2, sfxGain, i * 0.08)); },
  rest: () => { [392, 494, 587, 784].forEach((f, i) => tone('triangle', f, f, 0.3, 0.25, sfxGain, i * 0.13)); },
  tired: () => { tone('square', 160, 120, 0.2, 0.2, sfxGain); },
  locked: () => { tone('square', 200, 190, 0.12, 0.25, sfxGain); tone('square', 160, 150, 0.2, 0.25, sfxGain, 0.14); },
  won: () => { [523, 587, 659, 784, 880, 1047].forEach((f, i) => tone('square', f, f, 0.3, 0.22, sfxGain, i * 0.14)); },
};
export function sfx(events) {
  if (!ctx || ctx.state !== 'running') return;
  const done = new Set();
  for (const e of events) if (SFX[e.type] && !done.has(e.type)) { done.add(e.type); SFX[e.type](e); }
}
export function click() { if (ctx && ctx.state === 'running') tone('triangle', 520, 780, 0.09, 0.22, sfxGain); }

// ---- music: sixteen-step bars, notes as MIDI numbers, 0 is a rest ----
const SONGS = {
  title:  {bpm: 104, bass: [38,0,0,38, 0,0,45,0, 43,0,0,43, 0,0,41,0], lead: [62,0,65,0, 69,0,67,65, 67,0,0,62, 0,0,0,0], lead2: [62,0,65,0, 69,0,72,69, 70,0,69,0, 67,0,65,0]},
  spin:   {bpm: 118, bass: [40,0,40,0, 47,0,40,0, 45,0,45,0, 43,0,47,0], lead: [64,0,0,67, 0,69,0,71, 69,0,67,0, 64,0,0,0], lead2: [71,0,0,74, 0,71,0,69, 67,0,69,0, 64,0,62,0]},
  yards:  {bpm: 126, bass: [33,0,33,45, 0,33,0,40, 36,0,36,48, 0,36,0,43], lead: [57,0,60,0, 64,0,63,64, 0,0,60,0, 57,0,55,0], lead2: [69,0,67,0, 64,0,63,64, 0,67,0,64, 60,0,57,0]},
  market: {bpm: 122, bass: [41,0,48,0, 41,0,48,0, 46,0,53,0, 48,0,43,0], lead: [65,69,72,0, 69,0,65,0, 67,70,74,0, 72,0,67,0], lead2: [77,0,74,72, 0,69,0,72, 74,0,72,70, 0,67,0,64]},
  ledger: {bpm: 134, bass: [38,38,0,38, 0,38,45,0, 36,36,0,36, 0,36,43,0], lead: [62,0,0,65, 62,0,69,0, 60,0,0,64, 60,0,67,0], lead2: [74,0,72,69, 0,65,0,62, 72,0,70,67, 0,64,0,60]},
  tower:  {bpm: 140, bass: [35,35,47,35, 35,35,47,35, 31,31,43,31, 33,33,45,33], lead: [59,0,62,0, 66,0,65,66, 55,0,59,0, 62,0,61,57], lead2: [71,74,78,0, 77,0,74,0, 67,71,74,0, 73,0,69,0]},
  boss:   {bpm: 152, bass: [28,40,28,40, 29,41,29,41, 28,40,28,40, 31,43,30,42], lead: [64,0,64,65, 0,64,0,67, 64,0,64,65, 0,68,0,67], lead2: [76,75,76,0, 71,0,72,0, 76,75,76,0, 79,0,78,0]},
};
export function music(name) {
  if (name === song) return;
  song = name; stepN = 0; if (ctx) nextNote = ctx.currentTime + 0.1;
}
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
function pump() {
  if (!ctx || ctx.state !== 'running' || !song || muted) { if (ctx) nextNote = ctx.currentTime + 0.1; return; }
  const S = SONGS[song], dt = 60 / S.bpm / 4;
  if (nextNote < ctx.currentTime) nextNote = ctx.currentTime + 0.05;
  while (nextNote < ctx.currentTime + 0.14) {
    const i = stepN % 16, bar = Math.floor(stepN / 16) % 4, at = nextNote - ctx.currentTime;
    const b = S.bass[i]; if (b) tone('triangle', hz(b), hz(b), dt * 1.8, 0.9, musicGain, at);
    const l = (bar % 2 ? S.lead2 : S.lead)[i]; if (l) tone('square', hz(l), hz(l), dt * 1.7, 0.28, musicGain, at);
    if (i % 8 === 0 || i === 10) tone('sine', 150, 45, 0.16, 1.1, musicGain, at);
    if (i % 8 === 4) noise(2400, 0.13, 0.5, musicGain, at, 'highpass');
    if (i % 2 === 0) noise(7000, 0.04, 0.16, musicGain, at, 'highpass');
    nextNote += dt; stepN++;
  }
}
