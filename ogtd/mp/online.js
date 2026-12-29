// Two players, two devices, a 4-letter code. Each device shows its own lane; the host's device runs the match.
import { newMatch, stepMatch, matchCommand, LADDER, sentAlive } from '../rules/match.js';
import * as S from '../rules/sim.js';
import { ELS } from '../rules/elements.js';
import { View } from '../render/scene.js';
import { mazeRoute } from '../rules/maze.js';
import * as T from '../app/text.js';
import * as snd from '../app/sound.js';
import { COLORS, WHY, choices, ups, towerAt, cellCenter } from './pilot.js';
import { openRoom, newCode, readCode } from './net.js';
import { pack, unpack, ease } from './snap.js';

const $ = (s) => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
function btn(label, fn, cls = '') {
  const b = el('button', 'btn ' + cls, label);
  b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); snd.unlock(); snd.play('tap'); fn(); });
  return b;
}
function link(label, href) { const a = el('a', 'btn', label); a.href = href; return a; }
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
}

const view = new View($('#gl'), $('#fx'));
const KINDS = [['race', 'Race: same waves'], ['versus', 'Versus: send enemies']];
const RULES = {
  race: 'You both get the same waves. The first to clear a wave starts the clock on the next one for both. Last castle standing wins.',
  versus: 'No waves: you send the enemies at each other, and every one you send raises your income for good. Each enemy that gets through steals a life. Build your towers as a maze.',
};
const opts = { kind: 'race', mode: 'classic', diff: 'normal', express: false };
let joinNo = 0, hostAway = false;      // joinNo: Back while connecting cancels that room; hostAway: the friend who runs the game is in another tab or app
let room = null, host = false, code = null, seat = 0, linked = false, lostAt = 0;
let m = null, state = 'menu', modal = null, note = null;
let peek = false, shown = -1, sel = null, send = 0, route = null, routeKey = '', sig = {};
let acc = 0, last = performance.now(), sentAt = 0, outbox = [[], []];
let nextId = 1;
const waiting = new Map();

const lane = () => m.p[peek ? 1 - seat : seat];
const mine = () => m.p[seat];

function guestId() {
  try {
    let id = sessionStorage.getItem('ogtd-online-id');
    if (!id) { id = Math.random().toString(36).slice(2); sessionStorage.setItem('ogtd-online-id', id); }
    return id;
  } catch { return 'guest-' + Math.random().toString(36).slice(2); }
}

async function cmd(c) {
  if (!m || state !== 'play') return { ok: false, why: 'over' };
  let r;
  if (host) r = linked ? matchCommand(m, seat, c) : { ok: false, why: 'away' };
  else if (!room.up) r = { ok: false, why: 'away' };
  else r = await new Promise((done) => {
    const n = nextId++;
    waiting.set(n, done);
    setTimeout(() => { if (waiting.delete(n)) done({ ok: false, why: 'away' }); }, 5000);
    room.send({ k: 'cmd', n, c });
  });
  if (!r.ok) toast(r.why === 'away' ? 'Waiting for the other player' : WHY[r.why] || 'Not now');
  sig = {};
  return r;
}

// ------------------------------------------------------------------ the two ends of the line
const events = {
  onLink(up) {
    linked = up; hostAway = false; lostAt = up ? 0 : performance.now();
    if (up && host) {
      if (state === 'play' || state === 'over') { sentAt = 0; room.send(snapshot()); }
      else room.send({ k: 'lobby', opts });
    }
    if (state === 'host') hostScreen();
    else if (state === 'guest') guestScreen();
    showNote();
  },
  onFull() { leaveToMenu(`Game ${code} already has two players.`); },
  onMessage(d) {
    if (host) {
      if (d.k === 'cmd') {
        const r = state === 'play' ? matchCommand(m, 1, d.c) : { ok: false, why: 'over' };
        room.send({ k: 'res', n: d.n, r });
        sentAt = 0;
      }
      return;
    }
    if (d.k === 'away') { hostAway = !!d.on; showNote(); }
    else if (d.k === 'res') { const done = waiting.get(d.n); waiting.delete(d.n); if (done) done(d.r); }
    else if (d.k === 'lobby') {
      Object.assign(opts, d.opts);
      if (state === 'menu') return;
      m = null; state = 'guest'; $('#hud').hidden = true; view.reset(); guestScreen();
    } else if (d.k === 'snap') {
      const fresh = !m || m.id !== d.id;
      m = unpack(d.s, m, fresh); m.id = d.id;
      if (fresh || (state === 'over' && !m.over)) enterPlay();
    }
  },
};
function snapshot() {
  const s = pack(m, outbox);
  outbox = [[], []];
  return { k: 'snap', id: m.id, s };
}

