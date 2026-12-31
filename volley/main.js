// Saltwater Slam: drawing, input and menus. The game itself is core.js.
import {L, D, NET, G, BALL_R, DT, TEAMS, newMatch, step, award, whenAt, claimant, canReach, serveTarget, advice, gamePoint, SERVE_CLOCK} from './core.js';
import {stinger, play as sfx, wake, soundOn, setSound, musicIsOn, setMusic, setTune} from './audio.js';
import * as world from './world.js';
import {savedHero} from './hero.js';
import { createPunch } from '../core/punch/punch.js';
import { First, Hand } from '../core/first/first.js';
import { Ease } from './ease.js';
import { Loading } from '../core/loading/loading.js';
import { endSign, clearEnd } from '../puzzle/shared/endscene.js';
const project = world.project;

const cv = document.getElementById('view'), g = cv.getContext('2d');
// the loading screen (core/loading): real steps, 100 only when the title answers to a tap
const LD = Loading.show({ steps: [{id: 'ui', weight: 2}, {id: 'world', weight: 6}, {id: 'first', weight: 2}], look: {font: '"Chakra Petch"', color: '#fffae8', bg: '#0b2a3a', fill: '#ffcc33'} });
document.getElementById('boot')?.remove();
let W = 0, H = 0, dpr = 1, portrait = false, S = 40, worldOk = false;
const touchy = matchMedia('(pointer:coarse)').matches;

