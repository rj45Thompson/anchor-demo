// Recorded CC0 sounds (see ASSETS.md). Nothing plays until the first tap.
const FX = { bow: ['bombThrown', 0.18], cannon: ['cannonOwn', 0.22], hit: ['hitShip', 0.1], boom: ['bombBlast-1', 0.3], coin: ['itemBought', 0.3], tap: ['menuPick', 0.5], move: ['menuMove', 0.4], build: ['wallsPlaced-1', 0.6], sell: ['metalPlaced', 0.6], leak: ['wallBroken-1', 0.7], wave: ['ringClosed', 0.5], lose: ['gameOver', 0.6], win: ['musicVictory', 0.6] };
const GAP = { bow: 90, cannon: 140, hit: 120, boom: 160, coin: 140, leak: 250 };
let ctx = null, master = null, music = null, musicName = null, want = 'musicBuild';
const buf = {}, last = {};
export let muted = false;
try { muted = localStorage.getItem('ogtd-muted') === '1'; } catch {}
async function load(name) {
  if (name in buf) return buf[name];
  buf[name] = null;
  try {
    const r = await fetch(new URL(`../assets/sound/${name}.ogg`, import.meta.url));
    buf[name] = await ctx.decodeAudioData(await r.arrayBuffer());
  } catch { /* a browser without Ogg plays silently */ }
  return buf[name];
}
export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination);
  for (const k in FX) if (k !== 'win') load(FX[k][0]);
  const w = want; want = null; setMusic(w);
}
export function play(k) {
  if (!ctx || muted) return;
  const now = performance.now();
  if (GAP[k] && now - (last[k] || 0) < GAP[k]) return;
  last[k] = now;
  const [name, vol] = FX[k], b = buf[name];
  if (!b) { load(name); return; }
  const s = ctx.createBufferSource(), v = ctx.createGain();
  s.buffer = b; v.gain.value = vol; s.connect(v); v.connect(master); s.start();
}
export async function setMusic(name) {
  if (name === want && music) return;
  want = name;
  if (!ctx) return;
  if (music) { try { music.stop(); } catch {} music = null; }
  musicName = name;
  if (!name) return;
  const b = await load(name);
  if (!b || musicName !== name || music) return;
  music = ctx.createBufferSource();
  const v = ctx.createGain(); v.gain.value = 0.22;
  music.buffer = b; music.loop = true; music.connect(v); v.connect(master); music.start();
}
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 1;
  try { localStorage.setItem('ogtd-muted', muted ? '1' : '0'); } catch {}
  return muted;
}
