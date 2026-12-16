// Saltwater Slam: drawing, input and menus. The game itself is core.js.
import {L, D, NET, G, BALL_R, DT, TEAMS, newMatch, step, whenAt, claimant, canReach} from './core.js';
import {play as sfx, wake, soundOn, setSound} from './audio.js';
import * as world from './world.js';
const project = world.project;

const cv = document.getElementById('view'), g = cv.getContext('2d');
let W = 0, H = 0, dpr = 1, portrait = false, S = 40, cam = 0, worldOk = false;
const touchy = matchMedia('(pointer:coarse)').matches;

// ---------- art ----------
const IMG = {};
let FONT = null;
const NAMES = ['plank', 'plank-hot', 'plank-down', 'plank-off', 'board', 'score', 'hit', 'hit-down', 'jump', 'jump-down', 'stick', 'knob', 'pause', 'pause-down', 'logo', 'font-white', 'font-gold', 'font-coral', 'font-aqua'];
async function load() {
  const url = (f) => new URL('./ui/' + f, import.meta.url);
  await Promise.all(NAMES.map((n) => new Promise((ok, no) => {
    const im = new Image();
    im.onload = ok; im.onerror = () => no(new Error(n + '.png'));
    im.src = url(n + '.png'); IMG[n] = im;
  })));
  const r = await fetch(url('font.json'));
  if (!r.ok) throw new Error('font.json');
  FONT = await r.json();
}
function textW(str, size) {
  let w = 0;
  for (const ch of str) w += (FONT.adv[ch] ?? FONT.adv[' ']) + 3;
  return w * size / FONT.size;
}
function text(str, x, y, size, col = 'white', align = 'center', max = Infinity) {
  str = String(str).toUpperCase();
  let w = textW(str, size);
  if (w > max) { size *= max / w; w = max; }
  let px = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  const k = size / FONT.size, c = FONT.cell, atlas = IMG['font-' + col];
  for (const ch of str) {
    const i = FONT.chars.indexOf(ch);
    if (i > 0) g.drawImage(atlas, (i % FONT.cols) * c, Math.floor(i / FONT.cols) * c, c, c, px - FONT.pad * k, y - (FONT.top + 46) * k, c * k, c * k);
    px += ((FONT.adv[ch] ?? FONT.adv[' ']) + 3) * k;
  }
  return w;
}

// ---------- the view: an oblique side view, so depth reads as up and down the sand ----------
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = innerWidth; H = innerHeight; portrait = H > W * 1.05;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  S = portrait ? W / 14.2 : Math.min(W / 25, H / 12.4);
  if (worldOk) world.resize(W, H, dpr, portrait);
}
addEventListener('resize', resize);

// ---------- state ----------
let screen = 'loading', m = null, cfg = null, clock = 0, shake = 0, flash = 0, cheer = 0;
const fx = [];       // particles and pop-up words
const trail = [];    // where the ball has just been
let line = '', lineT = 0;
const SAY = {
  super: ['THAT ONE HAS A POSTCODE!', 'CALL THE COASTGUARD!', 'STRAIGHT FROM THE SUN!', 'THE FISH FELT THAT!'],
  spike: ['HAMMERED!', 'NO MERCY!', 'DOWN IT COMES!'],
  block: ['DENIED!', 'NOT TODAY!', 'BRICK WALL!'],
  dig: ['OFF THE SAND!', 'STILL ALIVE!', 'WHAT A SAVE!'],
  crush: ['FLATTENED!', 'THEY WILL FEEL THAT TOMORROW!'],
  out: ['THAT IS IN THE CAR PARK!', 'OUT!', 'TOO MUCH SAUCE!'],
  in: ['ON THE SAND!', 'POINT!', 'NOBODY HOME!'],
  short: ['THAT DIED AT HOME!', 'OH NO!', 'GIFT WRAPPED!'],
  long: ['WHAT A RALLY!', 'THEY WILL NOT QUIT!', 'THE CROWD IS STANDING!'],
};
function say(k) { const a = SAY[k]; line = a[Math.floor(Math.random() * a.length)]; lineT = 2.4; }