/** The room's events, but only while it is still the room we want. */
const only = (n) => Object.fromEntries(Object.entries(events).map(([k, f]) => [k, (...a) => (n === joinNo ? f(...a) : undefined)]));
async function hostGame() {
  snd.unlock();
  host = true; seat = 0; code = newCode(); state = 'host'; linked = false;
  hostScreen();
  const n = ++joinNo;
  try { const r = await openRoom(code, true, null, only(n)); if (n !== joinNo) r.leave(); else room = r; }
  catch (e) { console.warn(e); if (n === joinNo) leaveToMenu('Could not get online. Check the internet connection and try again.'); }
}
async function joinGame(c) {
  snd.unlock();
  host = false; seat = 1; code = c; state = 'guest'; linked = false; m = null;
  history.replaceState(null, '', '#' + c);
  guestScreen();
  const n = ++joinNo;
  try { const r = await openRoom(code, false, guestId(), only(n)); if (n !== joinNo) r.leave(); else room = r; }
  catch (e) { console.warn(e); if (n === joinNo) leaveToMenu('Could not get online. Check the internet connection and try again.'); }
}
function leaveToMenu(msg = '') {
  joinNo++; hostAway = false;
  room?.leave(); room = null; m = null; linked = false; sel = null; state = 'menu';
  history.replaceState(null, '', location.pathname + location.search);
  $('#hud').hidden = true; $('#sheet').hidden = true; showNote();
  view.reset(); view.setBoard(S.newGame().board); shown = -1; layout();
  menu(msg);
}

function startMatch() {
  if (!linked) return toast('Your friend is not here');
  m = newMatch({ ...opts, seed: (Math.random() * 1e9) | 0 });
  m.id = Math.random().toString(36).slice(2);
  outbox = [[], []]; acc = 0; sentAt = 0;
  enterPlay();
}
function enterPlay() {
  closeModal();
  state = 'play'; peek = false; shown = -1; sel = null; send = 0; sig = {};
  view.reset();
  buildHud();
  $('#hud').hidden = false;
  layout();
  if (mine().picks > 0 && !m.over) elementPicker();
  showNote();
}

// ------------------------------------------------------------------ menus
function openModal(kind) {
  closeModal();
  const wrap = el('div', 'modal ' + kind), p = el('div', 'panel');
  wrap.append(p); document.body.append(wrap);
  modal = { kind, wrap, panel: p };
  return p;
}
function closeModal() { if (modal) { modal.wrap.remove(); modal = null; } }

function menu(msg = '') {
  state = 'menu';
  const p = openModal('lobby online');
  p.append(el('h1', 'logo', '<span>OG</span> Tower Defense'));
  p.append(el('p', 'sub', 'Play a friend who is somewhere else. Two phones, two laptops, or one of each.'));
  if (msg) p.append(el('p', 'sub warn', msg));
  const row = el('div', 'go col');
  const h = btn('Make a game', hostGame, 'big'); h.id = 'bHost'; row.append(h);
  row.append(el('p', 'or', 'or type your friend’s code'));
  const form = el('form', 'join');
  const input = el('input');
  Object.assign(input, { id: 'code', maxLength: 4, placeholder: 'CODE', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false });
  input.setAttribute('aria-label', 'Room code');
  const go = el('button', 'btn big', 'Join'); go.id = 'bJoin';
  form.append(input, go);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const c = readCode(input.value);
    if (!c) return toast('A code is 4 letters');
    input.blur(); joinGame(c);
  });
  row.append(form);
  p.append(row);
  const foot = el('div', 'go');
  foot.append(link('Same room, one big screen', 'together.html'), link('Play alone', './'));
  p.append(foot);
}

