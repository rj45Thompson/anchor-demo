// UC-HUB 2: the STATIONS of the hub (polish/UC_HUB.md). Each one is a place on the Rift Walk with a 3D landmark, a floating label and
// a reach circle; walking into the circle shows the prompt (hub.js) and the action opens a screen that already exists.
// This file is the list and the landmarks. It has no DOM and no game state, so the bets, shops and versus branches can add a station
// by adding a row here, and hub.test.mjs can check the layout without a browser.
//
// Coordinates are the lobby's own (lobby.js root, the ring's centre at 0,0; +z is towards the camera). A station at angle `a` (degrees)
// stands at (sin a, cos a) * r: 180 is the far side (the Rift Gate), 90 is east, 270 is west. HUB_R (12.5) is the walkable radius
// the lobby server also clamps to, so landmarks stand on platforms just past it and the reach circle sits inside it.
import {STREET} from './server/lobby.js';
export {netMode} from './records.js';   // under automation the town never dials the production lobby

export const LAND_Z = -8.6, DOOR_Z = -4.6, GAP = 5.8;   // one row of shop fronts facing the camera, a door in front of each
// id, the label, what the prompt says, and how the action opens (sheet: hub.js shows #hubsheet; direct: main.js's action for the id).
// The order is the street from left to right; the Boss Gate stands in the middle.
export const STATIONS = [
  {id: 'notice', label: 'NOTICE PILLAR', verb: 'PROFILE + SAVE', open: 'direct'},
  {id: 'mirror', label: 'HERO MIRROR', verb: 'CHANGE HERO', open: 'direct'},
  {id: 'workshop', label: 'BUILD WITH US', verb: 'SUGGEST + FORK', open: 'direct', glb: true},
  {id: 'theatre', label: 'THEATRE', verb: 'THEATRE', open: 'sheet', kick: 'THE THEATRE', text: 'Watch the intro again, or read who made the game.'},
  // the one gambling store (RJ 12-13): coin games and the boss bet; the id stays 'pit' (the bookie, the tools)
  // the challenge board: fights to win your own way for gold, nothing staked. ?bets=1 turns it back into the bet booth (BET_BOOTH)
  {id: 'pit', label: 'CHALLENGE BOARD', verb: 'READ THE BOARD', open: 'sheet', kick: 'THE CHALLENGE BOARD', text: 'Win fights your own way for gold, once per boss. Nothing to stake, nothing to lose.', glb: true},
  {id: 'gate', label: 'BOSS GATE', verb: 'FIGHT', open: 'sheet', kick: 'THE BOSS GATE', text: 'Pick a boss and fight. Go alone, or two players on this device.'},
  {id: 'armory', label: 'ARMORY', verb: 'ENTER THE ARMORY', open: 'direct', glb: true},
  // UC-SBF32 6: the training yard (hub3d.js: trainer.glb and its coach)
  {id: 'training', label: 'TRAINING GROUNDS', verb: 'TRAIN', open: 'sheet', kick: 'THE TRAINING GROUNDS', text: 'Spar with a dummy that never hits back, or pay the coach to train you up a level.', glb: true},
  {id: 'party', label: 'PARTY BOARD', verb: 'PARTY BOARD', open: 'sheet', kick: 'THE PARTY BOARD', text: 'Open a room for your friends, join theirs with its code, or play two on this device.'},
  {id: 'versus', label: 'VERSUS ARENA', verb: 'TEAM VERSUS', open: 'sheet', kick: 'THE VERSUS ARENA', text: 'Team against team, heroes on both sides.'},
  {id: 'shrine', label: 'SETTINGS SHRINE', verb: 'SETTINGS', open: 'direct'},
];
STATIONS.forEach((s, i) => {
  const x = (i - STATIONS.findIndex(o => o.id === 'gate')) * GAP;
  s.reach = 2.2; s.land = {x, z: LAND_Z}; s.door = {x, z: DOOR_Z}; s.yaw = 0;
  s.rect = {hx: s.id === 'gate' ? 3.6 : 2.7, zf: 3.4};   // the way in: half width left and right of the door, and how far in front of it (RJ 12-26: nobody has to hit a point; the gate is wide)
  s.inner = {hx: s.id === 'gate' ? 1.9 : 1.2, zf: s.id === 'gate' ? 0 : 1.4};   // walking into this part of it opens it by itself
  s.labelY = {armory: 2.9, pit: 4.0, training: 4.0, workshop: 3.8, gate: 5.3, theatre: 5.4}[s.id] || 4.4;   // a building's name sits over its roof
});
export const BET_BOOTH = {label: 'THE BET BOOTH', verb: 'ENTER THE BET BOOTH', open: 'direct'};
export const byId = Object.fromEntries(STATIONS.map((s) => [s.id, s]));

