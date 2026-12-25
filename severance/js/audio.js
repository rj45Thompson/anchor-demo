// Every sound in the game is a professional recording, cut into takes (severance/sfx/, credits in sfx/CREDITS.md)
// and played by the shared runtime in audio/sound.js. This file only decides which event plays when.
import { Sound } from '../../audio/sound.js';

// its two hundred takes are not needed to press Play: main.js calls start() once the game can
class LaterSound extends Sound {
  load(manifest) { return new Promise((done) => { this._go = () => done(super.load(manifest)); }); }
  start() { this._go?.(); this._go = null; }
}
const snd = new LaterSound(new URL('../sfx/', import.meta.url), { unlock: false });
// the entrance moments (door, grip, dust, thud, breath, lights) and Type Z / the Blind One: audio/dontmove/, cut from the professional bank
// OFF for players until RJ has said which of them are good; a dev build can try them with ?dev&cues
const CUES = /[?&]dev\b/.test(location.search) && /[?&]cues\b/.test(location.search);
const scn = CUES ? new LaterSound(new URL('../../audio/dontmove/', import.meta.url), { unlock: false }) : null;
export function start() { snd.start(); scn?.start(); }
export function cue(name, m, opts = {}) { if (!enabled || !scn) return null; const h = scn.play(name, { at: m ? where(m) : null, ref: 3, ...opts }); if (h) lastSfx = Math.max(lastSfx, performance.now() + Math.max(0, h.duration - 0.6) * 1000); return h; }
let enabled = true, lastSfx = 0, mood = null, timer = null, nextBeat = 0, nextCreak = 0, fear = 0, duckUntil = 0;
let look = () => null;          // main.js hands over { camera, views, game } so sounds come from where things are
const nextVoice = new Map();
import { heartGap } from './heart.js';
const KINDS = ['flayed', 'bloated', 'hollow', 'gaunt'];
// the two that are not cut from anybody else: they have their own takes, and nobody borrows them
const OWN = ['cantor', 'warden', 'scuttler'];
const ROOM = { calm: 'room.calm', fight: 'room.fight', boss: 'room.fight' };

function where(m) {
  const v = m && look()?.views?.get(m.id);
  if (!v || !v.root) return null;
  const p = v.root.position;
  return [p.x, p.y + 1.4, p.z];
}
const kindOf = (m) => (m && (KINDS.includes(m.kind) || OWN.includes(m.kind)) ? m.kind : KINDS[(Math.random() * KINDS.length) | 0]);
function play(name, opts) {
  const h = snd.play(name, opts);
  // the microphone only keeps what it hears while the game is silent, so this counts to the end of the clip
  if (h) lastSfx = Math.max(lastSfx, performance.now() + Math.max(0, h.duration - 0.6) * 1000);
  return h;
}
const voice = (m, what, opts = {}) => play(kindOf(m) + '.' + what, { at: where(m), ref: 2.4, ...opts });

// what the game calls -> what plays. `a` is the monster, or for a cut the whole hurt/kill event.
const SFX = {
  cut(a) {
    const m = a && a.m, at = where(m);
    play('cut', { at, ref: 2.6 });
    play('hit', { at, ref: 2.6, delay: 0.03, gain: 0.75 });
    const off = (a && a.severed) || [];
    if (off.includes('head')) play('head', { at, ref: 2.8, delay: 0.05 });
    else if (off.length) play('sever', { at, ref: 2.6, delay: 0.06 });
    if (a && a.type === 'hurt') voice(m, 'hurt', { delay: 0.09 });
  },
  die(m) { voice(m, 'die', { delay: 0.06 }); },
  jump(m) { play('jump'); voice(m, 'jump', { delay: 0.04, ref: 5 }); },
  groan(m) { voice(m, 'lunge', { ref: 3.5 }); },
  turning(m) { voice(m, 'idle'); },
  wake(m) { voice(m, 'idle', { gain: 1.4 }); },
  sniff(m) { play('sniff', { at: where(m), ref: 2.5 }); },
  burst(m) { play('burst', { at: where(m), ref: 3 }); play('bite', { delay: 0.1, gain: 0.5 }); },
  thud() { play('drop'); },
};

