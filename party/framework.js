// Party framework: 4 seats, countdown, 3 s instruction card, timer, scoring, podium, bots, restart, tokens hook, phones as pads.
// A minigame module = { id, name, rule, controls, secs, make(seed,n) -> core }.  core (headless, deterministic):
//   core.step(dt, inputs)   inputs[i] = { a:bool(just pressed), h:bool(held), x:-1..1, y:-1..1 }  (bots write the same shape via core.bot(i,rng,t))
//   core.score[i] (number), core.done (bool), core.state (plain data for render), core.bot(i,t,rng)
import { PHONEPAD_RELAY } from '../gameui/relay-url.js';
import { Sound } from '../audio/sound.js';
let arcadeCue = () => {}; let audioP = null; export const loadAudio = () => (audioP = audioP || import('../audio/arcade/api.js').then((m) => { arcadeCue = m.cue; }).catch(() => {}));   // the recorded sounds (about 0.7 MB) come after the menu is usable
const CUE = { combo: 'streak', tick: 'ui', go: 'gold', hit: 'thump', good: 'pop', bad: 'wrong', pop: 'pop', win: 'win', end: 'cheer', whoosh: 'swish', clunk: 'thump', coin: 'pop', gold: 'gold' };   // recorded sounds for the named events; step stays the little synth blip
export function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
export const SEATS = 4;
export const COLORS = ['#ff5a3c', '#2f9bff', '#ffd23a', '#3ddc84'];
export const NAMES = ['RED', 'BLUE', 'GOLD', 'LIME'];

// pure: placements from scores (ties share a rank), points 4/3/2/1 by rank
export function rank(scores) {
  const o = scores.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  const place = []; o.forEach(([s, i], k) => { place[i] = k && s === o[k - 1][0] ? place[o[k - 1][1]] : k; });
  return place;
}
export const pointsFor = (place) => place.map((p) => 4 - p);

// Match: a series of rounds with totals; champion = most points, tie -> most raw score.
export class Match {
  constructor(list, rounds) { this.list = list; this.rounds = rounds; this.i = 0; this.total = [0, 0, 0, 0]; this.raw = [0, 0, 0, 0]; this.history = []; this.kid = [0, 0, 0, 0]; }
  get current() { return this.list[this.i]; }
  get finished() { return this.i >= this.rounds; }
  record(scores, played) {   // played: which seats took part (default all); the others get 0 points and are not ranked
    const on = (k) => !played || played[k], pl = rank(scores.map((v, k) => (on(k) ? v : -Infinity))), pts = pointsFor(pl).map((p, k) => (!on(k) ? 0 : this.kid[k] ? Math.max(p, 2) : p));   // a kid never ends a round with less than 2 points
    pts.forEach((p, k) => { this.total[k] += p; if (on(k)) this.raw[k] += scores[k]; });
    this.history.push({ id: this.current.id, scores: scores.slice(), pts }); this.i++; return pts;
  }
  champion() { const b = Math.max(...this.total); const c = [0, 1, 2, 3].filter((k) => this.total[k] === b); return c.sort((x, y) => this.raw[y] - this.raw[x])[0]; }
}
// pick n distinct games (repeat only if the list is short), seeded
export function pickRandom(all, n, seed) { const r = rng(seed), a = all.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } const out = []; for (let i = 0; i < n; i++) out.push(a[i % a.length]); return out; }

// An evening without repeats: n rounds that continue `hist` (ids of the rounds already played, newest last). No game twice within `gap` rounds, no two luck games in a row; never the beach (a game without a place of its own) twice in a row, and in an evening of 5 at least 3 places; returns the picked modules (hist is NOT changed).
export function nightPick(all, hist, n, seed, luck = new Set(), gap = 8) { const r = rng(seed * 17 + 3), seq = hist.slice(), out = []; const g = Math.min(gap, all.length - 1), own = new Set(all.filter((m) => m.place).map((m) => m.id)), most = own.size ? Math.floor(n * .4) : n; let beach = 0;
  for (let k = 0; k < n; k++) { const recent = seq.slice(-g), prev = seq[seq.length - 1], sea = (m) => !own.size || own.has(m.id) || (beach < most && (prev === undefined || own.has(prev))); let pool = all.filter((m) => !recent.includes(m.id) && sea(m) && !(luck.has(m.id) && luck.has(prev))); if (!pool.length) pool = all.filter((m) => !seq.slice(-Math.min(g, 5)).includes(m.id) && sea(m)); if (!pool.length) pool = all.filter((m) => m.id !== prev); const m = pool[Math.floor(r() * pool.length)]; out.push(m); seq.push(m.id); if (!own.has(m.id)) beach++; } return out; }