const LEVELS = [
  {label: 'EASY', foe: 0, skill: 0.32},
  {label: 'NORMAL', foe: 2, skill: 0.6},
  {label: 'HARD', foe: 5, skill: 0.88},
];
function startMatch(c) {
  cfg = c;
  const foe = TEAMS[c.foe], mine = TEAMS[c.mine ?? 1];
  m = newMatch({teams: [mine, foe], humans: [0, null, null, null], seed: (Math.random() * 1e9) | 0, to: 7});
  for (const p of m.players) p.skill = p.team ? c.skill : 0.78;
  fx.length = 0; trail.length = 0; line = ''; lineT = 0; screen = 'play'; focus = 0;
}

function burst(x, y, z, n, col, speed = 5) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, v = speed * (0.3 + Math.random());
    fx.push({x, y, z, vx: Math.cos(a) * v, vy: Math.abs(Math.sin(a)) * v + 1, t: 0, life: 0.4 + Math.random() * 0.5, col, r: 0.05 + Math.random() * 0.09});
  }
}
function word(str, x, y, z, col, size = 0.8) { fx.push({x, y, z, t: 0, life: 0.95, word: str, col, size}); }

function takeEvents() {
  for (const e of m.events) {
    const p = e.who !== undefined ? m.players[e.who] : null;
    switch (e.type) {
      case 'toss': case 'jump': sfx(e.type); break;
      case 'dive': sfx('dive'); burst(p.x, 0.1, p.z, 10, '#e9c987', 3); break;
      case 'serve': if (e.type === 'serve') trail.length = 0; break;
      case 'bump': sfx('bump'); burst(e.x, e.y, e.z, 6, '#fffae8', 3); break;
      case 'free': sfx('free'); burst(e.x, e.y, e.z, 6, '#fffae8', 3); break;
      case 'set':
        sfx('set'); burst(e.x, e.y, e.z, 6, '#fffae8', 3);
        if (e.perfect) { sfx('perfect'); word('PERFECT!', e.x, e.y + 1, e.z, 'gold', 0.75); }
        break;
      case 'dig': sfx('dig'); burst(e.x, e.y, e.z, 14, '#e9c987', 5); say('dig'); break;
      case 'shank': sfx('shank'); burst(e.x, e.y, e.z, 10, '#fffae8', 5); word('SHANK!', e.x, e.y + 1, e.z, 'coral', 0.7); break;
      case 'crush': sfx('crush'); shake = 0.5; burst(e.x, e.y, e.z, 26, '#e9c987', 7); say('crush'); break;
      case 'spike': sfx('spike'); shake = 0.25; burst(e.x, e.y, e.z, 16, '#ffcc33', 7); word('SMASH!', e.x, e.y + 0.9, e.z, 'white', 0.8); break;
      case 'super': sfx('super'); shake = 0.7; flash = 0.5; burst(e.x, e.y, e.z, 40, '#ff8a1f', 10); word('SUPER SLAM!', e.x, e.y + 1.1, e.z, 'gold', 1.25); say('super'); break;
      case 'block': sfx('block'); shake = 0.3; burst(e.x, e.y, e.z, 18, '#48dedc', 6); word('BLOCK!', e.x, e.y + 0.9, e.z, 'aqua', 0.9); say('block'); break;
      case 'net': sfx('net'); break;
      case 'land': sfx('land'); burst(e.x, 0.1, e.z, e.sup ? 50 : 22, '#e9c987', e.sup ? 9 : 5); if (e.sup) shake = 0.6; break;
      case 'point': sfx('point'); cheer = 2; say(e.rally > 14 ? 'long' : e.why); break;
      case 'over': sfx('over'); screen = 'over'; focus = 0; cheer = 6; break;
    }
    if (e.type === 'serve') continue;
  }
  if (m.events.some((e) => e.type === 'serve' ) ) trail.length = 0;
  m.events.length = 0;
}

// ---------- input ----------
const keys = new Set();
let pressA = false, pressB = false;
const stick = {id: null, ox: 0, oy: 0, x: 0, y: 0};
const btnTouch = {hit: null, jump: null, pause: null};
let padPrev = {};
addEventListener('keydown', (e) => {
  wake();
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (screen === 'play') {
    if (e.code === 'Escape' || e.code === 'KeyP') { open('pause'); return; }
    if (['KeyJ', 'KeyZ', 'Space'].includes(e.code)) pressA = true;
    if (['KeyK', 'KeyX', 'ShiftLeft', 'ShiftRight'].includes(e.code)) pressB = true;
  } else menuKey(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); if (screen === 'play' && !window.__slamTest) open('pause'); });