// ---------- art ----------
const IMG = {};
let FONT = null;
const NAMES = ['plank', 'plank-hot', 'plank-down', 'plank-off', 'board', 'score', 'hit', 'hit-down', 'jump', 'jump-down', 'stick', 'knob', 'pause', 'pause-down', 'logo', 'font-white', 'font-gold', 'font-coral', 'font-aqua'];
// one dropped request must not stop the game from starting: each file gets three tries
async function withRetry(name, get) {
  for (let t = 1; ; t++) {
    try { return await get(); } catch (e) {
      if (t === 3) throw new Error(name + ' could not be fetched');
      await new Promise((r) => setTimeout(r, 400 * t));
    }
  }
}
let uiDone = 0;
async function load() {
  // the court's painted words (world.js canvas text) are drawn once: the own font must be in before that, never a system face baked in
  await Promise.all(['500', '700'].map((w) => document.fonts.load(w + ' 38px "Chakra Petch"'))).catch(() => {});
  const url = (f) => new URL('./ui/' + f, import.meta.url);
  await Promise.all(NAMES.map((n) => withRetry(n + '.png', () => new Promise((ok, no) => {
    const im = new Image();
    im.onload = () => { IMG[n] = im; LD.progress('ui', (++uiDone) / (NAMES.length + 1)); ok(); }; im.onerror = no;
    im.src = url(n + '.png');
  }))));
  FONT = await withRetry('font.json', async () => {
    const r = await fetch(url('font.json'));
    if (!r.ok) throw new Error(r.status);
    return r.json();
  });
  LD.done('ui');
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
let slowT = 0, superT = 0, stop = 0, streak = [0, 0], streakTeam = -1;   // hit-stop seconds; points in a row
let screen = 'loading', m = null, cfg = null, clock = 0, shake = 0, flash = 0, cheer = 0;
const fx = [];       // particles and pop-up words
const trail = [];    // where the ball has just been
let line = '', lineT = 0, call = null;

// after every rally the referee's card drops in from the top
function drawCall(dt) {
  if (!call) return;
  if (screen !== 'pause') call.t += dt;
  if (call.t > 2) { call = null; return; }
  const inK = Math.min(1, call.t * 5), outK = Math.min(1, (2 - call.t) * 5), k = Math.min(inK, outK);
  // upright it drops in over the sky; on a wide screen it drops into the corner, so the ball bouncing away stays visible
  const w = Math.min(W * (portrait ? 0.7 : 0.22), portrait ? 330 : 250), h = w * 0.62;
  // it never crosses the pause button, on its way in or out
  const P = padLayout(), clear = P.pause.x - P.pause.r - 8;
  const x = Math.min(portrait ? (W - w) / 2 : W - w - 10, clear - w), y = -h + k * (h + (portrait ? H * 0.14 : 12));
  call.rect = {x, y, w, h};
  g.drawImage(IMG.board, x, y, w, h);
  text('POINT!', x + w / 2, y + h * 0.4, h * 0.42, 'gold', 'center', w * 0.84);
  text(m.teams[call.team].name, x + w / 2, y + h * 0.75, h * 0.2, call.team ? 'coral' : 'aqua', 'center', w * 0.8);
}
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
let streakM = null;
function streakBanner(team) {
  if (streakM !== m) { streakM = m; streak = [0, 0]; }
  streak[team]++; streak[1 - team] = 0;
  const n = streak[team], me = (m && m.me) ? 1 : 0;
  const words = {3: 'HAT TRICK!', 5: 'FIVE IN A ROW!', 7: 'UNSTOPPABLE!', 10: 'LEGENDARY!'};
  if (words[n] && m) {
    const x = team === me ? -2 : 2;
    word(words[n], x, 3.4, 0, team === me ? 'gold' : 'coral', 1.1);
    flash = Math.max(flash, 0.35); world.punch(0.35); cheer = Math.max(cheer, 4); stinger('riser');
  }
}
/* ?clean=1: no floating words, no captions and no scoreboard, for filming the play itself */
const CLEAN = new URLSearchParams(location.search).get('clean') === '1';
function say(k) { if (CLEAN) return; const a = SAY[k]; line = a[Math.floor(Math.random() * a.length)]; lineT = 2.4; }

const LEVELS = [
  {label: 'EASY', foe: 0, skill: 0.32},
  {label: 'NORMAL', foe: 2, skill: 0.6},
  {label: 'HARD', foe: 5, skill: 0.88},
];
const HUMANS = {solo: [0, null, null, null], together: [0, 1, null, null], versus: [0, null, 1, null], online: [0, 1, null, null], onlineVs: [0, null, 1, null], onlineParty: [null, null, null, null]};   // party: nobody holds the TV's own kid until somebody presses a key on the TV (net.tv)
let mode = 'solo';
const isOnline = () => mode === 'online' || mode === 'onlineVs' || mode === 'onlineParty';
const oneHere = () => mode === 'solo' || isOnline();   // one person at this screen

// ---------- playing with a friend online (ONLINE.md) ----------
let net = null;   // {N, room, host, code, say, friend, id, input, out, snap, sent}
const codeBox = document.getElementById('code');
function leaveRoom() {
  if (net && net.room) net.room.leave();
  net = null; codeBox.hidden = true;
}
function toTitle() { leaveRoom(); m = null; versus = null; setTune('menu'); open('title'); }
// which kids friends get, in the order they arrive
const SEATS = {online: [1], onlineVs: [2], onlineParty: [2, 1, 3, 0]};   // party: four phones fit: the TV's own kid (seat 0) is the last seat and goes to a phone unless somebody played on the TV first
function startOnline() {
  startMatch({foe: 2, mine: 1, skill: 0.6, mode: net.kind});
  for (const [seat, f] of net.friends) m.players[seat].human = f.slot;
  if (net.kind === 'onlineParty' && net.tv && !net.friends.has(0)) m.players[0].human = 0;   // the TV's kid is a person only if somebody pressed a key on the TV
  net.id++; net.out = [];
}
async function hostOnline(kind) {
  open('online'); net = {host: true, kind, friends: new Map(), say: 'OPENING A ROOM...', id: 0, sent: 0};
  const mine = net, party = kind === 'onlineParty'; mine.seatList = [...SEATS[kind]];
  const count = () => { mine.say = party ? `${mine.friends.size + (mine.tv ? 1 : 0)} OF 4 ARE IN` : 'GIVE THIS CODE TO YOUR FRIEND'; };
  try {
    mine.N = await import('./net.js');
    mine.code = mine.N.newCode();
    const room = await mine.N.openRoom(mine.code, true, mine.seatList, {
      onGuest(seat) {
        const taken = new Set([...mine.friends.values()].map((f) => f.slot));
        const slot = [1, 2, 3, 0].find((n) => !taken.has(n));
        mine.friends.set(seat, {slot, input: {mx: 0, mz: 0, a: false, b: false}});
        count();
        if (m && isOnline()) m.players[seat].human = slot;   // somebody arriving mid-match takes their kid at once
        else if (!party) startOnline();
      },
      onGuestGone(seat) {
        mine.friends.delete(seat); count();
        if (m && isOnline()) { const q = m.players[seat]; q.human = null; word('A FRIEND LEFT', q.x, 3.4, q.z, 'coral', 0.6); }
      },
      onInput(seat, d) { const f = mine.friends.get(seat); if (!f) return; const i = f.input; i.mx = +d.mx || 0; i.mz = +d.mz || 0; i.a = i.a || !!d.a; i.b = i.b || !!d.b; },
    });
    if (net !== mine) { room.leave(); return; }
    mine.room = room; count();
  } catch (e) { mine.say = 'COULD NOT OPEN A ROOM. CHECK YOUR CONNECTION.'; console.warn(e); }
}
function joinOnline() {
  open('online'); net = {host: false, say: 'TYPE YOUR FRIEND\'S CODE', typing: true};
  codeBox.hidden = false; codeBox.value = ''; codeBox.focus();
}
async function connectOnline() {
  const code = codeBox.value.toUpperCase().replace(/[^A-Z]/g, ''), mine = net;
  if (code.length !== 4) { mine.say = 'THE CODE IS FOUR LETTERS'; return; }
  mine.typing = false; mine.code = code; mine.say = 'LOOKING FOR THEM...'; codeBox.hidden = true; codeBox.blur();
  try {
    mine.N = await import('./net.js');
    const room = await mine.N.openRoom(code, false, [], {
      onWelcome() { mine.say = 'YOU ARE IN! WAITING FOR THE HOST'; },
      onSnap(s) { if (net === mine) mine.snaps = [...(mine.snaps || []), s]; },
      onFull() { mine.say = 'THAT GAME IS FULL'; },
      onHostGone() { if (net !== mine) return; leaveRoom(); m = null; setTune('menu'); open('online'); net = {host: false, say: 'YOUR FRIEND LEFT THE GAME', over: true}; },
    });
    if (net !== mine) { room.leave(); return; }
    mine.room = room;
  } catch (e) { mine.say = 'COULD NOT CONNECT. CHECK YOUR CONNECTION.'; console.warn(e); }
}
// the friend's side: take what the host sent, show it, send what we press
function guestFrame(dt, pads) {
  for (const s of net.snaps || []) {
    if (s.id !== net.id || !m) {
      net.id = s.id; mode = s.kind; setTune('match');
      m = newMatch({teams: s.teams.map((i) => TEAMS[i]), humans: HUMANS[mode]});
      m.me = s.seat; m.events.length = 0; fx.length = 0; trail.length = 0; call = null; did = null;
      if (screen !== 'pause') open('play');
    }
    net.N.decode(m, s);
    m.events.push(...s.ev);
    if (m.events.length) takeEvents();
  }
  net.snaps = [];
  if (!m) return;
  if (screen === 'over' && m.phase !== 'over') open('play');
  net.N.ease(m, dt);
  const i = humanInputs(pads)[0], live = screen === 'play', out = {mx: live ? i.mx : 0, mz: live ? i.mz : 0, a: live && i.a, b: live && i.b};
  clearPresses();
  const key = JSON.stringify(out);
  if (net.room && (key !== net.last || clock - net.sent > 0.25)) { net.room.sendInput(out); net.last = key; net.sent = clock; }
  if (!m.ball.held) { trail.push({x: m.ball.x, y: m.ball.y, z: m.ball.z}); if (trail.length > 10) trail.shift(); }
}

// the tournament: the four other open teams from weakest to strongest, then the Leviathans
const SKILLS = [0.32, 0.42, 0.44, 0.52, 0.7];
function readCup() {
  try {
    const c = JSON.parse(localStorage.getItem('slam.cup'));
    return c && c.team >= 0 && c.team < 5 && c.round >= 0 && c.round <= 5 ? c : null;
  } catch { return null; }
}
let cup = readCup();
function saveCup(c) { cup = c; try { if (c) localStorage.setItem('slam.cup', JSON.stringify(c)); else localStorage.removeItem('slam.cup'); } catch { /* storage blocked or full: the cup still plays from memory (a throw here stopped the menu and the frame loop) */ } }
const ladder = (team) => [...[0, 1, 2, 3, 4].filter((i) => i !== team), 5];
// before a cup match: who you are about to play, and where. Any press moves on.
const VENUE_NAMES = ['THE BEACH', 'CITY ROOFTOP', 'SUNSET PIER', 'NIGHT BOARDWALK'];
let versus = null, did = null;
function tally(e) {
  if (e.type === 'point') { if (e.why === 'out' && m.last === 0) did.out++; }
  else if (e.who !== 0) return;
  else if (e.type === 'jump') did.jumps++;
  else if (e.type === 'dive') did.dives++;
  else if (e.type === 'mine') did.calls++;
  else if (['serve', 'bump', 'dig', 'set', 'spike', 'super', 'free', 'block', 'shank', 'crush'].includes(e.type)) did.touches++;
}
function drawVersus(dt) {
  versus.t += dt;
  if (versus.t > 3.2) { versus = null; return; }
  const k = Math.min(1, versus.t * 4, (3.2 - versus.t) * 5);
  g.globalAlpha = k;
  g.fillStyle = 'rgba(8,26,38,.6)'; g.fillRect(0, 0, W, H);
  const bw = Math.min(W * 0.96, portrait ? 520 : H * 1.5), bh = portrait ? Math.min(H * 0.82, bw * 1.75) : H * 0.94, x = (W - bw) / 2, y = (H - bh) / 2;
  board(x, y, bw, bh);
  const fs = Math.min(bh * (portrait ? 0.055 : 0.11), bw * 0.09);
  text(cup.round === 4 ? 'THE FINAL' : `ROUND ${cup.round + 1}`, W / 2, y + bh * (portrait ? 0.1 : 0.16), fs * 1.3, 'gold');
  text(VENUE_NAMES[m.venue], W / 2, y + bh * (portrait ? 0.17 : 0.29), fs * 0.8, 'white', 'center', bw * 0.8);
  const slide = (1 - Math.min(1, versus.t * 2.5)) ** 2 * bw * 0.3;
  const pw = portrait ? bw * 0.66 : bw * 0.4, ph = pw / 1.4;
  const spots = portrait ? [[W / 2 - pw / 2 - slide, y + bh * 0.21], [W / 2 - pw / 2 + slide, y + bh * 0.6]] : [[x + bw * 0.055 - slide, y + bh * 0.37], [x + bw * 0.545 + slide, y + bh * 0.37]];
  m.teams.forEach((t, i) => {
    const [px, py] = spots[i];
    g.drawImage(world.teamPicture(t), px, py, pw, ph);
    text(t.name, px + pw / 2, py + ph + fs * 0.35, fs * 0.72, i ? 'coral' : 'aqua', 'center', pw);
  });
  text('VS', W / 2, portrait ? y + bh * 0.575 : y + bh * 0.62, fs * 1.5, 'gold');
  g.globalAlpha = 1;
}

function playRound() { startMatch({mine: cup.team, foe: ladder(cup.team)[cup.round], skill: SKILLS[cup.round], mode: 'solo', cup: true}); }

const heroPick = savedHero();   // the arcade's saved hero (look only), or null
function startMatch(c) {
  cfg = c; mode = c.mode || 'solo'; setTune('match');
  const foe = TEAMS[mode === 'versus' ? 1 : c.foe], mine = TEAMS[mode === 'versus' ? 0 : (c.mine ?? 1)];   // two people against each other: evenly matched sides (DUNE DOGS against GULL GANG, 56:44 in the sim) and alike partners
  m = newMatch({teams: [mine, foe], humans: HUMANS[mode], seed: (Math.random() * 1e9) | 0, to: SHORT ? 2 : c.cup ? 11 : 15});
  call = null; padOwner = {};
  m.venue = c.cup ? [0, 1, 2, 3, 3][cup.round] : 0;
  versus = c.cup ? {t: 0} : null;
  first.start(); ease = mode === 'solo' && c.skill < 0.7 && helpOn() ? new Ease() : null; autoSeen = 0;
  did = {touches: 0, jumps: 0, out: 0, dives: 0, calls: 0};
  for (const p of m.players) p.skill = mode === 'versus' ? [0.45, 0.6, 0.75][Math.max(0, LEVELS.findIndex((l) => l.label === c.label))] : p.team ? c.skill : 0.78;   // versus: the level sets how good BOTH computer partners are, always alike
  fx.length = 0; trail.length = 0; line = ''; lineT = 0; screen = 'play'; focus = 0;
}

// ---------- the feel of a hit and the first minute (core/punch, core/first): picture, buzz and pace; ease.js is the help in a first match ----------
const punch = createPunch({seed: 7, juice: {shake: (px) => { shake = Math.max(shake, px * 0.027); }, pop: (s, x, y, o) => { if (!CLEAN) fx.push({px: x, py: y, t: 0, life: 0.95, word: s, col: o.color, size: 0.9}); }}});
/** One hit at a place on the court; the buzz is only for the person who holds this kid. */
function slam(e, power, text, col) {
  const at = project(e.x ?? 0, e.y ?? 1, e.z ?? 0), mine = e.who === (m.me || 0) && m.players[e.who].human !== null, r = punch({x: at[0], y: at[1], power, text, color: col, vib: mine || text ? undefined : false});
  if (power >= 0.3) stop = Math.max(stop, Math.min(0.09, r.stop));
}
const first = new First({key: 'volley', idle: 3, wins: 8}), hand = new Hand({size: 60});
let ease = null, autoSeen = 0;
// the help is there until the first match is won, and comes back after a match that was lost badly (under a third of the points); inside a match it fades by itself as soon as somebody can play
const helpOn = () => { try { return localStorage.getItem('slam.help') !== '0'; } catch { return true; } };
function helpNext() { if (mode !== 'solo') return; const [a, b] = m.score, to = m.winner === 0 ? '0' : a * 3 < b ? '1' : ''; try { if (to) localStorage.setItem('slam.help', to); } catch { /* storage is closed: help next time too */ } }
const comes = () => m && m.phase === 'rally' && claimant(m, 0) === 0 && !(m.poss === 0 && m.last === 0) && (whenAt(m.ball, m.touches === 2 && m.poss === 0 ? 3.9 : 2) || {t: 9}).t < 1.1;
// a new player gets the finger on the red buoy at the moment a press is right: at their serve, and when the ring closes
function showFirst(dt) {
  if (!m || !ease || screen !== 'play' || versus) { hand.show(null); return; }
  first.tick(dt); const p = m.players[0], b = m.ball, now = m.phase === 'serve' ? m.server === 0 && (b.held || (b.vy < 0 && b.y < 3)) : comes() && canReach(p, b, 1.2) >= 0, B = padLayout().hit;
  hand.show(touchy && now && (first.show || (m.phase === 'serve' && !first.done && m.phaseT > 1.5)) ? {kind: 'tap', at: [B.x - B.r * 0.1, B.y + B.r * 0.35]} : null, dt);
}

function word(str, x, y, z, col, size = 0.8) { if (CLEAN) return; fx.push({x, y, z, t: 0, life: 0.95, word: str, col, size}); }

function takeEvents() {
  if (net && net.host && net.out) net.out.push(...m.events);
  for (const e of m.events) {
    if (did) tally(e);
    if (ease && e.who === 0 && ['serve', 'bump', 'dig', 'set', 'spike', 'super', 'free', 'block'].includes(e.type)) { if (ease.auto === autoSeen) first.win(); autoSeen = ease.auto; }
    if (ease && e.type === 'point' && e.team === 1 && e.why !== 'out') first.miss('late');
    const p = e.who !== undefined ? m.players[e.who] : null;
    switch (e.type) {
      case 'toss': case 'jump': sfx(e.type); break;
      case 'dive': sfx('dive'); world.effect('dust', p.x, 0.2, p.z, 0.9); break;
      case 'serve': trail.length = 0; if (e.who !== undefined) slam(e, 0.3); break;
      case 'bump': sfx('bump'); slam(e, e.bowled ? 0.45 : 0.15); world.effect('sparks', e.x, e.y, e.z, 0.55); word(e.bowled ? 'OOF!' : 'PLOK!', e.x, e.y + 0.9, e.z, e.bowled ? 'coral' : 'white', 0.55); break;
      case 'free': sfx('free'); slam(e, 0.2); world.effect('sparks', e.x, e.y, e.z, 0.55); break;
      case 'set':
        sfx('set'); slam(e, e.perfect ? 0.3 : 0.12); world.effect(e.perfect ? 'stars' : 'sparks', e.x, e.y, e.z, e.perfect ? 0.8 : 0.45);
        if (e.perfect) { sfx('perfect'); word('PERFECT!', e.x, e.y + 1, e.z, 'gold', 0.75); }
        else word('NICE!', e.x, e.y + 1, e.z, 'aqua', 0.6);
        break;
      case 'dig': sfx('dig'); slam(e, 0.45); world.effect('dust', e.x, 0.3, e.z, 1); say('dig'); break;
      case 'shank': sfx('shank'); slam(e, 0.4); world.effect('sparks', e.x, e.y, e.z, 0.6); word('SHANK!', e.x, e.y + 1, e.z, 'coral', 0.7); break;
      case 'crush': sfx('crush'); slam(e, 0.8); world.punch(0.8); world.effect('dust', e.x, 0.3, e.z, 1.5); world.effect('stars', e.x, e.y, e.z, 0.9); say('crush'); break;
      case 'spike': sfx('spike'); slam(e, 0.6); world.punch(0.45); world.effect('sparks', e.x, e.y, e.z, 1); word('SMASH!', e.x, e.y + 0.9, e.z, 'white', 0.8); break;
      case 'super': sfx('super'); sfx('roar'); slam(e, 1); flash = 0.9; world.punch(1); cheer = Math.max(cheer, 3); superT = 0.5; slowT = 0.5; world.push(1); for (const [dx, dz, s] of [[0, 0, 3.0], [-0.9, 0.5, 2.2], [0.9, -0.5, 2.2], [0, 1.1, 1.8]]) world.effect('dust', e.x + dx, 0.15, e.z + dz, s); world.effect('explosion-small', e.x, e.y, e.z, 1.8); word('SUPER SLAM!', e.x, e.y + 1.1, e.z, 'gold', 1.25); say('super'); break;
      case 'block': sfx('block'); slam(e, 0.65); world.punch(0.55); cheer = Math.max(cheer, 1.5); world.effect('sparks', e.x, e.y, e.z, 0.9); word('BLOCK!', e.x, e.y + 0.9, e.z, 'aqua', 0.9); say('block'); break;
      case 'net': sfx('net'); break;
      case 'mine': sfx('ui'); word('MINE!', e.x, 3, e.z, 'gold', 0.7); break;
      case 'land': sfx('land'); if (!e.inside) sfx('ohh'); world.effect('dust', e.x, 0.2, e.z, e.sup ? 1.8 : 1); if (e.sup) shake = 0.6; break;
      case 'point': if (cfg && cfg.cup && m.winner === 0 && !m.cupSaved) { m.cupSaved = true; saveCup({team: cup.team, round: cup.round + 1}); }   // saved the moment the last point lands, not 2 s later at the result sign
        sfx('point'); slam({x: m.ball.x, y: 1.2, z: m.ball.z}, 0.5, '+1', e.team === (m.players[m.me || 0].team) ? 'gold' : 'coral'); cheer = 2; streakBanner(e.team); say(e.rally > 14 ? 'long' : e.why); call = {team: e.team, t: 0}; break;
      case 'over':
        helpNext(); sfx('over'); screen = 'over'; focus = 0; cheer = 6; showEndSign();
        stinger(mode === 'versus' || m.winner === m.players[m.me || 0].team ? 'win' : 'lose');
        if (cfg && cfg.cup && m.winner === 0 && !m.cupSaved) { m.cupSaved = true; saveCup({team: cup.team, round: cup.round + 1}); }
        overAt = clock;
        break;
    }
    if (e.type === 'serve') continue;
  }
  if (m.events.some((e) => e.type === 'serve' ) ) trail.length = 0;
  m.events.length = 0;
}

// ---------- input ----------
const keys = new Set();
const press = [{a: false, b: false}, {a: false, b: false}];
const stick = {id: null, ox: 0, oy: 0, x: 0, y: 0};
const btnTouch = {hit: null, jump: null, pause: null};
let padPrev = {};
// the TV's own kid in a party: whoever presses a key on the TV takes it, unless a phone already holds that seat; from then on no phone is given it
function tvPlays() {
  if (!net || !net.host || net.kind !== 'onlineParty' || net.tv || net.friends.has(0)) return;
  net.tv = true; net.seatList.splice(0, net.seatList.length, ...net.seatList.filter((q) => q !== 0));
  if (m) m.players[0].human = 0;
  net.say = `${net.friends.size + 1} OF 4 ARE IN`;
}
addEventListener('keydown', (e) => {
  wake();
  if (e.target !== codeBox && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.target === codeBox) { if (e.code === 'Enter') connectOnline(); else if (e.code === 'Escape') toTitle(); return; }
  keys.add(e.code);
  if (screen === 'play') {
    if (versus && versus.t > 0.35) { versus = null; return; }
    if (e.code === 'Escape' || e.code === 'KeyP') { open('pause'); return; }
    if (/^(Key[WASDJKZX]|Arrow(Up|Down|Left|Right)|Space|ShiftLeft)$/.test(e.code)) tvPlays();
    if (['KeyJ', 'KeyZ', 'Space'].includes(e.code)) press[0].a = true;
    if (['KeyK', 'KeyX', 'ShiftLeft'].includes(e.code)) press[0].b = true;
    const two = oneHere() ? 0 : 1;
    if (['Period', 'Numpad1', 'Enter'].includes(e.code)) press[two].a = true;
    if (['Slash', 'Numpad2', 'ShiftRight'].includes(e.code)) press[two].b = true;
  } else menuKey(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
// whenever the page loses the screen, nothing stays held: keys, the stick, the buttons (an app switch must not leave a thumb pushed)
function letGo() { keys.clear(); resetTouch(); press[0].a = press[0].b = false; }
addEventListener('blur', () => { letGo(); if (screen === 'play' && !window.__slamTest) open('pause'); });
addEventListener('pagehide', letGo);
document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); if (screen === 'play') open('pause'); } });

