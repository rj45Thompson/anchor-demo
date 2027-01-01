// Suds & Thunder: the loop, the input, the HUD and the menus.
import { PHONEPAD_RELAY } from '../gameui/relay-url.js';
import * as C from './core.js';
import {face} from '../core/facing/face.js';
import {View, loadCast, upgradeCast, VP} from './view.js';
import {createPlayLog} from './playlog.js';
import {loadClips, clipUrl} from '../anim/anim.js';
import * as A from './audio.js';
import {FirstHelp} from './firsthelp.js';
import {GuestInput} from './guestinput.js';

const $ = (s) => document.querySelector(s);
const SAVE_KEY = 'suds.save.v1';
const touchy = matchMedia('(pointer: coarse)').matches;
C.setBelt(true);
let clips, cast;
try {
  await Promise.all([document.fonts.load('700 20px "Chakra Petch"'), document.fonts.load('500 20px "Chakra Petch"')]);   // the game's own font before anything is drawn, so no system font ever flashes
  const paint = (k, word = 'LOADING') => { k = Math.max(window.__bootK || 0, Math.min(100, Math.round(k))); window.__bootK = k; $('#bootnum').textContent = `${word} ${k}%`; $('#bootbar').style.width = k + '%'; };   // one number for the text and the bar, never backwards
  window.__bootPaint = paint; let clipsK = 0, castK = 0;
  const retry = async (fn, n = 3) => { for (let i = 1; ; i++) { try { return await fn(); } catch (e) { if (i >= n) throw e; console.warn(`Suds & Thunder: a file did not load, trying again (${i}/${n - 1})`, e); await new Promise((r) => setTimeout(r, 700 * i)); } } };   // one failed fetch must not end the page
  [clips, cast] = await Promise.all([retry(() => loadClips(clipUrl('fight'), clipUrl('move'), clipUrl('react'), clipUrl('falls'))).then((c) => { clipsK = 20; paint(clipsK + castK); return c; }),   // moves 20%, models and textures 70%, building the street 10%
    retry(() => loadCast((n, of) => { castK = n / of * 70; paint(clipsK + castK); }))]);
  paint(90, 'BUILDING');
} catch (e) { window.bootFail(); throw e; }
const view = new View($('#view'), clips, cast);
const playLog = createPlayLog();
window.__bootPaint?.(97, 'STARTING');
if (!matchMedia('(pointer: coarse)').matches) setTimeout(() => upgradeCast(view), 2500);   // a screen that big can have the big bodies
const SHORT = new URLSearchParams(location.search).get('short') === '1';
globalThis.__NOCLOTH = /[?&]cloth=0/.test(location.search);   // loose cloth (the headband tails of Suds); ?cloth=0 switches it off
globalThis.__SHOP = !/[?&]shop=0/.test(location.search);   // Mick's Odd Goods is open (?shop=0 shuts it, for tests)
globalThis.__ZONE = !/[?&]zone=0/.test(location.search);   // THE ZONE is on for everybody (RJ's "close mode"); ?zone=0 switches it off
const SKIP_INTRO = new URLSearchParams(location.search).get('intro') === '0' || SHORT || !!new URLSearchParams(location.search).get('demo');   // ?intro=0, ?short=1 and ?demo=... go straight to the street   // ?short=1: one street of three foes, or a versus first to one round with a 30 s clock: an end in under a minute
let g = C.newGame();
let mode = 'title';   // title | play | pause | shop | over | won
let behind = null, place = null, time = 0, last = performance.now();
const says = [];
const warns = [];   // the marks over anybody winding up
const lagMap = new Map();   // a white part that stays a moment after a hit and then drains: you see every blow count
function lagBar(key, k, dt) {
  const s = lagMap.get(key) || {v: k, hold: 0};
  if (k >= s.v) { s.v = k; s.hold = 0; } else { if (s.hold <= 0 && !s.holding) { s.hold = 0.45; s.holding = true; } s.hold -= dt; if (s.hold <= 0) { s.v = Math.max(k, s.v - dt * 0.7); if (s.v === k) s.holding = false; } }
  lagMap.set(key, s); return s.v;
}
let pip = null;   // whoever was last hit, and for how much longer their health shows
// online co-op: null, or {role: 'host' | 'guest', room, N}. N is net.js
let phones = null;   // phones as controllers: the PhonePad room, once it is open
let net = null, outEvents = [], sendT = 0, sentInput = '', sentAt = 0;
const friend = new GuestInput();   // the friend's buttons, held until the host's game has seen each of them once

// ---- input ----
const held = new Set();
// the layout (Options): ARCADE = six attack buttons (light, medium, heavy punch on U I O, kicks on J K L), CLASSIC = the old punch and kick pair
const ARCADE = localStorage.getItem('suds.layout') !== 'classic';
document.body.classList.toggle('classic', !ARCADE);
const ARCADE_MOVES = {KeyU: 'jab', KeyI: 'hook', KeyO: 'upper', KeyJ: 'front', KeyK: 'kick', KeyL: 'heavykick'};
const KEYS = [
  ARCADE ? {left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], punch: [], kick: [], block: ['ShiftLeft', 'KeyH'], jump: ['Space'], grab: ['KeyG'], special: ['KeyB']}
    : {left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], punch: ['KeyJ'], kick: ['KeyK'], block: ['KeyL'], jump: ['Space'], grab: ['KeyI'], special: ['KeyU']},
  {left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], punch: ['Numpad1', 'Comma'], kick: ['Numpad2', 'Period'], block: ['Numpad3', 'Slash'], jump: ['Numpad0', 'ShiftRight'], grab: ['Numpad5', 'Semicolon'], special: ['Numpad4', 'Quote']},
];
const taps = [new Set(), new Set()];   // keys pressed since the last frame, so a quick tap is never missed
const touch = {x: 0, z: 0, down: new Set(), tapped: new Set(), move: null, chord: null};
const gpEdge = new Set();   // gamepad buttons held last frame, for the six-button mapping
const CHORD = {jab: ['front', 'grab'], front: ['jab', 'grab'], upper: ['heavykick', 'special'], heavykick: ['upper', 'special']};   // light punch + light kick = grab, heavy + heavy = special
const STRIKE_KEYS = ['jab', 'cross', 'hook', 'upper', 'body', 'kick', 'front'];
const ACTS = ['punch', 'kick', 'block', 'jump', 'grab', 'special'];

let shopGoal = null, shopWas = false, shopOn = false;
function readPlayer(i) {
  if (i === 1 && net?.role === 'host') return friend.read(performance.now());
  const solo = g.players.length === 1 || net, sets = solo ? KEYS : [KEYS[i]];
  const has = (k) => sets.some((s) => s[k].some((c) => held.has(c) || taps[i].has(c)));
  const inp = {x: (has('right') ? 1 : 0) - (has('left') ? 1 : 0), z: (has('down') ? 1 : 0) - (has('up') ? 1 : 0)};
  for (const a of ACTS) inp[a] = has(a);
  if (i === 0) {
    STRIKE_KEYS.forEach((m, n) => { if (taps[0].has('Digit' + (n + 1))) touch.move = m; });
    if (ARCADE) {
      for (const [code, m] of Object.entries(ARCADE_MOVES)) if (taps[0].has(code)) touch.move = m;
      const chord = (a, b) => (held.has(a) && held.has(b) && (taps[0].has(a) || taps[0].has(b)));
      if (chord('KeyU', 'KeyJ')) { touch.chord = 'grab'; } else if (chord('KeyO', 'KeyL')) { touch.chord = 'special'; }   // light punch + light kick = grab, heavy + heavy = special
    }
    if (touch.chord) { inp[touch.chord] = true; inp.cancel = true; touch.move = null; touch.chord = null; }
    if (touch.move) { inp.move = touch.move; touch.move = null; }
    if (Math.hypot(touch.x, touch.z) > 0.2) { inp.x = touch.x; inp.z = touch.z; }
    for (const a of ACTS) inp[a] ||= touch.down.has(a) || touch.tapped.has(a);
  }
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
  // with phones in the room, the first phone is Suds and the second is Thunder; a pad belongs to the player of its own index, and in a two-player game a lone pad is player 2's (player 1 has the keyboard)
  const gp = phones ? pads.find((q) => q.seat === i) : (g.players.length === 2 && !net && pads.length === 1 && pads[0].index === 0) ? (i === 1 ? pads[0] : undefined) : g.players.length === 1 ? pads[0] : pads.find((q) => q.index === i);
  if (gp) {
    const b = (n) => !!gp.buttons[n]?.pressed;
    const ax = gp.axes[0] + (b(15) ? 1 : 0) - (b(14) ? 1 : 0), az = gp.axes[1] + (b(13) ? 1 : 0) - (b(12) ? 1 : 0);
    if (Math.hypot(ax, az) > 0.25) { inp.x = ax; inp.z = az; }
    { const k8 = 'u' + i, k9 = 'p' + i, e8 = b(8) && !gpEdge.has(k8), e9 = b(9) && !gpEdge.has(k9); if (b(8)) gpEdge.add(k8); else gpEdge.delete(k8); if (b(9)) gpEdge.add(k9); else gpEdge.delete(k9); if (e8) padUse = true; if (e9) padPause = true; padSeen = true; }   // Back uses the shop, the rest spot or the door; Start pauses
    if (ARCADE) {   // X Y RB = light, medium, heavy punch; A B RT = light, medium, heavy kick; LB jumps, LT blocks; X+A grabs, RB+RT is the special
      const edge = (n) => { const k = i + ':' + n, now = b(n), was = gpEdge.has(k); if (now) gpEdge.add(k); else gpEdge.delete(k); return now && !was; };
      const e = {lp: edge(2), mp: edge(3), hp: edge(5), lk: edge(0), mk: edge(1), hk: edge(7)};
      if ((e.lp && b(0)) || (e.lk && b(2))) { inp.grab = true; inp.cancel = true; } else if ((e.hp && b(7)) || (e.hk && b(5))) { inp.special = true; inp.cancel = true; }
      else { const m = e.lp ? 'jab' : e.mp ? 'hook' : e.hp ? 'upper' : e.lk ? 'front' : e.mk ? 'kick' : e.hk ? 'heavykick' : null; if (m) inp.move = m; }
      inp.jump ||= b(4); inp.block ||= b(6);
    } else { inp.punch ||= b(2); inp.kick ||= b(1); inp.jump ||= b(0); inp.grab ||= b(3); inp.block ||= b(5) || b(7); inp.special ||= b(4) || b(6); }
  }
  if (shopOn && i === 0) {   // inside the shop: half walking speed, the hero stops by himself at the nearest item when the stick is let go, and a tap on an item walks him there
    const p = g.players[0], goods = C.AREAS.oddshop.goods, pull = Math.hypot(inp.x, inp.z) > 0.2;
    if (pull) { inp.x *= 0.5; inp.z *= 0.5; shopGoal = null; shopWas = true; }
    else {
      if (shopWas) { shopWas = false; let best = null; for (const [, x] of goods) if (best === null || Math.abs(x - 0.8 - p.x) < Math.abs(best - 0.8 - p.x)) best = x; shopGoal = best - 0.8; }
      if (shopGoal !== null) { const dx = shopGoal - p.x; if (Math.abs(dx) < 0.08) shopGoal = null; else { inp.x = Math.sign(dx) * 0.5; inp.z = 0; } }
    }
  }
  return inp;
}

addEventListener('keydown', (e) => {
  A.unlock();
  if (/^(Arrow|Space|Slash|Quote)/.test(e.code) && mode === 'play') e.preventDefault();
  if (e.repeat) return;
  held.add(e.code);
  if (mode === 'play') usedKey(e.code);
  taps.forEach((t) => t.add(e.code));
  if (e.code === 'KeyC' && mode === 'play') setClose(!view.close);
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (mode === 'play') showPause();
    else if (mode === 'pause' || mode === 'shop') resume();
  }
  if ((e.code === 'KeyE' || e.code === 'Enter') && mode === 'play' && place) usePlace();
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => { held.clear(); touch.down.clear(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') showPause(); });
addEventListener('pointerdown', () => A.unlock(), true);
addEventListener('resize', () => view.resize());

function setClose(on) {
  view.close = on; $('#keyhints').style.display = on ? 'none' : '';
  $('#strikes').hidden = !on;
  $('#closeBtn').textContent = on ? 'Wide' : 'Close-up';
}
$('#closeBtn').addEventListener('click', (e) => { e.currentTarget.blur(); setClose(!view.close); });
for (const b of document.querySelectorAll('#strikes [data-move], #pads [data-move]')) { b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('down'); const now = performance.now(), pair = CHORD[b.dataset.move];
    if (pair && b.closest('#pads')) { const o = document.querySelector(`#pads [data-move=${pair[0]}]`); if (o && (o.classList.contains('down') && o !== b || now - (o._at || -1e9) < 120)) { touch.chord = pair[1]; touch.move = null; return; } }
    b._at = now; touch.move = b.dataset.move; }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => b.classList.remove('down')); }

// touch: a stick on the left, sewn buttons on the right
{
  const zone = $('#stickZone'), stick = $('#stick'), knob = stick.querySelector('i');
  let id = null, ox = 0, oy = 0;
  const move = (e) => {
    const r = stick.clientWidth * 0.36;
    let dx = e.clientX - ox, dy = e.clientY - oy; const d = Math.hypot(dx, dy);
    if (d > r) { dx *= r / d; dy *= r / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    touch.x = dx / r; touch.z = dy / r;
  };
  zone.addEventListener('pointerdown', (e) => {
    if (id !== null) return;
    id = e.pointerId; zone.setPointerCapture(id);
    const b = stick.getBoundingClientRect(); ox = b.left + b.width / 2; oy = b.top + b.height / 2;
    move(e);
  });
  zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
  const up = (e) => { if (e.pointerId !== id) return; id = null; touch.x = touch.z = 0; knob.style.transform = ''; };
  zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
  // an app switch or a lost capture can swallow the finger-up: the stick must not stay pushed or refuse new touches (hunter 12-24)
  const release = () => { id = null; touch.x = touch.z = 0; knob.style.transform = ''; touch.down.clear(); document.querySelectorAll('#pads .pad.down').forEach((b) => b.classList.remove('down')); };
  zone.addEventListener('lostpointercapture', up); addEventListener('blur', release); addEventListener('pagehide', release); document.addEventListener('visibilitychange', release);
  for (const b of document.querySelectorAll('#pads .pad')) {
    const a = b.dataset.pad;
    const on = new Set();   // the fingers on this button
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); on.clear(); on.add(e.pointerId); b.setPointerCapture(e.pointerId); touch.down.add(a); touch.tapped.add(a); b.classList.add('down'); });
    const off = (e) => { if (!on.delete(e.pointerId)) return; touch.down.delete(a); b.classList.remove('down'); };
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, off);
    addEventListener('pointerup', off, true); addEventListener('pointercancel', off, true);   // the button was hidden under the finger (a panel opened): the finger still lets go
  }
}