document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'play') open('pause'); });

function open(s) { screen = s; focus = 0; keys.clear(); resetTouch(); }
function resetTouch() { stick.id = null; stick.x = stick.y = 0; btnTouch.hit = btnTouch.jump = btnTouch.pause = null; }

function padLayout() {
  const r = Math.max(38, Math.min(W, H) * (portrait ? 0.125 : 0.135));
  const bottom = H - r - Math.max(14, H * 0.03);
  return {
    hit: {x: W - r - 14, y: bottom - (portrait ? 0 : r * 0.05), r},
    jump: {x: W - r * 2.85 - 14, y: bottom + r * 0.12, r: r * 0.82},
    pause: {x: W - 34, y: portrait ? 34 : 34, r: 26},
    stick: {x: r * 1.45 + 14, y: bottom - r * 0.2, r: r * 1.3},
  };
}
cv.addEventListener('contextmenu', (e) => e.preventDefault());
cv.addEventListener('pointerdown', (e) => {
  wake();
  cv.setPointerCapture(e.pointerId);
  const x = e.clientX, y = e.clientY;
  if (screen !== 'play') {
    const i = buttonAt(x, y);
    if (i >= 0) { down = i; focus = i; }
    return;
  }
  const P = padLayout();
  if (Math.hypot(x - P.pause.x, y - P.pause.y) < P.pause.r * 1.25) { open('pause'); sfx('ui'); return; }
  if (e.pointerType === 'mouse') { if (e.button === 2) pressB = true; else pressA = true; return; }
  const dh = Math.hypot(x - P.hit.x, y - P.hit.y), dj = Math.hypot(x - P.jump.x, y - P.jump.y);
  if (dh < P.hit.r * 1.35 && dh <= dj) { btnTouch.hit = e.pointerId; pressA = true; }
  else if (dj < P.jump.r * 1.45) { btnTouch.jump = e.pointerId; pressB = true; }
  else if (x < W * 0.55 && stick.id === null) { stick.id = e.pointerId; stick.ox = x; stick.oy = y; stick.x = stick.y = 0; }
});
cv.addEventListener('pointermove', (e) => {
  if (screen !== 'play') { if (e.pointerType === 'mouse') { const i = buttonAt(e.clientX, e.clientY); if (i >= 0) focus = i; } return; }
  if (e.pointerId !== stick.id) return;
  const R = padLayout().stick.r * 0.55;
  let dx = (e.clientX - stick.ox) / R, dy = (e.clientY - stick.oy) / R;
  const l = Math.hypot(dx, dy);
  if (l > 1) { stick.ox += (dx - dx / l) * R; stick.oy += (dy - dy / l) * R; dx /= l; dy /= l; }
  stick.x = dx; stick.y = dy;
});
function pointerEnd(e) {
  if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; }
  for (const k in btnTouch) if (btnTouch[k] === e.pointerId) btnTouch[k] = null;
  if (screen !== 'play' && down >= 0) {
    const i = buttonAt(e.clientX, e.clientY), d = down; down = -1;
    if (i === d && e.type === 'pointerup') choose(i);
  }
}
cv.addEventListener('pointerup', pointerEnd);
cv.addEventListener('pointercancel', pointerEnd);

function readPad() {
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
  const p = pads[0], out = {mx: 0, mz: 0};
  if (!p) { padPrev = {}; return out; }
  const b = (i) => !!p.buttons[i]?.pressed;
  const now = {a: b(2) || b(1), j: b(0) || b(3), ok: b(0), back: b(1), start: b(9), up: b(12) || p.axes[1] < -0.6, down: b(13) || p.axes[1] > 0.6};
  const hitNow = (k) => now[k] && !padPrev[k];
  if (screen === 'play') {
    if (hitNow('a')) pressA = true;
    if (hitNow('j')) pressB = true;
    if (hitNow('start')) open('pause');
    const dz = (v) => Math.abs(v) < 0.2 ? 0 : v;
    out.mx = dz(p.axes[0]) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0);
    out.mz = dz(p.axes[1]) + (b(13) ? 1 : 0) - (b(12) ? 1 : 0);
  } else {
    if (hitNow('up')) menuKey('ArrowUp');
    if (hitNow('down')) menuKey('ArrowDown');
    if (hitNow('ok')) menuKey('Enter');
    if (hitNow('back') || hitNow('start')) menuKey('Escape');
  }
  padPrev = now;
  return out;
}
function humanInput(pad) {
  const h = (...c) => c.some((k) => keys.has(k));
  return {
    mx: (h('KeyD', 'ArrowRight') ? 1 : 0) - (h('KeyA', 'ArrowLeft') ? 1 : 0) + stick.x + pad.mx,
    mz: (h('KeyS', 'ArrowDown') ? 1 : 0) - (h('KeyW', 'ArrowUp') ? 1 : 0) + stick.y + pad.mz,
    a: pressA, b: pressB,
  };
}

