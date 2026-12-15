// UC-HUB (polish/UC_HUB.md): the walk-around hub is the home screen. The title card waits for one press; the press drops the player's
// hero into the Rift Walk (lobby.js) at once, with no server, and every menu of the game is a STATION round it (hubstations.js). Walking
// into a station's reach shows the prompt; the action opens the screen that already exists (main.js registers them as `actions`), and
// closing it comes back to the same spot. The lobby server is dialled after the hero stands; when it answers, the other players appear.
//
// This file owns: the title press (UC-HUB 1), entering and leaving the hub, the reach and the prompt (3), the labels (2), the station
// sheets and the pause sheet (5), the gamepad (3b), the online state (1a) and the Pit's hook for the bets branch.
import {STATIONS, byId, SPAWN, stationAt, buildStations, hubLayout, netMode} from './hubstations.js';
export {netMode};
import {createHub3d} from './hub3d.js';
import {createStreetArcade} from './hubarcade.js';   // lobby-cabs
import {DETAIL} from './detail.js';
import {ROSTER} from './sim.js';
import {save} from './save.js';

// the cards that open over the hub with the hub still drawn behind them (lobby.js screen())
// (not #shop: shop3d.js draws its own scene, and the hub's two lights would make the light count differ, which recompiles every material)
export const OVER = new Set(['#hubsheet', '#hubpause', '#profile', '#credits', '#mods', '#settings']);
// UC-HUB 1: the hero a player walks in with: the last hub hero, else the last picked hero, else the first unlocked one
export function hubHero(picks, usable) {
  for (const c of [picks.lobbyHero, picks.hero]) if (Number.isInteger(c) && c >= 0 && c < ROSTER.length && usable(c)) return c;
  const i = ROSTER.findIndex((_, k) => usable(k)); if (i < 0) throw new Error('hub: no hero is unlocked'); return i;
}
const SKIP_KEY = /^(Tab|Escape|Shift.*|Control.*|Alt.*|Meta.*|OS.*|F\d+|CapsLock|NumLock|ScrollLock|PrintScreen|ContextMenu|Pause)$/;

