// Recorded CC0 sounds (see ASSETS.md). Nothing plays until the first tap.
const FX = { bow: ['bombThrown', 0.18], cannon: ['cannonOwn', 0.22], hit: ['hitShip', 0.1], boom: ['bombBlast-1', 0.3], coin: ['itemBought', 0.3], tap: ['menuPick', 0.5], move: ['menuMove', 0.4], build: ['wallsPlaced-1', 0.6], sell: ['metalPlaced', 0.6], leak: ['wallBroken-1', 0.95], wave: ['ringClosed', 0.5], lose: ['gameOver', 0.6], win: ['musicVictory', 0.6] };
const HEAT = { bow: 0.03, cannon: 0.05, hit: 0.015, boom: 0.06, leak: 0.25, wave: 0.4 };   // combat adds heat; heat fades, and the battle layer follows it
const DUCK = { boom: 0.35, leak: 0.6, lose: 0.8, wave: 0.3 };
const GAP = { bow: 90, cannon: 140, hit: 120, boom: 160, coin: 140, leak: 250 };
let ctx = null, master = null, mbus = null, layers = {}, heat = 0, music = null, musicName = null, want = 'musicBuild';
const buf = {}, last = {}, lastVar = {};
let danger = 0, nextBeat = 0, beatTimer = null, lastCount = 0, thump = null;
const VAR = { bow: 3, cannon: 3, hit: 3, boom: 3 };   // 3 extra versions of the frequent shots (sfx/<k>v-1..3.mp3, audio/tools/make_ogtd_variants.py); never the same version twice running
export const soundLog = [];   // the last sounds that really started, for tests: [name, ms]
const logged = (n) => { soundLog.push([n, Math.round(performance.now())]); if (soundLog.length > 60) soundLog.shift(); };
export let muted = false;
try { muted = localStorage.getItem('ogtd-muted') === '1'; } catch {}
if (globalThis.__auMute) muted = globalThis.__auMute.muted();   // 12-25: the shared switch is the truth (audio/mute.js); the game's own M / Sound row still toggles it
const loading = {};
function load(name) { return loading[name] ||= fetchSound(name); }      // one download per sound, everybody waits for the same one
async function fetchSound(name) {
  const url = name.startsWith('sfx/') ? new URL(`../${name}.mp3`, import.meta.url) : new URL(`../assets/sound/${name}.ogg`, import.meta.url);
  for (let n = 0; n < 3; n++) {                                         // the host now and then refuses one file: try again after 1 s and 3 s
    if (n) await new Promise((ok) => setTimeout(ok, n * 2000 - 1000));
    let data;
    try { const r = await fetch(url); if (!r.ok) continue; data = await r.arrayBuffer(); } catch { continue; }
    try { buf[name] = await ctx.decodeAudioData(data); } catch { /* a browser without Ogg plays silently, no second download */ }
    break;
  }
  return buf[name] || null;
}
export const audioState = () => ({ state: ctx ? ctx.state : 'none', muted, gain: master ? master.gain.value : null });   // for tests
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
  for (const k in SETS) for (let i = 1; i <= SETS[k]; i++) load(`sfx/${k}-${i}`);
  for (const k in VAR) for (let i = 1; i <= VAR[k]; i++) load(`sfx/${k}v-${i}`);
  const w = want; want = null; setMusic(w);
}
// Monster sounds: pro recordings cut by audio/tools/make_sfx.py (ogtd/sfx/). Each set has a few takes; one is picked at random.
const SETS = { pop: 3, squish: 2, coin: 6, roar: 2, squeak: 2, banner: 1, mend: 1, unshield: 1, dive: 1, surface: 1, bossfall: 1 };
const SET_VOL = { pop: 0.5, squish: 0.55, coin: 0.5, roar: 0.8, squeak: 0.35, banner: 0.6, mend: 0.3, unshield: 0.5, dive: 0.35, surface: 0.35, bossfall: 0.9 };
const SET_GAP = { pop: 55, squish: 80, coin: 70, mend: 1500, dive: 160, surface: 160, unshield: 120, squeak: 150 };
export function playSet(set, mul = 1) {
  if (!ctx || muted || !SETS[set]) return;
  const now = performance.now();
  if (SET_GAP[set] && now - (last['s:' + set] || 0) < SET_GAP[set]) return;
  last['s:' + set] = now;
  const name = `sfx/${set}-${1 + Math.floor(Math.random() * SETS[set])}`, b = buf[name];
  if (!b) { load(name); return; }
  const s = ctx.createBufferSource(), v = ctx.createGain();
  s.buffer = b; v.gain.value = Math.min(1, SET_VOL[set] * mul) * (0.9 + Math.random() * 0.2); s.playbackRate.value = 0.96 + Math.random() * 0.1;
  s.connect(v); v.connect(master); s.start(); logged(set);
  if (set === 'bossfall') duck(0.4);
}
// What the rules report about the new monsters, as sound. Called by the view for every event.
export function react(ev) {
  switch (ev.e) {
    case 'die': playSet(ev.rank === 'boss' ? 'bossfall' : ev.type === 'splitter' || ev.type === 'mini' ? 'squish' : 'pop'); if (ev.type === 'runner' || ev.type === 'flyer') playSet('squeak'); break;
    case 'bigspawn': if (ev.rank === 'boss') playSet('roar'); break;
    case 'wave': playSet('banner'); break;
    case 'bossBounty': for (let i = 0; i < 4; i++) setTimeout(() => playSet('coin', 1.3), 250 + i * 90); break;      // a boss paid her bounty: the bank's coin sounds (no synthesised sound)
    case 'thiefSpawn': playSet('squeak', 2.4); setTimeout(() => playSet('coin', 1.2), 130); break;        // he is on the road: a squeal and a coin from the bank
    case 'built': playSet('banner', 0.9); if (ev.tier >= 3) setTimeout(() => playSet('unshield', 1), 120); break;      // a tower is finished or upgraded: the bank's chime, with a glass ring on level 3 and up
    case 'mend': playSet('mend'); break;
    case 'unshield': playSet('unshield'); break;
    case 'dive': playSet('dive'); break;
    case 'surface': playSet('surface'); break;
  }
}
/** An enemy got through (sim event 'leak'): the wall breaks, the creep squeals (a boss or elite roars, a big leak adds the heavy fall), and the music ducks. Bank sounds only. */
export function coinBurst() { for (let i = 0; i < 4; i++) setTimeout(() => playSet('coin', 1.4), i * 80); }       // the thief is caught: bank coin sounds
export function leak(ev) {
  play('leak');
  if (ev && ev.type === 'thief') { playSet('squeak', 2.6); setTimeout(() => playSet('coin', 1.2), 140); return; }          // he got away with the gold
  const big = ev && ev.cost > 1;
  playSet(big ? 'roar' : 'squeak', big ? 1.1 : 2.6);
  if (ev && ev.cost > 2) playSet('bossfall', 0.8);
}
export function play(k) {
  if (k === 'coin') { playSet('coin'); return; }
  if (!ctx || muted) return;
  const now = performance.now();
  if (GAP[k] && now - (last[k] || 0) < GAP[k]) return;
  last[k] = now;
  const [base, vol] = FX[k]; let name = base;
  if (VAR[k]) { let i; do i = Math.floor(Math.random() * (VAR[k] + 1)); while (i === lastVar[k]); lastVar[k] = i; if (i && buf[`sfx/${k}v-${i}`]) name = `sfx/${k}v-${i}`; }
  const b = buf[name];
  if (!b) { const p = load(name), t0 = performance.now(); if (k === 'win') p.then((x) => { if (x && performance.now() - t0 < 2500) { last[k] = 0; play(k); } }); return; }      // the victory sound is loaded when it is needed: play it as soon as it is there
  const s = ctx.createBufferSource(), v = ctx.createGain();
  s.buffer = b; v.gain.value = vol * (0.9 + Math.random() * 0.2); s.playbackRate.value = 0.94 + Math.random() * 0.12;   // no two shots sound alike
  s.connect(v); v.connect(master); s.start(); logged(k);
  if (HEAT[k]) heat = Math.min(1.5, heat + HEAT[k]);
  if (DUCK[k]) duck(DUCK[k]);
}
const LV = 0.22;
/** Layered bed: the build loop and the battle loop run together from the first tap; the battle layer rises with heat. */
function heatTick() {
  heat = Math.max(0, heat - 0.06);
  if (!ctx || !layers.musicBattle) return;
  const x = Math.max(Math.min(1, heat), danger ? 0.85 : 0);   // a last-lives moment keeps the battle layer up even in a lull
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
  if (!name) { danger = 0; for (const k in layers) layers[k].gain.setTargetAtTime(0, ctx.currentTime, 0.2); return; }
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
  if (globalThis.__auMute) { globalThis.__auMute.set(!muted); muted = globalThis.__auMute.muted(); if (master) master.gain.value = muted ? 0 : 1; return muted; }
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 1;
  try { localStorage.setItem('ogtd-muted', muted ? '1' : '0'); } catch {}
  return muted;
}