function optionRows(box) {
  const row = (name, items, key) => {
    const r = el('div', 'row');
    r.append(el('label', '', name));
    const wrap = el('div', 'choices');
    for (const [v, label] of items) {
      const b = btn(label, () => { opts[key] = v; hostScreen(); if (linked) room.send({ k: 'lobby', opts }); }, 'small');
      b.classList.toggle('on', opts[key] === v);
      wrap.append(b);
    }
    r.append(wrap); box.append(r);
  };
  row('Game', KINDS, 'kind');
  if (opts.kind === 'race') {
    row('Field', [['classic', 'Road'], ['maze', 'Maze']], 'mode');
    row('Difficulty', Object.entries(S.DIFF).map(([k, d]) => [k, d.name]), 'diff');
    row('Length', [[false, '55 waves'], [true, '30 waves']], 'express');
  }
  box.append(el('p', 'sub', RULES[opts.kind]));
}
function hostScreen() {
  const p = openModal('lobby online');
  p.append(el('h2', '', 'Tell your friend this code'));
  p.append(el('div', 'bigcode', code));
  const url = location.origin + location.pathname + '#' + code;
  p.append(btn(navigator.share ? 'Send them the link' : 'Copy the link', async () => {
    try { if (navigator.share) await navigator.share({ title: 'OG Tower Defense', url }); else { await navigator.clipboard.writeText(url); toast('Link copied'); } }
    catch { /* they closed the share sheet */ }
  }, 'small'));
  p.append(el('p', 'sub status' + (linked ? ' good' : ''), linked ? 'Your friend is here.' : 'Waiting for your friend to type it in...'));
  const box = el('div', 'opts'); optionRows(box); p.append(box);
  const go = el('div', 'go');
  const b = btn('Start', startMatch, 'big'); b.id = 'bStart'; b.disabled = !linked;
  go.append(b, btn('Back', () => leaveToMenu()));
  p.append(go);
}
function guestScreen() {
  const p = openModal('lobby online');
  p.append(el('h2', '', linked ? 'You are in' : 'Looking for the game...'));
  p.append(el('div', 'bigcode', code));
  p.append(el('p', 'sub status' + (linked ? ' good' : ''), linked ? `Your friend picks the game and presses Start.<br>${KINDS.find((k) => k[0] === opts.kind)[1]}` : 'This can take a few seconds. Check the code is the one on their screen.'));
  const go = el('div', 'go');
  go.append(btn('Back', () => leaveToMenu()));
  p.append(go);
}

function elementPicker() {
  const g = mine();
  const p = openModal('pick');
  p.append(el('h2', '', `Choose an element <small>${g.picks} pick${g.picks === 1 ? '' : 's'}</small>`));
  const free = g.opts.versus || g.opts.express || g.picksUsed === 0;
  p.append(el('p', 'sub', free ? 'It is yours at once, and unlocks upgrades of that colour.' : 'A guardian of that element walks your road. Kill it to gain the level.'));
  const grid = el('div', 'elgrid');
  const BEATS = { light: 'dark', dark: 'water', water: 'fire', fire: 'nature', nature: 'earth', earth: 'light' };
  for (const e of ELS) {
    const lv = g.elem[e], pending = g.creeps.some((c) => c.kind === 'guardian' && c.element === e);
    const b = el('button', 'card elcard', `<b style="color:${T.EL_COLOR[e]}">${T.EL_MARK[e]}</b><span>${T.EL_NAME[e]}</span><i>${pending ? 'guardian out' : lv >= 3 ? 'complete' : 'level ' + lv + ' → ' + (lv + 1)}</i><em>double vs ${T.EL_MARK[BEATS[e]]} ${T.EL_NAME[BEATS[e]]}</em>`);
    b.dataset.el = e;
    b.disabled = lv >= 3 || pending || g.picks <= 0;
    b.addEventListener('click', async () => {
      snd.unlock(); snd.play('tap'); closeModal();
      const r = await cmd({ c: 'pick', el: e });
      if (r.ok) toast(r.instant ? `${T.EL_NAME[e]} is yours` : `A ${T.EL_NAME[e]} guardian is coming`);
    });
    grid.append(b);
  }
  p.append(grid);
  const row = el('div', 'go'); row.append(btn(g.picks ? 'Later' : 'Close', closeModal)); p.append(row);
}