// ---------- menus: plank buttons on a driftwood board ----------
let focus = 0, down = -1;
function menuItems() {
  const snd = {label: soundOn() ? 'SOUND: ON' : 'SOUND: OFF', fn() { setSound(!soundOn()); }};
  switch (screen) {
    case 'title': return [{label: 'PLAY', fn() { open('level'); }}, {label: 'HOW TO PLAY', fn() { open('how'); }}, snd,
      // inside the arcade its own CLOSE leads out; opened by itself, this does
      ...(window.parent === window ? [{label: 'TO THE ARCADE', fn() { location.href = new URL('../arcade/', import.meta.url).href; }}] : [])];
    case 'level': return [...LEVELS.map((l) => ({label: l.label, fn() { startMatch(l); }})), {label: 'BACK', fn() { open('title'); }}];
    case 'how': return [{label: 'GOT IT', fn() { open('title'); }}];
    case 'pause': return [{label: 'RESUME', fn() { open('play'); }}, {label: 'START OVER', fn() { startMatch(cfg); }}, snd, {label: 'QUIT', fn() { m = null; open('title'); }}];
    case 'over': return [{label: 'REMATCH', fn() { startMatch(cfg); }}, {label: 'MAIN MENU', fn() { m = null; open('title'); }}];
  }
  return [];
}
function menuLayout() {
  const items = menuItems(), n = items.length;
  let top, avail;
  const logoH = Math.min(H * (portrait ? 0.26 : 0.4), W * (portrait ? 0.95 : 0.42) * 0.47);
  if (screen === 'title') { top = portrait ? H * 0.12 + logoH : logoH + H * 0.03; avail = H - top - 10; }
  else if (screen === 'how') { top = H * (portrait ? 0.79 : 0.83); avail = H - top - 6; }
  else { top = H * (portrait ? 0.38 : 0.34); avail = H * 0.97 - top; }
  const bh = Math.min(64, avail / (n * 1.1), W * 0.8 / 4.4), bw = bh * 4.4;
  return {items, logoH, rects: items.map((it, i) => ({x: (W - bw) / 2, y: top + i * bh * 1.1, w: bw, h: bh}))};
}
function buttonAt(x, y) {
  if (!FONT) return -1;
  return menuLayout().rects.findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
}
function choose(i) {
  const it = menuItems()[i];
  if (!it) return;
  sfx('ui'); it.fn();
}
function menuKey(code) {
  const n = menuItems().length;
  if (!n) return;
  if (['ArrowUp', 'KeyW'].includes(code)) focus = (focus + n - 1) % n;
  if (['ArrowDown', 'KeyS'].includes(code)) focus = (focus + 1) % n;
  if (['Enter', 'Space', 'KeyJ', 'KeyZ', 'NumpadEnter'].includes(code)) choose(focus);
  if (code === 'Escape') {
    if (screen === 'pause') open('play');
    else if (screen === 'level' || screen === 'how') open('title');
  }
}
function drawButtons() {
  const {items, rects} = menuLayout();
  rects.forEach((r, i) => {
    const art = down === i ? 'plank-down' : focus === i ? 'plank-hot' : 'plank', dy = down === i ? r.h * 0.04 : 0;
    g.drawImage(IMG[art], r.x, r.y + dy, r.w, r.h);
    text(items[i].label, r.x + r.w / 2, r.y + r.h * 0.5 + dy, r.h * 0.5, focus === i ? 'gold' : 'white', 'center', r.w * 0.58);
  });
}
function board(x, y, w, h) { g.drawImage(IMG.board, x, y, w, h); }

