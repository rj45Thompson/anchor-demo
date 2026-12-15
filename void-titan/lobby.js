// The LOBBY: a walkable hub before a fight. Every player in the same lobby shard walks their picked hero around the Rift Walk (a stone ring
// hanging over the Void with a gate at its far side), sees the others move live, waves, gathers a party by walking up to someone, and
// searches for a match together. The rules live on the server (server/lobby.js, Lobby Durable Object); this file draws and sends.
//
// It draws inside view.js's renderer and scene through view.showcase.setHook, the way select3d.js and shop3d.js do. The hub sits at ORG,
// inside the sky dome and far past the fog from the fight deck, so nothing of the fight shows.
//   keys: WASD / arrows walk (or click the floor), E wave, F invite the nearest player, Y join an invite, Q search for a match, Esc leave
import {ROSTER, MAX_HEROES} from './sim.js';
import {byId as STATION} from './hubstations.js';
import {HUB_R, SHARD_CAP, STREET} from './server/lobby.js';
import {makeCrowd} from './crowd.js';
import {giveWay} from './hubspace.js';   // aaa-hub-npcs-clip 1-3
import {save, fastestStore} from './save.js';   // the player's name and the fastest-kill board live in the save
import {EXAMPLES} from './mod_examples.js';
import {walkRound, PLACED, WALK} from './hubcabs.js';   // lobby-cabs: the arcade machines stand in the hall
import {buildHall, createMood} from './arcadehall.js';   // arcade-hall
import {DETAIL} from './detail.js';

// lobby-life: the pillar's board of today's fastest kills is kept on this device (no server list exists), and the mod by the gate is the day's pick
export const FAST_KEY = 'sbf_fastest';
export const dayKey = (d = new Date()) => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
export const modOfDay = (d = new Date()) => EXAMPLES[Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) % EXAMPLES.length].mod;
export function recordKill(store, boss, secs, d = new Date()) {
  let rec; try { rec = JSON.parse(store.getItem(FAST_KEY)); } catch (_) { rec = null; }
  if (!rec || rec.day !== dayKey(d) || !Array.isArray(rec.rows)) rec = {day: dayKey(d), rows: []};
  rec.rows.push({boss: String(boss).slice(0, 18), s: Math.round(secs * 10) / 10}); rec.rows.sort((a, b) => a.s - b.s); rec.rows = rec.rows.slice(0, 3);
  store.setItem(FAST_KEY, JSON.stringify(rec)); return rec.rows;
}
export function fastestToday(store, d = new Date()) {
  try { const rec = JSON.parse(store.getItem(FAST_KEY)); return rec && rec.day === dayKey(d) && Array.isArray(rec.rows) ? rec.rows : []; } catch (_) { return []; }
}
// lobby-run-anim: walk speed follows how far the stick is pushed (keys and a floor tap are a full push)
export const walkSpeed = (push) => SPEED * Math.min(1, Math.max(0, push));
// lobby-camera-phone: a short or narrow screen pulls the camera back, 1 at a desktop size up to 1.45 on a phone
export const camPull = (w, h) => 1 + 0.45 * Math.max(Math.min(1, (560 - h) / 160), Math.min(1, (900 - w) / 300), 0);

const ORG = [0, 0, -170];
const SPEED = 6.5, INVITE_NEAR = 3.5, SEND_DT = 0.1;
export const P = {cam: {y: 9, z: 13, ly: 1.4, lz: -1.5, fov: 46, hubLy: 3.85}, yawOff: 0, tagY: 3.05};   // tuned from screenshots (window.__sbfLobby.P)

