// The LOBBY: a walkable hub before a fight. Every player in the same lobby shard walks their picked hero around the Rift Walk (a stone ring
// hanging over the Void with a gate at its far side), sees the others move live, waves, gathers a party by walking up to someone, and
// searches for a match together. The rules live on the server (server/lobby.js, Lobby Durable Object); this file draws and sends.
//
// It draws inside view.js's renderer and scene through view.showcase.setHook, the way select3d.js and shop3d.js do. The hub sits at ORG,
// inside the sky dome and far past the fog from the fight deck, so nothing of the fight shows.
//   keys: WASD / arrows walk (or click the floor), E wave, F invite the nearest player, Y join an invite, Q search for a match, Esc leave
import {ROSTER, MAX_HEROES} from './sim.js';
import {HUB_R, SHARD_CAP} from './server/lobby.js';

const ORG = [0, 0, -170];
const SPEED = 6.5, INVITE_NEAR = 3.5, SEND_DT = 0.1;
export const P = {cam: {y: 9, z: 13, ly: 1.4, lz: -1.5, fov: 46}, yawOff: 0, tagY: 3.5};   // tuned from screenshots (window.__sbfLobby.P)

export function createLobby({view, net, sfx, onMatch, onExit, onHero, status}) {
  const V = view.showcase, T = V.THREE, scene = V.scene, cam = V.camera, $ = (s) => document.querySelector(s);
  const root = new T.Group(); root.position.set(...ORG); root.visible = false; scene.add(root);
  const avs = new Map();   // id -> {id,name,ch,holder,hero,loading,x,z,tx,tz,f,tf,m,party,tag,ring}
  let built = false, open = false, link = null, myId = null, ch = 0, t = 0, sendT = 0, lastKey = '', parties = [], invite = null, noteT = 0, target = null, gate = null, rocks = [], lights = [];
  const held = {};

  /* ---------------- the hub ---------------- */
  function build() {
    if (built) return; built = true;
    const stone = new T.MeshStandardMaterial({color: 0x241d33, roughness: 0.85, metalness: 0.1});
    const glowC = (c, i = 2.2) => new T.MeshStandardMaterial({color: 0x000000, emissive: new T.Color(c), emissiveIntensity: i, roughness: 1});
    const floor = new T.Mesh(new T.CylinderGeometry(HUB_R + 1.2, HUB_R - 1.5, 1.4, 64), stone); floor.position.y = -0.7; floor.receiveShadow = true; root.add(floor);
    // the walkway's inlay: an outer cyan rim, a gold rune ring, six spokes towards the centre seal
    const rim = new T.Mesh(new T.TorusGeometry(HUB_R + 1.15, 0.12, 8, 96), glowC('#38bdf8', 1.8)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.02; root.add(rim);
    for (const [r, w, c] of [[HUB_R * 0.62, 0.09, '#f0cd7a'], [2.2, 0.12, '#a78bfa'], [HUB_R * 0.62 + 0.45, 0.04, '#f0cd7a']]) {
      const m = new T.Mesh(new T.RingGeometry(r - w, r + w, 96), glowC(c, 0.9)); m.rotation.x = -Math.PI / 2; m.position.y = 0.015; root.add(m);
    }
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + Math.PI / 6, s = new T.Mesh(new T.PlaneGeometry(0.08, HUB_R * 0.62 - 2.3), glowC('#a78bfa', 0.6));
      s.rotation.x = -Math.PI / 2; s.rotation.z = a; const r = (HUB_R * 0.62 + 2.2) / 2; s.position.set(Math.sin(a) * r, 0.012, Math.cos(a) * r); root.add(s);
    }
    // standing stones round the edge, each with a floating ember
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) / 8 * Math.PI * 2; if (Math.abs(Math.sin(a / 2)) > 0.97) continue;   // leave the gate's side open
      const p = new T.Mesh(new T.BoxGeometry(0.8, 3.2, 0.8), stone); p.position.set(Math.sin(a) * (HUB_R + 0.4), 1.6, Math.cos(a) * (HUB_R + 0.4)); p.rotation.y = a; root.add(p);
      const e = new T.Mesh(new T.OctahedronGeometry(0.32), glowC('#38bdf8', 3)); e.position.set(p.position.x, 3.8, p.position.z); e.userData.bob = i; root.add(e); rocks.push(e);
    }
    // the Rift Gate on the far side: where a found match leaves from
    gate = new T.Group(); gate.position.set(0, 0, -HUB_R - 0.6); root.add(gate);
    const arch = new T.Mesh(new T.TorusGeometry(3.1, 0.28, 12, 64), glowC('#a78bfa', 1.5)); arch.position.y = 3.3; gate.add(arch);
    // the veil: a drawn swirl (a radial glow with spiral arms) that turns slowly, so the gate reads as a way through rather than a disc
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
    const rg = g.createRadialGradient(128, 128, 4, 128, 128, 128); rg.addColorStop(0, '#f4e9ff'); rg.addColorStop(0.35, '#8b5cf6aa'); rg.addColorStop(0.8, '#3b1a8a44'); rg.addColorStop(1, '#00000000');
    g.fillStyle = rg; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#d8c8ff66'; g.lineWidth = 5;
    for (let k = 0; k < 5; k++) { g.beginPath(); for (let i = 0; i <= 60; i++) { const u = i / 60, a = k / 5 * Math.PI * 2 + u * 4.2, r = 8 + u * 112; g[i ? 'lineTo' : 'moveTo'](128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.stroke(); }
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    const veil = new T.Mesh(new T.CircleGeometry(2.85, 48), new T.MeshBasicMaterial({map: tex, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide}));
    veil.position.y = 3.3; gate.add(veil); gate.userData.veil = veil;
    for (const x of [-3.4, 3.4]) { const b = new T.Mesh(new T.BoxGeometry(0.9, 1.2, 0.9), stone); b.position.set(x, 0.6, 0); gate.add(b); }
    // rocks drifting in the Void below
    for (let i = 0; i < 14; i++) {
      const r = new T.Mesh(new T.DodecahedronGeometry(0.6 + (i % 4) * 0.5), stone), a = i * 2.4, d = HUB_R + 4 + (i % 5) * 3;
      r.position.set(Math.sin(a) * d, -3 - (i % 6) * 2, Math.cos(a) * d); r.userData.drift = i; root.add(r); rocks.push(r);
    }
    const warm = new T.PointLight(0xf0cd7a, 50, 30, 1.4), cool = new T.PointLight(0x8b5cf6, 70, 26, 1.4);
    warm.position.set(0, 7, 4); cool.position.set(0, 4, -HUB_R + 1); root.add(warm, cool); lights = [warm, cool];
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

  /* ---------------- network ---------------- */
  function onMsg(m) {
    if (m.t === 'state') {
      const seen = new Set();
      for (const [id, name, c, x, z, f, mv, party] of m.p) {
        seen.add(id); const fresh = !avs.has(id), a = avatar(id); a.name = name; a.party = party; dress(a, c);
        if (id !== myId || fresh) { a.tx = x; a.tz = z; a.tf = f; a.m = mv; if (fresh) { a.x = x; a.z = z; a.f = f; } }
      }
      for (const id of [...avs.keys()]) if (!seen.has(id)) drop(id);
      parties = m.pt; ui();
    } else if (m.t === 'emote') { const a = avs.get(m.id); if (a && a.hero && a.hero.emote) a.hero.emote(); if (a) a.waveT = 1.6; }
    else if (m.t === 'invite') { invite = {from: m.from, name: m.name, until: t + 20}; ui(); sfx.play('ui_click'); }
    else if (m.t === 'note') note(m.msg);
    else if (m.t === 'match') { const room = m.room; note('MATCH FOUND: ' + m.names.join(', ')); sfx.play('ui_confirm'); leave(); onMatch(room, ch, m.names); }
  }
  async function enter(c, name) {
    build(); ch = c; myId = null; avs.forEach((_, id) => drop(id)); parties = []; invite = null;
    const nm = name || $('#lName').value || localStorage.getItem('sbf_name') || ('Hunter' + Math.floor(100 + Math.random() * 900));
    $('#lName').value = nm; try { localStorage.setItem('sbf_name', nm); } catch (_) {}
    link = await net.enterLobby({name: nm, ch: c}, {onMsg, onBye: (why) => { link = null; leave(); onExit(why); }}, status);
    myId = link.id; $('#lShard').textContent = 'LOBBY ' + link.shard.slice(1); open = true; attach(); ui(); note(document.body.classList.contains('desk') ? 'Walk with WASD or click the floor. Walk up to someone and press F to invite them.' : 'Drag the stick or tap the floor to walk. Walk up to someone and tap INVITE.');   // lobby-buttons-phone: touch screens get touch words
    return link;
  }
  function leave() { open = false; if (link) { link.close(); link = null; } detach(); for (const k in held) held[k] = false; target = null; avs.forEach((_, id) => drop(id)); }
  const send = (m) => link && link.send(m);

  /* ---------------- the screen ---------------- */
  const me = () => avs.get(myId);
  const myParty = () => { const a = me(); return a && parties.find((p) => p[0] === a.party); };
  function nearest() {
    const a = me(); if (!a) return null; let best = null, bd = INVITE_NEAR;
    for (const b of avs.values()) { if (b === a || b.party === a.party) continue; const d = Math.hypot(b.x - a.x, b.z - a.z); if (d < bd) { bd = d; best = b; } }
    return best;
  }
  function note(msg) { $('#lNote').textContent = msg; noteT = 4; }
  function ui() {
    const pt = myParty(), lead = pt && pt[1] === myId, q = pt && pt[3] != null;
    $('#lCount').textContent = avs.size + '/' + SHARD_CAP + ' here';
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
    emote() { send({t: 'emote'}); },
    invite() { const b = nearest(); if (!b) { note('Walk up to another player to invite them.'); return; } send({t: 'invite', to: b.id}); },
    accept() { if (!invite) return; send({t: 'accept', from: invite.from}); invite = null; ui(); },
    decline() { invite = null; ui(); },
    find() { const pt = myParty(); send({t: pt && pt[3] != null ? 'unqueue' : 'queue'}); },
    now() { send({t: 'now'}); },
    leaveParty() { send({t: 'leaveParty'}); },
    hero() { onHero(ch); },
    exit() { leave(); onExit(''); },
  };
  $('#lEmote').onclick = act.emote; $('#lInvite').onclick = act.invite; $('#lAccept').onclick = act.accept; $('#lDecline').onclick = act.decline;
  $('#lFind').onclick = act.find; $('#lNow').onclick = act.now; $('#lLeaveP').onclick = act.leaveParty; $('#lHero').onclick = act.hero; $('#lExit').onclick = act.exit;
  $('#lobby .lparty h3').onclick = () => $('#lobby .lparty').classList.toggle('open');   // lobby-buttons-phone: tap PARTY to unfold the members on a phone
  $('#lName').onchange = () => { const v = $('#lName').value.trim().slice(0, 14); if (!v) return; try { localStorage.setItem('sbf_name', v); } catch (_) {} send({t: 'name', name: v}); $('#lName').blur(); };
  const MOVE = {KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r'};
  function key(e, down) {
    if (!open || $('#lobby').hidden || e.target.tagName === 'INPUT') return false;
    if (MOVE[e.code]) { held[MOVE[e.code]] = down; if (down) target = null; e.preventDefault(); return true; }
    if (!down || e.repeat) return true;
    const k = {KeyE: 'emote', KeyF: 'invite', KeyY: 'accept', KeyQ: 'find', Escape: 'exit'}[e.code]; if (k) { e.preventDefault(); act[k](); }
    return true;
  }
  // lobby-phone: a touch stick (index.html #lStick, shown only on touch screens): its direction walks like the keys, analog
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
    if (!open || $('#lobby').hidden || e.target.id !== 'view') return;
    ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, cam);
    if (ray.ray.intersectPlane(plane, hit)) target = {x: hit.x - ORG[0], z: hit.z - ORG[2]};
  });

  /* ---------------- the frame ---------------- */
  const eye = new T.Vector3(), look = new T.Vector3(), tp = new T.Vector3();
  function frame(dt) {
    dt = Math.min(dt, 0.1); t += dt; V.setStage('void'); V.boss.pivot.visible = false;
    const a = me();
    if (a) {   // walk this player's hero: keys, or towards the clicked spot
      let vx = (held.r ? 1 : 0) - (held.l ? 1 : 0) + stickV.x, vz = (held.d ? 1 : 0) - (held.u ? 1 : 0) + stickV.z;
      if (!vx && !vz && target) { vx = target.x - a.x; vz = target.z - a.z; if (Math.hypot(vx, vz) < 0.25) { target = null; vx = vz = 0; } }
      const L = Math.hypot(vx, vz); a.m = L > 0 ? 1 : 0;
      if (L) { a.x += vx / L * SPEED * dt; a.z += vz / L * SPEED * dt; a.tf = Math.atan2(vx, vz); const d = Math.hypot(a.x, a.z); if (d > HUB_R) { a.x *= HUB_R / d; a.z *= HUB_R / d; } }
      a.tx = a.x; a.tz = a.z;
      sendT -= dt; const k = [a.x.toFixed(2), a.z.toFixed(2), a.tf.toFixed(2), a.m].join();
      if (k !== lastKey && sendT <= 0) { send({t: 'pos', x: +a.x.toFixed(2), z: +a.z.toFixed(2), f: +a.tf.toFixed(2), m: a.m}); lastKey = k; sendT = SEND_DT; }
    }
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
        const html = (lead ? '★ ' : '') + esc(b.name) + (b === near ? '<b>F: INVITE</b>' : '') + (b.waveT > 0 ? '<i>👋</i>' : '');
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
    if (gate) { const vl = gate.userData.veil; vl.material.opacity = 0.55 + Math.sin(t * 2) * 0.1 + (pt && pt[3] != null ? 0.3 : 0); vl.rotation.z -= dt * (pt && pt[3] != null ? 1.6 : 0.5); gate.children[0].rotation.z += dt * 0.3; }
    // camera: behind and above this player's hero, easing after it
    const C = P.cam, fx = a ? a.x : 0, fz = a ? a.z : 0;
    cam.aspect = innerWidth / innerHeight; cam.fov = C.fov + Math.max(0, Math.min(1, (1.6 - cam.aspect) / 0.8)) * 12;
    eye.set(ORG[0] + fx * 0.85, C.y, ORG[2] + fz * 0.85 + C.z); look.set(ORG[0] + fx, C.ly, ORG[2] + fz + C.lz);
    cam.position.lerp(eye, Math.min(1, dt * 6)); if (cam.position.distanceTo(eye) > 30) cam.position.copy(eye);
    cam.lookAt(look); cam.updateProjectionMatrix();
    V.bloom.strength += (0.3 - V.bloom.strength) * Math.min(1, dt * 4);
    V.tickFx(dt); V.draw();
  }
  function attach() { if (!open) return; root.visible = true; $('#lTags').hidden = false; if (V.hook !== frame) V.setHook(frame); }
  function detach() { root.visible = false; $('#lTags').hidden = true; if (V.hook === frame) V.setHook(null); }
  // main.js show() calls this on every screen change: the hub draws only while the lobby card is up
  function screen(id) { if (id === '#lobby') attach(); else if (open || root.visible) detach(); }
  function setHero(c) { ch = c; send({t: 'hero', ch: c}); }
  const api = {enter, leave, key, screen, setHero, P, get open() { return open; }, get id() { return myId; }, get avs() { return avs; }, get parties() { return parties; }, act};
  window.__sbfLobby = api;
  return api;
}
