// Saltwater Slam's sound: recorded takes (sfx/CREDITS.md, cut by tools/sfx_recipe.py), played by the site's shared player.
import {Sound} from '../audio/sound.js';

const snd = new Sound(new URL('./sfx/', import.meta.url), {reverb: 0});
let on = localStorage.getItem('slam.sound') !== 'off';
let musicOn = localStorage.getItem('slam.music') !== 'off', tune = 'menu';
snd.setEnabled(on);

function score() {
  snd.loop('music', musicOn ? 'music.' + tune : null);
  snd.loop('sea', 'sea');
}
snd.ready.then(score);
document.addEventListener('visibilitychange', () => snd.suspend(document.hidden));

export function soundOn() { return on; }
export function setSound(v) { on = v; localStorage.setItem('slam.sound', v ? 'on' : 'off'); snd.setEnabled(v); }
export function musicIsOn() { return musicOn; }
export function setMusic(v) { musicOn = v; localStorage.setItem('slam.music', v ? 'on' : 'off'); score(); }
export function setTune(name) { if (name !== tune) { tune = name; score(); } }
export function wake() { snd.unlock(); }
export function play(name) { snd.play(name); }
export function probe() { return snd.probe(); }

// Win / lose stingers and streak risers: short synthesized phrases on the sound's own context (no files).
function phrase(notes, step, type, peak, len) {
  const c = snd.ctx; if (!c || !on || c.state !== 'running') return;
  const out = c.createGain(); out.gain.value = 1; const lim = c.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 16; out.connect(lim); lim.connect(c.destination);
  notes.forEach((semi, i) => { const t = c.currentTime + 0.02 + i * step, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = 261.63 * Math.pow(2, semi / 12);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.05); });
}
export function stinger(kind) {
  if (kind === 'win') phrase([0, 4, 7, 12, 16, 19, 24], 0.1, 'triangle', 0.22, 0.7);      // C major run up, held top
  else if (kind === 'lose') phrase([7, 3, 0, -5], 0.22, 'sawtooth', 0.1, 0.9);           // sagging minor line
  else if (kind === 'riser') phrase([0, 4, 7, 12], 0.07, 'square', 0.07, 0.3);
}