function overScreen() {
  state = 'over'; sel = null; $('#sheet').hidden = true;
  const r = m.over, p = openModal('over');
  p.append(el('h2', '', r.winner < 0 ? 'A draw!' : r.winner === seat ? 'You win!' : 'Your friend wins'));
  const why = { waves: 'More waves cleared.', kills: 'Same waves, more enemies beaten.', lives: 'Same waves and kills, more lives left.', even: 'Dead even.', lives0: r.winner === seat ? 'Their castle fell.' : 'Your castle fell.' };
  p.append(el('p', 'sub', why[r.why] || ''));
  p.append(el('div', 'score', [seat, 1 - seat].map((i) => { const g = m.p[i]; return `<div><b class="name" style="color:${COLORS[i]}">${i === seat ? 'You' : 'Friend'}</b>${m.opts.kind === 'versus' ? `Income ${T.fmt(m.income[i])}` : `Waves cleared ${g.completed}`}<br>Enemies beaten ${T.fmt(g.kills)}<br>Lives left ${g.lives}</div>`; }).join('')));
  const row = el('div', 'go');
  if (host) row.append(btn('Rematch', startMatch, 'big'), btn('Change the game', () => { m = null; state = 'host'; $('#hud').hidden = true; view.reset(); hostScreen(); room.send({ k: 'lobby', opts }); }));
  else p.append(el('p', 'sub', 'Your friend can start a rematch.'));
  row.append(btn('Leave', () => leaveToMenu()));
  p.append(row);
  snd.setMusic(null); snd.play(r.winner === seat ? 'win' : 'lose');
}

document.addEventListener('visibilitychange', () => { if (host && linked && room && state === 'play') room.send({ k: 'away', on: document.hidden }); });
function showNote() {
  const away = state === 'play' && (!linked || hostAway);
  if (!away) { note?.remove(); note = null; return; }
  if (!note) { note = el('div', 'away'); document.body.append(note); }
  note.innerHTML = linked ? 'Your friend is in another app. The game is paused until they are back.' : host ? `Your friend dropped. The game is paused until they are back.<br><small>Code ${code}</small>` : `Lost the connection. Getting you back in...<br><small>Code ${code}</small>`;
}

// ------------------------------------------------------------------ the game screen
function set(k, node, html) { if (node && sig[k] !== html) { sig[k] = html; node.innerHTML = html; } }
function buildHud() {
  const h = $('#hud');
  h.innerHTML = `
  <div id="top">
    <div class="stat gold"><i>Gold</i><b id="gold"></b><s id="sub"></s></div>
    <div class="stat lives"><i>Lives</i><b id="lives"></b></div>
    <div class="stat them"><i>Friend</i><b id="them"></b></div>
  </div>
  <div id="next"><div id="nextInfo"></div></div>
  <div id="bar"></div>`;
  const bar = $('#bar');
  const e = btn('', () => elementPicker()); e.id = 'bElems'; bar.append(e);
  const p = btn('', () => { peek = !peek; sel = null; sig = {}; }); p.id = 'bPeek'; bar.append(p);
  if (m.opts.kind === 'versus') {
    const s = el('div'); s.id = 'sendbar';
    const prev = btn('‹', () => { send = (send + LADDER.length - 1) % LADDER.length; }, 'icon'); prev.setAttribute('aria-label', 'Previous enemy');
    const go = btn('', () => cmd({ c: 'send', k: send })); go.id = 'bSend';
    const nxt = btn('›', () => { send = (send + 1) % LADDER.length; }, 'icon'); nxt.id = 'bNextFoe'; nxt.setAttribute('aria-label', 'Next enemy');
    s.append(prev, go, nxt); h.append(s);
  } else {
    const c = btn('Next wave', () => cmd({ c: 'call' })); c.id = 'bCall'; $('#next').append(c);
  }
}

