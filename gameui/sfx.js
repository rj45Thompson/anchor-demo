// Tiny shared sound: beeps made with WebAudio, started by the first touch or key (browsers need that). No files.
let ac = null; const wake = () => { try { if (!ac) ac = new AudioContext(); else if (ac.state === 'suspended') ac.resume(); } catch (_) {} };
addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);
export function beep(f, dur = 0.12, type = 'square', vol = 0.05, when = 0, slide = 0) {
  if (!ac || localStorage.getItem('muted') === '1') return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + when;
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
}
export function noise(dur = 0.15, vol = 0.06, when = 0, lp = 2000) {
  if (!ac || localStorage.getItem('muted') === '1') return; const n = Math.floor(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n); const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(), t = ac.currentTime + when;
  s.buffer = b; f.type = 'lowpass'; f.frequency.value = lp; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(ac.destination); s.start(t);
}
export const jingle = () => [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.22, 'triangle', 0.09, i * 0.11));
export const thunk = () => { beep(110, 0.18, 'sine', 0.12, 0, -50); noise(0.08, 0.05, 0, 900); };
