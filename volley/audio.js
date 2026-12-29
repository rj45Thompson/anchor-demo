// Saltwater Slam's sound: recorded takes (sfx/CREDITS.md, cut by tools/sfx_recipe.py), played by the site's shared player.
import {Sound} from '../audio/sound.js';

const snd = new Sound(new URL('./sfx/', import.meta.url), {reverb: 0, output: 0.67});   // 12-28 page recording: median -25.1, peak -0.4 -> one last level after the limiter (-3.5 dB)
let on = window.__auMute ? !window.__auMute.muted() : localStorage.getItem('slam.sound') !== 'off';   // 12-25: the shared switch is the truth
let musicOn = localStorage.getItem('slam.music') !== 'off', tune = 'menu';
snd.setEnabled(on);
if (window.__auMute) window.__auMute.on((m) => { if (on === m) { on = !m; snd.setEnabled(on); } });

function score() {
  snd.loop('music', musicOn ? 'music.' + tune : null);
  snd.loop('sea', 'sea');
}
snd.ready.then(score);
document.addEventListener('visibilitychange', () => snd.suspend(document.hidden));

export function soundOn() { return on; }
export function setSound(v) { on = v; localStorage.setItem('slam.sound', v ? 'on' : 'off'); snd.setEnabled(v); if (window.__auMute) window.__auMute.set(!v); }
export function musicIsOn() { return musicOn; }
export function setMusic(v) { musicOn = v; localStorage.setItem('slam.music', v ? 'on' : 'off'); score(); }
export function setTune(name) { if (name !== tune) { tune = name; score(); } }
export function wake() { snd.unlock(); }
export function play(name) { snd.play(name); }
export function probe() { return snd.probe(); }

// Win / lose stingers and streak risers: recorded takes (stinger_* in sfx.json).
export function stinger(kind) { if (on) snd.play('stinger_' + kind); }
