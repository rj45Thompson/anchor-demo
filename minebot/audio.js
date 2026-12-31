// Minebot sound: named cues (sfx/), three music loops that follow the action. Built by tools/sfx_recipe.py + tools/make_music.py.
import {Sound} from '../audio/sound.js';
const snd = new Sound(new URL('./sfx/', import.meta.url));
const AU = window.__auMute;   // shared mute (audio/mute.js): one switch for the whole arcade; the old minebot.sound=off is carried in by mute.js
let muted = false; try { muted = AU ? AU.muted() : localStorage.getItem('minebot.sound') === 'off'; } catch { /* storage blocked: sound on */ }
snd.setEnabled && snd.setEnabled(!muted);
const MAP = {turret: 'turret', discharge: 'spawn', explosion: 'pirate_die', 'explosion-small': 'base_hurt', pickup: 'sell', levelup: 'levelup', muzzle: 'shoot', sparks: 'pirate_hit', mine: 'mine', ui: 'ui', wave: 'wave', win: 'win', lose: 'lose', drone: 'drone_down'};
const GAP = {turret: 0.12, shoot: 0.13, pirate_hit: 0.09, mine: 0.1, sell: 0.12, spawn: 0.25, pirate_die: 0.08, base_hurt: 0.3, levelup: 0.2, ui: 0.05};
const last = {}; let tune = 'menu';
export function cue(kind, gain = 1) {
  const n = MAP[kind]; if (!n || muted) return;
  const now = performance.now() / 1000; if (now - (last[n] || 0) < (GAP[n] || 0)) return; last[n] = now;
  if (n === 'win' || n === 'lose') snd.duck('music', 0.25, 4);
  snd.play(n, {gain});
}
export function tick(w, coverOpen, running) {
  const want = coverOpen || w.over ? 'menu' : !running ? tune : w.pirates.length ? 'fight' : 'mine';
  if (want !== tune || !snd.want.music) { tune = want; snd.loop('music', muted ? null : 'music.' + tune, {fade: 1.6}); }
}
export function setMuted(v) { muted = !!v; if (AU) AU.set(muted); else try { localStorage.setItem('minebot.sound', muted ? 'off' : 'on'); } catch { /* storage blocked */ } snd.setEnabled && snd.setEnabled(!muted); snd.loop('music', muted ? null : 'music.' + tune, {fade: 0.6}); }
export const isMuted = () => muted;
if (AU) AU.on((m) => { if (m !== muted) { muted = !!m; snd.setEnabled && snd.setEnabled(!muted); snd.loop('music', muted ? null : 'music.' + tune, {fade: 0.6}); } });
addEventListener('pointerdown', (e) => { if (e.target.closest && e.target.closest('button')) cue('ui'); }, true);
addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat && !/INPUT|TEXTAREA/.test(e.target.tagName)) setMuted(!muted); });
document.addEventListener('visibilitychange', () => snd.suspend && snd.suspend(document.hidden));