function hud() {
  const g = mine(), them = m.p[1 - seat], vs = m.opts.kind === 'versus';
  set('gold', $('#gold'), T.fmt(g.gold));
  set('lives', $('#lives'), String(g.lives));
  snd.warn(g.phase, g.timer, g.lives, g.startLives);                       // build-time ticks and the low-lives heartbeat for this device's lane
  set('them', $('#them'), `${them.lives}<small>${vs ? 'lives' : 'wave ' + Math.max(1, them.wave)}</small>`);
  const it = g.interest;
  set('sub', $('#sub'), vs ? `+${T.fmt(m.income[seat])} in ${Math.ceil(m.payIn)}s` : g.completed >= 55 ? '' : it.leaked.length ? 'interest locked' : !it.on ? '2% interest' : `+${Math.floor(g.gold * 0.02)} in ${Math.ceil(it.t)}s`);
  if (vs) {
    set('info', $('#nextInfo'), peek ? '<b>Their lane</b>' : `Element pick in <b>${Math.ceil(m.pickIn)}s</b> <small>${sentAlive(m, seat)} of yours out, ${sentAlive(m, 1 - seat)} coming at you</small>`);
    const d = LADDER[send], s = m.shop[seat][send];
    const no = s.stock < 1 ? (s.t > 0 ? `ready in ${Math.ceil(s.t)}s` : 'none left') : g.gold < d.cost ? `need ${T.fmt(d.cost - g.gold)} more` : `${s.stock} ready`;
    set('send', $('#bSend'), `<span style="color:${T.EL_COLOR[d.armor]}">${T.EL_MARK[d.armor]}</span> Send ${d.name}<small>${T.fmt(d.cost)} gold, income +${d.income}, ${no}</small>`);
    $('#bSend').classList.toggle('no', s.stock < 1 || g.gold < d.cost);
  } else {
    const n = g.phase === 'break' ? g.wave + 1 : Math.max(1, g.wave), info = S.waveInfo(g, n), ab = info.ability ? T.ABILITY[info.ability] : null;
    set('info', $('#nextInfo'), `${peek ? '<b>Their lane</b> ' : ''}${n > g.last ? 'Boss ' + (n - g.last) : `Wave ${Math.min(g.last, n)}/${g.last}`} <span class="chip" style="color:${T.EL_COLOR[info.armor]}">${T.EL_MARK[info.armor]} ${T.EL_NAME[info.armor]}</span>${ab ? ` <span class="chip ab">${ab[0]}</span>` : ''} <small>${g.phase === 'break' ? `starts in ${Math.ceil(g.timer)}s` : g.phase === 'wave' ? 'under attack' : ''}</small>`);
    $('#bCall').hidden = g.phase !== 'break' || peek;
  }
  set('elems', $('#bElems'), ELS.map((e) => `<span class="pip${g.elem[e] ? '' : ' off'}" style="color:${T.EL_COLOR[e]}">${T.EL_MARK[e]}<b>${g.elem[e]}</b></span>`).join('') + (g.essence ? `<span class="pip ess">❖<b>${g.essence}</b></span>` : '') + (g.picks ? `<span class="badge">${g.picks}</span>` : ''));
  $('#bElems').classList.toggle('glow', g.picks > 0);
  set('peek', $('#bPeek'), peek ? 'My lane' : 'Their lane');
}

