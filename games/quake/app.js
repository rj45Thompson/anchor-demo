// The Quake cabinet: installs id's shareware package in the browser (nothing on the server is unpacked), runs it on the
// WebQuake engine (engine/, GPL-2.0) and puts touch controls, pause and sound around it. SPDX-License-Identifier: GPL-2.0-only
import {unzip} from '../dos/unzip.js';
import {unlha} from './lha.js';

const ENGINE = ['Q', 'Def', 'CDAudio', 'Chase', 'CL', 'Cmd', 'COM', 'Console', 'CRC', 'Cvar', 'Draw', 'ED', 'GL', 'Host', 'IN', 'Key', 'M', 'Mod', 'MSG',
  'NET', 'NET_Loop', 'NET_WEBS', 'PF', 'PR', 'Protocol', 'R', 'S', 'Sbar', 'SCR', 'SV', 'Sys', 'SZ', 'V', 'Vec', 'VID', 'W'];
const PACKAGE_BYTES = 9094045;
// games/quakemods sets this before it loads this file: LibreQuake or the player's own game files instead of the shareware package. Never set on the shareware page
const OWN = window.QuakeOwn || null;

const $ = (id) => document.getElementById(id);
const intro = $('intro'), status = $('status'), pad = $('pad'), top = $('top'), pausedBox = $('paused'), dpad = $('dpad');
const coarse = matchMedia('(pointer: coarse)').matches;
let started = false, running = false, paused = false, muted = localStorage.getItem('classics.muted') === '1', ended = false, frames = 0, touch = false;
const held = new Set();   // engine key numbers the page is holding down

function say(text, again) {
  status.hidden = false;
  status.replaceChildren(text);
  if (again) {
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'again'; b.textContent = again;
    b.addEventListener('click', () => location.reload());
    status.append(b);
  }
}

// ---------- install: quake106.zip -> resource.1 (what install.bat unpacks) -> ID1\PAK0.PAK, in memory only ----------
async function download() {
  const r = await fetch('quake106.zip');
  if (!r.ok) throw new Error('quake106.zip ' + r.status);
  const reader = r.body.getReader(), parts = [];
  for (let got = 0; ;) {
    const {done, value} = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    say(`LOADING ${Math.min(99, Math.round(got / PACKAGE_BYTES * 100))}%`);
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}
async function install() {
  const zip = await unzip(await download());
  say('INSTALLING');
  await new Promise((ok) => setTimeout(ok, 30));   // let the word show before the unpacking holds the page
  const resource = zip.find((f) => f.path.toLowerCase() === 'resource.1');
  return unlha(resource.contents, (p) => p === 'ID1/PAK0.PAK')[0].contents;
}
const script = (src) => new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = src; s.async = false;
  s.onload = ok;
  s.onerror = () => no(new Error(src + ' did not load'));
  document.head.append(s);
});

async function boot() {
  if (started) return;
  started = true;
  intro.hidden = true;
  say('LOADING');
  window.QuakeSound.start();
  window.QuakeSound.mute(muted);   // inside the tap, or a phone stays silent
  touch = touch || coarse;
  const [pak] = await Promise.all([OWN ? null : install(), ...ENGINE.map((n) => script(new URL(`engine/${n}.js`, import.meta.url).href))]);
  if (OWN) await OWN.ready(COM.memory, say);
  else COM.memory['id1/pak0.pak'] = pak.buffer;
  window.QuakePage = {
    args: (touch ? '?-nocdaudio -nomouse' : '?-nocdaudio') + (OWN ? OWN.args : ''),
    quit: () => over('The game has quit.'),
    error: (text) => over('The game stopped: ' + text),
  };
  window.onload();             // the engine's own start (engine/Sys.js)
  setUp();
  clearInterval(Sys.frame);
  run();
  running = true;
  status.hidden = true;
  top.hidden = false;
  if (touch) showPad();
  if (document.hidden) setPaused(true);   // it finished loading while you were in another app
}