// ---------- marks drawn over the 3D picture ----------
const INK = '#26160e';
function blob(fn, col) {
  g.beginPath(); fn(); g.fillStyle = col; g.fill();
  g.strokeStyle = INK; g.lineWidth = S * 0.05; g.lineJoin = 'round'; g.stroke();
}
function drawMarks() {
  const b = m.ball, [bx, by] = project(b.x, b.y, b.z);
  if ((b.sup || b.hot) && !b.held) {
    trail.forEach((q, i) => {
      const a = (i + 1) / trail.length, [x, y] = project(q.x, q.y, q.z), r = BALL_R * S;
      g.fillStyle = b.sup ? `rgba(255,${90 + a * 130 | 0},30,${a * 0.55})` : `rgba(255,250,232,${a * 0.25})`;
      g.beginPath(); g.arc(x, y, r * (b.sup ? 0.7 + a : 0.5 + a * 0.5), 0, 7); g.fill();
    });
  }
  if (by < 0) blob(() => { g.moveTo(bx, 6); g.lineTo(bx + S * 0.3, 6 + S * 0.45); g.lineTo(bx - S * 0.3, 6 + S * 0.45); g.closePath(); }, '#ffcc33');
  for (const p of m.players) if (p.state === 'down') for (let i = 0; i < 3; i++) {
    const a = clock * 4 + i * 2.1, [x, y] = project(p.x, 1.5, p.z);
    text('*', x + Math.cos(a) * S * 0.6, y - S * 0.55 + Math.sin(a) * S * 0.18, S * 0.55, 'gold');
  }
  // the timing ring for the player you hold: it closes on the ball as the ball comes into reach
  if (b.held || b.tossed || m.phase !== 'rally') return;
  const me = m.players[0];
  if (me.human !== null && !(m.poss === 0 && m.last === 0) && claimant(m, 0) === 0) {
    const spike = m.poss === 0 && m.touches === 2;
    const at = whenAt(b, spike ? 3.9 : 2.0);
    if (at && at.t < 1.1) {
      const now = canReach(me, b) >= 0;
      g.strokeStyle = now ? '#ffcc33' : 'rgba(255,250,232,.85)'; g.lineWidth = S * 0.07;
      g.beginPath(); g.arc(bx, by, S * (0.5 + at.t * 1.7), 0, 7); g.stroke();
    }
  }
}

function hint() {
  const me = m.players[0], b = m.ball, hitKey = touchy ? 'RED BUOY' : 'J', jumpKey = touchy ? 'BLUE BUOY' : 'K';
  if (m.phase === 'serve') {
    if (m.server !== 0) return '';
    return b.tossed ? `${hitKey} AGAIN AS IT DROPS` : `YOUR SERVE: ${hitKey} TO TOSS`;
  }
  if (m.phase !== 'rally' || claimant(m, 0) !== 0 || (m.poss === 0 && m.last === 0)) return '';
  if (m.poss === 0 && m.touches === 2) return me.y > 0.3 ? `${hitKey} TO SPIKE!` : `${jumpKey} TO JUMP`;
  if (m.poss === 0 && m.touches === 1) return `${hitKey} TO SET`;
  return `GET TO THE RING, ${hitKey} TO BUMP`;
}

