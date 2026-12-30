// Saltwater Slam in 3D: four rigged voxel kids (Meshy) in team colours, on a cozy voxel beach.
// Draws the match core.js is playing; it changes nothing in it.
import * as T from 'three';
import {shake as camShake} from '../camkit/camkit.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {clone as cloneSkinned} from 'three/addons/utils/SkeletonUtils.js';
import {loadFx} from '../vfx/lib/fx.js';
import {L, D, NET, BALL_R, whenAt} from './core.js';
import {FIT, KID} from './hero.js';
import {transfer} from '../arcade/chars.js';
import {useGull} from '../kit/gull.js';
import {makeFans, settle} from '../kit/fans.js';

let renderer, scene, camera, W = 1, H = 1, portrait = false, wide = false;
let fx = null, fxFired = {}, heldAt = null;
// for the tests: where the ball is drawn against the server's hands
export function heldProbe(m) {
  const r = rigs[m.server];
  if (!r || !m.ball.held) return null;
  const hand = (side) => r.bones[B(side + 'Hand')].getWorldPosition(new T.Vector3());
  const mid = hand('Left').add(hand('Right')).multiplyScalar(0.5);
  return {fromHands: ball.position.distanceTo(mid), height: ball.position.y};
}
let ball, ballGlow, ballShadow, marker, rigs = [], rigKey = null, models = null;
let crowd = null, crowdData = [], water = null, waterData = [], clouds = [], gulls = [];
let boardTex = null, boardText = '';
let shore, city, lamps, hemi, sunLight, sandMat, venue = -1, skies = [], waterTints = [];

// where the match is played: the four stops of the cup
const VENUES = [
  {sky: ['#6fcdf0', '#c4eef0', '#fff0c4'], sand: 0xffffff, sea: [0xeafffb, 0xbff3ee, 0x2fb8cf, 0x25a9c4, 0x3ec6d6, 0x1e9bbb], hemi: 1.55, sun: 2.3, sunCol: 0xfff0c8},                 // the beach
  {sky: ['#8fb8ee', '#cfe0f4', '#f6e6e0'], sand: 0xc9ccd6, city: true, hemi: 1.6, sun: 2.1, sunCol: 0xfff6e8},                     // a city rooftop
  {sky: ['#7b5bb0', '#f08a7a', '#ffd08a'], sand: 0xd79a62, sea: [0xffe0b0, 0xffc690, 0xe8857c, 0xd46f86, 0xf29a78, 0xb35f95], hemi: 1.3, sun: 2.2, sunCol: 0xffb070},                  // the pier at sunset
  {sky: ['#0d1238', '#232a66', '#4a4490'], sand: 0x9c93b8, sea: [0x8b96c8, 0x6f7ab2, 0x1b4690, 0x173d86, 0x22508f, 0x12397a], lamps: true, hemi: 1.05, sun: 1.5, sunCol: 0xc8d4ff},    // the night boardwalk
];
const _sea = new T.Color();
function setVenue(n) {
  if (n === venue) return;
  venue = n;
  const v = VENUES[n];
  if (!skies[n]) skies[n] = canvasTex(4, 256, (g) => {
    const s = g.createLinearGradient(0, 0, 0, 256);
    v.sky.forEach((c, i) => s.addColorStop([0, 0.55, 1][i], c));
    g.fillStyle = s; g.fillRect(0, 0, 4, 256);
  });
  scene.background = skies[n];
  for (const c of clouds) c.visible = !(n === 0 && skies[0]?.image.width === 1024);
  sandMat.color.set(v.sand);
  water.visible = !v.city;
  if (v.sea) {   // the first two colours are the foam along the shore, the other four the open water
    waterTints.forEach(([foam, k], i) => water.setColorAt(i, _sea.set(v.sea[foam ? k % 2 : 2 + k])));
    water.instanceColor.needsUpdate = true;
  }
  city.visible = !!v.city; lamps.visible = !!v.lamps; shore.visible = !v.city;
  hemi.intensity = v.hemi; sunLight.intensity = v.sun; sunLight.color.set(v.sunCol);
}

const CUBE = new T.BoxGeometry(1, 1, 1);
const mats = new Map();
function mat(col) {
  if (!mats.has(col)) mats.set(col, new T.MeshLambertMaterial({color: col}));
  return mats.get(col);
}
function box(parent, col, w, h, d, x, y, z, shadow = true) {
  const m = new T.Mesh(CUBE, mat(col));
  m.scale.set(w, h, d); m.position.set(x, y, z);
  m.castShadow = shadow; m.receiveShadow = true;
  parent.add(m); return m;
}
function canvasTex(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  fn(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
let seed = 7;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const pick = (a) => a[rnd() * a.length | 0];

// ---------- the kids ----------
export const KIDS = ['boy', 'girl', 'ginger', 'blonde'];
const ROSTER = {dogs: [0, 1], gulls: [2, 3], pier: [0, 3], barnacles: [2, 0], witches: [3, 1], levs: [2, 1]};
export const B = (n) => 'mixamorig' + n;
export function teamMaterial(src, team) {
  const m = new T.MeshStandardMaterial({map: src.map, roughness: 0.82, metalness: 0, emissive: 0xffffff, emissiveMap: src.map, emissiveIntensity: 0.16});
  // no mipmaps on the skins: the smaller levels blend neighbouring UV islands into light seams along every cube edge
  if (src.map.generateMipmaps) { src.map.generateMipmaps = false; src.map.minFilter = T.LinearFilter; src.map.needsUpdate = true; }
  const top = new T.Color(team.top), trim = new T.Color(team.trim);
  m.onBeforeCompile = (s) => {
    s.uniforms.uTop = {value: top}; s.uniforms.uTrim = {value: trim};
    const swap = (v) => `{
      vec3 c = ${v}.rgb / ${v === 'diffuseColor' ? '1.0' : '0.16'};
      float green = smoothstep(1.25, 1.6, c.g / max(c.r, 0.004)) * smoothstep(1.02, 1.2, c.g / max(c.b, 0.004));
      vec3 kit = c.g > 0.155 ? uTop * (c.g / 0.25) : uTrim * (c.g / 0.11);
      ${v}.rgb = mix(c, kit, green) * ${v === 'diffuseColor' ? '1.0' : '0.16'};
    }`;
    s.fragmentShader = 'uniform vec3 uTop;\nuniform vec3 uTrim;\n' + s.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + swap('diffuseColor'))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + swap('totalEmissiveRadiance'));
  };
  m.customProgramCacheKey = () => 'kit';
  return m;
}