// keys and mouse as Quake players know them today, then straight into the first level: the hall where you pick skill and episode
function setUp() {
  const keys = 'bind w +forward\nbind s +back\nbind a +moveleft\nbind d +moveright\nbind e "impulse 10"\ngamma 0.8\n';   // and a little brighter than 1996, for a phone
  // the centring of the view after walking is for keyboard-only play: it would fight the mouse and the look drag
  Cmd.text += '\n' + (localStorage.getItem(`Quake.${OWN ? OWN.save : 'id1'}/config.cfg`) ? '' : keys) + '+mlook\nlookstrafe 0\nlookspring 0\nv_centermove 1000000\n'
    + (touch ? 'cl_forwardspeed 400\ncl_backspeed 400\nviewsize 100\n' : '') + (OWN ? OWN.commands : '') + `map ${OWN ? OWN.map : 'start'}\n`;
}

function run() {
  Sys.frame = setInterval(() => { frames++; Host.Frame(); }, 1000 / 60);
}
function over(text) {
  ended = true;
  running = false;
  if (window.Sys?.frame) clearInterval(Sys.frame);
  window.QuakeSound.suspend();
  pad.hidden = top.hidden = pausedBox.hidden = true;
  say(text, 'PLAY AGAIN');
}

// ---------- pause ----------
function setPaused(p) {
  if (!running || ended || p === paused) return;
  paused = p;
  releaseAll();
  if (p) { clearInterval(Sys.frame); window.QuakeSound.suspend(); if (document.pointerLockElement) document.exitPointerLock(); }
  else { Host.oldrealtime = Sys.FloatTime(); window.QuakeSound.resume(); run(); }
  pausedBox.hidden = !p;
}
$('pause').addEventListener('click', (e) => { e.currentTarget.blur(); setPaused(!paused); });
pausedBox.addEventListener('pointerdown', (e) => { e.preventDefault(); setPaused(false); });
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
addEventListener('keydown', (e) => { if (paused) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) setPaused(false); } }, true);
if (muted) $('mute').textContent = 'SOUND OFF';
if (muted) $('mute').textContent = 'SOUND OFF';
$('mute').addEventListener('click', (e) => {
  e.currentTarget.blur();
  muted = !muted; try { localStorage.setItem('classics.muted', muted ? '1' : ''); } catch {}
  window.QuakeSound.mute(muted);
  e.currentTarget.textContent = muted ? 'SOUND OFF' : 'SOUND ON';
});
addEventListener('pointerdown', () => { if (started && !paused && !ended) window.QuakeSound.resume(); });
addEventListener('contextmenu', (e) => e.preventDefault());

// a second finger gets no click, and the first is usually on the stick: the top buttons answer to the lift
addEventListener('pointerup', (e) => { if (e.pointerType === 'touch' && !e.isPrimary) e.target.closest?.('#pause, #mute, #full, #close')?.click(); }, true);

// ---------- touch ----------
const MIN_HOLD = 90;   // the game reads keys once a frame: a quicker tap would be missed
const inMenu = () => Key.dest.value === Key.dest.menu;
const inLevel = () => running && !paused && Key.dest.value === Key.dest.game && CL.cls.state === CL.active.connected && !CL.cls.demoplayback;
function press(k) { if (running && !paused && !held.has(k)) { held.add(k); Key.Event(k, true); } }
function release(k) { if (held.delete(k)) Key.Event(k); }
function releaseAll() { if (!running) return; for (const k of [...held]) release(k); stick([]); }