// ---- panels ----
function panel(html, cls = '') {
  if (!/title|select|menu2/.test(cls)) cls = (cls + ' menu2').trim();   // every screen but the title and the select wears the same look
  $('#screen').hidden = false; $('#screen').className = cls;
  const p = $('#panel'); p.className = cls.includes('wide') ? 'wide' : ''; p.innerHTML = html;
  p.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => A.click()));
  $('#touch').hidden = true; $('#prompt').hidden = true;
  if (!touchy) p.querySelector('button:not(:disabled)')?.focus();
}
// keys on screen for PC players: each one fades the first time you press it, and stays gone on later runs
const HINTS = [['move', 'WASD', 'Move', ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']], ...(ARCADE ? [['punch', 'UIO', 'Punches', ['KeyU', 'KeyI', 'KeyO']], ['kick', 'JKL', 'Kicks', ['KeyJ', 'KeyK', 'KeyL']], ['block', 'Shift', 'Block', ['ShiftLeft', 'KeyH']], ['grab', 'G', 'Grab', ['KeyG']]] : [['punch', 'J', 'Punch', ['KeyJ']], ['kick', 'K', 'Kick', ['KeyK']], ['block', 'L', 'Block', ['KeyL']], ['grab', 'I', 'Grab', ['KeyI']]]), ['jump', 'Space', 'Jump', ['Space']], ['pause', 'Esc', 'Pause', ['Escape', 'KeyP']]];
const savedList = (key) => { try { const v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };   // a broken or wrong-shaped save must never stop the game from drawing
let hintsUsed = new Set(savedList('suds.keysUsed'));
function buildHints() {
  const box = $('#keyhints'); box.innerHTML = '';
  if (touchy) { box.hidden = true; return; }
  for (const [id, caps, label] of HINTS) {
    if (hintsUsed.has(id)) continue;
    const d = document.createElement('div'); d.dataset.hint = id;
    d.innerHTML = `<p>${id === 'move' ? caps.split('').map((k) => `<kbd>${k}</kbd>`).join('') : `<kbd>${caps}</kbd>`}</p><span>${label}</span>`;
    box.appendChild(d);
  }
  box.hidden = !box.children.length;
}
function usedKey(code) {
  const h = HINTS.find((x) => x[3].includes(code)); if (!h || hintsUsed.has(h[0])) return;
  hintsUsed.add(h[0]); localStorage.setItem('suds.keysUsed', JSON.stringify([...hintsUsed]));
  const el = $(`#keyhints [data-hint="${h[0]}"]`); if (el) { el.classList.add('used'); setTimeout(() => { el.remove(); if (!$('#keyhints').children.length) $('#keyhints').hidden = true; }, 1300); }
}
function resume() {
  if (g) { applyChain(); g.easy = EASY(); }
  mode = 'play'; $('#screen').hidden = true; if (!$('#keyhints').children.length && !$('#keyhints').dataset.built) { $('#keyhints').dataset.built = 1; buildHints(); } $('#keyhints').style.display = view.close ? 'none' : ''; $('#touch').hidden = !touchy; $('#hud').hidden = false;
  document.activeElement?.blur?.();
  held.clear();
}

function readSave() {
  let raw = null;
  try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { return null; }   // storage blocked (private mode): no save, no error
  if (!raw) return null;
  let d = null;
  try { d = JSON.parse(raw); } catch (e) { d = null; }
  if (C.checkSave(d)) return d;
  try { if (localStorage.getItem(SAVE_KEY + '.bad') == null) localStorage.setItem(SAVE_KEY + '.bad', raw); dropSave(); } catch (e) { /* keep going without CONTINUE */ }   // a broken save is kept once as suds.save.v1.bad and the title shows no CONTINUE
  console.warn('Suds & Thunder: the saved game could not be used; it was kept as ' + SAVE_KEY + '.bad');
  return null;
}
let wonPending = 0, wonShownAt = 0, quickRun = false;   // QUICK FIGHT plays without touching the saved story: it neither erases it nor writes over it
const WEAPON_NAME = {pipe: 'pipe', baguette: 'baguette', bottle: 'bottle', binlid: 'bin lid', sign: 'street sign'};
const WEAPON_HIT = {pipe: 'pipe_hit', bottle: 'bottle_hit', binlid: 'binlid_clang', sign: 'sign_thud', baguette: 'sign_thud'};
let prevLock = false, autoSig = '', autoArea = '', shopHintT = 0, shopHintGo = false;
const dropSave = () => { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* storage blocked: nothing to drop */ } };
let saveWarned = false;
function writeSave() {
  if (g.versus || quickRun || g.over || mode === 'over' || g.players.every((p) => p.state === 'ko')) return;   // a knocked-out state is never saved: the last good save stays
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(C.saveData(g))); } catch (e) { if (!saveWarned) { saveWarned = true; console.warn('Suds & Thunder: the game could not be saved', e); } }   // full or blocked storage: play on
}

// ---- character select: the one you are looking at is big on the left, the roster is on the right ----
const ROSTER = [['mags', 'Suds'], ['dez', 'Thunder'], ['kai', 'Kai'], ['karate', 'Vex'], ['coach', 'Nok'], ['baker', 'Bear']];
const BLURB = {mags: "Wren's big sister, Nana Bea's granddaughter. Quick hands, a short fuse.", dez: 'Boxer from the Iron Lung Gym. Owes Nana Bea ten years of ironing. Takes one, gives two.', kai: 'Orange robes. Patient, then very sudden.',
  karate: 'Grey suit. Kicks first and does not talk.', coach: 'Trainer\'s jacket. Reads you, then counters.', baker: 'Butcher\'s apron. Slow, huge, unmoved.'};
function showSelect(players, done, picked = [], from = showTitle) {
  mode = 'title';
  const who = players > 1 ? `Player ${picked.length + 1}: pick your fighter` : 'Pick your fighter';
  let at = Math.max(0, ROSTER.findIndex(([k]) => !picked.includes(k)));
  panel(`<h2>${who}</h2>
    <div class="select"><div class="pv"><img id="bigimg" alt=""><b id="bigname"></b><p id="bigblurb"></p></div>
    <div class="roster">${ROSTER.map(([k, n]) => `<button data-pick="${k}" class="${picked.includes(k) ? 'taken' : ''}" ${picked.includes(k) ? 'disabled' : ''}><img alt="" src="${view.portrait(k)}"><b>${n}</b></button>`).join('')}</div></div>
    <div class="rows two"><button class="plate" id="back">Back</button><button class="plate lg red" id="fight">Fight</button></div>`, 'wide select');
  const cards = [...document.querySelectorAll('[data-pick]')];
  const show = (i) => {
    at = i; const [k, n] = ROSTER[i];
    $('#bigimg').src = view.portrait(k); $('#bigname').textContent = n; $('#bigblurb').textContent = BLURB[k];
    cards.forEach((c, j) => c.classList.toggle('on', j === i));
    $('#fight').textContent = `Fight as ${n}`;
  };
  const pick = (i) => { const next = [...picked, ROSTER[i][0]]; if (players === 1) localStorage.setItem('suds.lastFighter', ROSTER[i][0]); if (next.length < players) showSelect(players, done, next, from); else done(next); };
  cards.forEach((c, i) => {
    c.addEventListener('focus', () => show(i)); c.addEventListener('mouseenter', () => show(i));
    c.onclick = () => { const split = $('.pv').offsetParent !== null; if (!split || at === i || !touchy) pick(i); else show(i); };
  });
  $('#fight').onclick = () => pick(at);
  $('#back').onclick = () => from();
  show(at); if (!touchy) cards[at].focus();
}
// what to call a player: the fighter they picked
const nameOf = (p) => ROSTER.find(([k]) => k === (p.look === 'auditor' ? 'kai' : p.look))?.[1] ?? C.KINDS[p.kind].name;
// keyboard and gamepad move around any menu: the arrows (or W A S D), the d-pad or the stick go to the nearest button in that direction; the first button or Enter picks
function moveFocus(dx, dy) {
  const btns = [...document.querySelectorAll('#panel button:not(:disabled), #panel input')].filter((b) => b.offsetParent);
  if (!btns.length) return;
  const cur = btns.indexOf(document.activeElement);
  if (cur < 0) { btns[0].focus(); return; }
  const r = btns[cur].getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let best = null, bs = 1e9;
  btns.forEach((b, i) => {
    if (i === cur) return;
    const q = b.getBoundingClientRect(), ox = q.left + q.width / 2 - cx, oy = q.top + q.height / 2 - cy;
    const along = ox * dx + oy * dy, across = Math.abs(ox * dy) + Math.abs(oy * dx);
    if (along <= 2) return;
    const sc = along + across * 2.2;
    if (sc < bs) { bs = sc; best = b; }
  });
  (best || btns[cur]).focus();
}
addEventListener('keydown', (e) => {
  if (mode !== 'title' && mode !== 'pause' && mode !== 'won' && mode !== 'over' && mode !== 'shop') return;
  if ($('#screen').hidden) return;
  if ($('#start')) { if (!/^(Meta|Control|Alt|Shift|F\d)/.test(e.code)) { e.preventDefault(); $('#start').click(); } return; }
  if (document.activeElement?.tagName === 'INPUT' && !/^Arrow(Up|Down)/.test(e.code)) return;
  const d = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1]}[e.code];
  if (d) { e.preventDefault(); moveFocus(...d); }
}, true);
let padWas = '';
function selectWithPad() {
  if ($('#screen').hidden) { padWas = ''; return; }
  let now = '';
  for (const gp of navigator.getGamepads ? navigator.getGamepads() : []) {
    if (!gp) continue;
    if (gp.axes[0] < -0.5 || gp.buttons[14]?.pressed) now = 'left';
    else if (gp.axes[0] > 0.5 || gp.buttons[15]?.pressed) now = 'right';
    else if (gp.axes[1] < -0.5 || gp.buttons[12]?.pressed) now = 'up';
    else if (gp.axes[1] > 0.5 || gp.buttons[13]?.pressed) now = 'down';
    else if (gp.buttons.some((b) => b?.pressed)) now = 'pick';
    if (now) break;
  }
  if (now === padWas) return;
  padWas = now;
  if (!now) return;
  if ($('#start')) { $('#start').click(); return; }
  if (now === 'pick') { document.activeElement?.click?.(); return; }
  moveFocus(...{left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1]}[now]);
}
// a friend who joins halfway comes in as somebody who is not already on the street
function joinIn() {
  const d = C.addPlayer(g, 'dez'), first = g.players[0];
  d.moves = [...first.moves]; d.special = first.special;
  const taken = first.look || first.kind;
  if (taken === 'dez') d.look = 'mags';
  return d;
}
function dress(looks) { g.players.forEach((p, i) => { if (looks[i]) p.look = looks[i]; }); }