function closeSheet() { sel = null; $('#sheet').hidden = true; sig.sheet = null; }
const lack = (g, def) => !S.meets(g, def) ? 'needs ' + T.recipe(def) : g.essence < def.essence ? 'needs an essence' : g.gold < S.priceOf(g, def) ? 'need ' + T.fmt(S.priceOf(g, def) - g.gold) + ' more' : '';
function card(g, def, on, fn) {
  const why = lack(g, def);
  const b = el('button', 'card tower' + (why ? ' locked' : '') + (on ? ' on' : ''), `<img alt="" src="${view.portrait(def.id)}"><span>${T.towerName(def)}</span><i>${T.fmt(S.priceOf(g, def))} gold${def.essence ? ' + 1 essence' : ''}</i>${why ? `<em>${why}</em>` : ''}`);
  b.dataset.tower = def.id;
  b.addEventListener('click', (e) => { e.stopPropagation(); snd.unlock(); snd.play('move'); fn(); });
  return b;
}
function sheet() {
  const sh = $('#sheet');
  if (!sel || state !== 'play' || peek) { if (!sh.hidden) sh.hidden = true; return; }
  const g = mine(), t = towerAt(g, sel.cx, sel.cy);
  const s = JSON.stringify([sel, g.gold, g.essence, g.elem, t && [t.id, t.type, t.mode, t.busy > 0, t.kills]]);
  if (s === sig.sheet) return;
  sig.sheet = s;
  const keep = sh.querySelector('.cards'), scroll = keep ? keep.scrollLeft : 0;
  sh.hidden = false; sh.innerHTML = '';
  const [ox, oy] = cellCenter(g, sel.cx, sel.cy);
  sh.classList.toggle('up', !view.wide && view.screen(ox, oy)[1] > view.h * 0.52);
  const close = btn('✕', closeSheet, 'icon close'); close.setAttribute('aria-label', 'Close');
  sh.append(close);
  const cards = el('div', 'cards');
  if (t) {
    const def = S.TOWER[t.type];
    sh.append(el('h3', '', T.towerName(def) + (t.clone ? ' (copy)' : '')));
    sh.append(el('div', 'info', `<p>${T.specialText(def)}</p><p class="kills">${T.fmt(t.kills)} kills</p>`));
    if (t.busy > 0) sh.append(btn(t.prev ? 'Cancel upgrade' : 'Cancel building', () => cmd({ c: 'cancel', id: t.id }), 'wide'));
    else {
      for (const id of ups(g, t)) cards.append(card(g, S.TOWER[id], false, () => cmd({ c: 'upgrade', id: t.id, type: id }).then((r) => { if (r.ok) snd.play('build'); })));
      if (cards.children.length) sh.append(cards);
      const row = el('div', 'acts');
      row.append(btn(`Target: ${T.MODE_NAME[t.mode]}`, () => cmd({ c: 'mode', id: t.id, mode: S.TARGET_MODES[(S.TARGET_MODES.indexOf(t.mode) + 1) % 6] })));
      row.append(btn(`Sell +${T.fmt(S.sellValue(g, t))}`, async () => { if ((await cmd({ c: 'sell', id: t.id })).ok) { snd.play('sell'); closeSheet(); } }, 'sell'));
      sh.append(row);
    }
  } else {
    const list = choices(g), def = list.find((d) => d.id === sel.type) || null;
    sh.append(el('h3', '', def ? T.towerName(def) : 'Build here'));
    if (def) sh.append(el('div', 'info', `<p>${T.specialText(def)}</p>`));
    const build = async () => { const at = { ...sel }; if ((await cmd({ c: 'build', type: at.type, cx: at.cx, cy: at.cy })).ok) { snd.play('build'); closeSheet(); } };
    for (const d of list) cards.append(card(g, d, sel.type === d.id, () => { if (sel.type === d.id) return build(); sel.type = d.id; sig.sheet = null; }));
    sh.append(cards);
    if (def) { const b = btn(`Build for ${T.fmt(S.priceOf(g, def))}`, build, 'big wide'); b.id = 'bBuild'; b.disabled = !!lack(g, def); sh.append(b); }
  }
  const c2 = sh.querySelector('.cards'); if (c2) c2.scrollLeft = scroll;
}

