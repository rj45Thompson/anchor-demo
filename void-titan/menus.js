// UC-SBF19: the menus around a match: the in-match pause menu with settings, the after-fight screens (victory, defeat, run complete),
// keyboard and gamepad navigation with a visible focus on every text menu, and animated entrances and exits.
//
// The look follows House of Cars (D:/code/anchor-demo/houseofcars): glass panels with a neon frame in the screen's colour, one accent button,
// a focus ring that is always drawn, buttons that slide in one after another, screens that fade out as the next one comes up.
//
// Flows (local = solo and couch on this device, guest = a room on the server; the server is unchanged, no new message types):
//   pause    local: the fight freezes. guest: the fight keeps running for everyone; the menu says so and the hero stands still.
//   pause    UC-SBF32 3 (polish/UC_LOBBY_MENUS.md): minimal, RESUME, SETTINGS (with the MOVE LIST), LEAVE TO LOBBY. No restart, no hero change.
//   leave    closes the room link (net.js link.close, through toMenu) and returns to the lobby at the Boss Gate.
//   defeat   Retry This Boss (local: toSelect + pickBoss; guest: 'again' then 'boss', both already in the server), Choose Another Boss, Change Hero, Main Menu.
//   win      Choose Next Boss (the boss carousel, where the shop panel lives), Change Hero, Main Menu.
//   complete run summary + the unlocks, New Run or Main Menu (which is the title).
import {toSelect, pickBoss, BOSSES, ROSTER} from './sim.js';
import {moveListHtml, controlsHtml} from './learn.js';
import {sfx, BANK, classOf, CLASSES} from './sfx.js';   // h-sound: the sound test lists the BANK
import {defeatTip} from './defeat.js';
import {music, STAGES} from './music.js';
import {createSoundTest} from './soundtest.js';
import {goreFromRecord, DEFAULT_GORE} from './gorelevel.js';
import {save} from './save.js';   // settings are one field of the save (save.js owns storage)

const $ = (s) => document.querySelector(s);
const DEF = {gore: DEFAULT_GORE, sound: true, camera: 'dynamic'};   // camera: UC-SBF27 1b, Dynamic (default) or Fixed; cinema.js reads it from the save each frame   // gore: the GORE meter's level (goremeter.js); an old {blood} record is migrated to a level by save.js

