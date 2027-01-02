// Chunky Puck: joins input, rules, picture and sound; the menus.
import { newMatch, step, DT, CLOCK, MINUTES, SHOTS, BURST, foeNear } from './rules.js';
import { View, SEAT } from './view.js';
import { TEAMS, BODY, css } from './teams.js';
import { Board } from './board.js';
import { portrait, cupPicture } from './people.js';
import { newCup, next, foe, table, report, levelNow, NAMES } from './cup.js';
import { PlayLog } from './playlog.js';
import { createPunch } from '../core/punch/punch.js';
import { First, Hand } from '../core/first/first.js';
import { Thumbs } from './thumbs.js';
import { pictures, logo, icon, ICONS } from './art.js';
import * as snd from './sound.js';
import { Loading } from '../core/loading/loading.js';
import { leaving } from '../core/leave/leave.js';
import { createQuality, firstLevel } from '../core/quality/quality.js';
import { PHONEPAD_RELAY } from '../gameui/relay-url.js';

const $ = (s, r = document) => r.querySelector(s), Q = new URLSearchParams(location.search), el = (tag, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('hockey.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('hockey.' + k, JSON.stringify(v)); } catch { /* no storage */ } } };
const TOUCH = matchMedia('(pointer:coarse)').matches || Q.has('touch'), LEVEL = ['EASY', 'NORMAL', 'HARD'];
const cfg = { home: 0, away: 1, speed: 3, time: 0, level: 0, lines: [[0, 1, 1, 2], [2, 1, 1, 2]], ...store.get('cfg', {}) };
let who = [], mode = 'one', screen = 'boot', match = null, attract = true, paused = false, acc = 0, last = 0, view, phones = null, sayT = 0, seen = new Set(store.get('seen', [])), hintT = 0, cup = null, cupOn = false, repWas = true;
const log = new PlayLog();
// every hit goes through core/punch: freeze, shake and buzz from one number, and each kind has its own buzz
let buzz = null, hits = 0; const punch = createPunch({ juice: { shake: (px) => view.shk.add(px * 0.62, punch.dir) }, vibrate: (p) => { if (navigator.vibrate) navigator.vibrate(buzz || p); }, seed: 7 });
const HITS = { check: (e) => [e.big ? 0.72 : 0.2, e.big ? [38] : [12]], save: (e) => [Math.min(0.55, 0.2 + e.v * 0.014), [14, 28, 14]], goal: () => [1, [70, 45, 70, 45, 160]], shotover: (e) => (e.res === 'goal' ? [1, [70, 45, 70, 45, 160]] : null), post: () => [0.5, [8, 20, 8, 20, 8]], shot: (e) => (e.slap ? [0.1 + e.power * 0.3, [18]] : null), won: () => [0.35, [22]], block: () => [0.15, [10]] };
function hitFeel(m, e) {
  const h = HITS[e.k] && HITS[e.k](e); if (!h) return; const a = m.s[e.i], b = m.s[e.on]; punch.dir = e.k === 'check' && a && b ? (view.tall ? { x: b.z - a.z, y: b.x - a.x } : { x: b.x - a.x, y: a.z - b.z }) : null; buzz = h[1]; const r = punch({ x: e.x ?? m.p.x, y: e.z ?? m.p.z, power: h[0], frame: fpsN }); view.freeze = Math.max(view.freeze || 0, r.stop); hits++; api.feel[e.k + (e.big ? ' big' : '')] = [+r.stop.toFixed(3), +(r.shake * 0.62).toFixed(1), h[1].join('-')];
}
// the first minutes with a finger: one hand shows the one thing to do now, and comes back when it keeps going wrong
const hand = new Hand({ size: 64 }), F = { skate: new First({ key: 'hockey.skate', idle: 5 }), shoot: new First({ key: 'hockey.shoot', idle: 1.2, pace: 0.6 }), tap: new First({ key: 'hockey.tap', idle: 0.9 }) };
let moved = 0; const mid = (q) => { const r = $(q).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
function teach(m, inp, dt) {
  if (!TOUCH || mode !== 'one' || attract) return hand.show(null); const i = inp[0] || {}, c = m.seats[0] && m.s[m.seats[0].c], has = c && m.p.own === c.i, near = has && (m.phase === 'play' ? c.x > 5 : m.phase === 'shoot' && c.x > 3), b = m.battle, fight = (b && (m.s[b.a].team === 0 || m.s[b.d].team === 0)) || m.brawl || (m.phase === 'setup' && m.fo.drop);
  if (i.x || i.z) { F.skate.touch(); if ((moved += dt) > 1.2) F.skate.win(); } if (i.a) F.tap.touch(); if (i.b) F.shoot.touch();
  for (const e of m.ev) { const us = e.i >= 0 && m.s[e.i].team === 0; if (e.k === 'shot' && us) F.shoot.win(); else if (e.k === 'fake' && us) F.shoot.miss('short'); else if (e.k === 'goal' && e.team === 1) F.shoot.miss('goal'); else if (e.k === 'won') { if (us) F.tap.win(); else F.tap.miss('slow'); } else if (e.k === 'faceoff') { if (e.team === 0) F.tap.win(); else F.tap.miss('slow'); } }
  F.skate.tick(dt); if (near) { F.shoot.slow(!m.seats[1] && match.opt.level < 1); } F.shoot.tick(dt); if (fight) F.tap.tick(dt);
  let w = null; if (fight) { if (F.tap.show) w = { kind: 'tap', at: mid('#ta') }; } else if (near) { if (F.shoot.show && !(i.b && c.st === 'windup')) w = { kind: 'hold', at: mid('#tb') }; } else if (c && m.phase === 'play' && F.skate.show && !(i.x || i.z)) { const s = mid('#stick'), tx = has ? 18 : m.p.x, tz = has ? 0 : m.p.z, l = Math.hypot(tx - c.x, tz - c.z) || 1, dx = (tx - c.x) / l, dz = (tz - c.z) / l; w = { kind: 'stroke', path: [s, view.tall ? [s[0] + dz * 46, s[1] - dx * 46] : [s[0] + dx * 46, s[1] + dz * 46]] }; }
  hand.show(w, dt); api.hand = w && w.kind;
}

// ---------- input. A device gives { x: right, y: down, a, b, start } in screen directions
const keys = new Set(), tap = new Set();
const DEV = { kb1: { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], a: ['KeyF'], b: ['KeyG'] }, kb2: { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], a: ['KeyK'], b: ['KeyL'] } }, SOLO = { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], a: ['KeyF', 'KeyK', 'KeyZ', 'Space'], b: ['KeyG', 'KeyL', 'KeyX', 'ShiftLeft', 'ShiftRight'] };
const held = (list) => list.some((k) => keys.has(k) || tap.has(k));
const kb = (m) => ({ x: held(m.right) - held(m.left), y: held(m.down) - held(m.up), a: held(m.a), b: held(m.b) });
const pads = () => { try { return [...navigator.getGamepads()].filter((g) => g && g.connected !== false); } catch { return []; } };
function padIn(g) { const B = (i) => !!g.buttons[i]?.pressed; let x = g.axes[0] || 0, y = g.axes[1] || 0; if (Math.hypot(x, y) < 0.28) x = y = 0; if (B(14)) x = -1; if (B(15)) x = 1; if (B(12)) y = -1; if (B(13)) y = 1; return { x, y, a: B(0) || B(3) || B(4), b: B(1) || B(2) || B(5) || B(7), start: B(9) }; }
const padKey = (g) => 'pad:' + g.index + ':' + g.id.slice(0, 30);
function read(dev) { if (DEV[dev]) return kb(DEV[dev]); if (/^t\d$/.test(dev)) return thumbs.read(onGlass().findIndex((w) => w.dev === dev)); const g = pads().find((p) => padKey(p) === dev); return g ? padIn(g) : { x: 0, y: 0, a: false, b: false }; }
const add = (a, b) => ({ x: Math.abs(b.x) > Math.abs(a.x) ? b.x : a.x, y: Math.abs(b.y) > Math.abs(a.y) ? b.y : a.y, a: a.a || b.a, b: a.b || b.b });
function inputs() { return who.map((w) => { const r = mode === 'one' ? pads().map(padIn).reduce(add, add(kb(SOLO), thumbs.read())) : read(w.dev); return view.tall ? { x: -r.y, z: r.x, a: r.a, b: r.b } : { x: r.x, z: r.y, a: r.a, b: r.b }; }); }
const names = (dev) => (dev === 'kb1' ? 'WASD F G' : dev === 'kb2' ? 'ARROWS K L' : /^t\d$/.test(dev) ? 'THIS SCREEN' : /phonepad/i.test(dev) ? 'PHONE' : 'GAMEPAD');
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code); tap.add(e.code);
  if (e.code === 'Escape' || e.code === 'KeyP') { if (screen === 'play') pause(true); else if (screen === 'pause') pause(false); else back(); }
  else if (screen !== 'play') { const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }[e.code]; if (d) move(...d); else if (e.code === 'Space' && document.activeElement?.tagName !== 'BUTTON') press(); }
});
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); if (screen === 'play' && !attract) pause(true); }); addEventListener('contextmenu', (e) => e.preventDefault());