$('#fx').addEventListener('pointerdown', (e) => {
  if (state !== 'play' || modal || peek || mine().phase === 'lost') return;
  snd.unlock();
  const p = view.pick(e.clientX, e.clientY);
  if (!p) return;
  const g = mine(), b = g.board, [wx, wy] = p;
  const [cx, cy] = b.kind === 'maze' ? [Math.round(wx / b.cell) - 1, Math.round(wy / b.cell) - 1] : [Math.floor(wx / b.tile), Math.floor(wy / b.tile)];
  let t = g.towers.find((q) => Math.abs(q.x - wx) <= 80 && Math.abs(q.y - wy) <= 80) || null;
  if (!t && (b.kind === 'maze' || S.canPlace(g, cx, cy))) {
    let bd = Infinity; // a tall model is tapped on its body
    const [ax, ay] = view.screen(0, 0), [bx, by] = view.screen(160, 0), lim = (Math.hypot(bx - ax, by - ay) * 0.55) ** 2;
    for (const q of g.towers) { const [sx, sy] = view.screen(q.x, q.y, 0.45), d = (sx - e.clientX) ** 2 + (sy - e.clientY) ** 2; if (d < bd && d < lim) { bd = d; t = q; } }
  }
  if (t) { sel = { cx: t.cx, cy: t.cy }; snd.play('move'); return; }
  const why = S.canPlace(g, cx, cy);
  if (!why || ['blocks', 'creep', 'sealed'].includes(why)) {
    const list = choices(g), prev = sel && sel.type;
    sel = { cx, cy, type: list.some((d) => d.id === prev) ? prev : list.length === 1 ? list[0].id : null };
    if (why) toast(WHY[why]);
    snd.play('move');
  } else {
    closeSheet();
    if (why === 'lane') toast(WHY.lane);
  }
});

function overlay(x, { ring, quad }) {
  const g = lane();
  if (g.board.kind === 'maze') {
    const key = shown + '|' + g.board.ver + '|' + m.id;
    if (key !== routeKey) { routeKey = key; route = mazeRoute(g.board); }
    x.beginPath();
    route.pts.forEach(([wx, wy], i) => { const [px, py] = view.screen(wx, wy); if (i) x.lineTo(px, py); else x.moveTo(px, py); });
    x.strokeStyle = 'rgba(150,100,45,.5)'; x.lineWidth = 7; x.lineJoin = 'round'; x.stroke();
    x.strokeStyle = 'rgba(255,233,168,.75)'; x.lineWidth = 1.3; x.setLineDash([5, 6]); x.stroke(); x.setLineDash([]);
    x.font = '700 10px Cinzel, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    g.board.points.forEach(([wx, wy], i) => {
      if (i === 0) return;
      const [px, py] = view.screen(wx, wy), r = 9;
      x.beginPath(); x.moveTo(px, py - r); x.lineTo(px + r, py); x.lineTo(px, py + r); x.lineTo(px - r, py); x.closePath();
      x.fillStyle = 'rgba(24,17,8,.88)'; x.fill(); x.strokeStyle = '#d9a93a'; x.lineWidth = 1.3; x.stroke();
      x.fillStyle = '#ffe9a8'; x.fillText(String(i), px, py + 1);
    });
  }
  if (sel && !peek) {
    const t = towerAt(g, sel.cx, sel.cy);
    const [wx, wy] = t ? [t.x, t.y] : cellCenter(g, sel.cx, sel.cy);
    const range = t ? S.rangeOf(g, t) : sel.type ? S.TOWER[sel.type].range : null;
    quad(wx, wy, 80, '#ffe9a8', 'rgba(255,233,168,.22)');
    if (range) ring(wx, wy, range + S.TOWER_RADIUS, 'rgba(255,233,168,.95)', 'rgba(255,233,168,.10)', 2, [7, 5]);
  }
}

