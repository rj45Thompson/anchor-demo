// Synthesised sound and a short In-scale loop: no audio files. Starts on the first key press (browsers need one).
let ac = null, master, musicOn = true, nextT = 0, step = 0, timer = 0;
const IN = [0, 1, 5, 7, 8];   // the Japanese "In" scale, in semitones
export function startAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination);
  nextT = ac.currentTime + 0.1; timer = setInterval(music, 90);
}
const tone = (f, t, d, type = 'sine', v = 0.2, slide = 0) => { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.02); };
const noise = (t, d, v = 0.5, lp = 900) => { if (!ac) return; const n = Math.floor(ac.sampleRate * d), b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.setValueAtTime(lp, t); f.frequency.exponentialRampToValueAtTime(80, t + d); g.gain.value = v; s.connect(f); f.connect(g); g.connect(master); s.start(t); };
function music() {
  if (!ac || !musicOn) return;
  while (nextT < ac.currentTime + 0.4) {
    const beat = 0.19, s = step++;
    const note = 220 * 2 ** (IN[(s * 3 + (s >> 3)) % 5] / 12);
    if (s % 2 === 0) tone(note * 2, nextT, 0.16, 'triangle', 0.07);
    if (s % 8 === 0) tone(110 * 2 ** (IN[(s >> 3) % 5] / 12), nextT, 0.7, 'sine', 0.12);
    if (s % 4 === 0) tone(90, nextT, 0.1, 'sine', 0.2, 0.4); if (s % 4 === 2) noise(nextT, 0.05, 0.08, 6000);
    nextT += beat;
  }
}
export const sfx = {
  drop() { if (ac) tone(300, ac.currentTime, 0.12, 'square', 0.1, 0.5); },
  boom(n = 5) { if (!ac) return; const t = ac.currentTime; noise(t, 0.7, 0.8, 1400); tone(110, t, 0.5, 'sine', 0.5, 0.25); },
  crate() { if (ac) noise(ac.currentTime, 0.18, 0.3, 3000); },
  item() { if (!ac) return; const t = ac.currentTime; [0, 4, 7, 12].forEach((s, i) => tone(520 * 2 ** (s / 12), t + i * 0.06, 0.16, 'triangle', 0.14)); },
  kick() { if (ac) tone(200, ac.currentTime, 0.14, 'sawtooth', 0.1, 1.8); },
  shield() { if (ac) tone(900, ac.currentTime, 0.3, 'sine', 0.15, 0.4); },
  die() { if (!ac) return; const t = ac.currentTime; tone(500, t, 0.7, 'sawtooth', 0.15, 0.1); noise(t, 0.3, 0.3, 700); },
  win() { if (!ac) return; const t = ac.currentTime; [0, 4, 7, 12, 16].forEach((s, i) => tone(440 * 2 ** (s / 12), t + i * 0.11, 0.35, 'triangle', 0.16)); },
  tick() { if (ac) tone(1200, ac.currentTime, 0.04, 'square', 0.04); },
};
export const toggleMusic = () => (musicOn = !musicOn);