function drawHud() {
  const sw = Math.min(portrait ? W * 0.82 : W * 0.4, 430), sh = sw * 110 / 520;
  const x = portrait ? 8 : (W - sw) / 2, y = 6;
  g.drawImage(IMG.score, x, y, sw, sh);
  const [a, b] = m.teams;
  text(a.name, x + sw * 0.215, y + sh * 0.5, sh * 0.3, 'aqua', 'center', sw * 0.28);
  text(b.name, x + sw * 0.785, y + sh * 0.5, sh * 0.3, 'coral', 'center', sw * 0.28);
  text(`${m.score[0]} - ${m.score[1]}`, x + sw / 2, y + sh * 0.49, sh * 0.62, 'gold');
  for (let i = 0; i < 3; i++) {
    const t = m.phase === 'rally' && m.poss >= 0, used = t && i < m.touches;
    blob(() => g.arc(x + sw / 2 + (i - 1) * sh * 0.34, y + sh * 1.1, sh * 0.11, 0, 7), used ? (m.poss ? '#ff5c50' : '#48dedc') : 'rgba(255,250,232,.55)');
  }
  const P = padLayout();
  if (screen === 'play') g.drawImage(IMG[btnTouch.pause !== null ? 'pause-down' : 'pause'], P.pause.x - P.pause.r, P.pause.y - P.pause.r, P.pause.r * 2, P.pause.r * 2);
  if (screen !== 'play') return;
  const h = hint(), fs = Math.min(30, W * (portrait ? 0.055 : 0.028));
  if (h) text(h, W / 2, portrait ? sh + 34 : sh * 1.42 + fs * 0.5, fs, 'gold', 'center', W * 0.94);
  if (lineT > 0 && line) {
    g.globalAlpha = Math.min(1, lineT * 3);
    text(line, W / 2, portrait ? H * 0.69 : (touchy ? sh * 1.42 + fs * 1.8 : H - fs * 0.8), fs, 'white', 'center', W * 0.92);
    g.globalAlpha = 1;
  }
  if (touchy) {
    const art = (n, q) => g.drawImage(IMG[n], q.x - q.r, q.y - q.r, q.r * 2, q.r * 2);
    g.globalAlpha = 0.86;
    art(btnTouch.hit !== null ? 'hit-down' : 'hit', P.hit);
    art(btnTouch.jump !== null ? 'jump-down' : 'jump', P.jump);
    const c = stick.id !== null ? {x: stick.ox, y: stick.oy, r: P.stick.r} : P.stick;
    g.globalAlpha = stick.id !== null ? 0.8 : 0.5;
    art('stick', c);
    art('knob', {x: c.x + stick.x * c.r * 0.55, y: c.y + stick.y * c.r * 0.55, r: c.r * 0.43});
    g.globalAlpha = 1;
  }
}

function drawFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i]; f.t += dt;
    if (f.t > f.life) { fx.splice(i, 1); continue; }
    const a = 1 - f.t / f.life;
    if (f.word) {
      const pop = Math.min(1, f.t * 9), size = S * f.size * (0.6 + 0.4 * pop);
      const half = textW(f.word, size) / 2 + 6;
      g.globalAlpha = Math.min(1, a * 2.5);
      const [wx, wy] = project(f.x, f.y + f.t * 0.9, f.z);
      text(f.word, Math.min(W - half, Math.max(half, wx)), Math.max(size, wy), size, f.col);
    } else {
      f.vy -= 16 * dt; f.x += f.vx * dt; f.y = Math.max(0, f.y + f.vy * dt);
      g.globalAlpha = a; g.fillStyle = f.col;
      const [px, py] = project(f.x, f.y, f.z);
      g.beginPath(); g.arc(px, py, f.r * S, 0, 7); g.fill();
    }
  }
  g.globalAlpha = 1;
}

const HOW = () => touchy ? [
  'DRAG ON THE LEFT TO RUN', 'RED BUOY: BUMP, SET, SPIKE', 'BLUE BUOY: JUMP, AND BLOCK AT THE NET', 'RED BUOY WHEN IT IS TOO FAR: DIVE',
  'PUSH THE STICK AS YOU HIT TO AIM', 'A GLOWING SET + A SPIKE AT FULL REACH', 'IS A SUPER SLAM',
] : [
  'WASD OR ARROWS: RUN', 'J OR SPACE: BUMP, SET, SPIKE', 'K OR X: JUMP, AND BLOCK AT THE NET', 'J WHEN THE BALL IS TOO FAR: DIVE',
  'HOLD A DIRECTION AS YOU HIT TO AIM', 'GAMEPAD: X HIT, A JUMP, START PAUSE', 'A GLOWING SET + A SPIKE AT FULL REACH IS A SUPER SLAM',
];

