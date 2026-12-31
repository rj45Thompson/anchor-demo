// What a match sounds like: events of rules.js to recorded takes (sfx/, made by tools/make_sound.py), the crowd bed, the two tunes.
import { Sound } from '../audio/sound.js';
const snd = new Sound(new URL('./sfx/', import.meta.url), { reverb: 0, output: 0.8, voiceLimit: 18, retries: 2 });
let tune = null, hot = null, glide = 0;
export const sounds = () => Sound.all;
export const ui = (n = 'click') => snd.play(n);
export function music(name) { if (name === tune) return; tune = name; snd.loop('music', name ? 'music.' + name : null, { fade: 0.6 }); }
export function crowd(level) { const n = level === 0 ? null : level > 1 ? 'crowdhot' : 'crowd'; if (n === hot) return; hot = n; snd.loop('crowd', n, { fade: 1.2 }); }
export function pause(on) { snd.suspend(on); }
export function hear(m, e, quiet) {
  if (quiet) return; const k = e.k, P = (n, g = 1, r = 1, d = 0) => snd.play(n, { gain: g, rate: r, delay: d });
  if (k === 'shot') { P(e.power > 0.45 ? 'slap' : 'stick', 0.7 + e.power * 0.5, 1.1 - e.power * 0.15); if (e.power > 0.7) P('ooh', 0.5, 1, 0.12); }
  else if (k === 'pass' || k === 'gpass' || k === 'faceoff') P('stick', 0.75); else if (k === 'take') P('stick', 0.35, 1.25); else if (k === 'fake') P('skate', 1.2); else if (k === 'bank') P('bank', Math.min(1, e.v / 16)); else if (k === 'post') { P('post'); P('ooh', 0.9, 1, 0.08); }
  else if (k === 'check') { P(e.big ? 'crush' : 'thud', e.big ? 1 : 0.7); if (e.big) P('cheers', 0.35, 1, 0.1); } else if (k === 'down') P('stop', 0.8); else if (k === 'boards') P('thud', 0.6, 0.85); else if (k === 'lunge') P('skate', 1.3); else if (k === 'shove') P('shove', 0.55); else if (k === 'punch') P('shove', 0.7); else if (k === 'won') P('thud', 0.8);
  else if (k === 'brawl') { P('crush'); P('cheers', 0.9, 1, 0.2); } else if (k === 'save') { P('thud', 0.7, 1.15); if (e.v > 18) P('ooh', 0.8, 1, 0.05); } else if (k === 'block' || k === 'clip') P('thud', 0.5, 1.3);
  else if (k === 'goal' || (k === 'shotover' && e.res === 'goal')) { P('horn', 1, 1, 0.05); P('cheer', 1, 1, 0.15); if (k === 'goal') P('organ', 0.9, 1, 1.9); } else if (k === 'shotover') P('ooh', 1); else if (k === 'whistle' || k === 'go') P('whistle'); else if (k === 'drop') P('stick', 0.8, 0.9); else if (k === 'horn') { P('buzzer', 1.2); P('cheers', 0.7, 1, 0.3); } else if (k === 'break') P('organ', 1, 1, 0.8); else if (k === 'period' || k === 'overtime' || k === 'shootout') P('organ', 1); else if (k === 'switch') P('click', 0.25, 1.4);
}
/** blades on the ice: called every frame with how fast the busiest skaters go */
export function blades(m, dt) { glide -= dt; if (glide > 0 || m.phase !== 'play') return; const s = m.s[Math.floor(Math.random() * 8)], v = Math.hypot(s.vx, s.vz); glide = 0.09 + Math.random() * 0.12; if (v > 3 && s.st !== 'box') snd.play('skate', { gain: Math.min(0.8, v / 13), rate: 0.9 + v * 0.02 }); }
export const probe = () => snd.probe();