// The arcade hero (arcade/chars, see hero.js): only the look changes. Loaded on demand, worn by one seat of one match, same bones, same poses.
// Until the file has loaded (or if it never does) the seat is a kid; nobody stands there empty.
const heroModels = {}, heroLoading = {}, worn = new WeakMap();   // worn: match -> {seat: hero id}
async function loadHero(h) {
  if (heroModels[h.id]) return heroModels[h.id];
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [g, mv] = await Promise.all([loader.loadAsync(h.url), loader.loadAsync(new URL('../arcade/chars/moves.glb', import.meta.url).href)]);
  const run = transfer(T, {clone: cloneSkinned}, mv, g, 'run', h.wide); run.name = 'Running';   // laid on this body by the arcade's converter: played as it is it turned the kids sideways
  return (heroModels[h.id] = {scene: g.scene, run});
}
// seat `seat` of match m wears hero h ({id, url} from hero.js). Safe to call every frame; a hero that fails to load is dropped and the kid stays.
export function wearHero(m, seat, h) {
  if (!m || !h) return;
  const w = worn.get(m) || {}; worn.set(m, w);
  if (w[seat] === h.id || heroLoading[seat + h.id] === m) return;
  heroLoading[seat + h.id] = m;
  loadHero(h).then(() => { w[seat] = h.id; if (rigKey === m) rebuildSeat(m, seat); }, (e) => { console.warn('hero ' + h.id + ' did not load, the kid stays', e); });
}
function rebuildSeat(m, seat) {
  const r = rigs[seat], q = m.players[seat];
  if (!r || !q) return;
  scene.remove(r.root, r.shadow); r.body.traverse((o) => { if (o.isMesh) o.material.dispose(); });
  rigs[seat] = buildRig(q, m.teams[q.team], m);
}
function heroFit(body, bones, root, fitG, id) {   // the body height sets the size, then the arms are stretched along their length so the hands reach where a kid's do
  const f = FIT[id];
  body.updateWorldMatrix(true, true);
  const w = (n) => bones[B(n)].getWorldPosition(new T.Vector3());
  const arm0 = {Left: w('LeftArm').distanceTo(w('LeftHand')), Right: w('RightArm').distanceTo(w('RightHand'))};
  const box = new T.Box3().setFromObject(body, true), hb = box.max.y - box.min.y, k = Math.min(2.6, Math.max(0.8, KID_BOX / hb)) * f.size;
  fitG.scale.setScalar(2.3 / 1.9 * k);
  fitG.position.y = f.lift;
  for (const side of ['Left', 'Right']) {   // each arm by its own length (some skins have one a little longer)
    const s = Math.min(f.arm, Math.max(1, KID.ARM * f.reach / (arm0[side] * k)));
    bones[B(side + 'Arm')].scale.set(1, s, 1); bones[B(side + 'ForeArm')].scale.set(1, s, 1); bones[B(side + 'Hand')].scale.set(1, 1 / s / s, 1);
  }
}
const KID_BOX = 2.3 * 0.86;
function buildRig(p, team, m) {
  const hid = (m && worn.get(m) || {})[p.i], hero = hid && heroModels[hid];
  try { return buildRig1(p, team, hero ? hid : null); } catch (e) { if (!hero) throw e; console.warn('hero ' + hid + ' does not fit the rig, the kid stays', e); return buildRig1(p, team, null); }
}
function buildRig1(p, team, hid) {
  const hero = hid && heroModels[hid];
  const src = hero || models[ROSTER[team.id][p.i & 1]];
  const body = cloneSkinned(src.scene);
  body.traverse((o) => {
    if (!o.isMesh) return;
    if (hero && !FIT[hid].kit) o.material = new T.MeshStandardMaterial({map: o.material.map, color: o.material.color, roughness: 0.82, metalness: 0, emissive: 0xffffff, emissiveMap: o.material.map, emissiveIntensity: 0.16});
    else o.material = teamMaterial(o.material, team);
    o.castShadow = true; o.frustumCulled = false;
  });
  const root = new T.Group(), tilt = new T.Group(), fitG = new T.Group();
  fitG.add(body); fitG.scale.setScalar(2.3 / 1.9);
  tilt.add(fitG); root.add(tilt);
  const bones = {}, rest = new Map(), shown = new Map();
  body.traverse((o) => {
    if (!o.isBone) return;
    bones[o.name] = o;
    rest.set(o, {q: o.quaternion.clone(), p: o.position.clone()});
    shown.set(o, o.quaternion.clone());
  });
  for (const n of ['Hips', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftHand', 'RightHand', 'Head', 'LeftFoot'])
    if (!bones[B(n)]) throw new Error('model bone ' + n);
  const mixer = new T.AnimationMixer(body);
  mixer.clipAction(hero ? hero.run : src.animations.find((a) => a.name === 'Running')).play();
  let rg = null, hipK = 0;
  if (hero) {
    heroFit(body, bones, root, fitG, hid);
    const hy = hero.run.tracks.find((t) => t.name === B('Hips') + '.position'); if (hy) { let a = 0; for (let i = 1; i < hy.values.length; i += 3) a += hy.values[i]; hipK = rest.get(bones[B('Hips')]).p.y / (a / (hy.values.length / 3)); }
    // the kids wear their team's colours; a hero keeps its own, so the team shows as a ring on the sand
    const ring = new T.Mesh(new T.RingGeometry(0.66, 0.86, 28), new T.MeshBasicMaterial({color: team.top, transparent: true, opacity: 0.9, depthWrite: false}));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; root.add(ring); rg = ring;
  }
  const tag = new T.Mesh(new T.ConeGeometry(0.22, 0.38, 4), new T.MeshBasicMaterial({color: 0xffcc33}));
  tag.rotation.x = Math.PI; root.add(tag);
  const shadow = new T.Mesh(new T.CircleGeometry(0.6, 20), new T.MeshBasicMaterial({color: 0x5a3810, transparent: true, opacity: 0.25, depthWrite: false}));
  shadow.rotation.x = -Math.PI / 2;
  scene.add(root, shadow);
  return {hero: hid, hipK, ring: rg, root, tilt, body, bones, rest, shown, mixer, tag, shadow, yaw: null, tz: 0, lift: 0};
}

// turn a bone so that it points along (x, y, z) in the kid's own frame: x to their left, y up, z forward
const _a = new T.Vector3(), _b = new T.Vector3(), _q = new T.Quaternion(), _p = new T.Quaternion(), _r = new T.Quaternion();
export function aim(r, from, to, x, y, z) {
  const bone = r.bones[B(from)], child = r.bones[B(to)];
  bone.updateWorldMatrix(true, false); child.updateWorldMatrix(true, false);
  bone.getWorldPosition(_a); child.getWorldPosition(_b);
  _b.sub(_a).normalize();
  r.tilt.getWorldQuaternion(_r);
  _a.set(x, y, z).normalize().applyQuaternion(_r);
  _q.setFromUnitVectors(_b, _a);
  bone.parent.getWorldQuaternion(_p);
  bone.quaternion.premultiply(_p.clone().invert().multiply(_q).multiply(_p));
}
export function arm(r, side, u, f) {
  const s = side === 'Left' ? 1 : -1;
  aim(r, side + 'Arm', side + 'ForeArm', u[0] * s, u[1], u[2]);
  aim(r, side + 'ForeArm', side + 'Hand', f[0] * s, f[1], f[2]);
}
export function leg(r, side, u, f) {
  const s = side === 'Left' ? 1 : -1;
  aim(r, side + 'UpLeg', side + 'Leg', u[0] * s, u[1], u[2]);
  aim(r, side + 'Leg', side + 'Foot', f[0] * s, f[1], f[2]);
}

function poseRig(r, p, m, t, dt) {
  const dir = p.team ? -1 : 1, sp = Math.hypot(p.vx, p.vz), tt = t + p.i * 1.7;
  let tiltX = 0, lift = 0, snap = 18, running = false;
  let aL = [[0.55, -0.83, 0.1], [0.35, -0.8, 0.5]], aR = aL, lL = null, lR = null;
  const act = p.poseT < 0.42 ? p.pose : null;
  if (p.state === 'dive') {
    const q = Math.min(1, p.st * 6); tiltX = 1.3 * q; lift = 0.45 * q;
    aL = aR = [[0.25, 0.95, 0.3], [0.1, 1, 0.3]];
  } else if (p.state === 'getup') {
    const q = 1 - p.st / 0.38; tiltX = 1.3 * q; lift = 0.4 * q;
  } else if (p.state === 'down') {
    tiltX = -1.45; lift = 0.5;
    aL = aR = [[0.9, 0.45, 0], [0.8, 0.6, 0]]; lL = [[0.3, -0.6, 0.75], [0.2, -0.8, 0.55]]; lR = [[0.3, -0.9, 0.4], [0.2, -0.95, 0.2]];
  } else if (act === 'bump' || act === 'dig' || act === 'free' || act === 'shank' || act === 'crush') {
    const k = Math.sin(Math.min(1, p.poseT / 0.3) * Math.PI * 0.5);
    tiltX = 0.25 - 0.15 * k; snap = 28;
    aL = aR = [[0.22, -0.75 + 0.9 * k, 0.75], [-0.1, -0.5 + 0.8 * k, 0.85]];
    lL = lR = [[0.2, -0.8, 0.55], [0.05, -0.85, -0.5]];
  } else if (act === 'set') {
    snap = 28; aL = aR = [[0.75, 0.6, 0.3], [-0.15, 1, 0.3]];
  } else if (act === 'spike' || act === 'super' || act === 'serve') {
    const k = Math.min(1, p.poseT / 0.16); snap = 42;
    tiltX = -0.2 + 0.6 * k;
    aR = [[0.55, 0.85 - 1.3 * k, -0.35 + 1.2 * k], [0.3, 0.9 - 1.5 * k, -0.2 + 1.2 * k]];
    aL = [[0.6, 0.1, 0.8], [0.3, -0.3, 0.9]];
    lL = [[0.15, -0.9, -0.3], [0.05, -0.55, -0.85]]; lR = [[0.15, -0.95, 0.2], [0.05, -0.7, -0.7]];
  } else if (act === 'block') {
    snap = 30; aL = aR = [[0.55, 0.85, 0.15], [0.15, 1, 0.15]];
  } else if (p.state === 'jump') {
    if (Math.abs(p.x) < 1.7 && m.poss !== p.team) aL = aR = [[0.55, 0.85, 0.15], [0.15, 1, 0.15]];
    else { tiltX = -0.22; aR = [[0.6, 0.75, -0.45], [0.2, 1, -0.35]]; aL = [[0.5, 0.75, 0.45], [0.15, 1, 0.4]]; }
    lL = [[0.15, -0.75, 0.6], [0.05, -0.75, -0.65]]; lR = [[0.15, -0.95, -0.25], [0.05, -0.55, -0.85]];
  } else if (m.phase === 'serve' && p.i === m.server && m.ball.held) {
    aL = aR = [[0.3, -0.55, 0.8], [-0.35, 0.05, 0.95]]; snap = 30;
  } else if (p.state === 'run') running = true;
  else {
    const b = Math.sin(tt * 2.6);
    aL = aR = [[0.55, -0.83 + b * 0.04, 0.1], [0.35, -0.8 + b * 0.06, 0.5]];
    if (m.phase === 'point' || m.phase === 'over') {
      if (m.wonBy === p.team) {
        const w = Math.sin(tt * 9) * 0.25;
        aL = [[0.75, 0.7 + w, 0.1], [0.3, 1, 0.1]]; aR = [[0.75, 0.7 - w, 0.1], [0.3, 1, 0.1]];
        lift = Math.abs(Math.sin(tt * 7)) * (m.phase === 'over' ? 0.75 : 0.3);
      } else { tiltX = m.phase === 'over' ? 0.5 : 0.22; aL = aR = [[0.3, -0.95, 0.1], [0.1, -1, 0.15]]; }
    }
  }
  // where they look: at the net in three-quarter view, or the way they are running
  let yaw = dir > 0 ? Math.PI / 2 - 0.6 : -(Math.PI / 2 - 0.6);
  if (running && sp > 2) yaw = Math.atan2(p.vx, p.vz);
  if (r.yaw === null) r.yaw = yaw;
  let dy = yaw - r.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  r.yaw += dy * (1 - Math.exp(-12 * dt));
  const k = 1 - Math.exp(-snap * dt);
  r.tz += (tiltX - r.tz) * k; r.lift += (lift - r.lift) * k;
  r.root.position.set(p.x, p.y, p.z);
  r.root.rotation.y = r.yaw;
  if (m.phase === 'over') {   // the winners come up to the camera to dance, one each side of the result board
    const side = p.i & 1 ? 1 : -1;
    const win = p.team === m.winner;
    r.root.position.set(side * (win ? (portrait ? 1.25 : 3.55) : (portrait ? 2.3 : 5.6)), 0, win ? 4 : 0.5);
    r.root.rotation.y = -side * 0.25 + (win ? Math.sin(tt * 3.5) * 0.35 : 0);
  }
  r.tilt.rotation.x = r.tz; r.tilt.position.y = r.lift;
  for (const [b, s] of r.rest) { b.quaternion.copy(s.q); b.position.copy(s.p); }
  if (running) {
    r.mixer.update(dt * (0.7 + sp * 0.12));
    const h = r.bones[B('Hips')], h0 = r.rest.get(h).p;   // the clip must not carry them off their spot
    h.position.x = h0.x; h.position.z = h0.z;
    if (r.hipK) h.position.y *= r.hipK;   // the shared run clip was made for another body height
  } else {
    r.root.updateWorldMatrix(true, true);
    arm(r, 'Left', aL[0], aL[1]); arm(r, 'Right', aR[0], aR[1]);
    if (lL) leg(r, 'Left', lL[0], lL[1]);
    if (lR) leg(r, 'Right', lR[0], lR[1]);
  }
  for (const [b, s] of r.shown) { s.slerp(b.quaternion, running ? 0.6 : k); b.quaternion.copy(s); }
  r.tag.visible = p.human !== null && m.phase !== 'over';
  if (p.human !== null) r.tag.material.color.set(p.human ? 0x48dedc : 0xffcc33);
  r.tag.position.set(0, 2.95 + Math.abs(Math.sin(t * 4)) * 0.18, 0); r.tag.rotation.y = t * 2;
  if (r.ring) r.ring.position.y = 0.06 - r.root.position.y;   // the team ring lies on the sand while the hero jumps
  r.shadow.position.set(r.root.position.x, 0.02, r.root.position.z);
  const s = (p.state === 'dive' || p.state === 'down' ? 1.5 : 1) * (1 + p.y * 0.08);
  r.shadow.scale.set(s, s, 1);
  r.shadow.material.opacity = Math.max(0.06, 0.25 - p.y * 0.06);
}

// ---------- the beach, out of cubes ----------
function adBoard(x, text, bg, fg) {
  const tex = canvasTex(256, 64, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, 256, 64);
    g.strokeStyle = '#3a2112'; g.lineWidth = 6; g.strokeRect(3, 3, 250, 58);
    g.fillStyle = fg; g.font = '400 38px Chakra Petch,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 35, 232);
  });
  const m = new T.Mesh(new T.PlaneGeometry(4.2, 0.95), new T.MeshBasicMaterial({map: tex}));
  m.position.set(x, 0.5, -D - 1.6); scene.add(m);
  return m;
}