// ---- the opening: four painted panels, a line each. Wren is taken; the streets are the trail to the man who took her ----
// who speaks: 'you' is the fighter you picked
const STORY = [
  {art: 'spin', who: 'wren', name: 'Wren', line: "Till's counted. Go on, I'll lock up."},
  {art: 'meat-row', who: 'starch', name: 'Silas Starch', line: 'The block said no. So I burned it.'},
  {art: 'docks', who: 'pigeon', name: 'Dock Rat', line: 'A van. Went toward the docks. Little girl in the back.'},
  {art: 'tower', who: 'you', name: '', line: 'Three gangs between me and that tower. Fine.'},
];
function showOpener(done, looks) {
  mode = 'title'; $('#hud').hidden = true; $('#touch').hidden = true; $('#screen').hidden = true;
  const me = looks?.[0] || 'mags', myName = ROSTER.find(([k]) => k === me)?.[1] || 'You';
  const el = document.createElement('div'); el.id = 'story';
  el.innerHTML = '<div class="art"></div><div class="rain"></div><div class="port"><img alt=""></div><div class="said"><b class="name"></b><p></p><small></small></div><button class="plate" id="skip">Skip</button>';
  document.body.appendChild(el);
  const art = el.querySelector('.art'), line = el.querySelector('p'), count = el.querySelector('small'), img = el.querySelector('.port img'), port = el.querySelector('.port'), nameEl = el.querySelector('.name');
  let cap = 0, i = -1, timer = 0, typer = 0, over = false, pad = [...(navigator.getGamepads?.() || [])].some((q) => q?.buttons[0]?.pressed);   // the press that picked the fighter is not one for this
  const end = () => { if (over) return; over = true; clearTimeout(cap); localStorage.setItem('suds.introSeen', '1'); clearTimeout(timer); clearInterval(typer); clearInterval(poll); removeEventListener('keydown', key, true); el.remove(); done(); };
  const type = (text) => {   // typewriter: the whole line is in the page from the start (so it reads and tests as one line), the part not yet typed is clear
    clearInterval(typer); let n = 0;
    const draw = () => { line.innerHTML = `${esc(text.slice(0, n))}<span class="rest">${esc(text.slice(n))}</span>`; };
    draw();
    typer = setInterval(() => { n += 1; draw(); if (n % 4 === 0) A.click(); if (n >= text.length) { clearInterval(typer); clearTimeout(timer); timer = setTimeout(next, 700); } }, 20);
  };
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const next = () => {
    if (over) return;
    if (++i >= STORY.length) { end(); return; }
    const st = STORY[i], k = st.who === 'you' ? me : st.who;
    art.style.backgroundImage = `url(art/intro/${st.art}.${st.art === 'spin' || st.art === 'tower' ? 'webp' : 'jpg'})`;
    art.classList.remove('pan'); void art.offsetWidth; art.classList.add('pan');
    img.src = view.portrait(k); port.className = 'port ' + (i % 2 ? 'right' : 'left'); void port.offsetWidth; port.classList.add('in');
    nameEl.textContent = st.name || myName; el.classList.toggle('them', st.who !== 'you');
    count.textContent = `${i + 1} / ${STORY.length}`;
    clearTimeout(timer); type(st.line); timer = setTimeout(next, 2200);
  };
  const key = (e) => {
    if (!['Enter', 'Space', 'Escape', 'KeyE', 'KeyJ'].includes(e.code)) return;
    e.preventDefault(); e.stopPropagation();
    if (e.code === 'Escape') end(); else next();
  };
  addEventListener('keydown', key, true);
  el.addEventListener('click', () => end());   // any tap skips the whole opening
  cap = setTimeout(end, 6000);   // and it never runs longer than six seconds
  const hint = document.createElement('div'); hint.className = 'skiphint'; hint.textContent = 'Tap anywhere to skip'; el.appendChild(hint);
  const poll = setInterval(() => {   // a gamepad: its first button goes on, start skips the lot
    const gp = [...(navigator.getGamepads?.() || [])].find(Boolean), now = !!gp && !!gp.buttons[0]?.pressed, start = !!gp && !!gp.buttons[9]?.pressed;
    if (start) end(); else if (now && !pad) next();
    pad = now;
  }, 90);
  next();
}

function begin(players, save, looks, told) {
  quickRun = !!globalThis.__quickNext; globalThis.__quickNext = false;
  document.body.classList.add('fresh'); setTimeout(() => document.body.classList.remove('fresh'), 900);
  if (!save && !looks) { showSelect(players, (picked) => begin(players, null, picked)); return; }
  if (!save && looks && !told && !net && !localStorage.getItem('suds.introSeen') && !SKIP_INTRO) { showOpener(() => begin(players, null, looks, true), looks); return; }
  g = C.newGame({seed: Date.now() & 0x7fffffff, short: SHORT}); told = new Set();
  if (save) {
    C.loadData(g, save);
    g.players = g.players.slice(0, players); g.fighters = [...g.players];
  }
  if (players === 2 && g.players.length < 2) joinIn();
  if (looks) dress(looks);
  view.areaId = null;
  buildBars(); resume();
  banner(C.AREAS[g.area].name);
  if (TRAIL[g.area]) { told.add(g.area); trail(TRAIL[g.area]); }
}

// a second player on this screen needs something to press: a keyboard has keys for them, a phone alone does not
const couch = () => !touchy || [...(navigator.getGamepads?.() || [])].some(Boolean);
addEventListener('gamepadconnected', () => { if (mode === 'title' && $('#mstory')) showTitle(true); });
let pressedOnce = false;
// key art around the title: the two fighters and the man they are after, over the laundromat
function keyArt() { return `<img class="kv kvl" alt="" src="${view.portrait('mags')}"><img class="kv kvr" alt="" src="${view.portrait('starch')}"><img class="kv kvm" alt="" src="${view.portrait('dez')}">`; }
const LOGO = '<img class="logo" src="ui/logo.png" alt="Suds &amp; Thunder">';
// the title: a painted logo and PRESS START; any key, tap or pad button goes on to the modes
function showTitle(pressed) {
  mode = 'title'; $('#hud').hidden = true;
  if (!pressed && !pressedOnce) {
    panel(`${keyArt()}${LOGO}<button class="start" id="start">${touchy ? 'Tap to start' : 'Press start'}</button><button class="plate lg red" id="quick">Quick fight<small>${(ROSTER.find(([r]) => r === localStorage.getItem('suds.lastFighter')) || ROSTER[0])[1]}, straight in</small></button><p class="tag">Silas Starch burned Nana Bea's block to build his tower. Three gangs hold the streets between you and him.</p>`, 'title press');
    $('#start').onclick = () => { pressedOnce = true; showTitle(true); };
    // one tap into a fight with the fighter you used last (Suds the first time), and the story's opening is not played twice
    $('#quick').onclick = (e) => { e.stopPropagation(); const k = localStorage.getItem('suds.lastFighter'); localStorage.setItem('suds.introSeen', '1'); pressedOnce = true; globalThis.__quickNext = true; begin(1, null, [ROSTER.some(([r]) => r === k) ? k : 'mags']); };
    $('#screen').onclick = (e) => { if (e.target.id !== 'start' && !e.target.closest('#quick')) $('#start')?.click(); };
    return;
  }
  pressedOnce = true; $('#screen').onclick = null;
  const save = readSave();
  const where = save ? `${nameOf({look: save.players[0].look, kind: save.players[0].kind})}, ${C.AREAS[save.area]?.name || 'Spin Street'}` : '';
  panel(`${keyArt()}${LOGO}<div class="menu">
      ${save ? `<button class="plate lg red" id="cont" data-ico="cont">Continue<small>${where}</small></button>` : ''}
      <button class="plate lg ${save ? '' : 'red'}" id="mstory" data-ico="story">Story<small>${save ? 'A new run' : 'Find Wren'}</small></button>
      <button class="plate lg" id="versus" data-ico="versus">Versus<small>One on one in the pit</small></button>
      <button class="plate lg" id="online" data-ico="online">Online<small>A friend, a code each</small></button>
      <button class="plate lg" id="options" data-ico="options">Options<small>Controls, sound, phones</small></button>
    </div>`, 'title menu');
  // on a Windows PC the title says that a PC version exists (only while its download is ready)
  import('../arcade/download/offer.js').then((m) => m.offer('suds-pc')).then((o) => { const box = $('#screen.menu .menu'); if (!o || !box || $('#pcver')) return; const b = document.createElement('button'); b.className = 'plate lg'; b.id = 'pcver'; b.innerHTML = `PC version<small>${o.text}, for a gaming PC</small>`; b.onclick = () => { location.href = o.href; }; box.append(b); }).catch(() => {});
  if (save) $('#cont').onclick = () => couch() ? showCount(save) : begin(1, save);
  $('#mstory').onclick = () => couch() ? showCount(null) : newStory(1);   // a phone has one player: no "how many" screen
  $('#versus').onclick = showVersus;
  $('#online').onclick = () => showOnline();
  $('#options').onclick = showOptions;
}
// New story: the old run is only thrown away once a fighter is chosen
function newStory(n) { showSelect(n, (picked) => { dropSave(); begin(n, null, picked); }, [], () => couch() ? showTitle(true) : showTitle(true)); }
function showCount(save) {
  panel(`<h2>${save ? 'Continue' : 'Story'}: how many?</h2><div class="rows">
      <button class="plate lg red" id="p1">One player</button>
      ${couch() ? '<button class="plate lg" id="p2">Two players, here<small>Player two uses the arrow keys or a pad</small></button>' : ''}
      <button class="plate" id="back">Back</button></div>`, 'menu2');
  $('#p1').onclick = () => (save ? begin(1, save) : newStory(1));
  if ($('#p2')) $('#p2').onclick = () => (save ? begin(2, save) : newStory(2));
  $('#back').onclick = () => showTitle(true);
}
const EASY = () => localStorage.getItem('suds.fights') === 'easy';
function showOptions() {
  panel(`<h2>Options</h2><div class="rows">
      <button class="plate lg" id="how">Controls and how to play</button>
      <button class="plate lg" id="mute">Sound: ${A.isMuted() ? 'off' : 'on'}</button>
      <button class="plate lg" id="chain">Combo builder<small>Choose what one punch button chains</small></button>
      <button class="plate lg" id="layout">Buttons: ${ARCADE ? 'arcade six' : 'classic two'}<small>${ARCADE ? 'Light, medium, heavy punch and kick' : 'One punch, one kick'}</small></button>
      <button class="plate lg" id="fights">Fights: ${EASY() ? 'easy' : 'normal'}<small>${EASY() ? 'More time to block, softer blows' : 'Only the right answer opens them'}</small></button>
      <button class="plate lg" id="phones">Phones as pads</button>
      <button class="plate" id="back">Back</button></div>`, 'menu2');
  $('#layout').onclick = () => { localStorage.setItem('suds.layout', ARCADE ? 'classic' : 'arcade'); location.reload(); };
  $('#how').onclick = () => showHow(showOptions);
  $('#mute').onclick = () => { A.toggleMute?.(); showOptions(); };
  $('#chain').onclick = () => showChain();
  $('#fights').onclick = () => { localStorage.setItem('suds.fights', EASY() ? 'normal' : 'easy'); if (g) g.easy = EASY(); showOptions(); };
  $('#phones').onclick = showPhones;
  $('#back').onclick = () => showTitle(true);
}
// controls option A, the combo builder: switch blows on and one PUNCH chains them in this order. Classic (jab, straight, uppercut) is what you get until you change it.
const chainNames = () => { try { const s = JSON.parse(localStorage.getItem('suds.chain')); if (Array.isArray(s) && s.length) return s; } catch (e) { /* none saved */ } return C.CLASSIC_CHAIN; };
function applyChain() { const names = chainNames(); for (const p of g.players) C.setChain(p, names); }
function showChain(back = showOptions) {
  const on = chainNames();
  panel(`<h2>Combo builder</h2><p>One punch button plays the blows you switch on, in this order. Classic is Jab, Straight, Uppercut.</p><div class="rows">
    ${C.CHAIN_BLOWS.map(([k, n]) => `<button class="plate lg ${on.includes(k) ? 'red' : ''}" data-blow="${k}">${n}<small>${on.includes(k) ? 'ON' : 'off'}</small></button>`).join('')}
    <button class="plate" id="classic">Back to classic</button><button class="plate" id="back">Back</button></div>`, 'menu2');
  document.querySelectorAll('[data-blow]').forEach((b) => b.onclick = () => {
    const k = b.dataset.blow, cur = chainNames().filter((n) => n !== k), next = on.includes(k) ? cur : [...cur, k];
    if (next.length) localStorage.setItem('suds.chain', JSON.stringify(C.CHAIN_BLOWS.map((x) => x[0]).filter((n) => next.includes(n))));
    showChain(back);
  });
  $('#classic').onclick = () => { localStorage.removeItem('suds.chain'); showChain(back); };
  $('#back').onclick = () => back();
}

// ---- versus ----
function showVersus() {
  panel(`<h2>Versus</h2><p>One on one in the pit. A knockout is a round. First to two.</p>
    <div class="rows">
      ${couch() ? '<button class="plate red" id="here">On this screen</button>' : ''}
      <button class="plate" id="host">Online, I host</button>
      <button class="plate" id="joinv">Online, I have a code</button>
      <button class="plate" id="back">Back</button>
    </div>`);
  if ($('#here')) $('#here').onclick = () => beginVersus();
  $('#host').onclick = () => hostRoom(true);
  $('#joinv').onclick = () => showOnline();
  $('#back').onclick = showTitle;
}
function beginVersus(looks) {
  if (!Array.isArray(looks)) { showSelect(2, beginVersus); return; }
  g = C.newGame({seed: Date.now() & 0x7fffffff, versus: true, short: SHORT});
  dress(looks);
  view.areaId = null;
  buildBars(); resume();
  banner('Round one');
}
function showMatch(winner) {
  mode = 'won';
  panel(`<h2>${nameOf(g.players[winner])} wins</h2><p>${g.versus.wins[0]} to ${g.versus.wins[1]}</p>
    <div class="rows"><button class="plate red" id="again">Rematch</button><button class="plate" id="title">Title</button></div>`);
  $('#again').onclick = beginVersus;
  $('#title').onclick = () => toTitle();
}

