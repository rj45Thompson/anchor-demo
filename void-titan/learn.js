// Learn the game: the first-fight tutorial, the first shield-bearer hint, the move list in the pause menu and the training room.
// Everything here READS the sim (attackData, RANGED, ROSTER, the snapshot) and draws on the page; nothing here changes a sim rule.
// The training room is the normal fight with a passive dummy: main.js starts it, trainStep() keeps the dummy still after every sim step.
import {ic} from './icons.js';
import {ROSTER, attackData, RANGED, ACTION_SPEED, STRINGS, STR_KEYS, STR_WIN, STR_DIR} from './sim.js';
import {save} from './save.js';
import {lowHpLevel} from './heartbeat.js';
import {PAD_HELP} from './pad.js';

// tutorial-yields-danger: while a hero of yours is down or under LOW_HP the tutorial card is hidden and its clock stops, so no step passes unseen
export const tutorDanger = (snap, mine) => lowHpLevel(snap, mine) > 0 || snap.h.some((h) => mine.includes(h.id) && h.down);

export const LEARN_KEY = 'brp-learn';   // the OLD localStorage key (save.js migrates it into save.learn): {tut:1} once the tutorial was shown, {mob:1} once the shield hint was shown
const F = (s) => Math.round(s * 60);   // the sim runs at 60 steps a second: seconds -> frames
// UC-SBF26 3d: every attack but the light runs on the sim's action clock (ACTION_SPEED of real time), so its real frames are its act seconds / ACTION_SPEED
const realS = (s, w, pace = ACTION_SPEED) => w === 0 ? s : s / pace;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

// what each player presses; slot 0 is the keyboard's left hand, slot 1 the second couch player (main.js KEYS0 / KEYS1, pollPads, buildControls)
export const LABELS = [
  {move: 'A / D', jump: 'W / Space', drop: 'S', a: 'F', m: 'R', hv: 'E', s: ['G', 'H', 'J'], pad: {move: 'stick', jump: 'A', drop: 'stick down', a: 'X', m: 'LB', hv: 'LT', s: ['Y', 'B', 'RB']}},
  {move: '← / →', jump: '↑', drop: '↓', a: '/', m: '[', hv: ']', s: ['.', ';', "'"], pad: {move: 'stick', jump: 'A', drop: 'stick down', a: 'X', m: 'LB', hv: 'LT', s: ['Y', 'B', 'RB']}},
];
const TOUCH = {move: 'the left stick', jump: 'push the stick up', drop: 'pull the stick down', a: 'LIGHT', m: 'MED', hv: 'HVY'};