function buildBeach() {
  shore = new T.Group(); city = new T.Group(); lamps = new T.Group();
  scene.add(shore, city, lamps);
  const sandTex = canvasTex(256, 256, (g) => {
    const cols = ['#f6d998', '#f2d28d', '#f9e0a6', '#efcc84', '#f7dc9d'];
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.fillStyle = pick(cols); g.fillRect(x * 16, y * 16, 16, 16); }
  });
  sandTex.magFilter = T.NearestFilter; sandTex.wrapS = sandTex.wrapT = T.RepeatWrapping; sandTex.repeat.set(20, 7);
  sandMat = new T.MeshLambertMaterial({map: sandTex});
  new T.TextureLoader().load(new URL('./art/sand.webp', import.meta.url).href, (t) => {   // art/SOURCES.txt; the blocks stand until it loads
    t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(17, 6);
    sandMat.map = t; sandMat.needsUpdate = true; sandTex.dispose();
  });
  // the painted summer sky over the beach, in place of the box clouds
  const img = new Image();
  img.onload = () => {
    const paint = canvasTex(1024, 512, (g) => {
      const v = VENUES[0], s = g.createLinearGradient(0, 0, 0, 512);
      v.sky.forEach((c, i) => s.addColorStop([0, 0.55, 1][i], c));
      g.fillStyle = s; g.fillRect(0, 0, 1024, 512);
      const band = document.createElement('canvas'); band.width = 1024; band.height = 170;
      const b = band.getContext('2d');
      b.drawImage(img, 0, img.height * 0.12, img.width, img.height * 0.66, 0, 0, 1024, 170);
      b.globalCompositeOperation = 'destination-in';
      const f = b.createLinearGradient(0, 0, 0, 170); f.addColorStop(0, '#000'); f.addColorStop(0.72, '#000'); f.addColorStop(1, 'rgba(0,0,0,0)');
      b.fillStyle = f; b.fillRect(0, 0, 1024, 170);
      g.drawImage(band, 0, 0);
    });
    skies[0]?.dispose(); skies[0] = paint;
    if (venue === 0) scene.background = paint;
    for (const c of clouds) c.visible = venue !== 0;
  };
  img.src = new URL('./art/sky-with-clouds.webp', import.meta.url).href;
  const sand = new T.Mesh(new T.PlaneGeometry(130, 46), sandMat);
  sand.rotation.x = -Math.PI / 2; sand.position.z = -D - 7 + 23; sand.receiveShadow = true; scene.add(sand);

  // the sea: cubes that bob
  const cols = 48, rows = 16, cell = 2.2;
  water = new T.InstancedMesh(CUBE, new T.MeshLambertMaterial(), cols * rows);
  water.frustumCulled = false;
  new T.TextureLoader().load(new URL('./art/sea.webp', import.meta.url).href, (t) => {   // ripple light on the cubes; each cube keeps its own colour
    t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    water.material.map = t; water.material.needsUpdate = true;
  });
  const c = new T.Color();
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    waterData.push({x: (i - cols / 2) * cell, z: -D - 8 - j * cell, k: rnd() * 6});
    waterTints.push([j === 0, rnd() * 4 | 0]);
    water.setColorAt(j * cols + i, c.set(0xffffff));
  }
  scene.add(water);

  for (const [w, d, x, z] of [[L * 2, 0.14, 0, -D], [L * 2, 0.14, 0, D], [0.14, D * 2, -L, 0], [0.14, D * 2, L, 0], [0.1, D * 2, 0, 0]]) box(scene, 0x2f7fd0, w, 0.07, d, x, 0.035, z, false);
  const floor = new T.Mesh(new T.PlaneGeometry(L * 2, D * 2), new T.MeshBasicMaterial({color: 0xfff4c8, transparent: true, opacity: 0.28, depthWrite: false}));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.012; scene.add(floor);

  boardTex = canvasTex(512, 256, () => {});

  const ads = [['MOCHI COLA', '#fff6e0', '#e63946'], ['CLAM JAM', '#ffe066', '#1d6fb8'], ['GULL AIR', '#bff3ee', '#26160e'], ['NOODLE HUT', '#ff9fb2', '#5a1020'], ['SUN GOO', '#fff6e0', '#e07a10'], ['CRAB MART', '#c9f29b', '#1f5c22']];
  const boards = ads.map(([t, bg, fg], i) => adBoard((i - 2.5) * 4.35, t, bg, fg));
  new T.TextureLoader().load(new URL('./art/sponsor-boards-6-on-one-sheet.webp', import.meta.url).href, (sheet) => {   // painted boards; the lettered ones stand until they are in
    sheet.colorSpace = T.SRGBColorSpace; sheet.anisotropy = 8;
    boards.forEach((m, i) => {
      const t = sheet.clone(); t.repeat.set(1, 1 / 6); t.offset.set(0, (5 - i) / 6); t.needsUpdate = true;
      m.material.map.dispose(); m.material.map = t;
    });
  });

  box(shore, 0xff9fb2, 2.2, 0.08, 1.1, -L - 2.2, 0.05, 2.9, false); box(shore, 0xbff3ee, 2.2, 0.08, 1.1, L + 2.4, 0.05, 2.3, false);

  for (let i = 0; i < 5; i++) {
    const g = new T.Group();
    for (let j = 0; j < 7; j++) { const m = new T.Mesh(CUBE, new T.MeshBasicMaterial({color: 0xfffdf4})); m.scale.set(2 + rnd() * 2, 1.2 + rnd(), 1.5); m.position.set((j - 3) * 1.5, (j > 1 && j < 5 ? 0.8 : 0) + rnd() * 0.5, rnd()); g.add(m); }
    g.position.set(-60 + i * 28, 12 + (i % 2) * 5, -48 - (i % 3) * 6); scene.add(g); clouds.push(g);
  }
}

