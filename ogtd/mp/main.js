// Two players on one big screen, each with their phone as their controller. The big screen runs the match.
import { newMatch, stepMatch, matchCommand } from '../rules/match.js';
import { DT, DIFF } from '../rules/sim.js';
import * as T from '../app/text.js';
import * as snd from '../app/sound.js';
import { Pilot, BTN, COLORS } from './pilot.js';
import { Stage } from './stage.js';
import { openPhones, JOIN_PAGE, JOIN_PAGE_SHORT } from './phones.js';

const $ = (s) => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
function btn(label, fn, cls = '') {
  const b = el('button', 'btn ' + cls, label);
  b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); snd.unlock(); snd.play('tap'); fn(); });
  return b;
}
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
}

const KINDS = [['race', 'Race: same waves'], ['versus', 'Versus: send enemies']];
const COMMON = { b0: 'Build / Upgrade', b1: 'Next choice', b2: 'Elements', b3: 'Sell', b4: 'Aim at', b8: 'Change view', b9: 'Start / Pause' };
const LABELS = { race: { ...COMMON, b5: 'Next wave' }, versus: { ...COMMON, b6: 'Choose enemy', b7: 'Send enemy' } };
const RULES = {
  race: 'You both get the same waves. The first to clear a wave starts the clock on the next one for both. Last castle standing wins.',
  versus: 'No waves: you send the enemies. <b>LT</b> chooses one, <b>RT</b> sends it at the other castle, and every one you send raises your income for good. Each enemy that gets through steals a life. Build your towers as a maze.',
};
let labelled = 'race';
const opts = { kind: 'race', mode: 'classic', diff: 'normal', express: false };
const pilots = [new Pilot(0), new Pilot(1)];
let m = null, state = 'lobby', paused = false, phones = null, phonesError = '', modal = null, bar = null;
let acc = 0, last = performance.now();

const stage = new Stage($('#stage'), pilots, {
  note: (p) => {
    const x = stage.panes[p];
    const gone = state === 'play' && phones && !phones.connected(p);
    if (x.sig.drop !== gone) {
      x.sig.drop = gone; x.noteEl.innerHTML = '';
      if (gone) {
        x.noteEl.append(el('span', '', `Player ${p + 1}'s phone dropped. Unlock it, or scan again (code ${phones.code}).`));
        const c = el('canvas'); phones.drawQR(c, 4); x.noteEl.append(c);
      }
    }
    return null;
  },
});

function openModal(kind) {
  closeModal();
  const wrap = el('div', 'modal ' + kind), p = el('div', 'panel');
  wrap.append(p); document.body.append(wrap);
  modal = { kind, wrap, panel: p };
  return p;
}
function closeModal() { if (modal) { modal.wrap.remove(); modal = null; } }

function choiceRow(box, name, items, key) {
  const row = el('div', 'row');
  row.append(el('label', '', name));
  const wrap = el('div', 'choices');
  for (const [v, label] of items) {
    const b = btn(label, () => { opts[key] = v; for (const x of wrap.children) x.classList.toggle('on', x.dataset.v === String(opts[key])); lobbyChanged(); }, 'small');
    b.dataset.v = String(v); b.classList.toggle('on', String(opts[key]) === String(v));
    wrap.append(b);
  }
  row.append(wrap); box.append(row);
}
function lobbyChanged() {
  if (phones && labelled !== opts.kind) { labelled = opts.kind; phones.pads.layout('pad', LABELS[opts.kind]); }
  if (state === 'lobby') lobby();
}

