// Recorded sound and music (sfx/SOURCES.md), nothing synthesized. Starts on the first key or tap (browsers need one).
// A file that fails to load is silent and says so in the console; there is no made-up stand-in.
const NAMES = ['drop', 'boom', 'crate', 'item', 'kick', 'shield', 'die', 'win', 'stone', 'gong', 'fuse', 'blast', 'pickup', 'champion', 'round'];
const TAKES = { boom: 5, crate: 5, stone: 5, drop: 5, kick: 5, die: 5, fuse: 3, blast: 5, pickup: 3, item: 3, champion: 1, round: 1 };   // heard often: several recordings each, never the same one twice running
const lastTake = {};
export const probe = { loaded: {}, played: {} };
const VOL = { drop: 0.5, boom: 0.75, crate: 0.4, item: 0.55, kick: 0.5, shield: 0.6, die: 0.6, win: 0.7, stone: 0.5, gong: 0.8, fuse: 0.35, blast: 0.5, pickup: 0.45, champion: 0.7, round: 0.6 };
let ac = null, master = null, musicGain = null, musicOn = true, ducked = false;
const setMusic = () => { if (musicGain) musicGain.gain.value = musicOn ? (ducked ? 0.11 : 0.40) : 0; };
export const duck = (on) => { if (on !== ducked) { ducked = on; setMusic(); } };   // quieter while the game is paused
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else ac.resume(); });   // silent in a background tab
try { musicOn = localStorage.getItem('bakudan.music') !== 'off'; } catch { /* storage blocked: music starts on */ }
const bufs = {}, last = {};
let sfxOn = true;
try { sfxOn = localStorage.getItem('bakudan.sfx') !== 'off'; } catch { /* storage blocked: effects start on */ }
const AU = window.__auMute;   // 12-26: the shared sound switch (audio/mute.js) is the truth for Sounds; Music stays its own choice inside it
if (AU) { sfxOn = !AU.muted(); AU.on((m) => { sfxOn = !m; }); }
export const sfxLabel = () => (sfxOn ? 'Sounds: on' : 'Sounds: off');
export const toggleSfx = () => { sfxOn = !sfxOn; try { localStorage.setItem('bakudan.sfx', sfxOn ? 'on' : 'off'); } catch { /* storage blocked */ } if (AU && AU.muted() === sfxOn) AU.set(!sfxOn); };
const ext = new Audio().canPlayType('audio/ogg; codecs="opus"') && new Audio().canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3';
async function fetchSound(path) {
  const url = new URL(path, import.meta.url), r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return ac.decodeAudioData(await r.arrayBuffer());
}
async function load(name) {
  if (!TAKES[name]) return (bufs[name] = await fetchSound(`sfx/${name}.${ext}`));
  bufs[name] = await Promise.all(Array.from({ length: TAKES[name] }, (_, i) => fetchSound(`sfx/takes/${name}-${i + 1}.mp3`)));
  probe.loaded[name] = bufs[name].length; return bufs[name];
}
export function startAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  master = ac.createGain(); master.gain.value = 0.31;   // 12-25: effects -3 dB (play median was -23.4 vs house -25); music gain raised so the music stays where it was
  master.connect(ac.destination);
  musicGain = ac.createGain(); musicGain.gain.value = musicOn ? 0.40 : 0; musicGain.connect(master);
  for (const n of NAMES) load(n).catch((e) => console.error(e));
  load('music').then((b) => { const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.connect(musicGain); s.start(); }).catch((e) => console.error(e));
}
function play(name, level = 1) {
  let b = bufs[name]; if (!sfxOn || !ac || !b || ac.state !== 'running') return;
  const t = ac.currentTime; if (t - (last[name] ?? -1) < 0.06) return; last[name] = t;   // a chain of bombs is one bang, not six on top of each other
  if (Array.isArray(b)) { let i = Math.floor(Math.random() * (b.length - 1)); if (i >= (lastTake[name] ?? b.length - 1)) i++; lastTake[name] = i; (probe.played[name] ??= []).push(i); if (probe.played[name].length > 60) probe.played[name].shift(); b = b[i]; }
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = name === 'win' ? 1 : 0.94 + Math.random() * 0.12;
  g.gain.value = VOL[name] * level; s.connect(g); g.connect(master); s.start();
}
export const sfx = Object.fromEntries(NAMES.map((n) => [n, (level) => play(n, level)]));
export const musicLabel = () => (musicOn ? 'Music: on' : 'Music: off');
export const toggleMusic = () => { musicOn = !musicOn; try { localStorage.setItem('bakudan.music', musicOn ? 'on' : 'off'); } catch { /* storage blocked */ } setMusic(); return musicOn; };