// UC-HUB 1 and 4: where the hero stands on entering. start: the south side, facing the gate, so the whole ring is in view.
// gate: just inside the Rift Gate after a fight, facing the plaza.
export const SPAWN = {start: {x: 0, z: 4, f: Math.PI}, gate: {x: 0, z: -3.4, f: 0}};   // start: facing the row; gate: in its reach, outside the search zone
// UC-HUB 3: the station whose reach circle the player stands in (the nearest door), or null
export function stationAt(x, z) {
  let best = null, bd = Infinity;
  for (const s of STATIONS) {
    const dx = Math.abs(x - s.door.x), d = Math.hypot(x - s.door.x, z - s.door.z);
    const inRect = dx <= s.rect.hx && z <= s.door.z + s.rect.zf && z >= s.door.z - 1.2;   // in front of the whole opening
    if ((d <= s.reach || inRect) && dx < bd) { bd = dx; best = s; }
  }
  return best;
}
// walking INTO the opening of the station in reach opens it: moving, towards the door (the row is not opened by sliding along it), and armed (not right after leaving a sheet)
export function walksIn(s, prev, cur, moving, armed, dwell = 0) {
  if (!s || !armed || !moving || !prev) return false;
  const dx = Math.abs(cur.x - s.door.x), up = prev.z - cur.z, side = Math.abs(cur.x - prev.x);
  const inner = dx <= s.inner.hx && cur.z <= s.door.z + s.inner.zf;
  // mostly forward into the opening: at once; arriving along the row and staying in the opening while pushing the stick: once he has stayed longer than a walk across it takes (a walk past a door opens nothing)
  return inner && ((up > 1e-4 && up >= 1.2 * side) || dwell >= 2 * s.inner.hx / 6.5 + 0.25);   // 6.5 = the walking speed: longer than it takes to walk straight across the opening
}
// lobby.js hub layout: the fastest-kills pillar stands at the Notice Pillar, the mod-of-the-day sign at the Workshop
export function hubLayout() {
  const n = byId.notice, w = byId.workshop;
  return {pillar: {x: n.land.x - 3.2, z: n.land.z + 2, yaw: 0.25}, mod: {x: w.land.x + Math.cos(w.yaw) * 2.2, z: w.land.z - Math.sin(w.yaw) * 2.2, yaw: w.yaw}};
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
export function buildStations(T, root, {plats = true} = {}) {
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
    const pr = s.id === 'shrine' ? 0.9 : 2.1, ph = s.id === 'gate' ? 7 : 4.4;
    const pk = new T.Mesh(new T.CylinderGeometry(pr, pr, ph, 12), pickMat); pk.position.y = s.id === 'shrine' ? 2.6 + ph / 2 - 2.2 : ph / 2; pk.userData.station = s.id; pk.renderOrder = -1; g.add(pk); picks.push(pk);
    if (s.id === 'gate') continue;   // lobby.js already draws the Rift Gate
    if (plats) g.add(plat(2.25));   // lobby-town stands the fronts on its pavement instead: a plate level with it flickered
    // every shop front is a building model (hub3d.js DIO); here only the small things that are not one
    if (s.id === 'notice') {
      const rr = new T.Mesh(new T.RingGeometry(1.0, 1.12, 40), glow('#f0cd7a', 1.2)); rr.rotation.x = -Math.PI / 2; rr.position.set(0, 0.03, 2.2); g.add(rr);
    } else if (s.id === 'shrine') {
      const core = new T.Mesh(new T.OctahedronGeometry(0.32), glow('#a78bfa', 2.4)); core.position.set(0, 3.2, 2.0); g.add(core); bob.push(core);
      const ring = new T.Mesh(new T.TorusGeometry(0.62, 0.05, 6, 36), glow('#59e6ff', 1.8)); ring.position.set(0, 3.2, 2.0); g.add(ring); spin.push([ring, 0.9]); bob.push(ring);
    }
  }
  function tick(dt, t) {
    for (const [m, sp] of spin) m.rotation.z += dt * sp;
    for (const m of bob) m.position.y = 3.2 + Math.sin(t * 1.4) * 0.12;
    for (const [m, i] of pulse) { const mt = m.material; if (mt.emissiveIntensity !== undefined && mt.emissive) mt.emissiveIntensity = 0.9 + Math.sin(t * 2 + i) * 0.35; else mt.opacity = 0.78 + Math.sin(t * 1.3 + i) * 0.08; }
  }
  return {groups, picks, tick};
}

// review 1228 finding 3: the lamp posts stand on the walk line, so a hero (radius HERO_R) is pushed out of them instead of walking through (the posts stay where the art has them)
export const POST_Z = -4.1, POST_R = 0.32, HERO_R = 0.3;
export const POSTS_X = Array.from({length: 14}, (_, k) => (k - 7 + 0.5) * GAP);   // a post between every two doors
export function outOfPosts(x, z) {
  for (const px of POSTS_X) { const dx = x - px, dz = z - POST_Z, d = Math.hypot(dx, dz), need = POST_R + HERO_R; if (d < need) { if (d < 1e-6) return {x, z: z + need}; x = px + dx / d * need; z = POST_Z + dz / d * need; } }
  return {x, z};
}