// chips(): UC-SBF32 1/5, what is set up for the next fight: {bet: 'slip text' or '', loadout: 'loadout text' or '', note: 'what applies where'}
export function createHub({view, show, app, sfx, usable, actions, chips = () => ({bet: '', loadout: '', note: ''}), onModels = () => {}, onNear = () => {}}) {
  const $ = (s) => document.querySelector(s), coarse = () => !document.body.classList.contains('desk');
  const mode = netMode(location.search, !!navigator.webdriver);
  const hooked = {};   // station id -> the function another branch registered for it (the Pit: bets; the Versus Arena: versus)
  let lobby = null, built = null, h3d = null, near = null, last = null, net = 'off', why = '', labels = [];
  let auto = null, anim = null, inside = null, panels = [];   // UC-HUB 3a: the station a click is walking to; 3b/3c: the walk-in or walk-out playing; the station we are in
  let arcade = null, cab = null, muted = false, walked = 0;   // lobby-cabs: the machines in the street, the one in reach, the sound before a game
  const fadeEl = document.createElement('div'); fadeEl.id = 'hubFade'; document.body.appendChild(fadeEl);
  const timing = {press: 0, enter: 0, hero: 0, ms: null};   // UC-HUB 1: press to the hero standing in the hub, measured (hub_tour.py reads it)

  /* ---------------- the stations (built once, into the lobby's hub group) ---------------- */
  function build() {
    if (built) return; const T = view.showcase.THREE;
    built = buildStations(T, lobby.root, {plats: false});
    arcade = createStreetArcade(T, lobby.root, {high: DETAIL === 'high',
      // the town stands still and silent under a game, and comes back as it was
      onOpen() { lobby.pause(true); muted = view.audio.muted; view.audio.muted = true; const ac = view.AC(); if (ac) ac.suspend(); },
      onClose() { lobby.pause(false); view.audio.muted = muted; const ac = view.AC(); if (ac) ac.resume(); cab = null; near = null; prompt(); }});
    h3d = createHub3d({view, groups: built.groups, onReady: onModels});
    const box = $('#hubLabels'); box.innerHTML = '';
    panels = [...document.querySelectorAll('#lobby .lp, #hubAct, #lStick')];
    labels = STATIONS.map((s) => { const el = document.createElement('div'); el.className = 'hlabel'; el.textContent = s.label; el.dataset.st = s.id; el.onclick = () => goStation(s.id); box.appendChild(el); return {s, el, w: 0, h: 0}; });
  }
  const tp = new view.showcase.THREE.Vector3();
  // UC-HUB 2: the floating labels, projected each frame; a nearer station wins when two would overlap, the far one fades
  // the spots a crowded label may take round its own, nearest first: [label widths x 0.6, two label heights]
  const OFFS = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, -2], [0, 2], [-1, -2], [1, -2], [-1, 2], [1, 2], [-2, 0], [2, 0]];
  function drawLabels(a) {
    const W = innerWidth, H = innerHeight, cam = view.showcase.camera, O = lobby.ORG, placed = [], small = W < 560 || H < 470;
    // the hub's own panels (party, top bar, buttons, prompt, stick) count as placed: a label is never drawn under one
    for (const el of panels) { if (el.hidden || !el.offsetParent && getComputedStyle(el).position !== 'fixed') continue; const r = el.getBoundingClientRect(); if (r.width && r.height) placed.push({l: r.left, t: r.top, r: r.right, b: r.bottom}); }
    const order = labels.map((L) => ({L, d: a ? Math.hypot(L.s.land.x - a.x, L.s.land.z - a.z) : 0})).sort((p, q) => p.d - q.d);
    for (const {L, d} of order) {
      tp.set(L.s.land.x + O[0], L.s.labelY, L.s.land.z + O[2]).project(cam);
      let on = tp.z < 1 && Math.abs(tp.x) < 1.05 && Math.abs(tp.y) < 1.05;
      if (on) {
        if (L.s.id === 'gate') { const n = lobby.gateNote(); if (n !== (L.el.dataset.sub || '')) { L.el.dataset.sub = n; L.w = 0; } }   // aaa-hub-labels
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
        else { x = spot[0]; y = spot[1]; placed.push({l: x - L.w / 2, t: y, r: x + L.w / 2, b: y + L.h, lab: true}); L.el.style.transform = `translate(${x - L.w / 2}px,${y}px)`; L.el.style.opacity = d < 9 ? 1 : d > 24 ? 0.62 : 1 - (d - 9) / 15 * 0.38; }
      }
      L.el.style.display = on ? '' : 'none'; L.el.classList.toggle('on', near === L.s);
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
      const s = stationAt(a.x, a.z);
      if (s !== near) { near = s; prompt(); if (s && (s.id === 'armory' || s.id === 'pit' || s.id === 'training' || s.id === 'workshop')) h3d.greet(s.id); /* the keeper, the bookie and the coach wave */ if (s) { sfx.play('station'); onNear(s.id); } }
      const c = s ? null : arcade.at(a.x, a.z);   // lobby-cabs: a machine in reach
      if (c !== cab) { cab = c; prompt(); if (c) sfx.play('station'); }
      // UC-HUB 3a: a clicked station is entered on arrival; a key, stick or new click on the floor takes the walk back
      if (auto) { if (auto.cab) { if (cab === auto) { auto = null; play(cab); } else if (!lobby.target) { const g = auto; auto = null; if (cab) play(g); } }
        else if (near === auto) { const g = auto; auto = null; open(g.id); } else if (!lobby.target) auto = null; }
    }
    drawLabels(a);
  }
  // UC-HUB 3 / 3a: the prompt. Desktop: a pill over the button bar while a station is in reach. Touch: one big action button that is
  // always there (it waves when nothing is in reach).
  function prompt() {
    const b = $('#hubAct');
    if (near) { b.innerHTML = (coarse() ? '' : '<kbd>E</kbd> ') + '<span>' + near.verb + '</span>' + (near.id === 'gate' ? chipHtml('hc') : ''); b.hidden = false; b.classList.add('st'); b.dataset.st = near.id; }
    else if (cab) { b.innerHTML = (coarse() ? '' : '<kbd>E</kbd> ') + '<span>PLAY ' + escH(cab.cab.title) + '</span>' + (cab.cab.preAlpha ? '<span class="hc">PRE-ALPHA</span>' : '') + (cab.cab.about ? '<span class="hc lo">' + escH(cab.cab.about) + '</span>' : ''); b.hidden = false; b.classList.add('st'); b.dataset.st = 'cabinet'; }
    else { b.innerHTML = '<span>WAVE</span>'; b.hidden = !coarse(); b.classList.remove('st'); delete b.dataset.st; }
  }
  // lobby-cabs: start a machine's game over the town
  function play(s) { sfx.play('ui_confirm'); auto = null; lobby.halt(); arcade.game.open(s.cab); }
  // a click or tap on a machine: walk to its front, then play
  function goCabinet(s) {
    if (anim || !lobby.open) return;
    if (cab === s) { play(s); return; }
    auto = s; lobby.walkTo(s.front.x, s.front.z);
  }
  // UC-SBF32 1/5: the bet chip and the loadout chip on the Boss Gate's prompt and sheet
  const escH = (t) => String(t).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  function chipHtml(cls, lo = true) { const c = chips(); return (c.bet ? `<span class="${cls}" data-chip="bet">${escH(c.bet)}</span>` : '') + (lo && c.loadout ? `<span class="${cls} lo" data-chip="loadout">${escH(c.loadout)}</span>` : ''); }
  // UC-HUB 3: use the station in reach; false when there is none (lobby.js then waves on E)
  function act() { if (near) { open(near.id); return true; } if (cab) { play(cab); return true; } return false; }
  // UC-HUB 3a: a click or tap on a station's building or label: walk to its door by yourself, then go in
  function goStation(id) {
    const s = byId[id]; if (!s) throw new Error('hub: no station ' + id);
    if (anim || !lobby.open) return;
    if (near === s) { open(id); return; }
    auto = s; lobby.walkTo(s.door.x, s.door.z);
  }
  function pick(ray) {
    if (!built) return false; const h = ray.intersectObjects([...arcade.picks, ...built.picks], false)[0];
    if (!h) return false; if (h.object.userData.cab) goCabinet(h.object.userData.cab); else goStation(h.object.userData.station); return true;
  }
  // UC-HUB 3b: going in. The camera leans to the door and the screen fades, under 0.6 s in all (IN + FADE_OUT); a press skips it
  const IN = 0.3, FADE_OUT = 0.1, OUT = 0.45;   // seconds of wall clock, so a slow frame cannot stretch them
  const ease = (u) => u * u * (3 - 2 * u), clamp = (u) => Math.max(0, Math.min(1, u));
  function open(id) {
    const s = byId[id]; if (!s) throw new Error('hub: no station ' + id);
    if (anim && anim.kind === 'in') return;
    sfx.play('ui_confirm'); auto = null; lobby.halt();
    anim = {kind: 'in', s, t: 0, armed: false, t0: performance.now()};
  }
  function enterNow(s) {
    inside = s.id; const id = s.id;
    if (hooked[id]) { hooked[id]({back: () => show('#lobby')}); return; }   // a registered station opens its own screen
    if (s.open === 'sheet') { openSheet(s); return; }
    if (!actions[id]) throw new Error('hub: nothing registered for the ' + id + ' station');
    actions[id]();
  }
  function finishIn() {
    const a = anim; if (!a || a.kind !== 'in') return;
    anim = {kind: 'fadeout', t: 0, t0: a.t0, s: a.s, ts: performance.now()}; fadeEl.style.opacity = 1;
    enterNow(a.s); timing.walkIn = Math.round(performance.now() - a.t0);   // the press to the station's screen being up (under the fade)
  }
  // UC-HUB 3c: coming back out (lobby.js screen('#lobby') -> onShow): the hero stands outside the same door, facing the plaza, and the
  // camera leans back out of the door while the screen fades up
  function onShow(id) {
    if (id !== '#lobby' || !inside || !lobby.open) return;
    const s = byId[inside]; inside = null;
    lobby.place(s.door.x, s.door.z, s.yaw);
    lobby.setFocus(s.door.x, s.door.z, 1); fadeEl.style.opacity = 1; anim = {kind: 'out', s, t: 0, t0: performance.now(), armed: false};
  }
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
  function openSheet(s) {
    $('#hsKick').textContent = s.kick; $('#hsTitle').textContent = s.label; $('#hsText').textContent = s.text;
    // UC-SBF32 1/5: the Gate shows what rides the next fight; the Pit shows the slip it holds
    const box = $('#hsChips'), c = chips(), html = s.id === 'gate' ? chipHtml('') + (c.note && (c.bet || c.loadout) ? `<em>${escH(c.note)}</em>` : '') : s.id === 'pit' ? chipHtml('', false) : '';
    box.innerHTML = html; box.hidden = !html;
    for (const g of document.querySelectorAll('#hubsheet .hsg')) g.hidden = g.dataset.st !== s.id;
    if (s.id === 'gate' && lobby.partyN > 1) $('#hsText').textContent = 'You are in a party. To fight together, walk into the gate. SOLO leaves your party behind.';
    setNet(net, why); show('#hubsheet');
  }
  const back = () => { show('#lobby'); };
  $('#hsBack').onclick = back;
  $('#hubAct').onclick = () => { if (!act()) lobby.act.emote(); };

  /* ---------------- UC-HUB 5: the pause sheet ---------------- */
  function openPause() { show('#hubpause'); }
  $('#hubMenu').onclick = openPause;
  $('#hpResume').onclick = back;
  $('#hpQuit').onclick = () => toTitle();
  // the settings card was closed (menus.js stBack): back to where it was opened from
  function settingsClosed() { if (app.role === 'lobby' && lobby.open) show('#lobby'); }   // UC-SBF32 3: settings open only from the Shrine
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
    anim = null; auto = null; fadeEl.style.opacity = 0; if (at !== 'last') inside = null;
    if (!lobby) throw new Error('hub: no lobby bound');
    lobby.setFocus(0, 0, 0);   // a fight starts from inside a station sheet with the camera still leaning to its door (focus.k 1); coming back (results, leave, training) the lean was never released, so the camera sat low and did not follow the hero
    const c = ch != null ? ch : hubHero(save.data.picks, usable);
    if (ch != null && save.data.picks.lobbyHero !== ch) { save.data.picks.lobbyHero = ch; save.save('lobby hero'); }
    app.role = 'lobby'; app.mode = 'hub';
    // at: 'gate' (after a fight), 'start', 'last' (the spot left), or a station id (outside its door, facing the plaza)
    const st = byId[at] && at !== 'gate' ? byId[at] : null;
    const pos = st ? {x: st.door.x, z: st.door.z, f: st.yaw} : at === 'gate' ? SPAWN.gate : at === 'start' ? SPAWN.start : (last || SPAWN.start);
    build(); timing.enter = performance.now(); timing.hero = 0; timing.ms = null; near = null;
    lobby.enterLocal(c, pos); show('#lobby'); prompt();
    if (msg) lobby.note(msg);
    dial();
  }
  function titlePress() {
    if ($('#title').hidden || document.body.classList.contains('cin-fly') || app.role !== 'menu') return;
    timing.press = performance.now(); enter({at: 'last'});
  }
  addEventListener('keydown', (e) => {
    if ($('#title').hidden || e.repeat || e.ctrlKey || e.metaKey || e.altKey || SKIP_KEY.test(e.code) || e.target.tagName === 'INPUT') return;
    if (!document.body.classList.contains('cin-fly')) { e.preventDefault(); titlePress(); }
  });
  $('#title').addEventListener('pointerdown', (e) => { if (e.target.closest('#gfx')) return; if (e.button === 0 || e.pointerType !== 'mouse') titlePress(); });   // picking Low / High is not a press to play
  $('#bEnter').onclick = titlePress; $('#bContinue').onclick = titlePress;
  // a fight starts (main.js startLocal / becomeGuest): the hub's link closes; the spot is kept for the way back
  function suspend() { if (arcade) arcade.game.close(); if (lobby && lobby.open) lobby.leave(); setNet('off'); }
  function toTitle() { if (lobby.open) lobby.leave(); app.role = 'menu'; app.mode = null; $('#status').textContent = ''; show('#title'); }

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
  const hooks = {layout: hubLayout(), onEsc: openPause, onAct: act, onFrame, pick, onShow, over: (id) => OVER.has(id), onLost: (w) => { setNet('offline', w); lobby.note('Offline hub: ' + w); }};
  // a station that opens a panel inside the hub card (the Pit's hall) calls this when the panel closes: the walk-out plays
  function leftStation() { onShow('#lobby'); }
  // UC-SBF32 4/6: a sheet's button opens a panel inside the hub card (the coin games, the trainer): the hub card comes back WITHOUT the walk-out,
  // which plays when that panel closes (leftStation)
  function showInside(id) { const k = inside; inside = null; show(id); inside = k; }
  const api = {hooks, bind(l) { lobby = l; }, leftStation, showInside, enter, titlePress, toTitle, suspend, open, goStation, openSheet, openPause, settingsClosed, setNet, tick,
    // UC-HUB 2: the bets branch wires the Pit with one line: hub.registerPit(({back}) => { ...open the pit... })
    registerPit(fn) { api.registerStation('pit', fn); },
    // the versus branch: hub.registerVersus(({back}) => openVersusSetup()); the Versus Arena opens it instead of its OPENS SOON sheet
    registerVersus(fn) { api.registerStation('versus', fn); },
    registerStation(id, fn) { if (!byId[id]) throw new Error('hub: no station ' + id); if (typeof fn !== 'function') throw new Error('hub.registerStation wants a function'); hooked[id] = fn; },
    get mode() { return mode; }, get net() { return net; }, get near() { return near && near.id; }, get anim() { return anim && anim.kind; }, get inside() { return inside; }, get last() { return last; }, timing, get models() { return h3d && h3d.state; }};
  window.__sbfHub = api;
  return api;
}