const thumbs = new Thumbs($('#pads'), () => screen === 'play', Q.has('touch')), onGlass = () => who.filter((w) => /^t\d$/.test(w.dev));

// ---------- menus: moved with a mouse, a finger, keys or a gamepad
const led = new Board($('#led'));
const ui = $('#ui');
function show(name, node) { screen = name; ui.replaceChildren(...(node ? [node] : [])); $('#hud').hidden = name !== 'play' && name !== 'pause'; if (name !== 'play' && name !== 'pause') { $('#rep').hidden = true; document.body.classList.remove('film'); view?.x.stopReplay(); } thumbs.show(name === 'play' && TOUCH ? (mode === 'one' ? 'solo' : ['', 'solo', 'duo'][onGlass().length]) : ''); const f = node && (node.querySelector('[data-first]') || node.querySelector('button')); if (f && !TOUCH) f.focus({ preventScroll: true }); keys.clear(); snd.music(name === 'play' || name === 'pause' ? 'play' : 'menu'); }
const btn = (label, on, cls = '') => { const b = el('button', 'btn ' + cls, label); b.onclick = () => { snd.ui(cls.includes('big') ? 'confirm' : 'click'); on(b); }; return b; };
const ib = (ic, on, label) => { const b = btn('', on, 'small'), c = el('canvas'); icon(c, ICONS[ic]); b.append(c); b.setAttribute('aria-label', label || ic); return b; };
function move(dx, dy) {
  const list = [...ui.querySelectorAll('button:not(:disabled)')], a = document.activeElement; if (!list.length) return; if (!list.includes(a)) return list[0].focus(); const r = a.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; let best = null, bv = 1e9;
  for (const b of list) { if (b === a) continue; const q = b.getBoundingClientRect(), ex = q.x + q.width / 2 - x, ey = q.y + q.height / 2 - y, along = ex * dx + ey * dy, side = Math.abs(ex * dy) + Math.abs(ey * dx); if (along < 6) continue; const v = along + side * 2.2; if (v < bv) { bv = v; best = b; } } if (best) best.focus();
}
const press = () => { const a = document.activeElement; if (a && ui.contains(a)) a.click(); else $('[data-first]', ui)?.click(); };
function back() { if (screen === 'setup' || screen === 'how') title(); else if (screen === 'line') { if (cupOn) cupScreen(); else setup(); } else if (screen === 'join') setup(); else if (screen === 'cup') title(); else if (screen === 'cuppick') title(); else if (screen === 'end') { if (cupOn) cupScreen(); else title(); } }
const padWas = {};
function menuPads() { for (const g of pads()) { const k = padKey(g), n = padIn(g), p = padWas[k] || {}, d = (v) => (v > 0.5 ? 1 : v < -0.5 ? -1 : 0), dx = d(n.x), dy = d(n.y); if (screen === 'play') { if (n.start && !p.start && !attract) pause(true); } else { if (n.start && !p.start && screen === 'pause') pause(false); else if (screen === 'setup' && mode === 'couch' && n.a && !p.a && !who.some((w) => w.dev === k)) { join(k); } else if (n.a && !p.a) press(); else if (n.b && !p.b) { if (screen === 'pause') pause(false); else back(); } if ((dx && dx !== p.dx) || (dy && dy !== p.dy)) move(dx, dx ? 0 : dy); } padWas[k] = { ...n, dx, dy }; } }

