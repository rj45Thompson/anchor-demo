// Minebot sound: named cues (sfx/), three music loops that follow the action. Built by tools/sfx_recipe.py + tools/make_music.py.
import {Sound} from '../audio/sound.js';
import {VOICE} from './robot.js';
const snd = new Sound(new URL('./sfx/', import.meta.url));
const AU = window.__auMute;   // shared mute (audio/mute.js): one switch for the whole arcade; the old minebot.sound=off is carried in by mute.js
let muted = false; try { muted = AU ? AU.muted() : localStorage.getItem('minebot.sound') === 'off'; } catch { /* storage blocked: sound on */ }
snd.setEnabled && snd.setEnabled(!muted);
const MAP = {turret: 'turret', discharge: 'spawn', explosion: 'pirate_die', 'explosion-small': 'base_hurt', pickup: 'sell', levelup: 'levelup', muzzle: 'shoot', sparks: 'pirate_hit', mine: 'mine', ui: 'ui', wave: 'wave', win: 'win', lose: 'lose', drone: 'drone_down', bot: 'bot', bot_up: 'bot_up', bot_dn: 'bot_dn', bot_hum: 'bot_hum'};
const GAP = {turret: 0.12, shoot: 0.13, pirate_hit: 0.09, mine: 0.1, sell: 0.12, spawn: 0.25, pirate_die: 0.08, base_hurt: 0.3, levelup: 0.2, ui: 0.05};
// sounds made of the recordings above at another speed: [recording, speed, loudness, shortest time between two]
const ALIAS = {wallhit: ['mine', 0.62, 0.9, 0.17], ramhit: ['base_hurt', 1.35, 0.7, 0.2], mortar: ['shoot', 0.5, 1.5, 0.12], tread: ['base_hurt', 0.5, 0.35, 0.5], horn: ['wave', 0.55, 1.5, 1], bossland: ['base_hurt', 0.55, 1.6, 1], bossdie: ['pirate_die', 0.5, 1.5, 0.3], topple: ['pirate_die', 1.25, 0.4, 0.1]};
const last = {}; let tune = 'menu';
// pan: -1 hard left .. 1 hard right, where the thing stands in the picture; rate: speed of the recording
export function cue(kind, gain = 1, {pan = 0, rate = 1, delay = 0} = {}) {
  const al = ALIAS[kind], n = al ? al[0] : MAP[kind], id = al ? kind : n; if (!n || muted) return;
  const now = performance.now() / 1000; if (now - (last[id] || 0) < (al ? al[3] : GAP[n] || 0)) return; last[id] = now; if (al) { rate *= al[1]; gain *= al[2]; } if (cue.heard) cue.heard.push([kind, Math.round(pan * 100) / 100]);
  if (n === 'win' || n === 'lose') snd.duck('music', 0.25, 4);
  snd.play(n, pan ? {gain, rate, delay, at: [Math.max(-1, Math.min(1, pan)) * 1.25, 0, -0.95]} : {gain, rate, delay});
}
// the robot speaks: a phrase of its voice (robot.js)
export const speak = (name, pan = 0) => { for (const [delay, rate, gain, s = 'bot'] of VOICE[name] || []) cue(s, gain, {pan, rate, delay}); };
export function tick(w, coverOpen, running) {
  const want = coverOpen || w.over ? 'menu' : !running ? tune : w.big && (w.big.alarm || w.pirates.some((p) => p.kind === 'boss')) && w.pirates.length ? 'boss' : w.pirates.length ? 'fight' : w.big && w.nextWave - w.t < 12 ? 'tense' : 'mine';   // calm while it digs, a tick when they are on the way, drums in the fight, the big drums for the Captain and a dome in danger
  if (want !== tune || !snd.want.music) { tune = want; snd.loop('music', muted ? null : 'music.' + tune, {fade: 1.6}); }
}
export function setMuted(v) { muted = !!v; if (AU) AU.set(muted); else try { localStorage.setItem('minebot.sound', muted ? 'off' : 'on'); } catch { /* storage blocked */ } snd.setEnabled && snd.setEnabled(!muted); snd.loop('music', muted ? null : 'music.' + tune, {fade: 0.6}); }
export const isMuted = () => muted;
if (AU) AU.on((m) => { if (m !== muted) { muted = !!m; snd.setEnabled && snd.setEnabled(!muted); snd.loop('music', muted ? null : 'music.' + tune, {fade: 0.6}); } });
addEventListener('pointerdown', (e) => { if (e.target.closest && e.target.closest('button')) cue('ui'); }, true);
addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat && !/INPUT|TEXTAREA/.test(e.target.tagName)) setMuted(!muted); });
document.addEventListener('visibilitychange', () => snd.suspend && snd.suspend(document.hidden));