let armed = -1;   // on a touch screen, the team whose stats a first tap brought up
function open(s) { screen = s; focus = 0; armed = -1; keys.clear(); resetTouch(); }
function resetTouch() { stick.id = null; stick.x = stick.y = 0; btnTouch.hit = btnTouch.jump = btnTouch.pause = null; }

function padLayout() {
  const r = Math.max(38, Math.min(W, H) * (portrait ? 0.125 : 0.115));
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
  const x = e.clientX, y = e.clientY; tapGap = clock - tapT; tapT = clock;
  if (screen !== 'play') {
    const i = buttonAt(x, y);
    if (i >= 0) { down = i; focus = i; }
    return;
  }
  if (versus) { if (versus.t > 0.35) versus = null; return; }
  first.touch();
  const P = padLayout();
  if (Math.hypot(x - P.pause.x, y - P.pause.y) < P.pause.r * 1.25) { open('pause'); sfx('ui'); return; }
  if (e.pointerType === 'mouse') { if (e.button === 2) press[0].b = true; else press[0].a = true; return; }
  const dh = Math.hypot(x - P.hit.x, y - P.hit.y), dj = Math.hypot(x - P.jump.x, y - P.jump.y);
  if (dh < P.hit.r * 1.35 && dh <= dj) { btnTouch.hit = e.pointerId; press[0].a = true; }
  else if (dj < P.jump.r * 1.45) { btnTouch.jump = e.pointerId; press[0].b = true; }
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
    if (i === d && e.type === 'pointerup') {
      if (screen === 'team' && e.pointerType === 'touch' && menuItems()[i].team !== undefined && armed !== i) { armed = i; sfx('ui'); }
      else choose(i);
    }
  }
}
cv.addEventListener('pointerup', pointerEnd);
cv.addEventListener('pointercancel', pointerEnd);