const muted = () => !!window.__auMute?.muted();
function soundBtn() { const b = ib(muted() ? 'mute' : 'sound', () => { window.__auMute?.set(!muted()); b.firstChild.width = 8; icon(b.firstChild, ICONS[muted() ? 'mute' : 'sound']); }, 'Sound on or off'); return b; }
function title() {
  demo(); const n = el('div'); n.id = 'title'; cupOn = false; const row = el('div', 'row'), one = btn('PLAY', () => { mode = 'one'; who = [{ dev: 'solo', team: 0 }]; setup(); }, 'big'); one.dataset.first = 1; row.append(one, btn('THE CUP', () => { mode = 'one'; who = [{ dev: 'solo', team: 0 }]; cup = store.get('cup', null); if (cup && cup.v === 1 && !cup.done) cupScreen(); else cupPick(); }), btn('2 TO 4 PLAYERS', () => { mode = 'couch'; if (who.length < 2 || who[0].dev === 'solo') who = TOUCH ? [{ dev: 't1', team: 0 }, { dev: 't2', team: 1 }] : [{ dev: 'kb1', team: 0 }, { dev: 'kb2', team: 1 }]; setup(); }), btn('HOW TO PLAY', how), soundBtn()); const wins = store.get('cups', 0); if (wins) { const w = el('div', 'cups'); w.append(cupPicture(el('canvas')), el('span', '', 'x' + wins)); row.append(w); } n.append(logo(), row); show('title', n);
}
function how() {
  const n = el('div', 'panel plate'), k = TOUCH ? ['', 'BLUE', 'ORANGE'] : ['', 'F OR K', 'G OR L']; n.append(el('h2', '', 'HOW TO PLAY'), el('div', 'keys', `<span></span><b>YOU HAVE THE PUCK</b><b>THEY HAVE IT</b><b>${k[1]}</b><span>PASS</span><span>BURST OF SPEED<br>CLOSE UP: BODY CHECK</span><b>${k[2]}</b><span>HOLD, LET GO: SHOT<br>TAP: FAKE</span><span>TAP: NEAREST PLAYER<br>HOLD: DEFEND</span>`),
    el('p', '', (view.tall ? 'LEFT and RIGHT also move your goalkeeper.<br>Hold a shot, press left or right for a corner.' : 'UP and DOWN also move your goalkeeper.<br>Hold a shot, press up or down for a corner.') + '<br>Pass, then hold the shot button: he hits it first time.<br>Shoving for the puck? Tap the pass button fast.<br>Shove too long and everybody piles in. The losers lose a man.')); const f = el('div', 'foot'), b = btn('GOT IT', title, 'big'); b.dataset.first = 1; f.append(b); n.append(f); show('how', n);
}
const pick = (label, val, on) => { const n = el('div', 'pick'), t = el('div'), s = el('span', '', val()); t.append(el('label', '', label), s); const ch = (d) => { on(d); s.textContent = val(); store.set('cfg', cfg); }; n.append(ib('left', () => ch(-1), label + ' less'), t, ib('right', () => ch(1), label + ' more')); return n; };
const wrap = (v, n) => ((v % n) + n) % n;
function teamPick(side) {
  const n = el('div', 'team'), w = el('div', 'who'), draw = () => { const t = TEAMS[cfg[side]], c = el('canvas'); portrait(c, t, side === 'home' ? 0 : 1, 1); w.replaceChildren(c, el('b', '', t.name), el('small', '', side === 'home' ? (mode === 'one' ? 'YOU' : 'LEFT SIDE') : mode === 'one' ? 'COMPUTER' : 'RIGHT SIDE')); }, ch = (d) => { const o = side === 'home' ? 'away' : 'home'; do cfg[side] = wrap(cfg[side] + d, TEAMS.length); while (cfg[side] === cfg[o]); if (side === 'away') cfg.lines[1] = [...TEAMS[cfg.away].line]; store.set('cfg', cfg); draw(); if ($('.seats', ui)) seatsRow($('.seats', ui)); };
  draw(); n.append(ib('left', () => ch(-1), 'Team before'), w, ib('right', () => ch(1), 'Next team')); return n;
}
function join(dev) { if (who.length >= 4 || who.some((w) => w.dev === dev)) return; who.push({ dev, team: who.filter((w) => !w.team).length > who.filter((w) => w.team).length ? 1 : 0 }); snd.ui('confirm'); const s = $('.seats', ui); if (s) seatsRow(s); }
function seatsRow(n) {
  n.replaceChildren(); for (let i = 0; i < 4; i++) { const w = who[i], b = el('button', 'card'); if (w) { b.innerHTML = `P${i + 1} ${w.team ? 'RIGHT' : 'LEFT'}<small>${names(w.dev)}</small><i style="background:${css(TEAMS[w.team ? cfg.away : cfg.home].main)}"></i>`; b.onclick = () => { snd.ui(); if (w.team === 0) w.team = 1; else { who.splice(i, 1); } seatsRow(n); }; } else { const free = (TOUCH ? ['t1', 't2'] : ['kb1', 'kb2']).find((d) => !who.some((q) => q.dev === d)); b.innerHTML = free ? `ADD<small>${names(free)}</small>` : TOUCH ? 'EMPTY<small>PHONE OR PAD</small>' : 'EMPTY<small>PRESS A ON A PAD</small>'; b.disabled = !free; b.onclick = () => free && join(free); } n.append(b); }
}
function setup() {
  attract = true; const n = el('div', 'panel plate' + (mode === 'couch' ? ' couch' : '')), c = el('div', 'cols'), l = el('div', 'col'), r = el('div', 'col'); l.append(teamPick('home'), teamPick('away'));
  r.append(pick('GAME SPEED', () => '' + cfg.speed, (d) => (cfg.speed = wrap(cfg.speed - 1 + d, 5) + 1)), pick('PERIOD', () => MINUTES[cfg.time] + ' MINUTES', (d) => (cfg.time = wrap(cfg.time + d, 3))), pick('COMPUTER', () => LEVEL[cfg.level], (d) => (cfg.level = wrap(cfg.level + d, 3)))); c.append(l, r); n.append(c);
  if (mode === 'couch') { const s = el('div', 'seats'); seatsRow(s); n.append(s); } const f = el('div', 'foot'), go = btn('PICK PLAYERS', () => { if (mode === 'couch' && !who.length) return phonesIn(); lineup(); }, 'big'); go.dataset.first = 1; f.append(btn('BACK', title)); if (mode === 'couch') f.append(btn('PHONES', phonesIn)); f.append(go); n.append(f); show('setup', n);
}
function lineup() {
  const n = el('div', 'panel plate'), c = el('div', 'cols'); n.append(el('h2', '', TOUCH ? 'TAP A PLAYER TO CHANGE HIS BODY' : 'PICK A BODY FOR EACH PLAYER'));
  for (let t = 0; t < 2; t++) { const T = TEAMS[t ? cfg.away : cfg.home], hum = who.some((w) => w.team === t), col = el('div', 'col'), cards = el('div', 'cards'); if (!hum) cfg.lines[t] = [...T.line]; col.append(el('div', 'lt', `<i style="background:${css(T.main)}"></i>${T.name}<small>${hum ? '' : 'COMPUTER'}</small>`)); for (let i = 0; i < 4; i++) { const b = el('button', 'card'), cv = el('canvas'), tx = el('div'); const draw = () => { const ty = cfg.lines[t][i]; portrait(cv, T, t, ty); tx.innerHTML = BODY[ty].name + (hum ? `<small>${BODY[ty].does}</small>` : ''); }; draw(); b.append(cv, tx); b.disabled = !hum; b.onclick = () => { snd.ui(); cfg.lines[t][i] = (cfg.lines[t][i] + 1) % 3; store.set('cfg', cfg); draw(); }; cards.append(b); } col.append(cards); c.append(col); }
  const f = el('div', 'foot'), go = btn('DROP THE PUCK', () => start(), 'big'); go.dataset.first = 1; f.append(btn('BACK', () => (cupOn ? cupScreen() : setup())), go); n.append(c, f); show('line', n);
}
const here = (w) => /^(kb|t)\d$/.test(w.dev);
async function phonesIn() {
  const n = el('div', 'panel plate'), qr = el('canvas'), t = el('p', '', 'Getting a room code...'); qr.id = 'qr'; qr.hidden = true; t.style.textAlign = 'center'; const f = el('div', 'foot'), b = btn('DONE', setup, 'big'); b.dataset.first = 1; f.append(b); n.append(el('h2', '', 'PHONES AS CONTROLLERS'), qr, t, f); show('join', n);
  try { if (!phones) { const relay = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(Q.get('relay') || '') ? Q.get('relay') : PHONEPAD_RELAY, { PhonePad } = await import(`${relay}/phonepad-host.js`); phones = await PhonePad.start({ relay, layout: 'pad', seats: 4, labels: { b0: 'PASS', b1: 'SHOOT' } }); }
    if (screen !== 'join') return; qr.hidden = false; phones.drawQR(qr, 6); const url = new URL(phones.join).host, tick = () => { if (screen !== 'join') return; const on = pads().filter((g) => /phonepad/i.test(g.id)); for (const g of on) { const k = padKey(g); if (!who.some((w) => w.dev === k)) { if (who.length >= 4 || who.some(here)) { const i = who.findLastIndex(here); if (i >= 0) who.splice(i, 1); } join(k); } } t.innerHTML = `Scan with your phone, or open ${url}<br>and type <b style="color:#ffd34a">${phones.code}</b><br>${on.length ? on.length + (on.length > 1 ? ' PHONES ARE IN' : ' PHONE IS IN') : 'No phone yet'}`; setTimeout(tick, 500); }; tick(); } catch (e) { t.textContent = 'Phones cannot join right now. Keys and gamepads still work.'; }
}

