// Co-op: one to four players on one shared map. Seats at this screen use the keyboard (with mouse and touch) or a gamepad;
// phones join as controllers over the PhonePad relay. Rules are in rules/coop.js; hands and panels reuse mp/pilot.js.
// Solo is one seat. There are no computer players, ever.
import { newCoop, stepCoop, coopCommand, ownerOf, seatKills, MAX_SEATS, EXTRA } from '../rules/coop.js';
import * as S from '../rules/sim.js';
import { kindNames } from '../rules/threat.js';
import { ELS } from '../rules/elements.js';
import { View } from '../render/scene.js';
import * as T from '../app/text.js';
import * as snd from '../app/sound.js';
import { Pilot, BTN, COLORS, choices, ups, towerAt, cellCenter, lack } from './pilot.js';
import { drawRoute } from './stage.js';
import { Keys, Pads, HOW_KEYS } from './seats.js';
import { openPhones, JOIN_PAGE, JOIN_PAGE_SHORT } from './phones.js';

const $ = (s) => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
function btn(label, fn, cls = '') {
  const b = el('button', 'btn ' + cls, label);
  b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); snd.unlock(); snd.play('tap'); fn(); });
  return b;
}
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show'); }

export const LABELS = { b0: 'Build / Upgrade', b1: 'Next choice', b2: 'Elements', b3: 'Sell', b4: 'Aim at', b5: 'Next wave', b9: 'Start / Pause' };
const HOW = {
  share: 'Everyone builds on the same map and shares the gold, the lives, the elements and the wave timer. Each player has a colour and a numbered square. Anyone can build, upgrade or sell any tower.',
  pad: 'Gamepad: stick moves, <b>A</b> builds or upgrades, <b>B</b> another choice, <b>X</b> elements, <b>Y</b> sells, <b>LB</b> aims, <b>RB</b> calls the next wave, <b>Start</b> pauses.',
  phone: 'Phones: scan the square with the camera and play with the same buttons.',
  touch: 'Touch and mouse: tap a square to move yours, tap it again to build or upgrade. The buttons at the edge do the rest.',
};
const SHORT = new URLSearchParams(location.search).get('short') === '1', seatsParam = new URLSearchParams(location.search).get('seats');   // ?short=1: no lobby, a 5-wave game with the current seats, over in under a minute
const opts = { mode: 'classic', diff: 'normal', express: false };
const keys = new Keys(window), pads = new Pads();
const view = new View($('#gl'), $('#fx'));
let seats = [{ kind: 'screen', auto: true }];     // who sits where: { kind: 'screen' | 'pad' | 'phone', pad?, slot?, auto? }, index = player number - 1
let shortWait = null;   // ?short=1 without &seats: { last } = when a phone last joined; the lobby waits for phones, then starts
let c = null, pilots = [], state = 'lobby', paused = false, phones = null, phonesError = '', modal = null, acc = 0, last = performance.now();
let lobbySig = '', sig = {}, queued = [], routeBox = {};

// ------------------------------------------------------------------ seats
const screenSeat = () => seats.findIndex((s) => s.kind === 'screen');
const padSeat = (i) => seats.findIndex((s) => s.kind === 'pad' && s.pad === i);
const phoneSeat = (k) => seats.findIndex((s) => s.kind === 'phone' && s.slot === k);
const DEV = { screen: 'Keys + touch', pad: 'Gamepad', phone: 'Phone' };
function claim(seat) {
  if (state !== 'lobby' || seats.length >= MAX_SEATS) return false;
  if (seat.kind !== 'screen') { const a = seats.findIndex((s) => s.auto); if (a >= 0) seats.splice(a, 1); }   // a gamepad or phone alone replaces the waiting default
  if (seats.length >= MAX_SEATS) return false;
  seats.push(seat); lobbySig = ''; return true;
}
function leave(i) { if (state === 'lobby') { seats.splice(i, 1); lobbySig = ''; } }