let padOwner = {};   // pad index -> 0 or 1, for this match
function readPads() {
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
  // with two people and one gamepad, the gamepad is the second person's
  const out = [{mx: 0, mz: 0}, {mx: 0, mz: 0}];
  const seen = {};
  // each pad keeps its person for the whole match: when the second pad sleeps, the first one does not become player 2
  const taken = new Set(Object.values(padOwner));
  pads.slice(0, oneHere() ? 1 : 2).forEach((p) => {
    if (padOwner[p.index] === undefined) { const free = (oneHere() || pads.length > 1 ? [0, 1] : [1]).find((w) => !taken.has(w)); if (free === undefined) return; padOwner[p.index] = free; taken.add(free); }
    const who = padOwner[p.index], r = readPad(p, who, padPrev[who] || {});
    out[who] = r.move; seen[who] = r.now;
  });
  padPrev = seen;
  return out;
}
function readPad(p, who, prev) {
  const out = {mx: 0, mz: 0};
  const b = (i) => !!p.buttons[i]?.pressed;
  const now = {a: b(2) || b(1), j: b(0) || b(3), ok: b(0), back: b(1), start: b(9), up: b(12) || p.axes[1] < -0.6, down: b(13) || p.axes[1] > 0.6};
  const hitNow = (k) => now[k] && !prev[k];
  if (screen === 'play') {
    if (versus) { if ((hitNow('a') || hitNow('j')) && versus.t > 0.35) versus = null; }
    else {
      if (hitNow('a')) press[who].a = true;
      if (hitNow('j')) press[who].b = true;
    }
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
  return {move: out, now};
}
function humanInputs(pads) {
  const h = (...c) => c.some((k) => keys.has(k));
  const solo = oneHere();
  const arrows = {mx: (h('ArrowRight') ? 1 : 0) - (h('ArrowLeft') ? 1 : 0), mz: (h('ArrowDown') ? 1 : 0) - (h('ArrowUp') ? 1 : 0)};
  const wasd = {mx: (h('KeyD') ? 1 : 0) - (h('KeyA') ? 1 : 0), mz: (h('KeyS') ? 1 : 0) - (h('KeyW') ? 1 : 0)};
  return [
    {mx: wasd.mx + (solo ? arrows.mx : 0) + stick.x + pads[0].mx, mz: wasd.mz + (solo ? arrows.mz : 0) + stick.y + pads[0].mz, ...press[0]},
    {mx: arrows.mx + pads[1].mx, mz: arrows.mz + pads[1].mz, ...press[1]},
  ];
}
function clearPresses() { for (const q of press) q.a = q.b = false; }

// ---------- menus: plank buttons on a driftwood board ----------
let focus = 0, down = -1, pending = 'solo';

// the cup is won: the champions dance behind the board, and it rains confetti
const champs = () => screen === 'ladder' && cup && cup.round >= 5;
let champ = null;
function champMatch() {
  if (!champ || champ.teams[0] !== TEAMS[cup.team]) {
    champ = newMatch({teams: [TEAMS[cup.team], TEAMS[5]], humans: [null, null, null, null]});
    Object.assign(champ, {phase: 'over', winner: 0, wonBy: 0, score: [5, 0], events: []});
  }
  return champ;
}
function drawConfetti() {
  const cols = ['#e63946', '#ffcc33', '#48dedc', '#37b24d', '#ff8a3d', '#fffae8'], s = Math.max(5, Math.min(W, H) * 0.014);
  for (let i = 0; i < 90; i++) {
    const fall = (clock * (0.10 + (i % 7) * 0.018) + i * 0.6180339) % 1;
    const x = ((i * 0.7548777) % 1) * W + Math.sin(clock * 2 + i) * s * 2, y = fall * (H + 40) - 20;
    g.save(); g.translate(x, y); g.rotate(clock * (2 + i % 3) + i);
    g.fillStyle = cols[i % cols.length]; g.fillRect(-s / 2, -s / 2 * Math.abs(Math.cos(clock * 3 + i)), s, s * Math.abs(Math.cos(clock * 3 + i)));
    g.restore();
  }
}
function menuItems() {
  const snd = {label: soundOn() ? 'SOUND: ON' : 'SOUND: OFF', fn() { setSound(!soundOn()); }};
  const mus = {label: musicIsOn() ? 'MUSIC: ON' : 'MUSIC: OFF', fn() { setMusic(!musicIsOn()); }};
  const home = toTitle;
  // a small last button on the pause and end screens: out to the arcade in one tap (leaves a room cleanly first, so the other player sees 'left'); inside the arcade frame its own CLOSE does this
  const arcadeBtn = window.parent === window ? [{label: 'TO THE ARCADE', small: true, fn() { leaveRoom(); location.href = new URL('../arcade/', import.meta.url).href; }}] : [];
  const guest = net && !net.host;
  switch (screen) {
    case 'online': return net && net.typing ? [{label: 'JOIN', fn: connectOnline}, {label: 'BACK', fn: home}]
      : [...(net && net.host && net.kind === 'onlineParty' && net.friends.size ? [{label: 'START THE MATCH', fn: startOnline}] : []), {label: 'BACK', fn: home}];
    case 'friend': return [{label: 'HOST: TEAM UP', fn() { hostOnline('online'); }}, {label: 'HOST: VERSUS', fn() { hostOnline('onlineVs'); }}, {label: 'HOST: FOUR PLAYERS', fn() { hostOnline('onlineParty'); }}, {label: 'JOIN A GAME', fn: joinOnline}, {label: 'BACK', fn() { open('modes'); }}];
    case 'modes': return [{label: 'TOURNAMENT', fn() { open(cup ? 'ladder' : 'team'); }}, {label: 'QUICK MATCH', fn() { pending = 'solo'; open('level'); }},
      // two people on one screen need keys or gamepads
      {label: 'PLAY WITH A FRIEND', fn() { open('friend'); }},
      ...(touchy ? [] : [{label: '2 PLAYERS: TOGETHER', fn() { pending = 'together'; open('level'); }}, {label: '2 PLAYERS: VERSUS', fn() { pending = 'versus'; open('level'); }}]),
      {label: 'BACK', fn() { open('title'); }}];
    case 'team': return [...TEAMS.slice(0, 5).map((t, i) => ({label: t.name, team: i, fn() { saveCup({team: i, round: 0}); open('ladder'); }})), {label: 'BACK', fn() { open('modes'); }}];
    case 'ladder': return cup.round < 5
      ? [{label: cup.round === 4 ? 'PLAY THE FINAL' : `PLAY ROUND ${cup.round + 1}`, fn: playRound}, {label: 'NEW TEAM', fn() { if (cup.round > 0) open('abandon'); else { saveCup(null); open('team'); } }}, {label: 'BACK', fn() { open('modes'); }}]
      : [{label: 'PLAY ANOTHER CUP', fn() { saveCup(null); open('team'); }}, {label: 'MAIN MENU', fn() { home(); }}];
    case 'abandon': return [{label: 'KEEP MY CUP', fn() { open('ladder'); }}, {label: 'THROW IT AWAY', fn() { saveCup(null); open('team'); }}];
    case 'title': return [{label: 'PLAY', fn() { open('modes'); }}, {label: 'HOW TO PLAY', fn() { open('how'); }}, snd, mus,
      // inside the arcade its own CLOSE leads out; opened by itself, this does
      ...(window.parent === window ? [{label: 'TO THE ARCADE', fn() { location.href = new URL('../arcade/', import.meta.url).href; }}] : [])];
    case 'level': return [...LEVELS.map((l) => ({label: l.label, fn() { startMatch({...l, mode: pending}); }})), {label: 'BACK', fn() { open('modes'); }}];
    case 'how': return [{label: 'GOT IT', fn() { open('title'); }}];
    case 'pause': return [{label: 'RESUME', fn() { open('play'); }}, ...(guest ? [] : [{label: 'START OVER', fn() { if (isOnline()) startOnline(); else startMatch(cfg); }}]), snd, mus, {label: 'QUIT', fn: home}, ...arcadeBtn];
    case 'over': if (isOnline()) return guest ? [{label: 'LEAVE', fn: home}, ...arcadeBtn] : [{label: 'REMATCH', fn: startOnline}, {label: 'MAIN MENU', fn: home}, ...arcadeBtn];
      return cfg.cup
      ? [m.winner === 0 ? {label: 'CONTINUE', fn() { m = null; setTune('menu'); open('ladder'); }} : {label: 'TRY AGAIN', fn: playRound}, {label: 'MAIN MENU', fn: home}, ...arcadeBtn]
      : [{label: 'REMATCH', fn() { startMatch(cfg); }}, {label: 'MAIN MENU', fn: home}, ...arcadeBtn];
  }
  return [];
}
function menuLayout() {
  const items = menuItems(), n = items.length;
  let top, avail;
  const logoH = Math.min(H * (portrait ? 0.26 : 0.33), W * (portrait ? 0.95 : 0.42) * 0.47);
  if (screen === 'title') { top = portrait ? H * 0.12 + logoH : logoH + H * 0.015; avail = H - top - 6; }
  else if (screen === 'online') { top = H * (portrait ? 0.56 : 0.62); avail = H * 0.99 - top; }
  else if (champs() && portrait) { top = H * 0.7; avail = H * 0.97 - top; }
  else if (screen === 'ladder' && !champs()) { top = H * (portrait ? 0.66 : 0.64); avail = H * 0.99 - top; }
  else if (screen === 'over' && portrait) { top = H * 0.7; avail = H * 0.97 - top; }
  else if (screen === 'team') { top = H * (portrait ? 0.43 : 0.2); avail = H * 0.99 - top; }
  else if (screen === 'how') { top = H * (portrait ? 0.79 : 0.83); avail = H - top - 6; }
  else { top = H * (portrait ? 0.38 : 0.34); avail = H * 0.97 - top; }
  if (screen === 'pause' && !portrait) {   // sideways: two columns, RESUME / START OVER large on the left, the rest on the right, every button at least a thumb high
    const nL = Math.max(1, items.findIndex((it) => /^SOUND/.test(it.label))), nR = n - nL;
    const bhL = Math.min(84, avail / (nL * 1.15)), wL = Math.min(bhL * 4.4, W * 0.44), hL = wL / 4.4;
    const bhR = Math.min(64, avail / (nR * 1.1)), wR = Math.min(bhR * 4.4, W * 0.4), hR = wR / 4.4;
    return {items, logoH, rects: items.map((it, i) => i < nL
      ? {x: W * 0.27 - wL / 2, y: top + i * hL * 1.15, w: wL, h: hL}
      : it.small ? {x: W * 0.73 - wR * 0.3, y: top + (i - nL) * hR * 1.1, w: wR * 0.6, h: Math.max(44, hR)} : {x: W * 0.73 - wR / 2, y: top + (i - nL) * hR * 1.1, w: wR, h: hR})};
  }
  const bh = Math.min(64, avail / (n * 1.1), W * 0.8 / 4.4), bw = bh * 4.4;
  // the team list stands to the left of its stats when the screen is wide
  const bx = screen === 'team' && !portrait ? W * 0.27 - bw / 2 : (W - bw) / 2;
  return {items, logoH, rects: items.map((it, i) => it.small ? {x: bx + bw * 0.2, y: top + i * bh * 1.1 + (bh - Math.min(bh, Math.max(44, bh * 0.6))) / 2, w: bw * 0.6, h: Math.min(bh, Math.max(44, bh * 0.6))} : {x: bx, y: top + i * bh * 1.1, w: bw, h: bh})};
}
function buttonAt(x, y) {
  if (!FONT) return -1;
  return menuLayout().rects.findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
}
let overAt = -9, tapT = -9, tapGap = 9;
function choose(i) {
  const it = menuItems()[i];
  if (!it || (screen === 'over' && (clock - overAt < 1 || (clock - overAt < 3 && tapGap < 0.7)))) return;   // a thumb still tapping HIT when the result comes must not skip it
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
    else if (screen === 'abandon') open('ladder');
    else if (['level', 'team', 'ladder'].includes(screen)) open('modes');
    else if (screen === 'friend') open('modes');
    else if (screen === 'online') toTitle();
    else if (screen === 'how' || screen === 'modes') open('title');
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
let youServes = 0, youPrev = '';
function drawYou() {   // a bobbing YOU arrow over your own kid for the first two serves of a visit, and whenever the wide upright picture makes the kid small
  if (m.phase === 'serve' && youPrev !== 'serve') youServes++; youPrev = m.phase;
  const me = m.players[m.me || 0], tall = H > W && me.human !== null ? project(me.x, me.y, me.z)[1] - project(me.x, me.y + 2.2, me.z)[1] : 99, small = Math.max(0, Math.min(1, (54 - tall) / 8)); if ((youServes > 2 && !small) || me.human === null || (m.phase !== 'serve' && m.phase !== 'rally')) return;
  const [x, y] = project(me.x, me.y + 2.7, me.z), bob = Math.sin(clock * 6) * S * 0.12, k = S * (0.8 + 0.45 * small), a0 = g.globalAlpha; if (youServes > 2) g.globalAlpha = a0 * small;
  if (small) { const [fx, fy] = project(me.x, 0.05, me.z), r = tall * 0.55; for (const [w, c] of [[0.2, INK], [0.11, '#ffcc33']]) { g.beginPath(); g.ellipse(fx, fy, r, r * 0.45, 0, 0, 7); g.lineWidth = S * w; g.strokeStyle = c; g.stroke(); } }   // and a gold ring at the feet
  blob(() => { g.moveTo(x, y + bob); g.lineTo(x + k * 0.55, y + bob - k * 0.7); g.lineTo(x - k * 0.55, y + bob - k * 0.7); g.closePath(); }, '#ffcc33');
  text('YOU', x, y + bob - k * 1.25, k * 0.95, 'gold'); g.globalAlpha = a0;
}
function drawMarks() {
  drawYou();
  const b = m.ball, [bx, by] = project(b.x, b.y, b.z);
  if ((b.sup || b.hot) && !b.held) {
    trail.forEach((q, i) => {
      const a = (i + 1) / trail.length, [x, y] = project(q.x, q.y, q.z), r = BALL_R * S;
      g.fillStyle = b.sup ? `rgba(255,${90 + a * 130 | 0},30,${a * 0.55})` : `rgba(255,250,232,${a * 0.25})`;
      g.beginPath(); g.arc(x, y, r * (b.sup ? 0.7 + a : 0.5 + a * 0.5), 0, 7); g.fill();
    });
  }
  if (bx < 0 || bx > W) { const dx = bx < 0 ? -1 : 1, sx = bx < 0 ? 6 : W - 6, sy = Math.max(S, Math.min(H - S, by)); blob(() => { g.moveTo(sx, sy); g.lineTo(sx - dx * S * 0.45, sy - S * 0.3); g.lineTo(sx - dx * S * 0.45, sy + S * 0.3); g.closePath(); }, '#ffcc33'); }   // the ball is off to the side: an arrow at that edge
  if (by < 0) blob(() => { g.moveTo(bx, 6); g.lineTo(bx + S * 0.3, 6 + S * 0.45); g.lineTo(bx - S * 0.3, 6 + S * 0.45); g.closePath(); }, '#ffcc33');
  for (const p of m.players) if (p.state === 'down') for (let i = 0; i < 3; i++) {
    const a = clock * 4 + i * 2.1, [x, y] = project(p.x, 1.5, p.z);
    text('*', x + Math.cos(a) * S * 0.6, y - S * 0.55 + Math.sin(a) * S * 0.18, S * 0.55, 'gold');
  }
  drawServeAim();
  // the timing ring for the player you hold: it closes on the ball as the ball comes into reach
  if (b.held || b.tossed || m.phase !== 'rally') return;
  const me = m.players[m.me || 0];
  if (me.human !== null && !(m.poss === me.team && m.last === me.i) && claimant(m, me.team) === me.i) {
    const spike = m.poss === me.team && m.touches === 2;
    const at = whenAt(b, spike ? 3.9 : 2.0);
    if (at && at.t < 1.1) {
      const now = canReach(me, b) >= 0;
      g.strokeStyle = now ? '#ffcc33' : 'rgba(255,250,232,.85)'; g.lineWidth = S * 0.07;
      g.beginPath(); g.arc(bx, by, S * (0.5 + at.t * 1.7), 0, 7); g.stroke();
    }
  }
}

// while your toss is up: a ring on the sand where the serve will come down, or an arrow at the edge if that is off screen
function drawServeAim() {
  const p = m.players[m.server];
  if (screen !== 'play' || m.phase !== 'serve' || !m.ball.tossed || p.human === null) return;
  if (isOnline() && p.i !== (m.me || 0)) return;   // only your own serve: the other person's aim is theirs
  const inp = humanInputs(lastPads)[isOnline() ? 0 : p.human], t = serveTarget(p.team, inp.mx, inp.mz);
  const [px, py] = project(t.x, 0.05, t.z);
  g.strokeStyle = '#ffcc33'; g.lineWidth = S * 0.09;
  if (px > 24 && px < W - 24) {
    const r = S * (0.75 + 0.1 * Math.sin(clock * 9));
    g.beginPath(); g.ellipse(px, py, r, r * 0.42, 0, 0, 7); g.stroke();
    g.beginPath(); g.ellipse(px, py, r * 0.45, r * 0.19, 0, 0, 7); g.stroke();
  } else {
    const d = px < W / 2 ? -1 : 1, x = d < 0 ? 18 : W - 18, y = Math.min(H * 0.8, Math.max(H * 0.25, py)), k = S * 0.55;
    blob(() => { g.moveTo(x, y); g.lineTo(x - d * k, y - k * 0.7); g.lineTo(x - d * k, y + k * 0.7); g.closePath(); }, '#ffcc33');
  }
}

function hint() {
  if (isOnline()) return m.phase === 'serve' && m.server === (m.me || 0) ? (m.ball.tossed ? 'AGAIN AS IT DROPS' : 'YOUR SERVE: HIT TO TOSS') : '';
  if (mode !== 'solo') return m.phase === 'serve' && m.rally === 0 && m.score[0] + m.score[1] === 0 ? 'P1: WASD + J K     P2: ARROWS + . / OR A GAMEPAD' : '';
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

let stickAlpha = 1;
let hudBox = {r: 0, b: 0, hintY: 0, wordY: 0, wordL: 0};   /* the score plate and its touch dots: pop-up words keep out of it */
function kidBehind(c) {
  const me = m.players[m.me || 0];
  return [0.2, 1.1, 2].some((up) => { const [x, y] = project(me.x, me.y + up, me.z); return Math.hypot(x - c.x, y - c.y) < c.r * 1.15; });
}
function drawHud() {
  // in a corner: the big scoreboard is out on the beach
  const sw = Math.min(portrait ? W * 0.82 : W * 0.27, 340), sh = sw * 110 / 520;
  const x = 8, y = 6;
  g.drawImage(IMG.score, x, y, sw, sh);
  hudBox.r = x + sw; hudBox.b = y + sh * 1.75;
  const [a, b] = m.teams;
  text(a.name, x + sw * 0.215, y + sh * 0.5, sh * 0.3, 'aqua', 'center', sw * 0.28);
  text(b.name, x + sw * 0.785, y + sh * 0.5, sh * 0.3, 'coral', 'center', sw * 0.28);
  text(`${m.score[0]} - ${m.score[1]}`, x + sw / 2, y + sh * 0.49, sh * 0.62, 'gold', 'center', sw * 0.215);
  for (let i = 0; i < 3; i++) {
    const t = m.phase === 'rally' && m.poss >= 0, used = t && i < m.touches;
    blob(() => g.arc(x + sw / 2 + (i - 1) * sh * 0.34, y + sh * 1.1, sh * 0.11, 0, 7), used ? (m.poss ? '#ff5c50' : '#48dedc') : 'rgba(255,250,232,.55)');
  }
  const gp = gamePoint(m);
  text(gp ? 'GAME POINT' : `FIRST TO ${m.to}`, x + sw / 2, y + sh * 1.52, sh * (gp ? 0.4 + 0.03 * Math.sin(clock * 6) : 0.3), gp ? 'coral' : 'white');
  const P = padLayout();
  if (screen === 'play') g.drawImage(IMG[btnTouch.pause !== null ? 'pause-down' : 'pause'], P.pause.x - P.pause.r, P.pause.y - P.pause.r, P.pause.r * 2, P.pause.r * 2);
  if (screen !== 'play') return;
  let h = hint();
  const fs = Math.min(30, W * (portrait ? 0.055 : 0.028));
  if (h && m.phase === 'serve' && m.phaseT > SERVE_CLOCK - 5) h = `SERVE! ${Math.max(1, Math.ceil(SERVE_CLOCK - m.phaseT))}`;
  // on a wide screen the hint sits on the sand, between the thumbs: the top belongs to the scoreboard and the ball
  /* upright, the top is the plate and the big screen on the beach: the hint sits on the sand just above the thumbs */
  const hintY = portrait ? Math.min(P.hit.y - P.hit.r, P.stick.y - P.stick.r) - fs * 0.9 : H - fs * 0.95;
  hudBox.hintY = h ? hintY : 0;
  if (h) text(h, W / 2, hintY, fs, 'gold', 'center', W * (touchy && !portrait ? 0.5 : 0.94));
  if (lineT > 0 && line) {
    g.globalAlpha = Math.min(1, lineT * 3);
    text(line, W / 2, portrait ? hintY - fs * 1.7 : H - fs * 2.4, fs, 'white', 'center', W * 0.92);
    g.globalAlpha = 1;
  }
  if (touchy) {
    const art = (n, q) => g.drawImage(IMG[n], q.x - q.r, q.y - q.r, q.r * 2, q.r * 2);
    // see-through until a thumb is on them, so nobody plays behind a buoy
    const at = m.phase === 'rally' && !m.ball.held && whenAt(m.ball, 0.28), ringAt = at ? project(at.x, 0.05, at.z) : null, under = (q) => ringAt && Math.hypot(ringAt[0] - q.x, ringAt[1] - q.y) < q.r * 1.15;   // the landing ring is never hidden by a buoy
    g.globalAlpha = under(P.hit) ? 0.25 : btnTouch.hit !== null ? 0.9 : portrait ? 0.8 : 0.5;
    art(btnTouch.hit !== null ? 'hit-down' : 'hit', P.hit);
    g.globalAlpha = under(P.jump) ? 0.25 : btnTouch.jump !== null ? 0.9 : portrait ? 0.8 : 0.5;
    art(btnTouch.jump !== null ? 'jump-down' : 'jump', P.jump);
    const c = stick.id !== null ? {x: stick.ox, y: stick.oy, r: P.stick.r} : P.stick;
    // when your kid walks in behind the stick, the stick gets out of the way (a thumb anywhere on the left still steers)
    stickAlpha = kidBehind(c) || under(c) ? (stick.id !== null ? 0.3 : 0.07) : stick.id !== null ? 0.8 : 0.5;
    g.globalAlpha = stickAlpha;
    art('stick', c);
    art('knob', {x: c.x + stick.x * c.r * 0.55, y: c.y + stick.y * c.r * 0.55, r: c.r * 0.43});
    g.globalAlpha = 1;
  }
}

function drawFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i]; f.t += dt;
    if (f.t > f.life) { fx.splice(i, 1); continue; }
    const a = 1 - f.t / f.life, pop = Math.min(1, f.t * 9), size = S * f.size * (0.6 + 0.4 * pop);
    const half = textW(f.word, size) / 2 + 6;
    g.globalAlpha = Math.min(1, a * 2.5);
    const [wx, wy] = f.px !== undefined ? [f.px, f.py - f.t * S * 0.9] : project(f.x, f.y + f.t * 0.9, f.z);
    const cx = Math.min(W - half - (!portrait && wy < 76 ? 64 : 0), Math.max(half, wx)), under = cx - half < hudBox.r + 6;   /* over the score plate: drop below it */
    const fy = Math.max(under ? hudBox.b + size * 0.7 : size, wy); hudBox.wordY = fy; hudBox.wordL = cx - half;
    text(f.word, cx, fy, size, f.col);
  }
  g.globalAlpha = 1;
}

