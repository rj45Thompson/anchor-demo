// Boss Ripper's menu and its screens. The arcade (arcade/, the parent page) is where the game is one cabinet among others; its link opens
// ?play, which shows this menu over the game's stage. CLOSE, BACK TO ARCADE, Escape or a phone's Back leave for the arcade, and this page
// unloads with its renderer. Every screen of the game (hubstations.js) is an entry of the menu; main.js registers what each opens as
// `actions`, and closing one comes back to the menu.
import {byId} from './hubstations.js';
import {ROSTER} from './sim.js';
import {save} from './save.js';
import {netMode} from './records.js';

export const ARCADE = '../arcade/';
// the arcade's address, standing the player at this game's cabinet; ?server= and ?offline travel with the player
const BOOT = typeof location !== 'undefined' ? location.search : '';   // as the page opened: a room rewrites the address
export function arcadeUrl(search = BOOT, at = 'bossripper') {
  const q = new URLSearchParams(search), k = new URLSearchParams({at});
  for (const n of ['server', 'offline']) if (q.has(n)) k.set(n, q.get(n));
  return ARCADE + '?' + k;
}
// the hero a player walks in with: the last picked in the arcade, else the last picked hero, else the first unlocked one
export function hubHero(picks, usable) {
  for (const c of [picks.lobbyHero, picks.hero]) if (Number.isInteger(c) && c >= 0 && c < ROSTER.length && usable(c)) return c;
  const i = ROSTER.findIndex((_, k) => usable(k)); if (i < 0) throw new Error('hub: no hero is unlocked'); return i;
}
const SKIP_KEY = /^(Tab|Escape|Shift.*|Control.*|Alt.*|Meta.*|OS.*|F\d+|CapsLock|NumLock|ScrollLock|PrintScreen|ContextMenu|Pause)$/;