// ------------------------------------------------------------------ modal pieces
function openModal(kind) {
  closeModal();
  const wrap = el('div', 'modal coopmenu ' + kind), p = el('div', 'panel');
  wrap.append(p); document.body.append(wrap);
  modal = { kind, wrap, panel: p };
  return p;
}
function closeModal() { if (modal) { modal.wrap.remove(); modal = null; } }
function choiceRow(box, name, items, key) {
  const row = el('div', 'row'); row.append(el('label', '', name));
  const wrap = el('div', 'choices');
  for (const [v, label] of items) {
    const b = btn(label, () => { opts[key] = v; for (const x of wrap.children) x.classList.toggle('on', x.dataset.v === String(opts[key])); }, 'small');
    b.dataset.v = String(v); b.classList.toggle('on', String(opts[key]) === String(v)); wrap.append(b);
  }
  row.append(wrap); box.append(row);
}

// The lobby: phones (QR + room code) on one side, the four player slots on the other, one line of options, the how-to behind a button, Start always on screen.
const OPTION_CYCLES = [['diff', 'Difficulty', Object.entries(S.DIFF).map(([k, d]) => [k, d.name])], ['mode', 'Field', [['classic', 'Road'], ['maze', 'Maze']]], ['express', 'Length', [[false, '55 waves'], [true, '30 waves']]]];
try { Object.assign(opts, JSON.parse(localStorage.getItem('ogtd-coop-opts') || '{}')); } catch { /* private mode: defaults */ }
function cycleBtn(key, label, items) {
  const name = () => (items.find(([v]) => String(v) === String(opts[key])) || items[0])[1];
  const b = btn('', () => {
    const i = items.findIndex(([v]) => String(v) === String(opts[key])); opts[key] = items[(i + 1) % items.length][0];
    b.querySelector('.val').textContent = name();
    try { localStorage.setItem('ogtd-coop-opts', JSON.stringify(opts)); } catch { /* ignore */ }
  }, 'cycle');
  b.innerHTML = `<span class="lab">${label}: </span><span class="val">${name()}</span>`; b.dataset.opt = key; b.title = `${label}: tap to change`;
  return b;
}
function howPlate() {
  if (document.getElementById('howplate')) return;
  const wrap = el('div', 'modal coopmenu howplate'); wrap.id = 'howplate';
  const p = el('div', 'panel'); wrap.append(p);
  p.append(el('h2', '', 'How to play'));
  p.append(el('p', 'how', `${HOW.share}<br><br>${HOW_KEYS}<br><br>${HOW.pad}<br><br>${HOW.phone}<br><br>${HOW.touch}`));
  const close = btn('Close', () => wrap.remove(), 'big'); close.id = 'bHowClose'; p.append(close);
  document.body.append(wrap); close.focus();
}
function lobby() {
  state = 'lobby'; c = null; paused = false; lobbySig = '';
  for (const e of ['#cstats', '#cseats', '#cbar']) $(e).hidden = true;
  document.getElementById('howplate')?.remove();
  snd.setMusic('musicBuild'); $('#gl').style.filter = 'brightness(.55)';
  const p = openModal('lobby'); p.classList.add('lobby2');
  const head = el('header', 'lhead');
  head.append(el('h1', 'logo', shortWait ? '<span>OG</span> Waiting for phones <em></em>' : '<span>OG</span> Tower Defense <em>co-op</em>'));
  const how = btn('How to play', howPlate, 'cycle'); how.id = 'bHow';
  const solo2 = el('a', 'btn cycle solo2', 'Play solo'); solo2.href = './';     // short wide screens keep it up here so the bottom row stays one line
  const hb = el('div', 'hbtns'); hb.append(how, solo2); head.append(hb);
  p.append(head);
  const body = el('div', 'lbody'), left = el('section', 'lphones');
  if (phones) {
    const cv = el('canvas'); phones.drawQR(cv, 6); left.append(cv, el('div', 'code', phones.code));
    left.append(el('p', 'lnote', `Scan, or open ${JOIN_PAGE_SHORT} and type the code.`));
  } else left.append(el('div', 'code off', 'No phone code'), el('p', 'lnote', phonesError || 'Getting a code for phones... Keys, touch and gamepads work already.'));
  const right = el('section', 'lslots'), sx = el('div', 'seats'); sx.id = 'seats';
  for (let i = 0; i < MAX_SEATS; i++) {
    const s = seats[i], d = el('div', 'slot' + (s ? ' in' : ''), `<i class="sq"></i><div class="who"><b>Player ${i + 1}</b><span>${s ? DEV[s.kind] : 'free'}</span></div>`);
    d.style.setProperty('--me', COLORS[i]); d.dataset.seat = i;
    if (s) { const l = btn('Leave', () => leave(i), 'small'); l.dataset.leave = i; d.append(l); }
    sx.append(d);
  }
  right.append(sx);
  if (screenSeat() < 0 && seats.length < MAX_SEATS) { const j = btn('Join with keys or touch', () => claim({ kind: 'screen' })); j.id = 'bJoinScreen'; right.append(j); }
  right.append(el('p', 'lnote pad', `Gamepad: press A to join. Press Start to play alone. Each extra player adds ${EXTRA.gold} gold and ${EXTRA.picks} element pick when they first build.`));
  if (shortWait) { const w = el('p', 'lnote wait', 'Phones: scan the square. Starting in <b id="shortLeft">10</b> s, or press A, Enter or Start now.'); right.append(w); }
  else { const opt = el('div', 'optline'); for (const [k, l, it] of OPTION_CYCLES) opt.append(cycleBtn(k, l, it)); right.append(opt); }
  body.append(left, right); p.append(body);
  const go = el('div', 'go stick');
  const st = btn(shortWait ? `Start now (${seats.length} ${seats.length === 1 ? 'player' : 'players'})` : seats.length > 1 ? `Start with ${seats.length} players` : 'Start', start, 'big'); st.id = 'bStart'; st.disabled = !seats.length; go.append(st);
  const back = el('a', 'btn cycle', 'Play solo the usual way'); back.href = './'; go.append(back);
  p.append(go);
  lobbySig = seatSig();
}
const seatSig = () => seats.map((s) => s.kind + (s.pad ?? '') + (s.slot ?? '')).join('|') + (phones ? 'P' : '');