// a model's first mesh as plain float geometry, with its node transforms baked in
function meshOf(src) {
  let mesh = null;
  src.scene.updateMatrixWorld(true);
  src.scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
  const geo = new T.BufferGeometry();
  for (const [name, a] of Object.entries(mesh.geometry.attributes)) {
    const out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
    geo.setAttribute(name, new T.BufferAttribute(out, a.itemSize));
  }
  if (mesh.geometry.index) geo.setIndex(Array.from(mesh.geometry.index.array));
  geo.applyMatrix4(mesh.matrixWorld);
  return {geo, material: mesh.material};
}

// The net model is short and square. Its posts go to our post positions, and its net panel is laid four times between them.
const netParts = [];
function buildNet(src) {
  const {geo, material} = meshOf(src);
  const flat = geo.toNonIndexed(), pos = flat.attributes.position;
  const inner = 0.325, postAt = 0.41, k = NET / 0.8, edge = D + 0.45 - (postAt - inner) * k;
  const pick = (want) => {
    const keep = [];
    for (let t = 0; t < pos.count; t += 3) {
      const z = (pos.getZ(t) + pos.getZ(t + 1) + pos.getZ(t + 2)) / 3;
      const y = (pos.getY(t) + pos.getY(t + 1) + pos.getY(t + 2)) / 3;
      // a post is anything out at the ends, plus the caps (which lean in over the net) and anything below the net
      if ((Math.abs(z) >= inner || y > 0.822 || (Math.abs(z) > 0.262 && (y > 0.77 || y < 0.49))) === want) keep.push(t, t + 1, t + 2);
    }
    const g = new T.BufferGeometry();
    for (const [name, a] of Object.entries(flat.attributes)) {
      const out = new Float32Array(keep.length * a.itemSize);
      keep.forEach((v, i) => { for (let j = 0; j < a.itemSize; j++) out[i * a.itemSize + j] = a.array[v * a.itemSize + j]; });
      g.setAttribute(name, new T.BufferAttribute(out, a.itemSize));
    }
    return g;
  };
  const posts = pick(true), pp = posts.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const z = pp.getZ(i), sign = Math.sign(z);
    pp.setXYZ(i, pp.getX(i) * k, pp.getY(i) * k, sign * (edge + (Math.abs(z) - inner) * k));
  }
  const mat = material.clone(); mat.side = T.DoubleSide;
  const p = new T.Mesh(posts, mat); p.castShadow = true; scene.add(p); netParts.push(p);
  const panel = pick(false), n = 4, w = edge * 2 / n;
  panel.scale(k, k, w / (inner * 2));
  const see = material.clone(); see.side = T.DoubleSide; see.transparent = true; see.opacity = 0.78;
  for (let i = 0; i < n; i++) {
    const seg = new T.Mesh(panel, see); seg.position.z = -edge + w * (i + 0.5); seg.castShadow = true; scene.add(seg); netParts.push(seg);
  }
}

