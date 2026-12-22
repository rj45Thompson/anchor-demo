// Arcade cabinet sound pack. Drop-in for gameui/sfx.js: same beep/noise/jingle/thunk, now played from recorded samples (audio/arcade/sfx), plus cue() and music().
// Games switch by changing one import: '../gameui/sfx.js' -> '../audio/arcade/api.js'. Rim Riot and Grab Night call cue()/music() directly.
import {Sound} from '../sound.js';
const snd = new Sound(new URL('./sfx/', import.meta.url), {workers: 2, delay: 1500});
const muted = () => localStorage.getItem('muted') === '1';
const last = {}, GAP = {pop: 0.07, dink: 0.07, wrong: 0.25, thump: 0.06, whomp: 0.06, gold: 0.3, swish: 0.1, rim: 0.06, ui: 0.05, streak: 0.4};
let tune = null;
export function cue(n, o = {}) {
  if (muted()) return; const t = performance.now() / 1000; if (t - (last[n] || 0) < (GAP[n] ?? 0)) return; last[n] = t;
  if (n === 'win' || n === 'lose' || n === 'gold') snd.duck('music', 0.3, 2.5);
  snd.play(n, o);
}
export function music(name) { tune = name; snd.loop('music', muted() || !name ? null : 'music.' + name, {fade: 1.2}); }
// ---- the old oscillator API, mapped to the nearest recorded sound ----
export function beep(f, dur = 0.12, type = 'square', vol = 0.05, when = 0, slide = 0) {
  if (when > 0.35) return; const go = () => {
    if (type === 'sawtooth' && dur >= 0.3) cue('wrong');
    else if (type === 'square' && f >= 800) cue('dink');
    else if (type === 'triangle') cue('pop', {rate: Math.min(1.6, Math.max(0.7, f / 560))});
    else if (f < 200) cue('thump');
    else cue('ui');
  }; when ? setTimeout(go, when * 1000) : go();
}
export function noise(dur = 0.15, vol = 0.06, when = 0, lp = 2000) { /* the recorded sounds carry their own texture */ }
export const jingle = () => cue('gold');
export const thunk = () => cue('whomp');
addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat) { localStorage.setItem('muted', muted() ? '0' : '1'); music(tune); } });
document.addEventListener('visibilitychange', () => snd.suspend(document.hidden));
