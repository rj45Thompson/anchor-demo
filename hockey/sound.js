// What a match sounds like: events of rules.js to recorded takes (sfx/, made by tools/make_sound.py), the crowd bed, the two tunes.
import { Sound } from '../audio/sound.js';
const snd = new Sound(new URL('./sfx/', import.meta.url), { reverb: 0, output: 0.8, voiceLimit: 18, retries: 2 });
let tune = null, on = -1, glide = 0, heat = 0, want = 0, organT = 0;
/** every sound that was started, for the checks: [seconds, name, gain] */
export const heard = [];
export const sounds = () => Sound.all;
const play = (n, o = {}) => { if (heard.length < 6000) heard.push([+(performance.now() / 1000).toFixed(3), n, +(o.gain ?? 1).toFixed(2)]); return snd.play(n, o); };
export const ui = (n = 'click') => play(n);
export function music(name) { if (name === tune) return; tune = name; snd.loop('music', name ? 'music.' + name : null, { fade: 0.6 }); }
/** the tune steps back for the organ, the horn and the whistle */
const back = (to, sec) => snd.duck('music', to, sec);
/** 0 = no crowd (menus), 1 = a match */
export function crowd(level) { if (level === on) return; on = level; snd.loop('crowd', level ? 'crowd' : null, { fade: 1.2 }); snd.loop('hot', level ? 'crowdhot' : null, { fade: 1.2 }); }
/** the hall follows the puck: quiet in the middle, louder near a goal, loudest with a shot in the air or a close last minute */
export function swell(m, dt) {
  organT -= dt; if (on < 1 || !snd.ctx) return; const p = m.p, ax = Math.abs(p.x), close = m.phase === 'play' && ((m.period === 3 && m.clock < 120 && Math.abs(m.score[0] - m.score[1]) < 2) || m.sudden);
  want = m.phase === 'play' || m.phase === 'shoot' ? Math.min(1, Math.max(0, (ax - 5) / 11) * 0.62 + (p.shot ? 0.25 : 0) + (close ? 0.25 : 0) + (m.battle ? 0.18 : 0) + (m.phase === 'shoot' ? 0.3 : 0)) : m.phase === 'goal' || m.phase === 'over' ? 1 : m.phase === 'brawl' ? 0.8 : 0.1;
  heat += (want - heat) * Math.min(1, dt * (want > heat ? 3.2 : 0.9)); const t = snd.ctx.currentTime, set = (slot, ev, k) => { const l = snd.loops[slot]; if (l && l.name === ev) { l.g.gain.cancelScheduledValues(t); l.g.gain.setTargetAtTime((snd.events[ev].gain ?? 1) * k, t, 0.12); } }; set('crowd', 'crowd', 0.7 + heat * 0.5); set('hot', 'crowdhot', heat * heat * 1.25);
}
export const level = () => heat;
export function pause(p) { snd.suspend(p); }
export const clatter = () => play('clatter', { gain: 0.8 });
export function hear(m, e, quiet) {
  if (quiet) return; const k = e.k, P = (n, g = 1, r = 1, d = 0) => play(n, { gain: g, rate: r, delay: d }), organ = (n, g, d, sec) => { if (organT > 0) return; organT = sec + 3; P(n, g, 1, d); back(0.12, sec + d); };
  if (k === 'shot') { if (e.slap) { P('slap', 0.75 + e.power * 0.45, 1.08 - e.power * 0.14); if (e.power > 0.7) P('ooh', 0.5, 1, 0.14); } else P('snap', 0.7 + e.power * 0.5, 1.08 - e.power * 0.2); if (e.one) P('cheers', 0.45, 1.1, 0.1); }
  else if (k === 'pass' || k === 'gpass' || k === 'faceoff') P('stick', 0.75); else if (k === 'take') P('stick', e.pass ? 0.5 : 0.35, 1.25); else if (k === 'fake') P('skate', 1.2); else if (k === 'bank') P('bank', Math.min(1, e.v / 16)); else if (k === 'post') { P('post'); P('ooh', 0.9, 1, 0.08); }
  else if (k === 'check') { P(e.big ? 'crush' : 'thud', e.big ? 1 : 0.7); if (e.big) { P('thud', 0.9, 0.8); P('cheers', 0.4, 1, 0.12); } } else if (k === 'down') P('stop', 0.8, 1, 0.05); else if (k === 'boards') P('thud', 0.6, 0.85); else if (k === 'lunge') P('skate', 1.3); else if (k === 'shove') P('shove', 0.55); else if (k === 'punch') P('shove', 0.7); else if (k === 'won') P('thud', 0.8);
  else if (k === 'brawl') { P('crush'); P('cheers', 0.9, 1, 0.2); } else if (k === 'save') { P('thud', 0.7, 1.15); if (e.v > 18) P('ooh', 0.8, 1, 0.05); } else if (k === 'block' || k === 'clip') P('thud', 0.5, 1.3);
  else if (k === 'goal' || (k === 'shotover' && e.res === 'goal')) { back(0.05, 4.5); P('horn', 1, 1, 0.05); P('cheer', 1, 1, 0.15); } else if (k === 'shotover') P('ooh', 1); else if (k === 'whistle' || k === 'go') { back(0.2, 0.9); P('whistle'); if (k === 'whistle') organ(e.why === 'penalty' ? 'organ' : 'organup', 0.8, 0.9, 2.6); } else if (k === 'drop') P('stick', 0.8, 0.9); else if (k === 'horn') { back(0.1, 2); P('buzzer', 1.2); P('cheers', 0.7, 1, 0.3); } else if (k === 'break') organ('organ', 1, 0.8, 3); else if (k === 'period' || k === 'overtime' || k === 'shootout') organ('organup', 1, 0, 2.6); else if (k === 'switch') P('click', 0.25, 1.4);
}
/** after the replay of a goal the organ plays the team back to the middle */
export const encore = () => { if (organT <= 0) { organT = 6; back(0.12, 3); play('organ', { gain: 0.9 }); } };
/** blades on the ice: how fast the busiest skaters go */
export function blades(m, dt) { glide -= dt; if (glide > 0 || m.phase !== 'play') return; const s = m.s[Math.floor(Math.random() * 8)], v = Math.hypot(s.vx, s.vz); glide = 0.09 + Math.random() * 0.12; if (v > 3 && s.st !== 'box') snd.play('skate', { gain: Math.min(0.8, v / 13), rate: (0.9 + v * 0.02) * [1.12, 1, 0.86][s.type] }); }
export const probe = () => snd.probe();
/** for the checks: the level of the last moment at the very end of the chain, in dB */
export function meter() { if (!snd.meter) return -99; const b = new Float32Array(2048); snd.meter.getFloatTimeDomainData(b); let q = 0, pk = 0; for (const v of b) { q += v * v; pk = Math.max(pk, Math.abs(v)); } return [Math.round(10 * Math.log10(q / 2048 + 1e-10) * 10) / 10, +pk.toFixed(3)]; }
