// SEVERANCE PACKAGE: the page. Loop, drawing, pointer input, screens. Rules are in core.js, blood in gore.js.
import { Game, H, HIT, STAPLER, MAX_STRIKES, money } from './core.js';
import { CAST, TAUNTS, PLEAS } from './cast.js';
import { drawBody, drawStapler, drawOffice } from './art.js';
import { Gore } from './gore.js';
import { installBody } from './bodymode.js';

const $ = (id) => document.getElementById(id);
const canvas = $('stage'), g = canvas.getContext('2d');
const TAU = Math.PI * 2;
const params = new URLSearchParams(location.search);
const touchDevice = matchMedia('(pointer: coarse)').matches;

const store = {
  get(k, d) { try { const v = localStorage.getItem('severance.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('severance.' + k, JSON.stringify(v)); } catch { /* private window */ } },
};

let px = 1, W = 1000, office = null;
let game = null, state = 'title', attract = null;
let mode = 'pointer';
const gore = new Gore();
gore.blood = store.get('blood', true);
gore.lite = touchDevice;
let soundOn = store.get('sound', true);
const hooks = { sfx: () => {}, music: () => {}, bodyFrame: () => {}, bodyDraw: () => null, drawBackdrop: () => false, onPause: () => {}, onLeave: () => {}, calibFrame: () => {}, calibDraw: () => {} };

const sprites = new Map();
function sprite(kind, mood = 'ok') {
  const key = kind + mood;
  let s = sprites.get(key);
  if (!s) sprites.set(key, (s = drawBody(kind, mood)));
  return s;
}
const staplerImg = drawStapler();

// ---- size ----
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, touchDevice ? 1.5 : 2);
  const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  px = canvas.height / H;
  W = H * w / h;
  office = drawOffice(Math.round(canvas.width / 2), Math.round(canvas.height / 2));
  gore.resize(W);
  if (game) game.resize(W / H);
  if (attract) attract.resize(W / H);
}
addEventListener('resize', resize);

// ---- words on screen ----
const pops = [], bubbles = [], slashes = [];
let shake = 0, flash = 0, flashColor = '255,30,30', banner = null;
function pop(text, x, y, size = 64, color = '#f1e4bd', life = 1.2) { pops.push({ text, x, y, size, color, t: 0, life }); }
function say(text, x, y, piece) { if (bubbles.length > 2) bubbles.shift(); bubbles.push({ text, x, y, piece, t: 0, life: 2.1 }); }
const pick = (a) => a[(Math.random() * a.length) | 0];

// ---- blades ----
const trails = new Map();
function trailPoint(id, x, y, now) {
  let t = trails.get(id);
  if (!t) trails.set(id, (t = []));
  t.push({ x, y, t: now });
}
// A blade's cutting point moved from (x0,y0) to (x1,y1) in dt seconds. It cuts only when it moves fast enough.
function bladeMove(id, x0, y0, x1, y1, dt, minSpeed, now, trail = true) {
  if (trail) trailPoint(id, x1, y1, now);
  const sp = Math.hypot(x1 - x0, y1 - y0) / Math.max(dt, 1e-3);
  if (!game || state !== 'play') return 0;
  if (sp < minSpeed) { if (sp < minSpeed * 0.5) game.rest(id); return 0; }
  hooks.sfx('swish', sp);
  return bladeSegs(id, [[x0, y0, x1, y1]]);
}
let overkillT = 0;
function bladeSegs(id, segs) {
  const again = gore.slicePieces(segs);
  if (again) {
    hooks.sfx('wound');
    if (T - overkillT > 1.1) { overkillT = T; pop(pick(['OVERKILL', 'THOROUGH', 'HE WAS ALREADY GONE', 'DUE DILIGENCE', 'DICED']), segs[0][2], segs[0][3] - 90, 48, '#ff7d9a'); }
  }
  return game.swipeSegs(id, segs);
}

// ---- pointer input ----
const pointers = new Map();
const headToken = { x: 500, y: 885, drag: null };
const keys = new Set();
function toWorld(e) { return [e.clientX * H / innerHeight, e.clientY * H / innerHeight]; }
canvas.addEventListener('pointerdown', (e) => {
  const [x, y] = toWorld(e);
  if (state === 'play' && mode === 'pointer' && headToken.drag === null && Math.hypot(x - headToken.x, y - headToken.y) < 105) headToken.drag = e.pointerId;
  pointers.set(e.pointerId, { x, y, t: e.timeStamp / 1000 });
  try { canvas.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ }
});
canvas.addEventListener('pointermove', (e) => {
  if (state !== 'play' || mode !== 'pointer') return;
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  for (const c of evs.length ? evs : [e]) {
    const [x, y] = toWorld(c);
    const t = c.timeStamp / 1000;
    if (headToken.drag === e.pointerId) { headToken.x = Math.max(70, Math.min(W - 70, x)); headToken.y = Math.max(560, Math.min(930, y)); continue; }
    let p = pointers.get(e.pointerId);
    if (!p) { pointers.set(e.pointerId, (p = { x, y, t })); continue; }
    const dt = Math.min(0.05, Math.max(0.004, t - p.t));
    bladeMove('p' + e.pointerId, p.x, p.y, x, y, dt, 750, performance.now());
    p.x = x; p.y = y; p.t = t;
  }
});
function pointerEnd(e) {
  if (headToken.drag === e.pointerId) headToken.drag = null;
  if (e.pointerType !== 'mouse' || e.type !== 'pointerup') { pointers.delete(e.pointerId); game?.rest('p' + e.pointerId); }
}
canvas.addEventListener('pointerup', pointerEnd);
canvas.addEventListener('pointercancel', pointerEnd);
canvas.addEventListener('pointerleave', (e) => { pointers.delete(e.pointerId); game?.rest('p' + e.pointerId); });
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'KeyF' && !e.repeat) toggleFullscreen();
  if (state === 'calib') { if (e.code === 'Escape') toTitle(); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') setPause(true); else if (state === 'pause') setPause(false); }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

// ---- screens ----
function show(id) {
  for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== id;
  $('pausebtn').hidden = state !== 'play';
}
function newGame(m) {
  mode = m;
  game = new Game({ seed: params.has('seed') ? +params.get('seed') : (Math.random() * 1e9) | 0, aspect: W / H, body: m !== 'pointer' });
  gore.clear(); trails.clear(); pops.length = bubbles.length = slashes.length = 0;
  headToken.x = W / 2; headToken.y = 885; headToken.drag = null;
  state = 'play'; show(null);
  hooks.music('play');
  api.game = game;
}
function setPause(on) {
  if (!game || game.over) return;
  state = on ? 'pause' : 'play';
  game.paused = on;
  show(on ? 'pause' : null);
  $('recal').hidden = mode === 'pointer';
  hooks.onPause(on);
}
function toTitle() {
  state = 'title'; game = null; api.game = null;
  gore.clear();
  hooks.onLeave();
  mode = 'pointer';
  show('title'); hooks.music('title');
  const b = store.get('best', 0);
  $('best').textContent = b ? 'Employee of the month: ' + money(b) + ' saved' : '';
}
const WHY = {
  miss: 'You let a manager reach the top floor.',
  intern: 'You severed the intern. He was not even on payroll.',
  dog: 'You severed Biscuit. There is no coming back from this.',
  stapler: 'You took a stapler to the face. Workers comp denied.',
  retired: 'You retired undefeated, to a farm upstate. You own the farm. You fired the cows.',
};
const EXIT_QUOTES = ['"We have decided to go in a different direction. The direction is out."', '"Your laptop will self-wipe in nine seconds."', '"Please enjoy this complimentary cardboard box."', '"We will treasure your unpaid overtime forever."', '"HR would like to remind you that blood is not an approved font color."'];
let overTimer = 0, yearTimer = 0;
function showYear() {
  state = 'year'; show('year');
  $('year-saved').textContent = money(game.saved);
  $('year-head').textContent = 'Fiscal year ' + game.year + ' closed';
  hooks.sfx('win');
}
function showOver(reason) {
  state = 'over'; show('over');
  const best = store.get('best', 0);
  if (game.saved > best) store.set('best', Math.round(game.saved));
  $('over-head').textContent = reason === 'retired' ? 'Happily retired' : game.saved > best && best > 0 ? 'Let go. New record' : "You've been let go";
  $('over-why').textContent = WHY[reason] || '';
  $('over-saved').textContent = money(game.saved);
  const rows = [
    `Reached Q${game.q + 1}, year ${game.year}`,
    `${game.killCount} positions eliminated`,
    `Best single swing: ${Math.max(game.bestCombo, game.killCount ? 1 : 0)}`,
    `Staplers dodged: ${game.dodges}`,
  ];
  $('over-stats').replaceChildren(...rows.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  $('over-quote').textContent = pick(EXIT_QUOTES);
  hooks.music('over');
}

$('play-pointer').onclick = () => newGame('pointer');
const CAM_STEPS = {
  webcam: ['Put the laptop on a table with the camera looking at you. On a TV? Plug the laptop in and press F for full screen.',
    'Stand 6 to 8 feet back, until your head fits with both arms raised. Clear some space.',
    'Swing your arms to slice. Fast swings cut, slow ones do not.',
    'Staplers: move your head out of the red circle.'],
  phone: ['Lean the phone on a shelf at about chest height, screen facing you. For a TV, start screen mirroring first.',
    'Stand 6 to 8 feet back, until your head fits with both arms raised. Clear some space.',
    'Swing your arms to slice. Fast swings cut, slow ones do not.',
    'Staplers: move your head out of the red circle.'],
};
function askCamera(kind) {
  state = 'camask'; api.camKind = kind;
  $('cam-steps').replaceChildren(...CAM_STEPS[kind].map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  $('cam-err').textContent = ''; show('camscreen');
}
$('play-webcam').onclick = () => askCamera('webcam');
$('play-phone').onclick = () => askCamera('phone');
if (touchDevice) $('menu').prepend($('play-phone'));
$('resume').onclick = () => setPause(false);
$('pausebtn').onclick = () => setPause(true);
$('quit').onclick = () => toTitle();
$('home').onclick = () => toTitle();
$('again').onclick = () => newGame(mode);
$('year-more').onclick = () => { game.nextYear(); state = 'play'; show(null); };
$('year-quit').onclick = () => { game.over = true; api.lastReason = 'retired'; showOver('retired'); };
function paintOptions() {
  for (const id of ['opt-blood', 'opt-blood2']) $(id).textContent = 'Blood: ' + (gore.blood ? 'on' : 'off');
  for (const id of ['opt-sound', 'opt-sound2']) $(id).textContent = 'Sound: ' + (soundOn ? 'on' : 'off');
}
for (const id of ['opt-blood', 'opt-blood2']) $(id).onclick = () => { gore.blood = !gore.blood; store.set('blood', gore.blood); if (!gore.blood) { gore.lens.length = 0; gore.drops.length = 0; } paintOptions(); };
for (const id of ['opt-sound', 'opt-sound2']) $(id).onclick = () => { soundOn = !soundOn; store.set('sound', soundOn); paintOptions(); api.onSound?.(soundOn); };
paintOptions();
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') setPause(true); });

// ---- game events ----
function onEvent(ev, gm) {
  const live = gm === game;
  switch (ev.type) {
    case 'kill': {
      const e = ev.e, k = e.k, c = CAST[e.kind];
      // Biscuit is never harmed on screen. He is promoted.
      let parts = [];
      if (e.kind === 'dog') { gore.ghost(e, sprite('dog'), 'i forgive you'); gore.confetti(e.x, e.y, 40); }
      else parts = gore.split(e, sprite(e.kind, 'hurt'), ev.hit);
      if (e.kind === 'intern') gore.ghost(e, sprite('intern'), 'do i still get credit?');
      const dx = ev.hit.dx * Math.cos(e.rot) - ev.hit.dy * Math.sin(e.rot), dy = ev.hit.dx * Math.sin(e.rot) + ev.hit.dy * Math.cos(e.rot);
      slashes.push({ x: e.x, y: e.y, dx, dy, t: 0, len: 340 * e.scale });
      const big = k.boss ? 3 : e.kind === 'mini' ? 0.5 : 1;
      if (e.kind !== 'dog') {
        gore.spray(e.x, e.y, -dy, dx, 34 * big, 1.1);
        gore.spray(e.x, e.y, dy, -dx, 34 * big, 1.1);
        gore.splat(e.x, e.y, 70 * big * e.scale);
        gore.confetti(e.x, e.y, 10 * big);
        if (Math.random() < (k.boss ? 1 : 0.6)) gore.flingLimbs(e, k.boss ? 6 : 1 + (Math.random() < 0.35));
        if (Math.random() < (k.boss ? 1 : 0.3)) gore.lensHit(k.boss ? 4 : 1);
      }
      gore.onKill(e);
      shake = Math.max(shake, k.boss ? 42 : 14);
      const top = parts.length > 1 && parts[0].cen[1] > parts[1].cen[1] ? parts[1] : parts[0];
      if (e.kind !== 'dog' && (e.kind !== 'mini' || Math.random() < 0.4)) say(pick(c.words), e.x, e.y - 160 * e.scale, top);
      if (live) {
        if (!k.innocent) pop('+' + money(k.salary), e.x, e.y - 40, k.boss ? 90 : 46, '#9df08a');
        const ang = Math.abs(Math.atan2(dy, Math.abs(dx)));
        if (!k.innocent && !k.boss && ang < 0.3 && ev.hit.y < 190 && !c.dog) pop('EXECUTIVE DECISION', e.x, e.y - 190 * e.scale, 48, '#ffd23f');
      }
      hooks.sfx(k.boss ? 'bigkill' : 'kill', e.kind);
      break;
    }
    case 'wound': {
      const e = ev.e;
      const dx = ev.hit.dx, dy = ev.hit.dy;
      (e.gashes ||= []).push({ x: ev.hit.x, y: ev.hit.y, dx, dy });
      if (e.gashes.length > 14) e.gashes.shift();
      e.hurtT = 0.3; e.skin = null;
      gore.spray(e.x, e.y, -dy, dx, 26, 1);
      gore.splat(e.x, e.y, 48);
      if (e.k.boss && Math.random() < 0.3) gore.flingLimbs(e, 1);
      slashes.push({ x: e.x, y: e.y, dx, dy, t: 0, len: 280 * e.scale });
      shake = Math.max(shake, 10);
      if (e.kind === 'karl') { pop('CLIPBOARD BREACHED', e.x, e.y - 200, 40, '#ffd23f'); gore.confetti(e.x, e.y, 26); }
      hooks.sfx('wound', e.kind);
      break;
    }
    case 'strike':
      if (!live) break;
      flash = 0.6; flashColor = '255,20,20'; shake = Math.max(shake, 34);
      pop(ev.reason === 'miss' ? 'STILL EMPLOYED' : ev.reason === 'intern' ? 'NOT THE INTERN' : ev.reason === 'dog' ? 'NOT BISCUIT' : 'STAPLED', Math.max(260, Math.min(W - 260, ev.x)), Math.min(ev.y, 800) - 60, 70, '#ff4b4b', 1.6);
      if (ev.reason === 'stapler') gore.lensHit(3);
      hooks.sfx('strike', ev.reason);
      navigator.vibrate?.(120);
      break;
    case 'forgiven':
      if (live) pop('ONE WRITE-UP SHREDDED', W / 2, 250, 54, '#9df08a', 2);
      break;
    case 'combo':
      if (!live) break;
      if (ev.n >= 3) gore.lensHit(ev.n - 1);
      pop(ev.name, Math.max(280, Math.min(W - 280, ev.x)), Math.max(170, ev.y - 150), 58 + ev.n * 8, '#ffd23f', 1.5);
      pop('x' + ev.n + '  +' + money(ev.bonus), Math.max(280, Math.min(W - 280, ev.x)), Math.max(240, ev.y - 70), 44, '#f1e4bd', 1.5);
      hooks.sfx('combo', ev.n);
      break;
    case 'dodge':
      if (!live) break;
      pop('DODGED +$25K', ev.x, ev.y - 120, 46, '#7fe4ff');
      hooks.sfx('dodge');
      break;
    case 'throw':
      hooks.sfx('throw');
      break;
    case 'spawn':
      if (live && ev.e.k.innocent && Math.random() < 0.75) { const e = ev.e; setTimeout(() => { if (game === gm && gm.ents.includes(e) && state === 'play') say(pick(PLEAS[e.kind]), e.x, e.y - 230 * e.scale, e); }, 650); }
      break;
    case 'shield':
      if (live) pop(ev.kind === 'dog' ? 'HE IS HIDING BEHIND THE DOG' : 'HE IS HIDING BEHIND THE INTERN', W / 2, 330, 46, '#ffd23f', 2.2);
      break;
    case 'enrage':
      if (!live) break;
      pop(ev.e.kind === 'ceo' ? 'GOLDEN PARACHUTE ARMED' : 'RESTRUCTURING THEIR RAGE', W / 2, 340, 52, '#ff4b4b', 2);
      hooks.sfx('boss');
      break;
    case 'year':
      if (live) yearTimer = 0.1;
      break;
    case 'quarter':
      if (!live) break;
      gore.pool = 0;   // the night cleaner has been
      banner = { big: 'Q' + (ev.q + 1), small: ev.year > 1 ? 'FISCAL YEAR ' + ev.year : ['Headcount reduction begins', 'Middle management season', 'The reorg', 'Earnings call'][ev.q], t: 0, life: 2.3, color: '#f1e4bd' };
      break;
    case 'boss': {
      if (!live) break;
      const c = CAST[ev.kind];
      banner = { big: c.name.toUpperCase(), small: c.title + '  -  "' + c.taunt + '"', t: 0, life: 3, color: '#ff4b4b' };
      hooks.music('boss'); hooks.sfx('boss');
      break;
    }
    case 'bossdown':
      if (!live) break;
      banner = { big: 'POSITION ELIMINATED', small: ev.q < 3 ? 'Q' + (ev.q + 1) + ' closed. ' + money(gm.saved) + ' saved so far.' : 'The fiscal year is closed. ' + money(gm.saved) + ' saved.', t: 0, life: 3.8, color: '#9df08a' };
      hooks.music('play'); hooks.sfx('win');
      break;
  }
}

// ---- drawing ----
function skinFor(e) {
  const mood = e.hp < e.maxHp ? 'hurt' : 'ok';
  if (!e.gashes) return sprite(e.kind, mood);
  if (e.skin && e.skinBlood === gore.blood) return e.skin;
  const base = sprite(e.kind, mood), c = document.createElement('canvas');
  c.width = base.width; c.height = base.height;
  const q = c.getContext('2d');
  q.drawImage(base, 0, 0);
  q.globalCompositeOperation = 'source-atop'; q.lineCap = 'round';
  for (const s of e.gashes) {
    for (const [col, w] of gore.blood ? [['#5c0004', 26], ['#d40a13', 15]] : [['#8a8371', 16], ['#fdfaf0', 9]]) {
      q.strokeStyle = col; q.lineWidth = w;
      q.beginPath(); q.moveTo(s.x - s.dx * 90, s.y - s.dy * 90); q.lineTo(s.x + s.dx * 90, s.y + s.dy * 90); q.stroke();
    }
  }
  e.skin = c; e.skinBlood = gore.blood;
  return c;
}

function drawEntity(e, t) {
  g.save();
  g.translate(e.x, e.y);
  if (e.k.innocent) {
    const r = 235 * e.scale, p = 1 + Math.sin(t * 6) * 0.04;
    g.strokeStyle = '#ffd23f'; g.lineWidth = 12; g.setLineDash([46, 30]); g.lineDashOffset = -t * 90;
    g.beginPath(); g.arc(0, 0, r * p, 0, TAU); g.stroke(); g.setLineDash([]);
    g.font = '400 46px Impact, "Arial Narrow Bold", sans-serif-condensed, sans-serif'; g.textAlign = 'center';
    g.lineWidth = 9; g.strokeStyle = '#000'; g.fillStyle = '#ffd23f';
    g.strokeText('DO NOT', 0, -r - 14); g.fillText('DO NOT', 0, -r - 14);
  }
  g.rotate(e.rot);
  if (e.k.boss) { const b = 1 + Math.sin(t * 5) * 0.02; g.scale(b, 1 / b); }
  g.scale(e.scale, e.scale);
  if (e.hurtT > 0) g.translate((Math.random() - 0.5) * 26, (Math.random() - 0.5) * 26);
  g.drawImage(skinFor(e), -HIT.cx, -HIT.cy);
  g.restore();
}

function drawStaplers(gm) {
  for (const s of gm.staplers) {
    if (s.t < 0) continue;
    const u = s.t, k = u * u;
    const x = s.x0 + (s.tx - s.x0) * u, y = s.y0 + (s.ty - s.y0) * u - Math.sin(u * Math.PI) * 180;
    const rad = STAPLER.radius, r = rad * (1 + (1 - u) * 1.3);
    g.save();
    g.translate(s.tx, s.ty);
    g.strokeStyle = `rgba(255,40,40,${0.5 + u * 0.5})`; g.lineWidth = 9;
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
    g.fillStyle = `rgba(255,0,0,${0.1 + u * 0.22})`; g.beginPath(); g.arc(0, 0, rad * u, 0, TAU); g.fill();
    for (let i = 0; i < 4; i++) { g.rotate(TAU / 4); g.beginPath(); g.moveTo(r - 34, 0); g.lineTo(r + 34, 0); g.stroke(); }
    g.font = '400 54px Impact, "Arial Narrow Bold", sans-serif-condensed, sans-serif'; g.textAlign = 'center';
    g.lineWidth = 9; g.strokeStyle = '#000'; g.fillStyle = '#fff';
    g.strokeText('DODGE', 0, -r - 48); g.fillText('DODGE', 0, -r - 48);
    g.restore();
    g.save();
    g.translate(x, y); g.rotate(u * 9); const sc = 0.5 + k * 1.5; g.scale(sc, sc);
    g.drawImage(staplerImg, -120, -70);
    g.restore();
  }
}

function drawTrails(now) {
  for (const [id, t] of trails) {
    while (t.length && now - t[0].t > 140) t.shift();
    if (!t.length) { trails.delete(id); continue; }
    if (t.length < 2) continue;
    for (const [w, col] of [[30, 'rgba(160,230,255,.22)'], [13, 'rgba(235,250,255,.85)']]) {
      g.strokeStyle = col; g.lineCap = 'round';
      for (let i = 1; i < t.length; i++) {
        g.lineWidth = w * (i / t.length);
        g.beginPath(); g.moveTo(t[i - 1].x, t[i - 1].y); g.lineTo(t[i].x, t[i].y); g.stroke();
      }
    }
  }
}

function drawHeadToken(gm, t) {
  const { x, y } = headToken;
  g.save();
  g.translate(x, y);
  g.globalAlpha = gm.staplers.length ? 1 : 0.55;
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(0, 82, 92, 22, 0, 0, TAU); g.fill();
  g.fillStyle = '#f1c3a0'; g.strokeStyle = '#1a100e'; g.lineWidth = 7;
  g.beginPath(); g.arc(0, 0, 74, 0, TAU); g.fill(); g.stroke();
  const scared = gm.staplers.length > 0;
  for (const s of [-1, 1]) {
    g.fillStyle = '#fff'; g.beginPath(); g.arc(s * 27, -12, scared ? 24 : 19, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#1a100e'; g.beginPath(); g.arc(s * 27, scared ? -18 : -10, 8, 0, TAU); g.fill();
  }
  g.fillStyle = '#5b0f12'; g.beginPath(); g.ellipse(0, 38, scared ? 24 : 30, scared ? 26 : 8, 0, 0, TAU); g.fill(); g.stroke();
  if (scared) { g.fillStyle = '#7fe4ff'; g.beginPath(); g.ellipse(70, -52 + Math.sin(t * 9) * 8, 16, 26, -0.4, 0, TAU); g.fill(); g.stroke(); }
  g.font = '400 36px Impact, "Arial Narrow Bold", sans-serif-condensed, sans-serif'; g.textAlign = 'center';
  g.fillStyle = '#f1e4bd'; g.lineWidth = 7; g.strokeText('YOU', 0, -92); g.fillText('YOU', 0, -92);
  g.restore();
}

function wrap(text, max) {
  const words = text.split(' '), lines = [''];
  for (const w of words) {
    const l = lines[lines.length - 1];
    if (l && (l + ' ' + w).length > max) lines.push(w); else lines[lines.length - 1] = l ? l + ' ' + w : w;
  }
  return lines;
}

function drawWords(dt) {
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    b.t += dt;
    if (b.t > b.life) { bubbles.splice(i, 1); continue; }
    if (b.piece && b.t < (b.piece.k ? b.life : 0.75) && b.piece.y < H) { b.x = b.piece.x; b.y = b.piece.y - 150 * b.piece.scale; }
    const lines = wrap(b.text, 19), fs = Math.round(38 * Math.min(1, W / 1300 + 0.33)), lh = fs + 4;
    g.save();
    g.font = `700 ${fs}px "Courier New", monospace`;
    const w = Math.max(...lines.map((l) => g.measureText(l).width)) + 48, h = lines.length * lh + 30;
    const x = Math.max(w / 2 + 10, Math.min(W - w / 2 - 10, b.x)), y = Math.max(h / 2 + 100, Math.min(H - h, b.y));
    g.globalAlpha = Math.min(1, (b.life - b.t) * 3);
    const s = Math.min(1, b.t * 10);
    g.translate(x, y); g.scale(s, s);
    g.fillStyle = '#fdfaf0'; g.strokeStyle = '#1a100e'; g.lineWidth = 6;
    g.beginPath();
    g.moveTo(-w / 2, -h / 2); g.lineTo(w / 2, -h / 2); g.lineTo(w / 2, h / 2); g.lineTo(24, h / 2); g.lineTo(0, h / 2 + 34); g.lineTo(-18, h / 2); g.lineTo(-w / 2, h / 2); g.closePath();
    g.fill(); g.stroke();
    g.fillStyle = '#1a100e'; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, j) => g.fillText(l, 0, (j - (lines.length - 1) / 2) * lh));
    g.restore();
  }
  for (let i = pops.length - 1; i >= 0; i--) {
    const p = pops[i];
    p.t += dt;
    if (p.t > p.life) { pops.splice(i, 1); continue; }
    g.save();
    let size = p.size * Math.min(1, W / 1000 + 0.25);
    g.font = `400 ${size}px Impact, "Arial Narrow Bold", sans-serif-condensed, sans-serif`;
    const tw = g.measureText(p.text).width;
    if (tw > W * 0.94) { size *= W * 0.94 / tw; g.font = `400 ${size}px Impact, "Arial Narrow Bold", sans-serif-condensed, sans-serif`; }
    const half = Math.min(tw, W * 0.94) / 2;
    g.translate(Math.max(half + 8, Math.min(W - half - 8, p.x)), p.y - p.t * 70);
    const s = 1 + Math.max(0, 0.18 - p.t) * 3;
    g.scale(s, s); g.rotate(-0.04);
    g.globalAlpha = Math.min(1, (p.life - p.t) * 3);
    g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = size * 0.18; g.strokeStyle = '#120807'; g.fillStyle = p.color;
    g.strokeText(p.text, 0, 0); g.fillText(p.text, 0, 0);
    g.restore();
  }
  if (banner) {
    banner.t += dt;
    if (banner.t > banner.life) banner = null;
    else {
      const a = Math.min(1, banner.t * 5, (banner.life - banner.t) * 4);
      g.save();
      g.globalAlpha = a;
      g.fillStyle = 'rgba(8,4,2,.72)'; g.fillRect(0, 395, W, 225);
      g.fillStyle = '#c8101a'; g.fillRect(0, 395, W, 10); g.fillRect(0, 610, W, 10);
      let size = 140;
      g.font = `400 ${size}px Impact, "Arial Narrow Bold", sans-serif-condensed, sans-serif`;
      const tw = g.measureText(banner.big).width;
      if (tw > W * 0.92) { size *= W * 0.92 / tw; g.font = `400 ${size}px Impact, "Arial Narrow Bold", sans-serif-condensed, sans-serif`; }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = banner.color;
      g.fillText(banner.big, W / 2, 480);
      const lines = wrap(banner.small, W < 700 ? 28 : 70);
      const fs = lines.length > 2 ? 24 : 30;
      g.font = `700 ${fs}px "Courier New", monospace`; g.fillStyle = '#f1e4bd';
      const n = Math.min(lines.length, 3);
      lines.slice(0, 3).forEach((l, j) => g.fillText(l, W / 2, 568 + (j - (n - 1) / 2) * fs));
      g.restore();
    }
  }
}

function drawHud(gm) {
  g.save();
  const top = 18;
  g.textBaseline = 'top'; g.textAlign = 'left'; g.lineJoin = 'round';
  g.font = '400 70px Impact, "Arial Narrow Bold", sans-serif-condensed, sans-serif';
  g.lineWidth = 12; g.strokeStyle = '#120807'; g.fillStyle = '#9df08a';
  g.strokeText(money(gm.saved), 20, top); g.fillText(money(gm.saved), 20, top);
  g.font = '700 26px "Courier New", monospace';
  const sub = 'SALARIES SAVED  Q' + (gm.q + 1) + (gm.year > 1 ? ' FY' + gm.year : '');
  g.lineWidth = 7; g.fillStyle = '#f1e4bd';
  g.strokeText(sub, 22, top + 78); g.fillText(sub, 22, top + 78);
  for (let i = 0; i < MAX_STRIKES; i++) {   // three pink slips
    g.save();
    g.translate(48 + i * 66, top + 158); g.rotate(-0.12 + i * 0.12);
    const on = i < gm.strikes;
    g.fillStyle = on ? '#ff7d9a' : 'rgba(241,228,189,.25)'; g.strokeStyle = '#120807'; g.lineWidth = 5;
    g.beginPath(); g.rect(-26, -36, 52, 72); g.fill(); g.stroke();
    if (on) { g.strokeStyle = '#8e0b10'; g.lineWidth = 9; g.beginPath(); g.moveTo(-15, -18); g.lineTo(15, 18); g.moveTo(15, -18); g.lineTo(-15, 18); g.stroke(); }
    g.restore();
  }
  const b = gm.bossEnt;
  if (b) {
    const bw = Math.min(520, W * 0.6), bx = (W - bw) / 2, by = W < 1500 ? 248 : 34;
    g.fillStyle = '#120807'; g.fillRect(bx - 6, by - 6, bw + 12, 46);
    g.fillStyle = '#4a0b0d'; g.fillRect(bx, by, bw, 34);
    g.fillStyle = '#e0121c'; g.fillRect(bx, by, bw * Math.max(0, b.hp / b.maxHp), 34);
    g.font = '700 26px "Courier New", monospace'; g.textAlign = 'center'; g.fillStyle = '#f1e4bd';
    g.fillText(b.hp + ' cuts left', W / 2, by + 5);
  }
  g.restore();
}

// ---- the title screen plays itself ----
function stepAttract(dt) {
  if (!attract) { attract = new Game({ seed: 4, aspect: W / H, features: { staplers: false, bosses: false, innocents: false } }); attract.phase = 'waves'; attract.cutT = 0; }
  attract.strikes = 0; attract.over = false; attract.spawned = Math.min(attract.spawned, 5);
  attract.step(dt);
  attract.cutT -= dt;
  if (attract.cutT <= 0) {
    const e = attract.ents.find((x) => x.age > 0.55 && x.y < H * 0.7);
    if (e) {
      const a = Math.random() * TAU, c = Math.cos(a) * 300, s = Math.sin(a) * 300;
      attract.swipe('auto', e.x - c, e.y - s, e.x + c, e.y + s); attract.rest('auto');
      attract.cutT = 0.7 + Math.random();
    }
  }
  for (const ev of attract.drain()) if (ev.type === 'kill' || ev.type === 'wound') onEvent(ev, attract);
}

let last = performance.now(), T = 0, tauntT = 4;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.034, (now - last) / 1000);
  last = now;
  tick(dt, now);
}
function tick(dt, now) {
  T += dt;
  const frozen = state === 'pause';
  if (state === 'title') stepAttract(dt);
  if (state === 'calib') hooks.calibFrame(dt, now);
  if (game && state === 'play') {
    if (mode === 'pointer') {
      const kx = (keys.has('ArrowRight') || keys.has('KeyD')) - (keys.has('ArrowLeft') || keys.has('KeyA'));
      const ky = (keys.has('ArrowDown') || keys.has('KeyS')) - (keys.has('ArrowUp') || keys.has('KeyW'));
      headToken.x = Math.max(70, Math.min(W - 70, headToken.x + kx * 950 * dt));
      headToken.y = Math.max(560, Math.min(930, headToken.y + ky * 950 * dt));
      game.head.x = headToken.x; game.head.y = headToken.y; game.head.ok = true;
    }
    if (mode === 'pointer' || hooks.bodyFrame(game, dt, now)) game.step(dt);
  }
  if (game && state === 'play' && game.bossEnt && (tauntT -= dt) <= 0) {
    const b = game.bossEnt;
    if (b.age > 3) say(pick(TAUNTS[b.kind]), b.x, b.y - 230 * b.scale, b);
    tauntT = 4.5 + Math.random() * 3;
  }
  if (game) for (const ev of game.drain()) {
    if (ev.type === 'gameover') { overTimer = 2.2; hooks.sfx('gameover'); api.lastReason = ev.reason; }
    else onEvent(ev, game);
  }
  if (game && !game.over && state === 'play' && yearTimer > 0 && game.phase === 'yearend' && (yearTimer += dt) > 4) { yearTimer = 0; showYear(); }
  if (game && game.over && state === 'play' && overTimer > 0 && (overTimer -= dt) <= 0) showOver(api.lastReason);
  if (!frozen) {
    gore.step(dt);
    for (const gm of [game, attract]) if (gm) for (const e of gm.ents) if (e.hurtT > 0 && (e.hurtT -= dt) <= 0) e.hurtT = 0;
  }

  g.setTransform(1, 0, 0, 1, 0, 0);
  if (!((state === 'calib' || (state !== 'title' && mode !== 'pointer')) && hooks.drawBackdrop(g, canvas))) g.drawImage(office, 0, 0, canvas.width, canvas.height);
  let sx = 0, sy = 0;
  if (shake > 0.5 && !frozen) { sx = (Math.random() - 0.5) * shake; sy = (Math.random() - 0.5) * shake; shake *= Math.exp(-dt * 9); }
  g.setTransform(px, 0, 0, px, sx * px, sy * px);
  gore.drawDecals(g);
  const gm = state === 'title' ? attract : state === 'calib' ? null : game;
  if (gm) for (const e of gm.ents) drawEntity(e, T);
  gore.drawFlying(g);
  gore.drawOver(g);
  if (state === 'calib') hooks.calibDraw(g, T);
  else if (game && state !== 'title') {
    drawStaplers(game);
    if (mode === 'pointer') { if (state !== 'over') drawHeadToken(game, T); }
    else hooks.bodyDraw(g, game, T);
  }
  for (let i = slashes.length - 1; i >= 0; i--) {
    const s = slashes[i];
    s.t += dt;
    if (s.t > 0.22) { slashes.splice(i, 1); continue; }
    const u = s.t / 0.22;
    g.strokeStyle = `rgba(255,255,255,${1 - u})`; g.lineWidth = 16 * (1 - u); g.lineCap = 'round';
    g.beginPath(); g.moveTo(s.x - s.dx * s.len, s.y - s.dy * s.len); g.lineTo(s.x + s.dx * s.len, s.y + s.dy * s.len); g.stroke();
  }
  drawTrails(now);
  gore.drawLens(g);
  g.setTransform(px, 0, 0, px, 0, 0);
  if (game && (state === 'play' || state === 'pause')) drawHud(game);
  drawWords(frozen ? 0 : dt);
  if (flash > 0) { g.fillStyle = `rgba(${flashColor},${flash * 0.55})`; g.fillRect(0, 0, W, H); flash = Math.max(0, flash - dt * 1.8); }
}

const api = {
  game: null, gore, hooks, store, $, pop, bladeMove, bladeSegs, newGame, setPause, toTitle, show, trailPoint,
  get state() { return state; }, set state(v) { state = v; },
  get W() { return W; }, get mode() { return mode; }, get soundOn() { return soundOn; },
  head: headToken, params, touchDevice, canvas,
};
window.__sev = api;
installBody(api);
resize();
toTitle();
requestAnimationFrame(frame);