// ---------------------------------------------------------------- the Settings controls help (aaa-controls-help-stale)
// built from LABELS and TOUCH, the same names the move list shows; controls.test.mjs holds it to main.js KEYS0. Each group stays on one line.
const ITEM_KEYS = ['K', 'L', 'I', 'O'], TEAM_KEY = 'T';
const kbd = (s) => s.split(' / ').map((k) => `<kbd>${esc(k)}</kbd>`).join(' ');
const group = (keys, what) => `<span style="display:inline-block;white-space:nowrap;margin:0 4px">${keys} ${what}</span>`;
export function controlsHtml({touch = false, padIn = false, players = 1} = {}) {
  const L = LABELS[0], P = L.pad;
  const keys = (n) => { const l = LABELS[n]; return [
    group(kbd(l.move), 'move'), group(kbd(l.jump), 'jump'), group(kbd(l.drop), 'drop'),
    group(kbd(l.a), 'light'), group(kbd(l.m), 'medium'), group(kbd(l.hv), 'heavy'),
    group(l.s.map((k) => `<kbd>${esc(k)}</kbd>`).join(''), 'specials'),
  ]; };
  const first = touch
    ? '<b>Touch</b> ' + [group(TOUCH.move, 'walks, up jumps, down drops'), group(`${TOUCH.a} ${TOUCH.m} ${TOUCH.hv}`, 'attack'), group('round buttons', 'are specials'),
      group('tap', 'an item or TEAM SURGE to use it')].join(' ')
    : '<b>Keyboard</b> ' + [...keys(0), group(ITEM_KEYS.map((k) => `<kbd>${k}</kbd>`).join(''), 'items'),
      group(`<kbd>${TEAM_KEY}</kbd>`, 'team surge (full meter)'), group('<kbd>Esc</kbd> <kbd>P</kbd>', 'menu')].join(' ')
      + (players > 1 ? '<br><b>Player 2</b> ' + keys(1).join(' ') : '');
  const pad = [group(P.move, 'move'), group(kbd(P.jump), 'jump'), group(P.drop, 'drop'), group(kbd(P.a), 'light'), group(kbd(P.m), 'medium'), group(kbd(P.hv), 'heavy'),
    group(P.s.map((k) => kbd(k)).join(''), 'specials'), group(`${kbd(PAD_HELP.itemMod)} + ${PAD_HELP.items.map(kbd).join('')}`, 'items'),   // pad-items-surge
    group(kbd(PAD_HELP.surge), 'team surge (full meter)'), group(kbd('Start'), 'menu')].join(' ');
  // a phone has no room for a pad it does not have: the panel's BACK button must stay on an 800x400 screen
  return touch && !padIn ? first : first + '<br><b>Gamepad' + (padIn ? '' : ' (when plugged in)') + '</b> ' + pad;
}

// ---------------------------------------------------------------- frame data and the move list (pure)
// startup = frames before the hit can land, active = frames it can hit, recovery = frames after it. Melee rows come from attackData
// (the numbers the sim uses); ranged heroes fire on the press (RANGED in sim.js), so they have no startup and no swing window.
export function frameRows(r) {
  const names = [['LIGHT', 0, false], ['LIGHT 2', 0, true], ['MEDIUM', 1, false], ['HEAVY', 2, false]];
  if (r.melee) return names.map(([n, w, alt]) => {
    const d = attackData(r, w, alt), s = F(realS(d.a0, w)), e = F(realS(d.a1, w)), t = F(realS(d.dur, w));
    return {n, w, alt, startup: s, active: e - s, recovery: t - e, total: t, dmg: d.dmg, ranged: false};
  });
  return names.filter(([, , alt]) => !alt).map(([n, w]) => ({n, w, alt: false, startup: 0, active: 0, recovery: F(realS(RANGED.dur[w], w)), total: F(realS(RANGED.dur[w], w)), dmg: RANGED.dmg[w], ranged: true}));
}
const fdText = (x) => x.ranged ? `fires at once, ${x.recovery} frames to recover` : `${x.startup} / ${x.active} / ${x.recovery}`;
const btn = (slot, k, i) => { const L = LABELS[slot], P = L.pad; return k === 's' ? `${L.s[i]} · pad ${P.s[i]}` : `${L[k]} · pad ${P[k]} · touch ${TOUCH[k]}`; };

// rj-chain-4 (RJ 12-16): the hero's four input strings and the direction variants, named, with the presses. Two columns, so a phone can read it.
export function stringsHtml(r, slot = 0) {
  const s = STRINGS[r.n], L = LABELS[slot] || LABELS[0], P = L.pad;
  if (!s) throw new Error('move list: no strings for ' + r.n);
  const does = {LLL: 'the finisher: more damage, a short stagger', LLH: 'the launcher: minions fly up for a teammate to juggle, you hop after them',
    LHL: 'the turn: breaks a minion’s guard, a longer stagger', HHH: 'the ender: the most damage, breaks a guard'};
  const rows = Object.entries(STR_KEYS).map(([k, id]) => `<tr><th>${esc(s[id])}</th><td><b class="mlin">${[...k].map((c) => c === 'L' ? 'LIGHT' : 'HEAVY').join(' › ')}</b> ${does[k]}</td></tr>`).join('');
  return `<table class="ml mls"><caption>STRINGS <small>each press must land, the next one inside ${STR_WIN} s</small></caption><tbody>${rows}`
    + `<tr><th>ON THE LAST PRESS</th><td>hold forward: ${STR_DIR.f.n}, closes the gap · hold back: ${STR_DIR.b.n}, hits and backs off · hold up: ${STR_DIR.u.n}, rises into what is above</td></tr>`
    + `<tr><th>BUTTONS</th><td>light: ${esc(L.a)} · pad ${esc(P.a)} · touch ${esc(TOUCH.a)}<br>heavy: ${esc(L.hv)} · pad ${esc(P.hv)} · touch ${esc(TOUCH.hv)}</td></tr></tbody></table>`;
}