// ------------------------------------------------------------------ play
const START_AT = { classic: [[2, 5], [3, 5], [2, 4], [3, 4]], maze: [[6, 6], [8, 6], [6, 8], [8, 8]] };
function start() {
  shortWait = null;
  if (!seats.length) return toast('Join first: press A on a gamepad, or use Join with keys or touch');
  closeModal(); $('#gl').style.filter = '';
  c = newCoop({ ...opts, players: seats.length, seed: SHORT ? 7 : (Math.random() * 1e9) | 0, ...(SHORT ? { short: true, waves: 5 } : {}) });
  S.autoPick(c.g, 'fire');                                   // the first screen is the map; X changes the element until a tower stands
  pilots = seats.map((_, i) => {
    const p = new Pilot(i); p.reset(c.g);
    [p.cx, p.cy] = START_AT[c.g.board.kind === 'maze' ? 'maze' : 'classic'][i];
    p.menu = null;
    return p;
  });
  view.reset(); view.setBoard(c.g.board); routeBox = {};
  state = 'play'; paused = false; acc = 0; sig = {};
  buildHud(); layout();
  snd.unlock(); snd.setMusic('musicBuild');
}

function buildHud() {
  const st = $('#cstats'), se = $('#cseats'), bar = $('#cbar');
  st.className = 'plate'; st.hidden = false; se.hidden = false;
  st.innerHTML = '<div class="n gold"><i>Gold</i><b></b></div><div class="n lives"><i>Lives</i><b></b></div><div class="n wave"><i>Wave</i><b></b><small></small></div><span class="pick" hidden></span>';
  const pb = btn('Pause', () => pause(!paused)); pb.id = 'bPause'; st.append(pb);
  se.style.setProperty('--n', seats.length); se.innerHTML = '';
  seats.forEach((_, i) => { const d = el('div', 'cp', '<div class="nm"></div><div class="l1"></div><div class="l2"></div><div class="l3"></div>'); d.style.setProperty('--me', COLORS[i]); d.dataset.seat = i; se.append(d); });
  bar.innerHTML = '';
  const has = screenSeat() >= 0;
  bar.hidden = !has; document.body.classList.toggle('nobar', !has);
  if (has) for (const [id, label, b] of [['bA', 'Build', BTN.A], ['bB', 'Next', BTN.B], ['bX', 'Element', BTN.X], ['bY', 'Sell', BTN.Y], ['bLB', 'Aim', BTN.LB], ['bRB', 'Wave', BTN.RB]]) {
    const x = btn(label, () => { queued.push([screenSeat(), b]); }, b === BTN.Y ? 'sell' : ''); x.id = id; bar.append(x);
  }
}