const HOW_WIDE = ['DRAG ON THE LEFT TO RUN', 'RED BUOY: BUMP, SET, SPIKE', 'BLUE BUOY: JUMP, AND BLOCK AT THE NET', 'RED BUOY WHEN IT IS TOO FAR: DIVE', 'STICK TO AIM. RED BUOY EARLY: MINE!', 'A GLOWING SET + A SPIKE AT FULL REACH', 'IS A SUPER SLAM'];   // sideways the board is wide: the long lines fit
const HOW = () => touchy && !portrait ? HOW_WIDE : touchy ? [
  'DRAG ON THE LEFT TO RUN', 'RED BUOY: BUMP, SET, SPIKE', 'BLUE BUOY: JUMP,', 'AND BLOCK AT THE NET', 'RED BUOY WHEN THE BALL', 'IS TOO FAR: DIVE',
  'STICK TO AIM.', 'RED BUOY EARLY: MINE!', 'A GLOWING SET + A SPIKE', 'AT FULL REACH', 'IS A SUPER SLAM',
] : [
  'WASD OR ARROWS: RUN', 'J OR SPACE: BUMP, SET, SPIKE', 'K OR X: JUMP, AND BLOCK AT THE NET', 'J WHEN THE BALL IS TOO FAR: DIVE',
  'HOLD A DIRECTION AS YOU HIT TO AIM. J EARLY: MINE!', 'GAMEPAD: X HIT, A JUMP, START PAUSE', 'A GLOWING SET + A SPIKE AT FULL REACH IS A SUPER SLAM',
];

