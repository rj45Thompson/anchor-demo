// UC-HUB 2: the STATIONS of the hub (polish/UC_HUB.md). Each one is a place on the Rift Walk with a 3D landmark, a floating label and
// a reach circle; walking into the circle shows the prompt (hub.js) and the action opens a screen that already exists.
// This file is the list and the landmarks. It has no DOM and no game state, so the bets, shops and versus branches can add a station
// by adding a row here, and hub.test.mjs can check the layout without a browser.
//
// Coordinates are the lobby's own (lobby.js root, the ring's centre at 0,0; +z is towards the camera). A station at angle `a` (degrees)
// stands at (sin a, cos a) * r: 180 is the far side (the Rift Gate), 90 is east, 270 is west. HUB_R (12.5) is the walkable radius
// the lobby server also clamps to, so landmarks stand on platforms just past it and the reach circle sits inside it.
import {HUB_R} from './server/lobby.js';

export const LAND_R = HUB_R + 2.2;   // where a rim landmark stands
export const DOOR_R = HUB_R - 0.9;   // where the player stands to use it
const at = (deg, r) => { const a = deg * Math.PI / 180; return {x: Math.sin(a) * r, z: Math.cos(a) * r}; };

// id, the label, what the prompt says, the angle (null = the centre seal), the reach radius, and how the action opens:
//   sheet  hub.js shows #hubsheet with this station's group of buttons (index.html .hsg[data-st=id])
//   direct the action main.js registered for the id (hub.js `actions`)
export const STATIONS = [
  {id: 'gate', label: 'BOSS GATE', verb: 'FIGHT', deg: 180, reach: 3.2, open: 'sheet', kick: 'THE RIFT GATE', text: 'Pick a boss and fight. Two CPU heroes come with you when you go alone.'},
  {id: 'armory', label: 'ARMORY', verb: 'ENTER THE ARMORY', deg: 144, reach: 3.0, open: 'direct', glb: true},
  {id: 'party', label: 'PARTY BOARD', verb: 'PARTY BOARD', deg: 216, reach: 3.0, open: 'sheet', kick: 'THE PARTY BOARD', text: 'Open a room for your friends, join theirs with its code, or play two on this device.'},
  {id: 'training', label: 'TRAINING GROUNDS', verb: 'TRAIN', deg: 108, reach: 3.0, open: 'direct'},
  {id: 'pit', label: 'THE PIT', verb: 'THE PIT', deg: 252, reach: 3.0, open: 'sheet', kick: 'THE PIT', text: 'The fighting pit, where you place your bets on who walks out. It opens soon.'},
  {id: 'theatre', label: 'THEATRE', verb: 'THEATRE', deg: 72, reach: 3.0, open: 'sheet', kick: 'THE THEATRE', text: 'Watch the intro again, or read who made the game.'},
  {id: 'notice', label: 'NOTICE PILLAR', verb: 'PROFILE + SAVE', deg: 288, reach: 3.0, open: 'direct'},
  {id: 'mirror', label: 'HERO MIRROR', verb: 'CHANGE HERO', deg: 36, reach: 3.0, open: 'direct'},
  {id: 'workshop', label: 'WORKSHOP', verb: 'MODS + MOD CHAT', deg: 324, reach: 3.0, open: 'direct'},
  {id: 'versus', label: 'VERSUS ARENA', verb: 'TEAM VERSUS', deg: 0, reach: 3.0, open: 'sheet', kick: 'THE VERSUS ARENA', text: 'Team against team, heroes on both sides. It opens with the versus update.'},
  {id: 'shrine', label: 'SETTINGS SHRINE', verb: 'SETTINGS', deg: null, reach: 1.7, open: 'direct'},
];
for (const s of STATIONS) {
  s.land = s.deg === null ? {x: 0, z: 0} : s.id === 'gate' ? at(180, HUB_R + 0.6) : at(s.deg, s.id === 'armory' ? LAND_R + 1.6 : LAND_R);
  s.door = s.deg === null ? {x: 0, z: 0} : at(s.deg, DOOR_R);
  s.yaw = s.deg === null ? 0 : (s.deg * Math.PI / 180) + Math.PI;   // the landmark's front (+z) faces the centre
  s.labelY = {gate: 2.2, armory: 2.6, shrine: 4.0, versus: 2.4}[s.id] || 4.0;   // tuned from hub_tour shots: higher, the far ones run off the top of the screen
}
export const byId = Object.fromEntries(STATIONS.map((s) => [s.id, s]));

