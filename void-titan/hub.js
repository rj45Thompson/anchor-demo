// UC-HUB (polish/UC_HUB.md): the walk-around hub is the home screen. The title card waits for one press; the press drops the player's
// hero into the Rift Walk (lobby.js) at once, with no server, and every menu of the game is a STATION round it (hubstations.js). Walking
// into a station's reach shows the prompt; the action opens the screen that already exists (main.js registers them as `actions`), and
// closing it comes back to the same spot. The lobby server is dialled after the hero stands; when it answers, the other players appear.
//
// This file owns: the title press (UC-HUB 1), entering and leaving the hub, the reach and the prompt (3), the labels (2), the station
// sheets and the pause sheet (5), the gamepad (3b), the online state (1a) and the Pit's hook for the bets branch.
import {STATIONS, byId, SPAWN, stationAt, walksIn, buildStations, hubLayout} from './hubstations.js';
import {netMode} from './records.js';
import {createHub3d} from './hub3d.js';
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
// the arcade (the parent page) and the way back to it: its address stands the player at this game's cabinet; ?server= and ?offline travel with the player
export const ARCADE = '../arcade/';
const BOOT = typeof location !== 'undefined' ? location.search : '';   // as the page opened: a room rewrites the address
export function arcadeUrl(search = BOOT, at = 'bossripper') {
  const q = new URLSearchParams(search), k = new URLSearchParams({at});
  for (const n of ['server', 'offline']) if (q.has(n)) k.set(n, q.get(n));
  return ARCADE + '?' + k;
}
const SKIP_KEY = /^(Tab|Escape|Shift.*|Control.*|Alt.*|Meta.*|OS.*|F\d+|CapsLock|NumLock|ScrollLock|PrintScreen|ContextMenu|Pause)$/;