function drawTeam() {
  const lay = menuLayout(), it = lay.items[focus], t = TEAMS[it && it.team !== undefined ? it.team : 0];
  text(armed >= 0 ? 'TAP AGAIN TO PICK' : 'PICK YOUR TEAM', W / 2, portrait ? H * 0.075 : H * 0.11, Math.min(H * 0.1, W * 0.09), 'gold');
  const box = portrait ? {x: W * 0.04, y: H * 0.12, w: W * 0.92, h: H * 0.28} : {x: W * 0.5, y: H * 0.22, w: W * 0.46, h: H * 0.7};
  board(box.x, box.y, box.w, box.h);
  const fs = Math.min(box.h * 0.105, box.w * 0.075);
  text(t.name, box.x + box.w / 2, box.y + box.h * 0.135, fs * 1.25, 'aqua', 'center', box.w * 0.84);
  const ph = box.h * 0.42, pw = ph * 1.4;
  g.drawImage(world.teamPicture(t), box.x + (box.w - pw) / 2, box.y + box.h * 0.2, pw, ph);
  text(t.players.map((p) => p.name).join(' + '), box.x + box.w / 2, box.y + box.h * 0.67, fs * 0.8, 'white', 'center', box.w * 0.8);
  [['POWER', t.power], ['SPEED', t.speed], ['JUMP', t.jump]].forEach(([k, v], i) => {
    const y = box.y + box.h * (0.765 + i * 0.085);
    text(k, box.x + box.w * 0.44, y, fs * 0.7, 'white', 'right');
    for (let j = 0; j < 5; j++) {
      const bw_ = box.w * 0.08;
      g.fillStyle = j < v ? t.top : 'rgba(38,22,14,.45)'; g.strokeStyle = INK; g.lineWidth = 3;
      g.beginPath(); g.moveTo(box.x + box.w * 0.48 + j * bw_ * 1.1 + 5, y - fs * 0.27); g.lineTo(box.x + box.w * 0.48 + j * bw_ * 1.1 + bw_, y - fs * 0.27);
      g.lineTo(box.x + box.w * 0.48 + j * bw_ * 1.1 + bw_ - 5, y + fs * 0.27); g.lineTo(box.x + box.w * 0.48 + j * bw_ * 1.1, y + fs * 0.27); g.closePath();
      g.fill(); g.stroke();
    }
  });
}
function drawLadder() {
  const bw = Math.min(W * 0.96, 720), top = H * (portrait ? 0.08 : 0.01), bh = H * (portrait ? 0.56 : 0.63);
  board((W - bw) / 2, top, bw, bh);
  const done = cup.round >= 5, fs = Math.min(bh * 0.085, bw * 0.062);
  text(done ? 'CHAMPIONS!' : 'THE SALTWATER CUP', W / 2, top + bh * 0.14, fs * 1.35, 'gold', 'center', bw * 0.86);
  text(TEAMS[cup.team].name, W / 2, top + bh * 0.28, fs * 0.9, 'aqua', 'center', bw * 0.8);
  ladder(cup.team).forEach((t, i) => {
    const y = top + bh * (0.43 + i * 0.115), col = i < cup.round ? 'aqua' : i === cup.round ? 'gold' : 'white';
    g.globalAlpha = i > cup.round ? 0.55 : 1;
    const ph = Math.min(bh * 0.112, bw * 0.15), pw = ph * 1.4, px = W / 2 - bw * 0.155;
    text(i === 4 ? 'FINAL' : `ROUND ${i + 1}`, W / 2 - bw * 0.42, y, fs * 0.72, col, 'left', bw * 0.25);
    g.drawImage(world.teamPicture(TEAMS[t]), px, y - ph * 0.52, pw, ph);
    const nx = px + pw + bw * 0.015;
    const nw = text(TEAMS[t].name, nx, y, fs * 0.72, col, 'left', bw * 0.34);
    if (i < cup.round) {   // beaten: struck through
      g.strokeStyle = '#e63946'; g.lineWidth = Math.max(2.5, fs * 0.1); g.lineCap = 'round';
      g.beginPath(); g.moveTo(nx - 3, y + fs * 0.1); g.lineTo(nx + nw + 3, y - fs * 0.12); g.stroke();
    } else if (i === cup.round) text('<', W / 2 + bw * 0.42, y, fs * 0.8, col, 'right');
    g.globalAlpha = 1;
  });
}