// The crowd (kit/fans.js): block people, no two alike, on the steps behind the ads; the seats are not all taken, about half of them sit until there is something to cheer.
function buildCrowd() {
  const per = 34, rows = 3; crowdData = [];
  for (let row = 0; row < rows; row++) for (let j = 0; j < per; j++) {
    if (rnd() > [0.88, 0.6, 0.95][row]) continue;   // an empty seat
    crowdData.push({x: (j - per / 2) * 1.07 + (row % 2) * 0.5 + (rnd() - 0.5) * 0.36, row, y: 0, z: -D - 3.25 + [0.66, 0.28, -0.12][row], s: 1.42, ry: (rnd() - 0.5) * 0.3, sit: rnd() < [0.65, 0.6, 0.45][row]});
  }
}

// the scoreboard frame, the bleachers, the palms and the parasols
function buildProps(frameSrc, standSrc, palmSrc, parasolSrc, coolerSrc, gullSrc, lampSrc, towerA, towerB) {
  const place = (geo, material, parent, x, y, z, scale, turn = 0) => {
    const o = new T.Mesh(geo, material);
    o.position.set(x, y, z); o.scale.setScalar(scale); o.rotation.y = turn;
    o.castShadow = true; o.receiveShadow = true;
    parent.add(o); return o;
  };
  // the frame faces +x as it comes; its opening takes the live score
  const frame = meshOf(frameSrc); frame.geo.rotateY(-Math.PI / 2);
  const k = 6.8, fz = -D - 5.4, fy = 5.15 - 0.45 * k;
  place(frame.geo, frame.material, scene, 0, fy, fz, k);
  const face = new T.Mesh(new T.PlaneGeometry(5.05, 2.2), new T.MeshBasicMaterial({map: boardTex, toneMapped: false}));
  face.position.set(0, 5.15, fz + 0.62); scene.add(face);

  // bleachers side by side behind the ads, without their awning; the crowd then stands on whatever step is under them
  const stand = meshOf(standSrc); stand.geo.rotateY(-Math.PI / 2);
  const flat = stand.geo.toNonIndexed(), pos = flat.attributes.position, keep = [];
  for (let t = 0; t < pos.count; t += 3) if ((pos.getY(t) + pos.getY(t + 1) + pos.getY(t + 2)) / 3 < 0.745) keep.push(t, t + 1, t + 2);
  const seats = new T.BufferGeometry();
  for (const [name, a] of Object.entries(flat.attributes)) {
    const out = new Float32Array(keep.length * a.itemSize);
    keep.forEach((v, i) => { for (let j = 0; j < a.itemSize; j++) out[i * a.itemSize + j] = a.array[v * a.itemSize + j]; });
    seats.setAttribute(name, new T.BufferAttribute(out, a.itemSize));
  }
  const n = 8, w = 38 / n, sc = w / 0.9, stands = new T.Group();
  for (let i = 0; i < n; i++) {
    const o = place(seats, stand.material, stands, -19 + w * (i + 0.5), 0, -D - 3.25, sc);
    o.scale.y = sc * 0.68;
  }
  scene.add(stands);
  stands.updateMatrixWorld(true);
  crowd = makeFans(T, settle(T, stands, crowdData), {haze: [0xb9d8dc, 0.06], lift: 0.02}); scene.add(crowd.mesh);

  const palm = meshOf(palmSrc);
  for (const [x, z, h, turn] of [[-L - 3.2, -D - 0.6, 6.6, 0.4], [L + 3.2, -D - 0.9, 7.2, 2.5], [-L - 6, D - 1, 5.6, 1.4], [L + 6, D - 2, 6, 3.6]])
    place(palm.geo, palm.material, shore, x, 0, z, h, turn);
  const parasol = meshOf(parasolSrc);
  for (const [x, z, turn] of [[-L - 5, -2.2, 0.6], [L + 5, -2.6, 2.4]]) place(parasol.geo, parasol.material, shore, x, -0.35, z, 3.5, turn);
  const cooler = meshOf(coolerSrc);
  place(cooler.geo, cooler.material, shore, -L - 1.4, 0, 3.6, 0.95, 1.2);
  const gull = meshOf(gullSrc);
  for (let i = 0; i < 3; i++) { const o = place(gull.geo, gull.material, scene, 0, 8, -15, 1.3); o.castShadow = false; gulls.push(useGull(T, o, { cx: 0, cy: 8.5 + i * 1.2, cz: -15 - i * 4, rx: 22 + i * 4, rz: 3 + i, speed: 0.12 + 0.03 * i, phase: i * 2.1, seed: 41 + i })); }
  // the night boardwalk: lamp posts whose own paint glows
  const lamp = meshOf(lampSrc), glow = lamp.material.clone();
  glow.emissive = new T.Color(0xffffff); glow.emissiveMap = glow.map; glow.emissiveIntensity = 1.1;
  for (const x of [-15, -7.5, 7.5, 15]) place(lamp.geo, glow, lamps, x, 0, -D - 6.3, 7.6, x * 0.1);
  // the city rooftop: two towers, repeated at different heights and depths
  const towers = [meshOf(towerA), meshOf(towerB)].map((t) => { t.geo.computeBoundingBox(); return t; });
  for (let i = 0; i < 16; i++) {
    const t = towers[i & 1], h = 9 + rnd() * 12;
    place(t.geo, t.material, city, -52 + i * 6.9, -1, -14 - rnd() * 20, h, rnd() < 0.5 ? 0 : Math.PI / 2);
  }
}