function lobby() {
  state = 'lobby'; m = null; stage.m = null; paused = false; snd.warn('break', 99, 1, 1);      // the heartbeat ends with the match
  bar.hidden = true;
  $('#stage').style.filter = 'brightness(.55)';
  snd.setMusic('musicBuild');
  const p = openModal('lobby');
  p.append(el('h1', 'logo', '<span>OG</span> Tower Defense: 2 players'));
  if (matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 600) {
    p.append(el('p', 'sub', 'This is the big-screen game: open it on a laptop or TV and both phones join it.'));
    const on = el('a', 'btn big', 'Just two phones? Play online'); on.href = 'online.html'; p.append(on);
  }
  const cols = el('div', 'cols');
  const left = el('div', 'col qrbox');
  if (phones) {
    const c = el('canvas'); phones.drawQR(c, 8); left.append(c);
    left.append(el('div', 'code', phones.code));
    left.append(el('p', '', `Each player points their phone's camera at the square.<br>No camera? Open <a href="${JOIN_PAGE}" target="_blank" rel="noopener">${JOIN_PAGE_SHORT}</a> and type the code.`));
  } else left.append(el('p', '', phonesError || 'Getting a code for your phones...'));
  const right = el('div', 'col');
  const seats = el('div', 'seats');
  for (const i of [0, 1]) {
    const s = el('div', 'seat', `<b>Player ${i + 1}</b><span></span>`);
    s.style.setProperty('--me', COLORS[i]); s.dataset.p = i; seats.append(s);
  }
  right.append(seats);
  const box = el('div', 'opts');
  choiceRow(box, 'Game', KINDS, 'kind');
  if (opts.kind === 'race') {
    choiceRow(box, 'Field', [['classic', 'Road'], ['maze', 'Maze']], 'mode');
    choiceRow(box, 'Difficulty', Object.entries(DIFF).map(([k, d]) => [k, d.name]), 'diff');
    choiceRow(box, 'Length', [[false, '55 waves'], [true, '30 waves']], 'express');
  }
  box.append(el('p', 'sub', RULES[opts.kind]));
  right.append(box);
  const go = el('div', 'go');
  const b = btn('Start', start, 'big'); b.id = 'bStart'; go.append(b);
  if (phones) go.append(btn('Swap players', () => phones.swap()));
  const far = el('a', 'btn', 'Friend far away? Play online'); far.href = 'online.html'; go.append(far);
  const co = el('a', 'btn', 'Co-op for up to 4'); co.href = 'coop.html'; go.append(co);
  const back = el('a', 'btn', 'Play alone'); back.href = './'; go.append(back);
  right.append(go);
  cols.append(left, right); p.append(cols);
  lobbyTick();
}
function lobbyTick() {
  if (!modal || modal.kind !== 'lobby') return;
  let n = 0;
  for (const s of modal.panel.querySelectorAll('.seat')) {
    const on = !!phones && phones.connected(+s.dataset.p); n += on;
    s.classList.toggle('in', on);
    const txt = on ? 'phone is in' : 'waiting for a phone';
    if (s.lastElementChild.textContent !== txt) s.lastElementChild.textContent = txt;
  }
  const b = $('#bStart'); b.disabled = n < 2;
}

function start() {
  if (!phones || !phones.connected(0) || !phones.connected(1)) return toast('Both phones need to be in first');
  closeModal();
  m = newMatch({ ...opts, seed: (Math.random() * 1e9) | 0 });
  for (const q of pilots) q.reset(m.p[q.seat]);
  stage.setMatch(m);
  state = 'play'; paused = false; acc = 0;
  bar.hidden = false;
  $('#stage').style.filter = '';
}

function pause(on) {
  if (state !== 'play') return;
  paused = on;
  if (on) snd.warn('break', 99, 1, 1);                                   // a pause is silent: no ticks, no heartbeat
  if (!on) return closeModal();
  const p = openModal('pause');
  p.append(el('h2', '', 'Paused'));
  p.append(el('p', 'sub', 'Press Start / Pause on either phone to go on.'));
  p.append(el('p', 'sub', 'Move your square with the stick. <b>A</b> builds or upgrades, <b>B</b> changes what, <b>X</b> picks elements, <b>Y</b> sells.<br>' + RULES[m.opts.kind]));
  const row = el('div', 'go col');
  row.append(btn('Go on', () => pause(false), 'big'));
  row.append(btn('Phones are the wrong way round: swap', () => { phones.swap(); toast('Swapped'); }));
  row.append(btn(snd.muted ? 'Sound: off' : 'Sound: on', () => { snd.toggleMute(); pause(true); }));
  row.append(btn('End this game', () => { closeModal(); lobby(); }));
  p.append(row);
}