function showEndSign() {
  const me = m.players[m.me || 0], won = mode === 'versus' || m.winner === me.team, mine = m.score[me.team], theirs = m.score[1 - me.team], to = m.to || 15;
  const stars = !won ? 1 : theirs <= to * 0.3 ? 3 : 2, name = mode === 'versus' ? m.teams[m.winner].name + ' WIN!' : won ? 'YOU WIN!' : 'THEY TAKE IT';
  const box = document.getElementById('endbox'); if (!box) return;
  endSign(box, {stars, text: '', plain: true, missing: '#a6a6a6', delay: .3, step: .22, tone: () => sfx('point'), layout: false}); endShown = true;
}
let endShown = false;
function drawMenus() {
  if (screen !== 'over' && endShown) { clearEnd(document.getElementById('endbox')); endShown = false; }
  if (screen === 'play') return;
  if (screen !== 'title') { g.fillStyle = `rgba(8,26,38,${screen === 'over' ? 0 : champs() ? 0.12 : 0.45})`; g.fillRect(0, 0, W, H); }
  const lay = menuLayout();
  if (screen === 'title') {
    const lh = lay.logoH, lw = lh * 1000 / 470;
    g.drawImage(IMG.logo, (W - lw) / 2, (portrait ? H * 0.1 : H * 0.005) + Math.sin(clock * 1.6) * 4, lw, lh);
  } else if (screen === 'how') {
    const bw = Math.min(W * 0.97, 860), bh = H * (portrait ? 0.66 : 0.8), top = H * (portrait ? 0.1 : 0.015);
    board((W - bw) / 2, top, bw, bh);
    text('HOW TO PLAY', W / 2, top + bh * 0.13, Math.min(bh * 0.12, bw * 0.09), 'gold');
    const L_ = HOW(), fs = Math.min(bh * 0.065, bw * 0.05), step = Math.min(0.095, 0.6 / (L_.length - 1)), nAqua = touchy ? (portrait ? 3 : 2) : 1;   // the wood inside the frame is narrower than the board: lines stay within 78 % of it
    L_.forEach((s, i) => text(s, W / 2, top + bh * 0.27 + i * bh * step, Math.min(fs, bh * step * 0.8), i >= L_.length - nAqua ? 'aqua' : 'white', 'center', bw * 0.78));
  } else if (screen === 'team') drawTeam();
  else if (screen === 'ladder' && !champs()) drawLadder();
  else {
    const r0 = lay.rects[0], rl = lay.rects.at(-1), bw = Math.min(W * 0.96, r0.w * 1.35);
    const top = r0.y - r0.h * 1.75;
    board((W - bw) / 2, top, bw, rl.y + rl.h + r0.h * 0.5 - top);
    if (screen === 'over' && endShown) {   // the stars sit in the empty top of the game's own plank sign
      const bx = document.getElementById('endbox'), bottom = rl.y + rl.h + r0.h * 0.5;   // the stars sit above the plank sign, or under it when the sign starts near the top edge
      let k = Math.max(0.55, Math.min(1, (top - 10) / 62)), y = Math.max(8, top - 62 * k);
      if (top < 72 && H - bottom > 40) { k = Math.max(0.6, Math.min(1, (H - bottom - 8) / 58)); y = bottom + 4; }
      bx.style.cssText += `;left:${(W - bw) / 2}px;width:${bw}px;right:auto;top:${y}px;transform:scale(${k});transform-origin:50% 0`;
    }
    let t = screen === 'friend' ? 'PLAY WITH A FRIEND' : screen === 'online' ? (net && net.host && net.code ? net.code : 'ONLINE') : champs() ? 'CHAMPIONS!' : screen === 'abandon' ? `LOSE ${cup.round} WON ${cup.round > 1 ? 'ROUNDS' : 'ROUND'}?` : screen === 'level' ? 'PICK A FIGHT' : screen === 'modes' ? 'HOW DO YOU PLAY?' : screen === 'pause' ? 'TIME OUT'
      : mode === 'versus' ? m.teams[m.winner].name + ' WIN!' : m.winner === m.players[m.me || 0].team ? 'YOU WIN!' : 'THEY TAKE IT';
    text(t, W / 2, r0.y - r0.h * 0.82, r0.h * 0.78, screen === 'over' && mode !== 'versus' && m.winner !== m.players[m.me || 0].team ? 'coral' : 'gold', 'center', bw * 0.84);
    if (screen === 'over') text(`${m.score[0]} - ${m.score[1]}`, W / 2, r0.y - r0.h * 0.22, r0.h * 0.4, 'white');
    if (screen === 'online' && net) text(net.say, W / 2, r0.y - r0.h * 0.22, r0.h * 0.3, 'aqua', 'center', bw * 0.86);
    if (screen === 'over' && m.winner === 1 && did && mode === 'solo') {
      const fs = Math.min(r0.h * 0.34, W * (portrait ? 0.042 : 0.026)), tip = advice(did, touchy), y = portrait ? top - fs * 0.9 - (endShown && top >= 72 ? 62 * Math.min(1, (top - 10) / 62) : 0) : H - fs * 0.9;   // upright above the stars
      text(tip, W / 2, y, fs, 'white', 'center', W * 0.96);
    }
    if (champs()) text(TEAMS[cup.team].name, W / 2, r0.y - r0.h * 0.22, r0.h * 0.4, 'aqua', 'center', bw * 0.8);
  }
  drawButtons();
  if (champs()) drawConfetti();
}