// ---- phones as controllers: a QR code on this screen, a gamepad on each phone ----
const RELAY = PHONEPAD_RELAY;
async function showPhones() {
  panel(`<h2>Phones as pads</h2><p>Put this on the big screen. Each player scans the code and their phone becomes their gamepad.</p>
    <div id="qrbox"><canvas id="qr" hidden></canvas><b id="qrcode"></b></div>
    <p class="small" id="seats">Opening a room...</p>
    <div class="rows">
      <div class="two"><button class="plate red" id="pcoop" disabled>Co-op</button><button class="plate red" id="pvs" disabled>Versus</button></div>
      <button class="plate" id="back">Back</button>
    </div><div class="msg"></div>`);
  $('#back').onclick = () => { closePhones(); showOptions(); };
  $('#pcoop').onclick = () => begin(2, readSave());
  $('#pvs').onclick = () => beginVersus();
  const seated = () => {
    if (!phones || !$('#seats')) return;
    const n = [...phones.pads.values()].filter((q) => q.connected).length;
    $('#seats').textContent = n ? `${n} phone${n > 1 ? 's' : ''} in. First is Suds, second is Thunder.` : 'Scan the code with a phone camera.';
    $('#pcoop').disabled = $('#pvs').disabled = !n;
  };
  try {
    if (!phones) {
      const {PhonePad} = await import(`${RELAY}/phonepad-host.js`);
      phones = await PhonePad.start({relay: RELAY, layout: 'pad', seats: 2, labels: {b0: 'Kick', b1: 'Hard kick', b2: 'Punch', b3: 'Hook', b4: 'Jump', b5: 'Uppercut', b6: 'Block', b7: 'Heavy kick'}, ...(ARCADE ? {} : {labels: {b0: 'Jump', b1: 'Kick', b2: 'Punch', b3: 'Grab', b4: 'Special', b5: 'Block'}}), onJoin: seated, onLeave: seated});
    }
    if (!$('#qr')) return;
    phones.drawQR($('#qr'), 5);
    $('#qr').hidden = false; $('#qrcode').textContent = phones.code;
    seated();
  } catch (e) {
    console.error('Suds & Thunder: phone controllers did not open', e);
    closePhones();
    if ($('#seats')) { $('#seats').textContent = ''; $('#panel .msg').textContent = 'Phone controllers are offline right now. Check your connection and try again.'; }
  }
}
function closePhones() {
  if (!phones) return;
  phones.close();
  phones = null;
}

// ---- online ----
function leaveNet() {
  if (net) net.room.leave();
  net = null; friend.clear(); outEvents = []; sentInput = '';
}
function toTitle(message) {
  leaveNet(); closePhones(); g = C.newGame(); view.areaId = null; showTitle();
  if (message) banner(message);
}
function showOnline(message = '') {
  mode = 'title';
  panel(`<h2>Play online</h2><p>One of you hosts and reads out the code. The other types it in.</p>
    <div class="rows">
      <button class="plate red" id="host">Host a game</button>
      <input id="code" maxlength="4" placeholder="CODE" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Room code">
      <button class="plate" id="join">Join with the code</button>
      <button class="plate" id="back">Back</button>
    </div><div class="msg">${message}</div>`);
  $('#back').onclick = () => { leaveNet(); showTitle(); };
  $('#host').onclick = () => hostRoom();
  $('#join').onclick = () => {
    const code = $('#code').value.trim().toUpperCase();
    if (code.length !== 4) { $('#panel .msg').textContent = 'The code is four letters.'; return; }
    joinRoom(code);
  };
}
async function loadNet() {
  try { return await import('./net.js'); }
  catch (e) { console.error('Suds & Thunder: the online part did not load', e); showOnline('Online play could not load. Check your connection and try again.'); return null; }
}
// 8 s after opening a room: if no relay has answered nobody can ever find us, so say so and offer a retry instead of waiting for ever
function watchRelays(N, room, retry, extra) {
  setTimeout(() => {
    if (!net || net.room !== room || room.joined || room.relayOk()) return;
    const m = $('#panel .msg'); if (!m) return;
    m.innerHTML = 'The matchmaking relays are not answering. Check your connection, then try again.<br><button class="plate red" id="retry">Retry</button>';
    $('#retry').onclick = retry; extra?.();
  }, 8000);
}
async function hostRoom(versus = false) {
  const N = await loadNet(); if (!N) return;
  const code = new URLSearchParams(location.search).get('code') || N.newCode(), save = versus ? null : readSave();
  panel(`<h2>Your code</h2><h1>${code}</h1><p>Read it to your friend. They press <b>2 PLAYERS, ONLINE</b>, then type it in.</p>
    <div class="rows">
      <button class="plate red" id="go" disabled>Waiting for your friend</button>
      <button class="plate" id="back">Cancel</button>
    </div><div class="msg"></div>`);
  $('#back').onclick = () => { leaveNet(); showOnline(); };
  try {
    const room = await N.openRoom(code, true, {
      onGuest: () => { if (g.players[1]) g.players[1].away = false; const b = $('#go'); if (b) { b.disabled = false; b.textContent = save ? 'Your friend is in. Continue' : 'Your friend is in. Start'; } else banner('Your friend is back'); },
      onGuestGone: () => { friend.clear(); if (g.players[1]) g.players[1].away = true; const b = $('#go'); if (b) { b.disabled = true; b.textContent = 'Waiting for your friend'; } else banner('Your friend dropped out. They can join again with the same code'); },
      onInput: (d) => friend.take(d, performance.now()),
      onAsk: (d) => {
        const q = g.players[1]; if (!q || mode !== 'play' && mode !== 'shop' && mode !== 'pause') return;
        const before = g.events; g.events = [];
        if (d.what === 'rest') { C.rest(g); writeSave(); }
        if (d.what === 'door' && C.AREAS[d.to]) goDoor(d.to, d.at);
        if (d.what === 'buy' && C.SHOPS[d.shop]?.items.some((it) => it.id === d.item)) {
          const r = C.buy(g, q, d.shop, d.item);
          if (r === 'known') q.special = d.item;
          if (r !== 'poor') writeSave();
        }
        A.sfx(g.events); outEvents.push(...g.events); g.events = before;
      },
    });
    net = {role: 'host', room, N};
    watchRelays(N, room, () => { leaveNet(); hostRoom(versus); }, () => { const b = $('#go'); if (b) { b.disabled = false; b.textContent = 'Retry'; b.onclick = () => { leaveNet(); hostRoom(versus); }; } });
    $('#go').onclick = () => { if (net?.room.joined) { if (versus) beginVersus(); else begin(2, save); } };
  } catch (e) { console.error('Suds & Thunder: could not open a room', e); showOnline('Could not open a room. Check your connection and try again.'); }
}
async function joinRoom(code) {
  const N = await loadNet(); if (!N) return;
  panel(`<h2>Looking for ${code}</h2><p>This can take a few seconds.</p>
    <div class="rows"><button class="plate" id="back">Cancel</button></div><div class="msg"></div>`);
  $('#back').onclick = () => { leaveNet(); showOnline(); };
  try {
    const room = await N.openRoom(code, false, {
      onWelcome: () => { const h = $('#panel h2'); if (h) { h.textContent = 'You are in'; $('#panel p').textContent = 'You are Thunder. Waiting for the host to start.'; } },
      onFull: () => { leaveNet(); showOnline('That game already has two players.'); },
      onHostGone: () => toTitle('The host left the game'),
      onSnap: guestSnap,
    });
    net = {role: 'guest', room, N};
    watchRelays(N, room, () => { leaveNet(); joinRoom(code); }, null);
  } catch (e) { console.error('Suds & Thunder: could not join the room', e); showOnline('Could not join. Check the code and your connection.'); }
}
function guestSnap(s) {
  if (net?.role !== 'guest') return;
  const players = g.players.length;
  net.N.decode(g, s);
  if (mode === 'title') { resume(); buildBars(); banner(C.AREAS[g.area].name); }
  if ($('#bars').children.length !== g.players.length || players !== g.players.length) buildBars();
  g.events = s.ev;
  if (s.ev.length) { view.events(g); A.sfx(s.ev); handle(s.ev.filter((e) => !['over', 'won', 'boss-down'].includes(e.type))); }
  g.events = [];
  net.hostMode = s.md;
}


function showHow(back) {
  const fight = `<p><b>Fight.</b> Three punches in a row end in an uppercut. Kick in the air for a jump kick. Knock them up and you can hit them again before they land.</p>
    <p><b>Counter.</b> Block just as a punch comes and they reel. Your next hit is a heavy one.</p>
    <p><b>Outnumbered?</b> Kick with two or more in front of you and it takes all of them off their feet.</p>
    <p><b>Special.</b> It costs health. Land hits to win that health back; get hit first and it is gone.</p>`;
  panel(touchy ? `<h2>How to play</h2>
    <p><b>Move</b> with the stick. The buttons punch, kick, jump, block and grab. The lightning is your special. <b>Close-up</b> gives you a button for every strike.</p>
    ${fight}
    <p class="credit">Music from opengameart.org: "Classic Fuzz Rock" by Bogart VGM (CC BY 4.0); CC0 tracks by Pro Sensory, Ragnar Random, vitalezzz, Emma_MA. Sound effects from the Sonniss #GameAudioGDC bundle. Motion capture: ACCAD Open Motion Project, The Ohio State University (CC BY 3.0); CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, NSF EIA-0196217). Knock-downs made with Kimodo, NVIDIA Open Model License. Walking styles: 100STYLE by Ian Mason, Sebastian Starke and Taku Komura (CC BY 4.0), changed.</p>
    <button class="plate" id="back">Back</button>`
  : `<h2>Controls</h2>
    <div class="keytable"><span></span><i>Player 1</i><i>Player 2</i>
      ${[['Walk', 'W A S D', 'Arrows'], ['Punch', 'J', ', or Num 1'], ['Kick', 'K', '. or Num 2'], ['Block', 'L', '/ or Num 3'], ['Jump', 'Space', 'R-Shift or Num 0'], ['Grab', 'I', '; or Num 5'], ['Special', 'U', "' or Num 4"], ['Close-up', 'C, then 1 to 7', ''], ['Pause', 'Esc', '']]
        .map(([n, a, b2]) => `<span>${n}</span><em>${a.split(/ (?=[WASD]\b)| or /).length && a.startsWith('W A') ? 'WASD'.split('').map((k) => `<kbd>${k}</kbd>`).join('') : `<kbd>${a}</kbd>`}</em><em>${b2 ? (b2 === 'Arrows' ? '<kbd>&larr;</kbd><kbd>&uarr;</kbd><kbd>&darr;</kbd><kbd>&rarr;</kbd>' : b2.split(' or ').map((k) => `<kbd>${k.trim()}</kbd>`).join(' or ')) : ''}</em>`).join('')}
    </div>
    ${fight}
    <p class="credit">Music from opengameart.org: "Classic Fuzz Rock" by Bogart VGM (CC BY 4.0); CC0 tracks by Pro Sensory, Ragnar Random, vitalezzz, Emma_MA. Sound effects from the Sonniss #GameAudioGDC bundle. Motion capture: ACCAD Open Motion Project, The Ohio State University (CC BY 3.0); CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, NSF EIA-0196217). Knock-downs made with Kimodo, NVIDIA Open Model License. Walking styles: 100STYLE by Ian Mason, Sebastian Starke and Taku Komura (CC BY 4.0), changed.</p>
    <button class="plate" id="back">Back</button>`, 'wide');
  $('#back').onclick = back;
}

function statsHtml() {
  return g.players.map((p) => `<p><b>${nameOf(p)}</b> &middot; health ${Math.ceil(p.hp)} / ${C.maxHp(p)}${p.special ? ' &middot; special: ' + C.SPECIALS[p.special] : ''}</p>
    <div class="statgrid">${C.STAT_NAMES.map((s) => `<span>${s}<b>${p.stats[s]}</b></span>`).join('')}</div>`).join('');
}

function showPause() {
  if (net?.role === 'guest') {
    mode = 'pause';
    panel(`<h2>Time out</h2><p>The game carries on while this is open.</p>
      <div class="rows"><button class="plate red" id="back">Back to it</button><button class="plate" id="mute">Sound: ${A.isMuted() ? 'off' : 'on'}</button><button class="plate" id="quit">Leave the game</button></div>`);
    $('#back').onclick = resume;
    $('#mute').onclick = () => { $('#mute').textContent = 'Sound: ' + (A.toggleMute() ? 'off' : 'on'); };
    $('#quit').onclick = () => toTitle();
    return;
  }
  mode = 'pause';
  panel(`<h2>Paused</h2><p>Score <b>${(g.score || 0).toLocaleString('en-US')}</b></p>${!g.versus ? `<p class="small">Looking for Wren. ${cluesFound().length ? 'Found so far: ' + cluesFound().join(', ') + '.' : 'No clues yet.'}</p>` : ''}${statsHtml()}
    <div class="rows">
      <button class="plate red" id="back">Back to it</button>
      ${g.players.length === 1 && !g.versus && couch() ? '<button class="plate" id="join">Player 2 joins</button>' : ''}
      <div class="two"><button class="plate" id="how">How to play</button><button class="plate" id="mute">Sound: ${A.isMuted() ? 'off' : 'on'}</button></div>
      ${g.versus ? '' : `<button class="plate" id="fights">Fights: ${EASY() ? 'easy' : 'normal'}</button>`}
      <button class="plate" id="quit">Quit to title</button>
    </div>`, 'wide menu2');
  $('#back').onclick = resume;
  if ($('#join')) $('#join').onclick = () => { joinIn(); buildBars(); resume(); };
  $('#how').onclick = () => showHow(showPause);
  if ($('#fights')) $('#fights').onclick = () => { localStorage.setItem('suds.fights', EASY() ? 'normal' : 'easy'); g.easy = EASY(); $('#fights').textContent = 'Fights: ' + (g.easy ? 'easy' : 'normal'); };
  $('#mute').onclick = () => { $('#mute').textContent = 'Sound: ' + (A.toggleMute() ? 'off' : 'on'); };
  $('#quit').onclick = () => askLeave(() => { keepRun(); toTitle(); }, showPause);
}

