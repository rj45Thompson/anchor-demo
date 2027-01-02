// The ARCADE LOBBY: the hall players walk before playing. Every player in the same lobby shard walks their picked hero, sees the others
// move live, waves, chats, gathers a party by walking up to someone, and searches for a fight together (the fight itself is Boss Ripper's
// page, void-titan/). The rules live on the server (void-titan/server/lobby.js, Lobby Durable Object); this file draws and sends.
// It draws inside the game's renderer and scene (void-titan/view.js) through view.showcase.setHook.
//   keys: WASD / arrows walk (a phone has a thumb stick), E play or wave, F invite the nearest player, Y join an invite, Q search, Esc menu
import {ROSTER, MAX_HEROES} from '../void-titan/sim.js';
import {CHARS, CHAR0, isChar, charOf, loadChar, packFace, unpackFace, FALLBACK} from './chars.js';
import {SHARD_CAP, STREET} from '../void-titan/server/lobby.js';
import {save, fastestStore} from '../void-titan/save.js';   // the player's name and the fastest-kill board live in the save
import {fastestToday} from '../void-titan/records.js';
import {DETAIL} from '../void-titan/detail.js';
import {makeCrowd} from './crowd.js';
import {STROLL, withStyle} from './walkstyle.js';
import {walkRound, viaWest, START, FEATURED_ID, PLACED, MACHINES, WALK, ROOM, HALL, DOORS, CAMERA, PARTY, BEACHY, standY} from './places.js';
import {toServer, toWorld, WORLD} from './floor.js';
import {RIDE, EXIT, TERRACE, detour} from './terrace-map.js';
import {BOARD} from './school.js';
import {QUAKE_BOARD} from './quakeroom.js';
import {PUZZLE_BOARD, CAMERA_BOARD, PARTY_BOARD} from './puzzleroom.js';   // where the machines stand and where players may walk
import {buildHall, createMood} from './hall.js';
import {between} from './clearview.js';

// lobby-run-anim: walk speed follows how far the stick is pushed (keys are a full push)
export const walkSpeed = (push) => SPEED * Math.min(1, Math.max(0, push));
// lobby-camera-phone: a short or narrow screen pulls the camera back, 1 at a desktop size up to 1.45 on a phone
export const camPull = (w, h) => 1 + 0.45 * Math.max(Math.min(1, (560 - h) / 160), Math.min(1, (900 - w) / 300), 0);

const ORG = [0, 0, -170];
// the hall is one big floor (floor.js): what goes to the live lobby server is squeezed into its street (|x| <= 36, z -5.4..6.5) and widened again on arrival
const toS = ROOM === 'hall' ? toServer : (x, z) => ({x, z}), toW = ROOM === 'hall' ? toWorld : (x, z) => ({x, z}), BOUND = ROOM === 'hall' ? {x0: WORLD.x0 + 1.2, x1: WORLD.x1 - 1.2, z0: TERRACE.z0, z1: TERRACE.z1} : {x0: -STREET.x, x1: STREET.x, z0: STREET.z0, z1: STREET.z1};
const SPEED = 6.5, INVITE_NEAR = 3.5, SEND_DT = 0.1;
export const P = {yawOff: 0, tagY: 2.55};   // tag 2.55 m: at 3.05 it floated a body's height over the head and read as Boss Ripper's label (lobby review 12-15)   // tuned from screenshots (window.__sbfLobby.P)