// chips(): UC-SBF32 1/5, what is set up for the next fight: {bet: 'slip text' or '', loadout: 'loadout text' or '', note: 'what applies where'}
export function createHub({view, show, app, sfx, actions, chips = () => ({bet: '', loadout: '', note: ''}), onNear = () => {}, intro = null}) {
  const $ = (s) => document.querySelector(s), mode = netMode(location.search, !!navigator.webdriver);
  const hooked = {};   // screen id -> the function another file registered for it (the Versus Arena)
  let inside = null, panel = false;
  const escH = (t) => String(t).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  function chipHtml(cls, lo = true) { const c = chips(); return (c.bet ? `<span class="${cls}" data-chip="bet">${escH(c.bet)}</span>` : '') + (lo && c.loadout ? `<span class="${cls} lo" data-chip="loadout">${escH(c.loadout)}</span>` : ''); }

  // the menu. msg: what a fight or a failed join has to say
  function showMenu(msg = '') {
    app.role = 'lobby'; app.mode = 'hub'; inside = null; onNear('gate');
    const box = $('#gmChips'), c = chips(), html = chipHtml(''); box.innerHTML = html + (c.note && (c.bet || c.loadout) ? `<em>${escH(c.note)}</em>` : ''); box.hidden = !html;
    $('#gmMsg').textContent = msg; show('#gamemenu');
  }
  const home = (msg = '') => showMenu(msg);   // back one level: from a screen of the game to its menu
  function closeGame() { sfx.play('ui_click'); location.replace(arcadeUrl()); }
  // a screen of the game, from its menu entry (or a tool, or an ?at= link)
  function open(id) {
    const s = byId[id]; if (!s) throw new Error('hub: no station ' + id);
    sfx.play('ui_confirm'); app.role = 'lobby'; app.mode = 'hub'; inside = id;
    if (hooked[id]) { hooked[id]({back: () => home()}); return; }   // a registered screen opens itself
    if (s.open === 'sheet') { openSheet(s); return; }
    if (!actions[id]) throw new Error('hub: nothing registered for the ' + id + ' screen');
    if (id === 'pit') showInside('#lobby');   // the casino floor is a panel of its own card
    actions[id]();
  }
  function openSheet(s) {
    $('#hsKick').textContent = s.kick; $('#hsTitle').textContent = s.label; $('#hsText').textContent = s.text;
    // UC-SBF32 1/5: the Gate shows what rides the next fight; the Pit shows the slip it holds
    const box = $('#hsChips'), c = chips(), html = s.id === 'gate' ? chipHtml('') + (c.note && (c.bet || c.loadout) ? `<em>${escH(c.note)}</em>` : '') : s.id === 'pit' ? chipHtml('', false) : '';
    box.innerHTML = html; box.hidden = !html;
    for (const g of document.querySelectorAll('#hubsheet .hsg')) g.hidden = g.dataset.st !== s.id;
    // under automation the room server is never dialled (netMode): the online buttons say so
    for (const b of document.querySelectorAll('#hubsheet [data-online]')) b.disabled = mode === 'off';
    $('#hsWhy').textContent = mode === 'off' && document.querySelector('#hubsheet .hsg:not([hidden]) [data-online]') ? 'OFFLINE' : '';
    show('#hubsheet');
  }
  const back = () => home();
  $('#hsBack').onclick = back;
  for (const b of document.querySelectorAll('#gamemenu [data-st]')) b.onclick = () => open(b.dataset.st);
  $('#gmClose').onclick = closeGame; $('#gmBack').onclick = closeGame;
  // capture: the menu up means nothing else is, so this Escape (or the phone's Back, backkey.js) is the menu's alone
  addEventListener('keydown', (e) => { if (e.code !== 'Escape' || $('#gamemenu').hidden) return; e.preventDefault(); e.stopImmediatePropagation(); closeGame(); }, true);
  addEventListener('keydown', (e) => { if (e.code !== 'Escape' || e.defaultPrevented || e.target.tagName === 'INPUT' || $('#hubsheet').hidden) return; e.preventDefault(); back(); });
  // the settings card was closed (menus.js stBack): back to the menu
  function settingsClosed() { if (app.role === 'lobby') home(); }

  // into the game. at: 'game' (the menu) or a screen id; ch: the hero to hold
  function enter({at = 'game', ch = null, msg = ''} = {}) {
    if (ch != null && save.data.picks.lobbyHero !== ch) { save.data.picks.lobbyHero = ch; save.save('lobby hero'); }
    if (byId[at]) open(at); else showMenu(msg);
  }
  // the game's own title; its intro flight plays over it, and a press lands on the menu
  function toTitle() { app.role = 'menu'; app.mode = null; inside = null; $('#status').textContent = ''; show('#title'); }
  // the menu, after the title flight the first time on this device
  function start() { if (intro && intro.due()) { toTitle(); intro.play(); } else showMenu(); }
  function titlePress() {
    if ($('#title').hidden || document.body.classList.contains('cin-fly') || app.role !== 'menu') return;
    showMenu();
  }
  addEventListener('keydown', (e) => {
    if ($('#title').hidden || e.repeat || e.ctrlKey || e.metaKey || e.altKey || SKIP_KEY.test(e.code) || e.target.tagName === 'INPUT') return;
    if (!document.body.classList.contains('cin-fly')) { e.preventDefault(); titlePress(); }
  });
  // pt-play-tap: the menu opens on the finished tap (click). Opened on pointerdown, the same tap's click landed on whichever menu button
  // had just appeared under the finger. A tap that began on the intro flight only skips the flight.
  let titleTap = false;
  $('#title').addEventListener('pointerdown', (e) => { titleTap = !document.body.classList.contains('cin-fly') && (e.button === 0 || e.pointerType !== 'mouse'); }, true);
  $('#title').addEventListener('click', (e) => { const go = titleTap; titleTap = false; if (!go || e.target.closest('#gfx, a')) return; titlePress(); });   // picking Low / High is not a press to play
  $('#bEnter').onclick = titlePress; $('#bContinue').onclick = titlePress;
  // main.js frame calls tick: a gamepad's A or Start on the title
  const pp = {};
  function tick() {
    for (const g of navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []) {
      const B = (n) => !!(g.buttons[n] && g.buttons[n].pressed), p = pp[g.index] || (pp[g.index] = {}), a = B(0), st = B(9);
      if (!$('#title').hidden && ((a && !p.a) || (st && !p.s))) titlePress();
      p.a = a; p.s = st;
    }
  }
  // a screen that is a panel of the #lobby card (the casino floor, the trainer) calls this when the panel closes: back to the menu
  function leftStation() { if (inside) home(); }
  // showing that card for such a panel: it is not the game being closed
  function showInside(id) { panel = true; show(id); panel = false; }
  const api = {leftStation, showInside, enter, start, titlePress, toTitle, open, closeGame, home, openSheet, settingsClosed, tick,
    // the versus branch: hub.registerVersus(({back}) => openVersusSetup()); the Versus Arena opens it instead of its OPENS SOON sheet
    registerVersus(fn) { api.registerStation('versus', fn); },
    registerStation(id, fn) { if (!byId[id]) throw new Error('hub: no station ' + id); if (typeof fn !== 'function') throw new Error('hub.registerStation wants a function'); hooked[id] = fn; },
    get mode() { return mode; }, get inside() { return inside; }};
  window.__sbfHub = api;
  return api;
}
