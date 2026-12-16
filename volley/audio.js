// Saltwater Slam's sound: every effect is synthesised here, no files.
let ac = null, out = null, noiseBuf = null, crowdGain = null;
let on = localStorage.getItem('slam.sound') !== 'off';
let musicOn = localStorage.getItem('slam.music') !== 'off', musicOut = null, tune = 'menu', step16 = 0, nextAt = 0;
export function musicIsOn() { return musicOn; }
export function setMusic(v) { musicOn = v; localStorage.setItem('slam.music', v ? 'on' : 'off'); }
export function setTune(name) { if (name !== tune) { tune = name; step16 = 0; } }

export function soundOn() { return on; }
export function setSound(v) {
  on = v; localStorage.setItem('slam.sound', v ? 'on' : 'off');
  if (out) out.gain.value = v ? 0.55 : 0;
}
export function wake() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createGain(); out.gain.value = on ? 0.55 : 0; out.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // the sea and the crowd: one bed of filtered noise under the whole game
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    crowdGain = ac.createGain(); crowdGain.gain.value = 0.035;
    const lfo = ac.createOscillator(), lg = ac.createGain();
    lfo.frequency.value = 0.13; lg.gain.value = 0.02; lfo.connect(lg); lg.connect(crowdGain.gain); lfo.start();
    s.connect(f); f.connect(crowdGain); crowdGain.connect(out); s.start();
  }
  if (ac.state === 'suspended') ac.resume();
}

// ---- the music: two original loops, written here as notes and played by oscillators
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
const _ = null;
const TUNES = {
  menu: {bpm: 112,
    bass: [40,_,47,_,40,_,47,_, 45,_,52,_,45,_,52,_, 38,_,45,_,38,_,45,_, 47,_,54,_,47,_,51,_],
    lead: [64,_,_,67,71,_,69,67, 69,_,_,_,64,_,_,_, 62,_,_,66,69,_,67,66, 67,_,66,_,63,_,_,_]},
  match: {bpm: 148,
    bass: [40,40,47,40,43,43,47,43, 45,45,52,45,43,43,50,43, 40,40,47,40,43,43,47,43, 38,38,45,38,47,47,51,54],
    lead: [76,_,74,71,_,67,69,71, 69,_,72,_,71,69,67,_, 76,_,74,71,_,67,69,71, 74,_,69,66,71,_,_,_]},
};
function voice(type, note, t, dur, vol, bend) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(hz(note) * (bend ? 0.96 : 1), t);
  if (bend) o.frequency.linearRampToValueAtTime(hz(note), t + 0.06);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(musicOut); o.start(t); o.stop(t + dur + 0.02);
}
function drum(t, freq, type, dur, vol) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(musicOut); s.start(t, 0.3); s.stop(t + dur + 0.02);
}
setInterval(() => {
  if (!ac || ac.state !== 'running') return;
  if (!musicOut) { musicOut = ac.createGain(); musicOut.connect(out); }
  musicOut.gain.value = musicOn && !document.hidden ? 0.3 : 0;
  if (!musicOn || document.hidden) { nextAt = 0; return; }
  const T = TUNES[tune], len = 30 / T.bpm;
  if (nextAt < ac.currentTime) nextAt = ac.currentTime + 0.05;
  while (nextAt < ac.currentTime + 0.25) {
    const i = step16 % 32, t = nextAt;
    if (T.bass[i] !== null) voice('triangle', T.bass[i], t, len * 1.6, 0.5);
    if (T.lead[i] !== null) { voice('sawtooth', T.lead[i], t, len * 2.6, 0.12, true); voice('square', T.lead[i] + 12, t, len * 1.4, 0.035); }
    if (i % 4 === 0) drum(t, 140, 'lowpass', 0.16, 0.9);
    if (i % 8 === 4) drum(t, 1800, 'bandpass', 0.14, 0.5);
    drum(t, 7500, 'highpass', 0.04, i % 2 ? 0.1 : 0.18);
    step16++; nextAt += len;
  }
}, 80);
function tone(type, f0, f1, dur, vol, at = 0) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(freq, dur, vol, type = 'bandpass', at = 0, attack = 0.005) {
  const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.02);
}
const FX = {
  toss() { tone('sine', 300, 520, 0.14, 0.12); },
  serve() {},
  bump() { tone('sine', 230, 90, 0.16, 0.5); noise(900, 0.09, 0.3); },
  dig() { tone('sine', 260, 90, 0.2, 0.55); noise(700, 0.16, 0.4); },
  set() { tone('triangle', 520, 780, 0.16, 0.28); noise(1800, 0.07, 0.18); },
  perfect() { [784, 988, 1319].forEach((f, i) => tone('square', f, f, 0.12, 0.1, i * 0.07)); },
  free() { tone('sine', 280, 120, 0.16, 0.45); noise(1100, 0.1, 0.3); },
  serveHit() { tone('sine', 330, 110, 0.18, 0.55); noise(1500, 0.1, 0.4); },
  spike() { tone('square', 420, 70, 0.24, 0.28); noise(2200, 0.2, 0.7); },
  super() { tone('sawtooth', 700, 55, 0.6, 0.35); noise(1600, 0.55, 0.9); tone('square', 110, 40, 0.5, 0.3, 0.05); },
  block() { tone('square', 190, 80, 0.2, 0.3); noise(600, 0.18, 0.6); },
  shank() { tone('sawtooth', 240, 120, 0.24, 0.2); noise(800, 0.14, 0.4); },
  crush() { tone('sawtooth', 160, 40, 0.5, 0.4); noise(400, 0.5, 0.8, 'lowpass'); },
  net() { noise(3000, 0.2, 0.25, 'highpass'); tone('triangle', 180, 120, 0.15, 0.2); },
  dive() { noise(500, 0.35, 0.5, 'lowpass', 0, 0.08); },
  jump() { tone('sine', 190, 420, 0.13, 0.09); },
  land() { noise(350, 0.28, 0.7, 'lowpass'); },
  point() { tone('square', 1900, 1900, 0.09, 0.07); tone('square', 2300, 2300, 0.28, 0.07, 0.11); noise(900, 1.3, 0.22, 'bandpass', 0.1, 0.3); },
  over() { [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.3, 0.22, i * 0.14)); noise(1000, 2.2, 0.3, 'bandpass', 0, 0.4); },
  // the crowd's two voices: a falling groan for a near thing, a rising roar for a big one
  ohh() { [196, 247, 294].forEach((f, i) => tone('sawtooth', f, f * 0.72, 1.0, 0.045, i * 0.03)); noise(520, 1.1, 0.28, 'bandpass', 0, 0.18); },
  roar() { [220, 277, 330, 415].forEach((f, i) => tone('sawtooth', f * 0.8, f * 1.15, 1.5, 0.04, i * 0.04)); noise(900, 1.9, 0.6, 'bandpass', 0, 0.35); noise(2400, 1.4, 0.22, 'highpass', 0.15, 0.3); },
  ui() { tone('triangle', 660, 990, 0.09, 0.15); },
};
export function play(name) {
  if (!ac || !on || ac.state !== 'running') return;
  if (FX[name]) FX[name]();
}