// ---------- the cup: pick a team, two group games, semi-final, final. Kept in the browser, so it can be played over several evenings
function cupPick() {
  attract = true; const n = el('div', 'panel plate'), c = el('div', 'cols'), l = el('div', 'col'), r = el('div', 'col'); c.append(l, r); n.append(el('h2', '', 'THE CHUNKY CUP')); const T = el('div', 'team'), w = el('div', 'who'), draw = () => { const cv = el('canvas'); portrait(cv, TEAMS[cfg.home], 0, 1); w.replaceChildren(cv, el('b', '', TEAMS[cfg.home].name), el('small', '', 'YOUR TEAM')); }, ch = (d) => { cfg.home = wrap(cfg.home + d, 6); if (cfg.away === cfg.home) cfg.away = wrap(cfg.away + 1, 6); store.set('cfg', cfg); draw(); }; draw(); T.append(ib('left', () => ch(-1), 'Team before'), w, ib('right', () => ch(1), 'Next team')); l.append(T);
  const pic = cupPicture(el('canvas')); r.append(pic, pick('COMPUTER', () => LEVEL[cfg.level], (d) => (cfg.level = wrap(cfg.level + d, 3))), pick('PERIOD', () => MINUTES[cfg.time] + ' MINUTES', (d) => (cfg.time = wrap(cfg.time + d, 3)))); const f = el('div', 'foot'), go = btn('START THE CUP', () => { cup = newCup(cfg.home, cfg.level); store.set('cup', cup); cupScreen(); }, 'big'); go.dataset.first = 1; f.append(btn('BACK', title), go); n.append(c, el('p', 'mid', 'Two group games, a semi-final, the final.'), f); show('cuppick', n);
}
function cupScreen() {
  cupOn = true; attract = true; if (match && match.phase === 'over') { match = null; demo(); } const n = el('div', 'panel plate cup'), g = next(cup), h = cup.done ? (cup.won ? 'CHAMPIONS!' : 'OUT OF THE CUP') : NAMES[cup.stage]; n.append(el('h2', '', h)); const c = el('div', 'cols'), chip = (t) => `<i style="background:${css(TEAMS[t].main)}"></i>`;
  if (cup.done && cup.won) { const p = cupPicture(el('canvas')); p.classList.add('huge'); n.append(p, el('p', 'mid', TEAMS[cup.team].name + ' WIN THE CHUNKY CUP')); }
  else if (cup.stage < 2 || (cup.done && cup.stage === 1)) for (const k of [0, 1]) { const b = el('div', 'grp', `<h3>GROUP ${k ? 'B' : 'A'}</h3><h3>W</h3><h3>L</h3><h3>GOALS</h3>` + table(cup, k).map((o) => `<span class="${o.t === cup.team ? 'me' : ''}">${chip(o.t)}${TEAMS[o.t].name}</span><b>${o.w}</b><b>${o.l}</b><b>${o.f}-${o.a}</b>`).join('')); c.append(b); }
  else { const b = el('div', 'tree'); for (const o of cup.games.filter((q) => q.s >= 2)) b.append(el('div', 'tie', `<h3>${NAMES[o.s]}</h3>` + [0, 1].map((i) => { const t = i ? o.b : o.a; return `<span class="${t === cup.team ? 'me' : ''}">${chip(t)}${TEAMS[t].name}</span><b>${o.r ? o.r[i] : ''}</b>`; }).join(''))); c.append(b); }
  n.append(c); const f = el('div', 'foot'); if (g) { const e = foe(cup); n.append(el('p', 'mid', `NEXT: ${chip(cup.team)}${TEAMS[cup.team].name} V ${chip(e)}${TEAMS[e].name}`)); const go = btn('PLAY', () => { cfg.home = cup.team; cfg.away = e; cfg.lines[1] = [...TEAMS[e].line]; lineup(); }, 'big'); go.dataset.first = 1; f.append(btn('MENU', title), btn('NEW CUP', cupPick), go); } else { const go = btn('NEW CUP', cupPick, 'big'); go.dataset.first = 1; f.append(btn('MENU', title), go); } n.append(f); show('cup', n);
}
const logBtn = () => { const b = btn('SEND MY GAME LOG', async (q) => { const w = await log.send(); if (w) { q.textContent = w; setTimeout(() => (q.textContent = 'SEND MY GAME LOG'), 2200); } }, 'log'); return b; };