// the pause menu's move list for one hero: every verb, its button on keyboard, pad and touch, its frames and damage
export function moveListHtml(ch, slot = 0) {
  const r = ROSTER[ch], L = LABELS[slot] || LABELS[0], rows = frameRows(r);
  const basic = rows.map((x) => {
    const k = x.w === 0 ? 'a' : x.w === 1 ? 'm' : 'hv';
    return `<tr><th>${x.n}</th><td>${x.alt ? 'second light of a chain' : esc(btn(slot, k))}</td><td>${fdText(x)}</td><td>${x.dmg}</td></tr>`;
  }).join('');
  const sp = r.ab.map((a, i) => `<tr><th>${ic(a.ic)} ${esc(a.n)}</th><td>${esc(btn(slot, 's', i))}</td><td>${a.cd} s</td><td>${esc(a.d)}</td></tr>`).join('');
  return `<div class="mlh" style="--c:${r.col}"><b>${ic(r.ic)} ${esc(r.n)}</b><span>${esc(r.role)} · ${r.melee ? 'melee' : 'ranged'}</span></div>`
    + `<div class="mlt">${esc(r.tip)}</div>`
    + stringsHtml(r, slot)
    + `<table class="ml"><caption>ATTACKS <small>${r.melee ? 'frames: startup / active / recovery' : ''}</small></caption><thead><tr><th></th><th>button</th><th>${r.melee ? 'frames' : 'speed'}</th><th>damage</th></tr></thead><tbody>${basic}</tbody></table>`
    + `<table class="ml"><caption>SPECIALS</caption><thead><tr><th></th><th>button</th><th>cooldown</th><th>does</th></tr></thead><tbody>${sp}</tbody></table>`
    + `<table class="ml"><caption>MOVEMENT AND TEAMWORK</caption><tbody>`
    + `<tr><th>COMBO</th><td colspan="3">light, then medium, then heavy: press the heavier button right after a hit lands (it is remembered for 0.35 s)</td></tr>`
    + `<tr><th>MOVE</th><td colspan="3">${esc(L.move)} · pad stick · touch left stick</td></tr>`
    + `<tr><th>JUMP</th><td colspan="3">${esc(L.jump)}, and again in the air for the double jump</td></tr>`
    + `<tr><th>DROP</th><td colspan="3">${esc(L.drop)} drops you through a platform</td></tr>`
    // movelist-items-surge: the pad names come from pad.js, the same ones the Settings help prints
    + `<tr><th>ITEMS</th><td colspan="3">bought items: ${slot ? 'Num 4 to Num 7' : 'K L I O'} · pad hold ${PAD_HELP.itemMod} + ${PAD_HELP.items.join(' ')} · touch tap the item</td></tr>`
    + `<tr><th>TEAM SURGE</th><td colspan="3">when the team meter is full: ${slot ? 'Num .' : 'T'} · pad ${PAD_HELP.surge} · touch tap TEAM SURGE</td></tr>`
    + `<tr><th>REVIVE</th><td colspan="3">stand next to a downed friend and hold still: the ring fills and they get back up</td></tr>`
    + `</tbody></table>`;
}

