// Puzzle-game sound: drop-in for the `Sfx` object in puzzle/shared/ui.js (same method names), played from recordings (audio/puzzle/sfx), plus music().
// Wire-up in puzzle/shared/ui.js: delete the old tone()/Sfx and write  export { Sfx, music } from '../../audio/puzzle/api.js';
import {Sound} from '../sound.js';
const snd = globalThis.document ? new Sound(new URL('./sfx/', import.meta.url)) : null;
const last = {}, GAP = {move: 0.05, swap: 0.06, rot: 0.06, drop: 0.05, hit: 0.15, rocks: 0.2, warn: 0.5, beat_foe: 0.1, ui: 0.05};
const p = (n, o = {}) => {
  if (!snd || Sound.muted()) return; const t = performance.now() / 1000; if (t - (last[n] || 0) < (GAP[n] || 0)) return; last[n] = t;
  if (n === 'win' || n === 'lose') snd.duck('music', 0.25, 3.5);
  else if (LOUD.has(n)) snd.duck('music', 0.55, 0.35);   // music steps back under a big sound, then returns
  snd.play(n, o);
};
const LOUD = new Set(['clear', 'chain', 'spell', 'hit', 'rocks', 'warn', 'word']);
const st = (i) => Math.pow(2, i / 12);   // semitones to playback rate
let tune = null;
export function toggleMute() { Sound.setMuted(!Sound.muted()); music(tune); return Sound.muted(); }
export function isMuted() { return Sound.muted(); }
export function music(name) { tune = name; if (snd) snd.loop('music', Sound.muted() || !name ? null : 'music.' + name, {fade: 1.5}); }
export const Sfx = {
  unlock() { snd && snd.unlock(); },
  move() { p('move'); }, swap() { p('swap'); }, rot() { p('rot'); }, drop() { p('drop'); },
  clear(n = 3) { p('clear'); for (let i = 0; i < Math.min(5, n - 1); i++) p('match', {rate: st(i * 2 + 5), delay: 0.05 + i * 0.06, gain: 0.7}); },
  chain(c) { p('chain'); for (let i = 0; i < 3 + c; i++) p('match', {rate: st(i * 2 + c * 2), delay: i * 0.07}); },
  spell() { p('spell'); }, hit() { p('hit'); }, rocks() { p('rocks'); }, word() { p('word'); }, bad() { p('bad'); }, warn() { p('warn'); },
  beat(mine) { p(mine ? 'beat_me' : 'beat_foe'); }, win() { p('win'); }, lose() { p('lose'); },
};
// Word Wheel's own S object, same method names (tick(k) rises along a pentatonic scale as the swipe grows)
const PENT = [0, 2, 4, 7, 9], rung = (k) => PENT[((k % 5) + 5) % 5] + 12 * Math.floor(k / 5);
export const Words = {
  tick(k) { p('match', {rate: st(rung(k) - 2), gain: 0.6}); }, back() { p('ui'); },
  word(n) { p('word'); for (let i = 0; i < 3; i++) p('match', {rate: st(rung(i * 2 + n) + 3), delay: 0.12 + i * 0.07, gain: 0.7}); },
  land(i) { p('match', {rate: st(rung(i + 3) + 7), gain: 0.5}); }, bonus() { p('chain'); }, bad() { p('bad'); }, dup() { p('ui'); },
  shuffle() { p('swap'); p('swap', {delay: 0.08}); p('swap', {delay: 0.16}); }, hint() { p('word', {gain: 0.6}); }, win() { p('win'); }, lose() { p('lose'); },
};
if (snd) {
  addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat) toggleMute(); });
  document.addEventListener('visibilitychange', () => snd.suspend(document.hidden));
}