// Headless runner used by tests and bots-only play: runs a core to its end.
// bot skill level per seat for one round: a seeded shuffle of 0 (best) .. 3 (weakest), so no seat is always the strong or the weak bot
export function skillPerm(seed) { const r = rng(seed * 31 + 5), a = [0, 1, 2, 3]; for (let i = 3; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// bots react late: what a bot decides is carried out after a short delay (0.06 s for the best level, 0.24 s for the weakest), like a person's reaction time
export function lagBots(core) { const raw = core.bot; if (!raw || core._lag) return core; core._lag = 1; const q = [[], [], [], []]; core.bot = (i, t, r) => { const o = raw(i, t, r), lag = (core.lagBase ?? .06) + (core.sk ? core.sk[i] : i) * .015; q[i].push([t, o]); const out = {}; while (q[i].length && q[i][0][0] <= t - lag) { const x = q[i].shift()[1]; for (const k in x) { if (k === 'a' || k === 'h' || k === 'n') out[k] = out[k] || x[k]; else if (x[k] || out[k] === undefined) out[k] = x[k]; } } return out; }; return core; }
export function simulate(mod, { seed = 1, humans = 0, dt = 1 / 30, maxT = 90 } = {}) {
  const r = rng(seed + 7), core = mod.make(seed, SEATS); core.sk = skillPerm(seed); if (mod.lag) { core.lagBase = mod.lag; lagBots(core); } let t = 0;
  const inp = [0, 1, 2, 3].map(() => ({ a: false, h: false, x: 0, y: 0 }));
  while (!core.done && t < maxT) { for (let i = 0; i < SEATS; i++) Object.assign(inp[i], { a: false, h: false, x: 0, y: 0, cell: -1 }, i < humans ? {} : core.bot(i, t, r)); core.step(dt, inp); t += dt; }
  return { scores: core.score.slice(), t, done: core.done, core };
}

// ---- sound: small synth (own, original; replaced by clips when the sound session delivers them) ----
export class Sfx {
  constructor() { this.ctx = null; this.on = true; addEventListener('pointerdown', () => this.unlock(), { capture: true, passive: true }); addEventListener('keydown', () => this.unlock(), { capture: true }); }
  unlock() { if (!this.ctx) { const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (AC) this.ctx = new AC(); } if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
  bus() { if (!this.mb) { const c = this.ctx; this.mb = c.createGain(); this.mb.gain.value = this.bedK || 1; this.mb.connect(c.destination); } return this.mb; }
  duck() { if (!this.mb) return; const g = this.mb.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(.3, t + .02); g.linearRampToValueAtTime(this.bedK || 1, t + .35); }
  // layered music bed: tempo and layers rise with p (0..1 = round progress)
  // the beach pack (audio/party): whistle on GO, cheer at the end, a small cheer for a double point, waves under the match
  get bp() { if (this._bp === undefined) { try { this._bp = new Sound(new URL('../audio/party/', import.meta.url).href); } catch { this._bp = null; } } return this._bp; }
  beach(n) { const b = this.bp; if (b && this.on && !Sound.muted()) { try { b.play(n, cleanSound({ gain: this.peakK || 1 }, n)); } catch { /* sound is optional */ } } }
  // per game loudness: bed = music-bed level (1.5 = +3.5 dB), peak = every recorded cue and cheer (.89 = -1 dB)
  mix(mod) { this.bedK = (mod && mod.bed) || 1; this.peakK = (mod && mod.peak) || 1; if (this.mb && this.ctx) this.mb.gain.setTargetAtTime(this.bedK, this.ctx.currentTime, .05); }
  musicStart() { this.mus = { next: 0, step: 0 }; const b = this.bp; if (b && this.on && !Sound.muted()) try { b.loop('waves', 'waves'); } catch { /* optional */ } }
  musicStop() { this.mus = null; const b = this.bp; if (b) try { b.loop('waves', null); } catch { /* optional */ } }
  musicTick(p) { const m = this.mus; if (!m || !this.on || !this.ctx) return; const c = this.ctx, B = this.bus(); if (!m.next || m.next < c.currentTime - .3) m.next = c.currentTime + .05;
    const bpm = 108 + 44 * p, sl = 60 / bpm / 2, root = [110, 110, 146.8, 123.5][(m.step >> 4) & 3];
    while (m.next < c.currentTime + .25) { const s = m.step & 15, at = m.next - c.currentTime, T = (f, d, ty, v, sl2 = 0) => this.tone(f, d, ty, v, sl2, at, B);
      if (s % 4 === 0) T(120, .12, 'sine', .22, -90);
      if (s % 2 === 0) T(root * (s % 8 === 6 ? 1.5 : 1), sl * 1.6, 'triangle', .11);
      if (p > .3 && s % 2 === 1) T(5000, .03, 'square', .018);
      if (p > .55 && s % 4 === 2) T(root * 4 * [1, 1.25, 1.5, 2][(s >> 2) & 3], sl, 'square', .03);
      if (p > .8) T(root * 8 * [1, 1.5][s & 1], sl * .6, 'square', .02);
      m.next += sl; m.step++; } }
  tone(f, d = 0.12, type = 'square', v = 0.08, slide = 0, at = 0, dest = null) {
    if (![f, d, v, slide, at].every(Number.isFinite)) { cleanSound({ f, d, v, slide, at }, 'tone'); f = Number.isFinite(f) ? f : 440; d = Number.isFinite(d) ? d : .1; v = Number.isFinite(v) ? v : .05; slide = Number.isFinite(slide) ? slide : 0; at = Number.isFinite(at) ? at : 0; }
    if (!this.on || !this.ctx || Sound.muted()) return; const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(dest || c.destination); o.start(t); o.stop(t + d + 0.02);
  }
  play(n, o = {}) {
    if (n === 'go') this.beach('whistle'); else if (n === 'end' || n === 'win') this.beach('cheer'); else if (n === 'pop' && (this._cs || 0) < (this.ctx ? this.ctx.currentTime : 0)) { this.beach('cheerS'); this._cs = (this.ctx ? this.ctx.currentTime : 0) + 1.2; }
    if (n === 'step') { this.beach('step'); return; }
    if (CUE[n]) { if (!this.on || Sound.muted()) return; if (n !== 'tick' && n !== 'go') this.duck(); arcadeCue(CUE[n], cleanSound(Object.assign({}, n === 'coin' ? { rate: 1.4 } : o, { gain: (o.gain || 1) * (this.peakK || 1) }), n)); return; }
    const J = 1 + (Math.random() - .5) * .08, T = (f, ...a) => this.tone(f * J, ...a); if (n !== 'tick' && n !== 'go') this.duck();
    ({ combo: () => [0, 4, 7, 12].forEach((s, i) => T(523 * 2 ** (s / 12), .1, 'square', .07, 0, i * .05)), tick: () => T(660, .06, 'square', .06), go: () => { T(523, .1); T(784, .25, 'square', .09, 0, .1); }, hit: () => T(300, .1, 'triangle', .1, -150), good: () => { T(660, .07); T(990, .1, 'square', .07, 0, .07); },
      bad: () => T(200, .25, 'sawtooth', .08, -120), pop: () => T(880, .08, 'sine', .1, 200), win: () => [523, 659, 784, 1046].forEach((f, i) => T(f, .2, 'square', .08, 0, i * .12)), end: () => T(440, .3, 'triangle', .1, -200), step: () => T(180, .04, 'triangle', .05), coin: () => { T(1318, .05, 'square', .06); T(1760, .12, 'sine', .09, 0, .05); }, gold: () => [784, 988, 1318, 1568].forEach((q, i) => T(q, .1, 'triangle', .09, 0, i * .05)), clunk: () => { T(110, .2, 'sawtooth', .1, -50); T(70, .25, 'square', .08, 0, .04); }, whoosh: () => T(500, .18, 'sine', .05, -380) }[n] || (() => {}))();
  }
}

// ---- phones as pads: the same PhonePad relay the other games use; each phone is an ordinary standard-layout gamepad ----
export const RELAY = PHONEPAD_RELAY;
export async function startPhones(labels, fam) { if (fam) { fam.attach(window); fam.useButtons('padlite', labels); return fam.pads; }   // inside the family page: its room, not a second one
  const { PhonePad } = await import(RELAY + '/phonepad-host.js'); return PhonePad.start({ relay: RELAY, layout: 'pad', seats: SEATS, labels }); }

// Sound guard: a non-finite number (a pitch, volume or time that came out NaN/Infinity) must never reach an AudioParam; it is dropped (the default is used) and warned about ONCE when the page runs with ?test=1.
let _warned = false; export function cleanSound(o, what = 'cue') { if (!o || typeof o !== 'object') return o; const r = {}; for (const k of Object.keys(o)) { const x = o[k]; if (typeof x === 'number' && !isFinite(x)) { if (!_warned && /[?&]test=1/.test(globalThis.location ? location.search : '')) { _warned = true; console.warn('party sound: non-finite ' + k + ' in ' + what + ' dropped'); } continue; } r[k] = x; } return r; }
// Latch: counts presses between frames, consumed once per frame, so a quick tap (or several) between two slow frames is never lost.
export class Latch { constructor() { this.n = [0, 0, 0, 0]; } press(i) { this.n[i]++; } take(i) { const v = this.n[i]; this.n[i] = 0; return v; } }
// Input hub: keyboard (P1 arrows/space, P2 WASD/F, P3 IJKL/H, P4 numpad), touch pad on this screen for seat 0, gamepads (phones).
export class Pads {
  constructor() { this.s = [0, 1, 2, 3].map(() => ({ a: false, h: false, x: 0, y: 0, _p: false })); this.keys = new Set(); this.humans = 1; this.seatsLive = new Set([0]);
    this.L = new Latch(); const ACT = ['Space', 'KeyF', 'KeyH', 'Numpad0']; addEventListener('keydown', (e) => { const li = ACT.indexOf(e.code); if (li >= 0 && !this.keys.has(e.code)) this.L.press(li); this.keys.add(e.code); if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); }); addEventListener('keyup', (e) => this.keys.delete(e.code)); }
  poll() { const gps = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [], now = performance.now(); this.seen = this.seen || {}; for (const g of gps) if (g.seat !== undefined && g.seat >= 0 && g.seat < 4) { this.seatsLive.add(g.seat); this.seen[g.seat] = now; (this.everPhone = this.everPhone || new Set()).add(g.seat); }
    for (const s of [...this.seatsLive]) if (s !== 0 && this.seen[s] !== undefined && now - this.seen[s] > 30000) { this.seatsLive.delete(s); delete this.seen[s]; }   // a phone gone for 30 s gives its seat back to a CPU
    return this.seatsLive; }   // who is connected right now, in any screen (read() only runs during play)
  read() {
    const K = (c) => this.keys.has(c), maps = [['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'], ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF'], ['KeyJ', 'KeyL', 'KeyI', 'KeyK', 'KeyH'], ['Numpad4', 'Numpad6', 'Numpad8', 'Numpad5', 'Numpad0']];
    const gps = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    for (let i = 0; i < 4; i++) {
      const m = maps[i], s = this.s[i]; s.cell = -1; let x = (K(m[1]) ? 1 : 0) - (K(m[0]) ? 1 : 0), y = (K(m[3]) ? 1 : 0) - (K(m[2]) ? 1 : 0), h = K(m[4]);
      const gp = gps.find((g) => g.seat === i || (g.seat === undefined && g.index === i && false));
      if (gp) { this.seatsLive.add(i); (this.everPhone = this.everPhone || new Set()).add(i); this.seen = this.seen || {}; this.seen[i] = performance.now(); const b = (n) => !!(gp.buttons[n] && gp.buttons[n].pressed); x = x || (b(15) ? 1 : 0) - (b(14) ? 1 : 0) || (Math.abs(gp.axes[0]) > .2 ? gp.axes[0] : 0); y = y || (b(13) ? 1 : 0) - (b(12) ? 1 : 0) || (Math.abs(gp.axes[1]) > .2 ? gp.axes[1] : 0); h = h || b(0) || b(1); }
      s.tx = gp ? (Math.abs(gp.axes[2]) > .04 ? gp.axes[2] : 0) : 0; s.ty = gp ? (Math.abs(gp.axes[3]) > .04 ? gp.axes[3] : 0) : 0; s.shake = !!(gp && gp.buttons[16] && gp.buttons[16].pressed);
      if (this.touch && i === 0) { x = x || this.touch.x; y = y || this.touch.y; h = h || this.touch.h; }
      const ln = this.L.take(i), edge = h && !s._p ? 1 : 0, nn = Math.max(ln, edge); s.n = nn; s.a = nn > 0; s._p = h; s.h = h || nn > 0; s.x = x; s.y = y;
    }
    return this.s;
  }
}

// Kid mode for the computer players of ANY game: each kid-mode bot is "dazed" (does nothing) in a share of short windows, so it reacts less often.
// core.kidCpu[i] = 1 marks a kid-mode computer player, core.kidStall = share of dazed windows (tuned per game in skill_tune.mjs; games with their own kid handling set 0).
export function kidify(core) { if (!core.kidCpu || !core.kidCpu.some((k) => k) || core._kidified) return core; core._kidified = true; const b0 = core.bot, p = core.kidStall ?? .45, st = [{}, {}, {}, {}];
  core.bot = (i, t, r) => { if (core.kidCpu[i] && p > 0) { const q = st[i]; if (q.until === undefined || t >= q.until) { q.until = t + .3; q.dazed = (((Math.floor(t * 3.3) * 2654435761 + i * 40503 + (core.n || 0) * 977) >>> 0) % 1000) / 1000 < p; } if (q.dazed) return {}; } return b0(i, t, r); };
  return core; }

// the rate of a rising-pitch cue comes from a NUMBER in the event (combo count); other games put an object there (Coin Rain's item), which gave a NaN pitch and ~50 page errors a round
export const cueRate = (e) => (typeof e[2] === 'number' && isFinite(e[2]) && e[2] > 0 ? { rate: 1 + 0.07 * (e[2] - 1) } : undefined);