// ---------- a match
let dressed = '';
function dress(h, a, lines) { const k = h + '/' + a; if (k !== dressed) { view.dress([TEAMS[h], TEAMS[a]]); dressed = k; } view.need(lines); }
function demo() { if (attract && match && match.phase !== 'over') return; attract = true; paused = false; dress(cfg.home, cfg.away, [[0, 1, 2, 1], [2, 1, 0, 1]]); match = newMatch({ seed: Q.has('seed') ? +Q.get('seed') : (Math.random() * 1e9) | 0, level: 1, lineups: [[0, 1, 2, 1], [2, 1, 0, 1]] }); snd.crowd(0); hud(true); }
function start(o = {}) {
  moved = 0; for (const k of Object.keys(F)) F[k].start();
  $('#rep').hidden = true; document.body.classList.remove('film'); view.x.stopReplay();
  if (match && !attract) log.leave(match); if (cupOn) o = { level: levelNow(cup), ...o }; attract = false; paused = false; dress(cfg.home, cfg.away, cfg.lines); while (view.warm(50)); view.arena.wipeAll(); const seats = who.map((w) => ({ team: w.team }));
  match = newMatch({ seed: Q.has('seed') ? +Q.get('seed') : (Math.random() * 1e9) | 0, speed: cfg.speed, minutes: +(Q.get('min') || MINUTES[cfg.time]), level: cfg.level, lineups: cfg.lines.map((l) => [...l]), seats, tie: Q.has('tie') ? +Q.get('tie') : null, ...o }); view.zam = null; acc = 0; show('play'); document.activeElement?.blur?.(); view.x.lift = false; view.x.film.length = 0; snd.crowd(1); snd.pause(false); hud(true); log.begin(`${TEAMS[cfg.home].short} v ${TEAMS[cfg.away].short}, ${cupOn ? 'CUP ' + NAMES[cup.stage] + ', ' : ''}level ${match.opt.level}, speed ${cfg.speed}, ${match.opt.minutes} min, lines ${cfg.lines.map((l) => l.join('')).join(' v ')}, ${mode === 'one' ? (TOUCH ? 'touch' : pads().length ? 'keys or gamepad' : 'keys') : who.map((w) => names(w.dev) + (w.team ? ' right' : ' left')).join(' + ')}`);  hintT = 0;
}
function pause(on) {
  if (on === paused || attract) return; paused = on; snd.pause(on); if (!on) { show('play'); document.activeElement?.blur?.(); return; }
  const n = el('div', 'panel plate'), b = btn('GO ON', () => pause(false), 'big'); b.dataset.first = 1; const r = el('div', 'foot'); r.append(soundBtn(), btn('START AGAIN', () => { snd.pause(false); start(); }), btn('QUIT', () => { snd.pause(false); log.leave(match); match = null; attract = true; paused = false; if (cupOn) { demo(); cupScreen(); } else title(); })); n.append(el('h2', '', 'PAUSED'), b, r, logBtn()); show('pause', n);
}
function finished(m) {
  const n = el('div', 'panel plate'), T = [TEAMS[cfg.home], TEAMS[cfg.away]], hum = who.map((w) => w.team), won = mode === 'one' ? m.winner === 0 : true; snd.ui(won ? 'win' : 'lose'); const st = el('div', 'stats', `<span>${T[0].short}</span><span>FINAL</span><span>${T[1].short}</span><span class="n">${m.score[0]}</span><span></span><span class="n">${m.score[1]}</span>` + [['SHOTS', m.shots], ['SAVES', m.saves], ['CHECKS', m.checks], ['IN THE BOX', m.pens]].map(([k, v]) => `<span>${v[0]}</span><span>${k}</span><span>${v[1]}</span>`).join('')); void hum;
  const f = el('div', 'foot'), b = cupOn ? btn('GO ON', cupScreen, 'big') : btn('REMATCH', () => start(), 'big'); b.dataset.first = 1; if (cupOn) f.append(b); else f.append(btn('MENU', () => { match = null; title(); }), btn('PLAYERS', lineup), b); n.append(el('h2', '', T[m.winner].name + ' WIN!'), st, f, logBtn()); show('end', n);
}