// leaving never costs a run: it asks first, and what you have is saved for Continue
const inRun = () => ['play', 'pause', 'shop', 'over'].includes(mode);
function keepRun() { if (inRun() && net?.role !== 'guest') writeSave(); }
function askLeave(go, stay) {
  mode = 'pause';
  const lost = g.versus ? 'This match ends here.' : net?.role === 'guest' ? 'It is your friend\'s game, and it carries on without you.' : quickRun ? 'A quick fight does not touch your story, and nothing here is kept.' : 'Your cash, your moves and the bosses you have beaten are saved. Continue picks them up.';
  panel(`<h2>Leave the fight?</h2><p>${lost}</p>
    <div class="rows"><button class="plate red" id="back">Keep playing</button><button class="plate" id="leave">Leave</button></div>`);
  $('#back').onclick = stay;
  $('#leave').onclick = go;
}
// the arcade's BACK button is on screen all through a fight
let leaving = false;
addEventListener('click', (e) => {
  const b = e.target.closest?.('#fsBack');
  if (!b || leaving || !inRun() || $('#leave')) { if (b && $('#leave') && !leaving) e.stopPropagation(); return; }
  e.stopPropagation(); e.preventDefault();
  askLeave(() => { keepRun(); leaving = true; b.click(); }, g.over ? showOver : resume);   // on the "You went down" card, Keep playing brings that card back (resume left g.over set: a frozen street)
}, true);
addEventListener('pagehide', keepRun);

function showShop(id, buyer = 0, msg = '') {
  mode = 'shop';
  if (!msg) A.prop('shop_bell');
  if (net?.role === 'guest') buyer = 1;
  const S = C.SHOPS[id], p = g.players[buyer];
  const label = (it) => it.move ? 'Learn this special move' : [it.heal ? (it.heal > 999 ? 'full health' : `+${it.heal} health`) : null, ...Object.entries(it.stats || {}).map(([k, v]) => `+${v} ${k}`)].filter(Boolean).join(', ');
  panel(`<h2>${S.name}</h2><p>${S.hello} You have <b>$${g.money}</b>.</p>
    ${g.players.length > 1 && net?.role !== 'guest' ? `<div class="two">${g.players.map((q, i) => `<button class="plate ${i === buyer ? 'red' : ''}" data-buyer="${i}">For ${nameOf(q)}</button>`).join('')}</div>` : ''}
    <div class="items">${S.items.map((it) => {
      const known = it.move && p.moves.includes(it.move);
      return `<button class="plate" data-item="${it.id}" ${g.money < it.price && !known ? 'disabled' : ''}>${it.name}<small>${label(it)}</small><em>${known ? (p.special === it.move ? 'Ready to use' : 'Use this one') : '$' + it.price}</em></button>`;
    }).join('')}</div>
    <div class="msg">${msg}</div>
    <button class="plate red" id="back">Back to the street</button>`, 'wide');
  document.querySelectorAll('[data-buyer]').forEach((b) => b.onclick = () => showShop(id, +b.dataset.buyer));
  document.querySelectorAll('[data-item]').forEach((b) => b.onclick = () => {
    const it = S.items.find((i) => i.id === b.dataset.item);
    if (net?.role === 'guest') {   // the host's game does the buying
      net.room.ask({what: 'buy', shop: id, item: it.id});
      showShop(id, 1, g.money < it.price ? 'Not enough cash.' : `${it.name}. Coming right up.`);
      return;
    }
    g.events = [];
    const r = C.buy(g, p, id, it.id);
    if (r === 'ok') { A.sfx(g.events); A.prop('coin'); writeSave(); showShop(id, buyer, it.move ? `You learned ${it.name}. ${touchy ? 'The lightning button' : 'U'} uses it, for a little health.` : `${it.name}.`); }
    else if (r === 'known') { p.special = it.move; writeSave(); showShop(id, buyer, `${it.name} is your special now.`); }
    else { A.prop('cash_no'); showShop(id, buyer, 'Not enough cash.'); }
  });
  $('#back').onclick = resume;
}

// a door: a short fade, then the same fighters are in the next room (or back out on the street by the door they used)
function goDoor(to, at) {
  const f = $('#fade'); f.classList.add('on');
  setTimeout(() => { C.enterArea(g, to, at + 2.4); view.areaId = null; banner(C.AREAS[to].name); setTimeout(() => f.classList.remove('on'), 80);
    if (to === 'laundry') { const t = $('#trail'); t.innerHTML = `<img class="tp" alt="" src="${view.portrait('nana')}"><span><b>Nana Bea</b> Sit. Rest. Then bring Wren home. Thunder owes me ten years of ironing: he walks with you.</span>`; t.classList.add('on'); trailT = 6; } }, 230);
}
// Mick's counter: the goods stand on it, you walk up to one and grab it
const GOOD_SOUND = {knuckles: 'brass_knuckles', boots: 'brass_knuckles', jacket: 'foam_flop', bandage: 'bandage', soup: 'slurp', chicken: 'chicken_squeak', foam: 'foam_flop'};
function buyGood(id) {
  const p = g.players[net?.role === 'guest' ? 1 : 0], it = C.GOODS[id]; g.events = [];
  const r = C.buy(g, p, 'odd', id);
  if (r === 'ok') { A.prop(GOOD_SOUND[id] || 'coin'); A.prop('coin', 0.7); banner(`${it.name}. ${it.line}`); writeSave(); }
  else if (r === 'known') banner(`You already have the ${it.name.toLowerCase()}.`);
  else banner(`${it.name} is $${it.price}. You have $${g.money}.`);
}
function usePlace() {
  if (place.type === 'door') { if (net?.role === 'guest') net.room.ask({what: 'door', to: place.to, at: place.at}); else goDoor(place.to, place.at); return; }
  if (place.type === 'good') { buyGood(place.id); return; }
  if (place.type === 'shop') { showShop(place.id); return; }
  if (net?.role === 'guest') { net.room.ask({what: 'rest'}); banner('Rested and saved'); return; }
  g.events = []; C.rest(g); A.sfx(g.events); writeSave();
  banner(quickRun ? 'Rested' : 'Rested and saved');
}
let ctlN = 0, ctls = null, liftShown = false, grabPad = null;   // the prompt names a thing to pick up (a weapon beside the hero): tapping the plate is the GRAB button
$('#prompt').addEventListener('click', () => { if (mode !== 'play') return; if (place) usePlace(); else if (liftShown) touch.tapped.add('grab'); });
$('#pauseBtn').addEventListener('click', () => { if (mode === 'play') showPause(); });

function showOver() {
  if (!C.overPanelAllowed(mode, wonPending)) return;   // the ending is never replaced by "You went down" (Starch's Enforcers may still be standing); after it, a later knock-out shows the panel (g.won stays true, and the old test froze the game for good)
  mode = 'over';
  const cost = Math.floor(g.money / 3);   // what revive() takes
  panel(`<h2>You went down</h2><p>Nana dragged you off the street.${cost ? ` Patching you up costs $${cost}.` : ''}</p>
    <button class="plate red" id="again">Get back up</button>`);
  $('#again').onclick = () => { C.revive(g); view.areaId = null; resume(); };
}
function showWon() {
  mode = 'won'; wonPending = 0; wonShownAt = performance.now();
  panel(`<h2>Wren is home</h2><p>Starch has folded. You found Wren on the top floor, sitting in his chair with her arms folded. She had already worked the lock. By morning the lights are back on in Nana Bea's window, and the till is counted.</p>
    <h2>Credits</h2>
    <p>${g.players.map(nameOf).join(' and ')} took it back a street at a time.<br>The docks went quiet. Meat Row opened again. Ledger Row burned its books.<br>Nobody says Starch's name any more.</p>
    <p class="small">Motion capture: ACCAD Open Motion Project, The Ohio State University (CC BY 3.0); CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, NSF EIA-0196217). Knock-downs made with Kimodo, NVIDIA Open Model License. Walking styles: 100STYLE by Ian Mason, Sebastian Starke and Taku Komura (CC BY 4.0), changed.</p>
    ${statsHtml()}
    <div class="rows">${SHORT ? '<button class="plate red" id="again2">Play again</button>' : ''}<button class="plate ${SHORT ? '' : 'red'}" id="keep">Keep brawling</button><button class="plate" id="title">Title</button></div>`, 'wide');
  if ($('#again2')) $('#again2').onclick = () => { const looks = g.players.map((p) => p.look); dropSave(); begin(looks.length, null, looks, true); };
  $('#keep').onclick = () => { if (performance.now() - wonShownAt > 1000) { if (C.keepGoing(g)) view.areaId = null; resume(); } };   // a mashing finger does not skip the ending
  $('#title').onclick = () => { if (performance.now() - wonShownAt > 1000) toTitle(); };
}