export function createMenus({app, view, slots, press, show, toMenu, changeHero, usable, afterStandalone = () => {}}) {
  /* ---------------- settings (gore, sound) ---------------- */
  let story = null;
  fetch('story.json').then((r) => r.status === 404 ? null : r.ok ? r.json() : Promise.reject(new Error('story.json: HTTP ' + r.status)))
    .then((j) => { story = j; buildSettings(); }).catch((e) => console.error('story.json', e));
  app.settings = {...DEF, ...save.data.settings};   // the save was read (and any broken one reported) by save.js
  app.settings.gore = goreFromRecord(app.settings); delete app.settings.blood;
  // the GORE slider (HUD or this screen) changes the level elsewhere: keep this copy, so the next save here does not write the old one back
  addEventListener('sbf-settings', (e) => { const d = e.detail; if (d && d !== app.settings && d.gore !== undefined) app.settings.gore = goreFromRecord(d); });
  function applySettings(persist = true) {
    view.audio.muted = !app.settings.sound;
    if (persist) { Object.assign(save.data.settings, app.settings); delete save.data.settings.blood; save.save('settings'); }
    // the blood effect reads the gore level each time it spawns; this event lets it react at once
    dispatchEvent(new CustomEvent('sbf-settings', {detail: app.settings}));
  }
  applySettings(false);   // boot: apply, do not write
  function buildSettings() {
    $('#stSound').innerHTML = [[true, 'On'], [false, 'Off']].map(([v, l]) => `<button data-v="${v}" aria-pressed="${app.settings.sound === v}">${l}</button>`).join('');
    $('#stCam').innerHTML = [['dynamic', 'Dynamic'], ['fixed', 'Fixed']].map(([v, l]) => `<button data-v="${v}" aria-pressed="${app.settings.camera === v}">${l}</button>`).join('');   // UC-SBF27 1b
    const pad = navigator.getGamepads && [...navigator.getGamepads()].some(Boolean);
    $('#stKeys').innerHTML = controlsHtml({touch: matchMedia('(pointer:coarse)').matches, padIn: pad, players: app.local.length});
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#stSound button, #stCam button'); if (!b) return;
    const row = b.parentElement.id, v = b.dataset.v;          // buildSettings below replaces the buttons, so read them first
    if (row === 'stCam') app.settings.camera = v === 'fixed' ? 'fixed' : 'dynamic'; else app.settings.sound = v === 'true';
    applySettings(); buildSettings();
    const same = $('#' + row + ' [data-v="' + v + '"]'); if (same) { same.classList.add('kf'); same.focus(); }
  });

  /* ---------------- pause ---------------- */
  const cardOpen = () => [...document.querySelectorAll('.card:not(.ghost)')].some((c) => !c.hidden && c.id !== 'rot' && c.id !== 'pausemenu' && c.id !== 'settings' && c.id !== 'movelist');
  const inFight = () => app.role !== 'menu' && !cardOpen() && (app.role === 'guest' ? !!app.snap && app.snap.ph === 'play' : !!app.S && app.S.phase === 'play');
  const isOpen = () => !$('#pausemenu').hidden || !$('#settings').hidden || !$('#movelist').hidden;
  function releaseKeys() { slots.forEach((s, i) => { for (const k in s.held) press(i, k, false); }); }
  // review 1228: the fight's tick runs from a worker, so it kept going while the page was hidden (app switch, lock screen): the boss kept hitting an unattended hero. A local fight pauses when the page is hidden.
  document.addEventListener('visibilitychange', () => { if (document.hidden && app.role === 'local') openPause(); });
  function openPause() {
    if (isOpen() || !inFight()) return false;
    releaseKeys();
    const local = app.role === 'local';
    if (local) app.paused = true;
    $('#pmKick').textContent = app.training ? 'TRAINING ROOM' : local ? 'PAUSED' : 'MENU';
    $('#pmNote').textContent = local ? '' : 'The fight keeps going for everyone while this is open.';
    $('#pmLeave').textContent = 'LEAVE FIGHT';
    showCard('#pausemenu'); app.menuOpen = true; return true;
  }
  function closePause() {
    soundTest.show(false);
    hideCard('#pausemenu'); hideCard('#settings'); hideCard('#movelist'); app.menuOpen = false; document.body.classList.remove('incard');
    if (app.role === 'local') app.paused = rotPaused && rotMq.matches;   // br-rotate-back-unpause: closing the menu under TURN SIDEWAYS does not run the fight
  }
  const togglePause = () => { if (isOpen()) { if (!$('#settings').hidden) { if (standalone()) closeStandalone(); else { hideCard('#settings'); showCard('#pausemenu'); } } else if (!$('#movelist').hidden) $('#mlBack').click(); else closePause(); } else openPause(); };
  $('#pmResume').onclick = closePause;
  // br-pause-app-switch: the fight ticks on a worker timer, so a solo or couch fight left for another app would be lost unseen
  document.addEventListener('visibilitychange', () => { if (document.hidden && app.role === 'local') openPause(); });
  // UC-SBF32 3: SETTINGS in a fight carries the MOVE LIST (the Shrine's settings card has no fight to list moves for)
  function openFightSettings() { buildSettings(); $('#pmMoves').hidden = false; showCard('#settings'); }
  $('#pmSet').onclick = () => { hideCard('#pausemenu'); openFightSettings(); };
  // h-sound sound-test-page: Settings > Sound test lists and plays every sound; opening the game with ?soundtest shows it with no fight behind it
  const soundTest = createSoundTest({root: $('#stTest'), btn: $('#stTestBtn'), now: view.audio, sfx, BANK, classOf, CLASSES, music, STAGES});
  // standalone: the settings card opened with no fight under it (the hub's Settings Shrine and pause sheet, UC-HUB 2 and 5, or ?soundtest)
  const standalone = () => !app.S && !app.snap && !inFight();
  function closeStandalone() { soundTest.show(false); hideCard('#settings'); document.body.classList.remove('incard'); afterStandalone(); }
  $('#stBack').onclick = () => { if (standalone()) { closeStandalone(); return; } soundTest.show(false); hideCard('#settings'); showCard('#pausemenu'); };
  function openSettings() { buildSettings(); $('#pmMoves').hidden = true; showCard('#settings'); }
  // move-list: the buttons, frames and specials of each hero played on this device (the second couch player's own keys too)
  $('#pmMoves').onclick = () => {
    const mine = app.local.length ? app.local : [{slot: 0, ch: (app.snap && app.snap.h.find((h) => app.myIds.includes(h.id)) || {ch: 0}).ch}];
    $('#mlBody').innerHTML = mine.map((p) => moveListHtml(p.ch, p.slot)).join('');
    hideCard('#settings'); showCard('#movelist');
  };
  // rj-chain-4 (RJ 12-16): the same card from the hero screen, for the hero on show; BACK returns there
  let mlFromHero = false;
  function heroMoves(ch) { mlFromHero = true; $('#mlBody').innerHTML = moveListHtml(ch, 0); $('#select').classList.add('mlover'); showCard('#movelist'); }
  // the hero screen behind it takes no key: Esc and Backspace close the list, nothing else reaches the carousel or FIGHT
  addEventListener('keydown', (e) => {
    if (!mlFromHero) return;
    e.stopImmediatePropagation();
    if (e.code === 'Escape' || e.code === 'Backspace') { e.preventDefault(); $('#mlBack').click(); }
  }, true);
  $('#mlBack').onclick = () => { hideCard('#movelist'); if (mlFromHero) { mlFromHero = false; $('#select').classList.remove('mlover'); return; } openFightSettings(); };
  // br-run-leave-asks: the bosses beaten in a run on this device live only in app.S, so a way out asks once before it ends the run
  let asked = null;
  function askRun(btn) {
    const lost = app.role === 'local' && !app.training && app.S && !app.S.vs && !(btn.id === 'bLeave' && app.endKind === 'complete')
      && (app.S.done || []).some((id) => id !== 'colossus');
    if (!lost || (asked && asked.btn === btn)) return false;
    const was = btn.textContent; btn.textContent = 'END THE RUN? TAP AGAIN';
    const a = asked = {btn}; setTimeout(() => { if (btn.textContent === 'END THE RUN? TAP AGAIN') btn.textContent = was; if (asked === a) asked = null; }, 3500);
    return true;
  }
  function leave(btn, go) { if (askRun(btn)) return; if (asked) asked = null; go(); }
  $('#pmLeave').onclick = () => leave($('#pmLeave'), () => { $('#pmLeave').textContent = 'LEAVE FIGHT'; closePause(); toMenu(''); });
  $('#rotLeave').onclick = () => { const b = $('#rotLeave'); leave(b, () => { closePause(); toMenu(''); }); };   // br-rotate-dead-end: a phone with rotation locked must still get out
  $('#pause').onclick = togglePause;
  // coming back from Change Hero (or its Back button) in the pause menu
  function afterHeroPick() { if (app.pickFrom === 'pause') { app.pickFrom = null; app.screen = undefined; show(null); app.menuOpen = true; showCard('#pausemenu'); return true; } return false; }

  /* ---------------- after the fight ---------------- */
  function endScreen(s, kind, info) {
    app.endKind = kind;
    $('#end').dataset.kind = kind;                                     // aaa-defeat-tone
    $('#endTip').hidden = kind !== 'loss';
    $('#endTip').textContent = kind === 'loss' ? defeatTip(s) : '';
    const ui = (story && story.ui) || {}, boss = info.boss;
    const label = {win: ui.chooseNextBoss || 'CHOOSE NEXT BOSS', loss: 'RETRY THIS BOSS', complete: ui.newRun || 'NEW RUN'}[kind];
    const quick = !!((s && s.short) || (app.S && app.S.short));   // ?short=1: a win offers the same boss again at once, with CHOOSE BOSS beside it
    $('#bAgain').textContent = (quick && kind === 'win' ? 'FIGHT AGAIN' : label).toUpperCase();
    $('#bBoss').hidden = !(kind === 'loss' || (quick && kind === 'win'));
    $('#bChange').hidden = kind === 'complete';
    // ui-retry-primary, br-victory-next: the main button (gold, first, focused) is RETRY after a defeat and CHOOSE NEXT BOSS after a win; a finished run keeps BACK TO MENU
    const list = $('#bLeave').parentNode, retry = kind !== 'complete';   // not '#end .mlist': the first-visit shop hint carries its own .mlist inside #endS and came first, so the buttons were moved into it and the next fight's text reset destroyed them
    $('#bAgain').classList.toggle('go', retry); $('#bLeave').classList.toggle('go', !retry);
    list.insertBefore(retry ? $('#bAgain') : $('#bLeave'), list.firstChild);
    $('#bLeave').textContent = 'BACK TO MENU';   // UC-SBF32 2, one-lobby: the main button, back to Boss Ripper's menu
    $('#end').style.setProperty('--c', kind === 'loss' ? '#ff4d5e' : kind === 'complete' ? '#fde047' : '#4ade80');
    const done = (s.done || []).filter((id) => id !== 'colossus');
    $('#endStats').innerHTML = kind === 'complete'
      ? `<div class="stat">${BOSSES.map((d) => `<span class="${d.mega || done.includes(d.id) ? 'ok' : ''}">${d.mega || done.includes(d.id) ? '✓' : '·'} ${d.n}</span>`).join('')}</div>`
      : '';   // UC-SLIPS: the sentence above already says how many of 5 are beaten
  }
  const retryBoss = () => {
    const id = app.S ? app.S.bossId : app.snap && app.snap.bid;
    if (!id) { console.error('retry: no boss to retry'); return; }
    const go = () => {
      if (app.role === 'guest') { app.link.again(); app.link.boss(id); return; }
      toSelect(app.S);
      if (!pickBoss(app.S, id)) console.error('retry: could not restart the boss', id);
    };
    if (app.S && app.S.short && app.role !== 'guest') go(); else app.beginFight(id, go);   // pit-bets: the bets card first, then the real retry (a ?short=1 rematch skips it)
  };
  $('#bAgain').onclick = () => {
    if (app.endKind === 'loss' || (app.endKind === 'win' && app.S && app.S.short)) retryBoss();
    else if (app.role === 'guest') app.link.again(); else toSelect(app.S);
  };
  $('#bBoss').onclick = () => { if (app.role === 'guest') app.link.again(); else toSelect(app.S); };
  $('#bChange').onclick = () => { app.pickFrom = null; changeHero(); };
  $('#bLeave').onclick = () => leave($('#bLeave'), () => toMenu(''));
  $('#bsLeave').onclick = () => leave($('#bsLeave'), () => { $('#bsLeave').textContent = 'LEAVE'; toMenu(''); });

  /* ---------------- animated entrances and exits ---------------- */
  function decorate(card) { [...card.querySelectorAll('button')].forEach((b, i) => b.style.setProperty('--i', i)); }
  function showCard(sel) { const c = $(sel); document.body.classList.add('incard'); c.hidden = false; decorate(c); focusFirst(c); }
  function hideCard(sel) { const c = $(sel); if (!c.hidden) ghost(c); c.hidden = true; }
  // the card that goes away fades out as a ghost copy (no ids, no pointer) while the next one slides in
  function ghost(c) {
    if (c.classList.contains('s3') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const g = c.cloneNode(true); g.removeAttribute('id'); g.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    g.classList.add('ghost'); g.hidden = false; g.inert = true; c.after(g); setTimeout(() => g.remove(), 220);
  }
  function swap(nextId) {            // called by show() before it flips the cards
    for (const c of document.querySelectorAll('.card.menu:not(.ghost)')) if (!c.hidden && '#' + c.id !== nextId) ghost(c);
    if (nextId) requestAnimationFrame(() => { const c = $(nextId); if (c && !c.hidden) { decorate(c); if (c.classList.contains('menu')) focusFirst(c); } });
  }

  /* ---------------- keyboard and gamepad focus ---------------- */
  const focusables = (c) => [...c.querySelectorAll('button, input')].filter((e) => !e.disabled && !e.hidden && e.offsetParent !== null && e.tabIndex >= 0 && !e.closest('[hidden]'));
  const activeMenu = () => $('#movelist:not([hidden])') || $('#settings:not([hidden])') || $('#pausemenu:not([hidden])') || [...document.querySelectorAll('.card.menu:not(.ghost)')].find((c) => !c.hidden);
  function focusFirst(c) {
    const f = focusables(c), go = f.find((e) => e.classList.contains('go') && e.tagName === 'BUTTON') || f.find((e) => e.tagName === 'BUTTON') || f[0];
    if (go) { go.focus({preventScroll: true}); mark(go); }
  }
  function mark(el) { document.querySelectorAll('.kf').forEach((n) => n.classList.remove('kf')); if (el) el.classList.add('kf'); }
  function move(dx, dy) {
    const c = activeMenu(); if (!c) return false;
    const f = focusables(c), cur = f.includes(document.activeElement) ? document.activeElement : null;
    if (!cur) { focusFirst(c); return true; }
    const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let best = null, bs = 1e9;
    for (const e of f) {
      if (e === cur) continue;
      const q = e.getBoundingClientRect(), ex = q.left + q.width / 2 - cx, ey = q.top + q.height / 2 - cy;
      const main = dx ? ex * dx : ey * dy, side = dx ? Math.abs(ey) : Math.abs(ex);
      if (main <= 2) continue;
      const sc = main + side * 2.2; if (sc < bs) { bs = sc; best = e; }
    }
    if (best) { best.focus({preventScroll: true}); mark(best); sfxTick(); }
    return !!best;
  }
  let sfxRef = null; const sfxTick = () => sfxRef && sfxRef.play('ui_click');
  // aaa-focus-ring: keys or a pad are steering, or the pointer is; the stylesheets draw a ring only for the first
  const steering = (on) => { if (on) document.documentElement.dataset.nav = 'key'; else delete document.documentElement.dataset.nav; };
  addEventListener('keydown', () => steering(true), true);
  addEventListener('keydown', (e) => {
    if ((e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) && (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'ArrowUp' || e.code === 'ArrowDown')) return;
    const D = {ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0]}[e.code];
    if (D && activeMenu()) { move(D[0], D[1]); e.preventDefault(); e.stopPropagation(); return; }
    if (e.code === 'Escape' && !e.repeat && (!$('#settings').hidden || !$('#movelist').hidden)) { e.stopPropagation(); e.preventDefault(); togglePause(); }
  }, true);
  addEventListener('pointerdown', () => { steering(false); mark(null); }, true);
  // gamepad: d-pad / stick moves, A presses, B goes back, Start opens or closes the match menu
  const pp = {}; let rep = 0;
  function tick(dt, sfx) { if (mlFromHero && $('#select').hidden) { mlFromHero = false; $('#select').classList.remove('mlover'); hideCard('#movelist'); }   /* rj-chain-4: the hero screen went away under the list */
    sfxRef = sfx;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    rep -= dt;
    for (const g of pads) {
      if (!g) continue;
      const B = (n) => !!(g.buttons[n] && g.buttons[n].pressed), p = pp[g.index] || (pp[g.index] = {});
      if (B(9) && !p.s) togglePause();
      p.s = B(9);
      if (g.buttons.some((b) => b.pressed) || g.axes.some((a) => Math.abs(a) > 0.6)) steering(true);
      if (activeMenu()) {
        const dx = g.axes[0] > 0.6 || B(15) ? 1 : g.axes[0] < -0.6 || B(14) ? -1 : 0, dy = g.axes[1] > 0.6 || B(13) ? 1 : g.axes[1] < -0.6 || B(12) ? -1 : 0, key = dx + ',' + dy;
        if ((dx || dy) && (key !== p.k || rep <= 0)) { move(dx, dy); rep = 0.24; }
        p.k = key;
        if (B(0) && !p.a) { const el = document.activeElement; if (el && el.tagName === 'BUTTON' && activeMenu().contains(el)) el.click(); }
        if (B(1) && !p.b) { const back = activeMenu().querySelector('[data-back]'); if (back && !back.hidden) back.click(); }
      } else p.k = '0,0';
      p.a = B(0); p.b = B(1);
    }
    // the in-fight Menu button: only while a fight is on screen
    $('#pause').hidden = !(inFight() || isOpen());
    // aaa-rotate-pauses: a local fight on a portrait phone holds still behind TURN SIDEWAYS (no menu drawn under the card) and runs again when the phone turns back
    if (rotMq.matches) { if (!rotPaused && app.role === 'local' && inFight() && !isOpen()) { releaseKeys(); app.paused = true; rotPaused = true; } }
    else if (rotPaused) { rotPaused = false; if (!isOpen()) app.paused = false; }
    $('#rotNote').hidden = app.role === 'local';
  }
  const rotMq = {get matches() { return document.body.classList.contains('couch2') && matchMedia('(orientation:portrait) and (pointer:coarse)').matches; }} /* one player plays upright; two on one phone wait for it to be turned sideways */; let rotPaused = false;
  // everything a fight leaves behind on the way to the title
  function reset() {
    rotPaused = false; document.body.classList.remove('couch2'); closePause(); app.menuOpen = false; app.paused = false; if (app.pitReset) app.pitReset(); app.pickFrom = null; app.endKind = null;
    slots.forEach((s, i) => { for (const k in s.held) press(i, k, false); for (const k in s.pc) s.pc[k] = 0; });
    app.fxLocal.length = 0; app.acc = 0; app.lastSent = null; app.sendT = 0; app.hudBoss = null; app.screen = undefined;
  }
  // (after main.js's own start-up has put the title up, which resets the menus)
  if (/[?&]soundtest(&|$)/.test(location.search)) setTimeout(() => { openSettings(); soundTest.show(true); }, 300);
  return {soundTest, togglePause, openPause, openSettings, closePause, endScreen, tick, swap, reset, afterHeroPick, heroMoves, get open() { return isOpen(); }, usable};
}