// ---------- the board, big words, first-time help
const board = {}; const put = (k, v, f) => { if (board[k] !== v) { board[k] = v; f(v); } };
function say(big, small = '', sec = 1.4) { const s = $('#say'); s.innerHTML = big + (small ? `<small>${small}</small>` : ''); s.classList.remove('on', 'low'); s.style.fontSize = view.tall && big.length > 11 ? '11vw' : ''; void s.offsetWidth; s.classList.add('on'); sayT = sec; }
const mmss = (s) => Math.floor(Math.max(0, s) / 60) + ':' + String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0');
function hud(fresh) {
  const m = match; if (!m) return; if (fresh) { for (const k of Object.keys(board)) delete board[k]; [cfg.home, cfg.away].forEach((t, i) => { const s = $('#s' + i); $('i', s).style.background = css(TEAMS[t].main); $('b', s).textContent = TEAMS[t].short; s.querySelector('b').style.fontWeight = 400; }); $('#say').classList.remove('on'); }
  put('a', m.score[0], (v) => ($('#s0 em').textContent = v)); put('b', m.score[1], (v) => ($('#s1 em').textContent = v)); put('p', m.so ? 'SHOOT-OUT' : m.sudden ? 'OVERTIME' : 'PERIOD ' + m.period, (v) => ($('#per').textContent = v)); put('c', m.so ? Math.max(0, Math.ceil(9 - (m.so.st === 'go' ? m.so.t : 0))) + '' : m.sudden ? 'NEXT GOAL' : mmss(Math.ceil(m.clock)), (v) => ($('#clk').textContent = v)); put('l', !m.so && !m.sudden && m.clock < 60, (v) => $('#clk').classList.toggle('low', v));
  const pen = m.so ? 'so' + JSON.stringify(m.so.marks) : m.s.filter((s) => s.box > 0).map((s) => s.team + ':' + Math.ceil(s.box)).join(); put('x', pen, () => { const n = $('#pen'); n.replaceChildren(); if (m.so) for (let t = 0; t < 2; t++) n.append(el('div', 'plate', TEAMS[t ? cfg.away : cfg.home].short + ' ' + Array.from({ length: SHOTS }, (_, i) => `<u class="${m.so.marks[t][i] === undefined ? '' : m.so.marks[t][i] ? 'in' : 'no'}"></u>`).join(''))); else for (const s of m.s) if (s.box > 0) n.append(el('div', 'plate', `${TEAMS[s.team ? cfg.away : cfg.home].short} ONE SHORT<b>${mmss(Math.ceil(s.box))}</b>`)); });
  const b = m.battle || m.brawl, mine = b && who.some((w) => w.team === m.s[b.a].team || w.team === m.s[b.d].team), fo = m.phase === 'setup' && m.fo.drop; put('t', !!(mine || fo) && !attract, (v) => ($('#tug').hidden = !v)); if (mine || fo) { put('tu', view.tall && (b ? m.s[b.a].x : m.p.x) < 1, (v) => $('#tug').classList.toggle('up', v)); let v = 0.5; if (m.battle) v = 0.5 + 0.5 * m.battle.v * (m.s[b.a].team === 0 ? 1 : -1); else if (m.brawl) v = (m.brawl.n[0] + 2) / (m.brawl.n[0] + m.brawl.n[1] + 4); else v = (m.fo.n[0] + 1) / (m.fo.n[0] + m.fo.n[1] + 2); const i = $('#tug i'); i.style.width = Math.round(Math.max(0.04, Math.min(0.96, v)) * 25) * 4 + '%'; put('u', cfg.home + '/' + cfg.away, () => { i.style.background = css(TEAMS[cfg.home].main); i.parentNode.style.backgroundColor = css(TEAMS[cfg.away].main); }); }
  if (thumbs.mode) (thumbs.mode === 'duo' ? onGlass() : [mode === 'one' ? who[0] : onGlass()[0]]).forEach((w, i) => { const q = m.seats[who.indexOf(w)]; if (!q) return; const has = m.p.own >= 0 && m.s[m.p.own].team === q.team || m.p.gk === q.team, near = m.p.own < 0 && m.p.gk < 0 && m.p.to >= 0 && m.p.team === q.team && !m.p.shot && m.phase === 'play'; thumbs.label(i, m.phase === 'break' ? 'SKIP' : m.battle || m.brawl || m.phase === 'setup' ? 'TAP!' : has ? 'PASS' : q.c >= 0 && foeNear(m, m.s[q.c]) > BURST.far ? 'BURST' : 'CHECK', has || near ? 'SHOOT' : m.p.own >= 0 ? 'DEFEND' : 'SWITCH'); });
}
const kbs = (a) => who.filter((w) => DEV[w.dev]).map((w) => DEV[w.dev][a][0].slice(3)).join(' OR '), allKb = () => mode !== 'one' && who.every((w) => DEV[w.dev]);
const KA = () => (allKb() ? kbs('a') : TOUCH && mode === 'one' ? 'PASS' : mode === 'one' ? (pads().length ? 'A' : 'K') : 'PASS'), KB = () => (allKb() ? kbs('b') : TOUCH && mode === 'one' ? 'SHOOT' : mode === 'one' ? (pads().length ? 'B' : 'L') : 'SHOOT');
const HINTS = [['move', () => (TOUCH ? '<b>LEFT THUMB</b> TO SKATE' : '<b>ARROWS OR WASD</b> TO SKATE'), (m, i) => i.x || i.z], ['shoot', () => `HOLD <b>${KB()}</b> AND LET GO TO SHOOT`, (m, i, e) => e.some((q) => q.k === 'shot' && m.s[q.i].team === 0), (m, h) => h], ['pass', () => `<b>${KA()}</b>${TOUCH ? ': TO A TEAM MATE' : ' TO PASS'}`, (m, i, e) => e.some((q) => q.k === 'pass' && m.s[q.i].team === 0), (m, h) => h], ['first', () => `PASS, THEN HOLD <b>${KB()}</b>: FIRST-TIME SHOT`, (m, i, e) => e.some((q) => q.k === 'shot' && q.one && m.s[q.i].team === 0) || (m.period > 1 && m.clock < 200), (m, h) => h && m.p.x > 4], ['burst', () => `TAP <b>${TOUCH ? 'BURST' : KA()}</b> FOR A BURST OF SPEED`, (m, i, e) => e.some((q) => q.k === 'burst'), (m, h) => !h && m.seats[0].c >= 0 && foeNear(m, m.s[m.seats[0].c]) > BURST.far], ['defend', () => `HOLD <b>${TOUCH ? 'DEFEND' : KB()}</b> TO DEFEND`, (m, i) => m.seats[0].hold > 1, (m, h) => !h && m.p.own >= 0], ['check', () => `<b>${TOUCH ? 'CHECK' : KA()}</b> CLOSE UP: BODY CHECK`, (m, i, e) => e.some((q) => q.k === 'lunge' && m.s[q.i].team === 0), (m, h) => !h], ['switch', () => `<b>${TOUCH ? 'SWITCH' : KB()}</b> FOR THE PLAYER NEAREST THE PUCK`, (m, i) => i.b, (m, h) => !h]];
/** penalty shots: one line that says what to do, until the shot is off */
function shotLine(m) {
  const q = m.so; if (!q || m.phase !== 'shoot' || q.st === 'end' || q.shot || (mode !== 'one' && Math.abs(m.s[q.i].x) > 2.5)) return ''; const t = m.s[q.i].team, by = m.seats.findIndex((s) => s.team === t), on = m.seats.findIndex((s) => s.team !== t), P = (i) => (mode === 'one' ? '' : `P${i + 1}: `), way = view.tall ? 'LEFT AND RIGHT' : 'UP AND DOWN';
  return [by >= 0 ? `${P(by)}SKATE IN, HOLD <b>${mode !== 'one' && DEV[who[by].dev] ? DEV[who[by].dev].b[0].slice(3) : KB()}</b>, LET GO` : '', on >= 0 ? `${P(on)}<b>${way}</b> TO SAVE IT` : ''].filter(Boolean).join('<br>');
}
function hints(m, inp, ev) { const line = attract ? '' : shotLine(m); if (line) { put('hint', line, (v) => ($('#hint').innerHTML = v)); return; } if (mode !== 'one' || !inp[0] || hand.last || m.phase !== 'play' || m.battle) { put('hint', '', () => ($('#hint').innerHTML = '')); return; } const has = m.p.own >= 0 && m.s[m.p.own].team === 0; let cur = null; for (const h of HINTS) { if (seen.has(h[0])) continue; if (h[2](m, inp[0], ev) && (h[0] !== 'move' || (hintT += DT) > 0.8)) { seen.add(h[0]); store.set('seen', [...seen]); continue; } if (!cur && (!h[3] || h[3](m, has))) cur = h; } put('hint', cur ? cur[1]() : '', (v) => ($('#hint').innerHTML = v)); }
function react(m, e) {
  view.hear(m, e); snd.hear(m, e, attract); if (attract) return; const T = [TEAMS[cfg.home], TEAMS[cfg.away]];
  if (e.k === 'goal') say('GOAL!', T[e.team].name, 2.6); else if (e.k === 'whistle') { if (e.why === 'icing') say('ICING', T[e.team].name, 1.5); else if (e.why === 'penalty') say('PENALTY!', T[e.team].name + ' LOSE A MAN', 1.7); else say('FACE-OFF', '', 1); } else if (e.k === 'brawl') say('PILE-UP!', '', 1.6);  else if (e.k === 'shootout') say('PENALTY SHOTS', 'IT IS A TIE', 1.5); else if (e.k === 'shooter') say(mode === 'one' ? (e.team ? 'SAVE IT!' : 'YOUR SHOT!') : T[e.team].short + ' SHOOT', '', 1); else if (e.k === 'shotover') say(e.res === 'goal' ? 'GOAL!' : e.res === 'save' ? 'SAVED!' : 'NO GOAL', '', 1.4); else if (e.k === 'overtime') say('OVERTIME', 'NO GOALKEEPERS. NEXT GOAL WINS', 2.4); else if (e.k === 'free') say('', T[m.s[e.i].team].name + ' BACK TO FULL STRENGTH', 1.2); else if (e.k === 'gather') say('', 'DEFEND!', 0.8); else if (e.k === 'save' && !m.so && e.v > 20 && sayT <= 0 && m.seats.some((q) => q.team === e.team)) say('', 'GREAT SAVE!', 0.7); else if (e.k === 'shot' && e.one) say('', 'FIRST TIME!', 0.7); else if (e.k === 'over' && cupOn) { const mine = m.winner === 0; if (mine && cup.stage === 3) { view.x.lift = true; store.set('cups', store.get('cups', 0) + 1); say('CHAMPIONS!', T[0].name, 4); $('#say').classList.add('low'); } report(cup, m.score[0], m.score[1]); store.set('cup', cup); }
  if (e.k === 'drop') $('#tug .ka').textContent = TOUCH && mode === 'one' ? '' : KA(); if (e.k === 'battle' || e.k === 'brawl') $('#tug .ka').textContent = TOUCH && mode === 'one' ? '' : KA();
}