function layout() {
  const w = innerWidth, h = innerHeight, wide = w > h * 1.05;
  document.body.classList.toggle('wide', wide);
  if (!c) return view.resize(w, h, { top: 4, bottom: 4, left: 4, right: 4 });
  const r = (s) => { const e = $(s); return e.hidden ? null : e.getBoundingClientRect(); };
  const st = r('#cstats'), se = r('#cseats'), bar = r('#cbar');
  const inset = { top: st ? st.bottom + 4 : 4, bottom: 4, left: 4, right: 4 };
  if (wide) { inset.left = bar ? bar.right + 4 : 4; inset.right = se ? w - se.left + 4 : 4; }
  else inset.bottom = h - Math.min(se ? se.top : h, bar ? bar.top : h) + 4;
  view.resize(w, h, inset);
}
addEventListener('resize', layout);
addEventListener('pointerdown', () => { const s = screenSeat(); if (state === 'lobby' && s >= 0) seats[s].auto = false; }, true);

function pause(on) {
  if (state !== 'play') return;
  paused = on;
  if (on) snd.warn('break', 99, 1, 1);                                   // a pause is silent: no ticks, no heartbeat
  if (!on) return closeModal();
  const p = openModal('pause');
  p.append(el('h2', '', 'Paused'));
  p.append(el('p', 'how', `${HOW.share}<br>${HOW_KEYS}<br>${HOW.pad}<br>${HOW.touch}`));
  const row = el('div', 'go col');
  row.append(btn('Go on', () => pause(false), 'big'));
  row.append(btn(snd.muted ? 'Sound: off' : 'Sound: on', () => { snd.toggleMute(); pause(true); }));
  row.append(btn('End this game', () => { closeModal(); lobby(); }));
  p.append(row);
}

function over() {
  state = 'over';
  const p = openModal('over'), r = c.over;
  p.append(el('h2', '', r.won ? 'The castle holds!' : 'The castle has fallen'));
  p.append(el('p', 'sub', r.won ? `All ${c.g.last} waves cleared, together.` : `You got through ${r.wave} wave${r.wave === 1 ? '' : 's'}, together.`));
  p.append(el('div', 'score', seats.map((_, i) => `<div><b class="name" style="color:${COLORS[i]}">Player ${i + 1}</b>Built ${c.stat[i].built}<br>Upgraded ${c.stat[i].upgraded}<br>Enemies beaten by its towers ${T.fmt(seatKills(c, i))}</div>`).join('')));
  const row = el('div', 'go');
  const rb = btn('Play again', start, 'big'); rb.id = 'bAgain'; row.append(rb, btn('Back to the start', lobby));
  p.append(row);
  snd.setMusic(null); snd.play(r.won ? 'win' : 'leak');
  modal.at = performance.now();
}