// ---------------------------------------------------------------- the tutorial (pure state machine; the glue below feeds it)
export const TUT_STEPS = [
  {id: 'move', head: 'MOVE', sub: (c) => `Walk with ${c('move')}`, test: (c) => !!(c.held.l || c.held.r)},
  {id: 'jump', head: 'JUMP', sub: (c) => `Jump: ${c('jump')}. Again in the air: a double jump`, test: (c, b) => c.pc.u > b.pc.u},
  {id: 'drop', head: 'DROP', sub: (c) => `Drop through a platform: ${c('drop')}`, test: (c, b) => c.pc.d > b.pc.d},
  {id: 'hit', head: 'HIT THE BOSS', sub: (c) => `${c('a')} light, ${c('m')} medium, ${c('hv')} heavy. Chain light, medium, heavy for a combo`, test: (c, b) => c.pc.a + c.pc.m + c.pc.hv > b.pc.a + b.pc.m + b.pc.hv},
  {id: 'special', head: 'USE A SPECIAL', sub: (c) => `${c('s0')}, ${c('s1')} or ${c('s2')}: your three special moves`, test: (c, b) => c.pc.s0 + c.pc.s1 + c.pc.s2 > b.pc.s0 + b.pc.s1 + b.pc.s2},
  {id: 'revive', head: 'REVIVE A FRIEND', sub: () => 'When a friend is down, stand next to them: the ring fills and they get back up', test: (c, b, t) => c.revives > b.revives || t > 9},
];
// tick(dt, {held:{l,r}, pc:{u,d,a,m,hv,s0,s1,s2}, revives}) -> null when finished, else {step, ok}; ok = the step is done and shows its check mark
export function createTutorial() {
  let i = 0, flash = 0, t = 0, base = null, done = false;
  return {
    get index() { return i; }, get done() { return done; },
    tick(dt, c) {
      if (done) return null;
      if (flash > 0) { flash -= dt; if (flash <= 0) { i++; base = {pc: {...c.pc}, revives: c.revives}; t = 0; if (i >= TUT_STEPS.length) { done = true; return null; } } return {step: Math.min(i, TUT_STEPS.length - 1), ok: flash > 0}; }
      if (!base) base = {pc: {...c.pc}, revives: c.revives};
      t += dt;
      if (TUT_STEPS[i].test(c, base, t)) flash = .7;
      return {step: i, ok: flash > 0};
    },
  };
}
export function readLearn(raw) { return raw ? JSON.parse(raw) : {}; }   // a broken value throws: the caller shows it, never resets it silently
// aaa-tutorial-first-fight: in a local first fight the boss and the CPU specials wait while MOVE and JUMP are learned, LESSON_MAX seconds at most
export const LESSON_STEPS = 2, LESSON_MAX = 20;
// pt-first-boss-phone: no damage until MOVE and JUMP are done, however long that takes (lessonOn's cap only lets the attacks start)
export const safeOn = (role, tut) => role === 'local' && !!tut && tut.index < LESSON_STEPS;
export const lessonOn = (role, tut, t) => role === 'local' && !!tut && tut.index < LESSON_STEPS && t < LESSON_MAX;

export const MOB_HINT = 'Break the guard with light hits';
// mobhint-probe-flake: wait until the bearer has landed (mb row: id,kind,x,y,face,hp,guard)
export const hintBearer = (mb) => { const up = (mb || []).filter((x) => x[1] === 'shield' && x[6] > 0); return {any: up.length > 0, at: up.find((x) => x[3] <= 0) || null}; };