// ---------- the loop
const api = { feel: {}, hand: null };
const out = {}, noRep = { m: null }; let quality, fpsN = 0;
function hold(m) { for (const o of [...m.s, m.p, ...m.g]) { o._x = o.x; o._z = o.z; o._y = o.y; } }
function settle(m) { for (const o of [...m.s, m.p, ...m.g]) if (Math.hypot(o.x - o._x, o.z - o._z) > 1.4) { o._x = o.x; o._z = o.z; o._y = o.y; } }
function frame(now) {
  out.raf(frame); const ms = Math.min(100, now - last || 16); last = now; fpsN++; if (!match) return; menuPads(); let dt = ms / 1000; const m = match, live = !paused;
  if (live && !attract) log.frame(ms);
  if (live && !attract && m.phase === 'goal' && m.t > 1.35 && m !== noRep.m) { noRep.m = m; noRep.n = m.score[0] + m.score[1]; if (view.x.startReplay(m)) { $('#rep').hidden = false; $('#rep small').textContent = TOUCH ? '' : KA() + ' TO SKIP'; for (const i of [0, 1]) thumbs.label(i, 'SKIP'); document.body.classList.add('film'); $('#say').classList.remove('on'); sayT = 0; repWas = true; } }
  if (m.phase !== 'goal') noRep.m = null;
  if (view.x.rep || screen !== 'play' || paused) hand.show(null);
  if (view.x.rep) {                                                             // the replay: the match stands still
    const b = inputs().some((i) => i.a || i.b), skip = b && !repWas; repWas = b; tap.clear(); thumbs.clear(); snd.swell(m, dt); if (paused) { view.x.replay(0); return; } if (!skip && view.x.replay(dt)) return; view.x.stopReplay(); $('#rep').hidden = true; document.body.classList.remove('film'); m.t = Math.max(m.t, 2.7); acc = 0; snd.encore();
  }
  if (live) {
    acc += dt * (attract ? 1 : F.shoot.k); if (view.freeze > 0) { view.freeze -= dt; acc = 0; } let n = 0;
    while (acc >= DT && n++ < 5) { acc -= DT; hold(m); const inp = attract ? [] : inputs(); tap.clear(); thumbs.clear(); step(m, inp); settle(m); for (const e of m.ev) { react(m, e); if (!attract) hitFeel(m, e); } if (!attract) teach(m, inp, DT); if (!attract) { view.x.record(m); log.step(m, inp, DT); } if (!attract) hints(m, inp, m.ev); if (m.phase === 'over' && m.t > 0 && m !== frame.done) { frame.done = m; if (attract) { setTimeout(() => { if (attract && match === m) { match = null; demo(); } }, 5000); } else setTimeout(() => { if (match === m && screen === 'play') finished(m); }, view.x.lift ? 5200 : 2600); } }
    if (n > 5) acc = 0; if (sayT > 0 && (sayT -= dt) <= 0) $('#say').classList.remove('on'); if (!attract) { hud(); led.draw(m, [cfg.home, cfg.away], dt, !!view.x.rep, 'PRESS ' + (TOUCH && mode === 'one' ? 'SKIP' : KA() + ' TO SKIP')); snd.blades(m, dt); snd.swell(m, dt); snd.hall(m, dt); }
  } else { acc = 0; dt = 0; }
  if (screen !== 'play' || m.phase === 'setup') view.warm(4); view.draw(m, Math.min(1, acc / DT), dt, { attract, pads: thumbs.mode }); if (thumbs.mode) thumbs.fade(view.x.rep ? [] : view.boxes(m), dt); const q = quality.frame(ms, screen === 'play' && live); if (q !== view.quality) view.setQuality(q);
}
addEventListener('resize', () => view && view.size());
document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'play' && !attract) pause(true); });
$('#pause').onclick = () => pause(true);

