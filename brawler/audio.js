// Suds & Thunder: recorded sound effects and music.
let ctx = null, master = null, sfxGain = null;
let song = null;
let muted = localStorage.getItem('suds.muted') === '1';

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { console.warn('Suds & Thunder: this browser has no Web Audio, the game is silent'); return; }
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination);
  sfxGain = ctx.createGain(); sfxGain.gain.value = 0.55; sfxGain.connect(master);
  load();
  play();
  setInterval(play, 500);
}
export function context() { return ctx; }
export function isMuted() { return muted; }
export function toggleMute() {
  muted = !muted; localStorage.setItem('suds.muted', muted ? '1' : '0');
  if (master) master.gain.value = muted ? 0 : 0.8;
  play();
  return muted;
}

// each effect is a recording from void-titan/sfx (Sonniss #GameAudioGDC cuts, credited on How to play): [file, takes, volume, speed]
const SFX = {
  hit: ['punch', 4, 0.9, 1], heavy: ['punch', 4, 1, 0.78], block: ['hit_phys', 4, 0.6, 1.15], swing: ['jump', 3, 0.35, 1.25], jump: ['jump', 3, 0.4, 1],
  coin: ['coin', 4, 0.5, 1], break: ['hit_earth', 3, 0.9, 1], thunk: ['hit_phys', 4, 0.6, 0.85], thud: ['land', 2, 0.7, 0.9], throw: ['jump', 3, 0.55, 0.8],
  grab: ['hit_phys', 4, 0.35, 0.95], pickup: ['coin', 4, 0.4, 1.3], ko: ['down', 1, 0.8, 1], slam: ['slam', 3, 0.9, 1], boss: ['roar', 3, 0.6, 1],
  buy: ['ui_confirm', 1, 0.5, 1], eat: ['ui_confirm', 1, 0.45, 1.2], rest: ['revive', 1, 0.55, 1], tired: ['defeat', 1, 0.3, 1.2], locked: ['ui_click', 3, 0.5, 0.6],
  land: ['land', 2, 0.4, 1.25], won: ['victory', 1, 0.7, 1], click: ['ui_click', 3, 0.35, 1],
  lowhp: ['lowhp', 1, 0.55, 1], windup: ['windup', 2, 0.75, 1], behind: ['roar', 3, 0.28, 1.6],   // made here (audio/tools/make_suds_cues.py)
};
const bank = {}, turn = {};
function load() {
  for (const [name, n] of Object.values(SFX)) for (let i = 1; i <= n; i++) {
    const f = `${name}_${i}`;
    if (f in bank) continue;
    bank[f] = null;
    fetch(new URL(`../void-titan/sfx/${f}.mp3`, import.meta.url))
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then((b) => ctx.decodeAudioData(b)).then((b) => { bank[f] = b; })
      .catch((err) => console.error(`Suds & Thunder: the sound ${f} could not load`, err));
  }
}
function fire(k) {
  const [name, n, vol, rate] = SFX[k], i = n > 1 ? (((turn[name] || 0) + 1 + Math.floor(Math.random() * (n - 1))) % n) : 0; turn[name] = i;   // never the same take twice running
  const buf = bank[`${name}_${i + 1}`];
  if (!buf) return;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buf; s.playbackRate.value = rate * (0.92 + Math.random() * 0.16); g.gain.value = vol;
  s.connect(g); g.connect(sfxGain); s.start();
}
// call every frame with the lowest living player's health share 0..1 and the frame time: a heartbeat under a quarter of health, faster the lower it gets
let lowT = 0;
export function lowHp(share, dt) {
  if (!ctx || ctx.state !== 'running') return;
  if (share > 0 && share < 0.25) { lowT -= dt; if (lowT <= 0) { lowT = 0.7 + share * 1.6; fire('lowhp'); } } else lowT = 0;
}
// a counter hit has its own sound: a short bright two-tone ping over the punch, made here (no file)
function counterPing() {
  const t = ctx.currentTime, g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); g.connect(sfxGain);
  for (const [f, d] of [[1320, 0], [1980, 0.035]]) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.connect(g); o.start(t + d); o.stop(t + 0.22); }
}
// THE ZONE sounds (audio/sudsslow, cut from the bank by the audio session; wired locally, not shipped until RJ has picked): slowmo_in, a heartbeat loop, stretch_hit and water_sheet on blows, snap_back at the end
const ZS = {slowmo_in: 2, heartbeat: 1, stretch_hit: 3, water_sheet: 2, snap_back: 2}, zbank = {}; let zloaded = false, beat = null;
function zload() {
  if (zloaded) return; zloaded = true;
  for (const [n, c] of Object.entries(ZS)) for (let i = 1; i <= c; i++) fetch(new URL(`../audio/sudsslow/${n}-${i}.mp3`, import.meta.url)).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((b) => { zbank[`${n}-${i}`] = b; }).catch(() => {});
}
function zplay(n, vol, loop = false) {
  const c = ZS[n], b = zbank[`${n}-${1 + Math.floor(Math.random() * c)}`]; if (!b) return null;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = loop; g.gain.value = vol; s.connect(g); g.connect(sfxGain); s.start(); s.__g = g; return s;
}
// doors and shop props (audio/sudsprops, cut from the bank by the audio session; RJ judges them in the game)
const PS = {shutter_up: [1, 0.6], heavy_door: [2, 0.75], game_over: [3, 0.8], boss_down: [3, 0.85], parry: [3, 0.65], round_end: [3, 0.6], brass_knuckles: [3, 0.8], chicken_squeak: [3, 0.5], whoopee: [2, 0.55], foam_flop: [2, 0.55], bandage: [2, 0.55], slurp: [2, 0.5], coin: [3, 0.5], shop_bell: [2, 0.5], cash_no: [2, 0.5]}, pbank = {}; let ploaded = false;
function pload() { if (ploaded) return; ploaded = true; for (const [n, [c]] of Object.entries(PS)) for (let i = 1; i <= c; i++) fetch(new URL(`../audio/sudsprops/${n}-${i}.mp3`, import.meta.url)).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((b) => { pbank[`${n}-${i}`] = b; }).catch(() => {}); }
export function prop(name, gain = 1) {
  if (!ctx || ctx.state !== 'running' || !PS[name]) return; pload();
  const [c, v] = PS[name], b = pbank[`${name}-${1 + Math.floor(Math.random() * c)}`]; if (!b) return;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = 0.97 + Math.random() * 0.06; g.gain.value = v * gain; s.connect(g); g.connect(sfxGain); s.start();
}
const ZONE_SOUND = /[?&]zonesound=1/.test(location.search);   // the bank sounds ship after RJ's word: ?zonesound=1 until then
function zoneSfx(events) {
  if (!ZONE_SOUND) return;
  zload();
  for (const e of events) {
    if (e.type === 'zone' && e.on) { zplay('slowmo_in', 0.8); if (beat) try { beat.stop(); } catch (x) {} beat = zplay('heartbeat', 0.55, true); sfxGain.gain.setTargetAtTime(0.3, ctx.currentTime, 0.05); }
    if (e.type === 'zone' && !e.on) { if (beat) { try { beat.stop(); } catch (x) {} beat = null; } zplay('snap_back', 0.85); sfxGain.gain.setTargetAtTime(0.55, ctx.currentTime, 0.1); }
    if (e.type === 'hit' && zoneOn) { zplay('stretch_hit', 0.8); if (Math.random() < 0.5) zplay('water_sheet', 0.5); }
  }
}
let zoneOn = false;
export function sfx(events) {
  if (!ctx || ctx.state !== 'running') return;
  for (const e of events) if (e.type === 'zone') zoneOn = e.on;
  zoneSfx(events);
  for (const e of events) if (e.type === 'hit' && e.counter) { counterPing(); break; }
  const done = new Set();
  for (const e of events) if (e.type === 'swing' && e.boss && e.wind >= 0.3) { fire('windup'); break; }   // a boss starts a big move: the growl climbs into the blow
  for (const e of events) if (SFX[e.type] && !done.has(e.type)) { done.add(e.type); fire(e.type === 'hit' && e.heavy ? 'heavy' : e.type); if (e.type === 'hit' && (e.heavy || e.amount > 12)) fire('thunk'); }   // a heavy blow is two sounds: the punch and the body behind it
}
// the weather on the painted streets: rain under everything (a loop cut from a Sonniss recording), thunder with the lightning
let rainSrc = null, rainGain = null, rainAsked = false, flashed = false;
export function weather(on, flash) {
  if (!ctx || ctx.state !== 'running') return;
  if (!rainAsked) {
    rainAsked = true;
    const get = (url) => fetch(new URL(url, import.meta.url)).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b));
    get('art/rain.wav').then((buf) => {
      rainGain = ctx.createGain(); rainGain.gain.value = 0; rainGain.connect(sfxGain);
      rainSrc = ctx.createBufferSource(); rainSrc.buffer = buf; rainSrc.loop = true; rainSrc.connect(rainGain); rainSrc.start();
    }).catch((err) => console.error('Suds & Thunder: the rain sound could not load', err));
    get('../void-titan/sfx/thunder_1.mp3').then((buf) => { bank.thunder_1 = buf; }).catch((err) => console.error('Suds & Thunder: the thunder could not load', err));
  }
  if (rainGain) rainGain.gain.setTargetAtTime(on ? 0.3 : 0, ctx.currentTime, 0.6);
  if (on && flash && !flashed && bank.thunder_1) {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = bank.thunder_1; s.playbackRate.value = 0.85 + Math.random() * 0.2; g.gain.value = 0.55;
    s.connect(g); g.connect(sfxGain); s.start(ctx.currentTime + 0.35);
  }
  flashed = flash;
}
export function click() { if (ctx && ctx.state === 'running') fire('click'); }

// ---- music: one recording per place, from jukebox/songs/music (CC0, and one CC BY track; credited on How to play), streamed once its place is reached ----
const DIR = new URL('../jukebox/songs/music/', import.meta.url);
const SONGS = {
  title: 'rock4_0.mp3', spin: 'classic-fuzz-rock.mp3', yards: '04_-_artificial_devil.mp3', market: '02_-_poison_the_sultan_with_saltpeter.mp3',
  ledger: 'steel_commander_0.mp3', tower: '03_-_hammer_of_the_berserker.mp3', boss: 'megasong.mp3',
};
let el = null, starting = false;
function play() {
  if (!el || !ctx || muted || document.hidden) { el?.pause(); return; }
  if (!el.paused || starting) return;
  starting = true;
  const e = el;
  e.play().catch((err) => { if (err.name !== 'AbortError' && err.name !== 'NotAllowedError') console.error('Suds & Thunder: the music could not play', err); })
    .finally(() => { if (e === el) starting = false; });
}
export function music(name) {
  if (name === song) return;
  song = name; el?.pause(); starting = false;
  el = new Audio(new URL(SONGS[name], DIR)); el.loop = true; el.volume = 0.22;
  play();
}
document.addEventListener('visibilitychange', play);