function drawBoard(m) {
  const s = m ? `${m.score[0]}|${m.score[1]}|${m.teams[0].id}|${m.teams[1].id}` : 'none';
  if (s === boardText) return;
  boardText = s;
  const g = boardTex.image.getContext('2d');
  g.fillStyle = '#2b1a2e'; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = '#ffcc33'; g.lineWidth = 10; g.strokeRect(5, 5, 502, 246);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (m) {
    g.font = '400 176px Chakra Petch,sans-serif';
    g.fillStyle = m.teams[0].top; g.fillText(m.score[0], 132, 112);
    g.fillStyle = m.teams[1].top === '#1f2a44' ? m.teams[1].trim : m.teams[1].top; g.fillText(m.score[1], 380, 112);
    g.fillStyle = '#fff6e0'; g.fillRect(232, 108, 48, 18);
    g.font = '400 42px Chakra Petch,sans-serif';
    g.fillText(m.teams[0].name, 132, 222, 228); g.fillText(m.teams[1].name, 380, 222, 228);
  }
  boardTex.needsUpdate = true;
}

// the ball's colour picture, baked once (see tools: the good front half of the original mirrored onto the back half, so no dark panel and no ragged colour border); the model's shape and fine seams are untouched
const BAKED_BALL = new URL('./models/ball-baked.webp', import.meta.url).href;
function bakedBallPicture(mt) {
  if (!mt.map) return;
  const old = mt.map;   // the baked picture replaces the model's own only once it is loaded (a texture with no picture must never reach the renderer)
  new T.TextureLoader().load(BAKED_BALL, (tex) => {
    tex.flipY = old.flipY; tex.colorSpace = old.colorSpace; tex.wrapS = old.wrapS; tex.wrapT = old.wrapT; tex.anisotropy = old.anisotropy;
    if (mt.emissiveMap === old) mt.emissiveMap = tex; mt.map = tex; mt.needsUpdate = true;
  });
}

function buildBall(src) {
  // the volleyball model, re-centred (its pivot is at the bottom) and sized to the ball the rules play with
  const model = src.scene, box3 = new T.Box3().setFromObject(model), size = box3.getSize(new T.Vector3());
  const k = BALL_R * 2.5 / Math.max(size.x, size.y, size.z);
  model.scale.multiplyScalar(k);
  model.position.sub(box3.getCenter(new T.Vector3()).multiplyScalar(k));
  model.traverse((o) => { if (o.isMesh) { o.castShadow = true; for (const mt of [].concat(o.material)) { bakedBallPicture(mt); if (mt.metalness !== undefined) { mt.metalness = 0; mt.roughness = 0.55; } if (mt.emissive) { mt.emissive.setScalar(0.42); mt.emissiveMap = mt.map || null; mt.needsUpdate = true; } } } });   // a beach volleyball in every light: no metal (it went black without a sky to reflect), and its own colours lit from inside
  ball = new T.Group();
  ball.add(model);
  // an ink line around it, so it reads against the crowd and the scoreboard
  const ink = new T.Mesh(new T.SphereGeometry(BALL_R * 1.25, 24, 16), new T.MeshBasicMaterial({color: 0x26160e, side: T.BackSide}));
  ink.scale.setScalar(1.075); /* half the black ring it had: on a phone it made the ball look dark from afar */ ball.add(ink);
  ballGlow = new T.Mesh(new T.SphereGeometry(BALL_R * 2.1, 16, 12), new T.MeshBasicMaterial({color: 0xffcc33, transparent: true, opacity: 0.35, depthWrite: false}));
  ball.add(ballGlow);
  ballShadow = new T.Mesh(new T.CircleGeometry(0.34, 20), new T.MeshBasicMaterial({color: 0x5a3810, transparent: true, opacity: 0.4, depthWrite: false}));
  ballShadow.rotation.x = -Math.PI / 2;
  marker = new T.Mesh(new T.RingGeometry(0.62, 0.82, 4, 1, Math.PI / 4), new T.MeshBasicMaterial({color: 0xe94f4f, transparent: true, depthWrite: false}));
  marker.rotation.x = -Math.PI / 2;
  scene.add(ball, ballShadow, marker);
}

export async function init(canvas, onProgress = () => {}, skip = []) {   // skip: models another game on this beach never shows (beachkeeper); empty here
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  let loaded = 0; const total = 13 + KIDS.length;   // the models asked for below
  const get = async (n) => {
    if (skip.includes(n)) return {scene: new T.Group().add(new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial())), animations: []};
    // three tries each: one dropped request must not stop the game from starting
    for (let t = 1; ; t++) {
      try { const r = await loader.loadAsync(new URL(`./models/${n}.glb`, import.meta.url).href); onProgress(++loaded / total); return r; } catch (e) {
        if (t === 3) throw new Error(n + '.glb: ' + e.message);
        await new Promise((r) => setTimeout(r, 400 * t));
      }
    }
  };
  let ballSrc, netSrc, props;
  [ballSrc, netSrc, ...props] = await Promise.all(['volleyball', 'net-and-posts', 'scoreboard-frame', 'bleachers', 'palm-tree', 'parasol', 'cooler', 'seagull', 'boardwalk-lamp-post', 'rooftop-skyscraper-a', 'rooftop-skyscraper-b', ...KIDS].map(get));
  models = props.splice(9);
  renderer = new T.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(34, 1, 0.5, 400);
  hemi = new T.HemisphereLight(0xfff3d6, 0xe8b978, 1.55);
  scene.add(hemi);
  const sun = sunLight = new T.DirectionalLight(0xfff0c8, 2.3);
  sun.position.set(7, 15, 10);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, {left: -15, right: 15, top: 12, bottom: -12, near: 2, far: 45});
  scene.add(sun);
  buildBeach(); buildNet(netSrc); buildCrowd(); buildProps(...props); buildBall(ballSrc); setVenue(0);
  // the effects come in behind the title: a match is playable before they arrive
  loadFx(T, scene, ['fire', 'impact']).then((f) => { fx = f; }, (e) => console.warn('Saltwater Slam: the effects did not load', e));
}

// the live pieces of the beach, for a game that stands in the same place with its own camera and rules (beachkeeper/view.js); nothing here uses it
export const parts = () => ({renderer, scene, camera, sun: sunLight, hemi, net: netParts, water, waterData, crowd, gulls, shore, boardTex, sandMat, models, ball, ballShadow, marker});