// chips(): UC-SBF32 1/5, what is set up for the next fight: {bet: 'slip text' or '', loadout: 'loadout text' or '', note: 'what applies where'}
export function createHub({view, show, app, sfx, usable, actions, chips = () => ({bet: '', loadout: '', note: ''}), onModels = () => {}, onNear = () => {}, intro = null, onSheet = () => {}}) {
  const $ = (s) => document.querySelector(s), coarse = () => !document.body.classList.contains('desk');
  const mode = netMode(location.search, !!navigator.webdriver);
  const hooked = {};   // station id -> the function another branch registered for it (the Pit: bets; the Versus Arena: versus)
  let armed = false, prevPos = null, dwell = 0;
  let lobby = null, built = null, h3d = null, near = null, last = null, net = 'off', why = '', labels = [];
  let auto = null, anim = null, inside = null, panels = [];   // UC-HUB 3a: the station a click is walking to; 3b/3c: the walk-in or walk-out playing; the station we are in
  const fadeEl = document.createElement('div'); fadeEl.id = 'hubFade'; document.body.appendChild(fadeEl);
  let stepD = 0;
  let holdT0 = 0;   // when the entry cover went up, until the town's models stand
  const night = sfx.loop('amb_town_night'), SHOPS_WITH_BELL = new Set(['armory', 'pit', 'training', 'workshop']);   // a shop door rings its bell
  const timing = {press: 0, enter: 0, hero: 0, ms: null};   // UC-HUB 1: press to the hero standing in the hub, measured (hub_tour.py reads it)

  /* ---------------- the stations (built once, into the lobby's hub group) ---------------- */
  function build() {
    if (built) return; const T = view.showcase.THREE;
    built = buildStations(T, lobby.root, {plats: false});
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
    {let hint = false; try { hint = localStorage.getItem('brp-shop-hint') === '1'; } catch (_) {} for (const L of labels) L.el.classList.toggle('glow', hint && L.s.id === 'armory'); }   // after a loss with gold and empty slots: the shop door glows until you walk in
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
    night.set(1, 1);   // the town's own night bed under the village recording; sfx holds it silent while muted
    built.tick(dt, t); h3d.tick(dt);
    if (a) {
      if (last && a.m) { stepD += Math.hypot(a.x - last.x, a.z - last.z); if (stepD >= 1.4) { stepD = 0; sfx.play('town_step'); } } else stepD = 0;   // every other footfall of the walking hero
      last = {x: a.x, z: a.z, f: a.tf};
      if (a.hero && !timing.hero) { timing.hero = performance.now(); timing.ms = timing.press ? Math.round(timing.hero - timing.press) : null; try { if (sessionStorage.getItem('brp-go-armory')) { sessionStorage.removeItem('brp-go-armory'); setTimeout(() => goStation('armory'), 500); } } catch (_) {} }   // TO THE ARMORY on a loss card: walk in as soon as the hero stands
      if (holdT0 && (performance.now() - holdT0 > 8000 || Object.values(h3d.state).every((v) => v === 'ready' || v === 'failed')) && !anim) { holdT0 = 0; fadeEl.style.opacity = 0; }   // the town stands: lift the picture
      if (a.hero) h3d.pump(a.x, a.z);   // UC-HUB perf: model stations load only after the hero stands, nearest first
      const s = stationAt(a.x, a.z);
      dwell = s && a.m && Math.abs(a.x - s.door.x) <= s.inner.hx && a.z <= s.door.z + s.inner.zf ? dwell + dt : 0;
      if (!s) armed = true;   // out of every doorway again: walking in opens the next one
      else if (walksIn(s, prevPos, a, a.m, armed, dwell) && !anim && !auto) { armed = false; dwell = 0; prevPos = {x: a.x, z: a.z}; open(s.id); }
      else if (anim) armed = false;
      prevPos = {x: a.x, z: a.z};
      if (s !== near) { near = s; prompt(); if (s && (s.id === 'armory' || s.id === 'pit' || s.id === 'training' || s.id === 'workshop')) { h3d.greet(s.id); sfx.play('npc_greet'); } /* the keeper, the bookie and the coach wave */ if (s) { sfx.play('ui_click'); onNear(s.id); } }
      // UC-HUB 3a: a clicked station is entered on arrival; a key, stick or new click on the floor takes the walk back
      if (auto) { if (near === auto) { const g = auto; auto = null; open(g.id); } else if (!lobby.target) auto = null; }
    }
    drawLabels(a); drawGuides(a);
  }
  // the way to the Boss Gate and to the first shop not yet visited: a small arrow at the screen edge while that door is out of sight, gone once it is in view
  const SEEN_KEY = 'brp-town-visited', GUIDE_SHOPS = ['armory', 'pit', 'training'];
  const seen = (() => { try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY)) || []); } catch (_) { return new Set(); } })();
  const arrows = {}, gp = new view.showcase.THREE.Vector3();
  function arrow(key, text) {
    if (arrows[key]) return arrows[key];
    const el = document.createElement('div'); el.className = 'harrow'; el.innerHTML = '<i></i><span>' + text + '</span>'; el.hidden = true; $('#hubLabels').appendChild(el); return (arrows[key] = el);
  }
  function guide(key, st, a, text) {
    const el = arrow(key, text); if (!st || !a) { el.hidden = true; return; }
    el.onclick = () => goStation(st.id);   // tapping the arrow walks the hero there and goes in
    const cam = view.showcase.camera, O = lobby.ORG; gp.set(st.land.x + O[0], 2.2, st.land.z + O[2]).project(cam);
    if (gp.z < 1 && Math.abs(gp.x) < 1.02 && Math.abs(gp.y) < 1.02) { el.hidden = true; return; }
    const left = st.land.x < a.x; el.hidden = false; el.dataset.side = left ? 'l' : 'r';
    el.style.top = (key === 'gate' ? 38 : 56) + '%';
  }
  function drawGuides(a) {
    const next = GUIDE_SHOPS.find((id) => !seen.has(id));
    guide('gate', byId.gate, a, 'BOSS GATE'); guide('shop', next ? byId[next] : null, a, next ? byId[next].label : '');
    if (next && arrows.shop) arrows.shop.querySelector('span').textContent = byId[next].label;
  }

  // UC-HUB 3 / 3a: the prompt. Desktop: a pill over the button bar while a station is in reach. Touch: one big action button that is
  // always there (it waves when nothing is in reach).
  function prompt() {
    const b = $('#hubAct');
    if (near) { b.innerHTML = (coarse() ? '' : '<kbd>E</kbd> ') + '<span>' + near.verb + '</span>' + (near.id === 'gate' ? chipHtml('hc') : ''); b.hidden = false; b.classList.add('st'); b.dataset.st = near.id; }
    else { b.innerHTML = '<span>WAVE</span>'; b.hidden = !coarse(); b.classList.remove('st'); delete b.dataset.st; }
  }
  // UC-SBF32 1/5: the bet chip and the loadout chip on the Boss Gate's prompt and sheet
  const escH = (t) => String(t).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  function chipHtml(cls, lo = true) { const c = chips(); return (c.bet ? `<span class="${cls}" data-chip="bet">${escH(c.bet)}</span>` : '') + (lo && c.loadout ? `<span class="${cls} lo" data-chip="loadout">${escH(c.loadout)}</span>` : ''); }
  // UC-HUB 3: use the station in reach; false when there is none (lobby.js then waves on E)
  function act() { if (near) { open(near.id); return true; } return false; }
  // UC-HUB 3a: a click or tap on a station's building or label: walk to its door by yourself, then go in
  function goStation(id) {
    const s = byId[id]; if (!s) throw new Error('hub: no station ' + id);
    if (anim || !lobby.open) return;
    if (near === s) { open(id); return; }
    auto = s; lobby.walkTo(s.door.x, s.door.z);
  }
  function pick(ray) {
    if (!built) return false; const h = ray.intersectObjects(built.picks, false)[0];
    if (!h) return false; goStation(h.object.userData.station); return true;
  }
  // UC-HUB 3b: going in. The camera leans to the door and the screen fades, under 0.6 s in all (IN + FADE_OUT); a press skips it
  const IN = 0.3, FADE_OUT = 0.1, OUT = 0.45;   // seconds of wall clock, so a slow frame cannot stretch them
  const ease = (u) => u * u * (3 - 2 * u), clamp = (u) => Math.max(0, Math.min(1, u));
  function open(id) {
    const s = byId[id]; if (!s) throw new Error('hub: no station ' + id);
    if (anim && anim.kind === 'in') return;
    sfx.play('ui_door'); if (SHOPS_WITH_BELL.has(id)) sfx.play('ui_shop_bell'); auto = null; lobby.halt();
    anim = {kind: 'in', s, t: 0, armed: false, t0: performance.now()};
  }
  function enterNow(s) {
    inside = s.id; const id = s.id; if (id === 'armory') { try { localStorage.removeItem('brp-shop-hint'); } catch (_) {} } if (!seen.has(id)) { seen.add(id); try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seen])); } catch (_) {} }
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
    const s = byId[inside]; inside = null; sfx.play('ui_door');   // the shop door closes behind you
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
    if (s.id === 'gate' && lobby.partyN > 1) $('#hsText').textContent = 'You are in a party. To fight together, press FIND MATCH. SOLO leaves your party behind.';
    onSheet(s.id); setNet(net, why); show('#hubsheet');
  }
  const back = () => { show('#lobby'); };
  $('#hsBack').onclick = back;
  $('#hubAct').onclick = () => { if (!act()) lobby.act.emote(); };

  /* ---------------- UC-HUB 5: the pause sheet ---------------- */
  function openPause() { show('#hubpause'); }
  $('#hubMenu').onclick = openPause;
  $('#hpResume').onclick = back;
  $('#hpQuit').onclick = () => toTitle();
  $('#hpArcade').onclick = () => { sfx.play('ui_click'); location.replace(arcadeUrl()); };
  // the settings card was closed (menus.js stBack): back to where it was opened from
  function settingsClosed() { if (app.role === 'lobby' && lobby.open) show('#lobby'); }   // UC-SBF32 3: settings open only from the Shrine
  addEventListener('keydown', (e) => {
    if (e.code !== 'Escape' || e.defaultPrevented || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;   // defaultPrevented: this Esc just opened the sheet (lobby.js)
    if (!$('#hubsheet').hidden) { e.preventDefault(); back(); } else if (!$('#hubpause').hidden) { e.preventDefault(); back(); }
  });

  /* ---------------- UC-HUB 1a: online or not ---------------- */
  function setNet(state, reason = '') {
    net = state; why = reason; const on = state === 'online';
    $('#lobby').classList.toggle('offline', !on);
    // nothing says OFFLINE: the chip shows only while online (or dialling), and an online button pressed without a link says so itself
    const chip = $('#hubChip'); chip.hidden = !(on || state === 'connecting'); chip.textContent = on ? 'ONLINE' : 'CONNECTING…'; chip.className = state;
    chip.title = on ? 'Other players walk here with you.' : 'Dialling the lobby server.';
    $('#hsWhy').textContent = '';
  }
  // an online button without a link: no fault badge, just a line under the buttons, and a new try at the lobby
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#hubsheet [data-online]'); if (!b || net === 'online') return;
    e.preventDefault(); e.stopImmediatePropagation();
    $('#hsWhy').textContent = net === 'connecting' ? 'CONNECTING, ONE MOMENT…' : mode === 'off' ? 'NOT AVAILABLE HERE' : 'NO CONNECTION RIGHT NOW. TRY AGAIN IN A MOMENT.';
    if (net === 'offline') dial();
  }, true);
  function dial(retry = false) {
    if (mode === 'off') { setNet('off', 'offline mode'); return; }
    setNet('connecting');
    lobby.goOnline().then(() => setNet('online'), (e) => { if (!lobby.open) return; setNet('offline', e.message); if (retry) lobby.note('Could not reconnect. The town is offline; press an online button to try again.'); });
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
    armed = false; prevPos = null;   // standing in a doorway on arrival (after a fight) does not open it: walk out and in
    build(); timing.enter = performance.now(); timing.hero = 0; timing.ms = null; near = null;
    lobby.enterLocal(c, pos); show('#lobby'); prompt();
    // RJ8/B12 (lobby master film 12-28): the boards, gate arch and armory popped in a second after the hero walked. Start their load now and hold the picture until they stand (or 8 s).
    if (!window.__brTest) { holdT0 = performance.now(); fadeEl.style.opacity = 1; h3d.pump(pos.x, pos.z); }
    if (msg) lobby.note(msg);
    dial();
  }
  function titlePress() {
    if ($('#title').hidden || document.body.classList.contains('cin-fly') || app.role !== 'menu') return;
    timing.press = performance.now(); enter({at: 'last'});
  }
  addEventListener('keydown', (e) => {
    if ($('#title').hidden || e.repeat || e.ctrlKey || e.metaKey || e.altKey || SKIP_KEY.test(e.code) || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable) return;   // review 58: typing is never a tap on the title
    if (!document.body.classList.contains('cin-fly')) { e.preventDefault(); titlePress(); }
  });
  // pt-play-tap: the town opens on the finished tap (click). Opened on pointerdown, the same tap's click landed on whatever the town put under the finger.
  // A tap that began on the intro flight only skips the flight.
  let titleTap = false;
  $('#title').addEventListener('pointerdown', (e) => { titleTap = !document.body.classList.contains('cin-fly') && (e.button === 0 || e.pointerType !== 'mouse'); }, true);
  $('#title').addEventListener('click', (e) => { const go = titleTap; titleTap = false; if (!go || e.target.closest('#gfx, a')) return; titlePress(); });   // picking Low / High, or the arcade link, is not a press to play
  $('#bEnter').onclick = titlePress; $('#bContinue').onclick = titlePress;
  // a fight starts (main.js startLocal / becomeGuest): the hub's link closes; the spot is kept for the way back
  function suspend() { night.stop(1); if (lobby && lobby.open) lobby.leave(); setNet('off'); }
  // the page opens on the title; its intro flight plays over it the first time on this device, and a press walks into the town
  function start() { toTitle(); if (intro && intro.due()) intro.play(); }
  function toTitle() { night.stop(1); if (lobby.open) lobby.leave(); app.role = 'menu'; app.mode = null; $('#status').textContent = ''; show('#title'); }

  /* ---------------- UC-HUB 3b: the gamepad (main.js frame calls tick every frame) ---------------- */
  const pp = {};
  function tick(dt = 0) {
    stepAnim(Math.min(dt, 0.1));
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
  const hooks = {layout: hubLayout(), onEsc: openPause, onAct: act, onFrame, pick, onShow, over: (id) => OVER.has(id), onLost: (w) => { setNet('offline', w); if (lobby.open && mode !== 'off') { lobby.note('Connection lost, reconnecting...'); setTimeout(() => { if (lobby.open && net !== 'online' && net !== 'connecting') dial(true); }, 2000); } }};   // review 1228: a dropped town link was silent and final; one automatic try, dial() says so itself if it fails
  // a station that opens a panel inside the hub card (the Pit's hall) calls this when the panel closes: the walk-out plays
  function leftStation() { onShow('#lobby'); }
  // UC-SBF32 4/6: a sheet's button opens a panel inside the hub card (the coin games, the trainer): the hub card comes back WITHOUT the walk-out,
  // which plays when that panel closes (leftStation)
  function showInside(id) { const k = inside; inside = null; show(id); inside = k; }
  const api = {hooks, bind(l) { lobby = l; }, leftStation, showInside, enter, start, titlePress, toTitle, suspend, open, goStation, openSheet, openPause, settingsClosed, setNet, tick,
    // UC-HUB 2: the bets branch wires the Pit with one line: hub.registerPit(({back}) => { ...open the pit... })
    registerPit(fn) { api.registerStation('pit', fn); },
    // the versus branch: hub.registerVersus(({back}) => openVersusSetup()); the Versus Arena opens it instead of its OPENS SOON sheet
    registerVersus(fn) { api.registerStation('versus', fn); },
    registerStation(id, fn) { if (!byId[id]) throw new Error('hub: no station ' + id); if (typeof fn !== 'function') throw new Error('hub.registerStation wants a function'); hooked[id] = fn; },
    get mode() { return mode; }, get net() { return net; }, get near() { return near && near.id; }, get anim() { return anim && anim.kind; }, get inside() { return inside; }, get last() { return last; }, timing, get models() { return h3d && h3d.state; }};
  window.__sbfHub = api;
  return api;
}