// UC-HUB (polish/UC_HUB.md): with `hub` set, this lobby is the game's home screen. The player walks a LOCAL hero at once (enterLocal), the
// server is dialled after (goOnline) and a lost link drops back to the local hero (onLost) instead of leaving. hub = {layout, onEsc, onAct,
// onFrame, onLost, over}: layout places the pillar and the mod sign at their stations; onEsc/onAct take Esc and E; onFrame(dt, me, t) runs
// after the walk every frame; over(id) says which cards draw over the hub with the hub still drawn behind them.
export const LOCAL_ID = 'me';
export function createLobby({view, net, sfx, onMatch, onExit, onHero, status, hub = null}) {
  const V = view.showcase, T = V.THREE, scene = V.scene, cam = V.camera, $ = (s) => document.querySelector(s);
  const root = new T.Group(); root.position.set(...ORG); root.visible = false; scene.add(root);
  const avs = new Map();   // id -> {id,name,ch,holder,hero,loading,x,z,tx,tz,f,tf,m,party,tag,ring}
  let built = false, open = false, gateQ = false, gateIn = false, board = null, spar = [], sparT = 0, gateLbl = null, link = null, myId = null, ch = 0, t = 0, sendT = 0, lastKey = '', parties = [], invite = null, noteT = 0, target = null, gate = null, rocks = [], lights = [];
  let pendId = null, carry = null, dialing = null, dialTok = 0, ticket = null;   // ticket: our party's way back after a matched fight   // UC-HUB 1a: the server id we wait to see in a state, and where the local hero stood
  const held = {};

  /* ---------------- the hub ---------------- */
  let hall = null, mood = null, paused = false;
  // a lit text board: a plane carrying a canvas texture of centered lines; set(lines) redraws it
  function signBoard(w, h, x, y, z, neon = false) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512 * h / w); const g = cv.getContext('2d'), tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({map: tex, transparent: true, depthWrite: false, side: T.DoubleSide})); mesh.position.set(x, y, z);
    return {mesh, set(lines) {
      g.clearRect(0, 0, cv.width, cv.height); g.fillStyle = neon ? '#05030ee6' : '#120d1ecc'; g.fillRect(0, 0, cv.width, cv.height); g.strokeStyle = neon ? '#22e4ff' : '#f0cd7a'; g.lineWidth = 6; if (neon) { g.shadowColor = '#22e4ff'; g.shadowBlur = 18; g.strokeRect(10, 10, cv.width - 20, cv.height - 20); g.shadowBlur = 0; } else g.strokeRect(3, 3, cv.width - 6, cv.height - 6);
      g.textAlign = 'center'; g.textBaseline = 'middle'; const step = cv.height / (lines.length + 1);
      lines.forEach((ln, i) => { g.fillStyle = i === 0 ? (neon ? '#ffd23f' : '#f0cd7a') : (neon ? '#7df3ff' : '#e8dcc0'); g.font = (i === 0 ? '700 40px' : '600 32px') + (neon ? ' monospace' : ' sans-serif'); g.fillText(ln, cv.width / 2, step * (i + 1), cv.width - 40); });
      tex.needsUpdate = true;
    }};
  }
  // aaa-hub-labels: one sign per gate. In the hub the floating station label is it (hub.js prints gateNote under the name, online only);
  // the 3D board is for the lobby without a hub
  let gateText = '';
  function gateSign(status) { gateText = status; gateLbl.set([STATION.gate.label, status]); gateLbl.mesh.visible = !hub; }
  function build() {
    if (built) return; built = true;
    const high = DETAIL === 'high';
    if (hub) { hall = buildHall(V, root, {high}); mood = createMood(V, ORG); }
    const stone = new T.MeshStandardMaterial({color: 0x241d33, roughness: 0.85, metalness: 0.1});
    const glowC = (c, i = 2.2) => new T.MeshStandardMaterial({color: 0x000000, emissive: new T.Color(c), emissiveIntensity: i, roughness: 1});
    // the street (RJ 12-13): one long walkway, edged in light. The hub draws its own arcade hall (arcadehall.js).
    if (!hub) {
    const cc = document.createElement('canvas'); cc.width = cc.height = 256; const q = cc.getContext('2d'); q.fillStyle = '#1b1622'; q.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 8; row++) for (let i = -1; i < 8; i++) { const x = i * 32 + (row % 2) * 16 + 2, y = row * 32 + 2, l = 21 + ((row * 37 + i * 53) % 9 + 9) % 9; q.fillStyle = `hsl(${250 + (i * 29 + row * 11) % 25},7%,${l}%)`; q.beginPath(); q.roundRect(x, y, 28, 28, 8); q.fill(); }
    const ct = new T.CanvasTexture(cc); ct.colorSpace = T.SRGBColorSpace; ct.wrapS = ct.wrapT = T.RepeatWrapping; ct.repeat.set(18, 7); ct.anisotropy = 8;
    const floor = new T.Mesh(new T.BoxGeometry(STREET.x * 2 + 30, 1.4, STREET.z1 - STREET.z0 + 18), new T.MeshStandardMaterial({map: ct, roughness: 0.95})); floor.position.set(0, -0.7, (STREET.z1 + STREET.z0) / 2 - 6.5); floor.receiveShadow = true; root.add(floor);
    for (const [z, c, w] of [[STREET.z1 + 0.5, '#38bdf8', 0.14], [STREET.z0 - 0.3, '#f0cd7a', 0.12], [0.6, '#a78bfa', 0.06]]) { const m = new T.Mesh(new T.PlaneGeometry(STREET.x * 2 + 4, w), glowC(c, 1.0)); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.015, z); root.add(m); }
    for (let x = -STREET.x; x <= STREET.x; x += 4.6) { const post = new T.Mesh(new T.BoxGeometry(0.14, 1.1, 0.14), stone); post.position.set(x + 2.3, 0.55, STREET.z1 + 0.7); root.add(post); const e = new T.Mesh(new T.OctahedronGeometry(0.16), glowC('#38bdf8', 2.4)); e.position.set(x + 2.3, 1.3, STREET.z1 + 0.7); root.add(e); }
    }
    // standing stones round the edge, each with a floating ember (the hub has a station in each of those places instead)
    for (let i = 0; i < (hub ? 0 : 8); i++) {
      const a = (i + 0.5) / 8 * Math.PI * 2; if (Math.abs(Math.sin(a / 2)) > 0.97) continue;   // leave the gate's side open
      const p = new T.Mesh(new T.BoxGeometry(0.8, 3.2, 0.8), stone); p.position.set(Math.sin(a) * (HUB_R + 0.4), 1.6, Math.cos(a) * (HUB_R + 0.4)); p.rotation.y = a; root.add(p);
      const e = new T.Mesh(new T.OctahedronGeometry(0.32), glowC('#38bdf8', 3)); e.position.set(p.position.x, 3.8, p.position.z); e.userData.bob = i; root.add(e); rocks.push(e);
    }
    // the Rift Gate on the far side: where a found match leaves from
    gate = new T.Group(); gate.position.set(0, 0, STREET.z0 - 4.4); gate.scale.setScalar(0.52); root.add(gate); gate.visible = !hub;   // the hall's back wall stands there
    const arch = new T.Mesh(new T.TorusGeometry(3.1, 0.28, 12, 64), glowC('#a78bfa', 1.5)); arch.position.y = 3.3; gate.add(arch); arch.visible = !hub;
    // the veil: a drawn swirl (a radial glow with spiral arms) that turns slowly, so the gate reads as a way through rather than a disc
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
    const rg = g.createRadialGradient(128, 128, 4, 128, 128, 128); rg.addColorStop(0, '#f4e9ff'); rg.addColorStop(0.35, '#8b5cf6aa'); rg.addColorStop(0.8, '#3b1a8a44'); rg.addColorStop(1, '#00000000');
    g.fillStyle = rg; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#d8c8ff66'; g.lineWidth = 5;
    for (let k = 0; k < 5; k++) { g.beginPath(); for (let i = 0; i <= 60; i++) { const u = i / 60, a = k / 5 * Math.PI * 2 + u * 4.2, r = 8 + u * 112; g[i ? 'lineTo' : 'moveTo'](128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.stroke(); }
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    const veil = new T.Mesh(new T.CircleGeometry(2.85, 48), new T.MeshBasicMaterial({map: tex, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide}));
    veil.position.y = 3.3; gate.add(veil); gate.userData.veil = veil;
    for (const x of [-3.4, 3.4]) { const b = new T.Mesh(new T.BoxGeometry(0.9, 1.2, 0.9), stone); b.position.set(x, 0.6, 0); gate.add(b); b.visible = !hub; }
    // portal-gate: a ring on the portal that turns while the party searches, and a sign saying what stepping in does
    const sring = new T.Mesh(new T.RingGeometry(2.3, 2.55, 64, 1, 0, Math.PI * 1.5), new T.MeshBasicMaterial({color: 0xf0cd7a, transparent: true, opacity: 0.95, depthWrite: false, side: T.DoubleSide}));
    sring.position.set(0, 3.3, 0.05); sring.visible = false; gate.add(sring); gate.userData.sring = sring;
    gateLbl = signBoard(5.2, 1.5, 0, 7.5, 0.1); gate.add(gateLbl.mesh); gateSign('step in to find a match');
    const modS = signBoard(4.2, 1.9, 6.4, 2.3, 0.2); modS.mesh.rotation.y = -0.35; gate.add(modS.mesh); modS.set(['BUILD WITH US', 'SUGGEST A CHANGE', 'WE BUILD IT, YOU SEE IT LIVE']);   // RJ 2026-12-14: the suggestion box, not a built-in mod
    if (hub) { const m = hub.layout.mod; root.add(modS.mesh); modS.mesh.position.set(m.x, 2.3, m.z); modS.mesh.rotation.y = m.yaw; modS.mesh.visible = false; }   // the school's screen lists the mods; the board covered its neighbour   // UC-HUB 2: the mod of the day stands at the Workshop
    // lobby-life: a pillar with today's fastest kills (the two sparring bots are gone: RJ 12-13, no computer players unless asked)
    // in the hall the day's fastest kills are the high-score board on the back wall
    const pp = hub ? {x: -6.4, y: 5.0, z: -6.4, yaw: 0} : {x: -9.2, y: 4.55, z: -4.7, yaw: 0.54};
    if (!hub) { const pil = new T.Mesh(new T.BoxGeometry(0.9, 3.6, 0.9), stone); pil.position.set(pp.x, 1.8, -5.2); root.add(pil); }
    board = signBoard(3.4, 2.1, pp.x, pp.y, pp.z, hub); board.mesh.rotation.y = pp.yaw; root.add(board.mesh); board.refresh = () => { const r = fastestToday(fastestStore(save)); board.set(["TODAY'S FASTEST KILLS", ...(r.length ? r.map((x, i) => (i + 1) + '. ' + x.s + ' s  ' + x.boss) : ['none yet today', 'be the first'])]); }; board.refresh();
    // rocks drifting in the Void below
    for (let i = 0; i < (hub ? 0 : 14); i++) {
      const r = new T.Mesh(new T.DodecahedronGeometry(0.6 + (i % 4) * 0.5), stone), a = i * 2.4, d = HUB_R + 4 + (i % 5) * 3;
      r.position.set(Math.sin(a) * d * 2.4, -4 - (i % 6) * 2, STREET.z0 - 8 - Math.abs(Math.cos(a)) * d); r.userData.drift = i; root.add(r); rocks.push(r);
    }
    const warm = new T.PointLight(0xf0cd7a, 50, 30, 1.4), cool = new T.PointLight(0x8b5cf6, 70, 26, 1.4);
    warm.position.set(0, 7, 4); cool.position.set(0, 4, -HUB_R + 1); root.add(warm, cool); lights = [warm, cool];
    if (hub) { warm.color.set(0x22e4ff); warm.position.set(-6, 5, -1); warm.intensity = 45; cool.color.set(0xff2fb3); cool.position.set(6, 5, -1); cool.intensity = 45; }   // the hall: neon from both wings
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
  function dress(a, c) {
    if (a.heroCh === c) return; a.heroCh = c; const want = c;
    V.showcaseHero(c).then((h) => {
      if (!avs.has(a.id) || a.heroCh !== want) { h.dispose && h.dispose(); return; }
      if (a.hero) { a.holder.remove(a.hero.group); a.hero.dispose && a.hero.dispose(); }
      a.hero = h; a.holder.add(h.group);
    }).catch((e) => console.error('lobby hero ' + ROSTER[c].n, e));
  }
  function drop(id) { const a = avs.get(id); if (!a) return; root.remove(a.holder); a.tag.remove(); if (a.hero && a.hero.dispose) a.hero.dispose(); avs.delete(id); }

  /* ---------------- the strollers (crowd.js): scenery, drawn like players, never counted, invited or chatting ---------------- */
  let crowd = null;
  function strollers(dt) {
    if (!hub) return;
    if (!crowd) crowd = makeCrowd({n: 2, doors: PLACED.map((x) => ({x: x.front.x, z: x.front.z + 1.2})), street: {x: WALK.x, z0: WALK.z0, z1: 4.5}, way: walkRound, heroes: ROSTER.map((r, i) => r.stick || i === ch ? -1 : i).filter((i) => i >= 0)});
    crowd.step(dt);
    for (const b of crowd.list) {
      let o = b.o;
      if (!o) {
        const holder = new T.Group(); root.add(holder); const tag = document.createElement('div'); tag.className = 'ltag npc'; tag.textContent = b.name + ' '; const mk = document.createElement('small'); mk.textContent = 'BOT'; tag.appendChild(mk); $('#lTags').appendChild(tag);
        o = b.o = {holder, tag, hero: null, f: b.f};
        V.showcaseHero(b.ch).then((h) => { o.hero = h; holder.add(h.group); }).catch((e) => console.error('lobby stroller', e));
      }
      let df = b.f - o.f; df = Math.atan2(Math.sin(df), Math.cos(df)); o.f += df * Math.min(1, dt * 10);
      o.holder.position.set(b.x, 0, b.z); if (o.hero) { o.hero.group.rotation.y = o.f + P.yawOff; o.hero.update(dt, t, !!b.m); if (b.wave > 1.55 && o.hero.emote) o.hero.emote(); }
      tp.set(b.x + ORG[0], P.tagY, b.z + ORG[2]).project(cam); const on = tp.z < 1 && Math.abs(tp.x) < 1.1 && Math.abs(tp.y) < 1.1;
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
  $('#lChatForm').onsubmit = (e) => { e.preventDefault(); const v = chatIn.value.trim(); if (!v) { chatIn.blur(); return; } if (!link) { chatLine('', 'Chat needs the online lobby; this hub is offline.', 'sys'); return; } send({t: 'chat', text: v}); chatIn.value = ''; chatIn.blur(); };   // and walking works again at once
  chatIn.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') chatIn.blur(); };
  chatIn.onfocus = () => { for (const k in held) held[k] = false; $('#lChat').classList.add('open'); };
  $('#lChatHead').onclick = () => $('#lChat').classList.toggle('open');

  /* ---------------- network ---------------- */
  function onMsg(m) {
    if (m.t === 'state') {
      const seen = new Set();
      // UC-HUB 1a: the first state that lists our server id takes over from the local hero, which stays where it stood (carry)
      if (pendId != null && m.p.some((p) => p[0] === pendId)) { const l = avs.get(LOCAL_ID); carry = l ? {x: l.x, z: l.z, f: l.tf} : null; myId = pendId; pendId = null; lastKey = ''; }
      for (const [id, name, c, x, z, f, mv, party] of m.p) {
        seen.add(id); const fresh = !avs.has(id), a = avatar(id); a.name = name; a.party = party; dress(a, c);
        if (id === myId && fresh && carry) { a.x = a.tx = carry.x; a.z = a.tz = carry.z; a.f = a.tf = carry.f; carry = null; continue; }
        if (id !== myId || fresh) { a.tx = x; a.tz = z; a.tf = f; a.m = mv; if (fresh) { a.x = x; a.z = z; a.f = f; } }
      }
      if (pendId != null) seen.add(LOCAL_ID);   // UC-HUB 1a: the local hero stays until its server twin shows
      for (const id of [...avs.keys()]) if (!seen.has(id)) drop(id);
      parties = m.pt; ui();
    } else if (m.t === 'chat') { if (!chatOn) return; chatLine(m.name, m.text, m.id === myId ? 'me' : ''); $('#lChat').classList.add('fresh'); setTimeout(() => $('#lChat').classList.remove('fresh'), 1500);
    } else if (m.t === 'emote') { const a = avs.get(m.id); if (a && a.hero && a.hero.emote) a.hero.emote(); if (a) a.waveT = 1.6; }
    else if (m.t === 'invite') { invite = {from: m.from, name: m.name, until: t + 20}; ui(); sfx.play('ui_click'); if (hub) hub.onInvite(); }   // or it lapses unseen behind a menu
    else if (m.t === 'note') note(m.msg);
    else if (m.t === 'match') { const room = m.room; ticket = m.ticket || null; note('MATCH FOUND: ' + m.names.join(', ')); sfx.play('ui_confirm'); leave(); onMatch(room, ch, m.names); }
  }
  async function enter(c, name) {
    build(); if (board) board.refresh(); ch = c; myId = null; avs.forEach((_, id) => drop(id)); parties = []; invite = null;
    const nm = name || $('#lName').value || save.data.name || ('Hunter' + Math.floor(100 + Math.random() * 900));
    $('#lName').value = nm; save.data.name = nm.slice(0, 14); save.save('name');
    link = await net.enterLobby({name: nm, ch: c}, {onMsg, onBye: (why) => { link = null; leave(); onExit(why); }}, status);
    myId = link.id; $('#lShard').textContent = 'LOBBY ' + link.shard.slice(1); open = true; attach(); ui(); note(document.body.classList.contains('desk') ? 'Walk with WASD or click the floor. Walk up to someone and press F to invite them.' : 'Drag the stick or tap the floor to walk. Walk up to someone and tap INVITE.');   // lobby-buttons-phone: touch screens get touch words
    return link;
  }
  // UC-HUB 1: the hub's own hero, at once and with no server: walking starts the moment the hero model is in (it is preloaded on the title)
  function enterLocal(c, at) {
    build(); if (board) board.refresh(); ch = c; if (link) { link.close(); link = null; } pendId = null; carry = null; dialing = null; dialTok++;
    avs.forEach((_, id) => drop(id)); parties = []; invite = null; myId = LOCAL_ID;
    const nm = $('#lName').value || save.data.name || ('Hunter' + Math.floor(100 + Math.random() * 900));
    $('#lName').value = nm; if (save.data.name !== nm.slice(0, 14)) { save.data.name = nm.slice(0, 14); save.save('name'); }
    const a = avatar(LOCAL_ID); a.name = nm; a.party = 0; dress(a, c); a.x = a.tx = at.x; a.z = a.tz = at.z; a.f = a.tf = at.f || 0;
    $('#lShard').textContent = 'ARCADE'; open = true; attach(); ui();
    return a;
  }
  // UC-HUB 1a: dial the lobby server; the local hero keeps walking meanwhile. Resolves the link, or throws (the hub stays local).
  async function goOnline() {
    if (!open) throw new Error('the hub is not open');
    if (link) return link; if (dialing) return dialing;
    const nm = $('#lName').value || save.data.name, a = me();
    const tok = ++dialTok;
    dialing = net.enterLobby({name: nm, ch, party: ticket}, {onMsg, onBye: lost}, status).then((l) => {
      if (!open || tok !== dialTok) { l.close(); throw new Error('left the hub while dialling'); }
      dialing = null; link = l; pendId = l.id; $('#lShard').textContent = 'LOBBY ' + l.shard.slice(1);
      if (a && avs.get(LOCAL_ID)) send({t: 'pos', x: +avs.get(LOCAL_ID).x.toFixed(2), z: +avs.get(LOCAL_ID).z.toFixed(2), f: +avs.get(LOCAL_ID).tf.toFixed(2), m: 0});
      ui(); return l;
    }, (e) => { if (tok === dialTok) dialing = null; throw e; });
    return dialing;
  }
  // a link that drops: the hub falls back to its local hero where ours stood (UC-HUB 1a); the plain lobby leaves as before
  function lost(why) {
    link = null;
    if (!hub) { leave(); onExit(why); return; }
    const a = me(), at = a ? {x: a.x, z: a.z, f: a.tf} : {x: 0, z: 0, f: 0}; pendId = null; carry = null;
    avs.forEach((_, id) => drop(id)); parties = []; invite = null; myId = LOCAL_ID;
    const l = avatar(LOCAL_ID); l.name = $('#lName').value; dress(l, ch); l.x = l.tx = at.x; l.z = l.tz = at.z; l.f = l.tf = at.f;
    $('#lShard').textContent = 'ARCADE'; ui(); hub.onLost(why);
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
  function ui() {
    const pt = myParty(), lead = pt && pt[1] === myId, q = pt && pt[3] != null;
    $('#lCount').textContent = avs.size <= 1 ? 'only you here' : avs.size + '/' + SHARD_CAP + ' players';   // the walkers marked BOT are not counted
    $('#lMembers').innerHTML = pt ? pt[2].map((id) => { const a = avs.get(id); if (!a) return ''; const r = ROSTER[a.heroCh] || ROSTER[0];
      return `<li style="--c:${r.col}">${id === pt[1] ? '★ ' : ''}${esc(a.name)}${id === myId ? ' (you)' : ''}<small>${r.ic} ${r.n}</small></li>`; }).join('') : '';
    $('#lPartyN').textContent = pt ? pt[2].length + '/' + MAX_HEROES : '';
    const find = $('#lFind'); find.textContent = q ? 'CANCEL SEARCH' : 'FIND MATCH'; find.disabled = !lead; $('#lNow').disabled = !lead;
    $('#lSearch').textContent = q ? 'Searching for players… ' + pt[3] + ' s' : lead ? (pt[2].length > 1 ? 'You lead this party.' : 'Find a match, or play now alone.') : 'Your party leader starts the search.';
    $('#lLeaveP').hidden = !pt || pt[2].length < 2;
    $('#lobby .lparty').classList.toggle('q', !!q);   // lobby-buttons-phone: a folded party panel still shows the search line
    $('#lInviteBox').hidden = !invite; if (invite) $('#lInviteWho').textContent = invite.name + ' invites you to their party';
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const act = {
    emote() { if (link) { send({t: 'emote'}); return; } const a = me(); if (a && a.hero && a.hero.emote) a.hero.emote(); if (a) a.waveT = 1.6; },   // UC-HUB 1a: offline, the wave plays here
    invite() { if (!link) { note('Inviting needs the lobby server, and this hub is offline.'); return; } const b = nearest(); if (!b) { note('Walk up to another player to invite them.'); return; } send({t: 'invite', to: b.id}); },
    accept() { if (!invite) return; send({t: 'accept', from: invite.from}); invite = null; ui(); },
    decline() { invite = null; ui(); },
    find() { const pt = myParty(); send({t: pt && pt[3] != null ? 'unqueue' : 'queue'}); },
    now() { send({t: 'now'}); },
    leaveParty() { ticket = null; send({t: 'leaveParty'}); },
    hero() { onHero(ch); },
    exit() { leave(); onExit(''); },
  };
  $('#lEmote').onclick = act.emote; $('#lInvite').onclick = act.invite; $('#lAccept').onclick = act.accept; $('#lDecline').onclick = act.decline;
  $('#lFind').onclick = act.find; $('#lNow').onclick = act.now; $('#lLeaveP').onclick = act.leaveParty; $('#lExit').onclick = act.exit;   // UC-SBF32 3: no HERO button in the bar; the Hero Mirror changes the hero
  $('#lobby .lparty h3').onclick = () => $('#lobby .lparty').classList.toggle('open');   // lobby-buttons-phone: tap PARTY to unfold the members on a phone
  $('#lName').onchange = () => { const v = $('#lName').value.trim().slice(0, 14); if (!v) return; save.data.name = v; save.save('name'); send({t: 'name', name: v}); $('#lName').blur(); };
  const MOVE = {KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r'};
  function key(e, down) {
    if (paused) return true;   // a game is up over the town
    if (!open || $('#lobby').hidden || e.target.tagName === 'INPUT') return false;
    if (MOVE[e.code]) { held[MOVE[e.code]] = down; if (down) target = null; e.preventDefault(); return true; }
    if (!down || e.repeat) return true;
    if (e.code === 'Enter' && link && chatOn) { e.preventDefault(); chatIn.focus(); return true; }
    if (hub && e.code === 'Escape') { e.preventDefault(); hub.onEsc(); return true; }   // UC-HUB 5: Esc opens the hub's pause sheet
    if (hub && e.code === 'KeyE' && hub.onAct()) { e.preventDefault(); return true; }   // UC-HUB 3: E uses the station in reach (else it waves)
    const k = {KeyE: 'emote', KeyF: 'invite', KeyY: 'accept', KeyQ: 'find', Escape: 'exit'}[e.code]; if (k) { e.preventDefault(); act[k](); }
    return true;
  }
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
  }
  // click / tap the floor to walk there
  const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), hit = new T.Vector3(), ndc = new T.Vector2();
  addEventListener('pointerdown', (e) => {
    if (paused || !open || $('#lobby').hidden || e.target.id !== 'view') return;
    ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, cam);
    if (hub && hub.pick(ray)) return;   // UC-HUB 3a: a click on a station's building walks there and enters it (hub.js)
    if (ray.ray.intersectPlane(plane, hit)) { const to = {x: hit.x - ORG[0], z: hit.z - ORG[2]}; target = hub ? walkRound(me() || to, to) : to; }
  });

  /* ---------------- the frame ---------------- */
  const eye = new T.Vector3(), look = new T.Vector3(), tp = new T.Vector3();
  // UC-HUB 2: the hub's gate sign says what the gate does there; stepping in only searches when online and leading a party
  const gateIdle = () => 'step in to find a match';
  function frame(dt) {
    if (paused) return;   // lobby-cabs: a game covers the town, so nothing under it is drawn or walked
    dt = Math.min(dt, 0.1); t += dt; V.setStage('void'); V.boss.pivot.visible = false;
    const a = me();
    if (a) {   // walk this player's hero: keys, or towards the clicked spot
      let vx = (held.r ? 1 : 0) - (held.l ? 1 : 0) + stickV.x + padV.x, vz = (held.d ? 1 : 0) - (held.u ? 1 : 0) + stickV.z + padV.z;
      if (!vx && !vz && target) { vx = target.x - a.x; vz = target.z - a.z; if (Math.hypot(vx, vz) < 0.25) { target = null; vx = vz = 0; } }
      const L = Math.hypot(vx, vz), push = stickV.x || stickV.z || padV.x || padV.z ? Math.min(1, L) : 1; a.m = L > 0 ? 1 : 0;   // lobby-run-anim: only the stick is analog
      if (L) { const sp = walkSpeed(push), to = {x: a.x + vx / L * sp * dt, z: a.z + vz / L * sp * dt}, p = hub ? walkRound(a, to) : to; a.tf = Math.atan2(p.x - a.x || vx, p.z - a.z || vz); a.x = p.x; a.z = p.z; a.x = Math.max(-STREET.x, Math.min(STREET.x, a.x)); a.z = Math.max(STREET.z0, Math.min(STREET.z1, a.z)); }
      a.tx = a.x; a.tz = a.z;
      // portal-gate: walking the party leader into the gate starts the search, walking out stops the one it started
      const zin = a.z < STREET.z0 + 0.4 && Math.abs(a.x) < 1.8, zout = a.z > STREET.z0 + 1.6 || Math.abs(a.x) > 2.8, gp = myParty();
      if (!gateIn && zin) { gateIn = true; if (gp && gp[1] === myId) { if (gp[3] == null) { act.find(); gateQ = true; } } else if (gp) note('Your party leader walks into the gate to start the search.'); }
      else if (gateIn && zout) { gateIn = false; if (gateQ) { gateQ = false; if (gp && gp[3] != null) act.find(); } }
      sendT -= dt; const k = [a.x.toFixed(2), a.z.toFixed(2), a.tf.toFixed(2), a.m].join();
      if (k !== lastKey && sendT <= 0) { send({t: 'pos', x: +a.x.toFixed(2), z: +a.z.toFixed(2), f: +a.tf.toFixed(2), m: a.m}); lastKey = k; sendT = SEND_DT; }
    }
    strollers(dt);
    if (hub) hub.onFrame(dt, a, t);   // UC-HUB 2-3: the stations, their labels and the prompt
    const near = nearest(), pt = myParty();
    for (const b of avs.values()) {
      if (b !== a) { const k = Math.min(1, dt * 10); b.x += (b.tx - b.x) * k; b.z += (b.tz - b.z) * k; }
      let df = b.tf - b.f; df = Math.atan2(Math.sin(df), Math.cos(df)); b.f += df * Math.min(1, dt * 12);
      b.holder.position.set(b.x, 0, b.z); if (b.hero) { b.hero.group.rotation.y = b.f + P.yawOff; b.hero.update(dt, t, !!b.m && (b === a || Math.hypot(b.tx - b.x, b.tz - b.z) > 0.05 || b.m)); }
      const mine = pt && pt[2].includes(b.id); b.ring.visible = b === a || !!mine; b.ring.material.color.set(b === a ? 0xf0cd7a : 0x38bdf8);
      // name tag over the head
      tp.set(b.x + ORG[0], P.tagY, b.z + ORG[2]).project(cam); const on = tp.z < 1 && Math.abs(tp.x) < 1.1 && Math.abs(tp.y) < 1.1;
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
    // the hub moves a little: embers bob, rocks drift, the gate's veil breathes
    for (const r of rocks) { if (r.userData.bob != null) r.position.y = 3.8 + Math.sin(t * 1.6 + r.userData.bob) * 0.15; else { r.rotation.x += dt * 0.1; r.rotation.y += dt * 0.07; r.position.y += Math.sin(t * 0.5 + r.userData.drift) * dt * 0.1; } }
    if (gate) { const sr = gate.userData.sring, qq = !!(pt && pt[3] != null); sr.visible = qq; sr.rotation.z -= dt * 3; if (gateLbl.q !== qq || gateLbl.ln !== !!link) { gateLbl.q = qq; gateLbl.ln = !!link; gateSign(qq ? 'Searching... ' + pt[3] + ' s' : gateIdle()); } else if (qq && gateLbl.s !== pt[3]) gateSign('Searching... ' + pt[3] + ' s'); gateLbl.s = pt && pt[3]; }
    if (gate) { const vl = gate.userData.veil; vl.material.opacity = 0.55 + Math.sin(t * 2) * 0.1 + (pt && pt[3] != null ? 0.3 : 0); vl.rotation.z -= dt * (pt && pt[3] != null ? 1.6 : 0.5); gate.children[0].rotation.z += dt * 0.3; }
    if (mood) mood.wear();
    // camera: behind and above this player's hero, easing after it
    // UC-HUB 3b/3c: during a walk-in (or out) the camera leans towards the machine by focus.k (0..1)
    const fk = focus.k, mix = (u, v) => u + (v - u) * fk;
    cam.aspect = innerWidth / innerHeight;
    if (hub) {   // arcade-hall: the whole horseshoe from the door on a wide screen; higher and close behind the player on an upright one
      const up = Math.max(0, Math.min(1, (1.5 - cam.aspect) / 0.9)), short = innerHeight < 500 ? 1 - up : 0;
      const px = a ? a.x : 0, dz = a ? (a.z - 2.6) * (0.35 + 0.45 * up) : 0, fx = px * (0.3 + 0.55 * up);
      const C = {y: 8.0 + 3.6 * up - 1.2 * short, z: 14.2 - 3 * up - 1.6 * short, ly: 2.35 - 1.3 * up, lz: -2 - 1.6 * up};
      cam.fov = 42 + 20 * up;
      if (board) board.mesh.visible = up < 0.5;   // an upright screen would cut the score board in half
      eye.set(ORG[0] + mix(fx, focus.x), mix(C.y, 4.2), ORG[2] + mix(C.z + dz, focus.z + 6.5)); look.set(ORG[0] + mix(fx, focus.x), mix(C.ly, 1.9), ORG[2] + mix(C.lz + dz, focus.z - 2));
    } else {
      const C0 = P.cam, pull = camPull(innerWidth, innerHeight) * (1 - 0.45 * fk), C = {...C0, y: C0.y * pull, z: C0.z * pull}, fx = (a ? a.x : 0) * (1 - fk) + focus.x * fk, fz = (a ? a.z : 0) * (1 - fk) + focus.z * fk;
      cam.fov = C.fov + Math.max(0, Math.min(1, (1.6 - cam.aspect) / 0.8)) * 12;
      eye.set(ORG[0] + fx * 0.85, C.y, ORG[2] + fz * 0.85 + C.z); look.set(ORG[0] + fx, C.ly, ORG[2] + fz + C.lz);
    }
    cam.position.lerp(eye, Math.min(1, dt * 6)); if (cam.position.distanceTo(eye) > 30) cam.position.copy(eye);
    cam.lookAt(look); cam.updateProjectionMatrix();
    V.bloom.strength += (0.3 - V.bloom.strength) * Math.min(1, dt * 4);
    V.tickFx(dt); V.draw();
  }
  function attach() { if (!open) return; root.visible = true; $('#lTags').hidden = false; if (V.hook !== frame) V.setHook(frame); }
  function detach() { if (mood) mood.off(); root.visible = false; $('#lTags').hidden = true; if (V.hook === frame) V.setHook(null); }
  // main.js show() calls this on every screen change: the hub draws only while the lobby card is up, or (UC-HUB 3) under a card hub.over() names
  function stop() { for (const k in held) held[k] = false; target = null; stickV.x = stickV.z = padV.x = padV.z = 0; }
  function screen(id) {
    if (id !== '#lobby') stop();
    if (hub) hub.onShow(id);
    if (id === '#lobby') attach(); else if (open && hub && hub.over(id)) { attach(); $('#lTags').hidden = true; } else if (open || root.visible) detach();
  }
  function setHero(c) { ch = c; if (link) send({t: 'hero', ch: c}); else { const a = me(); if (a) dress(a, c); } }
  const setPad = (x, z) => { padV.x = x; padV.z = z; if (x || z) target = null; };
  // UC-HUB 3a-3c: walk by itself to a spot, stand a hero at a door, and lean the camera to a door
  const walkTo = (x, z) => { target = {x, z}; };
  function place(x, z, f) { const a = me(); if (!a) return; a.x = a.tx = x; a.z = a.tz = z; a.f = a.tf = f; a.m = 0; target = null; }
  const setFocus = (x, z, k) => { focus.x = x; focus.z = z; focus.k = Math.max(0, Math.min(1, k)); };
  // lobby-cabs: stop walking and drawing while a game covers the town
  const pause = (on) => { paused = on; stop(); if (stickEl) { stickId = null; knob.style.transform = ''; } };
  // hub-gate-cut: screen y (px) of the top of the gate arch, read by tools/hub_tour.py
  function gateTop() { if (!gate) return null; cam.updateMatrixWorld(); const p = gate.localToWorld(new T.Vector3(0, 3.3 + 3.1 + 0.28, 0)).project(cam); return (1 - p.y) / 2 * innerHeight; }
  const api = {get partyN() { const p = myParty(); return p ? p[2].length : 0; }, get hall() { build(); return hall; }, gateTop, gateNote: () => (hub && link ? gateText : ''), enter, enterLocal, goOnline, leave, key, screen, setHero, setPad, walkTo, place, setFocus, halt: stop, pause, get target() { return target; }, note, P, ORG, root, get online() { return !!link; }, get open() { return open; }, get id() { return myId; }, get me() { return me(); }, get avs() { return avs; }, get spar() { return spar.filter((o) => o.holder.visible).map((o) => ({x: o.holder.position.x, z: o.holder.position.z})); }, get parties() { return parties; }, act};
  window.__sbfLobby = api;
  return api;
}