// ------------------------------------------------------------------ input
const cmdFor = (seat) => async (cmd) => (c && state === 'play' ? coopCommand(c, seat, cmd) : null);
function lobbyInput() {
  if (shortWait) {
    const left = Math.max(0, 10 - (performance.now() - shortWait.last) / 1000), el0 = document.getElementById('shortLeft'); if (el0) el0.textContent = Math.ceil(left);
    if (left <= 0) { start(); return; }
  }
  for (const b of keys.poll()) { const s = screenSeat(); if (s >= 0) { seats[s].auto = false; if (b === BTN.A || b === BTN.START) start(); } else if (shortWait && (b === BTN.A || b === BTN.START)) start(); }
  for (const [pi, b] of pads.poll()) {
    const s = padSeat(pi);
    if (s < 0) { if (b === BTN.A) claim({ kind: 'pad', pad: pi }); } else if (b === BTN.START) start();
  }
  if (phones) {
    for (const [k, b] of phones.poll()) { if (b === BTN.START && phoneSeat(k) >= 0) start(); }
    for (let k = 0; k < MAX_SEATS; k++) if (phones.connected(k) && phoneSeat(k) < 0 && claim({ kind: 'phone', slot: k }) && shortWait) shortWait.last = performance.now();   // a new phone: wait for more, up to 10 s after the last one
  }
  queued.length = 0;
}
function playInput(now) {
  const hits = queued.splice(0);
  const sc = screenSeat();
  if (sc >= 0) for (const b of keys.poll()) hits.push([sc, b]);
  for (const [pi, b] of pads.poll()) { const s = padSeat(pi); if (s >= 0) hits.push([s, b]); }
  if (phones) for (const [k, b] of phones.poll()) { const s = phoneSeat(k); if (s >= 0) hits.push([s, b]); }
  if (state === 'over') { if (hits.some(([, b]) => b === BTN.START) && modal && now - modal.at > 2500) start(); return; }   // Start on a pad or phone plays again, after a moment so nobody skips the result
  for (const [s, b] of hits) {
    if (!pilots[s]) continue;
    if (b === BTN.START) { pause(!paused); continue; }
    if (paused || state !== 'play') continue;
    pilots[s].press(b, c.g, cmdFor(s), now);
  }
  if (state !== 'play' || paused) return;
  seats.forEach((s, i) => {
    const [ax, ay] = s.kind === 'screen' ? keys.axes() : s.kind === 'pad' ? pads.axes(s.pad) : phones ? phones.axes(s.slot) : [0, 0];
    pilots[i].stick(c.g, ax, ay, now, view.wide);
  });
}

// tap or click a square: move this screen's player there; tap the square they already stand on: build or upgrade
function cellAt(wx, wy) {
  const b = c.g.board;
  return b.kind === 'maze' ? [Math.round(wx / b.cell) - 1, Math.round(wy / b.cell) - 1] : [Math.floor(wx / b.tile), Math.floor(wy / b.tile)];
}
function tapTower(px, py) {
  let best = null, bd = 1e9;
  for (const t of c.g.towers) { const [sx, sy] = view.screen(t.x, t.y, 0.45), d = (sx - px) ** 2 + (sy - py) ** 2; if (d < bd) { bd = d; best = t; } }
  const [ax, ay] = view.screen(0, 0), [bx, by] = view.screen(160, 0), tile = Math.hypot(bx - ax, by - ay);
  return best && bd < (tile * 0.55) ** 2 ? best : null;
}
$('#fx').addEventListener('pointerdown', (e) => {
  snd.unlock();
  if (state !== 'play' || paused) return;
  const s = screenSeat(); if (s < 0) return;
  const pt = view.pick(e.clientX, e.clientY); if (!pt) return;
  const g = c.g, b = g.board, p = pilots[s];
  const t = tapTower(e.clientX, e.clientY);
  let [cx, cy] = t ? [t.cx, t.cy] : cellAt(pt[0], pt[1]);
  const mx = b.kind === 'maze' ? b.gw - 2 : b.cols - 1, my = b.kind === 'maze' ? b.gh - 2 : b.rows - 1;
  cx = Math.max(0, Math.min(mx, cx)); cy = Math.max(0, Math.min(my, cy));
  const here = towerAt(g, p.cx, p.cy), there = towerAt(g, cx, cy);
  if ((p.cx === cx && p.cy === cy) || (here && here === there)) { queued.push([s, BTN.A]); return; }
  p.cx = cx; p.cy = cy; p.sellArm = 0; p.up = 0; p.menu = p.menu === 'elements' ? null : p.menu; snd.play('move');
});