export function sfx(name, a) {
  if (!enabled) return;
  if (SFX[name]) SFX[name](a); else play(name);
}

// seconds since the game last made a noise of its own (the microphone only keeps what it hears in these gaps)
export function quietFor() { return (performance.now() - lastSfx) / 1000; }

// a line in a horrible voice, where the browser can speak
export function speak(text) {
  if (!enabled || !window.speechSynthesis) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.pitch = 0.1; u.rate = 0.62; u.volume = 1;
    lastSfx = performance.now() + 3500;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch { /* no voice on this device; the laugh still plays */ }
}

// Under everything: room tone, a heart when it is bad, something settling in the building, and whatever is in
// the room with you making its own noises as it comes.
function tick() {
  const c = snd.ctx;
  if (!c || c.state !== 'running' || !enabled) return;
  const w = look(), now = c.currentTime;
  if (w && w.camera) snd.listen(w.camera);
  if (mood && now >= duckUntil) {
    if (now >= nextBeat && (mood !== 'calm' || fear > 0.45)) {
      snd.play('heart', { gain: mood === 'calm' ? 0.55 : 1 });
      let near = 0;
      if (w && w.game && !w.game.paused) for (const m of w.game.monsters) if (m.state === 'coming' && m.mode === 'fight' && m.u > near) near = m.u;
      nextBeat = now + heartGap(mood, fear, near);
    }
    if (now >= nextCreak) {
      if (nextCreak && w && w.camera) {
        const p = w.camera.position, ang = Math.random() * Math.PI * 2, d = 3 + Math.random() * 6;
        snd.play('creak', { at: [p.x + Math.cos(ang) * d, p.y + Math.random() * 1.5, p.z + Math.sin(ang) * d], ref: 3 });
      }
      nextCreak = now + 3.5 + Math.random() * 6;
    }
  }
  const g = w && w.game;
  if (!g || g.paused || w.state !== 'play') return;
  for (const m of g.monsters) {
    const coming = m.mode === 'fight' && m.state === 'coming', asleep = m.state === 'asleep' && g.enc && g.enc.look === 'asleep';
    if (!coming && !asleep) continue;
    const due = nextVoice.get(m.id);
    if (due === undefined) { nextVoice.set(m.id, now + 0.9 + Math.random() * 1.4); continue; }
    if (now < due) continue;
    if (coming) { voice(m, 'idle'); nextVoice.set(m.id, now + 2.2 + Math.random() * 2.4); }
    else { play('breath', { at: where(m), ref: 1.8, gain: 0.45 }); nextVoice.set(m.id, now + 4.5 + Math.random() * 2.5); }
  }
  if (nextVoice.size > 64) nextVoice.clear();
}

export function attach(fn) { look = fn; }
export function setMood(kind) {
  if (kind === mood && snd.want.room) return;
  mood = kind;
  snd.loop('room', ROOM[kind] || 'room.hush', { fade: kind === 'fight' ? 1.2 : 2.5 });
  if (!timer) timer = setInterval(tick, 90);
}

export function hush(seconds) {
  if (!snd.ctx) return;
  duckUntil = snd.ctx.currentTime + seconds;
  snd.duck('amb', 0.12, seconds);
}
export function setFear(v) { fear = v; }
export function unlock() { snd.unlock(); if (!timer) timer = setInterval(tick, 90); }
export function suspend(on) { snd.suspend(on); }
export function setEnabled(on) { enabled = on; snd.setEnabled(on); }
// for the tests: how loud the output is right now, what is loaded and what has played
export function probe() { return { ...snd.probe(), mood }; }
export { snd };
