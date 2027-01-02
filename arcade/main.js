// The arcade: the parent page of every game on the site. The hall is lobby.js (players, chat, parties) with the machines of machines.js.
// Boss Ripper is one machine among the others and opens its own page (void-titan/); every other game opens in a frame over the hall on a
// desktop, and on a phone on a page of its own (play.html), so a phone never holds two 3D renderers.
//   keys: WASD / arrows walk, E play (or wave), Esc menu. ?at=<cabinet> stands in front of it.
import {createView} from '../void-titan/view.js';
import * as net from '../void-titan/net.js';
import {sfx} from '../void-titan/sfx.js';
import {save} from '../void-titan/save.js';
import {ROSTER} from '../void-titan/sim.js';
import {netMode} from '../void-titan/records.js';
import {DETAIL, chooseDetail} from '../void-titan/detail.js';
import {createBackGuard} from '../void-titan/backkey.js';
import {createAmbience} from '../void-titan/ambience.js';
import {createLobby} from './lobby.js';
import {createMachines} from './machines.js';
import {createGameOverlay} from './overlay.js';
import {createCoins} from './coins.js';
import {createHoops} from './hoopsgame.js';
import {makeLeave} from './play3d/padkeys.js';
import {wzone} from './west-map.js';
import {mountWayfinding, listRank, LIST_NAMES, LIST_AREA} from './wayfinding.js';
import {GAME_AREA} from './floor.js';
import {CAMERA, PARTY, BEACHY, PLACED, MACHINES, BOSS_ID, FEATURED_ID, START, ROOM, DOOR, DOORS, SPOTS, BOARD} from './places.js';
import {guestName} from './guest.js';
import {INTRO, SCHOOL} from './school.js';
import {createProfile, AVATARS, CUTE} from './profile.js';
import {createGreeter} from './greeter.js';
import {CABINETS} from './room.js';
import {MACHINES3D} from './play3d/list.js';
import {watch as watchVersion} from './version.js';
import {mountTip} from './tip.js';
import {inOwnApp} from './download/offer.js';

const $ = (s) => document.querySelector(s);
const coarse = matchMedia('(pointer:coarse)').matches; if (!coarse) document.body.classList.add('desk');
// pages are named from this file: the document's <base> is the game's folder, where its models and sounds are
const GAME = new URL('../void-titan/', import.meta.url).href, HERE = new URL('./', import.meta.url).href;
const q = new URLSearchParams(location.search), keep = new URLSearchParams();   // ?server= and ?offline travel with the player
for (const k of ['server', 'offline']) if (q.has(k)) keep.set(k, q.get(k));
const carry = (url) => { const u = new URL(url); for (const [k, v] of keep) u.searchParams.set(k, v); return u.href; };
// links that are Boss Ripper's, not the hall's: a room invite, or one of its screens
const SCREENS = ['gate', 'party', 'training', 'theatre', 'versus', 'armory', 'pit', 'mirror', 'notice', 'workshop', 'shrine'];
const want = {duetnight: 'jukebox', karaoke: 'jukebox', arcade: 'start', partyroom: 'partygames', shatterbelt: 'blueprint'}[q.get('at')] || q.get('at');   // partyroom: the Party Room's games stand on the beach terrace now, the old link lands at Party Games
// Shatterbelt is the school's Blueprint machine now (RJ 12-15) and Minebot stands in the school too (RJ 12-16): the old cabinet links go there
const away = q.has('room') ? GAME + '?room=' + encodeURIComponent(q.get('room')) : SCREENS.includes(want) ? GAME + '?at=' + want
  : ROOM === 'hall' && (want === 'airhockey' || want === 'wobbletower') ? new URL('../partyroom/?at=' + want, import.meta.url).href   // the party cabinets stand in the Party Room (12-23)
  : null;   // the Quake cabinet and the school's games stand on the floor now (phase 4): the old room pages keep their own addresses (/quake/, /school/)
if (window.__arcShell) { /* this document only holds the frame the arcade runs in (fit.js) */ } else if (away) location.replace(carry(away)); else start();