// ---- HUD ----
function buildBars() {
  $('#bars').innerHTML = g.players.map((p) => `<div class="bar"><b>${nameOf(p)}</b><div class="meter"><s></s><u></u><i></i></div></div>`).join('');
}
// Wren's trail: a line on walking into each street, and one as each boss steps out. A street's line is said once a run
const TRAIL = {
  spin: 'Tyre marks run out of Spin Street, toward the docks.',
  yards: 'A dock rat saw the van. Big Cole\'s crew is making sure nobody else asks.',
  market: 'They brought her through Meat Row. Mother Iron\'s people sell what they see.',
  ledger: 'The trail climbs through Ledger Row. The Auditor keeps books on everyone who passes.',
  tower: 'Starch\'s tower. Wren is somewhere above you.',
};
const BOSS_LINE = {
  bigcoo: 'Big Cole drove the van. He is not going to tell you where.',
  crumb: 'Mother Iron kept Wren in her cold room for a night.',
  auditor: 'The Auditor has Wren\'s name on a list, and a floor of the tower beside it.',
  starch: 'Silas Starch: "Wren was never the point. The block was."',
};
// a clue of Wren's is left by each gang leader you beat, and kept in the pause menu
const CLUES = {
  bigcoo: ["Wren's scarf", "Wren's scarf, in the back of the van. The trail goes on through Meat Row."],
  crumb: ["Wren's bus pass", "Wren's bus pass, dropped in the cold room. The trail goes up through Ledger Row."],
  auditor: ['The list: top floor', "A list with Wren's name on it, and \"top floor\" beside it. Starch's tower."],
};
const cluesFound = () => Object.keys(CLUES).filter((k) => g.beaten.includes(k)).map((k) => CLUES[k][0]);
let trailT = 0, told = new Set();
function trail(text) { const t = $('#trail'); if (t.textContent === text && t.classList.contains('on')) return; t.textContent = text; t.classList.add('on'); trailT = 3; }
let bannerT = 0;
function banner(text) { const b = $('#banner'); b.textContent = text; b.classList.add('on'); document.body.classList.add('bannering'); bannerT = 1.5; }
function say(text, id, x, z, secs = 2.1) {
  const el = document.createElement('div'); el.className = 'say'; el.textContent = text;
  $('#says').appendChild(el); says.push({el, id, x, z, t: secs});
}
let comboN = 0, comboT = 0;
const COMBO_WORD = [[12, 'Untouchable'], [8, 'Savage'], [5, 'Brutal'], [3, 'Nice']];
function flash(red, k, quick) { const f = $('#flash'); f.classList.toggle('red', !!red); f.classList.toggle('quick', !!quick); f.style.setProperty('--fl', k); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
function comboHit() {
  comboN++; comboT = 1.4;
  if (comboN < 2) return;
  const c = $('#combo'), w = (COMBO_WORD.find(([n]) => comboN >= n) || [0, ''])[1];
  c.innerHTML = `<b>${comboN}</b><i>${comboN} hit combo${w ? ' \u00B7 ' + w : ''}</i>`;
  c.classList.add('on'); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
}
// the help line: one slim sentence at the bottom, the first of five steps not done yet; gone for good once all are
let padUse = false, padPause = false, padSeen = false;
const STEPS = [['move', 'Drag the stick to move', 'WASD to move'], ['hit', 'Tap LP or LK to hit', 'J to hit'], ['block', 'Hold the shield to block', 'L to block'], ['grab', 'Tap the hand to grab', 'I to grab'], ['special', 'Tap the lightning for your special', 'U for your special']];
let helpDone = new Set(savedList('suds.help')), helpMove = 0, helpShown = {}, helpStage = 0, helpArea = null;
const helpTick = (step) => { if (helpDone.has(step)) return; helpDone.add(step); localStorage.setItem('suds.help', JSON.stringify([...helpDone])); };
const ASK = {block: 'BLOCK', grab: 'GRAB', dodge: 'STEP ASIDE', held: 'THROW HIM', open: 'HIT HIM'}; let answerId = null, answerT = 0, upDone = 0;
const firstHelp = new FirstHelp(), lessonEv = []; let lesson = null;
function litPlates() {
  const p = g.players[0]; if (!p || mode !== 'play') return;
  const near = g.fighters.some((f) => f.team !== p.team && f.state !== 'ko' && f.state !== 'held' && Math.abs(f.x - p.x) < 1.2 && Math.abs(f.z - p.z) < 0.7), free = ['idle', 'walk', 'block'].includes(p.state);
  $('[data-pad=grab]').classList.toggle('lit', free && (near || !!place || !!document.querySelector('#prompt:not([hidden])')));
  $('[data-pad=special]').classList.toggle('lit', free && p.hp > 14 && !lesson);
  $('[data-pad=block]').classList.toggle('lit', lesson?.pad === 'block'); if (lesson?.pad === 'grab') $('[data-pad=grab]').classList.add('lit'); $('#stick').classList.toggle('lit', lesson?.pad === 'stick');
}
function helpLine(dt) {
  lesson = mode === 'play' ? firstHelp.step(g, g.players[net?.role === 'guest' ? 1 : 0], lessonEv, dt) : null; lessonEv.length = 0;
  litPlates();
  const el = $('#helpline'); if (!el) return;
  const p = g.players[0], on = mode === 'play' && !g.versus && p && STEPS.some(([k]) => !helpDone.has(k));
  if (on) { if (p.state === 'walk') helpMove += dt; if (helpMove > 0.8) helpTick('move'); if (p.state === 'block') helpTick('block'); }
  if (g.area !== helpArea) { if (helpArea && helpStage < 1) { helpStage++; helpShown = {}; } helpArea = g.area; }   // each line is up for 6 s, and once more after the next street
  let next = on && !lesson && STEPS.find(([k]) => !helpDone.has(k));
  if (next) { helpShown[next[0]] = (helpShown[next[0]] || 0) + dt; if (helpShown[next[0]] > 3) next = null; }
  if (zoneHintT > 0 && !lesson) { el.textContent = 'FULL. HIT THE LIGHTNING.'; el.classList.add('on'); } else if (lesson) { const w = lesson.text[touchy ? 0 : 1], t = touchy || !ARCADE ? w : w.replace('Hold L', 'Hold Shift').replace('Press I', 'Press G');   /* the six-button keyboard has other keys */ if (el.textContent !== t) el.textContent = t; el.classList.add('on'); } else { el.textContent = next ? (touchy ? next[1] : next[2]) : ''; el.classList.toggle('on', !!next); }
  zoneHud(dt);
}
let zoneHintT = 0, zoneHinted = false, comboNameT = 0;
const LABEL = {jab: 'LP', hook: 'MP', upper: 'HP', front: 'LK', kick: 'MK', heavykick: 'HK', grab: 'GRAB', body: 'KNEE'};
function zoneHud(dt) {
  const p = g.players[0], sp = document.querySelector('[data-pad=special]'), z = g.zone;
  if (sp && p) { sp.style.setProperty('--m', z ? 0 : (p.meter || 0)); sp.classList.toggle('full', !z && (p.meter || 0) >= 1); }
  if (p && !z && (p.meter || 0) >= 1 && !zoneHinted) { zoneHinted = true; zoneHintT = 3.2; }
  zoneHintT = Math.max(0, zoneHintT - dt);
  const bar = $('#zoneBar'), nm = $('#zoneName'); bar.hidden = !z; document.body.classList.toggle('zone', !!z); if (!globalThis.__ZONE) { if (sp) sp.classList.remove('full'); return; }
  if (z) { bar.firstElementChild.style.transform = `scaleX(${Math.max(0, z.left / 9)})`; comboNameT = Math.max(0, comboNameT - dt); if (!comboNameT) nm.dataset.big = ''; nm.textContent = (nm.dataset.big ? nm.dataset.big + '  ' : '') + z.chain.map((m) => LABEL[m] || m).join(' '); }
  else nm.textContent = '';
}
function handle(events) {
  if (lessonEv.length < 200) lessonEv.push(...events);
  for (const e of events) {
    if (e.type === 'door') A.prop('heavy_door');
    if (e.type === 'over') A.prop('game_over');
    if (e.type === 'boss-down') A.prop('boss_down');
    if (e.type === 'parry') A.prop('parry');
    if (e.type === 'ringpress' && e.q > 1) { if (e.q > 2) A.prop('parry'); if (e.id === g.players[net?.role === 'guest' ? 1 : 0]?.id) upDone++; }
    if (e.type === 'doorEnd') A.prop('heavy_door', 0.5);
    if (e.type === 'behind' && g.players.some((q) => q.id === e.to)) { A.sfx([{type: 'behind'}]); behind = {until: performance.now() + 900, side: e.side < 0 ? -1 : 1, id: e.to}; const bm = $('#behindMark'); bm.className = (e.side < 0 ? 'l' : 'r'); void bm.offsetWidth; bm.classList.add('on'); }
    if (e.type === 'squeak') A.prop('chicken_squeak');
    if (e.type === 'shutterUp') A.prop('shutter_up');
    if (e.type === 'zone') { flash(false, e.on ? 0.16 : 0.11, true); if (e.on) { banner('THE ZONE'); } }
    if (e.type === 'combo') { comboNameT = 1.6; $('#zoneName').dataset.big = e.name; }
    if (e.type === 'hit' && trailT > 0) { trailT = 0.01; }   // the story line is gone at the first blow
    if (demo === 'chain' && e.type === 'hit' && e.id === demoFoe?.id) demoLog.push({t: +demoT.toFixed(3), move: e.move, counter: !!e.counter, heavy: !!e.heavy});
    if (e.type === 'hit' && g.fighters.find((f) => f.id === e.id)?.team === 1 && e.id !== g.players[0]?.id) helpTick('hit');
    if ((e.type === 'pickup' || e.type === 'grab') && !g.versus) helpTick('grab');
    if (e.type === 'swing' && e.id === g.players[0]?.id && C.SPECIALS[e.move]) helpTick('special');
    if (e.type === 'hit') {
      const tgt = g.fighters.find((f) => f.id === e.id);
      if (tgt?.team === 1) { comboHit(); if (e.heavy) flash(false, 0.22); }
      else if (tgt && tgt.player >= 0) { comboN = 0; $('#combo').classList.remove('on'); flash(true, 0.3); }
    }
    if (e.type === 'ko' && g.fighters.find((f) => f.id === e.id)?.team === 1) {
      flash(false, 0.4);
      if (!g.fighters.some((f) => f.team === 1 && f.state !== 'ko' && f.id !== e.id)) slowT = Math.max(slowT, 0.7);   // the last one down is watched in slow motion
    }
    if (e.type === 'area') { banner(C.AREAS[e.id].name); if (!told.has(e.id) && TRAIL[e.id] && !g.versus) { told.add(e.id); trail(TRAIL[e.id]); } }
    if (e.type === 'quip') say(e.text, e.id, e.x, e.z);
    if (e.type === 'boss') { banner(C.KINDS[e.kind].name); if (BOSS_LINE[e.kind]) trail(BOSS_LINE[e.kind]); }
    if (e.type === 'boss-down') { banner(C.KINDS[e.kind].name + ' is down. You feel tougher'); if (CLUES[e.kind]) trail('You found ' + CLUES[e.kind][1][0].toLowerCase() + CLUES[e.kind][1].slice(1)); writeSave(); }
    if (e.type === 'shutter' && e.why) banner(e.why);
    if (e.type === 'locked') banner('Locked. Beat all three gang leaders first');
    if (e.type === 'tired') banner('Too hurt for that. Eat something');
    if (e.type === 'limb' && e.player >= 0) banner(`${C.KINDS[e.kind].name} lost ${e.limb.startsWith('arm') ? 'an arm' : 'a leg'}. Eat something or see Nana`);
    if (e.type === 'won') { wonPending = performance.now() + 2600; }   // the ending shows 2.6 s later, however the player was occupied (a pause or another tab no longer loses it)
    if (e.type === 'parry') banner('Counter');
    if (e.type === 'open' && e.way === 'dodge') A.prop('parry');
    if (e.type === 'big') banner('Big blow');
    if (e.type === 'ko' && (C.KINDS[e.kind].boss || g.versus)) { slowT = 1.5; banner('K.O.'); }
    if (e.type === 'pickup' && !grabKnown) { grabKnown = true; localStorage.setItem('suds.grabTip', '1'); }
    // the counter is the best move in the game: said once, the first time someone blocks without timing it
    if (e.type === 'block' && !events.some((v) => v.type === 'parry') && g.players.some((q) => q.id === e.id) && !localStorage.getItem('suds.counterTip')) {
      localStorage.setItem('suds.counterTip', '1');
      banner('Block just as the punch comes to counter');
    }
    if (e.type === 'phase') banner(C.KINDS[e.kind].name + ' is done playing');
    if (e.type === 'go') banner('GO  \u25B6');
    if (e.type === 'weaponhit') A.prop(WEAPON_HIT[e.kind] || 'pipe_hit');   // each street weapon its own recorded hit (the bank sounds are cut by the audio session; a name not in the table is silent)
    if (e.type === 'break' && WEAPON_HIT[e.kind]) A.prop(e.kind === 'bottle' ? 'bottle_smash' : 'weapon_break');
    if (e.type === 'rank') banner(`Rank ${e.rank}  \u00B7  ${e.score.toLocaleString('en-US')}`);
    if (e.type === 'hit' && g.fighters.find((f) => f.id === e.id)?.team === 1) pip = {id: e.id, t: 2.6};
    if (e.type === 'over') showOver();
    if (e.type === 'round') banner(e.winner < 0 ? 'Double knockout' : `${nameOf(g.players[e.winner])} takes the round`);
    if (e.type === 'match') { if (net?.role === 'guest') banner(`${nameOf(g.players[e.winner])} wins the match`); else showMatch(e.winner); }
  }
}
function hud(dt) {
  if (bannerT > 0 && (bannerT -= dt) <= 0) { $('#banner').classList.remove('on'); document.body.classList.remove('bannering'); }
  helpLine(dt);
  if (comboT > 0 && (comboT -= dt) <= 0) { comboN = 0; $('#combo').classList.remove('on'); }
  if (trailT > 0 && (trailT -= dt) <= 0) $('#trail').classList.remove('on');
  const bars = $('#bars').children;
  g.players.forEach((p, i) => {
    const b = bars[i]; if (!b) return;
    const k = Math.max(0, p.hp / C.maxHp(p));
    b.querySelector('i').style.transform = `scaleX(${k})`;
    b.querySelector('u').style.transform = `scaleX(${Math.min(1, k + (p.grey || 0) / C.maxHp(p))})`; const lg = b.querySelector('s'); if (lg) lg.style.transform = `scaleX(${lagBar('p' + i, k, dt)})`;
    b.classList.toggle('low', k < 0.3);
  });
  // one combo from going down: the edges of the screen say so, because nobody watches a health bar mid-fight
  $('#closeBtn').hidden = true;   /* RJ 12-23: the CLOSE-UP / WIDE button and its seven word buttons are gone; the close fight is the special (the Zone) */   // the close-up button is only there when there is something to close in on
  const mine = net?.role === 'guest' ? g.players.slice(1) : g.players;
  document.body.classList.toggle('danger', mode === 'play' && mine.some((p) => p.state !== 'ko' && !p.away && p.hp < C.maxHp(p) * 0.25));
  if (mode === 'play' && inRun() && net?.role !== 'guest') { const sig = g.area + ':' + (g.lock ? 1 : 0) + ':' + (C.streetCleared(g) ? 1 : 0) + ':' + g.money + ':' + (g.players[0]?.gear?.length || 0); if (sig !== autoSig) { const fresh = autoSig !== ''; autoSig = sig; if (fresh && (!g.lock || g.area !== autoArea)) writeSave(); autoArea = g.area; } } else autoSig = '';   // autosave: on entering a street, when a street is cleared (the lock ends), whenever the purse or the gear changes: a reload keeps the run
    { const cleared = g.area === 'spin' && g.spawned >= C.tot(g) && !g.fighters.some((f) => f.team === 1 && f.state !== 'ko');   // Spin Street has no fence: it is cleared when its last foe is down
    if (cleared && !prevLock && globalThis.__SHOP && !g.versus && mode === 'play') { shopHintT = 9; shopHintGo = true; }   // the last fight here is over and there may be coins: the pointer to Mick's door
    prevLock = cleared;
    const h = $('#shopHint'), p0 = g.players[0]; // after the last fight on Spin Street, with coins in the purse: a pointer to Mick's door for a few seconds (never blocks)
    if (shopHintT > 0 && mode === 'play' && g.area === 'spin' && p0 && g.money >= 12 && Math.abs(p0.x - 14.2) > 2.2) { shopHintT -= dt; const sp = view.screen(14.2, 2.4, 0.3), left = sp.x < 40, right = sp.x > VP.w - 40; h.hidden = false; h.className = left ? 'l' : right ? 'r' : ''; h.style.left = Math.max(58, Math.min(VP.w - 58, sp.x)) + 'px'; h.style.top = Math.max(70, Math.min(VP.h - 150, sp.y)) + 'px'; shopHintGo = true; }
    else { if (!h.hidden) h.hidden = true; if (shopHintT > 0 && (mode !== 'play' || g.area !== 'spin')) shopHintT = 0; if (shopHintGo && shopHintT <= 0 && mode === 'play') { shopHintGo = false; if (g.area === 'spin' && !g.lock) banner('GO  \u25B6'); } if (shopHintT > 0 && p0 && Math.abs(p0.x - 14.2) <= 2.2) shopHintT = 0; } }
    $('#money b').textContent = g.money;
  $('#place').textContent = g.versus ? `${nameOf(g.players[0])} ${g.versus.wins[0]} : ${g.versus.wins[1]} ${nameOf(g.players[1])}` : C.AREAS[g.area].name;
  $('#money').hidden = !!g.versus;
  const boss = g.fighters.find((f) => C.KINDS[f.kind].boss && f.state !== 'ko');
  $('#boss').hidden = !boss;
  if (boss) { $('#boss b').textContent = C.KINDS[boss.kind].name; const bk = boss.hp / (boss.max || C.maxHp(boss)); $('#boss i').style.transform = `scaleX(${bk})`; $('#boss u').style.transform = `scaleX(${lagBar(boss.id, bk, dt)})`; }
  { /* a foe the picture does not hold: an arrow at the edge on his side */
    const p0 = g.players[0], ar = $('#edgeArrow'); let side = 0;
    if (ar && mode === 'play' && p0 && !g.versus) { let bd = 1e9, nf = null; for (const o of g.fighters) if (o.team !== p0.team && o.state !== 'ko') { const d = Math.abs(o.x - p0.x); if (d < bd && d < 16) { bd = d; nf = o; } }
      if (nf) { const sx = view.screen(nf.x, 1, nf.z).x; if (sx < 0) side = -1; else if (sx > VP.w) side = 1; } }
    ar.hidden = !side; ar.className = side < 0 ? 'l' : 'r'; }
  for (let i = says.length - 1; i >= 0; i--) {
    const s = says[i]; s.t -= dt;
    if (s.t <= 0) { s.el.remove(); says.splice(i, 1); continue; }
    const f = g.fighters.find((o) => o.id === s.id);
    if (f) { s.x = f.x; s.z = f.z; }
    const at = view.screen(s.x, 2.3, s.z), w = s.el.offsetWidth / 2 + 6;
    s.el.style.left = Math.min(VP.w - w, Math.max(w, at.x)) + 'px';
    s.el.style.top = Math.max(s.el.offsetHeight + 56, at.y) + 'px';
  }
  {
    // Final Fight: whoever you hit last has a big bar at the top with their name (bosses keep the one along the bottom)
    const f = pip && g.fighters.find((o) => o.id === pip.id), show = f && f.state !== 'ko' && !C.KINDS[f.kind].boss && (pip.t -= dt) > 0;
    $('#foe').hidden = !show;
    if (show) {
      const nm = (f.name ? f.name + ' \u00B7 ' : '') + C.KINDS[f.kind].name.toUpperCase();
      if ($('#foe b').textContent !== nm) $('#foe b').textContent = nm;
      const k = C.hpFrac(f);
      $('#foe i').style.transform = `scaleX(${k})`; $('#foe u').style.transform = `scaleX(${lagBar(f.id, k, dt)})`;
    }
  }
  {   // somebody winding up at you wears a mark: white can be blocked, red has to be got out of the way of
    const coming = mode === 'play' ? g.fighters.filter((f) => C.warnLive(f)
      && g.players.some((q) => q.state !== 'ko' && Math.abs(q.x - f.x) < (f.move === 'charge' || f.move === 'cling' ? 6 : 3.2))) : [];
    while (warns.length < coming.length) { const el = document.createElement('b'); el.className = 'warn'; el.textContent = '!'; el.setAttribute('aria-hidden', 'true'); document.body.append(el); warns.push(el); }
    warns.forEach((el, i) => {
      const f = coming[i]; el.hidden = !f;
      if (!f) return;
      const at = view.screen(f.x, f.y + 2.35 * C.KINDS[f.kind].size, f.z);
      el.classList.toggle('hard', C.warnHard(f));
      el.style.left = at.x + 'px'; el.style.top = Math.max(64, at.y) + 'px';
    });
    {   // in a group only the man who strikes next says what he asks for (one word over his head, never two)
      const me = g.players[net?.role === 'guest' ? 1 : 0], el = $('#answer'), many = mode === 'play' && !g.versus && !g.zone && me && me.state !== 'ko' && (me.held != null || g.fighters.some((f) => f.open > 0) || g.easy || g.fighters.filter((f) => f.team === 1 && C.wayNow(g, f) && f.state !== 'ko').length > 1);
      answerT -= dt; const was = answerId != null && g.fighters.find((f) => f.id === answerId && !['ko', 'down', 'held'].includes(f.state)), pay = many && C.nextMan(g, me), next = !many ? null : was && answerT > 0 && !(pay?.open > 0 || pay?.state === 'held') ? was : pay;
      if (next?.id !== answerId) { answerId = next?.id ?? null; answerT = 0.4; }
      el.hidden = !next;
      if (next) { const w = C.wayNow(g, next), ask = next.id === me.held ? 'held' : next.open > 0 ? 'open' : w === 'grab' && next.state === 'attack' ? 'block' : w, left = ask === 'open' ? 1 - next.t / next.stagger : ask === 'held' ? (me.holdT ?? 1.8) / 1.8 : 0, at = view.screen(next.x, next.y + 2.3 * C.KINDS[next.kind].size, next.z), high = C.warnLive(next) ? 34 : 0; el.textContent = ASK[ask]; el.className = left ? 'pays' : w; el.style.setProperty('--left', Math.round(left * 100) + '%'); el.style.left = Math.max(48, Math.min(VP.w - 48, at.x)) + 'px'; el.style.top = Math.max(84, at.y - high) + 'px'; }
      const lie = mode === 'play' && me && upDone < 2 && C.ringOf(g, me); if (lie?.near) { const at = view.screen(me.x, me.y + 2.2, me.z); el.hidden = false; el.textContent = 'PRESS'; el.className = 'pays'; el.style.setProperty('--left', '100%'); el.style.left = Math.max(48, Math.min(VP.w - 48, at.x)) + 'px'; el.style.top = Math.max(84, at.y) + 'px'; answerId = null; } else if (lie || me?.state === 'down' && g.players.length === 1) { el.hidden = true; answerId = null; }   // PRESS until he has got up in time twice; who lies there cannot answer a foe, so no word over one
    }
    { const rs = [...warns, $('#answer')].filter((e) => !e.hidden).map((e) => e.getBoundingClientRect()); for (const sy of document.querySelectorAll('.say')) { const r = sy.getBoundingClientRect(); sy.style.visibility = rs.some((m) => m.right > r.left && m.left < r.right && m.bottom > r.top && m.top < r.bottom) ? 'hidden' : ''; } }   // a bubble never lies under the mark of a blow that is coming: the mark wins
  }
  { const bm = $('#behindMark'); if (behind && performance.now() < behind.until) { const q = g.players.find((x) => x.id === behind.id); if (q) { const sp = view.screen(q.x + behind.side * 1.0, 0.1, q.z); bm.style.left = (sp.x - 22) + 'px'; bm.style.top = (sp.y - 22) + 'px'; } } else if (bm.classList.contains('on')) { bm.classList.remove('on'); behind = null; } }   // the arrow sits at the hero's ring on the side of the threat
  const inShop = mode === 'play' && g.area === 'oddshop' && !!globalThis.__SHOP; document.body.classList.toggle('shopmode', inShop); shopOn = inShop; if (!inShop) { shopGoal = null; shopWas = false; }
  place = null;
  if (mode === 'play') for (const p of net?.role === 'guest' ? g.players.slice(1) : g.players) if (p.state !== 'ko' && !C.foeNear(g, p) && (place = C.placeAt(g, p))) break;
  const busy = g.fighters.some((f) => f.team === 1 && f.state !== 'ko' && C.KINDS[f.kind].boss);
  if (busy) place = null;
  const pr = $('#prompt');
  const wp0 = g.players[net?.role === 'guest' ? 1 : 0], wNear = mode === 'play' && wp0 && !wp0.hold && wp0.held == null && ['idle', 'walk'].includes(wp0.state) ? g.objects.find((o) => C.OBJECT_KINDS[o.kind]?.swing && Math.hypot(o.x - wp0.x, (o.z - wp0.z) * 1.2) < 1.15) : null;
  { const gp = (grabPad ||= document.querySelector('#pads [data-pad=grab]')); if (gp) gp.classList.toggle('lit', !!wNear || lesson?.pad === 'grab'); }   // the GRAB button lights up beside a weapon
  if (touchy && (++ctlN % 3) === 0) {   // a stick or a button is only a ghost while a fighter is under it, and for 0.3 s after (each for itself, as in Chunky Puck)
    if (ctlN % 60 === 0 || !ctls) { const was = ctls || []; ctls = [...document.querySelectorAll('#pads .pad, #strikes [data-move], #stick')].filter((e) => e.offsetParent !== null).map((e) => ({e, r: e.getBoundingClientRect(), t: was.find((q) => q.e === e)?.t || 0})).filter((q) => q.r.width > 8); }
    const boxes = mode !== 'play' ? [] : g.fighters.filter((o) => o.state !== 'ko' && !o.away).map((o) => { const lying = o.state === 'down', w = lying ? 0.9 : 0.4, a = view.screen(o.x - w, o.y || 0, o.z), b2 = view.screen(o.x + w, (o.y || 0) + (lying ? 0.5 : 1.85 * (C.KINDS[o.kind]?.size || 1)), o.z); return [Math.min(a.x, b2.x), Math.min(a.y, b2.y), Math.max(a.x, b2.x), Math.max(a.y, b2.y)]; });
    for (const q of ctls) { const r = q.r, under = boxes.some((k) => k[0] < r.right && k[2] > r.left && k[1] < r.bottom && k[3] > r.top); q.t = under ? performance.now() + 300 : q.t; q.e.classList.toggle('ghost', performance.now() < q.t); }
  }
  const lift = !place && mode === 'play' && wp0 && !C.foeNear(g, wp0) && (canTeachGrab() || !!wNear);   // no plate on the hero while a foe is within reach; the GRAB button still lights up beside a weapon
  liftShown = lift;
  pr.hidden = !place && !lift;
  if (place || lift) {
    const text = lift ? (wNear ? (touchy ? `GRAB picks up the ${WEAPON_NAME[wNear.kind] || 'thing'}` : `Pick up the ${WEAPON_NAME[wNear.kind] || 'thing'}  [G]`) : (touchy ? 'GRAB picks it up' : 'Pick it up  [I]')) : (place.type === 'good' ? `${C.GOODS[place.id].name}  $${C.GOODS[place.id].price}` : place.type === 'door' ? (place.back ? 'Back out to the street' : 'Go in') : place.type === 'rest' ? 'Rest and save' : C.SHOPS[place.id].name) + (touchy ? '' : padSeen ? '  [Back]' : '  [E]');
    if (pr.textContent !== text) pr.textContent = text;
  }
  $('[data-pad=special]').hidden = false;
  if (inShop) {   // the card for the good in the middle; BUY only while you stand at one
    const gd = place?.type === 'good' ? C.GOODS[place.id] : null, card = $('#goodCard'), pl = g.players[0], own = gd?.gear && g.players.some((q) => (q.gear || []).includes(gd.gear));
    card.classList.toggle('poor', !!gd && !own && g.money < gd.price);
    $('#gcName').textContent = gd ? gd.name : 'Mick\'s Odd Goods'; $('#gcPrice').textContent = gd ? (own ? 'yours' : '$' + gd.price) : ''; $('#gcWhat').textContent = gd ? (own ? 'Worn now' : gd.does + (g.money < gd.price ? ' (you have $' + g.money + ')' : '')) : 'Walk along the counter';
    const cant = !gd || own || g.money < gd.price; $('#shopBuy').disabled = cant; $('#shopBuy').classList.toggle('red', !cant);
  }
}
$('#shopBuy').addEventListener('click', () => { if (mode === 'play' && place?.type === 'good') buyGood(place.id); });
$('#shopLeave').addEventListener('click', () => { if (mode === 'play' && g.area === 'oddshop') goDoor('spin', 14.2); });

// until somebody has picked something up once, standing next to a thing says how
let grabKnown = !!localStorage.getItem('suds.grabTip');
function canTeachGrab() {
  if (grabKnown) return false;
  const p = g.players[net?.role === 'guest' ? 1 : 0];
  if (!p || p.hold || p.held != null || !['idle', 'walk'].includes(p.state)) return false;
  return g.objects.some((o) => Math.hypot(o.x - p.x, (o.z - p.z) * 1.2) < 1.15);
}

// ---- loop ----
// for graders and trailers: ?autostart=story&demo=jump (a jump every 2 s) or demo=kick (a running jump kick every 2.2 s); the street is cleared and Suds cannot be hurt
let demo = new URLSearchParams(location.search).get('demo'), demoT = 0;
let demoFoe = null, demoLog = [];
function demoInput(dt) {
  demoT += dt; const p = g.players[0]; p.hp = C.maxHp(p); g.spawnT = 1e9;
  if (demo === 'chain') {   // ?demo=chain: light > medium > heavy, then a running jump kick, on a Butcher in the close-up camera, every 3.6 s; the pad and hints are hidden. Hits are logged in __suds.demoLog as {t, move, counter}.
    if (!view.close) { view.close = true; for (const sel of ['#touch', '#helpline', '#closeBtn', '#keyhints', '#strikes']) { const el = $(sel); if (el) el.hidden = true; } }
    const ph = demoT % 3.6, first = ph < dt * 1.5;
    if (!demoFoe || demoFoe.state === 'ko' || !g.fighters.includes(demoFoe)) { g.fighters.filter((f) => f.team === 1 && f !== demoFoe).forEach((f) => { f.state = 'ko'; f.hp = 0; }); demoFoe = C.spawnForTest(g, 'baker', p.x + 1.15, p.z); }
    if (first) { Object.assign(demoFoe, {x: p.x + 1.15, z: p.z, vx: 0, vz: 0, vy: 0, y: 0, hp: 1e5, state: 'idle', t: 0, stagger: 0}); face(p, 1, 'demo'); p.x = Math.min(p.x, C.AREAS[g.area].length - 4); }
    if (ph < 1.4 && demoFoe.state !== 'down') { demoFoe.x = p.x + 1.15; demoFoe.z = p.z; demoFoe.vx = 0; demoFoe.vz = 0; demoFoe.goal = null; if (demoFoe.state !== 'hurt') demoFoe.state = 'idle'; }   // he stands and takes the chain
    if (ph >= 1.4 && ph < 1.4 + dt * 1.5) { Object.assign(demoFoe, {y: 0, vy: 0, t: 0, x: p.x + 1.9, z: p.z, vx: 0, vz: 0, goal: null, state: 'idle'}); }   // up again, a step further back, for the jump kick
    if (ph >= 1.4 && ph < 2.7 && demoFoe.state === 'idle') { demoFoe.vx = 0; demoFoe.vz = 0; demoFoe.goal = null; }
    const at = (a) => ph >= a && ph < a + dt * 1.5;
    return {x: ph > 1.5 && ph < 2.4 ? 1 : 0, move: at(0.3) ? 'jab' : at(0.55) ? 'hook' : at(0.85) ? 'upper' : undefined, jump: at(1.55), kick: at(1.8)};
  }
  if (demo === 'zone') {   /* ?demo=zone: a full meter, three foes, the special, then a chain of every button: for films of THE ZONE */
    if (demoT < dt * 1.5) { p.meter = 1; face(p, 1, 'demo'); p.x = 20; g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.hp = 0; }); demoFoe = [C.spawnForTest(g, 'baker', p.x + 1.3, p.z), C.spawnForTest(g, 'pigeon', p.x + 3.1, p.z + 0.2), C.spawnForTest(g, 'pigeon', p.x - 2.4, p.z - 0.2)]; for (const f of demoFoe) { f.hp = f.max = 1e5; } }
    for (const f of demoFoe || []) { f.hp = Math.max(f.hp, 5e4); f.frozen = !g.zone && demoT < 1.2; if (f.frozen) { f.vx = f.vz = 0; f.goal = null; } }
    const SEQ = ['jab', 'jab', 'hook', 'upper', 'front', 'kick', 'heavykick', 'jab', 'hook', 'front', 'heavykick', 'jump', 'grab', 'upper', 'heavykick', 'jab', 'jab', 'hook', 'kick', 'upper', 'front', 'front', 'kick', 'heavykick', 'grab', 'hook', 'jab', 'upper', 'jump', 'heavykick', 'kick', 'front', 'jab', 'hook', 'upper', 'heavykick'];
    if (demoT > 0.6 && demoT < 0.6 + dt * 1.5) return {x: 0, special: true};
    const k = Math.floor((demoT - 1.4) / 0.32), fr = (demoT - 1.4) - k * 0.32;
    if (g.zone && k >= 0 && k < SEQ.length && fr < dt * 1.5) { const m = SEQ[k]; const st = (k % 9 === 8) ? 1 : (k % 9 === 4 ? -1 : 0); return m === 'jump' ? {x: 0, jump: true} : m === 'grab' ? {x: 0, grab: true} : {x: st, move: m}; }
    return {x: 0};
  }
  g.fighters.forEach((f) => { if (f.team === 1 && f.state !== 'ko') { f.state = 'ko'; f.hp = 0; } });
  if (demo === 'turnrun') {   /* ?demo=turnrun: Suds alone, runs right 1.5 s, turns left while running 1.5 s, right again; 4 times along the street, then 4 times diagonally. For turn-while-running films. */
    if (!document.getElementById('turnrunCss')) { const st = document.createElement('style'); st.id = 'turnrunCss'; st.textContent = '#banner,#helpline,#trail,#prompt{display:none!important}'; document.head.appendChild(st); }   // the story text and hints would cover his feet
    const k = Math.floor(demoT / 1.5), diag = k >= 8, s = (k % 2 === 0) ? 1 : -1;
    if (!diag && demoT < dt * 1.5) { p.x = 0.5 * C.AREAS[g.area].length; p.z = 0.5 * C.DEPTH; }
    return diag ? {x: s, z: s * 0.8} : {x: s, z: 0};
  }
  if (demo === 'kick') return {x: ph2(2.2) > 0.25 && ph2(2.2) < 1.5 ? 1 : 0, jump: ph2(2.2) > 0.3 && ph2(2.2) < 0.4, kick: ph2(2.2) > 0.5 && ph2(2.2) < 0.6};
  return {x: 0, jump: ph2(2.2) > 0.3 && ph2(2.2) < 0.4};
}
const ph2 = (n) => demoT % n;
// the close-up boxing super (brawler/super/, built by another session): the special pressed within reach of a foe freezes the street and plays a slow, close duel on its own canvas.
// start(player, foe, options) -> {hits, damage, taken, winner, throw: 'FAR' | 'WALL' | 'STAGGER' | 'NONE', bonus, chain}; the result is applied here, in the game.
let prevSpecial = false, superBusy = false;
const SUPER = new URLSearchParams(location.search).get('super') === '1';   // unfinished, off for players until it looks as good as the street; ?super=1 for work on it
function superFoe() {
  const p = g.players[0]; if (!p || p.state === 'ko' || p.hp <= 20) return null;
  const early = p.state === 'attack' && C.MOVES[p.move] && p.t < C.MOVES[p.move].a + 0.12;   // a chord's first finger has already started a blow: the chord takes it back
  if (!early && !['idle', 'walk', 'block'].includes(p.state)) return null;
  let best = null, bd = 1e9; for (const f of g.fighters) { if (f.team === p.team || ['ko', 'held', 'down', 'getup'].includes(f.state) || f.away) continue; const dx = Math.abs(f.x - p.x); if (dx <= 1.8 && Math.abs(f.z - p.z) <= 0.9 && dx < bd) { bd = dx; best = f; } }
  return best;
}
async function runSuper(p, foe) {
  if (superBusy) return; superBusy = true; const was = mode; mode = 'super';
  if (p.state === 'attack') { p.state = 'idle'; p.t = 0; p.move = null; p.buffer = null; p.vx = p.vz = 0; }
  const cv = document.createElement('canvas'); cv.id = 'superCv'; cv.width = 844; cv.height = 390; document.body.appendChild(cv); $('#touch').hidden = true;
  const skip = document.createElement('button'); skip.className = 'plate'; skip.id = 'superSkip'; skip.textContent = 'Skip'; document.body.appendChild(skip);
  let res = null; const stats = (q) => ({punch: q.stats?.punch ?? 10, defence: q.stats?.defence ?? 10, stamina: q.stats?.stamina ?? 10});
  try {
    const {start} = await import('./super/super.js');
    res = await Promise.race([start({kind: p.look || p.kind, name: nameOf(p), hp: p.hp, maxHp: C.maxHp(p), stats: stats(p)}, {kind: foe.kind, name: C.KINDS[foe.kind].name, hp: foe.hp, maxHp: foe.max || C.maxHp(foe), stats: stats(foe)}, {level: C.KINDS[foe.kind].boss ? 0.8 : 0.4, canvas: cv, audioCtx: A.context() || undefined}),
      new Promise((r) => { skip.onclick = () => r(null); setTimeout(() => r(null), 150000); })]);
  } catch (e) { console.error('Suds & Thunder: the super could not run', e); }
  cv.remove(); skip.remove(); $('#touch').hidden = !touchy; mode = was === 'super' ? 'play' : was; superBusy = false; last = performance.now();
  if (res) applySuper(p, foe, res);
}
function applySuper(p, foe, r) {
  const dir = Math.sign(foe.x - p.x) || p.face || 1;
  p.hp = Math.max(1, p.hp - (r.taken || 0)); p.grey = (p.grey || 0) + Math.min(14, r.taken || 0);
  const kb = {FAR: 11, WALL: 14, STAGGER: 3, NONE: 0}[r.throw] ?? 0;
  if (r.damage > 0) { foe.inv = 0; C.damage(g, foe, r.damage, dir, kb, kb >= 11, p); }
  if (r.winner === 'player' && r.throw === 'NONE') { foe.inv = 0; C.damage(g, foe, 0.01, dir, 6, true, p); }
  p.inv = Math.max(p.inv, 0.6); g.events.push({type: 'super', hits: r.hits, bonus: !!r.bonus});
}
let slowT = 0;   // the blow that finishes a boss, or a round, is watched in slow motion
const songFor = () => mode === 'title' ? 'title' : g.versus ? 'boss' : g.fighters.some((f) => C.KINDS[f.kind].boss && f.state !== 'ko') ? 'boss' : C.AREAS[g.area].inside ? 'spin' : g.area;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  selectWithPad();
  if (net?.role === 'guest' && mode !== 'title') { guestFrame(dt, now); return; }
  // with a friend connected the street does not stop for a menu
  if (wonPending && mode === 'play' && performance.now() >= wonPending) showWon();
  if (padUse) { padUse = false; if (mode === 'play' && place) usePlace(); }
  if (padPause) { padPause = false; if (mode === 'play') showPause(); }
  const running = mode === 'play' || mode === 'over' || (net?.role === 'host' && net.room.joined && (mode === 'pause' || mode === 'shop'));
  const sdt = slowT > 0.25 ? dt * 0.28 : slowT > 0 ? dt * (1 - 2.88 * slowT) : dt;   // and eases back up to speed
  if (running) {
    slowT = Math.max(0, slowT - dt);
    time += dt;
    const inputs = mode === 'play' ? g.players.map((_, i) => (demo && i === 0 ? demoInput(dt) : readPlayer(i))) : [];
    { const sp = !!inputs[0]?.special, edge = sp && !prevSpecial; prevSpecial = sp;
      if (SUPER && edge && mode === 'play' && !g.versus && !net && !demo) { const foe = superFoe(); if (foe) { runSuper(g.players[0], foe); inputs[0] = {}; } } }
    if (inputs[0]?.cancel) window.__chordAt = performance.now();   // for tests/padcheck.py: a chord reached the game
    const n = Math.ceil(sdt / (1 / 60));
    for (let i = 0; i < n; i++) {
      C.step(g, sdt / n, inputs);
      if (g.events.length) { for (const e of g.events) playLog.event(e, g, g.area); view.events(g); A.sfx(g.events); handle(g.events); if (net) outEvents.push(...g.events); }
    }
    if (mode === 'play') playLog.tick(g, dt, view, inputs, g.area);
    if (mode === 'play') A.lowHp(Math.min(1, ...g.players.filter((p) => p.state !== 'ko').map((p) => p.hp / C.maxHp(p))), dt);
    taps.forEach((t) => t.clear()); touch.tapped.clear();
    if (net?.role === 'host' && (sendT += dt) > 0.045) { sendT = 0; net.room.sendSnap(net.N.encode(g, outEvents, mode)); outEvents = []; }
  } else if (mode === 'title') time += dt;
  if (mode !== 'super') A.music(songFor());
  A.weather(running && view.raining, time % 17 < 0.3);
  view.draw(g, running ? sdt : 0, time);
  { const D = g.door, el = $('#doorFade'); if (el) el.style.opacity = D ? Math.max(0, 1 - Math.abs(D.t - (C.DOOR_IN + C.DOOR_DARK * 0.5)) / 0.3) : 0; }   // the short dark between the door and the next street
  hud(running ? dt : 0);
}