// ------------------------------------------------------------------ drawing
function overlay(x, { ring, quad }) {
  const g = c.g;
  drawRoute(view, x, g, routeBox);
  for (const t of g.towers) { const o = ownerOf(c, t.id); if (o >= 0) ring(t.x, t.y, 30, COLORS[o], COLORS[o] + '55', 2); }
  if (g.phase === 'lost') return;
  pilots.forEach((p, i) => {
    const col = COLORS[i], t = towerAt(g, p.cx, p.cy);
    let wx, wy, range = null, bad = false;
    if (t) { wx = t.x; wy = t.y; range = S.rangeOf(g, t); }
    else {
      [wx, wy] = cellCenter(g, p.cx, p.cy);
      const list = choices(g); range = list.length ? list[p.choice % list.length].range : null; bad = !!S.canPlace(g, p.cx, p.cy);
    }
    if (range && p.menu !== 'elements') ring(wx, wy, range + S.TOWER_RADIUS, col, null, 1.4, [7, 5]);
    quad(wx, wy, 80, bad ? '#ff5b4a' : col, bad ? 'rgba(255,70,50,.28)' : col + '40');
    quad(wx, wy, 88, col, null);
    const [px, py] = view.screen(wx, wy);
    x.font = '900 12px Cinzel, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 3; x.strokeStyle = '#000'; x.strokeText(String(i + 1), px + (i - (seats.length - 1) / 2) * 10, py);
    x.fillStyle = col; x.fillText(String(i + 1), px + (i - (seats.length - 1) / 2) * 10, py);
  });
}
function set(k, node, html) { if (sig[k] !== html) { sig[k] = html; node.innerHTML = html; } }
function hud() {
  const g = c.g, st = $('#cstats'), q = (s) => st.querySelector(s);
  snd.warn(g.phase, g.timer, g.lives, g.startLives);                      // build-time ticks and the low-lives heartbeat (shared lives)
  set('gold', q('.gold b'), T.fmt(g.gold)); set('lives', q('.lives b'), String(g.lives));
  const nextN = g.phase === 'break' ? g.wave + 1 : Math.max(1, g.wave);
  set('wave', q('.wave b'), nextN > g.last ? 'Boss ' + (nextN - g.last) : `${Math.min(g.last, nextN)}/${g.last}`);
  const alive = g.creeps.filter((k) => !k.dead && !k.gone).length;
  set('wsub', q('.wave small'), g.phase === 'break' ? `${Math.ceil(g.timer)}s: ${nextN > g.last ? 'Boss' : kindNames(nextN).slice(0, 2).join(', ')}` : `${alive} out`);
  const pk = q('.pick'); pk.hidden = g.picks <= 0; set('pk', pk, g.picks > 0 ? `${g.picks} pick${g.picks === 1 ? '' : 's'}` : '');
  seats.forEach((s, i) => {
    const p = pilots[i], d = $(`#cseats [data-seat="${i}"]`);
    const gone = (s.kind === 'phone' && phones && !phones.connected(s.slot)) || (s.kind === 'pad' && !pads.list().some((x) => x.index === s.pad));
    let l1, l2 = '', no = false;
    if (g.phase === 'lost') l1 = 'Castle fallen';
    else if (p.menu === 'elements') { const e = ELS[p.el]; l1 = `Element: ${T.EL_NAME[e]}`; l2 = g.picks ? `${g.picks} pick${g.picks === 1 ? '' : 's'} left` : 'no picks left'; no = !g.picks; }
    else {
      const t = towerAt(g, p.cx, p.cy);
      if (t) {
        const u = ups(g, t);
        if (t.busy > 0) l1 = 'Building...';
        else if (u.length) { const def = S.TOWER[u[p.up % u.length]], why = lack(g, def); l1 = `Upgrade: ${T.towerName(def)}`; l2 = why || `${T.fmt(S.priceOf(g, def))} gold`; no = !!why; }
        else l1 = `${T.towerName(S.TOWER[t.type])}: finished`;
      } else {
        const list = choices(g), def = list[p.choice % list.length], why = lack(g, def);
        l1 = `Build: ${T.towerName(def)}`; l2 = why || `${T.fmt(S.priceOf(g, def))} gold`; no = !!why;
      }
    }
    const l3 = gone ? (s.kind === 'phone' ? 'phone dropped: unlock or scan again' : 'gamepad unplugged') : p.msg && performance.now() - p.msgAt < 3000 ? p.msg : '';
    set('nm' + i, d.querySelector('.nm'), `Player ${i + 1}<small>${DEV[s.kind]}</small>`);
    set('l1' + i, d.querySelector('.l1'), l1); set('l2' + i, d.querySelector('.l2'), l2); set('l3' + i, d.querySelector('.l3'), l3);
    d.querySelector('.l2').classList.toggle('no', no); d.classList.toggle('gone', gone);
  });
  const sc = screenSeat();
  if (sc >= 0) {
    const t = towerAt(g, pilots[sc].cx, pilots[sc].cy), a = $('#bA');
    if (a) set('bA', a, t ? 'Upgrade' : 'Build');
  }
}

