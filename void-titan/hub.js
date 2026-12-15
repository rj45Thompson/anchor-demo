// one-lobby (RJ 12-14): the night street is an ARCADE and the front door. The title card waits for one press; the press drops the player's
// hero into the street (lobby.js) at once, with no server. Every game is a cabinet (arcade/room.js, placed by hubcabs.js). Boss Ripper's
// cabinet opens its own menu (#gamemenu) over the street, and every screen that used to be a town building (hubstations.js, the STATIONS)
// is an entry of that menu; main.js registers what each opens as `actions`, and closing one comes back to the menu. The buildings are
// scenery. The lobby server is dialled after the hero stands; when it answers, the other players appear.
//
// This file owns: the title press (UC-HUB 1), entering and leaving the street, the cabinet in reach and its prompt, the cabinet labels,
// the game menu, the screens' sheets and the pause sheet (UC-HUB 5), the gamepad (3b), the online state (1a) and the Pit's hook.
import {STATIONS, byId, SPAWN, buildStations, hubLayout, netMode} from './hubstations.js';
import {PLACED, BOSS_ID} from './hubcabs.js';
export {netMode};
import {createHub3d} from './hub3d.js';
import {createStreetArcade} from './hubarcade.js';   // lobby-cabs
import {DETAIL} from './detail.js';
import {ROSTER} from './sim.js';
import {save} from './save.js';

// the cards that open over the hub with the hub still drawn behind them (lobby.js screen())
// (not #shop: shop3d.js draws its own scene, and the hub's two lights would make the light count differ, which recompiles every material)
export const OVER = new Set(['#gamemenu', '#hubsheet', '#hubpause', '#profile', '#credits', '#mods', '#settings']);
// UC-HUB 1: the hero a player walks in with: the last hub hero, else the last picked hero, else the first unlocked one
export function hubHero(picks, usable) {
  for (const c of [picks.lobbyHero, picks.hero]) if (Number.isInteger(c) && c >= 0 && c < ROSTER.length && usable(c)) return c;
  const i = ROSTER.findIndex((_, k) => usable(k)); if (i < 0) throw new Error('hub: no hero is unlocked'); return i;
}
const SKIP_KEY = /^(Tab|Escape|Shift.*|Control.*|Alt.*|Meta.*|OS.*|F\d+|CapsLock|NumLock|ScrollLock|PrintScreen|ContextMenu|Pause)$/;