function drawMenus() {
  if (screen === 'play') return;
  if (screen !== 'title') { g.fillStyle = 'rgba(8,26,38,.45)'; g.fillRect(0, 0, W, H); }
  const lay = menuLayout();
  if (screen === 'title') {
    const lh = lay.logoH, lw = lh * 1000 / 470;
    g.drawImage(IMG.logo, (W - lw) / 2, (portrait ? H * 0.1 : H * 0.005) + Math.sin(clock * 1.6) * 4, lw, lh);
  } else if (screen === 'how') {
    const bw = Math.min(W * 0.97, 860), bh = H * (portrait ? 0.66 : 0.8), top = H * (portrait ? 0.1 : 0.015);
    board((W - bw) / 2, top, bw, bh);
    text('HOW TO PLAY', W / 2, top + bh * 0.13, Math.min(bh * 0.12, bw * 0.09), 'gold');
    const L_ = HOW(), fs = Math.min(bh * 0.065, bw * 0.05);
    L_.forEach((s, i) => text(s, W / 2, top + bh * 0.28 + i * bh * 0.095, fs, i >= (touchy ? 5 : 6) ? 'aqua' : 'white', 'center', bw * 0.88));
  } else {
    const r0 = lay.rects[0], rl = lay.rects.at(-1), bw = Math.min(W * 0.96, r0.w * 1.35);
    const top = r0.y - r0.h * 1.75;
    board((W - bw) / 2, top, bw, rl.y + rl.h + r0.h * 0.5 - top);
    let t = screen === 'level' ? 'PICK A FIGHT' : screen === 'pause' ? 'TIME OUT' : m.winner === 0 ? 'YOU WIN!' : 'THEY TAKE IT';
    text(t, W / 2, r0.y - r0.h * 0.82, r0.h * 0.78, screen === 'over' && m.winner === 1 ? 'coral' : 'gold', 'center', bw * 0.84);
  }
  drawButtons();
}

// ---------- the loop ----------
let last = performance.now(), acc = 0, demo = null;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt;
  const pad = readPad();
  if (screen === 'play' || screen === 'over') {
    acc += dt * (window.__slamSpeed || 1);
    let first = true;
    while (acc >= DT) {
      const inp = humanInput(pad);
      if (!first) inp.a = inp.b = false;
      else { pressA = pressB = false; }
      first = false;
      step(m, [inp]);
      const pt = m.events.find((e) => e.type === 'point');
      if (pt) m.wonBy = pt.team;
      if (m.events.length) takeEvents();
      if (!m) break;
      acc -= DT;
    }
    if (m && !m.ball.held) { trail.push({x: m.ball.x, y: m.ball.y, z: m.ball.z}); if (trail.length > 10) trail.shift(); }
  } else { acc = 0; pressA = pressB = false; }

  if (!m) {   // behind the menus two computer teams play on their own
    if (!demo || demo.phase === 'over') demo = newMatch({teams: [TEAMS[0], TEAMS[5]], humans: [null, null, null, null], seed: (Math.random() * 1e9) | 0});
    for (let t = 0; t < dt; t += DT) { step(demo, []); const e = demo.events.find((x) => x.type === 'point'); if (e) demo.wonBy = e.team; demo.events.length = 0; }
  }
  const focusX = m && portrait ? m.ball.x * 0.55 + m.players[0].x * 0.25 : 0;
  const lim = portrait ? Math.max(0, L + 1.6 - W / S / 2) : 0;
  cam += (Math.max(-lim, Math.min(lim, focusX)) - cam) * Math.min(1, dt * 4);
  shake = Math.max(0, shake - dt * 2.2); flash = Math.max(0, flash - dt * 2);
  cheer = Math.max(0, cheer - dt); lineT = Math.max(0, lineT - dt);

  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  world.render(m || demo, clock, screen === 'pause' ? 0 : dt, cheer, screen === 'pause' ? 0 : shake, cam);
  if (m) { drawMarks(); drawFx(screen === 'pause' ? 0 : dt); }
  if (flash > 0) { g.fillStyle = `rgba(255,240,190,${flash * 0.5})`; g.fillRect(0, 0, W, H); }
  if (m && screen !== 'over') drawHud();
  drawMenus();
  requestAnimationFrame(frame);
}

resize();
load().then(() => {
  world.init(document.getElementById('world'));
  worldOk = true; resize();
  document.getElementById('boot').remove();
  screen = 'title';
  requestAnimationFrame(frame);
}, (err) => {
  document.getElementById('boot').textContent = 'Saltwater Slam did not load (' + err.message + '). Check your connection and reload.';
});

// for the play script
window.__slam = {get m() { return m; }, get screen() { return screen; }, buttons() { return menuLayout().rects.map((r, i) => ({...r, label: menuItems()[i].label})); }, pad: padLayout};
