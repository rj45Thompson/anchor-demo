// Night Quarter sound: story music, typing ticks, choice and chapter sounds. The race itself is the drag strip's own audio (an iframe), so the music steps out of its way.
import {Sound} from '../audio/sound.js';
const snd = new Sound(new URL('./sfx/', import.meta.url));
let muted = localStorage.getItem('nightquarter.sound') === 'off', wantMusic = true;
const last = {}, GAP = {tick: 0.05, choice: 0.05, page: 0.1};
const sync = () => snd.loop('music', muted || !wantMusic ? null : 'music.story', {fade: 1.5});
export function cue(n, gain = 1) {
  if (muted) return; const t = performance.now() / 1000; if (t - (last[n] || 0) < (GAP[n] || 0)) return; last[n] = t;
  if (n === 'win' || n === 'lose' || n === 'chapter') snd.duck('music', 0.3, 3);
  snd.play(n, {gain});
}
export function music(on) { wantMusic = !!on; sync(); }
export function setMuted(v) { muted = !!v; localStorage.setItem('nightquarter.sound', muted ? 'off' : 'on'); sync(); }
export const isMuted = () => muted;
sync();
addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat) setMuted(!muted); });
document.addEventListener('visibilitychange', () => snd.suspend(document.hidden));
