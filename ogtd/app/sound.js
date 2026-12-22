// Recorded CC0 sounds (see ASSETS.md). Nothing plays until the first tap.
const FX = { bow: ['bombThrown', 0.18], cannon: ['cannonOwn', 0.22], hit: ['hitShip', 0.1], boom: ['bombBlast-1', 0.3], coin: ['itemBought', 0.3], tap: ['menuPick', 0.5], move: ['menuMove', 0.4], build: ['wallsPlaced-1', 0.6], sell: ['metalPlaced', 0.6], leak: ['wallBroken-1', 0.7], wave: ['ringClosed', 0.5], lose: ['gameOver', 0.6], win: ['musicVictory', 0.6] };
const HEAT = { bow: 0.03, cannon: 0.05, hit: 0.015, boom: 0.06, leak: 0.25, wave: 0.4 };   // combat adds heat; heat fades, and the battle layer follows it
const DUCK = { boom: 0.35, leak: 0.6, lose: 0.8, wave: 0.3 };
const GAP = { bow: 90, cannon: 140, hit: 120, boom: 160, coin: 140, leak: 250 };
let ctx = null, master = null, mbus = null, layers = {}, heat = 0, music = null, musicName = null, want = 'musicBuild';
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
  master = ctx.createGain(); master.gain.value = muted ? 0 : 1;
  const lim = ctx.createDynamicsCompressor();                 // a limiter on the whole mix: no clipping when a wave piles on
  lim.threshold.value = -10; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.2;
  master.connect(lim); lim.connect(ctx.destination);
  mbus = ctx.createGain(); mbus.connect(master);                // the music bus: ducked under big hits
  setInterval(heatTick, 250);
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
  s.buffer = b; v.gain.value = vol * (0.9 + Math.random() * 0.2); s.playbackRate.value = 0.94 + Math.random() * 0.12;   // no two shots sound alike
  s.connect(v); v.connect(master); s.start();
  if (HEAT[k]) heat = Math.min(1.5, heat + HEAT[k]);
  if (DUCK[k]) duck(DUCK[k]);
}
const LV = 0.22;
/** Layered bed: the build loop and the battle loop run together from the first tap; the battle layer rises with heat. */
function heatTick() {
  heat = Math.max(0, heat - 0.06);
  if (!ctx || !layers.musicBattle) return;
  const x = Math.min(1, heat);
  const on = musicName === 'musicBattle';
  layers.musicBattle.gain.setTargetAtTime(on ? LV * (0.35 + 0.65 * x) : 0, ctx.currentTime, 0.6);
  layers.musicBuild.gain.setTargetAtTime(on ? LV * (0.55 - 0.3 * x) : musicName === 'musicBuild' ? LV : 0, ctx.currentTime, 0.8);
}
function duck(depth) {                                   // music dips under a big hit and swells back
  if (!mbus) return; const t = ctx.currentTime;
  mbus.gain.cancelScheduledValues(t); mbus.gain.setTargetAtTime(1 - depth, t, 0.02); mbus.gain.setTargetAtTime(1, t + 0.18, 0.35);
}
export async function setMusic(name) {
  want = name;
  if (!ctx) return;
  musicName = name;
  if (!name) { for (const k in layers) layers[k].gain.setTargetAtTime(0, ctx.currentTime, 0.2); return; }
  if (!music) {
    music = true;
    const bs = await Promise.all(['musicBuild', 'musicBattle'].map(load));
    if (!bs[0] || !bs[1]) { music = null; return; }
    const t = ctx.currentTime + 0.05;
    ['musicBuild', 'musicBattle'].forEach((n, i) => {
      const src = ctx.createBufferSource(), v = ctx.createGain(); v.gain.value = 0;
      src.buffer = bs[i]; src.loop = true; src.connect(v); v.connect(mbus); src.start(t); layers[n] = v;
    });
  }
  heatTick();
}
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 1;
  try { localStorage.setItem('ogtd-muted', muted ? '1' : '0'); } catch {}
  return muted;
}