const L = Loading.show({ steps: [{ id: 'font', weight: 1 }, { id: 'rink', weight: 2 }, { id: 'men', weight: 5 }], look: { font: "'Pixel Operator'", color: '#f6f4ea', bg: '#151a33', fill: '#ffd34a' } });
async function boot() {
  pictures(); icon($('#pause canvas'), ICONS.pause); try { await document.fonts.load('16px "Pixel Operator"', 'CHUNKY'); } catch { /* the page font does it */ } L.done('font'); view = new View($('#rink')); view.onClatter = snd.clatter; Object.assign(out, leaving({ renderer: view.r, sounds: [snd.sounds] })); quality = createQuality({ levels: 4, key: 'hockey-quality', store: (() => { try { return localStorage; } catch { return null; } })(), start: firstLevel(4), on: !Q.has('q') }); view.setQuality(Q.has('q') ? +Q.get('q') : quality.level || 0);
  match = null; demo(); L.done('rink'); const all = view.work.length; while (view.warm(24)) { L.progress('men', 1 - view.work.length / all); await new Promise((r) => setTimeout(r)); } L.done('men'); title(); if (Q.get('go')) { mode = 'one'; who = [{ dev: 'solo', team: 0 }]; start(); } out.raf(frame); requestAnimationFrame(() => L.ready());
}
boot().catch((e) => { console.error(e); L.fail('The rink did not open.', () => location.reload()); });
window.__hockey = { get m() { return match; }, get screen() { return screen; }, get view() { return view; }, cfg, frames: () => fpsN, start, say, log, snd, api, get cup() { return cup; }, info: () => view.r.info.render, SEAT, CLOCK };