function start() {
  if (BEACHY) document.body.classList.add('partyroom');
  let view;
  // a player whose browser cannot draw 3D is told so, never left on LOADING; the games themselves are still one tap away
  try { view = createView($('#view'), {stage: false}); } catch (e) {
    $('#load').innerHTML = '<div><p>The arcade hall needs 3D graphics (WebGL), and this browser would not start them. Try another browser, or turn on hardware acceleration.</p><p>The games are still here:</p><ul id="noGl"></ul></div>';
    import('./room.js').then(({CABINETS}) => { for (const c of CABINETS) { const li = document.createElement('li'), a = document.createElement('a'); a.textContent = c.title; a.href = c.id === 'bossripper' ? new URL('../void-titan/?play', import.meta.url).href : new URL(c.url, import.meta.url).href; li.appendChild(a); $('#noGl').appendChild(li); } });
    throw e;
  }
  // B64: the cover stays until the machines have their bodies, or signs and black screens float in an empty hall; never longer than 4 s after the hall itself is there
  let bodies = null; const uncover = () => { const l = $('#load'); if (l) { l.style.transition = 'opacity .25s'; l.style.opacity = 0; l.style.pointerEvents = 'none'; setTimeout(() => l.remove(), 260); } };
  view.loaded.then(() => Promise.race([Promise.resolve(bodies).catch(() => {}), new Promise((ok) => setTimeout(ok, 4000))])).then(uncover).catch((e) => { $('#load').textContent = 'The arcade failed to load: ' + e.message; });
  const amb = createAmbience({sfx}); let walked = 0;   // the hall's recorded bed, and a footstep every 1.15 m walked
  const usable = (i) => !ROSTER[i].lock || save.data.unlocks.heroes;
  const hero = () => { const p = save.data.picks; for (const c of [p.lobbyHero, p.hero]) if (Number.isInteger(c) && ROSTER[c] && usable(c)) return c; return ROSTER.findIndex((_, k) => usable(k)); };
  const sound = () => { view.audio.muted = !!(window.__auMute ? window.__auMute.muted() : save.data.settings.sound === false); };
  if (window.__auMute) {   // 12-25: ONE source of truth = the shared au.muted. An old hall OFF (settings.sound === false) moves into it once; afterwards the hall's own setting follows it
    try { if (save.data.settings.sound === false && localStorage.getItem('au.hallsound') !== '1') { localStorage.setItem('au.hallsound', '1'); window.__auMute.set(true); } else localStorage.setItem('au.hallsound', '1'); } catch (e) { /* blocked storage: nothing to migrate */ }
    window.__auMute.on((m) => { try { if (save.data.settings.sound !== !m) { save.data.settings.sound = !m; save.save('settings'); } sound(); } catch (e) { /* the hall is not ready yet */ } });
  }
  sound();
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => view.AC(), {once: true, capture: true});

  const mode = netMode(location.search, !!navigator.webdriver), timing = {enter: performance.now(), ms: null};
  let cab = null, auto = null, netState = 'off', leaving = false, labels = [], panels = [], helped = 0, last1 = null, others = 0;
  const boss = PLACED.find((s) => s.cab.id === BOSS_ID), front = ROOM === 'hall' ? PLACED.find((s) => s.cab.id === FEATURED_ID) : null;   // front: the featured cabinet a visitor arrives before
  const escH = (t) => String(t).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

  const lobby = createLobby({view, net, sfx, status: (m) => m && !/^Entering/.test(m) && lobby.note(m),   // dialling the shared room is not news
    // a found fight is Boss Ripper's page: the whole party goes to the same room
    onMatch(room, ch) { leaving = true; location.assign(carry(GAME + '?match=' + encodeURIComponent(room) + '&ch=' + ch)); },
    hub: {onEsc: () => menu(true), onAct: () => { if (!cab) return false; play(cab); return true; }, onFrame, pick,
      onInvite: () => { if (!game.cab) { menu(false); if (cardUp()) profile.close(false); } },   // during a game the invite waits for the hall
      onLost: (w) => { setNet('offline', w); again(); if (others) lobby.note('The other players are out of reach right now.'); others = 0; }}});
  const game = createGameOverlay({
    // the hall stands still and silent under a game, and comes back as it was
    onOpen() { lobby.pause(true); view.audio.muted = true; const ac = view.AC(); if (ac) ac.suspend(); },
    onClose() { lobby.pause(false); lobby.pushIn(null); sound(); const ac = view.AC(); if (ac) ac.resume(); cab = null; prompt(); }});
  // arcade-profile: your name and avatar (profile.js). A first visit opens on the card; the hall goes online once it is made
  let wentOnline = false;
  // a new profile starts on the Boss Ripper hero you play, else on a random avatar (a lobby of first-timers is not a crowd of one hero)
  const bossPick = save.data.picks.hero, seenGuest = (() => { try { return JSON.parse(sessionStorage.getItem('arcade.guest')); } catch (e) { return null; } })(),   // the guest hero stays the same from room to room of one visit
    firstLook = seenGuest && AVATARS.includes(seenGuest.a) ? seenGuest.a : Number.isInteger(bossPick) && ROSTER[bossPick] && !ROSTER[bossPick].stick ? bossPick : CUTE[Math.floor(Math.random() * CUTE.length)];   // a new visitor is a cute one (RJ 12-24)
  const profile = createProfile({save, lobby, sfx, first: firstLook,
    onShot(on) { document.body.classList.toggle('pf', on); lobby.setShot(on ? shotFor() : {to: 0}); },
    onClose() { boardText(); prompt(); if (!wentOnline) online(); }});
  // the profile board and the menu row say MAKE YOUR PROFILE to a guest and YOUR PROFILE to anyone who has one
  function boardText() {
    if (BOARD) BOARD.cab.title = profile.made ? 'YOUR PROFILE' : 'MAKE YOUR PROFILE';
    const b = $('#amProfile'); if (b) b.textContent = profile.made ? 'PROFILE' : 'MAKE YOUR PROFILE';
  }
  // where the camera stands while the card is up: the hero beside the side panel on a wide screen, above the sheet on an upright one
  function shotFor() {
    const W = innerWidth, H = innerHeight;
    if (W < 760 && H > W) return {to: 1, side: 0, ey: 2.3, ly: -1.25, dist: 9.5, fov: 46};
    if (H < 500) return {to: 1, side: 2.1, ey: 2.0, ly: 1.05, dist: 5.2, fov: 40};
    return {to: 1, side: 1.25, ey: 2.2, ly: 1.15, dist: 5.6, fov: 40};
  }
  addEventListener('resize', () => { if (profile.isOpen()) lobby.setShot(shotFor()); });
  $('#lMe').onclick = () => profile.open();
  const machines = createMachines(view.showcase.THREE, lobby.root, {V: view.showcase, hall: lobby.hall, high: DETAIL === 'high'});
  bodies = machines.bodies;

  /* ---------------- playing a machine ---------------- */
  let pushing = false;
  // the recruitment poster's card: the poster large, and the way to send a game in (a new issue on the site's repository, its form filled in)
  const coins = createCoins({sfx, onClose: () => prompt()});
  const hoops = createHoops({sfx, onClose: () => prompt(), onFree: () => { if (hoopsAt) start2(hoopsAt); }});   // the hoops machine: a token shot game (hoopsgame.js); the free 3D hoops stay one button away
  let hoopsAt = null;
  function poster(open) {
    let box = $('#posterCard');
    if (!box) {
      const body = ['Name of your game:', '', 'Link to play it:', '', 'How many players (1, 2-4, online):', '', 'Phone, PC or both:', '', 'Anything else we should know:', ''].join('\n');
      const url = 'https://github.com/rj45Thompson/anchor-demo/issues/new?title=' + encodeURIComponent('Game for the arcade: ') + '&body=' + encodeURIComponent(body);
      box = document.createElement('div'); box.id = 'posterCard'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Send in your game');
      box.innerHTML = '<div class="pcin"><img alt="We want you to put your game in the arcade. Multiplayer unlocked." src="' + HERE + 'ui/we-want-you.webp"><div class="pctx"><h2>Got a game?<br>Send it in.</h2><p>If it runs in a browser it can have a cabinet here. Tell us what it is and where to play it.</p><a class="pcb go" target="_blank" rel="noopener"><span>SEND IN MY GAME</span></a><button type="button" class="pcb">NOT NOW</button></div></div>';
      box.querySelector('a').href = url;
      box.querySelector('button').onclick = () => poster(false);
      box.addEventListener('pointerdown', (e) => { if (e.target === box) poster(false); });
      addEventListener('keydown', (e) => { if (box.hidden) return; e.stopImmediatePropagation(); if (e.code === 'Escape') poster(false); }, true);
      document.body.appendChild(box);
    }
    box.hidden = !open; if (open) { auto = null; lobby.halt(); sfx.play('ui_click'); }
  }
  // a guest game's card (room.js guest): whose game it is, and a plain link to the maker's own site in a new tab. Nothing about the player goes along
  let guestAt = null;
  function guestCard(s) {
    let box = $('#guestCard'); guestAt = s;
    if (!box) {
      box = document.createElement('div'); box.id = 'guestCard'; box.hidden = true; box.setAttribute('role', 'dialog');
      box.innerHTML = '<div class="pcin"><img alt=""><div class="pctx"><h2></h2><p class="who"></p><p class="for"></p><a class="pcb go" id="guestGo" target="_blank" rel="noopener noreferrer"><span>PLAY</span></a><button type="button" class="pcb">BACK</button></div></div>';
      box.querySelector('a').addEventListener('click', () => setTimeout(() => guestCard(null), 0));   // coming back from the game's tab, the hall is there again
      box.querySelector('button').onclick = () => guestCard(null);
      box.addEventListener('pointerdown', (e) => { if (e.target === box) guestCard(null); });
      addEventListener('keydown', (e) => { if (box.hidden) return; e.stopImmediatePropagation(); if (e.repeat) e.preventDefault(); if (e.code === 'Escape') guestCard(null); }, true);
      document.body.appendChild(box);
    }
    if (s) {
      const c = s.cab, first = c.by.split(' ')[0]; auto = null; lobby.halt(); sfx.play('ui_click');
      box.setAttribute('aria-label', c.title + ' by ' + c.by); box.querySelector('img').src = HERE + '../thumbs/' + c.id + '.jpg';
      box.querySelector('h2').textContent = c.title; box.querySelector('.who').textContent = 'A game by ' + c.by + '. It opens on ' + first + "'s own site.";
      box.querySelector('.for').textContent = [c.mature && 'Scary and violent, for older players.', c.pcBest && 'Needs a computer with a keyboard and mouse.'].filter(Boolean).join('\n');
      box.querySelector('a').href = c.url;
    }
    box.hidden = !s; if (s) box.querySelector('a').focus({preventScroll: true}); back.sync();
  }
  function play(s) {
    if (s.cab.guest) { guestCard(s); return; }
    if (s.cab.poster) { poster(true); back.sync(); return; }
    if (s.cab.board) { auto = null; lobby.halt(); profile.open(); return; }
    if (s.cab.coin) { auto = null; lobby.halt(); coins.open(); back.sync(); return; }
    if (s.cab.slide) { auto = null; lobby.ride(); return; }
    if (s.cab.id === 'hoops' && ROOM === 'hall') { auto = null; lobby.halt(); hoopsAt = s; hoops.open(); back.sync(); return; }
    if (leaving || pushing) return;
    // in the hall the camera pushes into the machine's screen first, then the game starts
    if (ROOM === 'hall' && !s.cab.door && !(s.cab.broken && coarse)) {
      pushing = true; auto = null; lobby.halt(); lobby.pushIn(s);
      if (coarse || s === boss) setTimeout(() => { $('#hubFade').style.opacity = 1; }, 380);
      setTimeout(() => { pushing = false; start2(s); }, 620);
      return;
    }
    start2(s);
  }
  function start2(s) {
    if (leaving) return;
    auto = null; lobby.halt();
    if (ROOM === 'hall' && !s.cab.door && !s.cab.broken) try { localStorage.setItem('arcade.last', s.cab.id); } catch (e) { /* a private window keeps nothing */ }
    if (s.cab.broken && coarse) { lobby.note(s.cab.title + ' needs a computer. Try it on a PC.'); return; }
    sfx.play('ui_confirm');
    if (s.cab.door) {   // the door to the other room
      leaving = true; $('#hubFade').style.opacity = 1; setTimeout(() => location.assign(carry(new URL(s.cab.href, HERE).href)), 260);
    } else if (ROOM === 'hall' && (s === boss || s.cab.id === BOSS_ID)) {   // (the alley's twin goes to the same page)   // its own page: a short fade, then this one unloads
      leaving = true; $('#hubFade').style.opacity = 1; setTimeout(() => location.assign(carry(GAME + '?play')), 260);
    } else if (coarse) { leaving = true;
      // the game's page comes back to this entry with Back (play.html), so it names the machine to stand at
      try { sessionStorage.setItem('arcade.from', s.cab.id); const u = new URLSearchParams(location.search); u.set('at', s === front ? 'featured' : s.at || s.cab.id); history.replaceState(null, '', location.pathname + '?' + u); } catch (e) { /* a private window: the game's page replaces itself instead */ }
      location.assign(carry(HERE + 'play.html?g=' + s.cab.id + (ROOM !== 'hall' ? '&room=' + (PARTY ? 'party' : CAMERA ? 'camera' : ROOM) : s === front ? '&room=front' : s.at ? '&room=' + s.at : ''))); }
    else game.open(s.cab);
  }
  // straight to a machine, nobody has to walk (RJ 01-01: "doesn't need to walk, can just warp"): a dark blink, the hero stands in front of it, then `then` (play) runs
  let walkTO = 0;
  function warp(s, then) {
    auto = null; clearTimeout(walkTO); lobby.halt(); const f = $('#hubFade'); f.style.transition = 'none'; f.style.opacity = 1;
    lobby.place(s.front.x, s.front.z, Math.atan2(s.x - s.front.x, s.z - s.front.z) || Math.PI);
    setTimeout(() => { f.style.transition = ''; if (!leaving) f.style.opacity = 0; if (then) then(s); }, 160);
  }
  // a click or tap on a machine: a few steps are walked, anything further (or a walk that hangs on something) warps; then the game starts
  function goCabinet(s) {
    stuckT = 0; clearTimeout(walkTO); if (s.cab.poster || cab === s) { play(s); return; }
    const a = lobby.me; if (!a || Math.hypot(s.front.x - a.x, s.front.z - a.z) > 4.5) { warp(s, play); return; }
    auto = s; lobby.walkTo(s.front.x, s.front.z); walkTO = setTimeout(() => { if (auto === s) warp(s, play); }, 2500);
  }
  function pick(ray, at) { const h = ray.intersectObjects(machines.picks.filter((o) => lobby.hall.clear.k(o.userData.cab) > 0.5), false)[0];   // what has faded out of the way takes no tap
    // standing at a game its cabinet fills the view: a tap in the middle of the screen plays it, also where the player's own figure is
    if (cab && PLACED.includes(cab) && at && Math.abs(at.x - 0.5) < 0.3 && at.y > 0.15 && at.y < 0.72 && (!h || h.object.userData.cab === cab)) { play(cab); return true; }
    if (!h) return false; goCabinet(h.object.userData.cab); return true; }
  // the prompt. Desktop: a pill over the button bar while a machine is in reach. Touch: one big button, always there (it waves otherwise)
  const finished = (id) => { try { return localStorage.getItem('lab.done.' + id) === '1'; } catch (e) { return false; } };   // a lesson's challenge done on this device (school/lessons/back.js)
  let playAt = 0;   // when WAVE turned into PLAY on a phone
  function prompt() {
    if (coarse && cab && $('#hubAct').dataset.st !== 'cabinet') playAt = performance.now();
    const b = $('#hubAct');
    if (cab && cab.cab.broken && coarse) { b.innerHTML = '<span>BEST ON A COMPUTER</span>'; b.hidden = false; b.classList.add('st'); b.dataset.st = 'cabinet'; }
    else if (cab) { b.innerHTML = (coarse ? '' : '<kbd>E</kbd> ') + '<span>' + (cab.cab.door ? 'ENTER ' : cab.cab.poster ? 'READ ' : cab.cab.slide ? 'RIDE ' : cab.cab.coin ? 'FEED ' : cab.cab.board ? 'OPEN ' : 'PLAY ') + '<b>' + escH(cab.cab.title) + '</b></span>' + (cab.cab.sub ? '<span class="hc lo">' + escH(cab.cab.id === 'hoops' && ROOM === 'hall' ? '1 token' : cab.cab.sub) + '</span>' : '') + (cab.cab.by ? '<span class="hc">by ' + escH(cab.cab.by) + '</span>' : '') + (cab.cab.preAlpha ? '<span class="hc">PRE-ALPHA</span>' : '') + (ROOM === 'school' && finished(cab.cab.id) ? '<span class="hc">FINISHED</span>' : '') + (cab.cab.about && cab !== front ? '<span class="hc lo">' + escH(cab.cab.about) + '</span>' : ''); b.hidden = false; b.classList.add('st'); b.dataset.st = 'cabinet'; b.classList.toggle('long', cab.cab.title.length > 15); }
    else { b.innerHTML = '<span>WAVE</span>'; b.hidden = !coarse; b.classList.remove('st'); delete b.dataset.st; }
  }
  $('#hubAct').onclick = () => { if (!cab) lobby.act.emote(); else if (performance.now() - playAt > 450) play(cab); };   // a tap meant for WAVE, as a machine came into reach, starts nothing
  // a browser makes a click only of the first finger down: with a thumb on the walking stick, the other thumb's taps are made clicks here
  const second = new Map();
  addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch' || e.isPrimary) return; const b = e.target.closest && e.target.closest('#lobby button, #hubAct'); if (b) second.set(e.pointerId, b); }, true);
  addEventListener('pointercancel', (e) => second.delete(e.pointerId), true);
  addEventListener('pointerup', (e) => { const b = second.get(e.pointerId); second.delete(e.pointerId); if (b && !b.disabled && b.contains(document.elementFromPoint(e.clientX, e.clientY))) b.click(); }, true);

  // every machine by name (an upright phone sees only the near ones): a press walks there and plays. In the hall each name carries one
  // line saying what the game is, and the game you played last is offered first (design review 12-16: 21 bare names told a stranger nothing)
  const PITCH = {popstack: 'Chain your swaps and bury a rival in rocks.', bossripper: 'The boss is huge. Bring friends.', brawler: 'Punch your way across town.', volley: 'Spike it past a friend or the computer.',
    dday: "You're the B-17 gunner. Keep those bombers alive.", undertow: 'A twin stick shooter full of gravity wells.', swarmbreak: 'Survive a wild game show. Bots fill the empty seats.', bomber: 'Box a friend in with your bombs.',
    hellfall: 'A violent horror battle royale by Petr Klika (PC).', doommods: 'Pick a mod for Freedoom. It gets violent.', emberreach: 'Mine enough rocks to stay ahead of the rent.', ogtd: 'Mix six elements and hold out for 55 waves.',
    severance: 'Horror. It hears you breathe, so hold still.', sumo: 'Flick the other fruit off the ring.', airhockey: "Grab a paddle. There's room for four.", ringroll: 'Roll underhand at your camera, skee ball style.',
    whomp: 'Your hands are the hammer. Video stays on your device.', grabnight: 'Win your friends the toys they asked for.', rimriot: 'Camera hoops. Four can play side by side.', dragrace: 'A quarter mile, and cash if you shift it right.',
    jukebox: 'Play solo or bring a whole band.', tidewall: 'Build a castle and man its cannons.', breakout: 'A shooter made out of a resume.', starfighter: 'Open world dogfights in space.',
    quake: 'id Software shareware. Dark and violent.', quakeroom: 'Old Quake in a stone room.', quakemods: 'Swing through LibreQuake on our grappling hook.', openarena: 'Three bots want a quick match.',
    cameraroom: 'In here your hands are the controller.', partyroom: 'Party games out on the beach.', puzzleroom: 'Bright puzzles with rivals who fight back.', tyrian: '1995 shooting, shareware from Epic MegaGames.',
    omf: 'Big robot fights, freeware from Diversions Entertainment.', jazz: 'A very fast rabbit. Epic MegaGames shareware.', doom: 'The 1993 shareware. Loud and violent.', '2048': 'Swipe two matching pals together and watch them grow.',
    hockey: 'Little players, huge slap shots and a cup to win.', minebot: 'Teach a robot to mine, then keep its base standing.', beachkeeper: 'Catch the smashes with your bare hands.', coconuts: 'One stroke can cut a whole line of coconuts.',
    partygames: 'Quick beach games for up to four.', hurdle: 'Race the bots and try not to clip a hurdle.', coinrain: 'Catch more coins than the bots.', wobbletower: "Stack it high. Don't tip it."};
  const lastPlayed = () => { try { return localStorage.getItem('arcade.last'); } catch (e) { return null; } };
  // FIND A GAME lists EVERY game of the arcade (arcade/floor.js GAME_AREA): the ones that stand on this floor walk you there; the others (still in their own room's page until their area is built) open that page
  const HERE_IDS = new Set([...DOORS, ...PLACED, ...MACHINES].map((s) => s.cab.id)), NEWG = [{id: 'beachkeeper', title: 'BEACH KEEPER', url: '../beachkeeper/'}, {id: 'coconuts', title: 'COCONUTS', url: '../coconuts/'}, {id: 'guitar', title: 'CHORD TRAINER', url: '../guitar/'}, {id: 'cairn', title: 'CAIRN', url: '../games/2048/'}];
  const EXTRA = ROOM === 'hall' ? [...CABINETS, ...SCHOOL, ...NEWG].filter((c) => !HERE_IDS.has(c.id)).map((c) => ({extra: true, cab: {...c, released: c.released || ''}})) : [];
  window.__findList = () => [...HERE_IDS, ...EXTRA.map((s) => s.cab.id)];
  // FIND A GAME is grouped by area in the board's order (wayfinding.js LIST_ORDER): beach first, the dark alley last, scary games after the family ones of their area; each row carries a small picture (ui/list/<id>.webp: the game's own scene, else its area's)
  const areaOf = (c) => LIST_AREA[c.id] || GAME_AREA[c.id] || (c.id === 'popstackgarden' ? 'puzzle' : 'hall'), groups = {};
  const grp = (area) => groups[area] || (groups[area] = (() => { const h = document.createElement('h3'), d = document.createElement('div'); h.className = 'amArea'; h.textContent = LIST_NAMES[area] || area.toUpperCase(); d.className = 'amGrp'; d.dataset.area = area; return {h, d}; })());
  for (const s of [...DOORS, ...PLACED, ...MACHINES, ...EXTRA].sort((a, b) => listRank(a.cab.id, areaOf(a.cab)) - listRank(b.cab.id, areaOf(b.cab)) || b.cab.released.localeCompare(a.cab.released))) {
    if (s.twin || DOORS.includes(s)) continue;   // the hall's second air hockey table is the same game; the door rows (school, quake room, ...) are left out: the area pictures are on top
    const el = document.createElement('button'); el.type = 'button'; el.dataset.cab = s.cab.id; { const t = document.createElement('span'); t.textContent = s.cab.title; if (GAME_AREA[s.cab.id] || s.cab.id === 'popstackgarden') { const im = document.createElement('img'); im.src = new URL('./ui/list/' + s.cab.id + '.webp', import.meta.url).href; im.width = 128; im.height = 72; im.loading = 'lazy'; im.alt = ''; im.onerror = () => im.remove(); el.append(im); } el.append(t); }
    if (ROOM === 'hall' && s.cab.machine && s.cab.about) PITCH[s.cab.id] = s.cab.about;
    if (ROOM === 'hall' && PITCH[s.cab.id]) { const d = document.createElement('small'); d.textContent = PITCH[s.cab.id]; el.appendChild(d); }
    el.onclick = () => { menu(false); if (s.extra) { location.assign(carry(new URL(s.cab.url, import.meta.url).href)); return; } if (s.cab.poster || cab === s) play(s); else warp(s, play); };
    if (ROOM === 'hall' && s.cab.corner) { if (!$('#amBack')) $('#amList').insertAdjacentHTML('afterend', '<h3 id="amBackHead">Back room</h3><div id="amBack"></div>'); $('#amBack').appendChild(el); continue; }
    if (s.cab.broken && !$('#amBroken')) $('#amList').insertAdjacentHTML('afterend', '<h3 id="amBrokenHead">Needs a computer</h3><div id="amBroken"></div>');
    if (s.cab.broken) { $('#amBroken').appendChild(el); continue; }
    const g = grp(areaOf(s.cab)); if (!g.d.parentNode) $('#amList').append(g.h, g.d); g.d.appendChild(el);
  }

  // way-finding (phase 4): the signpost over the start picture, the area pictures at the top of FIND A GAME; a tap puts you in front of that area's first machine
  if (ROOM === 'hall') mountWayfinding({menuList: $('#amList'), go: (id) => { const s = PLACED.find((q) => q.cab.id === id && !q.twin); if (s) { menu(false); warp(s); } }, near: () => !!lobby.me && $('#arcMenu').hidden && Math.hypot(lobby.me.x - START.x, lobby.me.z - START.z) < 3.2});

  /* ---------------- Boss Ripper's sign, and name tags that do not cover things ---------------- */
  const tp = new view.showcase.THREE.Vector3();
  function drawLabels() {
    const W = innerWidth, H = innerHeight, cam = view.showcase.camera, O = lobby.ORG, placed = [];
    for (const el of [...panels, document.getElementById('arcMute')]) { if (!el || el.hidden || !el.offsetParent && getComputedStyle(el).position !== 'fixed') continue; const r = el.getBoundingClientRect(); if (r.width && r.height) placed.push({l: r.left, t: r.top, r: r.right, b: r.bottom}); }
    const hits = (r) => placed.some((p) => p.l < r.right + 2 && p.r > r.left - 2 && p.t < r.bottom + 2 && p.b > r.top - 2);
    // the one in reach first; a sign the others push well away from its own machine is left out, or a stack of them lies over the player
    const near = labels.findIndex((L) => L.s === cab), order = near > 0 ? [labels[near], ...labels.filter((L, i) => i !== near)] : labels;
    for (const L of order) {
      tp.set(L.s.x + O[0], L.y, L.s.z + O[2] + (L.dz || 0)).project(cam);
      const on = tp.z < 1 && Math.abs(tp.x) < (L.name ? 0.98 : 1.05) && Math.abs(tp.y) < (cab === L.s && L.s.cab.door ? 3 : 1.05) && (cab === L.s || lobby.hall.clear.k(L.s) > 0.5) && !(L.s === front && cab === front) && !(L.name && lobby.me && (Math.abs(L.s.x - lobby.me.x) > (L.s.x > 39 ? 24 : 7.2) || (L.s.x > 39 && Math.hypot(L.s.x - lobby.me.x, L.s.z - lobby.me.z) > 10.5))) && !(ROOM === 'hall' && lobby.me && wzone(lobby.me.x, lobby.me.z) !== wzone(L.s.x, L.s.z)) && !(ROOM === 'hall' && lobby.me && ((lobby.me.z > 24) !== (L.s.z > 24) || (lobby.me.z > 24 && (lobby.me.x < 58) !== (L.s.x < 58))));   // plates only for machines within about 10 m and in the area you stand in: nothing shows through the hall's wall from the south (RJ 12-29)
      L.el.style.display = on ? '' : 'none'; L.el.classList.toggle('on', cab === L.s); document.body.classList.toggle('atdoor', !!(cab && cab.cab && cab.cab.door));
      if (!on) continue;
      const w = L.el.offsetWidth, h = L.el.offsetHeight, x = Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, (tp.x + 1) / 2 * W));
      const y0 = Math.max(4, Math.min(H - h - 4, (1 - tp.y) / 2 * H - h)), xx = x; let y = y0;
      if (L.name) { for (let k = 0; k < 6; k++) { const p = placed.find((q) => q.l < xx + w / 2 && q.r > xx - w / 2 && q.t < y + h && q.b > y); if (!p) break; y = p.t - h - 3; } if (y < 4 || placed.some((q) => q.l < xx + w / 2 && q.r > xx - w / 2 && q.t < y + h && q.b > y)) { L.el.style.display = 'none'; continue; } }   // a name plate that is in the way goes UP, above the machine, never down over its screen (RJ 12-29); no place above: it is left out
      else for (const p of placed) if (p.l < xx + w / 2 && p.r > xx - w / 2 && p.t < y + h && p.b > y) y = p.b + 3;   // under the top strip, never beneath it
      const away = !L.name && cab !== L.s && y - y0 > (L.name ? (L.s.x > 39 ? 90 : 4) : h);   // the beach plates may stack down when machines stand close (upright) L.el.style.visibility = away ? 'hidden' : ''; if (away) continue;
      L.el.style.transform = `translate(${xx - w / 2}px,${y}px)`; placed.push({l: xx - w / 2, t: y, r: xx + w / 2, b: y + h});
    }
    const rank = (el) => el.classList.contains('me') ? 0 : el.classList.contains('npc') ? 2 : 1;
    for (const tag of [...document.querySelectorAll('#lTags .ltag')].filter((el) => el.style.display !== 'none').sort((a, b) => rank(a) - rank(b))) {
      const r = tag.getBoundingClientRect(), hide = hits(r) || !!cab && tag.classList.contains('me');   // at a machine your own tag would cover its screen
      tag.style.visibility = hide ? 'hidden' : ''; if (!hide) placed.push({l: r.left, t: r.top, r: r.right, b: r.bottom});
    }
  }

  let stuckT = 0, was = null;
  const moved = (a) => { const m = !was || Math.hypot(a.x - was.x, a.z - was.z) > 0.002; was = {x: a.x, z: a.z}; return m; };
  function onFrame(dt, a) {
    machines.tick(dt, a); crew();
    if (a) {
      if (a.hero && timing.ms === null) timing.ms = Math.round(performance.now() - timing.enter);
      if (a.m && !helped) helped = setTimeout(() => $('#lobby .lhelp').classList.add('gone'), 20000);   // the walking help fades a little after the first walk, and after a minute in any case
      if (last1) { const d = Math.hypot(a.x - last1.x, a.z - last1.z); if (d < 2) { walked += d; if (walked >= 1.15) { walked = 0; sfx.play('town_step'); } } }   // (a jump to a machine is not a step)
      last1 = {x: a.x, z: a.z};
      const c = machines.at(a.x, a.z);
      if (c !== cab) { cab = c; prompt(); if (c) sfx.play('station'); }
      if (auto) { if (cab === auto) { auto = null; play(cab); } else if (!lobby.target) { const s = auto; auto = null; if (lobby.arrived) play(s); } else if ((stuckT = moved(a) ? 0 : stuckT + dt) > 1) { const s = auto; auto = null; lobby.halt(); if (Math.hypot(s.front.x - a.x, s.front.z - a.z) < 3) play(s); } }   // the one that was asked for, not the nearest; a walk that was called off, starts nothing. No step forward for a second: beside it (the wrong side of a table) it opens, else the walk ends
    }
    drawLabels();
  }

  /* ---------------- the menu ---------------- */
  function menu(open, games = false) {
    $('#arcMenu').classList.toggle('games', games); $('#arcMenu h2').textContent = games ? 'GAMES' : 'MENU'; $('#amResume').textContent = games ? 'BACK' : 'RESUME';
    $('#arcMenu').hidden = !open; if (open) { lobby.halt(); $('#amResume').focus(); }
    for (const b of document.querySelectorAll('#amSound button')) b.setAttribute('aria-pressed', String((b.dataset.v === '1') === (save.data.settings.sound !== false)));
    for (const b of document.querySelectorAll('#amGfx button')) b.setAttribute('aria-pressed', String(b.dataset.d === DETAIL));
  }
  // the download page opens in the whole tab: a phone keeps the hall in a frame, in full screen, where nobody sees a download run. The apps are the download: no door there
  const getPage = (u) => { let w = window; try { if (window.top.__arcShell) w = window.top; } catch { /* framed by another site */ } w.location.href = u; };
  const amGet = $('#amGet'); if (amGet && inOwnApp()) amGet.hidden = true; else if (amGet) amGet.querySelector('button').onclick = () => getPage(new URL('./download/', import.meta.url).href);   // the other rooms use this file too and have no such row
  $('#amProfile').onclick = () => { menu(false); profile.open(); };
  function offerLast() {
    const s = ROOM === 'hall' && PLACED.find((p) => p.cab.id === lastPlayed()); let b = $('#amLast');
    if (!s) return;
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'amLast'; $('#amList').before(b); }
    b.textContent = 'PLAY AGAIN: ' + s.cab.title; b.onclick = () => { menu(false); goCabinet(s); };
  }
  // in the hall the GAMES button stands beside PLAY as MORE GAMES (the same button: a phone's under the thumb, a desktop's in the bottom bar)
  if (front) { document.body.classList.add('hall'); const g = $('#hubGames'); g.innerHTML = 'FIND A GAME' + (coarse ? '' : ' <kbd>G</kbd>'); (coarse ? $('#lobby') : $('#lobby .lbar')).appendChild(g); if (!coarse) { $('#lobby .lbar').prepend($('#hubAct')); setTimeout(() => $('#lobby .lhelp').classList.add('gone'), 60000); } }
  // full screen is offered here, not over the hall: a phone's first tap goes full screen by itself anyway (fit.js)
  { const fit = window.arcFit, row = document.createElement('div'); row.className = 'row'; row.id = 'amFull';
    if (fit && fit.ios) row.innerHTML = '<small>For full screen: tap Share, then Add to Home Screen</small>';
    else { row.innerHTML = '<button type="button">FULL SCREEN</button>'; row.firstChild.onclick = () => { if (fit) fit.full(); menu(false); }; }
    row.hidden = !fit || fit.installed() || !(fit.ios || fit.canFull);
    const net = document.createElement('p'); net.id = 'amNet'; $('#amGfx').after(row, net); }
  // 12-24: the Party Room's way in is easy to find: a plank button on the hall's first screen walks you to its door
  // (the PARTY ROOM button is gone: the party games stand on the beach terrace, one floor)
  $('#hubMenu').onclick = () => menu(true); $('#hubGames').onclick = () => { offerLast(); menu(true, true); $('#amAll').open = true; $('#arcMenu .in').scrollTop = $('#amAll').scrollTop = 0; if (!coarse) { const b = $('#amLast') || $('#amList button'); if (b) b.focus({preventScroll: true}); } };
  // the games menu without a mouse (a Chromebook's keys, a gamepad on the couch): arrows go to the nearest card that way, Enter or A takes it
  function menuStep(dx, dy) {
    const all = [...document.querySelectorAll('#arcMenu .in button')].filter((b) => b.offsetParent), cur = all.includes(document.activeElement) ? document.activeElement : all[0]; if (!cur) return;
    const mid = (b) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [cx, cy] = mid(cur); let best = null, bd = 1e9;
    for (const b of all) { if (b === cur) continue; const [x, y] = mid(b), on = (x - cx) * dx + (y - cy) * dy, off = Math.abs((x - cx) * dy) + Math.abs((y - cy) * dx); if (on < 8 || dx && off > 30) continue; const d = on + off * 2; if (d < bd) { bd = d; best = b; } }
    if (best) { best.focus({preventScroll: true}); best.scrollIntoView({block: 'nearest'}); }
  }
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) return; const open = !$('#arcMenu').hidden;
    if (e.code === 'KeyG' && !e.repeat) { if (open) { e.preventDefault(); menu(false); } else if (!leaving && !pushing && !game.cab && !introOpen() && !profile.isOpen() && !openCard()) { e.preventDefault(); $('#hubGames').onclick(); } return; }
    const d = open && {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.code]; if (d) { e.preventDefault(); menuStep(...d); }
  }); $('#amResume').onclick = () => menu(false);
  for (const b of document.querySelectorAll('#amSound button')) b.onclick = () => { save.data.settings.sound = b.dataset.v === '1'; save.save('settings'); if (window.__auMute) window.__auMute.set(!save.data.settings.sound); sound(); menu(true); };
  for (const b of document.querySelectorAll('#amGfx button')) b.onclick = () => chooseDetail(b.dataset.d);
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && !$('#arcMenu').hidden) { e.preventDefault(); e.stopImmediatePropagation(); menu(false); } }, true);
  const cardUp = () => profile.isOpen();   // a guest can always go back to being a guest
  // the small cards over the hall: the token machine, hoops, the poster. One list for the gamepad and a phone's Back
  const press = (id) => () => { const b = $(id); if (b && !b.disabled && !b.hidden) b.click(); };
  // pad B on the hoops card: idle it closes at once; during a paid round the first B says so and only a second B within 2 s leaves (the token is gone with the round)
  const hoopsB = makeLeave({busy: () => hoops.running, warn: () => hoops.say('B again to leave'), leave: () => hoops.close()});
  const openCard = () => coins.isOpen ? {close: () => coins.close(), act: press('#coinAgain')} : hoops.isOpen ? {close: () => hoops.close(), act: () => hoops.hold(), rel: () => hoops.release(), bpad: hoopsB} : $('#posterCard') && !$('#posterCard').hidden ? {close: () => poster(false)} : guestAt ? {close: () => guestCard(null), act: press('#guestGo')} : null;
  const back = createBackGuard({isOpen: () => !$('#arcMenu').hidden || cardUp() || !!openCard(), close: () => { if (!$('#arcMenu').hidden) menu(false); else if (openCard()) openCard().close(); else profile.close(false); }, hist: history});
  addEventListener('popstate', () => back.pop());
  for (const el of [$('#arcMenu'), $('#profile')]) if (el) new MutationObserver(() => back.sync()).observe(el, {attributes: true, attributeFilter: ['hidden']});
  const key = (down) => (e) => { if ($('#arcMenu').hidden && !leaving && !introOpen() && !profile.isOpen()) lobby.key(e, down); };
  addEventListener('keydown', key(true)); addEventListener('keyup', key(false));

  /* ---------------- the school's welcome card: what is known, what is not, what is here ---------------- */
  const introOpen = () => !!$('#schoolIntro') && !$('#schoolIntro').hidden;
  if (ROOM === 'school') {
    const box = $('#schoolIntro'), seen = () => { try { return sessionStorage.getItem('school-intro') === '1'; } catch (_) { return false; } };
    $('#siTitle').textContent = INTRO.title; $('#siKnown').textContent = INTRO.known; $('#siUnknown').textContent = INTRO.unknown; $('#siHere').textContent = INTRO.here;
    const show = (on) => { box.hidden = !on; if (on) { lobby.halt(); $('#siGo').focus(); } else { try { sessionStorage.setItem('school-intro', '1'); } catch (_) {} } };
    $('#siGo').onclick = () => show(false); $('#siOpen').onclick = () => show(true);
    $('#siStart').addEventListener('click', () => show(false));   // going straight to lesson 1 is having read it too
    addEventListener('keydown', (e) => { if (introOpen() && (e.code === 'Escape' || e.code === 'Enter')) { e.preventDefault(); e.stopImmediatePropagation(); show(false); } }, true);
    show(!seen() || q.has('intro'));
  }

  /* ---------------- online or not ---------------- */
  // Whether the shared room was reached is no news to a visitor: the bar only speaks when other people are really here (the walkers marked
  // BOT are never counted), and the menu says how it stands.
  let netWhy = '', said = null;
  function crew() {
    others = netState === 'online' ? Math.max(0, lobby.avs.size - 1) : 0; const key = netState + others; if (key === said) return; said = key;
    const chip = $('#hubChip'); chip.textContent = others ? others + (others === 1 ? ' OTHER HERE' : ' OTHERS HERE') : ''; chip.classList.toggle('here', others > 0);
    $('#lobby').classList.toggle('alone', !others);
    $('#amNet').textContent = others ? others + (others === 1 ? ' other player is' : ' other players are') + ' in the arcade with you.' : netState === 'online' ? 'Nobody else is here right now.' : netState === 'connecting' ? 'Looking for other players.' : 'You are playing on your own: ' + (netWhy || 'the shared room is not reached from here') + '.';
  }
  function setNet(state, reason = '') {
    netState = state; netWhy = reason; const on = state === 'online';
    $('#lobby').classList.toggle('offline', !on);
    const chip = $('#hubChip'); chip.className = state; chip.title = 'Other players walk here with you.'; said = null; crew();
  }

  /* ---------------- the frame, and the gamepad ---------------- */
  const padOf = [];   // the buttons of each gamepad on its own: a second one at rest must not let go of the first one's
  let padMv = false;
  function pads() {
    if (game.cab) return;
    let sx = 0, sz = 0;
    for (const g of navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []) {
      const pad = padOf[g.index || 0] || (padOf[g.index || 0] = {a: false, s: false, b: false}), card = openCard();
      if (profile.isOpen()) { pad.a = !!(g.buttons[0] && g.buttons[0].pressed); profile.gamepad(g); continue; }   // the A that says DONE is not a press in the hall
      if (introOpen()) { const a = !!(g.buttons[0] && g.buttons[0].pressed); if (a && !pad.a) $('#siGo').click(); pad.a = a; continue; }   // nor the A that shuts the welcome card
      const B = (n) => !!(g.buttons[n] && g.buttons[n].pressed), dz = (v) => Math.abs(v) > 0.2 ? v : 0, x = dz(g.axes[0] || 0), z = dz(g.axes[1] || 0), a = B(0), st = B(9), b = B(1);
      if (card) { if (b && !pad.b) (card.bpad || card.close)(); else if (a && !pad.a && card.act) card.act(); else if (!a && pad.a && card.rel) card.rel(); pad.a = a; pad.s = st; pad.b = b; continue; }   // a card is up: B closes it, A presses its button, the hero stands still
      if ($('#arcMenu').hidden) { sx += x; sz += z; if (a && !pad.a) $('#hubAct').onclick(); if (st && !pad.s) menu(true); }
      else if (st && !pad.s || B(1)) menu(false);
      else { const dx = B(15) || x > 0.6 ? 1 : B(14) || x < -0.6 ? -1 : 0, dy = dx ? 0 : B(13) || z > 0.6 ? 1 : B(12) || z < -0.6 ? -1 : 0, k = dx + ',' + dy, t = performance.now();
        if ((dx || dy) && (k !== pad.k || t > pad.t)) { pad.t = t + (k === pad.k ? 130 : 380); menuStep(dx, dy); } pad.k = k; const f = document.activeElement; if (a && !pad.a && f && f.tagName === 'BUTTON' && $('#arcMenu').contains(f)) f.click(); }
      pad.a = a; pad.s = st; pad.b = b;
    }
    if (sx || sz || padMv) { lobby.setPad(Math.max(-1, Math.min(1, sx)), Math.max(-1, Math.min(1, sz))); padMv = !!(sx || sz); }
  }
  let last = performance.now();
  const frame = (now) => { requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000); last = now; pads(); amb.frame(game.cab || leaving ? null : 'amb_town'); view.titleSpin(dt); };
  addEventListener('visibilitychange', () => { if (document.hidden) amb.frame(null); });   // no frames while hidden, so the loop is let go here

  /* ---------------- in ---------------- */
  const sub = {bossripper: ['★ BOSS RIPPER', 'UP TO 5 PLAYERS'], blueprint: ['★ BLUEPRINT', 'THE GAME BESIDE ITS OWN CODE'], quake: ['★ QUAKE', 'THE 1996 SHOOTER'], quakemods: ['QUAKE MODS', 'WITH A HOOK'], openarena: ['OPENARENA', 'BEAT THE BOTS'], school: ['MAD SCIENTIST LAB ▶', 'FOR WORLD DOMINATION'], arcade: ['◀ ARCADE', 'BACK TO THE HALL'], quakeroom: ['QUAKE ROOM ▶', 'THE 1996 SHOOTER, AND MODS'], puzzleroom: ['PUZZLE ROOM ▶', 'CUTE BRAIN GAMES'], cameraroom: ['CAMERA ROOM ▶', 'STAND UP, PROP YOUR PHONE, MOVE'], partyroom: ['PARTY ROOM ▶', 'THE BEACH FESTIVAL'], partygames: ['★ PARTY GAMES', 'MINIGAMES FOR UP TO 4'], airhockey: ['★ AIR HOCKEY', 'UP TO 4'], volley: ['★ SALTWATER SLAM', 'BEACH VOLLEYBALL'], hockey: ['CHUNKY PUCK', 'ICE HOCKEY, UP TO 4'], beachkeeper: ['BEACH KEEPER', 'CATCH THE SMASHES'], minebot: ['★ MINEBOT', 'TEACH A ROBOT, HOLD THE BASE'], coconuts: ['COCONUTS', 'ONE LINE, ONE CUT'], wobbletower: ['★ WOBBLE TOWER', 'STACK IT, DO NOT TIP IT'], hurdle: ['★ HURDLE', 'PARTY MINIGAME'], coinrain: ['★ COIN RAIN', 'PARTY MINIGAME'], segaroom: ['DREAMCAST ROOM ▶', 'PRIVATE'], ringroll: ['★ RING ROLL', 'CAMERA SKEE-BALL'], whomp: ['★ WHOMP HOLLOW', 'WHOMP WITH YOUR HANDS'], grabnight: ['★ GRAB NIGHT', 'WHO WANTS THE CAT?'], rimriot: ['★ RIM RIOT', 'CAMERA BASKETBALL'], popstack: ['★ POP STACK', 'SWAP BLOCKS, CHAIN THEM'], gembrawl: ['★ GEM BRAWL', 'DROP GEMS, CAST SPELLS'], wordwheel: ['★ WORD WHEEL', 'SWIPE LETTERS, BEAT RIVALS']};
  for (const s of MACHINES) if (!s.table) sub[s.cab.id] = [s.cab.title, s.cab.sub];
  labels = [...(front && front !== boss ? [front] : []), boss, ...(ROOM === 'puzzle' || ROOM === 'quake' ? PLACED.filter((p) => p !== boss) : []), ...DOORS, ...MACHINES].filter((s) => !s.table).map((s) => { const el = document.createElement('div'); el.className = 'hlabel boss'; const sb = sub[s.cab.id] || [s.cab.title, s.cab.about || '']; el.textContent = sb[0]; el.dataset.cab = s.cab.id; el.dataset.sub = sb[1]; el.onclick = () => goCabinet(s); $('#hubLabels').appendChild(el); const stg = false; if (stg) el.classList.add('stage'); return stg ? {s, el, y: 0.05, dz: 3.2} : {s, el, y: BEACHY && s === boss ? s.h * (CAMERA ? 0.55 : 0.8) : s.h + (s.cab.door ? 0.7 : 0.12)}; });
  // a phone's cabinets carry their names as plates: painted on the machine they are a few pixels tall there
  if (coarse && ROOM === 'hall') for (const s of PLACED) if (s !== boss && s !== front) { const el = document.createElement('div'); el.className = 'hlabel name'; el.textContent = s.cab.title; el.dataset.cab = s.cab.id; el.onclick = () => goCabinet(s); $('#hubLabels').appendChild(el); labels.push({s, el, name: true, y: s.h + 0.08}); }
  panels = [...document.querySelectorAll('#lobby .lp, #hubAct, #lStick, #hubGames, #grTab')];
  const at = want === 'featured' ? null : SPOTS.find((s) => (s.at || s.cab.id) === want);   // back from the featured game: before its cabinet, as on arrival
  if (!profile.made) {   // a guest: a cute name unless this device already has one, kept on this device only
    const had = save.data.name && !/^Hunter\d{3}$/.test(save.data.name) ? save.data.name : '';
    $('#lName').value = had || guestName();
    try { sessionStorage.setItem('arcade.guest', JSON.stringify({a: profile.pick})); } catch (e) { /* private window: a new hero per page */ }
  }
  // Token, the automated greeter at the door (greeter.js): only in the hall. A pick walks to the cabinet, or to the door of the room it is in.
  if (ROOM === 'hall') {
    const titles = Object.fromEntries([...SCHOOL.map((c) => ({id: c.id, title: c.sign || c.title})), ...CABINETS, ...MACHINES3D].map((c) => [c.id, c.title]));
    createGreeter({find: (id) => SPOTS.find((s) => s.cab.id === id) || null, walk: goCabinet, title: (id) => titles[id] || id, coarse, games: [...CABINETS, ...MACHINES3D].filter((c) => !c.broken).map((c) => ({id: c.id, title: c.title})).sort((a, b) => a.title.localeCompare(b.title)), note: (t) => lobby.note(t)});
  }
  // one small line, once: a better browser, or what there is for this device (tip.js). Never over a game, a menu, a card or the greeter's words; a test browser asks for it with ?tip
  if (ROOM === 'hall' && (!navigator.webdriver || q.has('tip'))) mountTip({go: getPage, installed: !!window.arcFit?.installed(), busy: () => !!game.cab || leaving || !$('#arcMenu').hidden || profile.isOpen() || !!openCard() || ['#grSay', '#grPanel', '#lInviteBox', '#lGo'].some((q) => $(q) && !$(q).hidden) || !!$('#lNote').textContent || !!$('#lChat.open') || !document.body.classList.contains('desk') && !!$('#lobby .lhelp:not(.gone)')?.getClientRects().length}).then((el) => { if (el) panels.push(el); });
  boardText();
  lobby.enterLocal(profile.pick, at ? {...(at.arrive || at.front), f: at.arrive ? 0 : Math.PI} : START); profile.chip();
  const askProfile = ROOM === 'hall' && q.has('profile');   // only a link that asks for it; a first visit walks in as a guest
  for (const k of ['at', 'profile']) if (q.has(k)) { q.delete(k); history.replaceState(null, '', location.pathname + (q.size ? '?' + q : '')); }
  prompt(); requestAnimationFrame(frame);
  function online() {
    wentOnline = true;
    if (mode === 'off' || ROOM !== 'hall') setNet('off', ROOM === 'school' ? 'the lab is a quiet room' : ROOM === 'quake' ? 'the Quake room is a quiet room' : ROOM === 'puzzle' ? (PARTY ? 'the Party room is a quiet room' : CAMERA ? 'the Camera room is a quiet room' : 'the Puzzle room is a quiet room') : 'offline mode');
    else { setNet('connecting'); lobby.goOnline().then(() => { tries = 0; setNet('online'); }, (e) => { setNet('offline', e.message); again(); }); }
  }
  // the shared room is out of reach: ask again after 5, 10, 20 and then every 40 seconds, and at once when the device says it is back on the net
  let tries = 0, retryT = 0;
  function again() { clearTimeout(retryT); if (!leaving) retryT = setTimeout(retry, [5, 10, 20, 40][Math.min(3, tries++)] * 1000); }
  function retry() { clearTimeout(retryT); if (netState !== 'offline' || leaving) return; if (document.hidden) { again(); return; } online(); }
  addEventListener('online', () => { tries = 0; retry(); });
  if (askProfile) { setNet('off', 'make your profile first'); profile.open(); } else online();
  // Back from a game's page may bring this one out of the browser's cache with a dead link and a faded screen: start it afresh
  addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
  if (!q.has('offline')) watchVersion({reload: () => { try { const last = Number(sessionStorage.getItem('arc.vreload') || 0); if (Date.now() - last < 60000) return; sessionStorage.setItem('arc.vreload', String(Date.now())); } catch (_) {} location.reload(); }});   // an old page open from before a release reloads itself (arcade/version.js); once a minute at most
  window.__arcade = {view, lobby, game, timing, mode, profile, get hall() { return machines.state; }, get near() { return cab && cab.cab.id; }, get net() { return netState; }};
}