// one baked effect (vfx/lib) at a place on the court
export function effect(name, x, y, z, scale) {
  if (!fx) return;
  fx.play(name, {position: new T.Vector3(x, y, z), scale});
  fxFired[name] = (fxFired[name] || 0) + 1;
}
export function ballSides() {   // the ball from its six sides in one strip, on a plain background (for the test and the stills)
  if (!ball) return null;
  const S = 256, R = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); R.setSize(S * 6, S, false); R.setClearColor(0xff00ff, 1); R.setScissorTest(true);
  const sc = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 0.1, 100), model = ball.children[0].clone(true); sc.add(model, new T.HemisphereLight(0xffffff, 0x8899aa, 1.5)); const dl = new T.DirectionalLight(0xffffff, 1.6); dl.position.set(3, 5, 4); sc.add(dl);
  const d = BALL_R * 6; [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach((v, i) => { cam.position.set(v[0] * d, v[1] * d, v[2] * d); cam.up.set(0, v[1] ? 0 : 1, v[1] ? 1 : 0); cam.lookAt(0, 0, 0); R.setViewport(i * S, 0, S, S); R.setScissor(i * S, 0, S, S); R.render(sc, cam); });
  const url = R.domElement.toDataURL('image/png'); R.dispose(); return {url, S};
}
export function ballFacing() { const up = new T.Vector3(0, 1, 0).applyQuaternion(ball.quaternion), toCam = camera.position.clone().sub(ball.position).normalize(); return up.dot(toCam); }
export function ballLook() { let r = null; ball && ball.traverse((o) => { if (o.isMesh && !r && o.material && o.material.emissive && o.material.map !== undefined && o.material !== undefined && o.material.type !== 'MeshBasicMaterial') r = {metal: o.material.metalness, emissive: o.material.emissive.r, rough: o.material.roughness, hasMap: !!o.material.map, ink: ball.children.find((c) => c.material && c.material.side === T.BackSide).scale.x}; }); return r; }
export function fxProbe() { return {loaded: !!fx, fired: {...fxFired}}; }

export function resize(w, h, dpr, up) {
  W = w; H = h; portrait = up;
  renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
  camera.aspect = w / h;
  fitCamera();
}
let punchK = 0;
let pushK = 0, pushWant = 0, pushHold = 0, punchS = 0;
/* the camera dives in for a big moment (the super slam), holds half a second and settles back; it eases in, it never jumps */
export function push(k, hold = 0.55) { pushWant = Math.max(pushWant, k); pushHold = hold; }
export function lensInfo() { return {fov: camera.fov, zoom: camera.zoom}; }
export function punch(k) { punchK = Math.min(1.2, Math.max(punchK, k)); }
// the lens for this frame: the base fit, opened up for the start-of-match shot and for keeping your kid in view
let lensKey = '';
function lens() {
  const k = introFov * introFov * (3 - 2 * introFov), key = [W, H, wide, k.toFixed(3), zoom.toFixed(3)].join();
  if (key === lensKey) return;
  lensKey = key;
  fitCamera();
  const tan = Math.tan(camera.fov * Math.PI / 360);
  camera.fov = 2 * Math.atan(tan * (1 + 0.85 * k) * zoom) * 180 / Math.PI;
  camera.updateProjectionMatrix();
}
// whatever the ball is doing, the kid you control stays on screen: the lens opens as far as that needs, and closes again slowly
function keepKidInFrame(m, dt) {
  const me = m && m.phase !== 'over' && m.players[m.me || 0];
  if (!me || me.human === null) { if (zoom !== 1) { zoom = Math.max(1, zoom * Math.exp(-0.15 * dt)); lens(); } return; }
  const worst = () => Math.max(...[[me.x - 0.6, me.y], [me.x + 0.6, me.y], [me.x, me.y + 2.4]].map(([x, y]) => {
    v3.set(x, y, me.z).project(camera);
    return Math.max(Math.abs(v3.x) / 0.93, Math.abs(v3.y) / 0.97);
  }));
  // the lens only opens as far as 1.25 (players never under 80% of their size) and moves at most 15% a second, so it never breathes
  const need = worst(), want = Math.min(1.25, Math.max(1, zoom * need)), step = zoom * 0.15 * dt;
  zoom += Math.max(-step, Math.min(step, want - zoom));
  lens();
}
function fitCamera() {
  // a close camera that scrolls with the ball; two people against each other need the whole court
  const half = wide ? (portrait ? 8.5 : 12.6) : (portrait ? 4.7 : 7.2), dist = 24;
  let tan = half / dist / camera.aspect;
  if (!portrait) tan = Math.max(tan, 3.95 / dist);
  camera.fov = 2 * Math.atan(tan) * 180 / Math.PI;
  camera.updateProjectionMatrix();
}

// a picture of a team's two kids in its colours, for the menus: drawn once by a small renderer of its own
const pairs = new Map();
let booth = null;
export function teamPicture(team) {
  if (pairs.has(team.id)) return pairs.get(team.id);
  if (!booth) {
    const r = new T.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: true});
    r.setSize(420, 300, false);
    r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.08;
    const s = new T.Scene(), c = new T.PerspectiveCamera(27, 420 / 300, 0.5, 30);
    s.add(new T.HemisphereLight(0xfff3d6, 0xe8b978, 1.55));
    const l = new T.DirectionalLight(0xfff0c8, 2.3); l.position.set(3, 6, 6); s.add(l);
    c.position.set(0, 1.55, 5.9); c.lookAt(0, 1.2, 0);
    booth = {r, s, c};
  }
  const kids = [0, 1].map((slot) => {
    const body = cloneSkinned(models[ROSTER[team.id][slot]].scene);
    body.traverse((o) => { if (o.isMesh) { o.material = teamMaterial(o.material, team); o.frustumCulled = false; } });
    const g = new T.Group();
    g.add(body); g.scale.setScalar(2.3 / 1.9); g.position.x = slot ? 0.95 : -0.95; g.rotation.y = slot ? -0.35 : 0.35;
    booth.s.add(g);
    const bones = {};
    body.traverse((o) => { if (o.isBone) bones[o.name] = o; });
    const rig = {bones, tilt: g};
    g.updateWorldMatrix(true, true);
    arm(rig, 'Left', [0.55, -0.83, 0.1], [0.35, -0.8, 0.5]); arm(rig, 'Right', [0.55, -0.83, 0.1], [0.35, -0.8, 0.5]);
    return g;
  });
  booth.r.render(booth.s, booth.c);
  const out = document.createElement('canvas'); out.width = 420; out.height = 300;
  out.getContext('2d').drawImage(booth.r.domElement, 0, 0);
  for (const g of kids) { booth.s.remove(g); g.traverse((o) => { if (o.isMesh) o.material.dispose(); }); }
  pairs.set(team.id, out);
  return out;
}

const v3 = new T.Vector3();
export function project(x, y, z) {
  v3.set(x, y, z).project(camera);
  return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H];
}