// ---------------------------------------------------------------- the glue: DOM, storage, the training room
export function createLearn({app, slots, view, $, coarse}) {
  const store = () => save.data.learn;   // the tutorial flags live in the save (save.js); a failed write is shown by its error banner
  const mark = (k) => { save.data.learn = {...save.data.learn, [k]: 1}; save.save('tutorial'); };
  const mk = (tag, id, html) => { const e = document.createElement(tag); e.id = id; e.hidden = true; e.innerHTML = html || ''; document.body.appendChild(e); return e; };
  const tutor = mk('div', 'tutor', '<small id="tuN"></small><b id="tuH"></b><span id="tuS"></span><button id="tuSkip" type="button">SKIP</button>');
  const mobEl = mk('div', 'mobhint', MOB_HINT), markEl = mk('div', 'mobmark', '');
  const trainEl = mk('div', 'train', '');
  // RJ 12-26: the frame-data table lay over the hero. On a touch screen it starts closed: one small line (LAST HIT, COMBO) top middle and a DATA button; opened it stands on the side away from the hero. On a desk screen it stays open, also on the far side.
  const trBtn = mk('button', 'trainBtn', 'DATA'); trBtn.type = 'button'; trBtn.hidden = true;
  let trOpen = null, side = 0;
  trBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); trOpen = !(trOpen ?? document.body.classList.contains('desk')); });
  const label = (slot) => (k) => {
    const L = LABELS[slot];
    if (coarse) return k.startsWith('s') ? (ROSTER[app.local[slot] ? app.local[slot].ch : 0].ab[+k[1]].n) : TOUCH[k];
    return k.startsWith('s') ? L.s[+k[1]] : L[k];
  };

  // --- tutorial and shield hint: one fight at a time, shown once per profile
  // aaa-center-stack: the tutorial's lane is the left column under the party cards (same left edge and width), so it never sits on the boss bar, a banner or the boss
  const placeTutor = () => { const p = $('#party').getBoundingClientRect(); tutor.style.left = p.left + 'px'; tutor.style.width = p.width + 'px'; tutor.style.top = (p.bottom + 6) + 'px'; };
  // guard-hint-over-heroes: the words sit in that same left column (under the tutorial card while it is up), never over the fight; only the small arrow goes to the shield-bearer
  const placeHint = () => { const p = $('#party').getBoundingClientRect(), under = tutor.hidden ? p : tutor.getBoundingClientRect(); mobEl.style.left = p.left + 'px'; mobEl.style.width = p.width + 'px'; mobEl.style.top = (under.bottom + 6) + 'px'; };
  const hideHint = () => { mobEl.hidden = true; markEl.hidden = true; };
  let cur = null, prevDown = {}, mobT = 0, mobKey = null;
  const endFight = () => { if (cur && cur.started && cur.tut) mark('tut'); if (app.S) app.S.lesson = app.S.safe = app.S.rookie = false; cur = null; prevDown = {}; };   // leaving or finishing a fight with the prompts up counts as having seen them
  tutor.querySelector('#tuSkip').addEventListener('click', () => { mark('tut'); if (cur) cur.tut = null; tutor.hidden = true; });
  function teach(dt, snap) {
    const key = app.S || app.link, play = !!snap && snap.ph === 'play' && (app.role === 'local' || app.role === 'guest') && !app.training;
    if (cur && cur.key !== key) endFight();
    if (!play) { if (cur && cur.started) endFight(); tutor.hidden = true; hideHint(); return; }
    if (!cur) cur = {key, tut: store().tut ? null : createTutorial(), started: false, revives: 0, lessonT: 0, rookie: !store().tut};
    for (const h of snap.h) { if (prevDown[h.id] && !h.down) cur.revives++; prevDown[h.id] = !!h.down; }
    // the dark intro film runs first; prompts start once the boss is up
    if (cur.tut && snap.b.state !== 'intro' && !app.menuOpen) {
      const danger = tutorDanger(snap, app.myIds);   // tutorial-yields-danger: a step's action still counts under the hidden card
      if (!danger) cur.started = true;
      const sl = slots[0], r = cur.tut.tick(danger ? 0 : dt, {held: sl.held, pc: sl.pc, revives: cur.revives});
      if (!r) { mark('tut'); cur.tut = null; tutor.hidden = true; }
      else if (danger) tutor.hidden = true;
      else {
        const s = TUT_STEPS[r.step];
        tutor.hidden = false; tutor.classList.toggle('ok', r.ok); placeTutor();
        $('#tuN').textContent = `TUTORIAL ${r.step + 1}/${TUT_STEPS.length}`; $('#tuH').textContent = (r.ok ? '✓ ' : '') + s.head; $('#tuS').textContent = s.sub(label(0));
      }
    } else tutor.hidden = true;
    if (snap.b.state !== 'intro' && !app.menuOpen && !app.paused) cur.lessonT += dt;   // the cap counts fight time only
    if (app.role === 'local' && app.S) { app.S.lesson = lessonOn(app.role, cur.tut, cur.lessonT); app.S.safe = safeOn(app.role, cur.tut); app.S.rookie = cur.rookie; }
    // first shield-bearer of the profile: a one-line hint over it while its guard is up
    if (!store().mob) {
      const {any, at: m} = hintBearer(snap.mb);
      if (m && !app.menuOpen) {
        mobKey = m[0]; mobT += dt; mobEl.hidden = false; markEl.hidden = false; placeHint();
        const tip = view.guardScreen(m[0]);   // guard-arrow-on-pips: above the pips; no pips drawn yet = no arrow yet
        markEl.hidden = !tip;
        if (tip) markEl.style.transform = `translate(${tip[0]}px,${tip[1] - 3}px) translate(-50%,-100%)`;
        if (mobT > 6) { mark('mob'); hideHint(); }
      } else if (mobKey != null && !any) { mark('mob'); mobKey = null; hideHint(); }   // the guard broke or the shield-bearer fell: it has been shown
      else hideHint();
    } else hideHint();
  }

  // --- training room: a passive dummy, an input display, frame data for the hero being played
  const KEYS = ['l', 'r', 'u', 'd', 'a', 'm', 'hv', 's0', 's1', 's2'];
  const ICON = {l: '←', r: '→', u: '↑', d: '↓', a: 'LIGHT', m: 'MED', hv: 'HEAVY', s0: 'SP 1', s1: 'SP 2', s2: 'SP 3'};
  let tr = null;
  function trainStart(S) {   // called once, right after pickBoss: the boss is up and stays still
    const b = S.boss;
    b.state = 'idle'; b.rise = b.rest; b.n = 'TRAINING DUMMY'; b.next = 99; b.supT = 99;
    tr = {f: 0, log: [], open: {}, prev: {...slots[0].pc}, last: 0, lastF: -999, combo: 0, comboDmg: 0, hits: [], keyHtml: ''};
    app.hudBoss = null;
  }
  function trainStep(S) {   // after every sim step in the training room
    if (!tr) return;
    const b = S.boss, h = S.heroes[0], sl = slots[0];
    tr.f++;
    const dmg = b.max - b.hp;
    if (dmg > 0) {   // the dummy cannot die: its health is refilled and what it lost is the damage dealt
      tr.hits.push([tr.f, dmg]); tr.last = dmg;
      tr.combo = tr.f - tr.lastF <= 54 ? tr.combo + 1 : 1; tr.comboDmg = tr.combo === 1 ? dmg : tr.comboDmg + dmg; tr.lastF = tr.f;
    }
    b.hp = b.max; b.state = b.state === 'intro' ? 'idle' : b.state; b.next = 99; b.supT = 99;
    while (tr.hits.length && tr.hits[0][0] < tr.f - 300) tr.hits.shift();
    if (h) { h.mana = h.mm; h.cd = [0, 0, 0]; h.hp = h.maxHp; }   // practice: specials always ready
    for (const k of KEYS) {
      const on = !!sl.held[k] || (sl.pc[k] || 0) > (tr.prev[k] || 0); tr.prev[k] = sl.pc[k] || 0;
      const o = tr.open[k];
      if (on && !o) { const e = {k, f: tr.f, len: 1}; tr.open[k] = e; tr.log.push(e); if (tr.log.length > 40) tr.log.shift(); }
      else if (on && o) o.len++;
      else if (!on && o) tr.open[k] = null;
    }
  }
  const sec = () => tr.hits.reduce((s, x) => s + x[1], 0) / 5;
  function trainDraw() {
    const S = app.S, h = S && S.heroes[0]; if (!tr || !h) return;
    const r = ROSTER[h.ch], rows = frameRows(r), a = h.act && (h.act.k === 'atk' || h.act.k === 'shoot') ? h.act : null;
    const frame = a ? Math.floor(realS(a.t, a.w, S.actPace ?? ACTION_SPEED) * 60) : -1;   // UC-SBF26 3d: the act clock back to real frames
    const fd = rows.map((x) => {
      const live = a && a.w === x.w && (r.melee ? a.k === 'atk' && (x.w !== 0 || x.alt === (a.v === 1)) : a.k === 'shoot');
      let ph = '';
      if (live) ph = x.ranged ? `frame ${frame}/${x.total}` : `frame ${frame}: ${frame < x.startup ? 'startup' : frame < x.startup + x.active ? 'ACTIVE' : 'recovery'}`;
      return `<tr class="${live ? 'live' : ''}"><th>${x.n}</th><td>${x.ranged ? 'at once' : x.startup}</td><td>${x.ranged ? '-' : x.active}</td><td>${x.recovery}</td><td>${x.dmg}</td><td>${ph}</td></tr>`;
    }).join('');
    const hist = tr.log.slice(-9).reverse().map((e) => `<li class="${tr.open[e.k] === e ? 'on' : ''}"><b>${ICON[e.k]}</b><i>f${e.f}</i><span>${e.len}f</span></li>`).join('');
    trainEl.hidden = false;
    const desk = document.body.classList.contains('desk'), open = trOpen ?? desk;
    trainEl.classList.toggle('compact', !open); trBtn.textContent = open ? 'HIDE' : 'DATA'; trBtn.hidden = false;
    if (side === 0 || Math.abs(h.x) > 1.2) side = h.x >= 0 ? -1 : 1;   // the table stands away from the hero (a little hysteresis: no flipping while he walks past the middle)
    trainEl.dataset.side = side < 0 ? 'L' : 'R';
    trainEl.innerHTML = `<div class="trh">TRAINING ROOM <small>the dummy never attacks; specials are always ready; timings in frames</small></div>`
      + `<table><thead><tr><th>${esc(r.n)}</th><th>startup</th><th>active</th><th>recover</th><th>dmg</th><th></th></tr></thead><tbody>${fd}</tbody></table>`
      + `<div class="trs"><span>LAST HIT <b>${Math.round(tr.last)}</b></span><span>COMBO <b>${tr.f - tr.lastF <= 54 ? tr.combo : 0}</b> hits <b>${tr.f - tr.lastF <= 54 ? Math.round(tr.comboDmg) : 0}</b></span><span>DPS 5 s <b>${Math.round(sec())}</b></span></div>`
      + `<div class="trl">INPUT HISTORY (newest first)</div><ul>${hist || '<li><b>no inputs yet</b></li>'}</ul>`;
  }
  let trT = 0;
  function tick(dt, snap) {
    if (app.training) { trT -= dt; if (trT <= 0) { trT = .1; trainDraw(); } trainEl.hidden = !!app.menuOpen || !tr; trBtn.hidden = trainEl.hidden; tutor.hidden = true; mobEl.hidden = true; return; }
    trainEl.hidden = true; trBtn.hidden = true; tr = null; side = 0;
    teach(dt, snap);
  }
  return {tick, trainStart, trainStep, get train() { return tr; }, store};
}