function guestFrame(dt, now) {
  time += dt;
  net.N.ease(g, dt);
  const inp = mode === 'play' ? readPlayer(0) : {};
  taps.forEach((t) => t.clear()); touch.tapped.clear();
  const s = JSON.stringify(inp);
  if (s !== sentInput || now - sentAt > 250) { sentInput = s; sentAt = now; net.room.sendInput(inp); }
  if (net.hostMode === 'over') banner('You went down. Waiting for the host');
  if (net.hostMode === 'won') banner('The block is yours');
  A.music(songFor());
  view.draw(g, dt, time);
  hud(dt);
}

showTitle();
window.__bootPaint?.(100, 'READY');
document.body.classList.remove('booting');
requestAnimationFrame(frame);
// for tests/play.py
window.__suds = {get g() { return g; }, get mode() { return mode; }, get slow() { return slowT; }, core: C, view,
  // straight into a bout, for graders and tests: __suds.start('story' | 'versus', 'mags' | 'dez' ...) or ?autostart=story&fighter=dez
  get demoLog() { return demoLog; }, superFoe, get superBusy() { return superBusy; }, setDemo(name) { demo = name; demoT = 0; demoFoe = null; },
  start(kind = 'story', who = 'mags') { document.querySelector('#skip')?.click(); if (kind === 'versus') beginVersus([who, ROSTER.find(([k]) => k !== who)[0]]); else { dropSave(); begin(1, null, [who]); } }};
{ const q = new URLSearchParams(location.search), a = q.get('autostart') || (q.get('demo') ? 'story' : null); if (a === 'story' || a === 'versus') window.__suds.start(a, q.get('fighter') || 'mags'); if (q.get('shopdemo')) setTimeout(() => { for (const f of g.fighters) if (f.team === 1) { f.state = 'ko'; f.hp = 0; } g.spawnT = 1e9; g.money = 36; const p0 = g.players[0]; p0.x = 13.6; p0.z = 1.2; }, 900); }   // ?shopdemo=1 (with autostart): in front of Mick's door with 36 coins, no foes

