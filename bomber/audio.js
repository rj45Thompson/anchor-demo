// Recorded sound and music (sfx/SOURCES.md), nothing synthesized. Starts on the first key or tap (browsers need one).
// 12-28: played by the shared engine audio/sound.js (events, takes and levels are in sfx/sfx.json; before: a 49-line player of its own). This file keeps what is Bakudan's:
// the same exports as before, the 60 ms "a chain of bombs is one bang" rule, the sounds on/off and music on/off choices, and the music stepping back while the game is paused.
import { Sound } from '../audio/sound.js';
const NAMES = ['drop', 'boom', 'crate', 'item', 'kick', 'shield', 'die', 'win', 'stone', 'gong', 'fuse', 'blast', 'pickup', 'champion', 'round'];
const TAKES = ['boom', 'crate', 'stone', 'drop', 'kick', 'die', 'fuse', 'blast', 'pickup', 'item', 'champion', 'round'];   // several recordings each, never the same one twice running (Sound does that)
export const probe = { loaded: {}, played: {} };   // tests: how many takes loaded / which take each sound used
let snd = null, musicOn = true, ducked = false;
try { musicOn = localStorage.getItem('bakudan.music') !== 'off'; } catch { /* storage blocked: music starts on */ }
const setMusic = () => { if (snd && snd.ctx) snd.bus('amb').gain.setTargetAtTime(musicOn ? (ducked ? 0.275 : 1) : 0, snd.ctx.currentTime, 0.03); };   // music event is 0.40: ducked = 0.11 as before
export const duck = (on) => { if (on !== ducked) { ducked = on; setMusic(); } };   // quieter while the game is paused
const last = {};
let sfxOn = true;
try { sfxOn = localStorage.getItem('bakudan.sfx') !== 'off'; } catch { /* storage blocked: effects start on */ }
const AU = window.__auMute;   // 12-26: the shared sound switch (audio/mute.js) is the truth for Sounds; Music stays its own choice inside it
if (AU) { sfxOn = !AU.muted(); AU.on((m) => { sfxOn = !m; }); }
export const sfxLabel = () => (sfxOn ? 'Sounds: on' : 'Sounds: off');
export const toggleSfx = () => { sfxOn = !sfxOn; try { localStorage.setItem('bakudan.sfx', sfxOn ? 'on' : 'off'); } catch { /* storage blocked */ } if (AU && AU.muted() === sfxOn) AU.set(!sfxOn); };
export function startAudio() {
  if (snd) { snd.unlock(); return; }
  snd = new Sound(new URL('sfx/', import.meta.url), { unlock: false, reverb: 0, volume: 0.24 });   // 0.24 (12-28 page recording was -26.1 at 0.31 and 0.29, edge of the -29.5..-26 window); was 0.31: effects -3 dB (12-25: play median was -23.4 vs house -25)
  snd.unlock();
  snd.ready.then(() => {
    for (const n of TAKES) probe.loaded[n] = snd.events[n].files.filter((f) => snd.buffers.has(f)).length;
    snd.loop('music', 'music', { fade: 0.05 }); setMusic();
  });
}
function play(name, level = 1) {
  if (!snd || !sfxOn || !snd.ctx || snd.ctx.state !== 'running' || !snd.events[name]) return;
  const t = snd.ctx.currentTime; if (t - (last[name] ?? -1) < 0.06) return;   // a chain of bombs is one bang, not six on top of each other
  const h = snd.play(name, { gain: level }); if (!h) return; last[name] = t;
  if (TAKES.includes(name)) { (probe.played[name] ??= []).push(snd.events[name].files.indexOf(h.file) + 0); if (probe.played[name].length > 60) probe.played[name].shift(); }
}
export const sfx = Object.fromEntries(NAMES.map((n) => [n, (level) => play(n, level)]));
export const musicLabel = () => (musicOn ? 'Music: on' : 'Music: off');
export const toggleMusic = () => { musicOn = !musicOn; try { localStorage.setItem('bakudan.music', musicOn ? 'on' : 'off'); } catch { /* storage blocked */ } setMusic(); return musicOn; };