function drain() {
  m.p.forEach((g, i) => {
    const evs = g.events; g.events = [];
    if (host && linked) outbox[i].push(...evs.filter((e) => e.e !== 'hit'));
    const visible = g === lane();
    for (const ev of evs) {
      if (visible) view.event(ev, g);
      if (i !== seat) continue;
      switch (ev.e) {
        case 'shot': snd.play(S.TOWER[S.towerById(g, ev.src)?.type]?.splash ? 'cannon' : 'bow'); break;
        case 'splash': snd.play('boom'); break;
        case 'die': if (ev.gold) snd.play('coin'); break;
        case 'leak': snd.leak(ev); if (ev.owner !== undefined) toast('An enemy got through and stole a life'); break;
        case 'stole': toast(ev.n === 1 ? 'You stole a life!' : `You stole ${ev.n} lives!`); snd.play('coin'); break;
        case 'wave': snd.play('wave'); snd.setMusic('musicBattle'); break;
        case 'break': snd.setMusic('musicBuild'); break;
        case 'pick': toast('New element pick'); break;
        case 'element': toast(`${T.EL_NAME[ev.el]} level ${ev.level}`); break;
        case 'lost': closeSheet(); if (!m.over) toast('Your castle has fallen'); break;
      }
    }
  });
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (m && (state === 'play' || state === 'over')) {
    if (state === 'play') {
      if (host) {
        if (linked && !m.over) {
          acc += dt;
          let n = 0;
          while (acc >= S.DT && n++ < 6) { stepMatch(m); acc -= S.DT; }
          if (n >= 6) acc = 0;
        }
      } else if (linked && !m.over) ease(m, dt);
      drain();
      if (host && linked && now - sentAt > 100) { sentAt = now; room.send(snapshot()); }
      if (m.over) { if (host && linked) room.send(snapshot()); overScreen(); }
    }
    const want = peek ? 1 - seat : seat;
    if (want !== shown) { shown = want; view.reset(); view.setBoard(m.p[shown].board); routeKey = ''; }
    const g = lane();
    if (state === 'play') { hud(); sheet(); }
    view.sync(g, dt, 1);
    view.draw(g, { overlay });
  } else view.draw(null, {});
  // a guest whose link does not come back by itself starts over with the same code, and gets their lane back
  if (!host && state === 'play' && !linked && lostAt && now - lostAt > 15000 && !document.hidden) { lostAt = 0; location.reload(); }
}

function layout() {
  const w = innerWidth, h = innerHeight, wide = w > h * 1.05;
  document.body.classList.toggle('wide', wide);
  view.resize(w, h, wide ? { top: 62, bottom: state === 'play' && m?.opts.kind === 'versus' ? 112 : 56, left: 8, right: 8 } : { top: 126, bottom: state === 'play' && m?.opts.kind === 'versus' ? 118 : 62, left: 4, right: 4 });
}
addEventListener('resize', layout);
addEventListener('pagehide', () => room?.leave());

view.load((p) => { $('#loadbar').style.width = Math.round(p * 100) + '%'; }).then(() => {
  $('#loading').remove();
  view.setBoard(S.newGame().board);
  layout();
  const c = readCode(location.hash.slice(1));
  if (c) joinGame(c); else menu();
  requestAnimationFrame(frame);
  window.__mp = { get m() { return m; }, get state() { return state; }, get linked() { return linked; }, get code() { return code; }, get seat() { return seat; }, get peek() { return peek; }, view, opts, cmd };
}).catch((e) => { $('#loading p').textContent = 'Could not load the game: ' + e.message; console.error(e); });