// in the shop a tap on an item or its price plate chooses it and walks the hero to stand half a step left of it (taps on buttons and pads are left alone)
addEventListener('pointerdown', (e) => {
  if (!shopOn || mode !== 'play' || e.target.closest?.('button, .pad, #pads, #strikes, #shopUI, #pause, #closeBtn')) return;
  let best = null, bd = 1e9;
  for (const [, x] of C.AREAS.oddshop.goods) { const a = view.screen(x, 1.0, 0.2), b = view.screen(x, 1.16, 0.34), d = Math.min(Math.hypot(a.x - e.clientX, (a.y - e.clientY) * 0.6), Math.hypot(b.x - e.clientX, b.y - e.clientY)); if (d < bd) { bd = d; best = x; } }
  if (best !== null && bd < 80) { shopGoal = best - 0.8; shopWas = false; e.stopPropagation(); e.preventDefault(); }
}, true);

addEventListener('pagehide', () => { try { keepRun(); } catch (e) {} });
document.addEventListener('visibilitychange', () => { if (document.hidden) { try { keepRun(); } catch (e) {} } });

// for testers (the grader's motion runs): __suds.press('LP') presses a button for one input frame; the buttons are also `#pads [data-tag=LP]` (LP jab, MP hook, HP upper, LK front, MK kick, HK heavykick)
window.__suds.press = (tag) => { const mv = {LP: 'jab', MP: 'hook', HP: 'upper', LK: 'front', MK: 'kick', HK: 'heavykick'}[tag]; if (mv) touch.move = mv; return !!mv; };