// chips(): UC-SBF32 1/5, what is set up for the next fight: {bet: 'slip text' or '', loadout: 'loadout text' or '', note: 'what applies where'}
export function createHub({view, show, app, sfx, usable, actions, chips = () => ({bet: '', loadout: '', note: ''}), onModels = () => {}, onNear = () => {}, intro = null}) {
  const $ = (s) => document.querySelector(s), coarse = () => !document.body.classList.contains('desk');
  const mode = netMode(location.search, !!navigator.webdriver);
  const hooked = {};   // station id -> the function another branch registered for it (the Pit: bets; the Versus Arena: versus)
  let lobby = null, built = null, h3d = null, last = null, net = 'off', why = '', labels = [];
  let auto = null, anim = null, inside = null, panels = [];   // UC-HUB 3a: the station a click is walking to; 3b/3c: the walk-in or walk-out playing; the menu screen we are in
  let inGame = false, panel = false, titleAt = 'last';   // one-lobby: Boss Ripper's menu is up (or a screen of it); a panel inside the hub card is being shown; where the title press goes
  const boss = PLACED.find((s) => s.cab.id === BOSS_ID);
  let arcade = null, cab = null, muted = false, walked = 0;   // lobby-cabs: the machines in the street, the one in reach, the sound before a game
  const fadeEl = document.createElement('div'); fadeEl.id = 'hubFade'; document.body.appendChild(fadeEl);
  const timing = {press: 0, enter: 0, hero: 0, ms: null};   // UC-HUB 1: press to the hero standing in the hub, measured (hub_tour.py reads it)

  /* ---------------- the street (built once, into the lobby's hub group) ---------------- */
  function build() {
    if (built) return; const T = view.showcase.THREE;
    built = buildStations(T, lobby.root, {plats: false});
    arcade = createStreetArcade(T, lobby.root, {high: DETAIL === 'high',
      // the town stands still and silent under a game, and comes back as it was
      onOpen() { lobby.pause(true); muted = view.audio.muted; view.audio.muted = true; const ac = view.AC(); if (ac) ac.suspend(); },
      onClose() { lobby.pause(false); view.audio.muted = muted; const ac = view.AC(); if (ac) ac.resume(); cab = null; prompt(); }});
    h3d = createHub3d({view, groups: built.groups, onReady: onModels});
    const box = $('#hubLabels'); box.innerHTML = '';
    panels = [...document.querySelectorAll('#lobby .lp, #hubAct, #lStick')];
    labels = [boss].map((s) => {   // one sign: the other machines carry their names on their own marquees
      const el = document.createElement('div'); el.className = 'hlabel boss'; el.textContent = '\u2605 BOSS FIGHT'; el.dataset.cab = s.cab.id; el.dataset.sub = 'UP TO 5 PLAYERS';
      el.onclick = () => goCabinet(s); box.appendChild(el); return {s, el, w: 0, h: 0, y: 3.5 * s.scale};
    });
  }
  const tp = new view.showcase.THREE.Vector3();
  // UC-HUB 2: the floating labels, projected each frame; a nearer station wins when two would overlap, the far one fades
  // the spots a crowded label may take round its own, nearest first: [label widths x 0.6, two label heights]
  const OFFS = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, -2], [0, 2], [-1, -2], [1, -2], [-1, 2], [1, 2], [-2, 0], [2, 0]];
  function drawLabels(a) {
    const W = innerWidth, H = innerHeight, cam = view.showcase.camera, O = lobby.ORG, placed = [], small = W < 560 || H < 470;
    // the hub's own panels (party, top bar, buttons, prompt, stick) count as placed: a label is never drawn under one
    for (const el of panels) { if (el.hidden || !el.offsetParent && getComputedStyle(el).position !== 'fixed') continue; const r = el.getBoundingClientRect(); if (r.width && r.height) placed.push({l: r.left, t: r.top, r: r.right, b: r.bottom}); }
    const order = labels.map((L) => ({L, d: a ? Math.hypot(L.s.x - a.x, L.s.z - a.z) : 0}));
    for (const {L, d} of order) {
      tp.set(L.s.x + O[0], L.y, L.s.z + O[2]).project(cam);
      let on = tp.z < 1 && Math.abs(tp.x) < 1.05 && Math.abs(tp.y) < 1.05;
      if (on) {
        if (!L.w) { L.el.style.display = ''; L.w = L.el.offsetWidth; L.h = L.el.offsetHeight; }
        let x = (tp.x + 1) / 2 * W, y = (1 - tp.y) / 2 * H - L.h;
        x = Math.max(L.w / 2 + 4, Math.min(W - L.w / 2 - 4, x));
        // rects as {l,t,r,b}. Two labels keep at least a label's height apart (coordinator 12-11: BOSS GATE, ARMORY and SETTINGS SHRINE
        // crowded each other on a phone); a panel needs only a few px. A label that meets one takes the nearest free spot of a small grid
        // round its own (up and down in label steps, a little left and right), and hides only when none is free.
        const gap = (q) => q.lab ? L.h : 3, free = (cx, cy) => cy >= 0 && cy + L.h <= H && cx - L.w / 2 >= 2 && cx + L.w / 2 <= W - 2 &&
          !placed.some((q) => q.l < cx + L.w / 2 + gap(q) && q.r > cx - L.w / 2 - gap(q) && q.t < cy + L.h + gap(q) && q.b > cy - gap(q));
        let spot = null;
        for (const [dx, dy] of OFFS) { const cx = x + dx * L.w * 0.6, cy = y + dy * (L.h * 2 + 2); if (free(cx, cy)) { spot = [cx, cy]; break; } }
        if (!spot) on = false;
        else { x = spot[0]; y = spot[1]; placed.push({l: x - L.w / 2, t: y, r: x + L.w / 2, b: y + L.h, lab: true}); L.el.style.transform = `translate(${x - L.w / 2}px,${y}px)`; L.el.style.opacity = 1; }
      }
      L.el.style.display = on ? '' : 'none'; L.el.classList.toggle('on', cab === L.s);
    }
    // aaa-hub-labels: a name tag gives way to whatever it would sit on: shop labels first, then your own name, then other players, then bots
    const hits = (r) => placed.some((q) => q.l < r.right + 2 && q.r > r.left - 2 && q.t < r.bottom + 2 && q.b > r.top - 2);
    const rank = (el) => el.classList.contains('me') ? 0 : el.classList.contains('npc') ? 2 : 1;
    for (const tag of [...document.querySelectorAll('#lTags .ltag')].filter((el) => el.style.display !== 'none').sort((p, q) => rank(p) - rank(q))) {
      const r = tag.getBoundingClientRect(), hide = hits(r); tag.style.visibility = hide ? 'hidden' : '';
      if (!hide) placed.push({l: r.left, t: r.top, r: r.right, b: r.bottom});
    }
  }

  /* ---------------- each frame in the hub (lobby.js frame -> onFrame) ---------------- */
  function onFrame(dt, a, t) {
    if (!built) return;
    built.tick(dt, t); h3d.tick(dt); arcade.tick(dt, a ? a.x : 0);
    if (a) {
      // a footstep every 1.15 m walked (a jump to a station is not a step)
      if (last) { const d = Math.hypot(a.x - last.x, a.z - last.z); if (d < 2) { walked += d; if (walked >= 1.15) { walked = 0; sfx.play('town_step'); } } }
      last = {x: a.x, z: a.z, f: a.tf};
      if (a.hero && !timing.hero) { timing.hero = performance.now(); timing.ms = timing.press ? Math.round(timing.hero - timing.press) : null; }
      if (a.hero) h3d.pump(a.x, a.z);   // UC-HUB perf: model stations load only after the hero stands, nearest first
      const c = arcade.at(a.x, a.z);   // lobby-cabs: a machine in reach
      if (c !== cab) { cab = c; prompt(); if (c) { sfx.play('station'); if (c === boss) onNear('gate'); } }
      // UC-HUB 3a: a clicked machine is played on arrival; a key, stick or new click on the floor takes the walk back
      if (auto) { if (cab === auto) { auto = null; play(cab); } else if (!lobby.target) { const g = auto; auto = null; if (cab) play(g); } }
    }
    drawLabels(a);
  }
  // UC-HUB 3 / 3a: the prompt. Desktop: a pill over the button bar while a machine is in reach. Touch: one big action button that is
  // always there (it waves when nothing is in reach).
  function prompt() {
    const b = $('#hubAct');
    if (cab) { b.innerHTML = (coarse() ? '' : '<kbd>E</kbd> ') + '<span>PLAY ' + escH(cab.cab.title) + '</span>' + (cab.cab.preAlpha ? '<span class="hc">PRE-ALPHA</span>' : '') + (cab.cab.about ? '<span class="hc lo">' + escH(cab.cab.about) + '</span>' : ''); b.hidden = false; b.classList.add('st'); b.dataset.st = 'cabinet'; }
    else { b.innerHTML = '<span>WAVE</span>'; b.hidden = !coarse(); b.classList.remove('st'); delete b.dataset.st; }
  }
  // lobby-cabs: start a machine's game: Boss Ripper's menu in this page, any other game in the frame over the street
  function play(s) { if (s === boss) { openGame(); return; } sfx.play('ui_confirm'); auto = null; lobby.halt(); arcade.game.open(s.cab); }
  // a click or tap on a machine: walk to its front, then play
  function goCabinet(s) {
    if (anim || !lobby.open) return;
    if (cab === s) { play(s); return; }
    auto = s; lobby.walkTo(s.front.x, s.front.z);
  }
  // UC-SBF32 1/5: the bet chip and the loadout chip on the game menu and the Boss Gate's sheet
  const escH = (t) => String(t).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  function chipHtml(cls, lo = true) { const c = chips(); return (c.bet ? `<span class="${cls}" data-chip="bet">${escH(c.bet)}</span>` : '') + (lo && c.loadout ? `<span class="${cls} lo" data-chip="loadout">${escH(c.loadout)}</span>` : ''); }
  // UC-HUB 3: play the machine in reach; false when there is none (lobby.js then waves on E)
  function act() { if (cab) { play(cab); return true; } return false; }
  function pick(ray) {
    if (!built) return false; const h = ray.intersectObjects(arcade.picks, false)[0];
    if (!h) return false; goCabinet(h.object.userData.cab); return true;
  }
  // UC-HUB 3b: going in. The camera leans to the machine and the screen fades, under 0.6 s in all (IN + FADE_OUT); a press skips it
  const IN = 0.3, FADE_OUT = 0.1, OUT = 0.45;   // seconds of wall clock, so a slow frame cannot stretch them
  const ease = (u) => u * u * (3 - 2 * u), clamp = (u) => Math.max(0, Math.min(1, u));
  function openGame() {
    if (anim && anim.kind === 'in') return;
    sfx.play('ui_confirm'); auto = null; lobby.halt();
    anim = {kind: 'in', s: {door: boss.front}, t: 0, armed: false, t0: performance.now()};
  }
  // one-lobby: Boss Ripper's menu. msg: what a fight or a failed join has to say
  function showMenu(msg = '') {
    inGame = true; inside = null;
    const box = $('#gmChips'), c = chips(), html = chipHtml(''); box.innerHTML = html + (c.note && (c.bet || c.loadout) ? `<em>${escH(c.note)}</em>` : ''); box.hidden = !html;
    $('#gmMsg').textContent = msg; show('#gamemenu');
  }
  // the first time on this device the game opens with its own title flight; the press after it lands on the menu
  function enterGame() { if (intro && intro.due()) { toTitle('game'); intro.play(); } else showMenu(); }
  // back one level: from a screen of the game to its menu, from anything else to the street
  function home(msg = '') { inside = null; if (inGame) showMenu(msg); else { show('#lobby'); if (msg) lobby.note(msg); } }
  const closeGame = () => show('#lobby');   // onShow does the rest
  // a screen of the game, from its menu entry (or a tool, or an ?at= link)
  function open(id) {
    const s = byId[id]; if (!s) throw new Error('hub: no station ' + id);
    sfx.play('ui_confirm'); auto = null; lobby.halt(); inGame = true; timing.walkIn = 0;
    inside = id;
    if (hooked[id]) { hooked[id]({back: () => home()}); return; }   // a registered screen opens itself
    if (s.open === 'sheet') { openSheet(s); return; }
    if (!actions[id]) throw new Error('hub: nothing registered for the ' + id + ' screen');
    if (id === 'pit') showInside('#lobby');   // the casino floor is a panel inside the hub card
    actions[id]();
  }
  function finishIn() {
    const a = anim; if (!a || a.kind !== 'in') return;
    anim = {kind: 'fadeout', t: 0, t0: a.t0, s: a.s, ts: performance.now()}; fadeEl.style.opacity = 1;
    enterGame(); timing.walkIn = Math.round(performance.now() - a.t0);   // the press to the menu being up (under the fade)
  }
  // UC-HUB 3c: the street shown while the game is up means it was closed: the hero stands at its cabinet and the camera leans back out
  function onShow(id) {
    if (id !== '#lobby' || panel || !inGame || !lobby.open) return;
    inGame = false; inside = null; const s = {door: boss.front};
    lobby.place(s.door.x, s.door.z, 0);
    lobby.setFocus(s.door.x, s.door.z, 1); fadeEl.style.opacity = 1; anim = {kind: 'out', s, t: 0, t0: performance.now(), armed: false};
  }
  // another player's invite: put the street back so it can be seen
  function onInvite() { if (inGame && (!$('#gamemenu').hidden || !$('#hubsheet').hidden)) closeGame(); }
  function stepAnim(dt) {
    if (!anim) return;
    const a = anim; a.t = (performance.now() - (a.ts || (a.ts = performance.now()))) / 1000; if (a.t > 0.05) a.armed = true;
    if (a.kind === 'in') {
      lobby.halt(); lobby.setFocus(a.s.door.x, a.s.door.z, ease(clamp(a.t / (IN * 0.85)))); fadeEl.style.opacity = clamp((a.t - IN * 0.55) / (IN * 0.45));
      if (a.t >= IN) finishIn();
    } else if (a.kind === 'fadeout') {
      fadeEl.style.opacity = 1 - clamp(a.t / FADE_OUT);
      // walkInFull: to the fade fully up, which adds the new screen's own first frames
      if (a.t >= FADE_OUT) { timing.walkInFull = Math.round(performance.now() - a.t0); fadeEl.style.opacity = 0; anim = null; }
    } else if (a.kind === 'out') {
      lobby.setFocus(a.s.door.x, a.s.door.z, 1 - ease(clamp(a.t / OUT))); fadeEl.style.opacity = 1 - clamp(a.t / (OUT * 0.65));
      if (a.t >= OUT) { timing.walkOut = Math.round(performance.now() - a.t0); lobby.setFocus(0, 0, 0); fadeEl.style.opacity = 0; anim = null; }
    }
  }
  // pressing again skips the walk-in or the walk-out (key, click or tap; the pad's A in tick)
  function skip(e) {
    if (!anim || !anim.armed) return;
    if (anim.kind === 'in') { e && e.preventDefault(); e && e.stopPropagation(); anim.t = IN; finishIn(); }
    else if (anim.kind === 'out') { anim.ts = performance.now() - OUT * 1000; stepAnim(0); }
  }
  addEventListener('keydown', (e) => { if (anim && !e.repeat) skip(e); }, true);
  addEventListener('pointerdown', (e) => { if (anim) skip(e); }, true);
  for (const b of document.querySelectorAll('#gamemenu [data-st]')) b.onclick = () => open(b.dataset.st);
  $('#gmClose').onclick = closeGame; $('#gmBack').onclick = closeGame;
  // capture: the menu up means nothing else is, so this Escape (or the phone's Back, backkey.js) is the menu's alone
  addEventListener('keydown', (e) => { if (e.code !== 'Escape' || $('#gamemenu').hidden) return; e.preventDefault(); e.stopImmediatePropagation(); closeGame(); }, true);
  function openSheet(s) {
    $('#hsKick').textContent = s.kick; $('#hsTitle').textContent = s.label; $('#hsText').textContent = s.text;
    // UC-SBF32 1/5: the Gate shows what rides the next fight; the Pit shows the slip it holds
    const box = $('#hsChips'), c = chips(), html = s.id === 'gate' ? chipHtml('') + (c.note && (c.bet || c.loadout) ? `<em>${escH(c.note)}</em>` : '') : s.id === 'pit' ? chipHtml('', false) : '';
    box.innerHTML = html; box.hidden = !html;
    for (const g of document.querySelectorAll('#hubsheet .hsg')) g.hidden = g.dataset.st !== s.id;
    if (s.id === 'gate' && lobby.partyN > 1) $('#hsText').textContent = 'You are in a party. To fight together, use FIND MATCH in the street. SOLO leaves your party behind.';
    setNet(net, why); show('#hubsheet');
  }
  const back = () => home();
  $('#hsBack').onclick = back;
  $('#hubAct').onclick = () => { if (!act()) lobby.act.emote(); };

  /* ---------------- UC-HUB 5: the pause sheet ---------------- */
  function openPause() { show('#hubpause'); }
  $('#hubMenu').onclick = openPause;
  $('#hpResume').onclick = back;
  $('#hpQuit').onclick = () => toTitle();
  // the settings card was closed (menus.js stBack): back to where it was opened from
  function settingsClosed() { if (app.role === 'lobby' && lobby.open) home(); }
  addEventListener('keydown', (e) => {
    if (e.code !== 'Escape' || e.defaultPrevented || e.target.tagName === 'INPUT') return;   // defaultPrevented: this Esc just opened the sheet (lobby.js)
    if (!$('#hubsheet').hidden) { e.preventDefault(); back(); } else if (!$('#hubpause').hidden) { e.preventDefault(); back(); }
  });

  /* ---------------- UC-HUB 1a: online or not ---------------- */
  function setNet(state, reason = '') {
    net = state; why = reason; const on = state === 'online';
    $('#lobby').classList.toggle('offline', !on);
    const chip = $('#hubChip'); chip.textContent = {online: 'ONLINE', connecting: 'CONNECTING…', offline: 'OFFLINE', off: 'OFFLINE'}[state]; chip.className = state;
    chip.title = on ? 'Other players walk here with you.' : state === 'connecting' ? 'Dialling the lobby server.' : 'Solo hub: ' + (reason || 'the lobby server is not reached from here.');
    for (const b of document.querySelectorAll('#hubsheet [data-online]')) b.disabled = !on;
    // aaa-dev-speak: a short badge, and only on a sheet that has online buttons
    $('#hsWhy').textContent = on || !document.querySelector('#hubsheet .hsg:not([hidden]) [data-online]') ? '' : state === 'connecting' ? 'CONNECTING…' : 'OFFLINE';
  }
  function dial() {
    if (mode === 'off') { setNet('off', 'offline mode'); return; }
    setNet('connecting');
    lobby.goOnline().then(() => setNet('online'), (e) => { if (!lobby.open) return; setNet('offline', e.message); lobby.note('Offline hub: ' + e.message); });
  }

  /* ---------------- UC-HUB 1: the title press, entering and leaving ---------------- */
  function enter({at = 'last', ch = null, msg = ''} = {}) {
    anim = null; auto = null; fadeEl.style.opacity = 0; inGame = false; inside = null; cab = null;
    if (!lobby) throw new Error('hub: no lobby bound');
    lobby.setFocus(0, 0, 0);   // coming back from a fight, the lean was never released, so the camera sat low and did not follow the hero
    const c = ch != null ? ch : hubHero(save.data.picks, usable);
    if (ch != null && save.data.picks.lobbyHero !== ch) { save.data.picks.lobbyHero = ch; save.save('lobby hero'); }
    app.role = 'lobby'; app.mode = 'hub';
    // at: 'last' (the spot left), 'start', a cabinet id (in front of it), 'game' or Boss Ripper's id (its menu), or a screen id of the game
    const game = at === 'game' || at === BOSS_ID || !!byId[at], spot = game ? boss : PLACED.find((s) => s.cab.id === at);
    const pos = spot ? {x: spot.front.x, z: spot.front.z, f: Math.PI} : at === 'start' ? SPAWN.start : (last || SPAWN.start);
    build(); timing.enter = performance.now(); timing.hero = 0; timing.ms = null;
    lobby.enterLocal(c, pos); show('#lobby'); prompt();
    if (byId[at]) open(at); else if (game) showMenu(msg); else if (msg) lobby.note(msg);
    dial();
  }
  function titlePress() {
    if ($('#title').hidden || document.body.classList.contains('cin-fly') || app.role !== 'menu') return;
    timing.press = performance.now(); const at = titleAt; titleAt = 'last'; enter({at});
  }
  addEventListener('keydown', (e) => {
    if ($('#title').hidden || e.repeat || e.ctrlKey || e.metaKey || e.altKey || SKIP_KEY.test(e.code) || e.target.tagName === 'INPUT') return;
    if (!document.body.classList.contains('cin-fly')) { e.preventDefault(); titlePress(); }
  });
  $('#title').addEventListener('pointerdown', (e) => { if (e.target.closest('#gfx')) return; if (e.button === 0 || e.pointerType !== 'mouse') titlePress(); });   // picking Low / High is not a press to play
  $('#bEnter').onclick = titlePress; $('#bContinue').onclick = titlePress;
  // a fight starts (main.js startLocal / becomeGuest): the hub's link closes; the spot is kept for the way back
  function suspend() { if (arcade) arcade.game.close(); if (lobby && lobby.open) lobby.leave(); setNet('off'); }
  // face 'arcade': the front door; 'game': Boss Ripper's own title (its intro flight plays over it), and the press lands on its menu
  function toTitle(face = 'arcade') { if (lobby.open) lobby.leave(); app.role = 'menu'; app.mode = null; inGame = false; inside = null; titleAt = face === 'game' ? 'game' : 'last'; $('#title').dataset.face = face; $('#status').textContent = ''; show('#title'); }

  /* ---------------- UC-HUB 3b: the gamepad (main.js frame calls tick every frame) ---------------- */
  const pp = {};
  function tick(dt = 0) {
    stepAnim(Math.min(dt, 0.1));
    if (arcade && arcade.game.cab) return false;   // lobby-cabs: the gamepad is the game's
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    let moved = false;
    for (const g of pads) {
      const B = (n) => !!(g.buttons[n] && g.buttons[n].pressed), p = pp[g.index] || (pp[g.index] = {}), a = B(0), st = B(9);
      if (!$('#title').hidden && ((a && !p.a) || (st && !p.s))) titlePress();
      else if (app.role === 'lobby' && lobby.open && !$('#lobby').hidden) {
        const dz = (v) => Math.abs(v) > 0.2 ? v : 0, x = dz(g.axes[0] || 0), z = dz(g.axes[1] || 0);
        if (x || z || p.mv) { lobby.setPad(x, z); p.mv = !!(x || z); moved = moved || p.mv; }
        if (a && !p.a && anim) skip(null); else if (a && !p.a && !act()) lobby.act.emote();
        if (st && !p.s) openPause();
      } else if (!$('#hubpause').hidden && st && !p.s) back();
      p.a = a; p.s = st;
    }
    return moved;
  }

  // lobby.js calls these (createLobby {hub})
  const hooks = {layout: hubLayout(), onEsc: openPause, onAct: act, onFrame, pick, onShow, onInvite, over: (id) => OVER.has(id), onLost: (w) => { setNet('offline', w); lobby.note('Offline hub: ' + w); }};
  // a screen that is a panel inside the hub card (the casino floor, the trainer) calls this when the panel closes: back to the game's menu
  function leftStation() { if (inside) home(); }
  // UC-SBF32 4/6: showing the hub card for such a panel: it is not the game being closed
  function showInside(id) { panel = true; show(id); panel = false; }
  const api = {hooks, bind(l) { lobby = l; }, leftStation, showInside, enter, titlePress, toTitle, suspend, open, openGame, closeGame, home, openSheet, openPause, settingsClosed, setNet, tick,
    // UC-HUB 2: the bets branch wires the Pit with one line: hub.registerPit(({back}) => { ...open the pit... })
    registerPit(fn) { api.registerStation('pit', fn); },
    // the versus branch: hub.registerVersus(({back}) => openVersusSetup()); the Versus Arena opens it instead of its OPENS SOON sheet
    registerVersus(fn) { api.registerStation('versus', fn); },
    registerStation(id, fn) { if (!byId[id]) throw new Error('hub: no station ' + id); if (typeof fn !== 'function') throw new Error('hub.registerStation wants a function'); hooked[id] = fn; },
    get mode() { return mode; }, get net() { return net; }, get near() { return cab && cab.cab.id; }, get inGame() { return inGame; }, get anim() { return anim && anim.kind; }, get inside() { return inside; }, get last() { return last; }, timing, get models() { return h3d && h3d.state; }};
  window.__sbfHub = api;
  return api;
}