// The player walks a LOCAL hero at once (enterLocal); the server is dialled after (goOnline) and a lost link drops back to the local hero.
// hub = the page's callbacks {onEsc, onAct, onFrame, onInvite, onLost, pick}: onEsc/onAct take Esc and E; onFrame(dt, me, t) runs after the
// walk every frame.
export const LOCAL_ID = 'me';
export function createLobby({view, net, sfx, onMatch, status, hub}) {
  const V = view.showcase, T = V.THREE, scene = V.scene, cam = V.camera, $ = (s) => document.querySelector(s);
  const root = new T.Group(); root.position.set(...ORG); root.visible = false; scene.add(root);
  const avs = new Map();   // id -> {id,name,ch,holder,hero,loading,x,z,tx,tz,f,tf,m,party,tag,ring}
  let built = false, open = false, board = null, link = null, myId = null, ch = 0, t = 0, sendT = 0, lastKey = '', parties = [], invite = null, noteT = 0, target = null, arrived = false;
  let pendId = null, carry = null, dialing = null, dialTok = 0;
  // our party's way back after a matched fight: the fight is another page, so the ticket waits in this tab
  const PARTY_KEY = 'arcade-party'; let ticket = null; try { ticket = JSON.parse(sessionStorage.getItem(PARTY_KEY)); } catch (_) {}
  // PARTY INVITES: ?party=CODE (a link from a friend, any device) is kept for 2 hours, so a reload, a page change or a dropped link
  // joins the same party again; the leader's own code is kept the same way. No account, nothing but the code is stored.
  const INVITES_LIVE = false;   // flip to true only after RJ allows the void-titan server deploy (party codes, GO together): until then the button stays hidden
  let partyAuto = false;        // the party card opens by itself once, when a second player is in the party
  const PCODE = 'arcade-pcode', PCODE_TTL = 7200e3; let pcode = null, wantShare = false, shareT = 0, goMsg = null;
  const readPcode = () => { try { const v = JSON.parse(localStorage.getItem(PCODE)); return v && /^[1-8][A-Z0-9]{6}$/.test(v.code) && Date.now() - v.at < PCODE_TTL ? v.code : null; } catch (_) { return null; } };
  const keepPcode = (c) => { try { if (c) localStorage.setItem(PCODE, JSON.stringify({code: c, at: Date.now()})); else localStorage.removeItem(PCODE); } catch (_) {} };
  try { const q = new URLSearchParams(location.search).get('party'); if (q && /^[1-8][A-Za-z0-9]{6}$/.test(q)) { keepPcode(q.toUpperCase()); const u = new URL(location.href); u.searchParams.delete('party'); history.replaceState(null, '', u); } } catch (_) {}
  // the games a party can start together, and how each takes the shared room code (GO opens the game page; the room code is the party's)
  const GO_GAMES = [['swarmbreak', 'Smashed TV (online co-op)', '../swarmbreak/'], ['brawler', 'Brawler (online)', '../brawler/?code={room}']];
  const keepTicket = (v) => { ticket = v; try { sessionStorage.setItem(PARTY_KEY, JSON.stringify(v)); } catch (_) {} };   // UC-HUB 1a: the server id we wait to see in a state, and where the local hero stood
  const held = {};
  // arcade-profile: while the profile card is up the camera comes round to the front of the player's own hero (main.js setShot)
  const shot = {k: 0, to: 0, side: 0, ly: 1.3, dist: 5.6, ey: 2.4, fov: 40};

  /* ---------------- the hub ---------------- */
  let hall = null, mood = null, paused = false;
  // the high-score board on the back wall: a lit canvas of centred lines
  function signBoard(w, h, x, y, z) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512 * h / w); const g = cv.getContext('2d'), tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({map: tex, transparent: true, depthWrite: false})); mesh.position.set(x, y, z);
    return {mesh, set(lines) {
      g.clearRect(0, 0, cv.width, cv.height); g.fillStyle = '#05030ee6'; g.fillRect(0, 0, cv.width, cv.height); g.strokeStyle = '#22e4ff'; g.lineWidth = 6; g.shadowColor = '#22e4ff'; g.shadowBlur = 18; g.strokeRect(10, 10, cv.width - 20, cv.height - 20); g.shadowBlur = 0;
      g.textAlign = 'center'; g.textBaseline = 'middle'; const step = cv.height / (lines.length + 1);
      lines.forEach((ln, i) => { g.fillStyle = i === 0 ? '#ffd23f' : '#7df3ff'; g.font = (i === 0 ? '700 40px' : '600 32px') + ' monospace'; g.fillText(ln, cv.width / 2, step * (i + 1), cv.width - 40); });
      tex.needsUpdate = true;
    }};
  }
  function build() {
    if (built) return; built = true;
    hall = buildHall(V, root, {high: DETAIL === 'high'}); mood = createMood(V, ORG);
    board = ROOM !== 'hall' ? signBoard(3.4, 2.1, -6.4, ROOM === 'quake' ? 5.95 : 5.0, -6.4) : signBoard(3.4, 2.1, -7.1, 7.1, -8.0); root.add(board.mesh); board.refresh = ROOM !== 'hall' ? () => board.set(ROOM === 'puzzle' ? (PARTY ? PARTY_BOARD : CAMERA ? CAMERA_BOARD : PUZZLE_BOARD) : ROOM === 'quake' ? QUAKE_BOARD : BOARD) : () => { const r = fastestToday(fastestStore(save)); board.set(["TODAY'S FASTEST KILLS", ...(r.length ? r.map((x, i) => (i + 1) + '. ' + x.s + ' s  ' + x.boss) : ['none yet today', 'be the first'])]); }; board.refresh();
    const warm = new T.PointLight(ROOM === 'puzzle' ? 0xffd9f0 : ROOM === 'quake' ? 0xffb070 : 0x22e4ff, ROOM === 'puzzle' ? 8 : 45, 30, 1.4), cool = new T.PointLight(ROOM === 'puzzle' ? 0xd9ecff : ROOM === 'quake' ? 0xb8c8e8 : 0xff2fb3, ROOM === 'puzzle' ? 8 : 45, 26, 1.4);   // neon from both wings
    const wing = ROOM !== 'hall' ? 6 : 15; warm.position.set(-wing, 5, -1); cool.position.set(wing, 5, -1); if (ROOM === 'hall') for (const l of [warm, cool]) { l.distance = 48; l.intensity = 75; } root.add(warm, cool);
  }

  /* ---------------- players ---------------- */
  function avatar(id) {
    let a = avs.get(id); if (a) return a;
    const holder = new T.Group(); root.add(holder);
    const ring = new T.Mesh(new T.RingGeometry(0.75, 0.92, 40), new T.MeshBasicMaterial({color: 0x38bdf8, transparent: true, opacity: 0.85, depthWrite: false}));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; ring.visible = false; holder.add(ring);
    const tag = document.createElement('div'); tag.className = 'ltag'; $('#lTags').appendChild(tag);
    a = {id, holder, ring, tag, hero: null, heroCh: -1, x: 0, z: 0, tx: 0, tz: 0, f: 0, tf: 0, m: 0, party: 0, name: ''}; avs.set(id, a); return a;
  }
  // 12-23: the widest heroes (weapons, wings, cloaks) cut off at the right edge of an upright picture at the start place. Only the START picture
  // gives way: while you stand at the start place the camera pulls back and pans towards you until the hero's posed mesh is inside the picture;
  // only when that is not enough does your hero shrink, and never below FIT_MIN. Once you walk the normal hall camera is back.
  const FIT_MIN = 0.8, FIT_EDGE = 8;
  let pull = 0, fitT = 0;
  const bbv = new T.Box3(), cv = new T.Vector3();
  function heroRight(a) {   // the right edge (px) of the hero's real posed mesh on the screen
    const g = a.hero.group; g.updateMatrixWorld(true); bbv.setFromObject(g, true); let x1 = -1e9;
    for (const x of [bbv.min.x, bbv.max.x]) for (const y of [bbv.min.y, bbv.max.y]) for (const z of [bbv.min.z, bbv.max.z]) { cv.set(x, y, z).project(cam); x1 = Math.max(x1, (cv.x + 1) / 2 * innerWidth); }
    return x1;
  }
  let ghostAt = false, ghost = 0, ghosted = null;   // ghost: 0 solid, 1 see-through
  function fade(a, dt) {
    ghost += ((ghostAt && shot.k < 0.05 ? 1 : 0) - ghost) * Math.min(1, dt * 7); if (ghost < 0.01) ghost = 0;
    const g = ghost && a && a.hero ? a.hero.group : null;
    if (ghosted && ghosted.g !== g) { for (const [n, m] of ghosted.was) { n.material.dispose(); n.material = m; } ghosted = null; }
    if (!g) return;
    if (!ghosted) { ghosted = {g, was: []}; g.traverse((n) => { if (n.isMesh && n.material && !Array.isArray(n.material)) { ghosted.was.push([n, n.material]); n.material = n.material.clone(); n.material.transparent = true; } }); }
    for (const [n, m] of ghosted.was) n.material.opacity = (m.transparent ? m.opacity : 1) * (1 - 0.64 * ghost);
  }
  function fitStep(a, dt, atStart) {
    if (!atStart || !a || !a.hero || !a.hero.group.parent) { pull += (0 - pull) * Math.min(1, dt * 3); return; }
    fitT -= dt; if (fitT > 0) return; fitT = 0.6;
    const x1 = heroRight(a), g = a.hero.group;
    if (x1 > innerWidth - FIT_EDGE) { if (pull < 1) pull = Math.min(1, pull + 0.14); else if (g.scale.x > FIT_MIN) g.scale.setScalar(Math.max(FIT_MIN, g.scale.x - 0.05)); }
    else if (x1 < innerWidth - 70 && pull > 0) pull = Math.max(0, pull - 0.05);
  }
  const wire = (c) => isChar(c) ? FALLBACK : c;   // the server and pages from before 12-24 know Void Titan's numbers only (chars.js packFace carries the rest)
  function dress(a, c) {
    if (a.heroCh === c) return; a.heroCh = c; const want = c;
    (isChar(c) ? loadChar(V, c) : V.showcaseHero(c)).then((h) => {   // chars.js: the lobby's own characters
      if (!avs.has(a.id) || a.heroCh !== want) { h.dispose && h.dispose(); return; }
      if (a.hero) { a.holder.remove(a.hero.group); a.hero.dispose && a.hero.dispose(); }
      a.hero = h; a.holder.add(h.group);
      if (BEACHY) h.group.traverse((n) => { const m = n.isMesh && n.material; if (m && !Array.isArray(m) && m.emissive && m.map) { m.emissiveMap = m.map; m.emissive.set(0x504840); m.emissiveIntensity = 0.7; m.needsUpdate = true; } });   // the Party Room (12-23): a soft light of its own so the characters stay bright
      if (a.greet) { a.greet = false; if (h.emote) h.emote(); a.waveT = 1.6; }   // arcade-profile: a newly picked avatar waves hello
    }).catch((e) => console.error('lobby hero ' + (charOf(c) || ROSTER[c] || {n: c}).n, e));
  }
  function drop(id) { const a = avs.get(id); if (!a) return; root.remove(a.holder); a.tag.remove(); if (a.hero && a.hero.dispose) a.hero.dispose(); avs.delete(id); }

  /* ---------------- the strollers (crowd.js): scenery, drawn like players, never counted, invited or chatting ---------------- */
  let crowd = null; const southHid = {on: false, list: []};
  // the terrace's four walkers (cast-1: Mags, Dez and two animals): the same strollers, on the sand south of the pool. TCX shifts the terrace to the street's middle; the pool is never walked into (walkRound)
  const TCX = 62; let tcrowd = null;
  const mkTerraceCrowd = () => { if (ROOM !== 'hall') return null; const ix = (id) => CHARS.findIndex((c) => c.id === id); const ids = ['mags', 'dez', 'bunny', 'frog'].filter((id) => ix(id) >= 0); if (!ids.length) return null;
    const c = makeCrowd({n: ids.length, doors: [...PLACED, ...MACHINES].filter((x) => x.front.x > 41 && x.front.z < 20).map((x) => ({x: x.front.x - TCX, z: 14.5})), street: {x: 19, z0: 13.4, z1: 21}, way: (f, t) => { const q = walkRound({x: f.x + TCX, z: f.z}, {x: t.x + TCX, z: t.z}); return {x: q.x - TCX, z: q.z}; }, heroes: ids.map((id) => CHAR0 + ix(id))});
    c.list.forEach((b, i) => { b.name = ids[i].toUpperCase(); b.ch = CHAR0 + ix(ids[i]); b.x = -10 + i * 7; b.z = 16 + (i % 2) * 3; }); return c; };
  function strollers(dt) {
    // phone-speed: LOW walks one stroller (each is a skinned, animated hero)
    // 12-23: no stroller stops at the featured cabinet or its neighbours (x within 4), nor stands within 1.8 m of you: the start view is yours
  if (!tcrowd) tcrowd = mkTerraceCrowd();
  if (!crowd) crowd = makeCrowd({n: BEACHY ? 0 : DETAIL === 'low' ? 1 : 2, doors: (PLACED.some((x) => Math.abs(x.front.x) > 4) ? PLACED.filter((x) => Math.abs(x.front.x) > 4) : PLACED).map((x) => ({x: x.front.x, z: x.front.z + 1.2})), street: {x: WALK.x, z0: WALK.z0, z1: 4.5}, way: walkRound, heroes: ROSTER.map((r, i) => r.stick || i === ch ? -1 : i).filter((i) => i >= 0)});
    crowd.step(dt); if (tcrowd) tcrowd.step(dt);
    for (const [cr, ox] of [[crowd, 0], ...(tcrowd ? [[tcrowd, TCX]] : [])]) for (const b of cr.list) {
      if (ox && me() && Math.abs(b.x + ox - me().x) > 34) { if (b.o) { b.o.holder.visible = false; b.o.tag.style.display = 'none'; } continue; }   // the terrace walkers are only drawn when you are on that side of the floor
      let o = b.o;
      if (!o) {
        const holder = new T.Group(); root.add(holder); const tag = document.createElement('div'); tag.className = 'ltag npc'; tag.textContent = b.name + ' '; const mk = document.createElement('small'); mk.textContent = 'BOT'; tag.appendChild(mk); $('#lTags').appendChild(tag);
        o = b.o = {holder, tag, hero: null, f: b.f};
        (isChar(b.ch) ? loadChar(V, b.ch) : V.showcaseHero(b.ch).then((h) => h.dispose ? withStyle(T, h, STROLL[cr.list.indexOf(b) % STROLL.length], 'hero ' + b.ch, () => h.dispose(), {always: true}) : h)).then((h) => { o.hero = h; holder.add(h.group); }).catch((e) => console.error('lobby stroller', e));
      }
      let df = b.f - o.f; df = Math.atan2(Math.sin(df), Math.cos(df)); o.f += df * Math.min(1, dt * 10);
      o.holder.position.set(b.x + ox, 0, b.z); o.holder.visible = shot.k < 0.3 && !(me() && Math.hypot(b.x + ox - me().x, b.z - me().z) < 1.8) && !(me() && between({x: b.x + ox, z: b.z, half: 0, h: 2}, me(), {x: cam.position.x - ORG[0], y: cam.position.y - ORG[1], z: cam.position.z - ORG[2]}));   // arcade-profile: no walker steps into the portrait, nor between the camera and the player
      if (o.hero) { o.hero.group.rotation.y = o.f + P.yawOff; if (o.hero.styled) b.speed = o.hero.styled.pace; o.hero.update(dt, t, !!b.m, b.speed); if (b.wave > 1.55 && o.hero.emote) o.hero.emote(); }
      tp.set(b.x + ox + ORG[0], P.tagY + (b.gy || 0), b.z + ORG[2]).project(cam); const on = tp.z < 1 && Math.abs(tp.x) < 1.1 && Math.abs(tp.y) < 1.1 && o.holder.visible;
      o.tag.style.display = on ? '' : 'none'; if (on) o.tag.style.transform = `translate(${(tp.x + 1) / 2 * innerWidth}px,${(1 - tp.y) / 2 * innerHeight}px) translate(-50%,-100%)`;
    }
  }

  /* ---------------- chat ---------------- */
  // Settings > Town chat (RJ 12-14, the post went public and his boys play): off hides the box and shows nobody's lines
  let chatOn = true; try { chatOn = localStorage.getItem('brp-chat') !== '0'; } catch (_) {}
  function paintChat() { $('#lobby').classList.toggle('nochat', !chatOn); document.querySelectorAll('#stChat button').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.v === '1') === chatOn))); }
  document.querySelectorAll('#stChat button').forEach((b) => { b.onclick = () => { chatOn = b.dataset.v === '1'; try { localStorage.setItem('brp-chat', chatOn ? '1' : '0'); } catch (_) {} if (!chatOn) $('#lChatLog').textContent = ''; paintChat(); }; });
  paintChat();
  const chatLog = $('#lChatLog'), chatIn = $('#lChatIn');
  function chatLine(name, text, cls = '') {
    const li = document.createElement('li'); if (cls) li.className = cls;
    if (name) { const b = document.createElement('b'); b.textContent = name + ': '; li.appendChild(b); }
    li.appendChild(document.createTextNode(text)); chatLog.appendChild(li); while (chatLog.children.length > 40) chatLog.firstChild.remove(); chatLog.scrollTop = chatLog.scrollHeight;
  }
  $('#lChatForm').onsubmit = (e) => { e.preventDefault(); const v = chatIn.value.trim(); if (!v) { chatIn.blur(); return; } if (!link) { chatLine('', 'You are offline, so nobody can read this.', 'sys'); return; } send({t: 'chat', text: v}); chatIn.value = ''; chatIn.blur(); };   // and walking works again at once
  chatIn.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') chatIn.blur(); };
  chatIn.onfocus = () => { for (const k in held) held[k] = false; $('#lChat').classList.add('open'); };
  $('#lChatHead').onclick = () => $('#lChat').classList.toggle('open');

  /* ---------------- network ---------------- */
  function onMsg(m) {
    if (m.t === 'state') {
      const seen = new Set();
      // UC-HUB 1a: the first state that lists our server id takes over from the local hero, which stays where it stood (carry)
      if (pendId != null && m.p.some((p) => p[0] === pendId)) { const l = avs.get(LOCAL_ID); carry = l ? {x: l.x, z: l.z, f: l.tf} : null; myId = pendId; pendId = null; lastKey = ''; }
      for (const [id, name, c0, x, z, f0, mv, party] of m.p) {
        const u = unpackFace(f0, c0), f = u.f, c = id === myId && isChar(ch) ? ch : u.ch;
        seen.add(id); const fresh = !avs.has(id), a = avatar(id); a.name = name; a.party = party; dress(a, c);
        if (id === myId && fresh && carry) { a.x = a.tx = carry.x; a.z = a.tz = carry.z; a.f = a.tf = carry.f; carry = null; continue; }
        if (id !== myId || fresh) { const w = toW(x, z); a.tx = w.x; a.tz = w.z; a.tf = f; a.m = mv; if (fresh) { a.x = w.x; a.z = w.z; a.f = f; } }
      }
      if (pendId != null) seen.add(LOCAL_ID);   // UC-HUB 1a: the local hero stays until its server twin shows
      for (const id of [...avs.keys()]) if (!seen.has(id)) drop(id);
      parties = m.pt; ui();
    } else if (m.t === 'chat') { if (!chatOn) return; chatLine(m.name, m.text, m.id === myId ? 'me' : ''); $('#lChat').classList.add('fresh'); setTimeout(() => $('#lChat').classList.remove('fresh'), 1500);
    } else if (m.t === 'emote') { const a = avs.get(m.id); if (a && a.hero && a.hero.emote) a.hero.emote(); if (a) a.waveT = 1.6; }
    else if (m.t === 'invite') { invite = {from: m.from, name: m.name, until: t + 20}; ui(); sfx.play('ui_click'); hub.onInvite(); }   // or it lapses unseen behind a menu
    else if (m.t === 'pcode') { pcode = m.code ? {code: m.code, until: m.until} : null; keepPcode(m.code || null); if (m.code && wantShare) { wantShare = false; share(m.code); } ui(); }
    else if (m.t === 'go') { goMsg = m; ui(); sfx.play('ui_confirm'); hub.onInvite(); }
    else if (m.t === 'note') { if (/not valid/.test(m.msg)) keepPcode(null); note(m.msg); }
    else if (m.t === 'match') { const room = m.room; keepTicket(m.ticket || null); note('MATCH FOUND: ' + m.names.join(', ')); sfx.play('ui_confirm'); leave(); onMatch(room, ch, m.names); }
  }
  // UC-HUB 1: the hub's own hero, at once and with no server: walking starts the moment the hero model is in (it is preloaded on the title)
  function enterLocal(c, at) {
    build(); if (board) board.refresh(); ch = c; if (link) { link.close(); link = null; } pendId = null; carry = null; dialing = null; dialTok++;
    avs.forEach((_, id) => drop(id)); parties = []; invite = null; myId = LOCAL_ID;
    const nm = $('#lName').value || save.data.name || ('Hunter' + Math.floor(100 + Math.random() * 900));
    $('#lName').value = nm; if (save.data.name !== nm.slice(0, 14)) { save.data.name = nm.slice(0, 14); save.save('name'); }
    const a = avatar(LOCAL_ID); a.name = nm; a.party = 0; dress(a, c); a.x = a.tx = at.x; a.z = a.tz = at.z; a.f = a.tf = at.f || 0;
    $('#lShard').textContent = ROOM === 'school' ? 'THE LAB' : ROOM === 'quake' ? 'THE QUAKE ROOM' : ROOM === 'puzzle' ? (PARTY ? 'THE PARTY ROOM' : CAMERA ? 'THE CAMERA ROOM' : 'THE PUZZLE ROOM') : 'ARCADE'; open = true; attach(); ui();
    return a;
  }
  // UC-HUB 1a: dial the lobby server; the local hero keeps walking meanwhile. Resolves the link, or throws (the hub stays local).
  async function goOnline() {
    if (!open) throw new Error('the hub is not open');
    if (link) return link; if (dialing) return dialing;
    const nm = $('#lName').value || save.data.name, a = me();
    const tok = ++dialTok;
    dialing = net.enterLobby({name: nm, ch: wire(ch), party: ticket, join: readPcode() || undefined}, {onMsg, onBye: lost}, status).then((l) => {
      if (!open || tok !== dialTok) { l.close(); throw new Error('left the hub while dialling'); }
      dialing = null; link = l; pendId = l.id; $('#lShard').textContent = 'LOBBY ' + l.shard.slice(1);
      if (a && avs.get(LOCAL_ID)) send({t: 'pos', x: +toS(avs.get(LOCAL_ID).x, avs.get(LOCAL_ID).z).x.toFixed(2), z: +toS(avs.get(LOCAL_ID).x, avs.get(LOCAL_ID).z).z.toFixed(2), f: +packFace(avs.get(LOCAL_ID).tf, ch).toFixed(2), m: 0});
      ui(); return l;
    }, (e) => { if (tok === dialTok) dialing = null; throw e; });
    return dialing;
  }
  // a link that drops: the hall falls back to its local hero where ours stood (UC-HUB 1a)
  function lost(why) {
    link = null;
    const a = me(), at = a ? {x: a.x, z: a.z, f: a.tf} : {x: 0, z: 0, f: 0}; pendId = null; carry = null;
    avs.forEach((_, id) => drop(id)); parties = []; invite = null; myId = LOCAL_ID;
    const l = avatar(LOCAL_ID); l.name = $('#lName').value; dress(l, ch); l.x = l.tx = at.x; l.z = l.tz = at.z; l.f = l.tf = at.f;
    $('#lShard').textContent = ROOM === 'school' ? 'THE LAB' : ROOM === 'quake' ? 'THE QUAKE ROOM' : ROOM === 'puzzle' ? (PARTY ? 'THE PARTY ROOM' : CAMERA ? 'THE CAMERA ROOM' : 'THE PUZZLE ROOM') : 'ARCADE'; ui(); hub.onLost(why);
  }
  function leave() { $('#lNote').textContent = ''; noteT = 0; open = false; dialing = null; dialTok++; pendId = null; if (link) { link.close(); link = null; } detach(); for (const k in held) held[k] = false; target = null; avs.forEach((_, id) => drop(id)); }
  const send = (m) => link && link.send(m);

  /* ---------------- the screen ---------------- */
  const me = () => avs.get(myId);
  const myParty = () => { const a = me(); return a && parties.find((p) => p[0] === a.party); };
  function nearest() {
    const a = me(); if (!a) return null; let best = null, bd = INVITE_NEAR;
    for (const b of avs.values()) { if (b === a || b.party === a.party) continue; const d = Math.hypot(b.x - a.x, b.z - a.z); if (d < bd) { bd = d; best = b; } }
    return best;
  }
  function note(msg) { $('#lNote').textContent = msg; noteT = /could not|no fight|is full|lost|offline/i.test(msg) ? 9 : 4; }   // bad news stays long enough to read
  // a game that plays online by room code (Smashed TV) reads this, so a party of two or more meets in the same room with no link to send
  function partyRoom(pt, lead) {
    try {
      if (!pt || pt[2].length < 2) { localStorage.removeItem('arcade-party-room'); return; }
      const key = pt[0] + ':' + pt[2].map((id) => avs.get(id)?.name || '').sort().join('|'); let h = 2166136261, code = '';
      for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619) >>> 0;
      for (let i = 0; i < 4; i++, h = Math.floor(h / 24)) code += 'ABCDEFGHJKLMNPQRSTUVWXYZ'[h % 24];
      localStorage.setItem('arcade-party-room', JSON.stringify({code, lead: !!lead, at: Date.now()}));
    } catch (_) {}
  }
  function ui() {
    const pt = myParty(), lead = pt && pt[1] === myId, q = pt && pt[3] != null;
    if (link) partyRoom(pt, lead);
    $('#lCount').textContent = avs.size <= 1 ? 'only you here' : avs.size + '/' + SHARD_CAP + ' players';   // the walkers marked BOT are not counted
    $('#lMembers').innerHTML = pt ? pt[2].map((id) => { const a = avs.get(id); if (!a) return ''; const r = charOf(a.heroCh) || ROSTER[a.heroCh] || ROSTER[0];
      return `<li style="--c:${r.col}">${id === pt[1] ? '★ ' : ''}${esc(a.name)}${id === myId ? ' (you)' : ''}<small>${r.ic || ''} ${r.n}</small></li>`; }).join('') : '';
    $('#lPartyN').textContent = pt ? pt[2].length + '/' + MAX_HEROES : '';
    const find = $('#lFind'); find.textContent = q ? 'CANCEL SEARCH' : 'FIND MATCH'; find.disabled = !lead; $('#lNow').disabled = !lead;
    $('#lSearch').textContent = q ? 'Searching for players… ' + pt[3] + ' s' : lead ? (pt[2].length > 1 ? 'You lead this party.' : 'Find a match, or play now alone.') : 'Your party leader starts the search.';
    $('#lLeaveP').hidden = !pt || pt[2].length < 2;
    if ($('#lShare')) { $('#lShare').hidden = !INVITES_LIVE; $('#lShare').disabled = !link || !lead; $('#lRevoke').hidden = !INVITES_LIVE || !pcode || !lead; $('#lGoRow').hidden = !INVITES_LIVE || !lead || !pt || pt[2].length < 2; }
    const two = !!pt && pt[2].length >= 2; if (two && !partyAuto) $('#lobby .lparty').classList.add('open'); partyAuto = two;   // opens itself when somebody joins; closed again by tapping PARTY
    if ($('#lGo')) { $('#lGo').hidden = !goMsg; if (goMsg) { const g = GO_GAMES.find((x) => x[0] === goMsg.game); $('#lGoText').textContent = 'YOUR PARTY IS STARTING ' + (g ? g[1].toUpperCase() : goMsg.game.toUpperCase()); } }
    $('#lobby .lparty').classList.toggle('q', !!q);   // lobby-buttons-phone: a folded party panel still shows the search line
    $('#lInviteBox').hidden = !invite; if (invite) $('#lInviteWho').textContent = invite.name + ' invites you to their party';
  }
  function share(code) {
    const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('party', code);
    const url = u.href, text = 'Join my party in the arcade';
    if (navigator.share) navigator.share({title: 'Arcade party', text, url}).catch(() => {});
    else (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => note('Invite link copied. It works for 2 hours.'), () => note(url));
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const act = {
    emote() { if (link) { send({t: 'emote'}); return; } const a = me(); if (a && a.hero && a.hero.emote) a.hero.emote(); if (a) a.waveT = 1.6; },   // UC-HUB 1a: offline, the wave plays here
    invite() { if (!link) { note('You are offline, so there is nobody to invite.'); return; } const b = nearest(); if (!b) { note('Walk up to another player to invite them.'); return; } send({t: 'invite', to: b.id}); },
    accept() { if (!invite) return; send({t: 'accept', from: invite.from}); invite = null; ui(); },
    decline() { invite = null; ui(); },
    find() { const pt = myParty(); send({t: pt && pt[3] != null ? 'unqueue' : 'queue'}); },
    now() { send({t: 'now'}); },
    leaveParty() { keepTicket(null); keepPcode(null); pcode = null; send({t: 'leaveParty'}); },
    share() {   // INVITE A FRIEND: ask the server for (or renew) the code, then hand the link to the share sheet or the clipboard
      if (!link) { note('You are offline, so there is nobody to invite.'); return; }
      wantShare = true; clearTimeout(shareT); shareT = setTimeout(() => { if (wantShare) { wantShare = false; note('Invite links are not available yet.'); } }, 3500); send({t: 'pcode'});
    },
    revoke() { send({t: 'prevoke'}); },
    goStart() { send({t: 'go', game: $('#lGoGame').value}); },
    goNow() { if (!goMsg) return; const g = GO_GAMES.find((x) => x[0] === goMsg.game); try { localStorage.setItem('arcade-party-room', JSON.stringify({code: goMsg.room, lead: !!goMsg.lead, at: Date.now()})); } catch (_) {}
      const url = g ? g[2].replace('{room}', goMsg.room) : null; goMsg = null; ui(); if (url) location.assign(new URL(url, location.href).href); },
    goNo() { goMsg = null; ui(); },

  };
  $('#lEmote').onclick = act.emote; $('#lInvite').onclick = act.invite; $('#lAccept').onclick = act.accept; $('#lDecline').onclick = act.decline;
  // the invite controls exist only on the hall's page (the other rooms' pages have their own copy of the card without them)
  if ($('#lShare')) { $('#lShare').onclick = act.share; $('#lRevoke').onclick = act.revoke; $('#lGoStart').onclick = act.goStart; $('#lGoBtn').onclick = act.goNow; $('#lGoNo').onclick = act.goNo;
  $('#lGoGame').innerHTML = GO_GAMES.map((g) => '<option value="' + g[0] + '">' + g[1] + '</option>').join(''); }
  $('#lFind').onclick = act.find; $('#lNow').onclick = act.now; $('#lLeaveP').onclick = act.leaveParty;
  $('#lobby .lparty h3').onclick = () => $('#lobby .lparty').classList.toggle('open');   // lobby-buttons-phone: tap PARTY to unfold the members on a phone
  // the name is set on the profile card (profile.js), which saves it and calls setName
  const MOVE = {KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r'};
  function key(e, down) {
    if (paused) return true;   // a game is up over the town
    if (!open || $('#lobby').hidden || e.target.tagName === 'INPUT') return false;
    if (down && (e.ctrlKey || e.metaKey || e.altKey)) return false;   // the browser's own shortcuts (Ctrl+F, Ctrl+D, Cmd+S)
    if (MOVE[e.code]) { held[MOVE[e.code]] = down; if (down) target = null; e.preventDefault(); return true; }
    if (!down || e.repeat) return true;
    if (e.code === 'Enter' && link && chatOn) { e.preventDefault(); chatIn.focus(); return true; }
    if (e.code === 'Escape') { e.preventDefault(); hub.onEsc(); return true; }   // the arcade's menu
    if (e.code === 'KeyE' && hub.onAct()) { e.preventDefault(); return true; }   // E plays the machine in reach (else it waves)
    const k = {KeyE: 'emote', KeyF: 'invite', KeyY: 'accept', KeyQ: 'find'}[e.code]; if (k) { e.preventDefault(); act[k](); }
    return true;
  }
  addEventListener('blur', () => { for (const k in held) held[k] = false; });   // the keyup goes to the other window
  // lobby-phone: a touch stick (index.html #lStick, shown only on touch screens): its direction walks like the keys, analog
  const padV = {x: 0, z: 0}, focus = {x: 0, z: 0, k: 0};   // UC-HUB 3b: the gamepad's left stick (hub.js setPad), analog like the touch stick
  const stickV = {x: 0, z: 0}, stickEl = $('#lStick'), knob = stickEl && stickEl.querySelector('i');let stickId = null;
  if (stickEl) {
    const set = (e) => {const r = stickEl.getBoundingClientRect(), R = r.width / 2;let dx = (e.clientX - r.left - R) / R, dy = (e.clientY - r.top - R) / R;const L = Math.hypot(dx, dy);if (L > 1) {dx /= L;dy /= L}
      stickV.x = Math.abs(dx) > .15 ? dx : 0;stickV.z = Math.abs(dy) > .15 ? dy : 0;target = null;knob.style.transform = `translate(${dx * R * .55}px,${dy * R * .55}px)`};
    const off = () => {stickId = null;stickV.x = stickV.z = 0;knob.style.transform = ''};
    stickEl.addEventListener('pointerdown', (e) => {e.preventDefault();stickId = e.pointerId;try {stickEl.setPointerCapture(stickId)} catch (_) {}set(e)});
    stickEl.addEventListener('pointermove', (e) => {if (e.pointerId === stickId) set(e)});
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) stickEl.addEventListener(ev, off);
    // an app switch, a call or a lock screen can swallow the finger's lift: the walker must not walk on (keys: the same)
    const letGo = () => { off(); for (const k in held) held[k] = false; };
    addEventListener('blur', letGo); addEventListener('pagehide', letGo); document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });
  }
  // a press on a machine plays it. A press on the floor moves nobody (RJ 12-17 "Get rid of click to walk"): it points at the way that does
  const ray = new T.Raycaster(), ndc = new T.Vector2(); let nudgeT = 0;
  function nudge() {
    const el = document.body.classList.contains('desk') ? $('#lobby .lhelp') : stickEl; if (!el) return;
    el.classList.remove('gone', 'nudge'); void el.offsetWidth; el.classList.add('nudge'); clearTimeout(nudgeT); nudgeT = setTimeout(() => el.classList.remove('nudge'), 1400);
  }
  addEventListener('pointerdown', (e) => {
    if (paused || !open || shot.to > 0 || $('#lobby').hidden || e.target.id !== 'view') return;   // not while the profile card is up
    ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, cam);
    if (hub.pick(ray, {x: e.clientX / innerWidth, y: e.clientY / innerHeight})) return;   // a click on a machine walks there and plays it
    nudge();
  });

  /* ---------------- the frame ---------------- */
  const eye = new T.Vector3(), look = new T.Vector3(), eased = new T.Vector3(1e9, 0, 0), tp = new T.Vector3();
  const push = {k: 0, s: null, at: null};
  const pushIn = (s) => { push.s = s; if (s) push.at = s; };
  function frame(dt) {
    if (paused) return;   // lobby-cabs: a game covers the town, so nothing under it is drawn or walked
    dt = Math.min(dt, 0.1); t += dt; V.setStage('void'); V.boss.pivot.visible = false;
    const a = me();
    if (a) {   // walk this player's hero: keys, or towards the clicked spot
      let vx = (held.r ? 1 : 0) - (held.l ? 1 : 0) + stickV.x + padV.x, vz = (held.d ? 1 : 0) - (held.u ? 1 : 0) + stickV.z + padV.z;
      if (ride) { stepRide(a, dt); vx = vz = 0; target = null; }   // the water slide carries the hero: no walking meanwhile
      if (!vx && !vz && target) { const aim = ROOM === 'hall' ? detour(a, viaWest(a, target)) : target; vx = aim.x - a.x; vz = aim.z - a.z; if (Math.hypot(vx, vz) < 0.25) { target = null; arrived = true; vx = vz = 0; } }
      const L = Math.hypot(vx, vz), push = stickV.x || stickV.z || padV.x || padV.z ? Math.min(1, L) : 1; a.m = L > 0 ? 1 : 0;   // lobby-run-anim: only the stick is analog
      if (L) { const sp = walkSpeed(push), to = {x: a.x + vx / L * sp * dt, z: a.z + vz / L * sp * dt}, p = walkRound(a, to); a.tf = Math.atan2(p.x - a.x || vx, p.z - a.z || vz); a.x = p.x; a.z = p.z; a.x = Math.max(BOUND.x0, Math.min(BOUND.x1, a.x)); a.z = Math.max(BOUND.z0, Math.min(BOUND.z1, a.z)); }
      a.tx = a.x; a.tz = a.z;
      sendT -= dt; const k = [a.x.toFixed(2), a.z.toFixed(2), a.tf.toFixed(2), a.m, ch].join();
      if (k !== lastKey && sendT <= 0) { send({t: 'pos', x: +toS(a.x, a.z).x.toFixed(2), z: +toS(a.x, a.z).z.toFixed(2), f: +packFace(a.tf, ch).toFixed(2), m: a.m}); lastKey = k; sendT = SEND_DT; }
    }
    strollers(dt);
    hub.onFrame(dt, a, t);   // the machines, their labels and the prompt
    const near = nearest(), pt = myParty();
    for (const b of avs.values()) {
      if (b !== a) { const k = Math.min(1, dt * 10); b.x += (b.tx - b.x) * k; b.z += (b.tz - b.z) * k; }
      let df = b.tf - b.f; df = Math.atan2(Math.sin(df), Math.cos(df)); b.f += df * Math.min(1, dt * 12);
      { const gy = b === a && ride ? b.gy : standY(b.x, b.z); b.gy = b.gy === undefined || (b === a && ride) ? gy : b.gy + (gy - b.gy) * Math.min(1, dt * 12); }
      b.holder.position.set(b.x, b.gy, b.z); b.holder.visible = b !== a || push.k < 0.3; if (b.hero) { b.hero.group.rotation.y = b.f + P.yawOff; b.hero.update(dt, t, !!b.m && (b === a || Math.hypot(b.tx - b.x, b.tz - b.z) > 0.05 || b.m)); }
      const mine = pt && pt[2].includes(b.id); b.ring.visible = b === a || !!mine; b.ring.material.color.set(b === a ? 0xf0cd7a : 0x38bdf8);
      // name tag over the head
      tp.set(b.x + ORG[0], P.tagY + (b.gy || 0), b.z + ORG[2]).project(cam); const on = tp.z < 1 && Math.abs(tp.x) < 1.1 && Math.abs(tp.y) < 1.1;
      b.tag.style.display = on ? '' : 'none';
      if (on) {
        b.tag.style.transform = `translate(${(tp.x + 1) / 2 * innerWidth}px,${(1 - tp.y) / 2 * innerHeight}px) translate(-50%,-100%)`;
        const lead = parties.some((p) => p[1] === b.id && p[2].length > 1);
        const html = (lead ? '★ ' : '') + esc(b.name) + (b === near ? '<b>' + (document.body.classList.contains('desk') ? 'F: INVITE' : 'NEARBY') + '</b>' : '') + (b.waveT > 0 ? '<i>👋</i>' : '');
        if (b.tag._h !== html) { b.tag.innerHTML = html; b.tag._h = html; }
        b.tag.classList.toggle('me', b === a); b.tag.classList.toggle('party', !!mine && b !== a);
      }
      if (b.waveT > 0) b.waveT -= dt;
    }
    if (invite && t > invite.until) { invite = null; ui(); }
    if (noteT > 0) { noteT -= dt; if (noteT <= 0) $('#lNote').textContent = ''; }
    if (pt && pt[3] != null && Math.floor(t) !== Math.floor(t - dt)) { pt[3]++; ui(); }   // the search clock ticks between server states
    const bmix = ROOM === 'hall' && a ? (() => { const u = Math.max(0, Math.min(1, (a.x - 14) / 26)); return u * u * (3 - 2 * u); })() : 0;
    for (const c of V.scene.children) if (c.isInstancedMesh) { if (!hiddenDeck.includes(c)) hiddenDeck.push(c); c.visible = false; c.count = 0; }   // the showcase's own deck of cabinets (void-titan/view.js) sits 170 m away at the origin: not seen here, but drawn (175k triangles)
    mood.wear(bmix); hall.setMix(bmix); if (a && a.x > 6) hall.loadTerrace(); hall.setHurry(!!a && a.x > 14 && a.z < 19); hall.hideTerrace(!!a && a.z > 8 && (a.x < -15 || (a.z > 19 && a.x < 12)));   /* the beach is behind walls from these rooms: not drawn (about a quarter of the Lab's triangles). From the open hall (x > -15, z < 19) a strip of it shows, so it stays there: measured pixel by pixel */ if (a && a.x > 40) hall.near(a.z); else if (a) hall.near(a.z > 6 || a.x < -36 ? a.z : 0, a.x);
    { const sth = !!a && a.z > 26; if (sth !== southHid.on) { southHid.on = sth; if (sth) { southHid.list = []; for (const c of root.children) if (c.visible && c.isGroup && c.position.x < 38 && c.position.z < 22 && c !== hall.group && c.name !== 'cabinet-parts') { c.visible = false; southHid.list.push(c); } } else { for (const c of southHid.list) c.visible = true; southHid.list = []; } } }   // the hall's machines are not drawn from the south
    if (shot.k > 0) { V.key.intensity *= 1 + 0.9 * shot.k; V.hemi.intensity *= 1 + 0.5 * shot.k; }   // arcade-profile: the hero lit from the front for its portrait
    // camera: behind and above this player's hero, easing after it
    // UC-HUB 3b/3c: during a walk-in (or out) the camera leans towards the machine by focus.k (0..1)
    const fk = focus.k, mix = (u, v) => u + (v - u) * fk;
    cam.aspect = innerWidth / innerHeight;
    // the whole horseshoe from the door on a wide screen; higher and close behind the player on an upright one
    const up = Math.max(0, Math.min(1, (1.5 - cam.aspect) / 0.9)), short = innerHeight < 500 ? 1 - up : 0;
    const px = a ? a.x : 0, dz = a ? (a.z - 2.6) * (0.35 + 0.45 * up) : 0, fx = px * (0.3 + 0.55 * up);
    let C = {y: 8.3 + 3.3 * up - 1.4 * short, z: 15 - 3.8 * up - 2.2 * short, ly: 2.35 - 1.3 * up, lz: -2 - 1.6 * up};
    cam.fov = 42 + 20 * up;
    let ex = fx, ez = dz, lookX = null;
    if (BEACHY) { C = {y: 8.6 + 1.0 * up - 0.5 * short, z: 13.0 + 1.6 * up - 0.3 * short, ly: 1.2, lz: -2.4}; ex = px * 0.25; ez = 0; cam.fov = 50 + 12 * up; if (CAMERA) { C.y -= 1.2 * up; C.z -= 1.2 * up; C.ly -= 0.8 * up; cam.fov -= 2 * up; } }   // the Camera Room: upright, lower and closer, so the sky is not a fifth of the picture   // the Party Room (12-23): the whole half circle in view, the player small in front of it
    if (ROOM === 'hall') {
      // the hall's camera (RJ 12-17 "more zoomed in and theatrical"): low, over the player's shoulder. Walking up to a machine eases it in to frame
      // that machine's screen; pressing play pushes on into the screen (pushIn). It stays on the floor's side of the machines and inside the walls.
      const sm = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }, lp = (u, v, k) => u + (v - u) * k;
      const az = a ? a.z : 2.6, inWall = (v) => Math.max(a && a.x < -38 ? -72 : 1.6 - HALL.x, Math.min(TERRACE.x1 - 6, v));   // the hall runs on into the terrace: the eye may follow to its far end
      let s = null, sd = 1e9; for (const q of [...PLACED, ...MACHINES]) { const d = Math.min(Math.hypot(px - q.front.x, az - q.front.z), q.also ? Math.hypot(px - q.also.x, az - q.also.z) : 1e9); if (d < sd) { sd = d; s = q; } }
      let e = [px * 0.97 + 0.75 * (1 - up), 3.75 + 2.3 * up - 0.25 * short, az + 6.1 + 2.6 * up - 0.5 * short], l = [px * 0.98, 1.85 - 0.45 * up, az - 3.6];
      const ay = a && a.gy > 0 ? a.gy : 0; e[1] += ay * 0.85 + (2.3 + 9 * up) * bmix; l[1] += ay * 0.85 - (1.1 + 2.4 * up) * bmix; e[2] += (10.5 + 6 * up) * bmix; l[2] -= (1.0 + 3.5 * up) * bmix;   // out on the terrace the eye stands higher and further back: the pool and the slide in one picture   // up the dune: the eye climbs with the hero
      { const sth = sm((az - 20) / 8); e[1] -= (1.2 + 2.0 * up) * sth; l[2] += (2.6 - 5.5 * up) * sth; }   // on the Camera Deck and in the Puzzle Garden the eye is lower and looks less far ahead: the machines and the star fill the picture, the planks or lawn the lower part
      { const al = a && a.x < -38 && a.z > 8 ? 1 : 0, gr = a && a.z > 22 && a.z < 40 && (a.x > -4 && a.x < 28 || a.x < -13 && a.x > -38 || a.x > 26 && a.x < 39) ? 1 : 0;   // the Lab and the Stage are framed like the Garage (phase 4)   // the Dark Alley: the eye a little higher, the whole marquee in view; the Garage: the player in the lower third, the turntable and two machines above
        if (al) { e[1] += 0.9 + 1.2 * up; e[2] += 2.4 * up; l[1] += 0.9 + 1.3 * up; } if (gr) { e[1] += 1.0 + 1.6 * up; e[2] += 1.5 + 3.4 * up; l[1] += 0.5 + 0.1 * up; l[2] += 0.3 * up; if (a.x < -13 && a.x > -38) e[2] += 1.5 * up; } }   // the Lab's upright camera stands 1.5 m further back (the player's head was cut by the stick)
      cam.fov = 42 + 17 * up + 10 * bmix;
      fitStep(a, dt, !!a && !CAMERA && ROOM === 'hall' && Math.hypot(a.x - START.x, a.z - START.z) < 0.6 && up > 0.5 && !focus.k && shot.k < 0.05 && !push.s);
      const w = s ? sm((3.4 - sd) / 2.6) * 0.88 : 0;
      ghostAt = w > 0.6 && !!a && !a.m && Math.hypot(a.x - START.x, a.z - START.z) > 0.6;   // solid on the first screen: a visitor meets their own figure there
      if (w) { const fe = [s.x - (px - s.x) * 0.35, s.h * 0.92 + 0.75 * up, s.front.z + 3.5 + 2.7 * up], fl = [s.x + (px - s.x) * 0.12, s.h * (0.62 - 0.12 * up), s.z];
        if (s.table && ROOM === 'hall') fe[0] = fl[0] = s.x + (px - s.x) * 0.45;   // the air hockey table and the player beside it, both in an upright picture
        // the featured cabinet is the first thing a visitor sees: whole, large, the player before it, from far enough back that nothing is distorted
        if (s.cab.id === FEATURED_ID) { fe.splice(0, 3, s.x + (px - s.x) * 0.3, 3.1 - 0.3 * up, s.z + 9.8 + 0.9 * up); fl.splice(0, 3, s.x + (px - s.x) * 0.3, 2.1 - 0.5 * up + 1.3 * (1 - up) + 1.0 * up, s.z); cam.fov = lp(cam.fov, 42 - 2 * up, w);
          fe[0] += (px - fe[0]) * 0.55 * pull; fl[0] += (px - fl[0]) * 0.55 * pull; fe[2] += 3.2 * pull; cam.fov += 9 * pull * w; }   // the START picture's give for a wide hero (fitStep)
        if ((s.z > 26 || s.lazy) && s.yaw) { const dd = 5.0 + 2.7 * up; fe[0] = s.x + Math.sin(s.yaw) * dd; fe[2] = s.z + Math.cos(s.yaw) * dd; fl[0] = s.x; }   // the Deck's and Garden's machines are turned in: the eye stands in front of the screen, not beside the row
        e = e.map((v, i) => lp(v, fe[i], w)); l = l.map((v, i) => lp(v, fl[i], w)); }
      push.k += ((push.s ? 1 : 0) - push.k) * Math.min(1, dt * 5.5);
      if (push.k > 0.002 && push.at) { const p = push.at, k = sm(push.k), pe = [p.x, p.h * 0.7, p.z + p.h * 0.5 + 0.55 + 1.3 * up], pl = [p.x, p.h * 0.645, p.z]; e = e.map((v, i) => lp(v, pe[i], k)); l = l.map((v, i) => lp(v, pl[i], k)); }
      C = {y: e[1], z: Math.min(HALL.front - 1 + 9 * up * bmix + Math.max(0, az - 15) + (3.5 - 3 * up) * sm((az - 16) / 8), e[2]), ly: l[1], lz: l[2]}; ex = inWall(e[0]); ez = 0; lookX = l[0]; { const kk = 1 - 0.22 * up * sm((az - 20) / 8) * (1 - w); C.z = l[2] + (C.z - l[2]) * kk; C.y = l[1] + (C.y - l[1]) * kk; }   // upright in the south areas: the eye 20% closer (out on the terrace the eye may stand 20 m further south: the pool, the slide and a row of machines in one picture) ex = inWall(e[0]); ez = 0; lookX = l[0];
    }

    fade(a, dt);
    if (board) board.mesh.visible = up < 0.5 && !BEACHY;   // an upright screen would cut the score board in half
    eye.set(ORG[0] + mix(ex, focus.x), mix(C.y, 4.2), ORG[2] + mix(C.z + ez, focus.z + 6.5)); look.set(ORG[0] + mix(lookX === null ? ex : lookX, focus.x), mix(C.ly, 1.9), ORG[2] + mix(C.lz + ez, focus.z - 2));
    shot.k += (shot.to - shot.k) * Math.min(1, dt * 5); if (Math.abs(shot.to - shot.k) < 0.002) shot.k = shot.to;
    if (shot.k > 0 && a) {   // arcade-profile: the eye in front of the hero's face, looking back at it
      const k = shot.k, sx = ORG[0] + a.x + shot.side;
      eye.lerp(tp.set(sx, shot.ey, ORG[2] + a.z + shot.dist), k); look.lerp(tp.set(sx, shot.ly, ORG[2] + a.z), k); cam.fov += (shot.fov - cam.fov) * k;
    }
    cam.position.lerp(eye, Math.min(1, dt * 6)); if (jump || cam.position.distanceTo(eye) > 30) cam.position.copy(eye);
    if (jump || eased.distanceTo(look) > 30) eased.copy(look); else eased.lerp(look, Math.min(1, dt * 7));
    jump = false; cam.lookAt(eased); cam.updateProjectionMatrix();
    if (a) hall.clear.tick(dt, a, {x: cam.position.x - ORG[0], y: cam.position.y - ORG[1], z: cam.position.z - ORG[2]});
    if (V.composer) V.composer.renderer.toneMappingExposure = 1.05 - 0.27 * bmix;
    V.bloom.strength += ((DETAIL === 'low' ? 0 : 0.3 - 0.22 * bmix) - V.bloom.strength) * Math.min(1, dt * 4);   // phone-speed: LOW draws no bloom (12 full-screen passes)
    V.tickFx(dt); V.draw();
  }
  // edge smoothing: view.js adds SMAA on desktop only; the hall's long thin edges (deck planks, pool rim, slide) are jagged without it, so the hall adds it itself on a phone (about 1.5 ms of GPU; see the terrace report)
  let smaa = null;
  function smooth(on) {
    const C = V.composer; if (!C) return;
    if (!on) { if (smaa) { C.removePass(smaa); smaa = null; } return; }
    if (smaa || C.passes.some((p) => p.constructor && p.constructor.name === 'SMAAPass')) return;
    import('three/addons/postprocessing/SMAAPass.js').then(({SMAAPass}) => { if (smaa || !open) return; const pr = V.renderer ? V.renderer.getPixelRatio() : 1; smaa = new SMAAPass(innerWidth * pr, innerHeight * pr); C.addPass(smaa); }).catch(() => {});
  }
  function attach() { if (!open) return; smooth(true); root.visible = true; $('#lTags').hidden = false; farLights(true); if (DETAIL === 'low') { V.bloom.strength = 0; globalThis.__sbfWarm = globalThis.__sbfWarm || performance.now(); } if (V.hook !== frame) V.setHook(frame); }
  const hiddenDeck = [];
  function detach() { for (const c of hiddenDeck) { c.visible = true; if (c.instanceMatrix) c.count = c.instanceMatrix.count; } hiddenDeck.length = 0; smooth(false); if (mood) mood.off(); if (V.composer) V.composer.renderer.toneMappingExposure = 1.05; ghostAt = false; ghost = 0; fade(null, 0); root.visible = false; $('#lTags').hidden = true; farLights(false); if (V.hook === frame) V.setHook(null); }
  // phone-speed: the fight's own point lights (rims, hero glows, the void's glow) stand 150 m from the hall and cannot reach it, but every
  // lit pixel still pays for each of them (14 lights in the hall's shaders, 2 of them its own). They are off while the hall is drawn.
  // (view.js's gatedRender turns bloom off at strength 0 only once __sbfWarm is set; the arcade never runs the fight's warm-up, so LOW sets it)
  const dark = [];
  function farLights(off) {
    if (!off) { for (const o of dark) o.visible = true; dark.length = 0; return; }
    if (dark.length) return;
    scene.updateMatrixWorld(); const mid = new T.Vector3(ORG[0], 3, ORG[2]), at = new T.Vector3();
    const mine = new Set(); root.traverse((o) => mine.add(o));
    scene.traverse((o) => { if ((o.isPointLight || o.isSpotLight) && o.visible && o.distance > 0 && !mine.has(o) && o.getWorldPosition(at).distanceTo(mid) > o.distance + 24) { o.visible = false; dark.push(o); } });
  }
  function stop() { for (const k in held) held[k] = false; target = null; stickV.x = stickV.z = padV.x = padV.z = 0; }
  function setHero(c, greet) { ch = c; try { sessionStorage.setItem('arcade.wear', c); } catch (e) { /* blocked storage */ } const a = me(); if (a && greet && a.heroCh !== c) a.greet = true; if (a) dress(a, c); if (link) send({t: 'hero', ch: wire(c)}); }   // dressed here at once; the server's state agrees after
  // arcade-profile: the camera's front shot of the player's hero (k 0 = the hall's own camera); the hero turns to face it
  function setShot(o) { Object.assign(shot, o); const a = me(); if (a && o.to > 0) { a.tf = 0; target = null; } }
  function setName(v) { send({t: 'name', name: v}); const a = me(); if (a) a.name = v; }
  const setPad = (x, z) => { padV.x = x; padV.z = z; if (x || z) target = null; };
  // UC-HUB 3a-3c: walk by itself to a spot, stand a hero at a door, and lean the camera to a door
  // the water slide (terrace-map.js RIDE): the hero is carried down the chute, flies a little and splashes into the pool, then climbs out at the pool's steps
  let ride = null;
  function stepRide(a, dt) {
    ride.u += dt * (8 + ride.u * 0.35); const n = RIDE.length - 1, f = Math.min(ride.u, n), i = Math.min(n - 1, Math.floor(f)), k = f - i, p = RIDE[i], q = RIDE[i + 1];
    a.x = p.x + (q.x - p.x) * k; a.z = p.z + (q.z - p.z) * k; a.gy = p.y + (q.y - p.y) * k; a.tf = Math.atan2(q.x - p.x, q.z - p.z) || a.tf; a.m = 0; a.tx = a.x; a.tz = a.z;
    if (ride.u >= n) { ride = null; a.x = a.tx = EXIT.x; a.z = a.tz = EXIT.z; a.tf = Math.PI; }
  }
  const walkTo = (x, z) => { target = {x, z}; arrived = false; };
  let jump = false;   // after a warp the camera is there at once, it does not fly through the walls
  function place(x, z, f) { const a = me(); if (!a) return; a.x = a.tx = x; a.z = a.tz = z; a.f = a.tf = f; a.m = 0; target = null; jump = true; }
  const setFocus = (x, z, k) => { focus.x = x; focus.z = z; focus.k = Math.max(0, Math.min(1, k)); };
  // lobby-cabs: stop walking and drawing while a game covers the town
  const pause = (on) => { paused = on; stop(); if (stickEl) { stickId = null; knob.style.transform = ''; } };
  const api = {teleport(x, z) { const a = me(); if (a) { a.x = a.tx = x; a.z = a.tz = z; target = null; } }, ride() { const a = me(); if (!a || ride || ROOM !== 'hall') return false; ride = {u: 0}; target = null; a.tf = Math.PI / 2 * 3; return true; }, get riding() { return !!ride; }, onMsg, pushIn, get crowd() { return crowd; }, get partyN() { const p = myParty(); return p ? p[2].length : 0; }, get hall() { build(); return hall; }, enterLocal, goOnline, leave, key, setHero, setShot, setName, setPad, walkTo, place, setFocus, halt: stop, pause, get target() { return target; }, get arrived() { return arrived; }, note, P, ORG, root, get online() { return !!link; }, get open() { return open; }, get id() { return myId; }, get me() { return me(); }, get avs() { return avs; }, get parties() { return parties; }, act};
  window.__sbfLobby = api;
  return api;
}