// the stick walks and strafes; on a menu it moves the cursor
let stickId = null, stickKeys = [], stickSince = 0;
function stick(ways) {
  const names = inMenu() ? {u: 'uparrow', d: 'downarrow', l: 'leftarrow', r: 'rightarrow'} : {u: 'uparrow', d: 'downarrow'};
  const keys = ways.map((w) => names[w] ? Key.k[names[w]] : w === 'l' ? 44 : 46);   // , and . are Quake's strafe keys
  for (const k of keys) if (!stickKeys.includes(k)) { press(k); stickSince = performance.now(); }
  for (const k of stickKeys) if (!keys.includes(k)) release(k);
  stickKeys = keys;
  for (const w of 'udlr') dpad.querySelector('.' + w).classList.toggle('on', ways.includes(w));
}
function moveStick(e) {
  const r = dpad.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, ways = [];
  if (Math.hypot(x, y) > r.width * 0.09) {
    const a = Math.atan2(y, x) * 180 / Math.PI;   // 0 right, 90 down
    if (a > -67.5 && a < 67.5) ways.push('r');
    if (a > 22.5 && a < 157.5) ways.push('d');
    if (a > 112.5 || a < -112.5) ways.push('l');
    if (a > -157.5 && a < -22.5) ways.push('u');
  }
  stick(ways);
}
dpad.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!running || paused) return; stickId = e.pointerId; dpad.setPointerCapture(e.pointerId); moveStick(e); });
dpad.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) moveStick(e); });
const stickOff = (e) => {
  if (e.pointerId !== stickId) return;
  stickId = null;
  const keys = stickKeys;
  setTimeout(() => { if (stickId === null && stickKeys === keys) stick([]); }, Math.max(0, MIN_HOLD - (performance.now() - stickSince)));
};
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) dpad.addEventListener(ev, stickOff);

// drag to look: on the picture, or on the fire button while firing
const looking = new Map();   // pointer -> where it was
function look(e) {
  const last = looking.get(e.pointerId);
  if (!last) return;
  const dx = e.clientX - last.x, dy = e.clientY - last.y;
  looking.set(e.pointerId, {x: e.clientX, y: e.clientY});
  if (!inLevel()) return;
  const a = CL.state.viewangles;
  V.StopPitchDrift();
  a[1] -= dx * 0.45;
  a[0] = Math.max(-70, Math.min(80, a[0] + dy * 0.3));
}
function lookable(element, also) {
  element.addEventListener('pointerdown', (e) => {
    if (!also && e.pointerType === 'mouse' && !touch) return;   // a mouse looks with the pointer locked instead
    e.preventDefault();
    element.setPointerCapture(e.pointerId);
    looking.set(e.pointerId, {x: e.clientX, y: e.clientY});
  });
  element.addEventListener('pointermove', look);
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) element.addEventListener(ev, (e) => looking.delete(e.pointerId));
}
lookable($('mainwindow'), false);

for (const b of document.querySelectorAll('#pad button')) {
  let key = null, since = 0;
  const off = () => {
    if (key === null) return;
    const k = key; key = null;
    setTimeout(() => { release(k); b.classList.remove('on'); }, Math.max(0, MIN_HOLD - (performance.now() - since)));
  };
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!running || paused) return;
    b.classList.add('on');
    if (b.dataset.run) { Cmd.text += b.dataset.run + '\n'; setTimeout(() => b.classList.remove('on'), 150); return; }
    b.setPointerCapture(e.pointerId);
    off();
    key = b.dataset.key.length > 1 ? Key.k[b.dataset.key] : b.dataset.key.charCodeAt(0);
    since = performance.now();
    press(key);
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, off);
  if (b.dataset.look) lookable(b, true);
}

function showPad() { touch = true; document.body.classList.add('touch'); if (!ended) pad.hidden = false; }
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { touch = true; if (running) showPad(); } }, true);
addEventListener('blur', releaseAll);
addEventListener('pagehide', () => { if (running) Host.WriteConfiguration(); });   // key bindings and options

$('start').addEventListener('click', () => boot().catch((e) => { console.error(e); say(OWN ? 'These files did not start: ' + e.message : 'This game did not load. Check your connection.', 'TRY AGAIN'); }));

// for the browser check
window.__quake = {
  state: () => {
    const s = {running, ended, paused, muted, frames, held: [...held], ...window.QuakeSound.state()};
    if (!running) return s;
    const player = CL.entities[CL.state.viewentity];
    return {...s, level: CL.state.levelname, map: SV.server.name, connected: CL.cls.state === CL.active.connected, demo: CL.cls.demoplayback === true,
      menu: inMenu(), angles: [...(CL.state.viewangles || [])], origin: [...(player?.origin || [])], health: CL.state.stats[Def.stat.health],
      shells: CL.state.stats[Def.stat.shells], width: VID.mainwindow.width, height: VID.mainwindow.height, registered: COM.registered.value};
  },
};