function drain() {
  const g = c.g, evs = g.events; g.events = [];
  for (const ev of evs) {
    view.event(ev, g);
    switch (ev.e) {
      case 'shot': snd.play(S.TOWER[S.towerById(g, ev.src)?.type]?.splash ? 'cannon' : 'bow'); break;
      case 'hit': snd.play('hit'); break;
      case 'splash': snd.play('boom'); break;
      case 'die': if (ev.gold) snd.play('coin'); break;
      case 'leak': snd.play('leak'); break;
      case 'wave': snd.play('wave'); snd.setMusic('musicBattle'); break;
      case 'break': snd.setMusic('musicBuild'); break;
      case 'pick': for (const p of pilots) p.say('New element pick: press X / E'); break;
      case 'element': for (const p of pilots) p.say(`${T.EL_NAME[ev.el]} level ${ev.level}`); break;
      case 'placed': snd.play('build'); break;
    }
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (state === 'lobby') {
    lobbyInput();
    if (modal && seatSig() !== lobbySig) lobby();
  } else {
    playInput(now);
    if (state === 'play' && !paused) {
      acc += dt * (SHORT ? 3 : 1);
      let n = 0;
      while (acc >= S.DT && n++ < 18) { stepCoop(c); acc -= S.DT; }
      if (n >= 18) acc = 0;
      drain();
      if (c.over) over();
    }
    hud();
  }
  if (c) { view.sync(c.g, paused ? 0 : dt, 1); view.draw(c.g, { overlay: (x, f) => overlay(x, f) }); }
  else { view.cam.updateMatrixWorld(); view.draw(null, {}); }
}

document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play' && !paused) pause(true); });

view.load((p) => { $('#loadbar').style.width = Math.round(p * 100) + '%'; }).then(async () => {
  $('#loading').remove();
  view.setBoard(S.newGame().board); layout();
  if (SHORT && !seatsParam) shortWait = { last: performance.now() };      // the waiting strip is the first thing shown
  lobby();
  requestAnimationFrame(frame);
  window.__coop = {
    get c() { return c; }, get state() { return state; }, get paused() { return paused; }, get seats() { return seats; }, get pilots() { return pilots; },
    get phones() { return phones; }, opts, view, start, lobby, pause, claim, leave, keys, pads,
    press(seat, b) { queued.push([seat, b]); },
    advance(secs) { for (let i = 0; i < secs * S.HZ && c && !c.over; i++) { stepCoop(c); if (i % 30 === 0) drain(); } drain(); if (c && c.over && state === 'play') over(); },
  };
  if (SHORT && seatsParam) {          // ?short=1&seats=N (1-4): this screen plus N-1 gamepad seats, no lobby (for tests and demos with several players)
    const want = Math.max(1, Math.min(MAX_SEATS, Number(seatsParam) || 1));
    if (!seats.length) claim({ kind: 'screen' });
    seats[0].auto = false;
    for (let i = 0; seats.length < want; i++) claim({ kind: 'pad', pad: i });
    start();
  }
  try {
    phones = await openPhones(LABELS, MAX_SEATS);
    addEventListener('pagehide', () => phones.pads.close());
  } catch (e) { console.warn('PhonePad relay:', e.message); phonesError = 'Phone controllers are offline right now. Keyboard, touch and gamepads still work.'; }
  if (SHORT && !seatsParam) {
    if (!phones) start();                                   // no relay, no phones to wait for
    else { shortWait.last = performance.now(); lobby(); }
  } else if (state === 'lobby') lobby();
}).catch((e) => { $('#loading p').textContent = 'Could not load the game: ' + e.message; console.error(e); });