// ---- warnings that come before the danger is seen (S09) and music that tightens at the end (S08) ----
function thumpBuf() {   // own synthesis: a low double heartbeat (lub-dub)
  if (thump) return thump;
  const sr = ctx.sampleRate, n = Math.floor(sr * 0.5), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) { const t = i / sr; d[i] = (Math.sin(2 * Math.PI * 52 * t) * Math.exp(-t * 14) + (t > 0.22 ? 0.6 * Math.sin(2 * Math.PI * 46 * (t - 0.22)) * Math.exp(-(t - 0.22) * 16) : 0)) * 0.9; }
  return (thump = b);
}
function beatLoop() {   // faster as the lives run out
  if (!ctx || muted || !danger) return;
  const now = ctx.currentTime; if (now < nextBeat) return;
  const s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = thumpBuf(); v.gain.value = 0.35 + 0.25 * danger;
  s.connect(v); v.connect(master); s.start(now); nextBeat = now + 1.25 - 0.55 * danger;
}
/** Call whenever the HUD changes: phase ('break' = build time), seconds left on the build timer, lives and starting lives. */
export function warn(phase, timer, lives, startLives) {
  if (!ctx || muted) return;
  const r = startLives > 0 ? lives / startLives : 1, fighting = phase === 'wave' || phase === 'versus';
  danger = fighting && r <= 0.3 ? Math.min(1, (0.3 - r) / 0.2) : 0;   // from 30% of the lives left; full at 10%
  if (danger && !beatTimer) beatTimer = setInterval(beatLoop, 120); else if (!danger && beatTimer) { clearInterval(beatTimer); beatTimer = null; }
  const c = phase === 'break' ? Math.ceil(timer) : 0;   // the next wave is coming: three soft rising ticks, heard before the creatures are seen
  if (c >= 1 && c <= 3 && c !== lastCount) {
    const b = buf[FX.move[0]];
    if (b) { const s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = b; s.playbackRate.value = 0.8 + 0.2 * (4 - c); v.gain.value = 0.45; s.connect(v); v.connect(master); s.start(); }
  }
  lastCount = c;
}
/** A boss is 4 s away (sim event 'bossWarn'): a low horn that swells and sinks, a rising hiss and two heavy knocks, so the player hears it before it is seen. Own synthesis; pitch differs per boss. */
const BOSS_HZ = { bossBrute: 49, bossQueen: 62, bossWyrm: 44, bossWarlord: 55, bossTitan: 41 };
export function bossWarn(ev) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + 0.02, f = BOSS_HZ[ev && ev.boss] || 50, d = Math.max(2.5, Math.min(4, (ev && ev.in) || 4));
  const g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(220, t); lp.frequency.linearRampToValueAtTime(900, t + d * 0.8);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + d * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + d);
  for (const k of [1, 1.005, 1.5]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * k, t); o.frequency.linearRampToValueAtTime(f * k * 0.92, t + d); o.connect(lp); o.start(t); o.stop(t + d + 0.1); }
  lp.connect(g); g.connect(master);
  const n = ctx.createBuffer(1, Math.floor(ctx.sampleRate * d), ctx.sampleRate), x = n.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
  const hs = ctx.createBufferSource(), hf = ctx.createBiquadFilter(), hg = ctx.createGain(); hs.buffer = n; hf.type = 'bandpass'; hf.frequency.setValueAtTime(600, t); hf.frequency.exponentialRampToValueAtTime(4000, t + d); hf.Q.value = 1.2;
  hg.gain.setValueAtTime(0.0001, t); hg.gain.linearRampToValueAtTime(0.12, t + d * 0.9); hg.gain.linearRampToValueAtTime(0.0001, t + d); hs.connect(hf); hf.connect(hg); hg.connect(master); hs.start(t);
  for (const dt of [d - 1.1, d - 0.55]) { const s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = thumpBuf(); v.gain.value = 0.7; s.connect(v); v.connect(master); s.start(t + dt); }
  duck(0.3);
}