// ---------- the loop ----------
let last = performance.now(), acc = 0, demo = null, lastPads = [{mx: 0, mz: 0}, {mx: 0, mz: 0}];
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt;
  const pads = lastPads = readPads();
  const online = net && m && isOnline();
  if (net && !net.host && net.room) { acc = 0; guestFrame(dt, pads); }
  else if (versus && screen === 'play') { acc = 0; clearPresses(); }   // the match waits behind the card
  else if (screen === 'play' || screen === 'over' || (online && screen === 'pause')) {
    // a super slam flies in slow motion until somebody meets it or it lands
    if (stop > 0) { stop -= dt; acc = 0; }   // hit-stop: the world holds still for a few frames on a big hit
    else acc += dt * (window.__slamSpeed || 1) * (slowT > 0 ? 0.18 : m.ball.sup && m.phase === 'rally' ? 0.45 : 1) * (ease ? first.slow(comes()) : 1);
    let firstStep = true;
    while (acc >= DT) {
      const inp = humanInputs(pads);
      if (online && net.friends) for (const f of net.friends.values()) {   // each friend's kid gets that friend's presses
        inp[f.slot] = {...f.input, a: firstStep && f.input.a, b: firstStep && f.input.b};
        if (firstStep) f.input.a = f.input.b = false;
      }
      if (!firstStep) inp[0].a = inp[0].b = false;
      if (!firstStep && !online) for (const q of inp) q.a = q.b = false;
      if (superPlan >= 0) { const q = m.players[superPlan]; inp[q.human === null ? 0 : q.human] = {mx: 1, mz: 0, a: true, b: false}; if (m.ball.sup || m.phase !== 'rally') superPlan = -1; }   /* superRally: the press that meets the ball */
      if (firstStep) clearPresses();
      firstStep = false;
      if (ease) inp[0] = ease.help(m, inp[0]);
      step(m, inp);
      const pt = m.events.find((e) => e.type === 'point');
      if (pt) m.wonBy = pt.team;
      if (m.events.length) takeEvents();
      if (!m) break;
      acc -= DT;
    }
    if (m && !m.ball.held) { trail.push({x: m.ball.x, y: m.ball.y, z: m.ball.z}); if (trail.length > 10) trail.shift(); }
  } else { acc = 0; clearPresses(); }

  if (!m) {   // behind the menus two computer teams play on their own
    if (!demo || demo.phase === 'over') demo = newMatch({teams: [TEAMS[0], TEAMS[5]], humans: [null, null, null, null], seed: (Math.random() * 1e9) | 0});
    for (let t = 0; t < dt; t += DT) { step(demo, []); const e = demo.events.find((x) => x.type === 'point'); if (e) demo.wonBy = e.team; demo.events.length = 0; }
  }
  if (online && net.host && net.friends.size && clock - net.sent > 0.033) {
    net.room.sendSnap(net.N.encode(m, net.id, net.kind, m.teams.map((t) => TEAMS.indexOf(t)), net.out.splice(0)));
    net.sent = clock;
  }
  superT = Math.max(0, superT - dt); slowT = Math.max(0, slowT - dt);
  shake = Math.max(0, shake - dt * 2.2); flash = Math.max(0, flash - dt * 2);
  cheer = Math.max(0, cheer - dt); lineT = Math.max(0, lineT - dt);

  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  if (m) m.hold = !!versus;
  if (m && heroPick) { const me = m.me !== undefined ? m.me : (m.players.find((q) => q.human === 0) || {}).i; if (me !== undefined) world.wearHero(m, me, heroPick); }   // the arcade hero the player chose: this seat only, the kid stays until it has loaded
  world.render(m || (champs() ? champMatch() : demo), clock, screen === 'pause' ? 0 : dt, cheer, screen === 'pause' ? 0 : shake, !!m && mode === 'versus', screen === 'title');   // no team names on the board behind the logo
  if (m) { drawMarks(); drawFx(screen === 'pause' ? 0 : dt); if (screen !== 'over') drawCall(dt); }
  if (superT > 0) { const bar = H * 0.1 * Math.sin(Math.min(1, superT / 0.5) * Math.PI / 2); g.fillStyle = '#000'; g.fillRect(0, 0, W, bar); g.fillRect(0, H - bar, W, bar); }   // super slam: cinema bars
  if (flash > 0) { g.fillStyle = `rgba(255,240,190,${flash * 0.5})`; g.fillRect(0, 0, W, H); }
  if (m && screen !== 'over' && !CLEAN) drawHud();
  drawMenus(); showFirst(dt);
  if (versus && m && screen === 'play') drawVersus(dt);
  requestAnimationFrame(frame);
}

resize();
Promise.all([load(), world.init(document.getElementById('world'), (f) => LD.progress('world', f))]).then(() => {
  worldOk = true; resize(); LD.done('world');
  screen = 'title';
  requestAnimationFrame(frame);
  requestAnimationFrame(() => requestAnimationFrame(() => LD.ready()));   // the first two pictures are drawn and the title takes taps: now it is 100
}, (err) => {
  LD.fail('Saltwater Slam did not load (' + err.message + '). Check your connection and reload.', () => location.reload());
});

// for the play script
let superPlan = -1;   /* test hook state: the seat that is made to meet the ball */
window.__slam = {
  // for the tests
  look: () => {
    const me = m.players[m.me || 0], at = (up) => project(me.x, me.y + up, me.z);
    return {W, H, feet: at(0), head: at(2.2), held: world.heldProbe(m), stickAlpha, underStick: kidBehind(padLayout().stick), call: call && call.rect, pause: padLayout().pause};
  },
  /* where the ball and every player are on the screen right now (feet and head), for the framing test */ proj: () => { const b = m.ball, pj = (x, y, z) => world.project(x, y, z); return {W, H, lens: world.lensInfo(), ball: pj(b.x, b.y, b.z), players: m.players.map((p) => ({team: p.team, feet: pj(p.x, p.y, p.z), head: pj(p.x, p.y + 2.2, p.z)}))}; },
  /* test hook: fire the super slam moment (slow motion, camera in, sand) at the ball */ superNow: (hold = 0) => { const b = m.ball; m.events.push({type: 'super', x: b.x, y: Math.max(1, b.y), z: b.z}); takeEvents(); if (hold > 0) { slowT = hold; world.push(1, hold); } return {slowT}; },
  /* test hook: one REAL super slam (the core's own: jump, contact at the top, ball into the sand); the other side is on the sand so it scores. Call in a match, it plays by itself */ superRally: () => { const p = m.players.find((q) => q.human !== null && q.team === 0) || m.players[0], b = m.ball; for (const q of m.players) if (q.team !== p.team) { q.state = 'down'; q.st = -5; } m.phase = 'rally'; m.phaseT = 1; m.poss = p.team; m.touches = 2; m.last = p.i ^ 1; m.rally = Math.max(m.rally, 3); p.x = -3; p.z = 0; p.y = 1.3; p.vy = 0.2; p.state = 'jump'; p.vx = p.vz = 0; Object.assign(b, {held: false, tossed: false, perfect: true, sup: false, x: -3, z: 0, y: 3.85, vx: 0, vy: 0, vz: 0}); superPlan = p.i; return p.i; },
  /* test hook: you win the match now (2-0) so the end scene can be looked at */ endNow: (win = true) => { const t = win ? 0 : 1; m.score = [0, 0]; m.score[t] = m.to; m.winner = t; m.wonBy = t; m.phase = 'over'; m.phaseT = 0; m.events.push({type: 'over', team: t}); takeEvents(); return m.phase; },   // works in any phase, also right after a point or a super slam
  hud: () => ({...hudBox}), fx: () => world.fxProbe(), ballLook: () => world.ballLook(), ballFacing: () => world.ballFacing(), ballSides: () => world.ballSides(), get net() { return net; }, get m() { return m; }, get screen() { return screen; }, buttons() { return menuLayout().rects.map((r, i) => ({...r, label: menuItems()[i].label})); }, pad: padLayout};

// ?autostart=1 (or 2 for hard, 0 for easy) goes straight into a solo match against the computer; window.__slam.start(level) does the same
window.__slam.start = (lvl = 1) => startMatch({...LEVELS[Math.max(0, Math.min(2, lvl))], mode: 'solo'});
var SHORT = /[?&]short=1/.test(location.search);   // ?short=1: straight into a solo match to 2 points (under a minute) with the real result screen and rematch
{ const a = /[?&]autostart=(\d)/.exec(location.search) || (SHORT ? [0, '1'] : null); if (a) { const go = setInterval(() => { if (screen === 'title') { clearInterval(go); setTimeout(() => window.__slam.start(+a[1]), 300); } }, 250); } }   // waits for the title screen (assets can take seconds on a slow line)