// UC-HUB 1 and 4: where the hero stands on entering. start: the south side, facing the gate, so the whole ring is in view.
// gate: just inside the Rift Gate after a fight, facing the plaza.
export const SPAWN = {start: {x: 0, z: 6.5, f: Math.PI}, gate: {x: 0, z: -(DOOR_R - 2.4), f: 0}};   // gate: inside its reach (3.2), outside the online search zone (z < -9.5, lobby.js)
// UC-HUB 3: the station whose reach circle the player stands in (the nearest door), or null
export function stationAt(x, z) {
  let best = null, bd = Infinity;
  for (const s of STATIONS) { const d = Math.hypot(x - s.door.x, z - s.door.z); if (d <= s.reach && d < bd) { bd = d; best = s; } }
  return best;
}
// lobby.js hub layout: the fastest-kills pillar stands at the Notice Pillar, the mod-of-the-day sign at the Workshop
export function hubLayout() {
  const n = byId.notice, w = byId.workshop;
  return {pillar: {x: n.land.x, z: n.land.z, yaw: n.yaw}, mod: {x: w.land.x + Math.cos(w.yaw) * 2.2, z: w.land.z - Math.sin(w.yaw) * 2.2, yaw: w.yaw}};
}

// UC-HUB 1a-test: under automation the hub never dials the production lobby. It tries only for a real player, or when the page names a
// localhost server (?server=ws://127.0.0.1:port, the only kind net.js accepts). ?offline keeps anyone offline.
export function netMode(search, webdriver) {
  const q = new URLSearchParams(search);
  if (q.has('offline')) return 'off';
  const srv = q.get('server'), local = !!srv && /^ws:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(srv);
  return webdriver && !local ? 'off' : 'try';
}
/* ---------------- the landmarks (three.js); built once when the hub first opens ---------------- */
function signTex(T, lines, w = 512, h = 256, col = '#f0cd7a') {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
  g.fillStyle = '#120d1ee6'; g.fillRect(0, 0, w, h); g.strokeStyle = col; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
  g.textAlign = 'center'; g.textBaseline = 'middle'; const step = h / (lines.length + 1);
  lines.forEach((ln, i) => { g.fillStyle = i === 0 ? col : '#e8dcc0'; g.font = (i === 0 ? '800 64px' : '700 42px') + ' sans-serif'; g.fillText(ln, w / 2, step * (i + 1), w - 30); });
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t;
}
// build every landmark into `root` (the lobby's hub group). Returns {groups: {id: Group}, tick(dt,t)} for the little motions.
export function buildStations(T, root) {
  const stone = new T.MeshStandardMaterial({color: 0x2a2238, roughness: 0.85, metalness: 0.1});
  const wood = new T.MeshStandardMaterial({color: 0x4a3322, roughness: 0.8});
  const brass = new T.MeshStandardMaterial({color: 0xb08a3a, roughness: 0.35, metalness: 0.8});
  const glow = (c, i = 2) => new T.MeshStandardMaterial({color: 0x000000, emissive: new T.Color(c), emissiveIntensity: i, roughness: 1});
  const box = (w, h, d, m) => new T.Mesh(new T.BoxGeometry(w, h, d), m), cyl = (r0, r1, h, m, n = 16) => new T.Mesh(new T.CylinderGeometry(r0, r1, h, n), m);
  const groups = {}, spin = [], bob = [], pulse = [], picks = [];
  // UC-HUB 3a: an unseen column round each landmark that a click or tap can hit (writes no colour and no depth)
  const pickMat = new T.MeshBasicMaterial({colorWrite: false, depthWrite: false});
  const plat = (r) => { const p = cyl(r, r - 0.6, 1.2, stone, 24); p.position.y = -0.6; return p; };
  for (const s of STATIONS) {
    const g = new T.Group(); g.position.set(s.land.x, 0, s.land.z); g.rotation.y = s.yaw; root.add(g); groups[s.id] = g;
    const pr = s.id === 'shrine' ? 0.9 : s.id === 'armory' ? 3.8 : s.id === 'gate' ? 3.4 : 2.4, ph = s.id === 'gate' ? 7 : 4.4;
    const pk = new T.Mesh(new T.CylinderGeometry(pr, pr, ph, 12), pickMat); pk.position.y = s.id === 'shrine' ? 2.6 + ph / 2 - 2.2 : ph / 2; pk.userData.station = s.id; pk.renderOrder = -1; g.add(pk); picks.push(pk);
    if (s.id === 'gate') continue;   // lobby.js already draws the Rift Gate
    if (s.id !== 'shrine') g.add(plat(s.id === 'armory' ? 4.4 : 2.7));
    if (s.id === 'armory') continue;   // hub3d.js puts the real armory and keeper here, nearest first
    if (s.id === 'party') {
      for (const x of [-1.7, 1.7]) { const p = box(0.22, 3.2, 0.22, wood); p.position.set(x, 1.6, 0); g.add(p); }
      const b = box(3.8, 2.2, 0.14, wood); b.position.set(0, 2.3, 0); g.add(b);
      const cols = ['#59e6ff', '#f0cd7a', '#a78bfa', '#59e6ff', '#f0cd7a'];
      cols.forEach((c, i) => { const n = new T.Mesh(new T.PlaneGeometry(0.62, 0.46), glow(c, 0.9)); n.position.set(-1.35 + i * 0.68, 2.3 + (i % 2 ? 0.45 : -0.35), 0.08); n.rotation.z = (i - 2) * 0.06; g.add(n); pulse.push([n, i]); });
    } else if (s.id === 'pit') {
      const rope = new T.Mesh(new T.TorusGeometry(1.9, 0.06, 6, 32), glow('#ff4d5e', 1.4)); rope.rotation.x = Math.PI / 2; rope.position.y = 0.85; g.add(rope); pulse.push([rope, 9]);
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, p = cyl(0.1, 0.12, 1.1, wood, 6); p.position.set(Math.sin(a) * 1.9, 0.55, Math.cos(a) * 1.9); g.add(p); }
      const floor = new T.Mesh(new T.CircleGeometry(1.85, 32), new T.MeshStandardMaterial({color: 0x3a1a1a, roughness: 1})); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.02; g.add(floor);
      // the stub: a plain OPENS SOON sign on two posts (the bets branch replaces the sheet behind it with hub.registerPit)
      const sg = new T.Mesh(new T.PlaneGeometry(2.6, 1.3), new T.MeshBasicMaterial({map: signTex(T, ['THE PIT', 'OPENS SOON'], 512, 256, '#ff4d5e'), transparent: true, side: T.DoubleSide})); sg.position.set(0, 2.3, 2.05); g.add(sg);
      for (const x of [-1.2, 1.2]) { const p = box(0.12, 2.4, 0.12, wood); p.position.set(x, 1.2, 2.0); g.add(p); }
    } else if (s.id === 'training') {
      const post = cyl(0.08, 0.08, 1.0, wood, 8); post.position.set(-0.9, 0.5, 0); g.add(post);
      const body = cyl(0.36, 0.42, 1.3, new T.MeshStandardMaterial({color: 0xc8a46a, roughness: 0.95}), 12); body.position.set(-0.9, 1.6, 0); g.add(body);
      const head = new T.Mesh(new T.SphereGeometry(0.3, 12, 10), body.material); head.position.set(-0.9, 2.55, 0); g.add(head);
      const arms = box(1.5, 0.14, 0.14, wood); arms.position.set(-0.9, 1.95, 0); g.add(arms);
      const rack = box(1.6, 0.12, 0.3, wood); rack.position.set(1.0, 1.7, -0.4); g.add(rack);
      for (let i = 0; i < 3; i++) { const w = cyl(0.04, 0.04, 2.0, brass, 6); w.position.set(0.5 + i * 0.5, 1.1, -0.3); w.rotation.z = 0.12; g.add(w); }
    } else if (s.id === 'mirror') {
      const fr = new T.Mesh(new T.TorusGeometry(1.0, 0.1, 8, 40), brass); fr.scale.set(1, 1.5, 1); fr.position.y = 2.1; g.add(fr);
      const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c2 = cv.getContext('2d'), rg = c2.createLinearGradient(0, 0, 128, 128);
      rg.addColorStop(0, '#d9e8ff'); rg.addColorStop(0.5, '#6b5bd6'); rg.addColorStop(1, '#1a1033'); c2.fillStyle = rg; c2.fillRect(0, 0, 128, 128);
      const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace;
      const gl = new T.Mesh(new T.CircleGeometry(0.98, 40), new T.MeshBasicMaterial({map: tx, transparent: true, opacity: 0.85, side: T.DoubleSide})); gl.scale.set(1, 1.5, 1); gl.position.set(0, 2.1, 0.02); g.add(gl); pulse.push([gl, 3]);
      const base = box(1.1, 0.5, 0.5, stone); base.position.y = 0.25; g.add(base);
    } else if (s.id === 'notice') {
      // lobby.js stands the fastest-kills pillar and its board here (hubLayout); a gold ring at its foot marks the station
      const rr = new T.Mesh(new T.RingGeometry(1.0, 1.12, 40), glow('#f0cd7a', 1.2)); rr.rotation.x = -Math.PI / 2; rr.position.y = 0.02; g.add(rr);
    } else if (s.id === 'theatre') {
      const st = box(3.6, 0.5, 2.0, wood); st.position.set(0, 0.25, -0.3); g.add(st);
      const scr = new T.Mesh(new T.PlaneGeometry(2.9, 1.6), new T.MeshBasicMaterial({map: signTex(T, ['NOW SHOWING', 'THE VOID RISES'], 512, 280, '#59e6ff')})); scr.position.set(0, 2.0, -1.15); g.add(scr);
      const red = new T.MeshStandardMaterial({color: 0x7a1020, roughness: 0.9, side: T.DoubleSide});
      for (const x of [-1.75, 1.75]) { const c = new T.Mesh(new T.PlaneGeometry(0.7, 2.8), red); c.position.set(x, 1.9, -0.9); g.add(c); }
      const top = box(4.0, 0.35, 0.35, brass); top.position.set(0, 3.35, -0.9); g.add(top);
    } else if (s.id === 'workshop') {
      const bench = box(2.6, 0.9, 1.0, wood); bench.position.set(0, 0.45, -0.3); g.add(bench);
      const anvil = box(0.7, 0.35, 0.35, new T.MeshStandardMaterial({color: 0x3c3c48, metalness: 0.7, roughness: 0.4})); anvil.position.set(-0.6, 1.08, -0.3); g.add(anvil);
      for (const [x, y, r, sp] of [[0.7, 1.9, 0.55, 0.6], [1.35, 1.4, 0.32, -1.0]]) { const gr = new T.Mesh(new T.TorusGeometry(r, r * 0.28, 6, 10), brass); gr.position.set(x, y, -0.5); g.add(gr); spin.push([gr, sp]); }
    } else if (s.id === 'versus') {
      // a ring portal set in the floor, half red and half cyan (the two teams), with a team post on each side. It lies flat because this
      // station is the one nearest the camera: anything standing here would hide the hero (hub_tour shot of the first, standing one)
      for (const [c, a0] of [['#ff4d5e', 0], ['#59e6ff', Math.PI]]) { const r = new T.Mesh(new T.TorusGeometry(1.6, 0.1, 8, 32, Math.PI), glow(c, 1.6)); r.rotation.x = -Math.PI / 2; r.rotation.z = a0 + Math.PI / 2; r.position.y = 0.08; g.add(r); pulse.push([r, a0 ? 5 : 7]); }
      const veil = new T.Mesh(new T.CircleGeometry(1.5, 32), new T.MeshBasicMaterial({color: 0x3a1450, transparent: true, opacity: 0.75})); veil.rotation.x = -Math.PI / 2; veil.position.y = 0.06; g.add(veil); pulse.push([veil, 2]);
      for (const [x, c] of [[-2.1, '#ff4d5e'], [2.1, '#59e6ff']]) { const b = box(0.3, 1.6, 0.3, stone); b.position.set(x, 0.8, 0); g.add(b); const e = new T.Mesh(new T.OctahedronGeometry(0.22), glow(c, 2.2)); e.position.set(x, 1.85, 0); g.add(e); }
    } else if (s.id === 'shrine') {
      const seal = new T.Mesh(new T.RingGeometry(1.1, 1.3, 48), glow('#59e6ff', 1.3)); seal.rotation.x = -Math.PI / 2; seal.position.y = 0.025; g.add(seal);
      const core = new T.Mesh(new T.OctahedronGeometry(0.32), glow('#a78bfa', 2.4)); core.position.y = 3.2; g.add(core); bob.push(core);
      const ring = new T.Mesh(new T.TorusGeometry(0.62, 0.05, 6, 36), glow('#59e6ff', 1.8)); ring.position.y = 3.2; g.add(ring); spin.push([ring, 0.9]); bob.push(ring);
    }
  }
  function tick(dt, t) {
    for (const [m, sp] of spin) m.rotation.z += dt * sp;
    for (const m of bob) m.position.y = 3.2 + Math.sin(t * 1.4) * 0.12;
    for (const [m, i] of pulse) { const mt = m.material; if (mt.emissiveIntensity !== undefined && mt.emissive) mt.emissiveIntensity = 0.9 + Math.sin(t * 2 + i) * 0.35; else mt.opacity = 0.78 + Math.sin(t * 1.3 + i) * 0.08; }
  }
  return {groups, picks, tick};
}
