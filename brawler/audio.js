// Suds & Thunder: sound effects (synthesised here) and recorded music.
let ctx = null, master = null, sfxGain = null, noiseBuf = null;
let song = null;
let muted = localStorage.getItem('suds.muted') === '1';

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { console.warn('Suds & Thunder: this browser has no Web Audio, the game is silent'); return; }
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination);
  sfxGain = ctx.createGain(); sfxGain.gain.value = 0.55; sfxGain.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  play();
  setInterval(play, 500);
}
export function isMuted() { return muted; }
export function toggleMute() {
  muted = !muted; localStorage.setItem('suds.muted', muted ? '1' : '0');
  if (master) master.gain.value = muted ? 0 : 0.8;
  play();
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
  eat: () => { [494, 659, 880].forEach((f, i) => tone('triangle', f, f, 0.16, 0.25, sfxGain, i * 0.07)); },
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

// ---- music: one recording per place, from jukebox/songs/music (all CC0; credited on How to play), streamed once its place is reached ----
const DIR = new URL('../jukebox/songs/music/', import.meta.url);
const SONGS = {
  title: 'rock4_0.mp3', spin: '01_-_rock_city_ransom.mp3', yards: '04_-_artificial_devil.mp3', market: '02_-_poison_the_sultan_with_saltpeter.mp3',
  ledger: 'steel_commander_0.mp3', tower: '03_-_hammer_of_the_berserker.mp3', boss: 'megasong.mp3',
};
let el = null, starting = false;
function play() {
  if (!el || !ctx || muted || document.hidden) { el?.pause(); return; }
  if (!el.paused || starting) return;
  starting = true;
  const e = el;
  e.play().catch((err) => { if (err.name !== 'AbortError' && err.name !== 'NotAllowedError') console.error('Suds & Thunder: the music could not play', err); })
    .finally(() => { if (e === el) starting = false; });
}
export function music(name) {
  if (name === song) return;
  song = name; el?.pause(); starting = false;
  el = new Audio(new URL(SONGS[name], DIR)); el.loop = true; el.volume = 0.22;
  play();
}
document.addEventListener('visibilitychange', play);