let camX = 0, low = 0, zoom = 1, introKey = null, introT = 9, introFov = 0;
const dummy = new T.Object3D();
export function render(m, t, dt, cheer, shake, versus, plainBoard) {
  if (versus !== wide) { wide = versus; fitCamera(); }
  // an upright phone opens each match on the whole court, so you see who you are playing, then closes in
  if (m && m !== introKey) { introKey = m; introT = portrait && m.players[0].human !== null ? 0 : 9; }
  introT += m && m.hold ? 0 : dt;   // the opening shot waits while a card is up
  const open = m && m.phase !== 'over' ? 1 - Math.min(1, Math.max(0, (introT - 1.5) / 0.9)) : 0;
  const k = open * open * (3 - 2 * open);
  introFov = k;
  lens();
  // the lens opens a little for a high lob so the ball stays in the picture, and closes again for low play
  if (punchK > 0.001 || pushK > 0.001 || pushWant > 0.001 || punchS > 0.001 || camera.zoom !== 1) {   // camera punch: a quick push-in that settles back; push: a bigger dive for the super slam
    punchK = Math.max(0, punchK - dt * 2.2);
    if (pushHold > 0) pushHold -= dt; else pushWant = Math.max(0, pushWant - dt * 1.1);
    pushK += (pushWant - pushK) * (1 - Math.exp(-7 * dt)); punchS += (punchK - punchS) * (1 - Math.exp(-14 * dt));
    camera.zoom = (1 + 0.025 * punchS * punchS) * (1 + 0.38 * pushK * pushK * (3 - 2 * pushK)); camera.updateProjectionMatrix();
  }
  setVenue(m && m.venue || 0);
  let want = 0;
  if (m && !wide) {
    const me = m.players[m.me || 0], lim = portrait ? 9 : 8.5;
    want = m.ball.x * (me.human !== null ? 0.15 : 0.8) + (me.human !== null ? me.x * 0.85 : 0);   // your kid first: it is never cut off; the ball is shown by an edge arrow when it is outside
    if (portrait && m.phase === 'serve') want *= 0.6;   // upright: while somebody serves, the court sits in the middle of the picture, not in its right half
    want = Math.max(-lim, Math.min(lim, want));
    // while your toss is up, pull back toward the net so the ring where the serve will land is on screen
    const sv = m.players[m.server];
    if (!portrait && m.phase === 'serve' && m.ball.tossed && sv.human !== null) want = sv.team ? 0.9 : -0.9;
  }
  want *= 1 - k;
  camX += (want - camX) * (1 - Math.exp(-(k > 0.99 ? 40 : 12) * dt));
  const up = portrait ? 1 : 0;
  const [jx, jy] = camShake(shake * 0.175, 0.1);
  // while a super slam is in the air the camera drops low and leans in
  low += ((m && m.ball.sup && m.phase === 'rally' ? 1 : 0) - low) * (1 - Math.exp(-7 * dt));
  // landscape (12-22 grader: the players were small, the stands took the top half): nearer, lower, aimed at the court
  const ld = 1 - up;
  camera.position.set(camX * 0.8 - 2.6 * (1 - 0.25 * ld) + jx, 8.2 - ld * 1.5 + up * 9.3 - low * (3.6 + up * 4) + jy, 22.6 - ld * 3.4 - up * 2.4 - low * 2.6);
  camera.lookAt(camX + 0.15 + jx, 2.7 - ld * 1.0 - up * 1.5 + low * 0.3 + jy + (m && !wide ? 0.4 : 0), 0);
  for (const q of netParts) q.visible = !(m && m.phase === 'over');
  if (m && m.phase === 'over') {
    camera.position.set(0, 3.1, portrait ? 16 : 16.5);
    camera.lookAt(0, portrait ? 0.9 : 1.75, 4);
  }
  camera.updateMatrixWorld();
  keepKidInFrame(m, dt);
  if (fx) fx.update(dt, camera);

  waterData.forEach((q, i) => {
    dummy.position.set(q.x, -0.75 + Math.sin(t * 1.5 + q.k + q.z * 0.3) * 0.2, q.z);
    dummy.scale.set(2.2, 1.4, 2.2); dummy.updateMatrix();
    water.setMatrixAt(i, dummy.matrix);
  });
  water.instanceMatrix.needsUpdate = true;
  crowd.tick(t, dt, Math.min(1, cheer), ball && m ? ball.position : null);
  dummy.rotation.set(0, 0, 0);
  clouds.forEach((c, i) => { c.position.x = ((t * (0.7 + i * 0.2) + i * 28) % 140) - 70; });
  gulls.forEach((g) => { const dt = g.lastT === undefined ? 1 / 60 : Math.max(1 / 240, t - g.lastT); g.lastT = t; g.update(t, dt); });   // kit/gull.js: figure eight, beak on the velocity, banking, wings flap in the vertex shader
  drawBoard(plainBoard ? null : m);

  if (m && rigKey !== m) {
    for (const r of rigs) { scene.remove(r.root, r.shadow); r.body.traverse((o) => { if (o.isMesh) o.material.dispose(); }); }
    rigs = m.players.map((q) => buildRig(q, m.teams[q.team], m));
    rigKey = m;
  }
  for (const r of rigs) r.root.visible = r.shadow.visible = !!m;
  ball.visible = ballShadow.visible = !!m;
  marker.visible = false;
  if (m) {
    m.players.forEach((q, i) => {
      poseRig(rigs[i], q, m, t, dt);
      if (m.phase === 'over') rigs[i].root.visible = rigs[i].shadow.visible = true;
    });
    if (m.phase === 'over') ball.visible = ballShadow.visible = false;
    if (m.ball.held) {
      const r = rigs[m.server], hand = (side) => { const h = r.bones[B(side + 'Hand')]; h.updateWorldMatrix(true, false); return h.getWorldPosition(new T.Vector3()); };
      const fwd = new T.Vector3(Math.sin(r.yaw), 0, Math.cos(r.yaw));
      heldAt = hand('Left').add(hand('Right')).multiplyScalar(0.5).addScaledVector(fwd, BALL_R * 0.9);
    } else heldAt = null;
    const b = m.ball;
    if (heldAt) ball.position.copy(heldAt); else ball.position.set(b.x, b.y, b.z);
    if (!b.held) { ball.rotation.z += b.spin * dt * 0.5; ball.rotation.x += dt * 2; }
    else ball.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), camera.position.clone().sub(ball.position).normalize());   /* in the server's hand the stripes side (yellow, blue, white) faces the camera */
    ballGlow.visible = b.perfect || b.sup;
    ballGlow.material.color.set(b.sup ? 0xff6a10 : 0xffcc33);
    ballGlow.material.opacity = 0.28 + 0.2 * Math.sin(t * 12);
    ballShadow.position.set(ball.position.x, 0.025, ball.position.z);
    const k = 1 + b.y * 0.05; ballShadow.scale.set(k, k, 1);
    ballShadow.material.opacity = Math.max(0.15, 0.45 - b.y * 0.03);
    const w = !b.held && !b.tossed && m.phase === 'rally' && whenAt(b, BALL_R);
    if (w) {
      marker.visible = true;
      marker.position.set(w.x, 0.05, w.z);
      const s = 1 + 0.14 * Math.sin(t * 9); marker.scale.set(s, s, 1);
      const inside = Math.abs(w.x) <= L + BALL_R && Math.abs(w.z) <= D + BALL_R;
      marker.material.color.set(!inside ? 0xfffae8 : w.x < 0 ? 0xe94f4f : 0x2f7fd0);
      marker.material.opacity = inside ? 0.95 : 0.5;
    }
  }
  renderer.render(scene, camera);
}