function over() {
  state = 'over';
  const r = m.over, p = openModal('over');
  p.append(el('h2', '', r.winner < 0 ? 'A draw!' : `Player ${r.winner + 1} wins!`));
  const why = { waves: 'More waves cleared.', kills: 'Same waves, more enemies beaten.', lives: 'Same waves and kills, more lives left.', even: 'Dead even.', lives0: 'The other castle fell.' };
  p.append(el('p', 'sub', why[r.why] || ''));
  p.append(el('div', 'score', m.p.map((g, i) => `<div><b class="name" style="color:${COLORS[i]}">Player ${i + 1}</b>${m.opts.kind === 'versus' ? `Income ${T.fmt(m.income[i])}` : `Waves cleared ${g.completed}`}<br>Enemies beaten ${T.fmt(g.kills)}<br>Lives left ${g.lives}</div>`).join('')));
  p.append(el('p', 'sub', 'Press Start / Pause on a phone for a rematch.'));
  const row = el('div', 'go');
  row.append(btn('Rematch', start, 'big'));
  row.append(btn('Back to the start', lobby));
  p.append(row);
  snd.setMusic(null); snd.play('win');
  modal.at = performance.now();
}

const cmdFor = (p) => async (c) => (m && state === 'play' ? matchCommand(m, p, c) : null);
function input(now) {
  if (!phones) return;
  for (const [p, b] of phones.poll()) {
    if (state === 'lobby') { if (b === BTN.START) start(); continue; }
    if (state === 'over') { if (b === BTN.START && modal && now - modal.at > 2500) start(); continue; }
    if (b === BTN.START) { pause(!paused); continue; }
    if (b === BTN.BACK) { stage.cycle(); continue; }
    if (paused) continue;
    pilots[p].press(b, m.p[p], cmdFor(p), now);
  }
  if (state === 'play' && !paused) for (const q of pilots) {
    const [ax, ay] = phones.axes(q.seat);
    q.stick(m.p[q.seat], ax, ay, now, stage.panes[q.seat].view.wide);
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  input(now);
  if (state === 'play' && !paused) {
    acc += dt;
    let n = 0;
    while (acc >= DT && n++ < 6) { stepMatch(m); acc -= DT; }
    if (n >= 6) acc = 0;
    stage.drain();
    if (m.over) over();
  }
  if (state === 'lobby') lobbyTick();
  stage.frame(paused ? 0 : dt, state === 'play' && !paused);
}

document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play' && !paused) pause(true); });
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if ((k === 'escape' || k === ' ') && state === 'play') { e.preventDefault(); pause(!paused); }
  else if (k === 'v' && state !== 'lobby') stage.cycle();
});

bar = el('div', 'tvbar'); bar.hidden = true;
bar.append(btn('View', () => stage.cycle()), btn('Pause', () => pause(!paused)));
document.body.append(bar);

stage.load((p) => { $('#loadbar').style.width = Math.round(p * 100) + '%'; }).then(async () => {
  $('#loading').remove();
  lobby();
  requestAnimationFrame(frame);
  window.__mp = { get m() { return m; }, get state() { return state; }, get paused() { return paused; }, get phones() { return phones; }, pilots, stage, opts, start, lobby, pause };
  try {
    phones = await openPhones(LABELS[opts.kind]); labelled = opts.kind;
    addEventListener('pagehide', () => phones.pads.close());
  } catch (e) {
    console.warn('PhonePad relay:', e.message);
    phonesError = 'Phone controllers are offline right now. Check the internet on this screen and reload.';
  }
  if (state === 'lobby') lobby();
}).catch((e) => { $('#loading p').textContent = 'Could not load the game: ' + e.message; console.error(e); });
