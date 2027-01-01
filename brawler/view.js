// Suds & Thunder: the drawing. Fighters are chunky toy puppets built in code, cel-shaded with an ink outline; the town is built the same way.
import {foesOf, GRAV, lieTime, ringOf, KINDS, MOVES, moveOf, moveFor, wearStage, AREAS, DEPTH, OBJECT_KINDS, GOODS, maxHp, doorsOf, doorList, doorShut, DOOR_IN, DOOR_DARK} from './core.js';
import {FoeLight} from './foelight.js';
import {standStep, blowStart, blowClock} from './stands.js';
import {shake as camShake, damp} from '../camkit/camkit.js';
import {LOOKS, STUFFING, BLOW_HEIGHT, blowSize, knock, voxelsFor, objectVoxels, exposed} from './voxel.js';
import {Debris} from './debris.js';
import {Cloth} from './cloth.js';
import {CoreFall} from './corefall.js';
import {standClip, fallClip, fallTime, RATE, RISE_LEAD, RISE_FROM, RISE_SPEED} from './react.js';
const REC_FALL = new URLSearchParams(location.search).get('falls') !== '0';   // made falls and get-ups (anim/clips/falls.json); ?falls=0: the rag doll, for before/after stills
const BIG = new URLSearchParams(location.search).get('big') !== '0';   // the big gestures: throw, slam, victory; ?big=0: as before
const REC = new URLSearchParams(location.search).get('react') !== '0';   // the recorded reactions and falls; ?react=0: the old bent bones and rag doll, for before/after stills
import {drawFacing, snapFacing, turnThrough} from '../core/facing/draw.js';
import {measuredYaw, FacingGuard} from '../core/facing/face.js';
import {Ragdoll, LIMB_STICKS} from './ragdoll.js';
import {hitPlan, hitPose, flinchPlan} from './hitreact.js';
import {loadClips, clipUrl, Actor, makeSkeleton, createImpact, bendBone} from '../anim/anim.js';
import {Machine} from '../anim/state.js';
import {wantStyle, styleReady, graphFor, styleStep} from './style.js';   // each foe walks and stands in his own way; ?style=0: all alike
const GRAPH = await (await fetch(new URL('../anim/graphs/fighter.json', import.meta.url))).json();
{ const B = GRAPH.states; if (B.loco) B.loco.blend = 0.3; if (B.idle) B.idle.blend = 0.3; if (GRAPH.idle) GRAPH.idle.blend = 0.3; }   // guard <-> walk blends over 0.3 s (it turned the body ~60 degrees in 50 ms); changed in memory, the shared graph file is untouched
import {loadFx} from '../vfx/lib/fx.js';
export const VP = {w: window.innerWidth, h: window.innerHeight};   // reading innerWidth/innerHeight inside a frame forces a layout; the size is kept here and updated on resize
for (const ev of ['resize', 'orientationchange']) addEventListener(ev, () => { VP.w = window.innerWidth; VP.h = window.innerHeight; });
import {coinSprites} from '../void-titan/coinsprite.js';   // RJ 12-17: the same spinning pixel coin as the Boss Ripper fight
const T = window.THREE;

const ramp = (() => {
  const t = new T.DataTexture(new Uint8Array([105, 105, 105, 175, 175, 175, 255, 255, 255]), 3, 1, T.RGBFormat);
  t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t;
})();
const INK = new T.MeshBasicMaterial({color: 0x14101c, side: T.BackSide}); INK.userData.keep = true;
const mats = new Map();
function toon(color) {
  if (!mats.has(color)) { const m = new T.MeshToonMaterial({color, gradientMap: ramp}); m.userData.keep = true; mats.set(color, m); }
  return mats.get(color);
}
const geos = new Map();
const KEEP = (o) => { if (o) (o.userData ||= {}).keep = true; return o; };   // shared and cached things (paintings, toon colours, the ink, models that are cloned): never freed, so the next street does not upload them again
const keepTex = (t) => KEEP(t);
const keepScene = (sc) => { sc.traverse((o) => { if (o.geometry) KEEP(o.geometry); for (const m of [].concat(o.material || [])) { KEEP(m); for (const k of ['map', 'normalMap', 'emissiveMap']) if (m[k]) KEEP(m[k]); } }); return sc; };
function disposeGroup(grp) {
  const shared = new Set(geos.values()), seen = new Set();
  grp.traverse((o) => { if (o.geometry && !shared.has(o.geometry) && !o.geometry.userData?.keep) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { if (!m || seen.has(m) || m.userData?.keep) continue; seen.add(m); for (const k of ['map', 'alphaMap', 'emissiveMap', 'normalMap', 'roughnessMap', 'aoMap']) if (m[k] && !m[k].userData?.keep) m[k].dispose(); m.dispose(); } });
}
function geo(key, make) { if (!geos.has(key)) geos.set(key, make()); return geos.get(key); }
const ball = () => geo('ball', () => new T.SphereGeometry(1, 20, 14));
const box = () => geo('box', () => new T.BoxGeometry(1, 1, 1));
const tube = () => geo('tube', () => new T.CylinderGeometry(1, 1, 1, 16));
const cone = () => geo('cone', () => new T.ConeGeometry(1, 1, 14));

// one inked part: sx sy sz are its half-sizes (ball) or full sizes (box)
function part(parent, g, color, [sx, sy, sz], [x, y, z] = [0, 0, 0], ink = 0.028, material = null) {
  const m = new T.Mesh(g, material || toon(color));
  m.scale.set(sx, sy, sz); m.position.set(x, y, z);
  if (ink) {
    const o = new T.Mesh(g, INK), full = g === box() ? 1 : g === ball() ? 0.5 : 0.5;
    o.scale.set(1 + ink / (sx * full), 1 + ink / (sy * (g === ball() ? 0.5 : full)), 1 + ink / (sz * full));
    m.add(o);
  }
  parent.add(m); return m;
}
function joint(parent, x, y, z) { const j = new T.Group(); j.position.set(x, y, z); parent.add(j); return j; }

const cube = () => geo('cube', () => new T.BoxGeometry(1, 1, 1));
const tmpM = new T.Matrix4(), tmpC = new T.Color();
function paint(mesh, vox, skin, shown) {
  let n = 0;
  for (const i of shown) {
    tmpM.makeScale(vox.size, vox.size, vox.size).setPosition(vox.pos[i * 3], vox.pos[i * 3 + 1], vox.pos[i * 3 + 2]);
    mesh.setMatrixAt(n, tmpM);
    mesh.setColorAt(n, tmpC.setHex(vox.colors[i]).convertSRGBToLinear());
    n++;
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

// Who plays whom: rigged characters from Meshy (void-titan/heroes/, the ones this site already owns).
export const CAST = {kai: 'zen', coach: null, mags: 'kage', dez: 'storm', pigeon: 'echo', baker: 'rage', karate: 'volt', presser: 'shade', bigcoo: 'rivet', crumb: 'brew', auditor: 'zen', starch: 'tempo', wren: 'echo', nana: 'echo'};
// the fighters made for this game so far; everyone else is still played by a stand-in from void-titan/heroes/
const OWN = {wren: 'models/wren.glb', nana: 'models/nana-bea.glb', mags: 'models/mags.glb', dez: 'models/dez.glb', coach: 'models/coach.glb', pigeon: 'models/dock-rat.glb', baker: 'models/butcher.glb', karate: 'models/suit.glb', starch: 'models/stark.glb', presser: 'models/enforcer.glb', bigcoo: 'models/big-cole.glb', crumb: 'models/mother-iron.glb', auditor: 'models/auditor.glb'};
const BUILD = {bigcoo: 0.75};   // Big Cole is short in the leg, and fighters are scaled by the leg: without this he towers
const lookOf = (l) => l === 'auditor' ? 'kai' : l;   // Kai used to share the Auditor's body, and old saves still say so
export async function loadCast(onProgress) {
  const L = new T.GLTFLoader();
  L.setMeshoptDecoder(window.MeshoptDecoder);
  const out = {}, kinds = Object.keys(CAST), loose = loadProps();
  let done = 0;
  await Promise.all(kinds.map(async (kind) => {
    const g = await L.loadAsync(new URL(OWN[kind] || `../void-titan/heroes/${CAST[kind]}.meshy.glb`, import.meta.url).href);
    out[kind] = g.scene;
    onProgress(++done, kinds.length);
  }));
  await loose;
  return out;
}

// The fighters the player sees close up: once the game is running, a full-quality body (80k triangles, 2048 px textures) replaces
// the light one, a fighter at a time. Phones keep the light ones, and the street never waits for these.
export async function upgradeCast(view) {
  const L = new T.GLTFLoader();
  L.setMeshoptDecoder(window.MeshoptDecoder);
  for (const kind of Object.keys(OWN)) {
    try {
      const g = await L.loadAsync(new URL(OWN[kind].replace('models/', 'models/hq/'), import.meta.url).href);
      view.cast[kind] = g.scene;
      for (const [id, p] of [...view.puppets]) if (p.kind === kind) { dropPuppet(view.scene, p); view.puppets.delete(id); } { const w = view.warmed?.get(kind); if (w) { view.foeLight?.drop(w); dropPuppet(view.scene, w); view.warmed.delete(kind); } }   // they are built again, from the new body, on the next frame
    } catch (e) { console.warn('Suds & Thunder: the full-quality ' + kind + ' did not load; keeping the light one', e); }
  }
}

// the fighter again, upside down under the pavement: the same skeleton, flipped about the ground in the shader
function reflect(model) {
  const out = [], skins = [];
  model.traverse((o) => { if (o.isSkinnedMesh) skins.push(o); });
  for (const o of skins) {
    const mat = new T.MeshBasicMaterial({map: o.material.map || null, color: 0x9a86a8, transparent: true, opacity: 0.3, depthWrite: false, side: T.DoubleSide, skinning: true});
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `vec4 wp = modelMatrix * vec4(transformed, 1.0);
        wp.x += sin(wp.y * 26.0) * 0.012;
        wp.y = -wp.y * 0.82;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;`);
    };
    const r = new T.SkinnedMesh(o.geometry, mat);
    r.position.copy(o.position); r.quaternion.copy(o.quaternion); r.scale.copy(o.scale);
    o.parent.add(r);
    r.bind(o.skeleton, o.bindMatrix);
    r.frustumCulled = false;
    out.push(r);
  }
  return out;
}

function buildPuppet(kind, cast, clips) {
  const root = new T.Group(), model = T.SkeletonUtils.clone(cast[kind]), turn = new T.Group(), gangU = {value: new T.Vector4(1, 1, 1, 1)}, gangG = {value: new T.Vector4(0, 0, 0, 1)}, backU = {colour: {value: new T.Vector4(0, 0, 0, 0)}, dir: {value: new T.Vector3(0, 1, 0)}, look: {value: new T.Vector2(1, 0)}};
  turn.rotation.y = OWN[kind] ? 0 : Math.PI / 2;   // the game's fighters face +X: the Tripo models already do, the older ones face +Z
  turn.add(model); root.add(turn);
  const mats = [];
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false; o.castShadow = true;
    o.material = o.material.clone(); mats.push(o.material);   // its own, so a hit can flash it alone
    const m = o.material, gu = gangU, gg = gangG; m.onBeforeCompile = (sh) => {   // grey cloth takes the gang colour (skin and anything with colour stays); in the zone a cyan edge
      sh.uniforms.uGang = gu; sh.uniforms.uGlow = gg; sh.uniforms.uRimK = RIMK; sh.uniforms.uNew = NEWLOOK; sh.uniforms.uBack = backU.colour; sh.uniforms.uBackDir = backU.dir; sh.uniforms.uLook = backU.look;
      sh.fragmentShader = 'uniform vec4 uGang; uniform vec4 uGlow; uniform float uRimK; uniform float uNew; uniform vec4 uBack; uniform vec3 uBackDir; uniform vec2 uLook;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', '#include <map_fragment>\n{ float mx = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), mn = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)); float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); float gr = (1.0 - smoothstep(0.05, 0.12, mx - mn)) * (1.0 - smoothstep(0.78, 0.95, lum)); ' + (kind === 'pigeon' ? 'gr = max(gr, smoothstep(0.0, 0.04, diffuseColor.g - diffuseColor.r) * (1.0 - smoothstep(0.55, 0.8, mx)));' : '') + 'float nw = step(1.01, uGlow.w); vec3 mulv = diffuseColor.rgb * uGang.xyz; vec3 dyed = uGang.xyz * clamp(lum * 1.7 + 0.1, 0.0, 1.0); diffuseColor.rgb = mix(diffuseColor.rgb, mix(mulv, dyed, nw), gr);   /* only the butcher has the new dye; the others keep the multiply */ diffuseColor.rgb *= uGlow.w; { float dl = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb = mix(vec3(dl), diffuseColor.rgb, 1.0 + (uGlow.w - 1.0) * 0.6); }   /* a dye, not a multiply: the cloth\'s light and dark (folds, highlights) stay */ diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.0 + 0.3 * uNew)); }')
        .replace('#include <dithering_fragment>', '{ gl_FragColor.rgb *= uLook.x;   /* a beaten man is darker than the ones who still stand */ vec3 nn = normalize(vNormal); float rm = pow(1.0 - clamp(dot(nn, normalize(vViewPosition)), 0.0, 1.0), mix(4.5, 6.0, uNew)); gl_FragColor.rgb += uGlow.xyz * rm;   /* the gang colour only in the edge light */ gl_FragColor.rgb += vec3(0.1, 0.85, 1.0) * rm * (uRimK * 1.4 + uNew * 0.4) * uGang.w;   /* a narrow cool rim */  gl_FragColor.rgb += uNew * diffuseColor.rgb * pow(max(dot(nn, normalize(vec3(0.75, 0.25, 0.6))), 0.0), 2.4) * vec3(0.95, 0.25, 0.8) * 0.6; /* the pink-violet of the neon side */ if (uBack.w > 0.0) { float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 1.8); float hi = -vViewPosition.y - uBackDir.z; gl_FragColor.rgb += uBack.rgb * uBack.w * fr * smoothstep(0.05, 0.95, dot(normal.xy, uBackDir.xy)) * mix(0.1, 0.8, smoothstep(0.1, 1.1, hi)); } /* the back light of a foe (foelight.js) on his folds */ if (uLook.y > 0.0) gl_FragColor.rgb += vec3(1.0, 0.85, 0.68) * uLook.y * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 1.6);   /* a hit lights his edge, not the whole body */ }\n#include <dithering_fragment>');
    };
    m.customProgramCacheKey = () => 'fighter-' + (kind === 'pigeon' ? 'hood' : 'std');   // one program per kind (the hood rule is compiled into the pigeon's shader only)
  });
  const actor = new Actor(T, root, clips, {turn: false});   // no second smoothing: core/facing/draw.js owns the turn
  if (kind === 'mags') actor.armOut = 0.26;   // RJ 12-18: her arms went through her chest and bib
  const p = {root, actor, mats, kind, mirror: reflect(model), scale: 0.84 / actor.size * (BUILD[kind] || 1), holding: null, held: null, was: null, clip: null, stateT: 0, gangU, gangG, backU};
  p.mirror.forEach((m) => mats.push(m.material));
  const sh = new T.Mesh(geo('shadow', () => new T.CircleGeometry(0.55, 24)), new T.MeshBasicMaterial({color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false}));
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02; sh.scale.setScalar(1 / p.scale); root.add(sh); p.shadow = sh;
  return p;
}
// what you bought shows on the body at once (bone-local units: the fighter is about 2 units tall): knuckles on both fists, boots, shoulder pads for the jacket, a rubber chicken or a foam finger in the right hand
// worn gear: the same Blender models as the shelf, hung on the hero's bones (knuckles on both fists, a boot on each foot, a leather jacket shell, the duck on the shoulder, the foam hand in the right fist)
function gearModel(file, size, fix) {   // size: the longest side in metres; fix: {rx, ry, rz, x, y, z} in the bone's own axes
  const h = new T.Group();
  const src = goodCache[file] || (goodCache[file] = new T.GLTFLoader().setMeshoptDecoder(window.MeshoptDecoder).loadAsync(new URL(`models/shop/${file}.glb`, import.meta.url).href).then((gl) => keepScene(gl.scene)));
  src.then((sc) => {
    const o = sc.clone(true), bb = new T.Box3().setFromObject(o), sz = bb.getSize(new T.Vector3()), k = size / Math.max(sz.x, sz.y, sz.z, 0.05);
    o.scale.setScalar(k); const b2 = new T.Box3().setFromObject(o); o.position.set(-(b2.min.x + b2.max.x) / 2, -b2.min.y, -(b2.min.z + b2.max.z) / 2);
    o.traverse((m) => { if (m.isMesh) { m.frustumCulled = false; m.castShadow = true; } });
    const w = new T.Group(); w.add(o); w.rotation.set(fix.rx || 0, fix.ry || 0, fix.rz || 0); w.position.set(fix.x || 0, fix.y || 0, fix.z || 0); h.add(w);
  }).catch(() => {});
  return h;
}
const _rq = new T.Quaternion(), _rz = new T.Vector3(0, 0, 1);
const _kq = new T.Quaternion(), _bv = new T.Vector3();
function syncGear(p, f) {
  const key = (f.gear || []).join(','); if (p.gearKey === key) return; p.gearKey = key;
  for (const o of p.gearObjs || []) o.parent?.remove(o); p.gearObjs = [];
  const B = p.actor.bones, rs = p.root.scale.x || 1, on = (bone, obj) => { if (!B[bone]) return; obj.scale.setScalar(1 / rs); B[bone].add(obj); p.gearObjs.push(obj); };   // sizes are in metres; the bones live in the body's scaled space
  for (const gname of f.gear || []) {
    if (gname === 'knuckles') for (const hand of ['LeftHand', 'RightHand']) on(hand, gearModel('knuckles', 0.19, {rx: -Math.PI / 2, y: 0.075, z: 0.0}));
    if (gname === 'boots') for (const ft of ['LeftFoot', 'RightFoot']) on(ft, gearModel('boot1', 0.3, {ry: -Math.PI / 2, y: -0.07, z: 0.03}));
    if (gname === 'jacket') { const sp = 'Spine2' in B ? 'Spine2' : 'Spine'; on(sp, gearModel('jacket', 0.62, {y: -0.18, z: 0.0, ry: 0}));
      const lea = new T.MeshStandardMaterial({color: 0x17100a, roughness: 0.8}); const collar = new T.Mesh(new T.TorusGeometry(0.1, 0.035, 8, 16), lea); collar.rotation.x = Math.PI / 2; collar.position.set(0, 0.13 / rs, -0.01 / rs); collar.scale.setScalar(1 / rs); B[sp]?.add(collar); p.gearObjs.push(collar);
      for (const sx of [-1, 1]) { const sh = new T.Mesh(new T.SphereGeometry(0.08, 10, 8), lea); sh.position.set(sx * 0.15 / rs, 0.09 / rs, 0); sh.scale.set(1 / rs, 0.7 / rs, 1 / rs); B[sp]?.add(sh); p.gearObjs.push(sh); } }
    if (gname === 'chicken') on('RightShoulder' in B ? 'RightShoulder' : 'Spine2' in B ? 'Spine2' : 'Spine', gearModel('duck', 0.22, {x: 0.08, y: 0.04, z: 0.0}));
    if (gname === 'foam') { const fo = gearModel('foam', 0.3, {y: 0.0}); fo.userData.keepUp = true; on('LeftHand', fo); }   // held up like a stadium finger: its world orientation is kept upright, front to the camera
  }
}
function dropPuppet(scene, p) {
  scene.remove(p.root); if (p.up) scene.remove(p.up.g);
  p.mats.forEach((m) => m.dispose()); p.shadow.material.dispose();
}

const lerp = (a, b, k) => a + (b - a) * k;

// What each state and each move of the rules looks like: a motion-capture clip from anim/.
const STRIKES = {hook: 'hook_left', body: 'body_cross', front: 'kick_front', jab: 'jab', cross: 'cross', upper: 'uppercut_right', kick: 'kick_roundhouse', turnkick: 'kick_roundhouse', heavykick: 'kick_head', burst: 'hook_right', breaker: 'uppercut_left', jumpkick: 'kick_push', headbutt: 'body_cross',
  swing: 'overhand', toss: 'overhand', hurl: BIG ? 'throw_overhead' : 'overhand', spin: 'hook_right', cling: 'cross', slam: BIG ? 'smash_overhead' : 'overhand', charge: 'advance'};
// seconds each strike capture stands still before the body moves (cliplead.py)
const LEAD = {jab: 0.2, cross: 0.067, hook_left: 0.15, hook_right: 0.067, uppercut_right: 0.067, uppercut_left: 0.117, body_cross: 0.133, kick_front: 0.083, kick_roundhouse: 0.067, kick_left: 0.083, kick_head: 0.033, kick_push: 0.033, overhand: 0.067, throw_overhead: 0.35, smash_overhead: 0.1};
let _fv = null;
const CORE_FALL = new URLSearchParams(location.search).get('ragdoll') === 'core';   // ?ragdoll=core: knocked-down fighters fall by core/ragdoll (default off: the anim/ Actor's own fall)
const FOE_GRAPH = (() => { const g = JSON.parse(JSON.stringify(GRAPH)); if (g.states.loco) g.states.loco.strideScale = +(new URLSearchParams(location.search).get('fstride') || 1.0); return g; })();   // the foes' cycle at the capture's own stride (the heroes' 0.8 is a fudge their foot lock absorbs)
// hip-to-ankle length in metres of each body standing (leglen.py): the root scale does not predict the stride (the rat has the heroes' scale and 6 % shorter legs, the enforcer 9 % more scale but 5 % longer legs)
const LEG_LEN = {mags: 0.855, dez: 0.855, pigeon: 0.803, baker: 0.901, karate: 0.86, presser: 0.898};
const REF_SCALE = {v: 1.769}, STRIDE_NORM = !/[?&]stride=0/.test(location.search);
const BOX_STEP = !/[?&]box=0/.test(location.search);
const FOE_FISTS_UP = !/[?&]fists=0/.test(location.search);   // from 2.8 m the foe's arms go up: the recorded boxing step's upper body over the run (the legs still run until 1.9 m)
const LAYERED = ['jab', 'cross', 'hook', 'upper', 'body'];   // hand blows ride on the arms while the legs keep walking
// how far (metres) the body drives into each strike, out and back again around the moment it lands
const LUNGE = {jab: 0.24, cross: 0.32, hook: 0.26, upper: 0.24, body: 0.28, kick: 0.16, heavykick: 0.24, front: 0.2, headbutt: 0.3, swing: 0.12, breaker: 0.45};
const HIP_AT = 0.2;   // the overhand capture takes a step of a metre: in a swing the hips stay this far (times size) in front of where the rules have him, or he is drawn through the one he hits
const HIP_HELD = ['swing', 'slam', 'toss'];
const hipsHeld = (next, f, a) => f.state === 'attack' && HIP_HELD.includes(f.move) ? (P) => { if (next) next(P); P[2] = Math.min(P[2], HIP_AT / 0.846); } : next;
function lunge(f) {
  if (f.state !== 'attack' || !LUNGE[f.move]) return 0;
  const m = moveFor(f), u = f.t < m.a ? f.t / m.a : 1 - (f.t - m.a) / (m.dur - m.a);
  const k = Math.max(0, Math.min(1, u));
  return LUNGE[f.move] * (f.t < m.a ? k * k * k : k * k * (3 - 2 * k)) * f.face;
}
const PART_HIT = {head: 'head', torso: 'body', hips: 'gut', upperR: 'shoulder_r', foreR: 'shoulder_r', upperL: 'shoulder_l', foreL: 'shoulder_l', thighR: 'leg_r', shinR: 'leg_r', thighL: 'leg_l', shinL: 'leg_l'};
// the clip that goes with what the rules say the fighter is doing
// how fast each travelling clip carries the body (m/s, measured from the capture, anim/clips)
// the jump capture (CMU 16_01) in seconds: push-off, touch-down and the end of the recovery; flight in the rules is 2 * 9.6 / 26 s
const REDUCED = (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) || /[?&]nohit=1/.test(location.search);   // ?nohit=1: the old look, for before/after stills
const clamp01 = (x) => Math.max(0, Math.min(1, x));
// The jump, by hand on top of the mocap (RJ 12-22: "one stiff upright pose, as if on a lift"): crouch, push-off with the arms driving up and the back foot last,
// knees tucked at the top, legs reaching down with the arms out to balance, then a deep landing. Angles (radians) were read off the rig with tests/posecalib.py:
// hip flex = UpLeg -x, knee flex = Leg +x, forward lean = Spine/Hips +x, arm forward/up = Arm -x, arm back = +x, arm out = Left +z / Right -z, elbow flex = Left -y / Right +y.
function jumpMod(f, p) {
  let c = 0, r = 0, t = 0, d = 0, l = 0, ch = 0;   // crouch, rise, top, descent, landing, kick chamber: each 0..1
  if (f.state === 'attack' && f.move === 'jumpkick') ch = clamp01(1.4 - f.t / 0.08) * clamp01(f.t / 0.03 + 0.4);   // knees up first, then the clip snaps the leg out
  if (f.state === 'jump') {
    if (f.takeoff > 0) c = 1 - f.takeoff / 0.07;
    else { const v = f.vy / (f.jumpV || 6.1); c = Math.max(0, 1 - (f.t - 0.07) / 0.07) * 0.7; r = clamp01((v - 0.35) / 0.65); t = clamp01((0.7 - Math.abs(v)) / 0.25); /* the tuck is held at full for about 0.2 s around the top */ d = clamp01((-v - 0.15) / 0.7); }
  } else if (f.landT > 0) l = clamp01(f.landT / 0.10);
  let lean = 0;   // into a blow: the body drives forward at the strike; rocks back when hit
  if (f.state === 'attack' && f.move !== 'jumpkick' && MOVES[f.move]) {
    const mvf = moveFor(f); lean = 0.22 * Math.sin(clamp01(f.t / mvf.dur) * Math.PI);
    if (f.team === 1 && f.player < 0) {   // a foe's long wind-up is SEEN from the first frame: the body coils back (more for the guard breaker), then drives into the blow
      const back = (f.move === 'breaker' ? -0.5 : -0.34) * (1 - Math.pow(1 - clamp01(f.t / (mvf.a * 0.7)), 2)), w = clamp01((f.t - mvf.a) / 0.08);
      lean = back * (1 - w) + lean * w;
    }
  }
  else if (f.state === 'hurt' && !(p && p.actor.reacting)) lean = -0.3 * clamp01(1 - f.t / 0.25);
  const bank = (false && f.state === 'walk' && p && Math.abs(p.yawV || 0) > 0.6) ? Math.max(-0.11, Math.min(0.11, (p.yawV || 0) * 0.035)) : 0;   // 5-8 degrees of lean into a turn while running
  if (!(c || r || t || d || l || ch || lean || bank)) return null;
  const mv = clamp01(Math.abs(f.vx) / 3), air = r + t * 0.5 + d;
  return (P) => {
    const B = (n, x, y, z, w) => bendBone(P, n, x, y, z, w), both = (a, b, x, y, z, w) => { B(a, x, y, z, w); B(b, x, y, z, w); };
    if (lean) { B('Spine', lean, 0, 0, 1); B('Hips', lean * 0.3, 0, 0, 1); }
    if (bank) { B('Spine', 0, 0, bank, 1); B('Hips', 0, 0, bank * 0.4, 1); }
    const sq = Math.max(c, l * 1.15);   // crouch and landing share the squat
    if (sq) { B('Hips', 0.25, 0, 0, sq); both('LeftUpLeg', 'RightUpLeg', -0.95, 0, 0, sq); both('LeftLeg', 'RightLeg', 1.6, 0, 0, sq); B('Spine', 0.3, 0, 0, sq); P[1] -= 0.33 * sq; }
    if (c) both('LeftArm', 'RightArm', 1.1, 0, 0, c);                                                   // arms swing back
    if (l) { B('LeftArm', 0.8, 0, 0, l); B('RightArm', 0.2, 0, 0, l); B('LeftArm', 0, 0, -0.4, l); B('RightArm', 0, 0, 0.4, l); }   // a hand low for balance
    if (r) { both('LeftArm', 'RightArm', -2.2, 0, 0, r); B('Spine', -0.15, 0, 0, r); B('RightUpLeg', 0.45, 0, 0, r); B('RightLeg', 0.9, 0, 0, r); }   // arms drive up, the back foot leaves last
    if (t) { both('LeftUpLeg', 'RightUpLeg', -1.55, 0, 0, t); both('LeftLeg', 'RightLeg', 1.9, 0, 0, t); B('Spine', 0.3, 0, 0, t); both('LeftArm', 'RightArm', -0.9, 0, 0, t); B('LeftForeArm', 0, -0.9, 0, t); B('RightForeArm', 0, 0.9, 0, t); }   // knees to the chest, guard up
    if (d) { B('LeftUpLeg', -0.55, 0, 0, d); B('RightUpLeg', -0.1, 0, 0, d); both('LeftLeg', 'RightLeg', 0.25, 0, 0, d); B('LeftArm', 0, 0, 1.0, d); B('RightArm', 0, 0, -1.0, d); }   // legs reach down, arms out
    if (ch) { both('LeftUpLeg', 'RightUpLeg', -1.5, 0, 0, ch); both('LeftLeg', 'RightLeg', 1.8, 0, 0, ch); B('Spine', 0.25, 0, 0, ch); both('LeftArm', 'RightArm', -0.7, 0, 0, ch); }   // the chamber
    if (mv && air) { B('LeftUpLeg', -0.5, 0, 0, mv * air); B('RightUpLeg', 0.5, 0, 0, mv * air); B('Spine', 0.15, 0, 0, mv * air); B('Hips', 0.12, 0, 0, mv * r); }   // a moving jump leans and splits the legs
  };
}
const LOOK_OLD = /[?&]look=old/.test(location.search);   // before/after stills of the figures' light
const NEWLOOK = {value: LOOK_OLD ? 0 : 1}, RIMK = {value: 0};   // the cyan edge on both fighters in the zone
const GANG = {pigeon: {jacket: [0.85, 0.18, 0.14], rim: [0.02, 0.03, 0.05]}, baker: {jacket: [0.9, 0.22, 0.2], rim: [0.05, 0.01, 0]}, karate: {jacket: [0.5, 0.2, 0.85], rim: [0.03, 0, 0.05]}, presser: {jacket: [0.9, 0.62, 0.1], rim: [0.05, 0.04, 0]}};   // docks teal, butchers red, suits violet, enforcers gold
const NEW_COLOUR = {baker: true}, FOE_GAIN = 1.45;   // the lobby master accepted the butcher's new look only; rat, suit and enforcer are back to the old values until their pictures are approved   // the foes' cloth is darker than Suds' (spread 0.4 of hers): a gain on their colour, measured with foewash.py
const EDGE = !LOOK_OLD && !/[?&]edge=0/.test(location.search);   // the back light round every foe (foelight.js); ?edge=0 = without it
const GANG_GLOW = 12;   // the gang colour is added only in the fresnel edge (uGlow * rim term), never as body emissive: as emissive it was a flat 0.03-0.07 on every pixel (the washed grey foe)
const CLIP_SPEED = {walk: 1.109, run: 3.225, advance: 0.694, retreat: 0.844};
// the hit reaction laid over whatever the body is doing (hitreact.js): a walking foe keeps walking, a hero mid-blow keeps swinging
function withHit(base, p, dt) {
  if (!p.hr) return base;
  p.hr.t += dt; p.noGuard = 0.5; const pose = hitPose(p.hr.plan, p.hr.t);
  if (!pose) { p.hr = null; p.noGuard = 0; return base; }
  return (P) => { if (base) base(P); for (const [n, x, y, z] of pose.bones) bendBone(P, n, x, y, z, 1); P[1] -= pose.drop; };
}
// Getting up in time (rules: f.tech): a roll to the side, drawn as the body curled up and turned once over its own middle, or a kick upward: straight from the back onto the feet.
const TUCK = (k) => (P) => { const B = (n, x) => bendBone(P, n, x, 0, 0, k), two = (n, x) => { B('Left' + n, x); B('Right' + n, x); }; B('Spine', 0.55); B('Spine1', 0.35); B('Spine2', 0.3); B('Neck', 0.5); two('UpLeg', -1.9); two('Leg', 2.1); two('Arm', -0.8); two('ForeArm', -0.6); };
const rolling = (f) => f.state === 'getup' && Math.abs(f.tech) === 1 && f.rise > 0;
function rollBody(root, f, size) { const u = clamp01(f.t / f.rise / 0.86), a = -f.tech * 2 * Math.PI * u * u * (3 - 2 * u), h = 0.45 * size, c = Math.cos(a), s = Math.sin(a); root.quaternion.premultiply(_rq.setFromAxisAngle(_rz, a)); root.position.x += h * s; root.position.y += h - h * c; }
const solidKind = (kind) => (KINDS[kind]?.hp || 0) >= 54 || !!KINDS[kind]?.boss || (KINDS[kind]?.size || 1) >= 1.3;
let heroDown = false;   // nobody left to fight this moment: the gang has time
function animate(p, f, dt, g) {
  const a = p.actor, s = f.state;
  // the GUARD BREAKER: an orange glow builds on the foe through the wind-up (its own pose, and a colour you can see from across the street)
  { const on = s === 'attack' && f.move === 'breaker' && f.t < moveFor(f).a + 0.15;
    if (on && !p.warn) { p.warn = new T.Sprite(new T.SpriteMaterial({map: puff(), color: 0xff7a1a, transparent: true, depthWrite: false, blending: T.AdditiveBlending, depthTest: false})); p.warn.renderOrder = 6; const hb = p.actor.bones.LeftHand; if (hb) { hb.add(p.warn); p.warn.position.set(0, 0.08, 0.02); } else { p.root.add(p.warn); p.warn.position.set(0, 1.15, 0.2); } }   // in the fist that throws it (the uppercut clip's left hand), not at the hips
    if (p.warn) { p.warn.visible = on; if (on) { const k = Math.min(1, f.t / moveFor(f).a); p.warn.scale.setScalar((0.35 + 0.75 * k) / p.root.scale.x); p.warn.material.opacity = 0.35 + 0.6 * k * (0.7 + 0.3 * Math.sin(f.t * 28)); } } }
  const fresh = s !== p.was || (s === 'attack' && f.t < p.stateT);
  p.stateT = f.t; a.footLock = false; if (p.cheer > 0) p.cheer -= dt; a.poseMod = hipsHeld(withHit(jumpMod(f, p), p, dt), f, a);
  if (p.reach > 0) { p.reach -= dt; const k = Math.sin(Math.PI * clamp01(p.reach / 0.26)), base = a.poseMod; a.poseMod = (P) => { if (base) base(P); for (const s of ['Left', 'Right']) { bendBone(P, s + 'Arm', -1.1, 0, 0, k); bendBone(P, s + 'ForeArm', 0.5, 0, 0, k); } bendBone(P, 'Spine', 0.25, 0, 0, k); }; }   // a grab into the air: the arms go out all the same
  if (f.team === 1 && f.player < 0) { const sp = Math.hypot(f.vx, f.vz); a.poseMod = styleStep(p, f, dt, {next: a.poseMod, bend: bendBone, moving: s === 'walk' && sp > 0.4, speed: sp, waiting: heroDown || (f.think > 0.9 && !f.goal)}); }
  if (a.reacting) { a.reacting.legs = s === 'walk' && Math.hypot(f.vx, f.vz) > 0.6 ? Math.max(0.3, a.reacting.legs - dt * 5) : Math.min(1, a.reacting.legs + dt * 5); if (s === 'attack' || s === 'jump' || s === 'block') a.reacting.leave ||= 0.12; }
  if (p.fallQ && !['down', 'ko', 'getup'].includes(s)) { if (p.fallQ.on !== 'rise') a.reset(); p.fallQ = null; p.clip = null; if (p.sm) p.sm.state = null; }   // helped up or set on the feet by the rules
  if ((s === 'down' || s === 'ko') && (p.fallQ || (p.recFall && REC_FALL && a.state !== 'ragdoll'))) {   // off the feet: the made fall, held to the rules' own flight
    let q = p.fallQ;
    if (!q || s !== q.s || f.t < q.ft) {   // a fresh blow, also one that catches the body in the air
      const front = (Math.sign(f.vx) || -f.face) === -f.face, pick = fallClip({move: p.hitMove, fromFront: front}), land = a.clips[pick.fall].land;
      if (a.layered) a.stopLayer(); a.reacting = null; p.hr = null; a.poseMod = null; p.guard = null; p.layer = null; p.fallN = (p.fallN || 0) + 1;
      const from = q ? Math.min(land * 0.6, Math.max(0.2, q.t * 0.5)) : p.heave > 0 ? 0.2 : 0.02, mirror = p.fallN % 2 === 0;
      q = p.fallQ = {s, t: from, from, land, rise: pick.rise, mirror, landed: false, on: 'fall', tr: a.play(pick.fall, {fade: q ? 0.16 : 0.09, from, mirror})}; p.clip = null; if (p.sm) p.sm.state = null;
    }
    q.ft = f.t;
    if (q.on === 'fall') { const was = q.tr.t, t = fallTime(q, f, dt, GRAV); q.tr.speed = dt > 0 ? (t - was) / dt : 0; }
    if (q.on === 'fall' && s === 'down' && q.landed && f.y <= 0 && f.t > Math.max(lieTime(f) - (f.mash || 0) - RISE_LEAD, f.mash ? 0.45 : 0.55)) { q.on = 'rise'; a.play(q.rise, {from: RISE_FROM, speed: RISE_SPEED, fade: 0.2, mirror: q.mirror}); }
  } else if (rolling(f)) {
    if (p.clip !== 'roll') { const c = a.clips.rise_back; a.reacting = null; p.hr = null; p.fallQ = null; if (a.state === 'ragdoll') a.reset(); a.play('rise_back', {from: c.duration - 0.05, speed: 0, fade: 0.06}); p.clip = 'roll'; if (p.sm) p.sm.state = null; }
    a.poseMod = TUCK(clamp01(f.t / 0.06) * clamp01((f.rise - f.t) / 0.1));
  } else if (s === 'getup' && p.fallQ) {
    if (p.fallQ.on !== 'rise') { p.fallQ.on = 'rise'; a.play(p.fallQ.rise, {from: RISE_FROM, speed: RISE_SPEED * (f.tech === 2 ? 3 : 1.5 * Math.max(1, 0.5 / (f.rise || 0.5))), fade: f.tech ? 0.08 : 0.2, mirror: p.fallQ.mirror}); }
  } else if (s === 'down' || s === 'ko') {
    if (a.state !== 'ragdoll') a.knockout({part: 'body', dir: {x: Math.sign(f.vx) || -f.face, y: 0.35, z: 0}, power: s === 'ko' ? 1 : 0.8});
  } else if (s === 'getup') {
    if (fresh && a.state === 'ragdoll') {
      if (p.fall) { const r = p.fall.getUp(a, {x: p.root.position.x, z: p.root.position.z}); p.yaw = r.yaw; p.off = {x: (p.off?.x || 0) + r.off.x, z: (p.off?.z || 0) + r.off.z}; }   // ?ragdoll=core: from OUR lying pose, blended into the clip, no snap
      else { a.getUp(); const fw = new T.Vector3(0, 0, 1).applyQuaternion(p.root.quaternion); p.yaw = Math.atan2(fw.x, fw.z); }   // getUp turns the root by a quaternion; three reads that back as x=180, z=180 for any angle beyond 90 degrees, and the yaw alone was written on top of it every frame: a MIRRORED body (stuck backwards). The spring starts from the real get-up angle, and the root is written whole below
      p.clip = null; if (p.sm) p.sm.state = null; }
  } else if (s === 'attack' && !(LAYERED.includes(f.move) && (fresh ? f.steer > 0.3 : p.layer))) {
    if (a.layered) a.stopLayer();
    if (fresh || p.was !== 'attack') {
      const m = moveFor(f);
      p.kickN = (p.kickN || 0) + (f.move === 'kick' ? 1 : 0);   // the roundhouse and the left-leg kick take turns, so a run of kicks is not one pose
      { const cn = f.move === 'kick' && p.kickN % 2 ? 'kick_left' : STRIKES[f.move]; p.blow = blowStart(a.play(cn, {from: (LEAD[cn] || 0) * 0.85, hitIn: Math.max(0.05, m.a - f.t), fade: ['jab', 'cross', 'body'].includes(f.move) ? 0.045 : 0.05}), f, m.a); }   // the capture stands still for a moment before the body moves: start after it, and blend in quickly: the blow shows within 50 ms of the press
      p.clip = null; if (p.sm) p.sm.state = null;
    }
  } else if (s === 'held' && p.heave > 0 && a.state !== 'ragdoll') {
    if (p.clip !== 'heave') { if (a.layered) a.stopLayer(); p.guard = null; a.play('fall_upper', {fade: 0.12, speed: 0.9}); p.clip = 'heave'; if (p.sm) p.sm.state = null; }
  } else if (s === 'hurt' && f.open > 0 && a.state !== 'ragdoll' && !a.reacting && a.clips.r_gut_h) {   // the right answer: he reels, bent over, for as long as it pays
    if (p.clip !== 'open') { if (a.layered) a.stopLayer(); p.guard = null; p.openTr = a.play('r_gut_h', {from: 0.42, speed: 0, fade: 0.12}); p.clip = 'open'; if (p.sm) p.sm.state = null; }
    p.openTr.t = 0.445 + 0.05 * Math.sin(f.t * 7); a.footLock = false;
  } else if (a.state !== 'ragdoll' && standStep(p, f, g, dt, maxHp(f))) {   // nobody near: he stands in his own way
    a.footLock = false;
  } else if (a.state !== 'ragdoll') {
    // the state machine (anim/state.js, graph in anim/graphs/fighter.json) owns the legs; arms ride on top as a layer (walk while punching, block while moving)
    const sp = Math.hypot(f.vx, f.vz), moving = sp > 0.4;
    const mode = (s === 'walk' || (moving && (s === 'block' || s === 'attack'))) ? 'walk' : s === 'block' ? 'block' : s === 'jump' ? 'jump' : s === 'hurt' ? 'hurt' : 'idle';
    if (s === 'attack' && (fresh || !p.layer)) { const m = moveFor(f); p.layer = a.playLayer(STRIKES[f.move], {from: (LEAD[STRIKES[f.move]] || 0) * 0.85, hitIn: Math.max(0.05, m.a - f.t), fade: 0.05}); p.blow = blowStart(p.layer, f, m.a); }
    else if (s === 'block' && moving && !p.guard) { p.guard = a.playLayer('block_high', {hold: true, fade: 0.1}); p.guardName = 'block_high'; }
    else if (FOE_FISTS_UP && f.team === 1 && f.player < 0 && f.guardUp && !p.noGuard && !(f.boxing && sp < 1.9) && s === 'walk' && moving && !p.guard) { p.guard = a.playLayer('advance', {hold: true, fade: 0.3}); p.guardName = 'advance'; }   // foes run with their fists up (the recorded boxing guard rides on the arms): the run capture's arms hang at the belt
    if (s !== 'attack' && p.layer) { p.layer = null; }
    { const keep = (s === 'block' && moving) || (FOE_FISTS_UP && f.team === 1 && f.player < 0 && f.guardUp && !(f.boxing && sp < 1.9) && (s === 'walk' || s === 'idle')); p.guardOff = keep ? 0 : (p.guardOff || 0) + dt;   // the raised arms are let go only after 0.5 s of not needing them (circling flips the state all the time)
      if (p.guard && p.guardOff > (s === 'idle' || s === 'walk' ? 0.5 : 0)) { a.stopLayer(p.guardName); p.guard = null; } }
    if (p.kind === 'mags' || p.kind === 'dez') REF_SCALE.v = p.root.scale.x;   // the walk and run captures are timed for the heroes' size: a taller or shorter body steps a longer or shorter way per cycle
    const boxing = BOX_STEP && f.team === 1 && f.player < 0 && f.boxing && s === 'walk' && moving && sp < 1.9 && !(f.vx * f.face < -0.2);   // a foe who has stopped running and comes in at the boxing step (core: BOX_V)
    if (boxing) {   // the recorded boxing step (fists up) at the speed that matches the ground
      const nsp = sp * (STRIDE_NORM ? LEG_LEN.mags / (LEG_LEN[p.kind] || LEG_LEN.mags) : 1);
      if (p.clip !== 'box') { a.play('advance', {fade: 0.28, speed: nsp / CLIP_SPEED.advance}); p.clip = 'box'; if (p.sm) p.sm.state = null; p.boxTr = a.tracks[a.tracks.length - 1]; }
      else if (p.boxTr) p.boxTr.speed = nsp / CLIP_SPEED.advance;
      a.footLock = true;
    } else if (p.cheer > 0 && mode === 'idle') {   // the street is won: arms up, until the player moves; a player is out cold: the gang shows off
      if (p.clip !== 'cheer') { if (a.layered) a.stopLayer(); p.guard = null; a.play(f.team === 1 ? (f.id % 2 ? 'taunt_come' : 'victory_flex') : p.kind === 'dez' ? 'victory_flex' : 'victory_arms', {fade: 0.3}); p.clip = 'cheer'; if (p.sm) p.sm.state = null; }
    } else {
        if (mode !== 'idle') p.cheer = 0;
        p.sm ||= new Machine(a, f.team === 1 && STRIDE_NORM ? FOE_GRAPH : GRAPH);
        if (f.team === 1 && f.player < 0 && !p.smStyled && styleReady(p.kind) && p.sm.state !== 'loco') { p.smStyled = true; p.sm.g = graphFor(p.kind, p.sm.g, a.clips); }   // his own steps, never changed in mid-stride
        p.sm.update(dt, {mode, speed: sp * (STRIDE_NORM && f.team === 1 ? (LEG_LEN.mags / (LEG_LEN[p.kind] || LEG_LEN.mags)) : 1), back: mode === 'walk' && f.vx * f.face < -0.2, t: f.t, flight: 0.48 + 0.07});
    p.clip = p.sm.state; a.footLock = p.clip === 'loco' && !(p.turnD > 0.45);   // no pinned feet while the body is turning more than ~25 degrees: the pins fought the turn and brought the feet together at the reversal (grader 12-24)
    }
  } else if (['idle', 'walk'].includes(s) || (s === 'hurt' && f.zh)) { a.reset(); p.clip = null; if (p.sm) p.sm.state = null; }
  if (s !== 'attack') p.blow = null; else blowClock(p.blow, f, dt);
  p.was = s;
  a.update(dt);
  calmArms(p, f, dt);
}
// the walk and run captures have a frame near the middle of the stride where the elbows snap 55-85 degrees in one frame: while standing, walking or blocking no arm joint turns more than ~12 degrees per frame (a real swing of the arms stays under 8) and no knee or ankle more than ~21 (a real run stays under 19); a hit or a blow is never slowed
const ARM_BONES = ['LeftArm', 'LeftForeArm', 'RightArm', 'RightForeArm', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot', 'LeftUpLeg', 'RightUpLeg'], ARM_LIMIT = {Leg: 21, Foot: 21}, _qa = new T.Quaternion();
function calmArms(p, f, dt) {
  if (globalThis.__NOCALM) return;   // testers: the limiter off (armswing.py compares the arm swing with and without)
  const B = p.actor.bones, calm = ['idle', 'walk', 'block'].includes(f.state) && p.actor.state !== 'ragdoll' && !p.actor.reacting && !p.fallQ, k60 = Math.max(1, dt * 60);
  p.armPrev ||= {};
  for (const n of ARM_BONES) {
    const b = B[n]; if (!b) continue; const prev = p.armPrev[n] ||= b.quaternion.clone();
    if (calm) { const step = (/UpLeg$/.test(n) ? 26 : /Leg$|Foot$/.test(n) ? 21 : 12) * Math.PI / 180 * k60, ang = 2 * Math.acos(Math.min(1, Math.abs(prev.dot(b.quaternion)))); if (ang > step) { _qa.copy(prev).slerp(b.quaternion, step / ang); b.quaternion.copy(_qa); } }
    prev.copy(b.quaternion);   // always remembered, so the first calm frame after a blow follows the pose the blow left
  }
}


// where a held weapon sits in the right hand (hand-bone local units): the palm centre is half way to the middle finger's first joint; the weapon's axis runs across the palm (the direction of the thumb, with the part along the fingers taken out), so the closed fingers wrap round it;
// the grip point is a fraction of the weapon's length from its base; the long end points up in the pose the hand has when the weapon is first taken up
const _gp = new T.Vector3(), _gq = new T.Quaternion();
const GRIP_TILT = {pipe: 55, sign: 55, baguette: 45, bottle: 35, binlid: 0};
const GRIP_AT = {pipe: 0.3, sign: 0.3, baguette: 0.25, bottle: 0.12, binlid: 0.12};
const _gv = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
function gripFor(p, kind, face = 1, run = 0) {   // run = 1: carried on the run, carried back and up beside the body so it does not cross the face
  p.grips ||= {}; const ck = kind + (run ? '@run' : ''); if (p.grips[ck]) return p.grips[ck];
  const fing = p.actor.fingers || [], mid = fing.find((q) => /RightHandMiddle1$/.test(q.o.name)), thu = fing.find((q) => /RightHandThumb1$/.test(q.o.name)), hand = p.actor.bones.RightHand;
  const fv = mid ? mid.o.position.clone() : new T.Vector3(0, 0.1, 0), tv = thu ? thu.o.position.clone() : new T.Vector3(0.05, 0.03, 0.02), fl = fv.length(), fd = fv.clone().normalize();
  const a = tv.clone().addScaledVector(fd, -tv.dot(fd)).normalize(), palm = fd.clone().multiplyScalar(fl * 0.5);
  hand.updateWorldMatrix(true, false);
  const nrm = new T.Vector3().crossVectors(fd, a).normalize(), th = (run ? 88 : (GRIP_TILT[kind] ?? 55)) * Math.PI / 180; let best = null, bs = -9;   // the weapon is tilted out of the palm plane so the long end rests up and back over the shoulder (guard), not level across the chest
  if (run) { for (let deg = 40; deg <= 100; deg += 10) for (const sa of [1, -1]) for (const sn of [1, -1]) { const t2 = deg * Math.PI / 180, d = a.clone().multiplyScalar(sa * Math.cos(t2)).addScaledVector(nrm, sn * Math.sin(t2)).normalize(), wd = d.clone().transformDirection(hand.matrixWorld), sc = 0.6 * wd.y - 1.0 * (wd.x * face) - 1.5 * Math.abs(wd.z); if (sc > bs) { bs = sc; best = d; } } }   // on the run: back and up, in the picture's plane (not toward or away from the camera)
  else for (const sa of [1, -1]) for (const sn of [1, -1]) { const d = a.clone().multiplyScalar(sa * Math.cos(th)).addScaledVector(nrm, sn * Math.sin(th)).normalize(), wd = d.clone().transformDirection(hand.matrixWorld), sc = wd.y - 0.5 * (wd.x * face); if (sc > bs) { bs = sc; best = d; } }
  a.copy(best);
  const base = (PROP_SIZE[kind] || 0.9) * (GRIP_AT[kind] ?? 0.3), rs = hand.matrixWorld.getMaxScaleOnAxis() || 1, quat = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), a), pos = palm.clone().addScaledVector(a, -base / rs);
  { const wn = nrm.clone().transformDirection(hand.matrixWorld); const sg = wn.z > 0 ? -1 : 1; pos.addScaledVector(nrm, sg * 0.014 / rs); }   // the bar lies on the far side of the fist (away from the camera), so the glove is seen closed round it
  return (p.grips[ck] = {pos, quat, a, palm, k: rs});
}

// the street's loose things, modelled: how big each is (they come one unit tall, standing on their base)
const PROP_SIZE = {crate: 0.78, barrel: 0.95, can: 0.9, planter: 0.72, pipe: 0.95, baguette: 0.8, food: 0.34, bottle: 0.85, binlid: 0.85, sign: 1.1};
for (const k of ['pipe', 'bottle', 'binlid', 'sign']) for (const st of [1, 2]) PROP_SIZE[k + '_' + st] = k === 'pipe' ? 0.95 : PROP_SIZE[k];   // the worn and the nearly broken models of each weapon
const wornKey = (kind, hp) => { if (!OBJECT_KINDS[kind]?.swing || hp === undefined || hp > 100) return kind; const st = wearStage(kind, hp); return st && PROP_SIZE[kind + '_' + st] ? kind + '_' + st : kind; };
let props = null;
async function loadProps() {
  const L = new T.GLTFLoader();
  L.setMeshoptDecoder(window.MeshoptDecoder);
  const out = {};
  await Promise.all(Object.keys(PROP_SIZE).map(async (k) => {
    out[k] = (await L.loadAsync(new URL(`models/props/${k}.glb`, import.meta.url).href)).scene;
  }));
  props = out;
}
function wornPipe(src, stage) {   // the same pipe model: stage 1 bent 12 degrees in the middle with two dents, stage 2 bent 30 degrees with four dents; a little darker
  const m = src.clone(true), tint = stage === 1 ? 0.85 : 0.7, ang = (stage === 1 ? 12 : 30) * Math.PI / 180, dents = stage === 1 ? [[0.3, 0.1], [0.72, 0.08]] : [[0.2, 0.14], [0.4, 0.12], [0.62, 0.15], [0.85, 0.12]], cs = Math.cos(ang), sn = Math.sin(ang);
  m.traverse((o) => { if (!o.isMesh) return; o.geometry = o.geometry.clone(); o.material = o.material.clone(); o.material.color && o.material.color.multiplyScalar(tint); const src = o.geometry.attributes.position, pos = new T.BufferAttribute(new Float32Array(src.count * 3), 3); const nz = !src.normalized ? 1 : src.array instanceof Int16Array ? 32767 : src.array instanceof Int8Array ? 127 : src.array instanceof Uint16Array ? 65535 : 255; for (let i = 0; i < src.count; i++) pos.setXYZ(i, src.getX(i) / nz, src.getY(i) / nz, src.getZ(i) / nz); o.geometry.setAttribute('position', pos); o.geometry.deleteAttribute('normal');   // the file may be quantised: work in plain floats
    o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox, y0 = bb.min.y, L = bb.max.y - bb.min.y || 1, cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2, py = y0 + L / 2;
    for (let i = 0; i < pos.count; i++) { const t = (pos.getY(i) - y0) / L; let k = 1; for (const [c, d] of dents) k *= 1 - d * Math.exp(-(((t - c) / 0.035) ** 2));
      let x = cx + (pos.getX(i) - cx) * k, y = pos.getY(i); if (t > 0.5) { const dx = x - cx, dy = y - py; x = cx + dx * cs - dy * sn; y = py + dx * sn + dy * cs; }   // the upper half swings about the middle
      pos.setX(i, x); pos.setY(i, y); pos.setZ(i, cz + (pos.getZ(i) - cz) * k); }
    pos.needsUpdate = true; o.geometry.computeVertexNormals(); });
  return m;
}
function propModel(kind) {
  const base = kind.replace(/_([12])$/, ''), st = /_([12])$/.test(kind) ? +kind.slice(-1) : 0;
  const g = new T.Group(), m = (base === 'pipe' && st ? wornPipe(props.pipe, st) : props[kind]).clone();
  m.scale.multiplyScalar(PROP_SIZE[kind]); m.position.multiplyScalar(PROP_SIZE[kind]);
  m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  g.add(m);
  return g;
}
function buildObject(kind) {
  if (props?.[kind]) return propModel(kind);
  const vox = objectVoxels(kind), alive = new Uint8Array(vox.count).fill(1), skin = new Uint8Array(vox.count).fill(1);
  const g = new T.Group(), mesh = new T.InstancedMesh(cube(), objMat, vox.count);
  mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
  paint(mesh, vox, skin, exposed(vox, alive)); g.add(mesh);
  return g;
}
const objMat = new T.MeshLambertMaterial(); objMat.userData.keep = true;

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
}
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
function mix(a, b, k) {
  const f = (s) => Math.round(lerp((a >> s) & 255, (b >> s) & 255, k)) << s;
  return f(16) | f(8) | f(0);
}

const THEMES = {
  spin:   {sky: ['#05060f', '#2a1238'], walls: [0x3a2830, 0x22303b, 0x3b3128, 0x2d2438], walk: 0x1b1a21, road: 0x15151c, lit: '#c98b3a', neon: ['#ff2d6f', '#22e4ff'], signs: ['PAWN', 'HOTEL', 'BAIL BONDS', 'LIQUOR', '24 HRS'], rest: "NANA BEA'S"},
  yards:  {sky: ['#04070d', '#142a3a'], walls: [0x1f313d, 0x3b2326, 0x3a3224, 0x23352c], walk: 0x181a1e, road: 0x101418, lit: '#8fb4c8', neon: ['#22e4ff', '#ffb020'], signs: ['PIER 3', 'KEEP OUT', 'FREIGHT', 'COLD STORE', 'PIER 5'], containers: true},
  market: {sky: ['#0b0509', '#3a0f1d'], walls: [0x3d2624, 0x302630, 0x2b3230, 0x3b2b1f], walk: 0x1d181c, road: 0x171116, lit: '#e09a4a', neon: ['#ff3b30', '#ff2d6f'], signs: ['MEATS', 'CASH', 'TATTOO', 'CARDS', 'OPEN LATE'], awnings: true},
  ledger: {sky: ['#03050e', '#111f45'], walls: [0x1f2a3f, 0x272c3a, 0x1b2638, 0x2c3344], walk: 0x191c24, road: 0x11141d, lit: '#7fb4e6', neon: ['#3d7bff', '#22e4ff'], signs: ['LOANS', 'CAPITAL', 'SECURITY', 'HOLDINGS', 'LINE 4'], rest: 'STREET CLINIC', tall: true},
  pit:    {sky: ['#0d0306', '#3a070d'], walls: [0x2e1417, 0x1f1a1d, 0x35171a, 0x221b1f], walk: 0x1c1416, road: 0x0f0a0b, lit: '#d0453a', neon: ['#ff3b30', '#ffb020'], signs: ['NO RULES', 'THE PIT', 'BETS', 'EXIT']},
  tower:  {sky: ['#07030f', '#2b0b45'], walls: [0x241838, 0x30203f, 0x1d1230, 0x35264a], walk: 0x1a1623, road: 0x120d1c, lit: '#c47ae0', neon: ['#b23bff', '#ff2d6f'], signs: ['STARCH', 'PRIVATE', 'VAULT', 'NO ENTRY', 'STARCH'], tall: true},
};
THEMES.laundry = {...THEMES.pit, rest: 'BACK ROOM'};   // the room behind Nana Bea's: the Pit's painting, her resting spot
const SHOP_SIGNS = {dumpling: ['LUCKY NOODLE', 0xff3b30], gym: ['IRON LUNG GYM', 0x22e4ff], books: ['BACK ROOM DOJO', 0xb23bff]};

function seeded(n) { let s = n; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// cubes for the town, gathered and drawn as one mesh per street
class Bricks {
  constructor() { this.a = []; }
  add(x, y, z, w, h, d, color) { this.a.push(x, y, z, w, h, d, color); }
  mesh(r) {
    const n = this.a.length / 7, m = new T.InstancedMesh(cube(), new T.MeshLambertMaterial(), n), a = this.a;
    for (let i = 0; i < n; i++) {
      tmpM.makeScale(a[i * 7 + 3], a[i * 7 + 4], a[i * 7 + 5]).setPosition(a[i * 7], a[i * 7 + 1], a[i * 7 + 2]);
      m.setMatrixAt(i, tmpM);
      m.setColorAt(i, tmpC.setHex(a[i * 7 + 6]).convertSRGBToLinear().multiplyScalar(0.92 + r() * 0.14));
    }
    m.frustumCulled = false; m.receiveShadow = true;
    return m;
  }
}
const B = 0.25, FRONT = -0.55;   // a brick, and where the shop fronts stand

function signBoard(text, w, color) {   // a neon sign: dark box, lit tube round it, lit letters
  const tex = canvasTexture(512, 96, (g, cw, ch) => {
    g.fillStyle = '#07070b'; g.fillRect(0, 0, cw, ch);
    g.shadowColor = color; g.shadowBlur = 16; g.strokeStyle = color; g.lineWidth = 4; g.strokeRect(9, 9, cw - 18, ch - 18);
    let px = 58; g.textAlign = 'center'; g.textBaseline = 'middle';
    do { g.font = `900 ${px}px "Chakra Petch", sans-serif`; px -= 2; } while (g.measureText(text).width > cw - 56 && px > 16);
    g.fillStyle = color; g.fillText(text, cw / 2, ch / 2 + 3); g.fillText(text, cw / 2, ch / 2 + 3);
    g.shadowBlur = 4; g.globalAlpha = 0.55; g.fillStyle = '#ffffff'; g.fillText(text, cw / 2, ch / 2 + 3);
  });
  return new T.Mesh(new T.PlaneGeometry(w, w * 96 / 512), new T.MeshBasicMaterial({map: tex}));
}

let glow = null;
function glowTex() {
  return glow ||= keepTex(canvasTexture(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }));
}
// one shop front in bricks: a window and a door below, the sign over them, flats with flower boxes above
function front(bk, g, x0, w, h, wall, lit, sign, r, door, awning, neon) {
  const cols = Math.round(w / B), rows = Math.round(h / B);
  bk.add(x0 + w / 2, h / 2, FRONT - 1.3, w - 0.08, h, 2.6, wall);
  bk.add(x0 + w / 2, h + 0.12, FRONT - 0.2, w + 0.1, 0.24, 1.2, mix(wall, 0x000000, 0.5));
  bk.add(x0 + w / 2, 1.25, FRONT + 0.02, w - 1.4, 2.2, 0.06, door ? mix(door, 0x07070a, 0.72) : 0x0a0b10);
  for (let wx = x0 + 1; wx < x0 + w - 0.7; wx += 1.55) for (let wy = 4.3; wy < h - 0.6; wy += 1.75)
    bk.add(wx + 0.3, wy + 0.4, FRONT + 0.02, 0.78, 1.0, 0.06, r() < 0.28 ? parseInt(lit.slice(1), 16) : 0x090b11);
  const dark = mix(wall, 0x000000, 0.4), trim = mix(wall, 0x8a8f9c, 0.22), glass = door ? mix(door, 0x0a0a10, 0.55) : mix(wall, 0x05080d, 0.6);
  const doorC = door || mix(wall, 0x3a1d14, 0.55);
  const winTop = rows - 3;
  for (let i = 0; i < 0; i++) for (let j = 0; j < rows; j++) {
    const x = x0 + (i + 0.5) * B, y = (j + 0.5) * B;
    let c = (i + j) % 7 === 3 ? mix(wall, 0x000000, 0.1) : wall, z = FRONT - B / 2;
    if (i === 0 || i === cols - 1) { c = trim; z += 0.09; }
    else if (j < 10) {   // the shop itself
      const du = cols - 6;
      if (i >= du && i < du + 4 && j < 9) { c = i === du + 3 && j === 4 ? 0xf2c14e : doorC; z -= B; }
      else if (i > 1 && i < du - 1 && j > 1 && j < 9) { c = (i - 2) % 6 === 5 ? dark : glass; z -= B; }
      else if (j < 2) c = dark;
    } else if (j >= 15 && j < winTop) {   // the flats
      const u = (i - 2) % 6, v = (j - 15) % 7;
      if (i > 1 && i < cols - 2 && u < 4 && v < 5) {
        const on = ((Math.floor((i - 2) / 6) * 7 + Math.floor((j - 15) / 7) * 11 + Math.round(x0)) % 7) < 2;
        c = on ? parseInt(lit.slice(1), 16) : mix(wall, 0x1d2740, 0.6); z -= B;
        if (v === 0) bk.add(x, y, FRONT + 0.06, B, B * 0.5, 0.24, 0x17171d);
      }
    }
    bk.add(x, y, z, B, B, B, c);
  }
  if (awning) bk.add(x0 + w / 2, 2.5, FRONT + 0.55, w - 0.8, 0.14, 1.1, 0x3d1218);
  const color = door ? hex(door) : neon[Math.floor(r() * neon.length)];
  const board = signBoard(sign, Math.min(w - 0.7, 4.6), color);
  board.position.set(x0 + w / 2, 3.12, FRONT + 0.1); g.add(board);
  // the sign again, in the wet of the pavement
  const wet = new T.Mesh(new T.PlaneGeometry(Math.min(w - 0.9, 4.2), 2.6), new T.MeshBasicMaterial({map: glowTex(), color: new T.Color(color), transparent: true, opacity: 0.3, depthWrite: false, blending: T.AdditiveBlending}));
  wet.rotation.x = -Math.PI / 2; wet.position.set(x0 + w / 2, 0.035, FRONT + 1.55); g.add(wet);
}

// one landmark per area, against the wall, so each street is known at a glance
function landmark(g, id, x) {
  const l = new T.Group(); l.position.set(x, 0, -0.35);
  const lit = (color, s, p) => { const m = new T.Mesh(box(), new T.MeshBasicMaterial({color})); m.scale.set(...s); m.position.set(...p); l.add(m); };
  if (id === 'spin') {   // the burning barrel on the corner
    part(l, tube(), 0x3b2a24, [0.45, 1.0, 0.45], [0, 0.5, 0.3], 0.02);
    for (let i = 0; i < 9; i++) lit([0xff6a00, 0xffb020, 0xff3b30][i % 3], [0.2, 0.3 + (i % 4) * 0.16, 0.2], [Math.sin(i * 2.4) * 0.26, 1.12 + (i % 4) * 0.08, 0.3 + Math.cos(i * 2.4) * 0.26]);
  } else if (id === 'yards') {   // the dock crane
    part(l, box(), 0x6b4a12, [0.5, 6.2, 0.5], [0, 3.1, 0], 0.035);
    part(l, box(), 0x6b4a12, [5.4, 0.42, 0.45], [1.9, 5.9, 0], 0.035);
    part(l, box(), 0x07070a, [0.06, 2.6, 0.06], [3.9, 4.4, 0], 0);
    part(l, box(), 0x3b2326, [1.5, 1.1, 0.8], [3.9, 2.6, 0], 0.03);
    lit(0xff2020, [0.22, 0.22, 0.22], [4.5, 6.25, 0]);
  } else if (id === 'market') {   // the gate of Meat Row
    for (const s of [-1, 1]) { part(l, box(), 0x17171d, [0.4, 4.6, 0.4], [s * 2.1, 2.3, 0], 0.03); lit(0xff2d6f, [0.1, 4.2, 0.1], [s * 2.1, 2.3, 0.25]); }
    part(l, box(), 0x17171d, [4.9, 0.55, 0.45], [0, 4.75, 0], 0.03);
    lit(0xff2d6f, [4.4, 0.1, 0.1], [0, 4.75, 0.28]);
  } else if (id === 'ledger') {   // a dead billboard with one eye on the street
    part(l, box(), 0x10131c, [4.6, 2.6, 0.3], [0, 4.2, 0], 0.03);
    for (const s of [-1, 1]) part(l, box(), 0x17171d, [0.25, 3, 0.25], [s * 1.6, 1.5, 0], 0.02);
    lit(0x22e4ff, [3.4, 0.14, 0.1], [0, 4.2, 0.2]); lit(0x22e4ff, [0.6, 0.6, 0.1], [0, 4.2, 0.21]);
  } else {   // the spire over Starch Tower
    part(l, box(), 0x1d1230, [3.2, 1.2, 0.9], [0, 0.6, 0], 0.03);
    part(l, box(), 0x241838, [2.0, 3.4, 0.7], [0, 2.9, 0], 0.03);
    part(l, box(), 0x30203f, [0.9, 3.0, 0.5], [0, 6.1, 0], 0.03);
    lit(0xb23bff, [0.14, 6.2, 0.1], [0, 4.0, 0.48]);
  }
  g.add(l);
}
const LANDMARK_X = {spin: 22, yards: 28, market: 51, ledger: 36, tower: 31, pit: 10};

// streets that have their painted level art (generated in Meshy): the wall behind the fighters and the ground they stand on
const PAINTED = {oddshop: 'pit', laundry: 'pit', spin: 'spin', market: 'meat-row', yards: 'docks', ledger: 'ledger', tower: 'tower', pit: 'pit'};
const ART_PX = {ledger: 954, tower: 734, pit: 644, spin: 1181, 'meat-row': 1210, docks: 1573};   // (spin, meat-row, docks: the 1536x768 pictures, 12-21)   // how wide each painting is, where it is not the full 994: cut at its own repeat
const INDOORS = ['tower', 'pit'];
const texLoader = new T.TextureLoader();
// each painting is fetched once and kept. They are all asked for at the start, so a street is not black when you walk into it
const paintings = new Map();
function painting(name, part) {
  const key = `${name}-${part}`;
  let t = paintings.get(key);
  if (!t) {
    t = texLoader.load(new URL(`art/${key}.jpg`, import.meta.url).href, undefined, undefined, (e) => { paintings.delete(key); console.error(`Suds & Thunder: ${key}.jpg did not load`, e); });
    t.encoding = T.sRGBEncoding; t.anisotropy = 4; KEEP(t);
    paintings.set(key, t);
  }
  return t;
}
// a painting has no doors of its own for the places you can go into: each gets its name in neon, and its light on the ground
function neonSign(text, color, x) {
  const g = new T.Group(), c = hex(color);
  const tex = canvasTexture(512, 128, (k, w, h) => {
    k.fillStyle = 'rgba(4,4,8,0.78)'; k.fillRect(10, 18, w - 20, h - 36);
    k.strokeStyle = c; k.lineWidth = 4; k.shadowColor = c; k.shadowBlur = 16; k.strokeRect(10, 18, w - 20, h - 36);
    k.font = '700 52px "Chakra Petch", sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle';
    k.fillStyle = c;
    for (let i = 0; i < 3; i++) k.fillText(text, w / 2, h / 2 + 2, w - 56);
    k.shadowBlur = 4; k.fillStyle = 'rgba(255,255,255,0.88)'; k.fillText(text, w / 2, h / 2 + 2, w - 56);
  });
  tex.encoding = T.sRGBEncoding;
  const sign = new T.Mesh(new T.PlaneGeometry(2.6, 0.65), new T.MeshBasicMaterial({map: tex, transparent: true, depthWrite: false, toneMapped: false}));
  sign.position.set(x, 2.75, -0.38); sign.userData.isSign = true;
  const pool = new T.Mesh(new T.PlaneGeometry(3, 1.5), new T.MeshBasicMaterial({map: puff(), color, transparent: true, opacity: 0.38, depthWrite: false, blending: T.AdditiveBlending}));
  pool.rotation.x = -Math.PI / 2; pool.position.set(x, 0.015, 0.55);
  g.add(sign, pool);
  return g;
}
// Mick's counter and what lies on it (RJ 12-24): every good is a small thing you can see; a price tag floats over it
// Mick's goods are real models made in Blender (tools/make_goods.py), loaded once and shared; each stands on the counter about 0.55 m big
const GOOD_FILE = {chicken: 'duck'}, GOOD_SIZE = {jacket: 0.9, knuckles: 0.55, boots: 0.5}, goodCache = {};
function loadGood(id) {
  const f = GOOD_FILE[id] || id;
  return goodCache[f] ||= new T.GLTFLoader().setMeshoptDecoder(window.MeshoptDecoder).loadAsync(new URL(`models/shop/${f}.glb`, import.meta.url).href).then((gl) => keepScene(gl.scene));
}
function goodMesh(id) {
  const holder = new T.Group(); holder.userData.mats = [];
  loadGood(id).then((src) => {
    const o = src.clone(true), b = new T.Box3().setFromObject(o), sz = b.getSize(new T.Vector3()), k = (GOOD_SIZE[id] || 0.6) / Math.max(sz.x, sz.y, sz.z, 0.1);
    o.scale.setScalar(k); const b2 = new T.Box3().setFromObject(o); o.position.set(-(b2.min.x + b2.max.x) / 2, -b2.min.y, -(b2.min.z + b2.max.z) / 2);
    o.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.roughness = Math.max(m.material.roughness ?? 0.6, 0.45); holder.userData.mats.push([m.material, m.material.color.clone()]); m.frustumCulled = false; } });
    holder.add(o);
  }).catch(() => {});
  return holder;
}
function priceTag(text, ok = true) {
  const tint = ok ? '#ffd23a' : '#9a8f84';
  const m = new T.Sprite(new T.SpriteMaterial({map: canvasTexture(160, 64, (c, w, h) => { c.fillStyle = ok ? 'rgba(40,22,8,.9)' : 'rgba(22,18,16,.9)'; c.fillRect(0, 0, w, h); c.strokeStyle = tint; c.lineWidth = 4; c.strokeRect(2, 2, w - 4, h - 4); c.fillStyle = tint; c.font = '700 34px "Chakra Petch", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 2); if (!ok) { c.strokeStyle = 'rgba(200,70,50,.9)'; c.lineWidth = 3; c.beginPath(); c.moveTo(14, h - 14); c.lineTo(w - 14, 14); c.stroke(); } }), transparent: true, depthTest: false})); m.scale.set(0.6, 0.24, 1); m.renderOrder = 7; m.userData.ok = ok; return m;
}
function woodTexture() {
  return canvasTexture(256, 64, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7a5232'); gr.addColorStop(1, '#4b2f1b'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '30,15,5' : '255,210,150'},${0.04 + Math.random() * 0.08})`; c.fillRect(Math.random() * w, Math.random() * h, 30 + Math.random() * 80, 1 + Math.random()); }
    c.fillStyle = 'rgba(0,0,0,.35)'; for (let x = 0; x < w; x += 64) c.fillRect(x, 0, 2, h); });
}
function apronTexture() {
  return canvasTexture(128, 160, (c, w, h) => { c.fillStyle = '#d9cfb6'; c.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(90,60,30,${Math.random() * 0.1})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2 + Math.random() * 3); }
    c.fillStyle = '#b9ac8c'; c.fillRect(14, 96, 42, 36); c.fillRect(w - 56, 96, 42, 36); c.strokeStyle = '#8a7b5a'; c.lineWidth = 2; c.strokeRect(14, 96, 42, 36); c.strokeRect(w - 56, 96, 42, 36);
    c.fillStyle = '#6b4a2a'; c.fillRect(0, 0, 10, 40); c.fillRect(w - 10, 0, 10, 40); c.fillStyle = 'rgba(160,40,30,.55)'; c.beginPath(); c.arc(70, 60, 11, 0, 7); c.fill(); });
}
const warm = (c) => new T.MeshBasicMaterial({map: puff(), color: c, transparent: true, opacity: 0.4, depthWrite: false, blending: T.AdditiveBlending});
function buildShopInterior(group, A, GOODS, mk) {
  const wood = new T.MeshLambertMaterial({map: woodTexture(), color: 0x6a4c3c}), top = new T.MeshLambertMaterial({color: 0x7a5a48, map: woodTexture()});
  const cx = A.length / 2 + 0.2, cw = A.length - 4.2;
  const counter = new T.Mesh(new T.BoxGeometry(cw, 0.95, 0.5), wood); counter.position.set(cx, 0.47, -0.05); group.add(counter);
  const slab = new T.Mesh(new T.BoxGeometry(cw + 0.2, 0.08, 0.66), top); slab.position.set(cx, 0.99, -0.02); group.add(slab);
  // warm light: a glow wall behind the goods, a lamp over each good, and one real light over the counter
  const wall = new T.Mesh(new T.PlaneGeometry(cw + 1.5, 2.6), warm(0xff9a40)); wall.position.set(cx, 1.9, -0.9); wall.material.opacity = 0.1; group.add(wall);
  
  // the ROOM: a warm wooden back wall with shelves of odd things (a painted placeholder), a plank floor, a curtain to the back room
  const rl = A.length + 6, wallH = 5.4, wallTex = new T.TextureLoader().load(new URL('art/shop-wall.jpg', import.meta.url).href);
  wallTex.wrapS = T.MirroredRepeatWrapping; wallTex.repeat.set(rl / (wallH * 2420 / 1024), 1); wallTex.encoding = T.sRGBEncoding;
  const roomWall = new T.Mesh(new T.PlaneGeometry(rl, wallH), new T.MeshBasicMaterial({map: wallTex, toneMapped: false})); roomWall.position.set(A.length / 2, wallH / 2 - 0.2, -1.3); group.add(roomWall);   // the painted shop wall: shelves, a window to the street, brick at the ends; the counter covers its plain lower part
  const floor = new T.Mesh(new T.PlaneGeometry(rl, 7), new T.MeshLambertMaterial({map: woodTexture(), color: 0x4a3c3a})); floor.rotation.x = -Math.PI / 2; floor.position.set(A.length / 2, 0.015, 1.9); floor.material.map.wrapS = floor.material.map.wrapT = T.RepeatWrapping; floor.material.map.repeat.set(rl / 2, 3); group.add(floor);
  { const geo = new T.PlaneGeometry(1.7, 2.9, 34, 1), pa = geo.attributes.position, col = []; for (let i = 0; i < pa.count; i++) { const f = Math.sin(pa.getX(i) * 15); pa.setZ(i, f * 0.1); const k = 0.55 + 0.45 * (f * 0.5 + 0.5); col.push(0.2 * k, 0.07 * k, 0.1 * k); } geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    const curtain = new T.Mesh(geo, new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide})); curtain.position.set(1.7, 1.5, -1.15); group.add(curtain);   // a dark cloth curtain with deep folds on a rod: the way to the back room
    const rod = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 1.9, 8), new T.MeshLambertMaterial({color: 0x1c1410})); rod.rotation.z = Math.PI / 2; rod.position.set(1.7, 2.98, -1.12); group.add(rod); }
  group.userData.goods = [];
  for (const [id, x] of A.goods || []) {
    const m = goodMesh(id); m.position.set(x, 1.03, 0.0); m.rotation.y = -0.25; m.userData.base = -0.25; group.add(m);
    const glow = new T.Mesh(new T.PlaneGeometry(1.5, 1.5), warm(0xffc070)); glow.position.set(x, 1.5, -0.4); glow.material.opacity = 0.12; group.add(glow);
    const t = priceTag('$' + GOODS[id].price); t.position.set(x, 1.16, 0.34); group.add(t); group.userData.goods.push({id, m, t, x, k: 1, glow, price: GOODS[id].price, gear: GOODS[id].gear});
  }
  // Mick: a middle-aged shopkeeper (the coach's build) in an apron and a flat cap with a towel on his shoulder, behind the counter, facing the street, really idling (the game's own idle animation)
  const mick = new T.Group(); group.add(mick); group.userData.mick = mick; mick.position.set(A.keeper ?? 8, 0, -0.3); { const step = new T.Mesh(new T.BoxGeometry(0.1, 0.1, 0.1), new T.MeshBasicMaterial({visible: false})); step.position.set(A.keeper ?? 8, 0, -0.3); group.add(step); group.userData.mickStep = step;
    const lamps = [];
    for (let i = 0; i < 3; i++) {   // three hanging lamps over the counter: warm amber, each with its own light and a glow cone
      const ml = new T.Group(); const pl = new T.PointLight(0xffa850, 0.55, 7, 1.3); pl.position.set(0, 2.5, 0.7); ml.add(pl);
      const cord = new T.Mesh(new T.CylinderGeometry(0.01, 0.01, 1.4, 6), new T.MeshBasicMaterial({color: 0x1a120c})); cord.position.set(0, 3.5, 0.7); ml.add(cord);
      const shade = new T.Mesh(new T.ConeGeometry(0.34, 0.26, 20, 1, true), new T.MeshBasicMaterial({color: 0x1d2a24, side: T.DoubleSide})); shade.position.set(0, 2.82, 0.7); ml.add(shade);
      const bulb = new T.Mesh(new T.SphereGeometry(0.08, 10, 8), new T.MeshBasicMaterial({color: 0xfff0c0})); bulb.position.set(0, 2.7, 0.7); ml.add(bulb);
      const cone = new T.Mesh(new T.PlaneGeometry(2.2, 2.2), warm(0xffc070)); cone.position.set(0, 2.0, 0.75); cone.material.opacity = 0.12; ml.add(cone);
      group.add(ml); lamps.push(ml);
    }
    const vio = new T.PointLight(0x7a55ff, 0.9, 9, 1.4); vio.position.set(A.keeper ?? 8, 2.2, -1.0); group.add(vio);   // the violet of the street through the window at the back
    group.userData.lamps = lamps; group.userData.violet = vio; }
  group.userData.live = [mick, group.userData.mickStep, group.userData.violet, ...group.userData.lamps, ...group.userData.goods.flatMap((q) => [q.m, q.t, q.glow])];
  const mp = mk(); mp.root.scale.setScalar(mp.scale * 1.1); mp.root.rotation.y = -Math.PI / 2; mick.add(mp.root); group.userData.mickP = mp;
  // (no apron or towel planes: they read as white boxes)
}
// two-bone arm IK in world space (any rig axes): the shoulder-elbow-wrist chain is bent so the wrist lands on `target`, the elbow towards `pole`
const MICK_IK = new URLSearchParams(location.search).get('mickik') === '1';   // the arm solver put one hand on the counter and the other at his belt: off; the counter hides his hands instead (he stands a little lower behind it)
const _a = new T.Vector3(), _b = new T.Vector3(), _c = new T.Vector3(), _d = new T.Vector3(), _q = new T.Quaternion(), _q2 = new T.Quaternion();
function aimBone(bone, child, want) {   // rotate `bone` so that the direction to `child` becomes `want` (world)
  bone.updateWorldMatrix(true, true); bone.getWorldPosition(_a); child.getWorldPosition(_b); _c.subVectors(_b, _a).normalize(); _d.copy(want).normalize();
  _q.setFromUnitVectors(_c, _d); bone.getWorldQuaternion(_q2); _q2.premultiply(_q);
  if (bone.parent) { bone.parent.getWorldQuaternion(_q); _q.invert(); _q2.premultiply(_q); }
  bone.quaternion.copy(_q2); bone.updateMatrixWorld(true);
}
function ikArm(up, fore, hand, target, pole) {
  up.updateWorldMatrix(true, true); const S = up.getWorldPosition(new T.Vector3()), E0 = fore.getWorldPosition(new T.Vector3()), H0 = hand.getWorldPosition(new T.Vector3());
  const l1 = S.distanceTo(E0), l2 = E0.distanceTo(H0), v = new T.Vector3().subVectors(target, S); let d = v.length(); const dir = v.clone().normalize(); d = Math.min(d, l1 + l2 - 0.01);
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), n = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
  const E = S.clone().add(dir.clone().multiplyScalar(a)).add(n.multiplyScalar(h)), tgt = S.clone().add(dir.clone().multiplyScalar(d));
  aimBone(up, fore, E.clone().sub(S)); aimBone(fore, hand, tgt.clone().sub(E));
}
// every frame in the shop: the good you stand at turns and grows, what you can't afford is dim and crossed, what you own leaves the shelf, Mick breathes and looks about
function shopUpdate(group, g, dt, time) {
  const st = group.userData; if (!st.goods) return;
  const poor = g.money;
  for (const it of st.goods) {
    const owned = it.gear && g.players.some((p) => (p.gear || []).includes(it.gear)); it.m.visible = it.t.visible = it.glow.visible = !owned; if (owned) continue;
    const near = g.players.some((p) => Math.abs(p.x + 0.8 - it.x) < 0.7), ok = poor >= it.price;
    const big = it.id === 'jacket'; it.k += ((near ? (big ? 1.2 : 1.45) : 1) - it.k) * Math.min(1, dt * 9); it.m.scale.setScalar(it.k); it.m.position.y = 1.03 + (it.k - 1) * (big ? 0.1 : 0.45);   // the big jacket is lifted less so its collar stays under the name card
    if (it.id === 'jacket') it.m.rotation.y = (near ? Math.sin(time * 1.5) * 0.26 : -0.2) ;   /* the jacket stays front to the camera, a gentle 15 degree swing */ else if (near) it.m.rotation.y += dt * 2.4; else it.m.rotation.y += (it.m.userData.base - it.m.rotation.y) * Math.min(1, dt * 6);
    it.t.position.y = 1.16; it.glow.material.opacity += ((near ? 0.45 : ok ? 0.12 : 0.03) - it.glow.material.opacity) * Math.min(1, dt * 8);
    if (it.t.userData.ok !== ok) { const t2 = priceTag('$' + it.price, ok), par = it.t.parent; t2.position.copy(it.t.position); par.add(t2); par.remove(it.t); it.t.material.map.dispose(); it.t = t2; }
    const dim = ok ? 1 : 0.4; for (const [mt, c0] of it.m.userData.mats) mt.color.setRGB(c0.r * dim, c0.g * dim, c0.b * dim);
  }
  const pl = g.players[0], camC = pl.x + 0.9;   // the camera looks 0.9 m to the hero's right: the goods stand to his right, not behind him
  if (st.mick) { { const gaps = [2.6, 4.3, 5.7, 8.2, 10.7, 12.0, 13.2]; let best = gaps[0], bd = 1e9; for (const x of gaps) { const d = Math.abs(x - (pl.x + 2.2)); if (d < bd) { bd = d; best = x; } } st.mickX = (st.mickX ?? st.mick.position.x) + (best - (st.mickX ?? st.mick.position.x)) * Math.min(1, dt * 2.5); } /* Mick stands in a gap between two goods, never behind one */ st.mick.position.x = st.mickX; st.mickStep.position.x = st.mickX; }
  if (st.lamps) st.lamps.forEach((l, i) => { l.position.x = camC + (i - 1) * 2.7; }); if (st.violet) st.violet.position.x = camC;
  if (st.mickP) { const a = st.mickP.actor, mode = new URLSearchParams(location.search).get('mick') || 'victory:0.3:0';
    if (!st.mickInit) { st.mickInit = true; a.reset(); if (mode !== 'reset') { const [nm, fr, sp] = mode.split(':'); a.play(nm, {fade: 0, from: +(fr || 0), speed: sp === undefined ? 1 : +sp}); } }
    // alive, not frozen: he breathes, shifts his weight a little and turns his head towards the hero (smoothed), nodding once on a sale
    { const hero = g.players[0], dxh = hero.x - st.mick.position.x, want = Math.max(-0.9, Math.min(0.9, -dxh * 0.35)); st.headY = (st.headY ?? want) + (want - (st.headY ?? want)) * Math.min(1, dt * 3);
      const br = Math.sin(time * 1.9), sway = Math.sin(time * 0.55), nod = st.nodT > 0 ? Math.sin((0.4 - st.nodT) / 0.4 * Math.PI) * 0.35 : 0, hy = st.headY;
      a.poseMod = (P) => { bendBone(P, 'Spine', 0.03 + br * 0.025, sway * 0.02, 0, 1); bendBone(P, 'Spine2', br * 0.02, 0, 0, 1); bendBone(P, 'Head', 0.05 + nod, hy, sway * 0.03, 1); bendBone(P, 'Neck', 0, hy * 0.4, 0, 1); }; }
    a.update(dt);
    { const B = a.bones, mp = st.mick.position, mx = mp.x; st.mickP.root.updateMatrixWorld(true);   // both hands lie on the counter, one each side of him
      if (MICK_IK && B.LeftArm && B.LeftForeArm && B.LeftHand && B.RightArm && B.RightForeArm && B.RightHand) { ikArm(B.LeftArm, B.LeftForeArm, B.LeftHand, new T.Vector3(mx + 0.25, 1.05, 0.06), new T.Vector3(0.8, -0.5, -0.5)); ikArm(B.RightArm, B.RightForeArm, B.RightHand, new T.Vector3(mx - 0.25, 1.05, 0.06), new T.Vector3(-0.8, -0.5, -0.5)); } }
    st.nodT = Math.max(0, (st.nodT || 0) - dt); st.mick.rotation.y = Math.sin(time * 0.45) * 0.06; st.mick.rotation.x = st.nodT > 0 ? Math.sin((0.4 - st.nodT) / 0.4 * Math.PI) * 0.14 : 0; st.mick.position.y = -0.3 + Math.sin(time * 1.8) * 0.007; }
}
// A DOOR to the next street: set into the wall in a dark frame, a rusty dented steel shutter with stickers and rain running down it (the neighbours' light on it), a lit stairway behind it in the next street's own colour
// when it is up, the next place's name on the lintel, a light, and an arrow beside it when it is open.
const DOORCOL = {spin: 0x35e6ff, market: 0xff4f9d, yards: 0xffa53a, ledger: 0x3dff6a, tower: 0xffdc9a, oddshop: 0xffd23a, laundry: 0x22e4ff, pit: 0xff2a20};
function steelTexture(seed) {
  let r = seed * 9301 + 49297; const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  return canvasTexture(128, 256, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2c313d'); gr.addColorStop(1, '#3a2c27'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 9) { c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, y, w, 2); c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(0, y + 2, w, 1); }   // the slats
    for (let i = 0; i < 26; i++) { const x = rnd() * w, y = rnd() * h, rr = 6 + rnd() * 20; const g2 = c.createRadialGradient(x, y, 0, x, y, rr); g2.addColorStop(0, `rgba(${120 + rnd() * 40},${60 + rnd() * 25},30,${0.25 + rnd() * 0.3})`); g2.addColorStop(1, 'rgba(120,60,30,0)'); c.fillStyle = g2; c.fillRect(x - rr, y - rr, rr * 2, rr * 2); }   // rust
    for (let i = 0; i < 7; i++) { const x = rnd() * w, y = rnd() * h, rw = 8 + rnd() * 18, rh = 5 + rnd() * 10; c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x, y, rw, rh); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(x, y, rw, 1); }   // dents
    for (const col of ['#ff4f9d', '#35e6ff', '#ffd23a']) { const x = 10 + rnd() * (w - 40), y = 30 + rnd() * (h - 70); c.save(); c.translate(x, y); c.rotate((rnd() - 0.5) * 0.5); c.fillStyle = col; c.globalAlpha = 0.7; c.fillRect(0, 0, 14 + rnd() * 12, 10 + rnd() * 8); c.globalAlpha = 0.5; c.fillStyle = '#000'; c.fillRect(3, 3, 8, 2); c.restore(); }   // stickers
    for (let i = 0; i < 18; i++) { const x = rnd() * w, y0 = rnd() * h * 0.6, len = 40 + rnd() * 120; const g3 = c.createLinearGradient(0, y0, 0, y0 + len); g3.addColorStop(0, 'rgba(190,215,255,0)'); g3.addColorStop(0.3, 'rgba(190,215,255,.28)'); g3.addColorStop(1, 'rgba(190,215,255,0)'); c.fillStyle = g3; c.fillRect(x, y0, 1.5, len); }   // rain running down
  });
}
function corridorTexture(colorHex) {
  const col = hex(colorHex);
  return canvasTexture(128, 256, (c, w, h) => {
    c.fillStyle = '#05050a'; c.fillRect(0, 0, w, h);
    const g1 = c.createRadialGradient(w / 2, h * 0.55, 4, w / 2, h * 0.55, h * 0.6); g1.addColorStop(0, col); g1.addColorStop(0.25, col + '88'); g1.addColorStop(1, 'rgba(5,5,10,0)'); c.fillStyle = g1; c.fillRect(0, 0, w, h);   // the lit far end
    for (let i = 0; i < 9; i++) { const y = h * 0.62 + i * i * 2.6 + i * 6, k = 0.25 + i * 0.1; c.fillStyle = `rgba(0,0,0,${0.55 + i * 0.03})`; c.fillRect(w / 2 - w * 0.5, y, w, 3); c.fillStyle = col + '55'; c.fillRect(w / 2 - w * (0.12 + i * 0.05), y + 3, w * (0.24 + i * 0.1), 2); }   // stairs coming down towards you
    c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(0, 0, w * 0.12, h); c.fillRect(w * 0.88, 0, w * 0.12, h);
  });
}
function makeDoor(d) {
  const grp = new T.Group(), W = 1.7, H = 2.35, z = -0.36, col = DOORCOL[d.to] || 0x22e4ff, seed = d.to.length * 7 + (d.side > 0 ? 3 : 11);
  const shade = new T.Mesh(new T.PlaneGeometry(W + 1.4, H + 1.0), new T.MeshBasicMaterial({map: puff(), color: 0x000000, transparent: true, opacity: 0.75, depthWrite: false})); shade.position.set(0, H / 2, z - 0.005);   // the wall round it is in shadow: it is set in
  const corridor = new T.Mesh(new T.PlaneGeometry(W, H), new T.MeshBasicMaterial({map: corridorTexture(col), toneMapped: false})); corridor.position.set(0, H / 2, z);
  const frame = (w, h, x, y, c = 0x17141c) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({color: c, toneMapped: false})); m.position.set(x, y, z + 0.012); return m; };
  const lit = new T.Mesh(new T.PlaneGeometry(W + 0.2, 0.06), new T.MeshBasicMaterial({color: col, toneMapped: false})); lit.position.set(0, H + 0.2, z + 0.02);
  const shutterGeo = new T.PlaneGeometry(W - 0.04, H - 0.04); shutterGeo.translate(0, -(H - 0.04) / 2, 0);
  const shutter = new T.Mesh(shutterGeo, new T.MeshBasicMaterial({map: steelTexture(seed), toneMapped: false})); shutter.position.set(0, H, z + 0.03);
  const glow = new T.Mesh(new T.PlaneGeometry(W - 0.04, H - 0.04), new T.MeshBasicMaterial({map: puff(), color: d.side > 0 ? 0xff4f9d : 0x35e6ff, transparent: true, opacity: 0.22, depthWrite: false, blending: T.AdditiveBlending})); glow.position.set(0, H / 2, z + 0.035);   // the neighbours' neon on the steel
  const halo = new T.Mesh(new T.PlaneGeometry(3.2, 3.4), new T.MeshBasicMaterial({map: puff(), color: col, transparent: true, opacity: 0.25, depthWrite: false, blending: T.AdditiveBlending})); halo.position.set(0, H * 0.6, z + 0.05);
  const arrow = new T.Mesh(new T.PlaneGeometry(0.7, 0.5), new T.MeshBasicMaterial({map: canvasTexture(128, 96, (c, w, h) => { c.fillStyle = '#7dffb0'; c.shadowColor = '#7dffb0'; c.shadowBlur = 12; c.beginPath(); c.moveTo(14, 26); c.lineTo(70, 26); c.lineTo(70, 8); c.lineTo(114, 48); c.lineTo(70, 88); c.lineTo(70, 70); c.lineTo(14, 70); c.closePath(); c.fill(); }), transparent: true, depthWrite: false, toneMapped: false}));
  arrow.position.set(d.side * (W / 2 + 0.75), 1.25, z + 0.05); arrow.scale.x = d.side > 0 ? 1 : -1;
  grp.add(shade, corridor, frame(0.2, H + 0.25, -W / 2 - 0.1, H / 2 + 0.05), frame(0.2, H + 0.25, W / 2 + 0.1, H / 2 + 0.05), frame(W + 0.5, 0.22, 0, H + 0.1), shutter, glow, lit, halo, arrow);
  const sign = neonSign(AREAS[d.to].name.toUpperCase(), col, 0); sign.children[0].position.set(0, H + 0.5, z + 0.03); sign.children[0].scale.set(0.78, 0.78, 1); sign.children[0].userData.isSign = false; grp.add(sign);   // on the lintel, inside the picture
  grp.position.x = d.x; grp.userData = {shutter, arrow, halo, glow, open: 0, d, shake: 0, baseX: d.x, H};
  return grp;
}
const black = new T.MeshBasicMaterial({color: 0x000000, toneMapped: false});
// a strip of `map` mirrored over its own edge at height `edge`, going `dir` (1 up, -1 down) for `h` metres and fading to black
function fadeOut(map, W, x, edge, h, dir, v0, v1) {
  const geo = new T.PlaneGeometry(W, h, 1, 6), pos = geo.attributes.position, uv = geo.attributes.uv, col = [];
  for (let i = 0; i < pos.count; i++) {
    const far = 0.5 + dir * pos.getY(i) / h, k = (1 - far) ** 2.2;
    uv.setY(i, v0 + (v1 - v0) * far); col.push(k, k, k);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  const m = new T.Mesh(geo, new T.MeshBasicMaterial({map, vertexColors: true, side: T.DoubleSide, toneMapped: false}));
  m.position.set(x + W / 2, edge + dir * h / 2, -0.45);
  return m;
}
// calm dark wet paving: slabs of blue-grey stone with dark joints, a faint wet sheen and soft streaks of the street's lamps (amber and green), tiling sideways
function wetStone() {
  const t = canvasTexture(512, 256, (c, w, h) => {
    let r = 91; const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
    c.fillStyle = '#07090c'; c.fillRect(0, 0, w, h);
    const top = 30, rows = 4, sw = 128, rh = (h - top) / rows;
    for (let j = 0; j < rows; j++) { const y = top + j * rh, off = (j % 2) * sw / 2; for (let x = -sw; x < w + sw; x += sw) { const v = 10 + Math.floor(rnd() * 9); c.fillStyle = `rgb(${v},${v + 2},${v + 6})`; c.fillRect(x + off + 3, y + 3, sw - 6, rh - 6); } }
    for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${rnd() < 0.6 ? '0,0,0' : '110,130,160'},${rnd() * 0.06})`; c.fillRect(rnd() * w, top + rnd() * (h - top), 1 + rnd() * 3, 1 + rnd() * 2); }
    for (const [x, col] of [[60, '255,180,70'], [190, '70,230,150'], [330, '255,200,110'], [450, '70,200,230']]) { const g = c.createLinearGradient(0, top, 0, h); g.addColorStop(0, `rgba(${col},0.0)`); g.addColorStop(0.3, `rgba(${col},0.12)`); g.addColorStop(1, `rgba(${col},0.0)`); c.fillStyle = g; c.fillRect(x - 12, top, 24, h - top); }
    // the kerb: a pale lip, then its dark vertical face, then a shadow on the paving below it
    c.fillStyle = '#39414c'; c.fillRect(0, 0, w, 5); c.fillStyle = '#161b22'; c.fillRect(0, 5, w, 19); c.fillStyle = '#0a0d11'; c.fillRect(0, 24, w, 6);
    const sh = c.createLinearGradient(0, top, 0, h); sh.addColorStop(0, 'rgba(0,0,0,0.0)'); sh.addColorStop(1, 'rgba(0,0,0,.45)'); c.fillStyle = sh; c.fillRect(0, top, w, h - top);
  });
  t.encoding = T.sRGBEncoding; return t;
}
function paintedArea(id, L) {
  const g = new T.Group(), name = PAINTED[id], PX = ART_PX[name] || 994, W = 11.9 * PX / 1144, span = L + 60, from = -30;
  const wallT = painting(name, 'wall'), groundT = name === 'ledger' ? wetStone() : painting(name, 'ground');   // Ledger Row's painted pavement was a blotchy rust and turquoise pattern: calm dark wet paving instead
  // the art is cut so its right edge runs on into its left: the copies simply butt up
  for (let x = from, i = 0; x < from + span; x += W, i++) {
    const wall = new T.Mesh(new T.PlaneGeometry(W, W * 512 / PX), new T.MeshBasicMaterial({map: wallT, side: T.DoubleSide, toneMapped: false}));
    wall.position.set(x + W / 2, W * 512 / PX / 2, -0.45);
    // the pavement is painted too: it hangs below the wall as one backdrop, and the fighters stand in front of it
    const floor = new T.Mesh(new T.PlaneGeometry(W, 4.2), new T.MeshBasicMaterial({map: groundT, side: T.DoubleSide, toneMapped: false}));
    floor.position.set(x + W / 2, -2.1, -0.45);
    g.add(wall, floor);
    // past the painting's top and bottom it carries on, mirrored, into the dark: a phone held upright sees a lot of both
    const H = W * 512 / PX;
    g.add(fadeOut(wallT, W, x, H, H * 0.62, 1, 1, 0.38), fadeOut(groundT, W, x, -4.2, 2.6, -1, 0, 1));
  }
  { const H0 = W * 512 / PX, dark = new T.Mesh(new T.PlaneGeometry(span, 40), black), deep = new T.Mesh(new T.PlaneGeometry(span, 40), black);   // two black planes for the whole street, not two per copy
    dark.position.set(from + span / 2, H0 * 1.62 + 20, -0.45); deep.position.set(from + span / 2, -6.8 - 20, -0.45); g.add(dark, deep); }
  const A = AREAS[id];
  for (const [sid, x] of A.shops || []) g.add(neonSign(SHOP_SIGNS[sid][0], SHOP_SIGNS[sid][1], x));
  if (A.rest != null) g.add(neonSign(THEMES[id].rest, id === 'ledger' ? 0x3dff6a : 0xffa53a, A.rest));
  for (const [to, x] of doorList(A)) g.add(neonSign(to === 'oddshop' ? 'ODD GOODS' : A.inside ? 'STREET' : 'BACK ROOM', to === 'oddshop' ? 0xffd23a : 0x22e4ff, x));   // a door you can walk through
  weather(g, wallT, W, from, span, LAMPS[name], PX, INDOORS.includes(name));
  return {group: g, sky: ['#05060a', '#0b0a10']};
}

// ---- the air over a painted street: neon in the wet, god rays, drifting fog, steam from the gutters, rain on the ground, lightning
let puffTex = null;
function puff() {
  return puffTex ||= keepTex(canvasTexture(128, 128, (c) => {
    const gr = c.createRadialGradient(64, 64, 2, 64, 64, 63);
    gr.addColorStop(0, 'rgba(255,255,255,0.85)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
  }));
}
// where the light comes from on one copy of the painting: how far across (0..1), how high (m), colour, strength
const LAMPS = {
  spin: [[0.702, 3.8, 0x35e6ff, 0.9], [0.537, 3.7, 0xff4f9d, 0.7], [0.826, 3.7, 0xff4f9d, 0.7], [0.297, 4.9, 0xff4f9d, 0.8], [0.650, 1.8, 0x6fd8ff, 0.8], [0.134, 2.6, 0xff3030, 0.5]],
  'meat-row': [[0.264, 1.9, 0xff4f9d, 1], [0.099, 4.3, 0xff4f9d, 0.8], [0.639, 2.6, 0xffa53a, 1], [0.787, 1.1, 0xffa53a, 0.9], [0.96, 3.6, 0x35e6ff, 0.9], [0.045, 4.9, 0xffa53a, 0.6]],
  docks: [[0.297, 3.5, 0xffa53a, 1], [0.713, 3.5, 0xffa53a, 1], [0.522, 2.2, 0x35e6ff, 0.8], [0.901, 2.3, 0xffa53a, 0.7]],
  ledger: [[0.09, 3.6, 0xffb03a, 0.8], [0.25, 3.4, 0x3dff6a, 0.7], [0.60, 3.6, 0xff9a3a, 0.8], [0.82, 3.6, 0xff9a3a, 0.7]],
  tower: [[0.25, 4.4, 0xffdc9a, 0.55], [0.75, 4.4, 0xffdc9a, 0.55]],
  pit: [[0.03, 3.3, 0xff2a20, 0.9], [0.51, 3.3, 0xff2a20, 0.9]],
};
const name_steam = (indoors) => indoors ? [] : [0.18, 0.62];
// RJ 12-23 (speed): a phone pays for every separate object. Every glow, ray, steam puff, fog bank and ripple of a street is a quad in ONE mesh per kind (position and colour rewritten each frame).
class QuadBatch {
  constructor(n, map, blending, order) {
    this.n = n; this.pos = new Float32Array(n * 12); this.col = new Float32Array(n * 16);
    const uv = new Float32Array(n * 8), idx = new Uint32Array(n * 6);
    for (let i = 0; i < n; i++) { uv.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8); idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); }
    const geo = new T.BufferGeometry(), pa = new T.BufferAttribute(this.pos, 3), ca = new T.BufferAttribute(this.col, 4); pa.setUsage(T.DynamicDrawUsage); ca.setUsage(T.DynamicDrawUsage);
    geo.setAttribute('position', pa); geo.setAttribute('color', ca); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setIndex(new T.BufferAttribute(idx, 1));
    this.pa = pa; this.ca = ca;
    this.mesh = new T.Mesh(geo, new T.MeshBasicMaterial({map, vertexColors: true, transparent: true, depthWrite: false, blending, toneMapped: false}));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
    for (let i = 0; i < n; i++) this.set(i, 0, -999, 0, 0, 0, 0, false, 0, 0, 0, 0);
  }
  set(i, x, y, z, sx, sy, rot, flat, r, g, b, a) {
    const c = Math.cos(rot), sn = Math.sin(rot), P = this.pos, o = i * 12, k = [-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5];
    for (let v = 0; v < 4; v++) { const lx = k[v * 2] * sx, ly = k[v * 2 + 1] * sy, rx = lx * c - ly * sn, ry = lx * sn + ly * c; P[o + v * 3] = x + rx; P[o + v * 3 + 1] = flat ? y : y + ry; P[o + v * 3 + 2] = flat ? z - ry : z; }
    const q = i * 16; for (let v = 0; v < 4; v++) { this.col[q + v * 4] = r; this.col[q + v * 4 + 1] = g; this.col[q + v * 4 + 2] = b; this.col[q + v * 4 + 3] = a; }
  }
  commit() { this.pa.needsUpdate = true; this.ca.needsUpdate = true; }
}
const rgbOf = (c) => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
function weather(g, wallT, W, from, span, lamps, PX, indoors) {
  g.userData.indoors = indoors;
  const H = W * 512 / PX, tick = [], clock = {value: 0};
  const phone = matchMedia('(pointer: coarse)').matches;
  // the painting again, upside down in the water, moving with the ripples
  const wet = new T.ShaderMaterial({transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    uniforms: {map: {value: wallT}, t: clock},
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform float t; varying vec2 vUv;
      void main(){
        float d = 1.0 - vUv.y;
        vec2 uv = vec2(vUv.x, d * 0.72);
        uv.x += sin(vUv.y * 46.0 + t * 2.3) * 0.006 * (0.4 + d) + sin(vUv.y * 17.0 - t * 1.4) * 0.008 * d;
        uv.y += sin(vUv.x * 60.0 + t * 1.8) * 0.006;
        vec3 c = (texture2D(map, uv).rgb + texture2D(map, uv + vec2(0.0, 0.025)).rgb + texture2D(map, uv + vec2(0.0, 0.055)).rgb) / 3.0;
        float lum = dot(c, vec3(0.3, 0.55, 0.15));
        float a = smoothstep(0.04, 0.3, lum) * (1.0 - d * 0.82);
        gl_FragColor = vec4(c * c * 3.4 * a, 1.0);
      }`});
  const copies = []; for (let x = from; x < from + span; x += W) copies.push(x);
  const nLamp = copies.length * lamps.length, nSteam = indoors ? 0 : copies.length * 2 * (phone ? 4 : 7), nFog = phone ? 6 : 14, nRing = indoors ? 0 : phone ? 14 : 46;
  const addB = new QuadBatch(nLamp * 2, puff(), T.AdditiveBlending, 3), norB = new QuadBatch(nSteam + nFog, puff(), T.NormalBlending, 2);
  const ringTex = canvasTexture(64, 64, (c) => { c.strokeStyle = 'rgba(210,225,255,0.9)'; c.lineWidth = 3; c.beginPath(); c.arc(32, 32, 27, 0, 7); c.stroke(); });
  const ringB = new QuadBatch(Math.max(1, nRing), ringTex, T.AdditiveBlending, 3);
  g.add(addB.mesh, norB.mesh, ringB.mesh);
  const lampList = g.userData.lampList = [];
  for (const x of copies) {
    const m = new T.Mesh(new T.PlaneGeometry(W, 3.4), wet);
    m.position.set(x + W / 2, -0.28 - 1.7, -0.43);
    g.add(m);
    for (const [u, h, color, power] of lamps) lampList.push({lx: x + W * (PX === 994 ? (u * 1144 / 994) % 1 : u), h, rgb: rgbOf(color), power});
  }
  const steamList = []; for (const x of copies) for (const u of name_steam(indoors)) for (let k = 0; k < (phone ? 4 : 7); k++) steamList.push({gx: x + W * u, u, k, off: k / (phone ? 4 : 7)});
  const fogList = []; for (let k = 0; k < nFog; k++) { const front = k % 3 === 0; fogList.push({k, front, rgb: rgbOf(front ? 0x8d93a8 : 0x9a7f9c), op: front ? 0.09 : 0.16, z: front ? DEPTH + 1.2 : -0.2 + (k % 4) * 0.1, speed: 0.18 + (k % 5) * 0.05, base: from + k * span / nFog}); }
  const rings = []; for (let k = 0; k < nRing; k++) rings.push({off: Math.random(), dx: Math.random(), dz: Math.random(), cycle: -1});
  // lightning, now and then
  const flash = new T.Mesh(new T.PlaneGeometry(span, H * 3), new T.MeshBasicMaterial({color: 0xcfe0ff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending}));
  flash.position.set(from + span / 2, H, -0.4); g.add(flash);
  g.userData.weather = (t, camX) => {
    clock.value = t;
    // the lights nearer than 22 m to the camera are drawn, the rest sit parked
    let qi = 0;
    for (const L of lampList) {
      const near = Math.abs(L.lx - camX) < 22, seed = L.lx * 1.7, f = Math.sin(t * 7 + seed) * Math.sin(t * 2.3 + seed * 2) > 0.86 ? 0.35 : 1;   // neon never burns quite steady
      if (near) { addB.set(qi++, L.lx + Math.sin(0.16) * 0, L.h * 0.55, 0.15, 2.6, L.h * 2.4, 0.16, false, ...L.rgb, (0.17 + 0.05 * Math.sin(t * 1.3 + seed)) * L.power * f); addB.set(qi++, L.lx, L.h * 0.72, -0.35, 3.4, 2.6, 0, false, ...L.rgb, 0.24 * L.power * f); }
    }
    for (; qi < addB.n; qi++) addB.set(qi, 0, -999, 0, 0, 0, 0, false, 0, 0, 0, 0);
    addB.commit();
    let ni = 0;
    for (const S of steamList) { if (Math.abs(S.gx - camX) > 22) continue; const a = (t * 0.17 + S.off + S.u) % 1; norB.set(ni++, S.gx + Math.sin(a * 4 + S.k) * 0.35 + a * 0.7, a * 3.4, -0.7 + a * 0.3, 0.7 + a * 2.6, 0.7 + a * 2.6, 0, false, 0.725, 0.76, 0.81, Math.sin(a * Math.PI) * 0.3); }
    for (const F of fogList) norB.set(ni++, from + ((F.base - from + t * F.speed) % span), 0.55 + Math.sin(t * 0.4 + F.k) * 0.2, F.z, 9, 2.4, 0, false, ...F.rgb, F.op);
    for (; ni < norB.n; ni++) norB.set(ni, 0, -999, 0, 0, 0, 0, false, 0, 0, 0, 0);
    norB.commit();
    for (let i = 0; i < nRing; i++) {
      const r = rings[i], u = t * 1.4 + r.off, c = Math.floor(u), a = u - c;
      if (c !== r.cycle) { r.cycle = c; r.dx = Math.random(); r.dz = Math.random(); }
      const sc = 0.1 + a * 0.75; ringB.set(i, camX - 9 + r.dx * 18, 0.02, -0.2 + r.dz * (DEPTH + 2.6), sc, sc, 0, true, 1, 1, 1, (1 - a) * 0.34);
    }
    if (nRing) ringB.commit();
    const s = t % 17;
    flash.material.opacity = indoors ? 0 : s < 0.09 || (s > 0.22 && s < 0.3) ? 0.2 : s < 0.6 ? Math.max(0, 0.07 - s * 0.12) : 0;
  };
}

function buildArea(id) {
  if (PAINTED[id]) return paintedArea(id, AREAS[id].length);
  const A = AREAS[id], th = THEMES[id], g = new T.Group(), r = seeded(id.length * 7919 + 13);
  const L = A.length;
  const ground = (color, z0, z1, y) => { const m = new T.Mesh(new T.PlaneGeometry(L + 60, z1 - z0), toon(color)); m.receiveShadow = true; m.rotation.x = -Math.PI / 2; m.position.set(L / 2, y, (z0 + z1) / 2); g.add(m); };
  ground(th.walk, -3, DEPTH + 0.55, 0);
  ground(th.road, DEPTH + 0.55, DEPTH + 14, -0.12);
  part(g, box(), mix(th.walk, 0x000000, 0.25), [L + 60, 0.14, 0.18], [L / 2, -0.05, DEPTH + 0.62], 0);
  for (let x = -20; x < L + 25; x += 2.4) part(g, box(), mix(th.walk, 0x000000, 0.18), [0.05, 0.02, DEPTH + 1.1], [x, 0.012, (DEPTH - 0.5) / 2], 0);
  for (let x = -20; x < L + 25; x += 4.5) part(g, box(), 0xf2e8c9, [1.9, 0.02, 0.16], [x, -0.1, DEPTH + 4.2], 0);
  // the row of buildings, with the shops and the rest spot at their places
  const special = [], bk = new Bricks(), edges = [];
  for (const [sid, x] of A.shops || []) special.push({x, sign: SHOP_SIGNS[sid][0], door: SHOP_SIGNS[sid][1]});
  if (A.rest != null) special.push({x: A.rest, sign: th.rest, door: id === 'ledger' ? 0x2a9d4a : 0x1fb5ab});
  let x = -12, i = 0;
  while (x < L + 14) {
    let w = 5 + r() * 3, sp = special.find((s) => s.x > x - 1 && s.x < x + w + 3);
    if (sp) {
      if (sp.x - 3 > x + 2) { w = sp.x - 3 - x; sp = null; }
      else { w = sp.x + 3.2 - x; special.splice(special.indexOf(sp), 1); }
    }
    const h = (th.tall ? 8 : 5.75) + r() * (th.tall ? 5 : 2.5);
    front(bk, g, x, w, h, th.walls[i % th.walls.length], th.lit, sp ? sp.sign : th.signs[i % th.signs.length], r, sp && sp.door, th.awnings, th.neon);
    edges.push(x);
    if (sp) {   // a doormat of light shows where to stand
      const mat = new T.Mesh(new T.PlaneGeometry(2.6, 1.25), new T.MeshBasicMaterial({color: 0xfff2a8, transparent: true, opacity: 0.38, depthWrite: false}));
      mat.rotation.x = -Math.PI / 2; mat.position.set(sp.x, 0.025, 0.62); g.add(mat);
      (g.userData.mats ||= []).push(mat);
    }
    x += w; i++;
  }
  // paving slabs and the kerb
  for (let px = -20; px < L + 25; px += 0.5) {
    bk.add(px + 0.25, -0.1, DEPTH + 0.68, 0.48, 0.26, 0.26, mix(th.walk, 0x000000, 0.22));
    if (r() < 0.14) bk.add(px, 0.015, r() * DEPTH, 0.5, 0.03, 0.5, mix(th.walk, r() < 0.5 ? 0xffffff : 0x000000, 0.1));
    if (r() < 0.05) bk.add(px, 0.06, 0.1 + r() * 0.2, 0.14, 0.14, 0.14, [0x6b9a4f, 0x5d8a4a][Math.floor(r() * 2)]);
  }
  // far skyline
  for (let k = -3; k < L / 4 + 6; k++) {
    const h = 9 + r() * 14;
    part(g, box(), mix(th.walls[1], 0x1a1030, 0.6), [3 + r() * 2.5, h, 2], [k * 4.4, h / 2, -13 - r() * 6], 0);
  }
  // lamp posts stand where two buildings meet, clear of the signs
  for (let k = 1; k < edges.length; k += 2) {
    const px = edges[k], pz = FRONT + 0.3;
    for (let y = 0; y < 15; y++) bk.add(px, y * B + B / 2, pz, 0.14, B, 0.14, 0x3b3540);
    bk.add(px, 4.26, pz, 0.56, 0.2, 0.56, 0x17171d);
    const bulb = new T.Mesh(box(), new T.MeshBasicMaterial({color: 0xffc46b})); bulb.scale.set(0.42, 0.42, 0.42); bulb.position.set(px, 3.95, pz); g.add(bulb);
    const pool = new T.Mesh(new T.PlaneGeometry(5.2, 4.6), new T.MeshBasicMaterial({map: glowTex(), color: 0xff9d3b, transparent: true, opacity: 0.22, depthWrite: false, blending: T.AdditiveBlending}));
    pool.rotation.x = -Math.PI / 2; pool.position.set(px, 0.03, pz + 1.6); g.add(pool);
  }
  g.add(bk.mesh(r));
  if (th.containers) for (let px = 6; px < L; px += 14) {
    const c = [0xbc4749, 0x2f6690, 0xe09f3e, 0x3a7d44][Math.floor(r() * 4)];
    part(g, box(), c, [4.6, 1.9, 1.3], [px, 0.95, -0.62], 0.03);
    for (let k = -4; k <= 4; k++) part(g, box(), mix(c, 0x000000, 0.25), [0.1, 1.7, 0.05], [px + k * 0.48, 0.95, 0.06], 0);
  }
  // cables sagging between the buildings
  const cables = new Bricks();   // one mesh for all of them: a phone pays for every separate object
  for (let px = 1; px < L; px += 7) for (let k = 0; k < 8; k++) cables.add(px + k * 0.78, 5.45 - Math.sin((k + 0.5) / 8 * Math.PI) * 0.55, -0.4, 0.8, 0.035, 0.035, 0x07070a);
  g.add(cables.mesh(r));
  landmark(g, id, LANDMARK_X[id]);
  // exits
  const arrow = (ax, dir) => {
    const a = new T.Group(); a.position.set(ax, 0, FRONT + 0.3);
    part(a, tube(), 0x2b2b3a, [0.07, 2.6, 0.07], [0, 1.3, 0], 0.02);
    const to = dir > 0 ? A.right : A.left;
    const tex = canvasTexture(256, 96, (c, w, h) => {
      c.fillStyle = '#07070b'; c.fillRect(0, 0, w, h); c.strokeStyle = th.neon[1]; c.lineWidth = 4; c.strokeRect(5, 5, w - 10, h - 10);
      c.fillStyle = th.neon[1]; c.textAlign = 'center'; c.textBaseline = 'middle';
      const txt = AREAS[to].name.toUpperCase(), words = txt.split(' ');
      c.font = '900 30px "Chakra Petch", sans-serif';
      c.fillText(dir > 0 ? words[0] + '  ▶' : '◀  ' + words[0], w / 2, 32, w - 24); c.fillText(words.slice(1).join(' '), w / 2, 67, w - 24);
    });
    const p = new T.Mesh(new T.PlaneGeometry(2.3, 0.86), new T.MeshBasicMaterial({map: tex, side: T.DoubleSide}));
    p.position.set(0, 2.95, 0); a.add(p); g.add(a);
  };
  if (A.right) arrow(L - 1.6, 1);
  if (A.left) arrow(1.6, -1);
  return {group: g, sky: th.sky};
}

export class View {
  constructor(canvas, clips, cast) {
    this.clips = clips; this.cast = cast; this.feel = createImpact(); this.fx = null;
    this.touch = matchMedia('(pointer: coarse)').matches;
    this.r = new T.WebGLRenderer({canvas, antialias: !this.touch, powerPreference: 'high-performance'});
    this.r.outputEncoding = T.sRGBEncoding;
    this.scene = new T.Scene();
    this.cam = new T.PerspectiveCamera(30, 1, 0.5, 120);
    // night: a cold fill, a sodium key light from the left and a magenta rim from the right; soft shadows where the machine can afford them
    this.scene.add(LOOK_OLD ? new T.HemisphereLight(0x78b4ff, 0x9a2f7a, 0.82) : new T.HemisphereLight(0x8aa0d8, 0x4a2250, 0.5));   // 12-24: the figures were milky; a lower, less blue fill keeps their blacks as deep as the street's   // cold from the shop windows above, magenta from the alley below: dark fighters stay readable against dark walls (no extra light pass)
    const rim = this.rim = new T.DirectionalLight(0xff3b8a, 0.5); rim.position.set(6, 4, 2); rim.target.position.set(0, 1, 2);
    if (!this.touch) this.scene.add(rim, rim.target);   // a second light is a second pass over every pixel: not on a phone
    const sun = this.sun = new T.DirectionalLight(0xffb066, 0.88); sun.position.set(-5, 9, 7);
    this.scene.add(sun, sun.target);
    if (!matchMedia('(pointer: coarse)').matches) {
      this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFSoftShadowMap;
      sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
      Object.assign(sun.shadow.camera, {left: -11, right: 11, top: 8, bottom: -4, near: 1, far: 30}); sun.shadow.camera.updateProjectionMatrix();
    }
    this.puppets = new Map(); this.objs = new Map(); this.coins = new Map(); this.sparks = []; this.area = null; this.areaId = null;
    this.loadEffects();
    this.camX = null; this.shake = 0; this.v = new T.Vector3(); this.camMode = this.touch ? 'C' : 'A'; this.tallFar = 0.8;
    this.close = false; this.shot = null; this.zoom = 1; this.lookX = null;
    for (const name of new Set(Object.values(PAINTED))) { painting(name, 'wall'); painting(name, 'ground'); }
    this.debris = new Debris(matchMedia('(pointer: coarse)').matches ? 700 : 2600);
    this.loose = new T.InstancedMesh(cube(), new T.MeshLambertMaterial(), this.debris.cap);
    this.loose.frustumCulled = false; this.loose.castShadow = true; this.loose.receiveShadow = true;
    for (let i = 0; i < this.debris.cap; i++) { this.loose.setMatrixAt(i, tmpM.makeScale(0, 0, 0)); this.loose.setColorAt(i, tmpC.setHex(0)); }
    this.scene.add(this.loose);
    this.cloth = new Cloth(T); this.scene.add(this.cloth.mesh); this.clothV = [new T.Vector3(), new T.Vector3(), new T.Vector3()];   // loose strips (headband tails): view only
    this.resize();
  }
  // an arm or a leg that has given out comes apart where it is; one that has been healed is whole again
  limbs(p, f) {
    for (const limb of ['armR', 'armL', 'legR', 'legL']) {
      const gone = f.limbs[limb] <= 0;
      if (!!p.off[limb] === gone) continue;
      p.off[limb] = gone;
      const side = limb.slice(3), names = limb.startsWith('arm') ? ['upper' + side, 'fore' + side] : ['thigh' + side, 'shin' + side];
      for (const name of names) {
        const k = p.parts[name];
        k.mesh.visible = !gone;
        if (!gone) { k.alive.fill(1); paint(k.mesh, k.vox, k.skin, exposed(k.vox, k.alive)); continue; }
        p.root.updateMatrixWorld(true);
        const w = new T.Vector3(), size = KINDS[f.kind].size, shown = exposed(k.vox, k.alive);
        for (let n = 0; n < shown.length; n += 7) {
          const c = shown[n];
          w.fromArray(k.vox.pos, c * 3); k.mesh.localToWorld(w);
          const i = this.debris.add(w.x, w.y, w.z, k.vox.size * size, painted(k.vox, k.skin, c), f.face * -1, 3.2);
          this.loose.setColorAt(i, tmpC.setHex(this.debris.color[i]).convertSRGBToLinear());
        }
        k.alive.fill(0);
        this.loose.instanceColor.needsUpdate = true; this.looseDirty = true;
        this.shake = Math.max(this.shake, 0.28);
      }
    }
  }
  // a blow: the nearest cubes come off the fighter and join the loose ones
  knockOff(e, f) {
    const p = this.puppets.get(e.id);
    if (!p || !f) return;
    const size = KINDS[f.kind].size;
    p.root.updateMatrixWorld(true);
    const zone = p.parts[e.zone] && p.parts[e.zone].mesh.visible ? p.parts[e.zone] : p.parts.torso;
    // the blow lands on the near side of that part, somewhere along it
    const i0 = Math.floor(Math.random() * zone.vox.count) * 3;
    const at = zone.mesh.localToWorld(new T.Vector3().fromArray(zone.vox.pos, i0));
    at.x -= (e.dir || 1) * 0.1 * size; at.z += 0.08 * size;
    const list = Object.values(p.parts).filter((k) => k.mesh.visible);
    const as = (k) => ({vox: k.vox, alive: k.alive, toLocal: (pt) => k.mesh.worldToLocal(pt.clone()).toArray()});
    const n = blowSize(e.amount), on = knock([as(zone)], at, Math.ceil(n * 0.75)).map((o) => ({part: list.indexOf(zone), n: o.n}));
    const off = [...on, ...knock(list.map(as), at, n - on.length)];
    const touched = new Set(), w = new T.Vector3();
    for (const {part, n} of off) {
      const k = list[part]; touched.add(k);
      w.fromArray(k.vox.pos, n * 3); k.mesh.localToWorld(w);
      const i = this.debris.add(w.x, w.y, w.z, k.vox.size * size, painted(k.vox, k.skin, n), e.dir || 1, e.heavy ? 5 : 2.8);
      this.loose.setColorAt(i, tmpC.setHex(this.debris.color[i]).convertSRGBToLinear());
    }
    for (const k of touched) paint(k.mesh, k.vox, k.skin, exposed(k.vox, k.alive));
    if (off.length) { this.loose.instanceColor.needsUpdate = true; this.looseDirty = true; }
  }
  burst(kind, x, z) {
    const vox = objectVoxels(kind), shown = exposed(vox, new Uint8Array(vox.count).fill(1));
    for (let n = 0; n < shown.length; n += 2) {
      const c = shown[n];
      const i = this.debris.add(x + vox.pos[c * 3], vox.pos[c * 3 + 1] + 0.1, z + vox.pos[c * 3 + 2], vox.size, vox.colors[c], vox.pos[c * 3] < 0 ? -1 : 1, 2.6);
      this.loose.setColorAt(i, tmpC.setHex(this.debris.color[i]).convertSRGBToLinear());
    }
    this.loose.instanceColor.needsUpdate = true; this.looseDirty = true;
  }
  drawLoose(dt) {
    const d = this.debris;
    if (!d.step(dt) && !this.looseDirty) return;
    this.looseDirty = false;
    for (let i = 0; i < d.cap; i++) {
      if (d.state[i] === 0) { tmpM.makeScale(0, 0, 0); }
      else tmpM.makeScale(d.size[i], d.size[i], d.size[i]).setPosition(d.p[i * 3], d.p[i * 3 + 1], d.p[i * 3 + 2]);
      this.loose.setMatrixAt(i, tmpM);
    }
    this.loose.instanceMatrix.needsUpdate = true;
  }
  resize() {
    const w = VP.w, h = VP.h;
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.touch ? 1.35 : 2));
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.fov = w < h ? 46 : 30;
    // landscape phone: the pad covers the right of the screen, so the street is drawn 9% further left and a foe knocked away lands in the open, not under the buttons
    if (this.touch && w > h) this.cam.setViewOffset(w, h, w * 0.05, 0, w, h); else this.cam.clearViewOffset();
    this.cam.updateProjectionMatrix();
  }
  get wet() { return !!this.area?.group.userData.weather; }
  get raining() { return this.wet && !this.area.group.userData.indoors; }
  // the shared effects (vfx/lib); the game plays on without them until they have loaded
  loadEffects() {
    loadFx(T, this.scene, ['impact']).then((fx) => { this.fx = fx; })
      .catch((e) => console.error('Suds & Thunder: the hit effects did not load', e));
  }
  setArea(id) {
    if (this.area) { this.scene.remove(this.area.group); disposeGroup(this.area.group); }   // the street we leave frees its pictures and buffers (they leaked: every street change kept the old one in video memory)
    this.area = buildArea(id); this.areaId = id; this.scene.add(this.area.group);
    if (id === 'oddshop') this.area.group.traverse((o) => { if (o.isMesh && Math.abs(o.position.z + 0.45) < 0.01) o.visible = false; });   // the painted alley wall goes: the shop is a ROOM of its own
    if (id === 'oddshop') buildShopInterior(this.area.group, AREAS[id], GOODS, () => buildPuppet(new URLSearchParams(location.search).get('mickkind') || 'karate', this.cast, this.clips));
    this.doors = doorsOf(id).map((d) => { const m = makeDoor(d); this.area.group.add(m); return m; });
    { const seenT = new Set(); this.area.group.traverse((o) => { for (const m of [].concat(o.material || [])) if (m && m.map && !seenT.has(m.map)) { seenT.add(m.map); try { this.r.initTexture(m.map); } catch (e) {} } }); }   // every picture of the street goes to the graphics card now, not as a hitch when it first comes into view
    { const moving = new Set((this.area.group.userData.cloth || []).concat(this.doors, this.doors.flatMap((m) => [m.userData.shutter, m.userData.arrow, m.userData.halo]))); this.area.group.traverse((o) => { if (o !== this.area.group && !moving.has(o)) { o.matrixAutoUpdate = false; o.updateMatrix(); } }); for (const lv of this.area.group.userData.live || []) lv.traverse((o) => { o.matrixAutoUpdate = true; }); this.area.group.updateMatrixWorld(true); }   // the street never moves: its matrices are worked out once, not every frame (speed)
    document.body.style.setProperty('--sky1', this.area.sky[0]); document.body.style.setProperty('--sky2', this.area.sky[1]);
    this.scene.background = canvasTexture(4, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, this.area.sky[0]); gr.addColorStop(0.62, this.area.sky[1]); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
    this.camX = null; this.warmUp(id);
  }
  /** Every kind of man this street can send is drawn once now, far under the ground, while the street is still dark: his pictures and shaders go to the graphics card here and not in the middle of the first fight (it stood still for 150 to 500 ms). They stay in memory, so that the next group finds them there too. */
  warmUp(id) {
    const all = this.warmed ||= new Map(); this.foeLight ||= new FoeLight(this.r, this.scene, puff());
    for (const k of foesOf(id)) {
      let p = all.get(k); if (!this.cast[k]) continue; wantStyle(k, this.clips);
      if (!p) { p = buildPuppet(k, this.cast, this.clips); p.root.position.set(0, -60, 0); this.scene.add(p.root); all.set(k, p); }
      p.root.visible = true; if (EDGE) { this.foeLight.set(p, k, 1, true, this.area.group.userData.lampList); const q = p.foeLight; q.line.frustumCulled = q.pool.frustumCulled = false; }
    }
    this.warmN = 2;
  }
  warmEnd() { for (const p of this.warmed.values()) { p.root.visible = false; if (p.foeLight) p.foeLight.line.visible = p.foeLight.pool.visible = false; } }
  splash(e) {   // a water sheet from the contact point along the blow, round drops that hang, one thin bright line; cyan-white, no squares
    const dir = e.dir || 1;
    if (!this.softTex) this.softTex = canvasTexture(64, 64, (c) => { const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); });
    const sp = (sx, sy, color, op) => { const m = new T.Sprite(new T.SpriteMaterial({map: this.softTex, color, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, opacity: op})); m.scale.set(sx, sy, 1); m.renderOrder = 6; this.scene.add(m); return m; };
    const sheet = sp(0.5, 0.22, 0xcff6ff, 0.9); sheet.position.set(e.x + dir * 0.3, e.y, e.z + 0.35); this.sparks.push({m: sheet, vx: dir * 2.2, vy: 0, t: 0, life: 0.4, drag: 3, grav: 0, grow: 3.2, sx: 0.5, sy: 0.22});
    for (let i = 0; i < 12; i++) {
      const m = sp(0.07 + Math.random() * 0.05, 0.07 + Math.random() * 0.05, i % 3 ? 0x9fe8ff : 0xffffff, 0.95), a = (Math.random() - 0.5) * 1.2, v = 1.2 + Math.random() * 2.6;
      m.position.set(e.x + dir * 0.15, e.y + (Math.random() - 0.5) * 0.12, e.z + 0.35);
      this.sparks.push({m, vx: Math.cos(a) * dir * v, vy: Math.sin(a) * v * 0.7 + 0.3, vz: (Math.random() - 0.5) * 0.8, t: 0, life: 1.0 + Math.random() * 0.6, drag: 3.2, grav: 0.5});
    }
    const line = sp(1.0, 0.045, 0xe8fbff, 1); line.position.set(e.x + dir * 0.5, e.y, e.z + 0.35); this.sparks.push({m: line, vx: dir * 3, vy: 0, t: 0, life: 0.12, drag: 1, grav: 0});
  }
  // the shock of a ground blow, lying on the street: it runs out exactly as far as the blow counts (core RING), half as deep as wide
  groundRing(x, z, r) {
    const m = new T.Mesh(this.ringGeo ||= new T.RingGeometry(0.8, 1, 48), new T.MeshBasicMaterial({color: 0xe8d9bd, transparent: true, opacity: 0.85, depthWrite: false, side: T.DoubleSide}));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.05, z); m.renderOrder = 3; m.scale.set(0.3, 0.15, 1); this.scene.add(m); (this.shocks ||= []).push({m, t: 0, r});
    if (this.fx) for (const s of [-1, 1]) this.fx.play('dust', {position: new T.Vector3(x + s * r * 0.75, 0.15, z), scale: 0.9});
  }
  shockStep(dt) { for (const s of this.shocks || []) { s.t += dt; const u = Math.min(1, s.t / 0.12), k = 0.3 + (s.r - 0.3) * u; s.m.scale.set(k, k * 0.5, 1); s.m.material.opacity = 0.85 * (1 - Math.max(0, s.t - 0.12) / 0.35); if (s.t > 0.47) { this.scene.remove(s.m); s.m.material.dispose(); s.done = true; } } if (this.shocks) this.shocks = this.shocks.filter((s) => !s.done); }
  // GET UP IN TIME: round whoever lies there an open ring closes on a fixed one; both turn white in the moment that counts. Always towards the camera and in front of everything. Pressed too soon: it stops and goes grey
  upRing(p, f, g, dt) {
    const r = ringOf(g, f); let u = p.up; if (r) { if (u) u.left = 0.22; } else if (u && f.state === 'down' && f.rung === 1) u.left -= dt; else if (u) u.left = 0;
    if (!r && !(u?.left > 0)) { if (u) u.g.visible = false; return; }
    if (!u) { const mk = (name, a, b) => { const m = new T.Mesh(geo(name, () => new T.RingGeometry(a, b, 56)), new T.MeshBasicMaterial({transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false, side: T.DoubleSide})); m.renderOrder = 7; return m; }; u = p.up = {g: new T.Group(), mark: mk('upMark', 0.42, 0.48), run: mk('upRun', 0.9, 1), left: 0.22, k: 1}; u.g.add(u.mark, u.run); this.scene.add(u.g); }
    if (r) u.k = r.k; u.g.visible = true; u.g.position.set(f.x, Math.max(0.6, f.y + 0.5), f.z + 0.3); u.g.quaternion.copy(this.cam.quaternion);
    u.run.scale.setScalar(0.5 + 1.0 * u.k); u.mark.scale.setScalar(r?.now ? 1.15 : 1); u.mark.material.color.setHex(r ? r.now ? 0xffffff : 0xf4ecd8 : 0x77727a); u.run.material.color.setHex(r ? r.now ? 0xffffff : 0xffc93c : 0x77727a);
  }
  ring(x, y, z, color, size) {
    const m = new T.Mesh(new T.RingGeometry(0.22, 0.3, 40), new T.MeshBasicMaterial({color, transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, blending: T.AdditiveBlending}));
    m.position.set(x, y, z + 0.5); m.renderOrder = 6; this.scene.add(m); this.sparks.push({m, vx: 0, vy: 0, t: 0, life: 0.5, grow: size});
  }
  spark(x, y, z, heavy, color = 0xfff2a8) {
    if (!this.starTex) this.starTex = canvasTexture(128, 128, (c) => {
      c.beginPath();
      for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, r = i % 2 ? 30 : 60; c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
      c.closePath(); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#14101c'; c.stroke();
    });
    const star = new T.Sprite(new T.SpriteMaterial({map: this.starTex, color, transparent: true, depthTest: false, rotation: Math.random() * 6}));
    star.position.set(x, y, z + 0.6); star.scale.setScalar(heavy ? 1.7 : 1.05); star.renderOrder = 5;
    this.scene.add(star); this.sparks.push({m: star, vx: 0, vy: 0, t: 0, life: heavy ? 0.24 : 0.16});
    const n = heavy ? 9 : 5;
    for (let i = 0; i < n; i++) {
      const m = new T.Mesh(box(), new T.MeshBasicMaterial({color, transparent: true}));
      const a = Math.random() * Math.PI * 2, sp = (heavy ? 7 : 4.5) * (0.6 + Math.random() * 0.7);
      m.position.set(x, y, z + 0.3); m.scale.set(0.34, 0.09, 0.09); m.rotation.z = a;
      this.scene.add(m); this.sparks.push({m, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 0.28});
    }
  }
  // the director: a moment worth looking at gets the camera for a while. zoom 1 is the wide shot, smaller is closer
  direct(g, e) {
    const at = (id) => g.fighters.find((o) => o.id === id);
    let s = null;
    if (e.type === 'ko') s = {zoom: 0.58, t: 1.5, rank: 3, id: e.id};
    else if (e.type === 'phase') s = {zoom: 0.55, t: 1.7, rank: 5, id: e.id};
    else if (e.type === 'boss') s = {zoom: 0.6, t: 2.2, rank: 5, id: g.fighters.find((o) => o.kind === e.kind)?.id};
    else if (e.type === 'quip') s = {zoom: 0.62, t: 1.8, rank: 4, id: e.id};
    else if (e.type === 'parry') s = {zoom: 0.72, t: 0.8, rank: 2, id: e.id};
    else if (e.type === 'hit' && e.heavy) s = {zoom: 0.8, t: 0.6, rank: 1, id: e.id};
    if (!s || (this.shot && this.shot.rank > s.rank)) return;
    const f = at(s.id);
    s.x = f ? f.x : e.x;
    if (s.x == null) return;
    this.shot = s;
  }
  // The models are 3D: they turn. A three-quarter stance toward the camera so faces read, aimed into the street's depth at whoever they are fighting (up to ~40 degrees),
  // and they swing round over about a tenth of a second when they change side instead of snapping.
  // the last word is the picture: the real chest and hips direction, measured from the bones, against the direction drawn. More than 90 degrees off while free for 2 frames: set it right at once and say so (the play log writes FACINGFIX)
  checkFacing(f, p) {
    const B = p.actor.bones, free = ['idle', 'walk', 'block', 'hurt'].includes(f.state) && p.actor.state !== 'ragdoll' && !p.fall && !f.zh;
    const g = p.facingGuard ||= new FacingGuard();
    if (!B.LeftUpLeg || !B.RightUpLeg || !B.LeftArm || !B.RightArm || !free) { g.n = 0; return; }
    p.root.updateMatrixWorld(true);
    const w = (n) => B[n].getWorldPosition(_fv || (_fv = new T.Vector3())), pt = (n) => { const v = w(n); return {x: v.x, y: v.y, z: v.z}; };
    const m = measuredYaw({hipsL: pt('LeftUpLeg'), hipsR: pt('RightUpLeg'), shL: pt('LeftArm'), shR: pt('RightArm')});
    // measuredYaw reads the chest as atan2(x,z) of its forward; the drawn rotation.y is a quarter turn behind (bones - drawn = +1.59 on both sides). Without it the guard sat at its own limit and fired on ordinary walking
    if (g.check(m, p.yaw + Math.PI / 2, true)) { (this.facingFixes ||= []).push(`FACINGFIX ${f.kind} state=${f.state} face=${f.face} why=${f.faceWhy} drawn=${p.yaw.toFixed(2)} bones=${m.toFixed(2)}`); snapFacing(p.root, p, p.wanted ?? p.yaw); p.actor.reset?.(); p.clip = null; if (p.sm) p.sm.state = null; }
  }
  yawFor(g, f, p, dt) {
    const base = f.face > 0 ? -0.38 : Math.PI + 0.38, axis = f.face > 0 ? 0 : Math.PI;
    let target = base, logic = axis;   // logic: the real direction of the fight (instant); target: what is drawn (three-quarter to the camera plus the aim)
    if (f.state !== 'ko' && f.state !== 'down') {
      let best = null, bd = 6;
      for (const o of g.fighters) { if (o.team === f.team || o.state === 'ko' || o.away) continue; const dx = o.x - f.x; if (dx * f.face > -0.3 && Math.abs(dx) < bd) { bd = Math.abs(dx); best = o; } }
      if (best) { const dz = best.z - f.z, dx = Math.max(0.6, Math.abs(best.x - f.x)); const aim = Math.max(-0.7, Math.min(0.7, Math.atan2(dz, dx))); target = f.face > 0 ? -0.38 - aim * 0.7 : Math.PI + 0.38 + aim * 0.7; logic = f.face > 0 ? -aim : Math.PI + aim; }
    }
    if (this.yawOverride !== undefined) target = this.yawOverride;
    if (f.state === 'attack' && f.move === 'turnkick') {   // a declared turn: the whole body turns once through the wind-up of the back kick, then it is facing the stick
      p.spin ||= {from: p.yaw, sign: f.face > 0 ? 1 : -1};
      turnThrough(p.root, p, p.spin.from, target, f.t / Math.max(0.05, moveFor(f).a), p.spin.sign);
    } else { p.spin = null; drawFacing(p.root, p, target, performance.now() / 1000); }   // the ONE place the root is turned, and the ONE smoothing (core/facing/draw.js)
    p.wanted = target;
    let e = p.yaw - logic; e = Math.atan2(Math.sin(e), Math.cos(e)); p.yawErr = Math.abs(e);   // how far the picture is from the logic direction (tests/turn.py)
    return p.yaw;
  }
  events(g) {
    for (const e of g.events) {
      this.direct(g, e);
      if (e.type === 'buy' && this.area?.group.userData.mick) this.area.group.userData.nodT = 0.4;   // Mick nods once on a sale
      if (e.type === 'ko' || (e.type === 'hit' && e.heavy)) this.heavyT = 0.9;
      if (e.type === 'hit') {
        const power = Math.min(1, e.amount / 16), dir = {x: e.dir || 1, y: 0, z: 0}, p = this.puppets.get(e.id);
        this.feel.hit(power, dir);
        const vf = g.fighters.find((o) => o.id === e.id);
        if (p && vf) { p.hitMove = e.move; p.recFall = REC_FALL && !g.zone && !vf.zh; }
        const rec = REC && p && vf && !g.zone && !vf.zh && vf.state === 'hurt' && p.actor.state !== 'ragdoll' ? standClip({move: e.move, zone: e.zone, fromFront: vf.face === -(e.dir || 1), solid: solidKind(vf.kind), big: !!KINDS[vf.kind]?.boss || (KINDS[vf.kind]?.size || 1) >= 1.3, reduced: REDUCED, alt: (p.hrN = (p.hrN || 0) + 1) % 2 ? 1 : -1}) : null;
        if (rec) { if (p.guard) { p.actor.stopLayer(p.guardName); p.guard = null; } p.hr = null; p.noGuard = 0.5; p.actor.react(rec.name, {k: rec.k * (0.9 + 0.2 * power), speed: RATE}); }
        if (!rec && p && vf && p.actor.state !== 'ragdoll' && !e.heavy && !(p.recFall && vf.state !== 'hurt')) { p.hrN = (p.hrN || 0) + 1; if (p.guard) { p.actor.stopLayer(p.guardName); p.guard = null; } p.hr = {t: 0, plan: hitPlan({zone: e.zone, move: e.move, amount: e.amount, fromFront: vf.face === -(e.dir || 1), solid: (KINDS[vf.kind]?.hp || 0) >= 54, big: !!KINDS[vf.kind]?.boss || (KINDS[vf.kind]?.size || 1) >= 1.3, reduced: REDUCED, alt: p.hrN % 2 ? 1 : -1})}; if (!p.hr.plan) p.hr = null; }
        if ((e.heavy || e.counter) && p) for (const o of g.fighters) {   // a body goes flying: the ones standing close behind flinch
          const q = this.puppets.get(o.id); if (!q || o.id === e.id || o.state === 'ko' || o.state === 'down' || Math.abs(o.x - e.x) > 2.2 || Math.abs(o.z - e.z) > 1.4 || q.actor.state === 'ragdoll') continue;
          const pl = flinchPlan({side: o.x < e.x ? 1 : -1, big: !!KINDS[o.kind]?.boss || (KINDS[o.kind]?.size || 1) >= 1.3, reduced: REDUCED}); if (pl) q.hr = {t: 0, plan: pl}; }
        if (!rec && p && p.actor.state !== 'ragdoll' && !(p.recFall && vf && vf.state !== 'hurt')) p.actor.hit({part: e.move === 'jab' || e.move === 'cross' ? 'jaw' : PART_HIT[e.zone] || 'body', dir, power: 0.8 + 0.2 * power});
      }
      if (e.type === 'hit' && this.fx && !g.zone) {
        const position = new T.Vector3(e.x, e.y, e.z + 0.35);
        this.fx.play('sparks', {position, scale: (e.heavy ? 1.25 : 0.7) * (e.counter ? 1.7 : 1)});   // no cartoon stars, no pixel art: this street is serious
      }
      if (e.type === 'reach') { const p = this.puppets.get(e.id); if (p) p.reach = 0.26; }
      if (e.type === 'slam' && this.fx) this.fx.play('dust', {position: new T.Vector3(e.x, 0.3, e.z), scale: 1.5});
      if (e.type === 'hit') { if (!this.fx && !g.zone) this.spark(e.x, e.y, e.z, e.heavy); this.shake = Math.max(this.shake, e.counter ? 0.3 : e.heavy ? 0.22 : 0.09); }
      if (e.type === 'open') { if (this.fx) this.fx.play('sparks', {position: new T.Vector3(e.x, 1.4, e.z + 0.35), scale: 1.5}); else this.spark(e.x, 1.4, e.z, true, 0xffc93c); this.shake = Math.max(this.shake, 0.14); }
      if (e.type === 'big') this.shake = Math.max(this.shake, 0.34);
      if (e.type === 'block') { this.spark(e.x, e.y, e.z, false, 0x9be7ff); }
      if (e.type === 'hit' && g.zone) this.splash(e);   // every blow in the zone: a water sheet from the contact point in the blow's direction, a thin shock line, drops hanging in the air
      if (e.type === 'ring') this.ring(e.x, 1.1, e.z, 0xcfefff, 0.6);
      if (e.type === 'ringpress' && e.q > 1) this.ring(e.x, 0.7, e.z, e.q > 2 ? 0xffffff : 0xffc93c, e.q > 2 ? 5 : 2.5);
      if (e.type === 'burst' && e.r) this.groundRing(e.x, e.z, e.r);   // the kick upward: as wide as it throws them back
      /* dash: no drawn line, he just slides */
      if (e.type === 'shutter') { const m = (this.doors || []).find((q) => q.userData.d.side === e.side); if (m) m.userData.shake = 0.4; }
      if (e.type === 'zone') { this.shake = 0.25; }
      if (e.type === 'break') { if (props?.[e.kind]) this.fx?.play('dust', {position: new T.Vector3(e.x, 0.3, e.z), scale: 1.2}); else if (e.kind !== 'arm' && e.kind !== 'leg') this.burst(e.kind, e.x, e.z); this.spark(e.x, 0.8, e.z, true, 0xc98a3e); this.shake = Math.max(this.shake, 0.16); }
      if (e.type === 'slam') { this.spark(e.x, 0.4, e.z, true, 0xffffff); this.shake = 0.42; if (e.r) this.groundRing(e.x, e.z, e.r); }
      if (e.type === 'land') { this.fx?.play('dust', {position: new T.Vector3(e.x, 0.2, e.z), scale: 0.45}); this.shake = Math.max(this.shake, 0.05); }   // knees take it: a puff and a small thud
      if (BIG && e.type === 'ko' && g.fighters.some((o) => o.id === e.id && o.player >= 0)) for (const o of g.fighters) if (o.team === 1 && o.state !== 'ko' && !o.away && Math.abs(o.x - e.x) < 6) { const q = this.puppets.get(o.id); if (q) q.cheer = 3; }
      if (BIG && (e.type === 'boss-down' || e.type === 'won' || (e.type === 'round' && e.winner >= 0))) for (const f of g.players) { const p = this.puppets.get(f.id); if (p && f.state !== 'ko' && (e.type !== 'round' || f.player === e.winner)) p.cheer = 3; }
      if (e.type === 'thud') { this.shake = Math.max(this.shake, 0.12); this.fx?.play('dust', {position: new T.Vector3(e.x, 0.3, e.z), scale: 0.8}); }   // dust where the body lands
    }
  }
  draw(g, dt, time) {
    this.zoneK = damp(this.zoneK || 0, g.zone ? 1 : 0, g.zone ? 9 : 6, dt); RIMK.value = this.zoneK;
    if (this.area && this.dimFor !== this.area) { this.dimFor = this.area; this.dimMats = []; const seenM = new Set(); this.area.group.traverse((o) => { for (const m of [].concat(o.material || [])) if (m && m.color && !seenM.has(m)) { seenM.add(m); this.dimMats.push([m, m.color.clone()]); } }); this.dimK = 0; }
    if (this.dimMats && Math.abs((this.dimK || 0) - this.zoneK) > 0.003) { this.dimK = this.zoneK; const k = this.zoneK; for (const [m, c] of this.dimMats) m.color.setRGB(c.r * (1 - 0.72 * k), c.g * (1 - 0.68 * k), c.b * (1 - 0.55 * k)); }   // the street, walls and floor go dark and nearly colourless; the fighters keep their colour
    if (this.areaId !== g.area) { this.setArea(g.area); this.debris.clear(); this.looseDirty = true; }
    if (this.areaId === 'oddshop') shopUpdate(this.area.group, g, dt, time);
    this.drawLoose(dt);
    const seen = new Set(), clothEntries = [];
    for (const f of g.fighters) if (f.team === 1 && f.player < 0) wantStyle(f.kind, this.clips);
    { const heroes = g.fighters.filter((f) => f.player >= 0 && !f.away); heroDown = heroes.length > 0 && heroes.every((f) => f.state === 'down' || f.state === 'getup'); }
    for (const f of g.fighters) {
      seen.add(f.id);
      let p = this.puppets.get(f.id);
      const look = lookOf(f.look) || f.kind;
      if (p && p.kind !== look) { (this.foeLight?.drop(p), dropPuppet(this.scene, p)); p = null; }
      if (!p) { p = buildPuppet(look, this.cast, this.clips); this.puppets.set(f.id, p); this.scene.add(p.root); }
      const size = KINDS[f.kind].size;
      if (p.off) { const dx = p.off.x, dz = p.off.z, d = Math.hypot(dx, dz), step = Math.min(d, 2 * dt); if (d < 1e-4 || !CORE_FALL) p.off = null; else { p.off.x -= dx / d * step; p.off.z -= dz / d * step; } }   // the sideways offset a core get-up started with melts away at 2 m/s
      p.root.position.set(f.x + lunge(f) + (p.off?.x || 0), f.y, f.z + (p.off?.z || 0));
      const by = BIG && f.state === 'held' ? g.fighters.find((o) => o.id === f.by) : null;   // thrown over the head: the held body is heaved off its feet before it goes
      if (by && by.state === 'attack' && by.move === 'hurl') p.heave = clamp01(by.t / 0.2); else if (p.heave > 0) p.heave = Math.max(0, p.heave - (g.hitstop > 0 ? 0 : dt * 4));
      if (p.heave > 0) { const k = p.heave * p.heave * (3 - 2 * p.heave); p.root.position.y += 0.6 * k; p.root.position.x += 0.28 * k * f.face; }
      if (f.state === 'ko' && p.fallQ?.rise === 'rise_back') p.root.position.x += 0.585 * 0.84 * size * f.face * Math.min(1, p.fallQ.t / p.fallQ.land);   // the clip lies half a leg behind the feet, for the get-up; a last blow has none, so the body lies where the rules (and the phone's camera) have it
      p.root.scale.setScalar(p.scale * size);
      animate(p, f, g.hitstop > 0 ? 0 : dt * (g.zone ? (f.player >= 0 ? 0.7 : 0.25) : 1), g);   // THE ZONE: the world at a quarter speed, Suds at 0.7
      if (p.fallQ?.landed && !p.fallQ.dust) { p.fallQ.dust = true; if (f.state === 'down') { this.shake = Math.max(this.shake, 0.08); this.fx?.play('dust', {position: new T.Vector3(f.x, 0.25, f.z), scale: 0.65}); } }   // the ground takes the body (a last blow has its own thud)
      this.yawFor(g, f, p, dt); if (rolling(f)) rollBody(p.root, f, size); else this.checkFacing(f, p); if (f.player >= 0) syncGear(p, f);
      if (CORE_FALL) { if ((f.state === 'down' || f.state === 'ko') && p.actor.state === 'ragdoll') { p.root.updateMatrixWorld(true); (p.fall ||= new CoreFall(T, p.root, {x: f.vx || 0, y: Math.max(1.5, f.vy || 0), z: f.vz || 0}, {g: 18})).update(g.hitstop > 0 ? 0 : dt); } else if (p.fall) { if (p.fall.blending) p.fall.blend(g.hitstop > 0 ? 0 : dt); else p.fall = null; } }
      if (p.gearObjs?.some((o) => o.userData.keepUp)) { p.root.updateMatrixWorld(true); for (const o of p.gearObjs) if (o.userData.keepUp) { o.parent.getWorldQuaternion(_kq); _kq.invert(); o.quaternion.copy(_kq); o.rotateZ(f.face > 0 ? -0.18 : 0.18); } }
      p.shadow.position.y = (0.02 - f.y) / (size * p.scale);
      p.shadow.scale.setScalar(1 / p.scale / (1 + f.y * 0.35));
      p.shadow.visible = p.actor.state !== 'ragdoll';
      if (f.away) p.root.visible = false;
      for (const m of p.mirror) m.visible = this.wet;
      if (f.player >= 0) {   // a ring of light under each player, so you find yourself at a glance
        if (!p.ring) {
          p.ring = new T.Mesh(geo('ring', () => new T.RingGeometry(0.5, 0.64, 48)), new T.MeshBasicMaterial({color: f.player ? 0xff2d6f : 0x22e4ff, transparent: true, depthWrite: false, blending: T.AdditiveBlending}));
          p.ring.rotation.x = -Math.PI / 2; p.root.add(p.ring); p.mats.push(p.ring.material);
        }
        p.ring.position.y = (0.03 - f.y) / (size * p.scale);
        p.ring.scale.setScalar((1 + Math.sin(time * 3) * 0.04) / p.scale);
        p.ring.material.opacity = 0.75;
        p.ring.visible = !['down', 'ko'].includes(f.state) && !rolling(f); this.upRing(p, f, g, dt);
      }
      if (f.player >= 0 && look === 'mags' && !f.away && p.actor.bones.Head && p.root.visible !== false && !globalThis.__NOCLOTH) {   // the headband tails of Suds
        p.root.updateMatrixWorld(true); const B = p.actor.bones, [cH, cS, cA] = this.clothV, fx = f.face || 1, fz = 0, k = size, wind = g.area === 'oddshop' ? [0, 0] : [1.6, 0.6];
        B.Head.getWorldPosition(cH); (B.Spine2 || B.Spine).getWorldPosition(cS);
        const bx = -fx, sph = [[cH.x - bx * 0.0, cH.y + 0.1 * k, cH.z, 0.155 * k], [cH.x + bx * 0.03 * k, cH.y + 0.02 * k, cH.z, 0.13 * k], [cS.x + bx * 0.05 * k, cS.y + 0.04 * k, cS.z, 0.2 * k]], caps = [[cH.x, cH.y + 0.0, cH.z, cS.x, cS.y + 0.08 * k, cS.z, 0.115 * k], [cS.x, cS.y + 0.05 * k, cS.z - 0.2 * k, cS.x, cS.y + 0.05 * k, cS.z + 0.2 * k, 0.12 * k]], right = cA.set(1, 0, 0).clone();   // head incl. hair, neck/shoulders as capsules: nothing lies over cheek or throat
        [[0, 0.34, 0.03], [1, 0.25, -0.03]].forEach(([n, len, lat]) => clothEntries.push({key: f.id + ':' + n, anchor: new T.Vector3(cH.x + bx * 0.1 * k, cH.y + 0.11 * k, cH.z + lat * k), right, len: len * k, w: 0.05 * k, color: [0.62, 0.012, 0.035], spheres: sph, capsules: caps, pull: [bx * 6, 0], wind, hx: cH.x, face: fx}));
      }
      if (f.flash > 0.11 && !p.flashOn) { p.flashOn = true; p.flashLeft = 2 / 60; } else if (f.flash <= 0) p.flashOn = false;
      p.flashLeft = Math.max(0, (p.flashLeft || 0) - Math.max(dt, 1 / 120));   // the pale tint lasts two frames, not the whole hit-stop
      { const L = p.backU.look.value; L.y = p.flashLeft > 0 ? 1.1 : 0; L.x += ((f.team === 1 && f.state === 'ko' ? 0.42 : 1) - L.x) * Math.min(1, dt * 6); }
      const lift = LOOK_OLD ? (f.team === 1 ? 0.05 : 0.03) : (f.team === 1 ? 0.011 : 0.01);   // a little self-light, foes a touch lighter
      const gc = f.team === 1 && globalThis.__ZONE ? GANG[f.kind] : null;   // each gang has a jacket colour and a rim glow of it, so friend and foe read at phone size
      if (gc) p.gangU.value.set(...gc.jacket, 1.0); else p.gangU.value.set(1, 1, 1, f.team === 0 ? 1.2 : 1.0);   // every foe has the thin edge light (outline contrast at least 25% on every street, foecontrast.py)   // the cyan edge is thinner on the foes: Suds is found at once
      const zg = 0;
      for (const m of p.mats) m.emissive?.setRGB(zg * 0.5 + lift + (gc && !NEW_COLOUR[f.kind] ? gc.rim[0] * 0.12 : 0), lift + (gc && !NEW_COLOUR[f.kind] ? gc.rim[1] * 0.12 : 0), lift * 1.2 + zg + (gc && !NEW_COLOUR[f.kind] ? gc.rim[2] * 0.12 : 0));   /* emissive is the small self-light only; the gang colour lives in the edge light (uGlow) */
      { const nc = f.team === 1 && NEW_COLOUR[f.kind]; p.gangG.value.set(gc && nc ? gc.rim[0] * GANG_GLOW : 0, gc && nc ? gc.rim[1] * GANG_GLOW : 0, gc && nc ? gc.rim[2] * GANG_GLOW : 0, nc ? FOE_GAIN : 1); }
      p.root.visible = !(f.state === 'ko' && f.t > 1.5 && f.team === 1 && Math.floor(time * 12) % 2) && !(g.door && f.player >= 0 && !g.door.switched && g.door.t > DOOR_IN * 0.7);   // a hero is never hidden: after a door or a getup he pulses light instead (RJ 12-23: "Suds is missing")
      if (EDGE && f.team === 1 && f.player < 0) (this.foeLight ||= new FoeLight(this.r, this.scene, puff())).set(p, f.kind, size, !f.away && !['down', 'ko', 'getup'].includes(f.state), this.area.group.userData.lampList, f.open > 0 ? f.t + 0.01 : 0), p.backU.dir.value.z = _bv.set(p.root.position.x, p.root.position.y, p.root.position.z).applyMatrix4(this.cam.matrixWorldInverse).y;
      if (f.team === 0 && f.inv > 0 && f.state !== 'getup') { const pu = 0.18 * (0.5 + 0.5 * Math.sin(time * 22)); for (const m of p.mats) m.emissive?.setRGB(lift + pu, lift + pu, lift * 1.2 + pu); }
    }
    for (const [id, p] of this.puppets) if (!seen.has(id)) { (this.foeLight?.drop(p), dropPuppet(this.scene, p)); this.puppets.delete(id); }
    seen.clear();
    for (const o of [...g.objects, ...g.flying]) {
      seen.add(o.id);
      let m = this.objs.get(o.id);
      const limb = o.kind === 'arm' || o.kind === 'leg';
      if (!m) {
        m = limb ? buildLimb(o.kind, o.of) : buildObject(wornKey(o.kind, o.hp));
        if (limb && o.vx === undefined) {   // it flops down where it fell
          const d = o.dir || 1, x = o.x - d * 0.3, y = 1.05;
          m.userData.rag = new Ragdoll([[x, y, o.z, 0.11], [x, y - 0.32, o.z, 0.1], [x, y - 0.66, o.z, 0.13]], LIMB_STICKS, (i) => [d * (2.4 - i), 2.6, (i - 1) * 1.2]);
          m.userData.parts.forEach((part) => { part.matrixAutoUpdate = false; });
        } else if (limb) holdLimb(m);
        if (!limb && OBJECT_KINDS[o.kind]?.swing && !o.vx) { const gl = new T.Sprite(new T.SpriteMaterial({map: puff(), color: 0xffd27a, transparent: true, depthWrite: false, blending: T.AdditiveBlending, depthTest: false, opacity: 0.5})); gl.scale.set(1.1, 1.1, 1); gl.position.set(0, (PROP_SIZE[o.kind] || 0.8) * 0.5, 0); m.add(gl); m.userData.glow = gl; }   // a weapon on the street glows so you find it
        this.objs.set(o.id, m); this.scene.add(m);
      }
      if (m.userData.glow) m.userData.glow.material.opacity = 0.32 + 0.2 * Math.sin(time * 3.2 + o.id);
      if (m.userData.rag) {
        const rag = m.userData.rag;
        rag.step(dt);
        hang(m.userData.parts[0], rag, 0, 1, -1, 1); hang(m.userData.parts[1], rag, 1, 2, -1, 1);
        continue;
      }
      m.position.set(o.x, o.y || 0, o.z);
      if (o.vx !== undefined) m.rotation.z -= o.vx * dt * 0.9;
      else if (OBJECT_KINDS[o.kind].swing && props?.[o.kind]) { m.rotation.z = -Math.PI / 2; m.position.x -= PROP_SIZE[o.kind] / 2; m.position.y = 0.07; }
    }
    this.cloth.update(dt, clothEntries); globalThis.__clothMs = this.cloth.ms;
    for (const f of g.fighters) {   // and what people are carrying, in their hands
      const p = f.hold && props?.[f.hold.kind] && this.puppets.get(f.id);
      if (!p || f.away) continue;
      const id = 'hold' + f.id; seen.add(id);
      let m = this.objs.get(id);
      const wk = wornKey(f.hold.kind, f.hold.hp);
      if (m && m.userData.kind !== wk) { m.parent?.remove(m); m = null; }
      if (!m) { m = buildObject(wk); m.userData.kind = wk; this.objs.set(id, m); this.scene.add(m); }
      p.root.updateMatrixWorld(true);
      const b = p.actor.bones, size = KINDS[f.kind].size;
      if (OBJECT_KINDS[f.hold.kind].swing && b.RightHand && props?.[wk]) {   // a swung weapon hangs on the hand bone: socket in the palm, its axis through the closed fingers (never on the forearm)
        const s0 = gripFor(p, f.hold.kind, f.face, 0), s1 = gripFor(p, f.hold.kind, f.face, 1), want = f.state === 'walk' ? 1 : 0; p.gripW = p.gripW === undefined ? want : p.gripW + (want - p.gripW) * Math.min(1, dt * (f.state === 'attack' ? 40 : 9));
        _gp.copy(s0.pos).lerp(s1.pos, p.gripW); _gq.copy(s0.quat).slerp(s1.quat, p.gripW); const sock = {pos: _gp, quat: _gq, k: s0.k};
        if (m.parent !== b.RightHand) { m.parent?.remove(m); b.RightHand.add(m); }
        m.scale.setScalar(1 / sock.k); m.position.copy(sock.pos); m.quaternion.copy(sock.quat); m.visible = p.root.visible; continue;
      }
      if (m.parent !== this.scene) { m.parent?.remove(m); this.scene.add(m); }
      b.RightHand.getWorldPosition(m.position);
      m.scale.setScalar(size);
      if (OBJECT_KINDS[f.hold.kind].swing) {
        const d = m.position.clone().sub(b.RightForeArm.getWorldPosition(new T.Vector3())).normalize();
        if (f.state === 'attack') d.y += 0.9; else d.set(f.face, -0.3, 0.25);   // at the ready it points at them, clear of the face
        m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
        m.position.addScaledVector(d, -0.14);
      } else if (f.state !== 'attack') {   // a big thing is carried low in front, and only comes up to be thrown
        b.Hips.getWorldPosition(m.position);
        m.position.x += f.face * 0.46 * size; m.position.z += 0.12;
        m.position.y -= PROP_SIZE[f.hold.kind] * size * 0.5;
        m.rotation.set(0, 0, 0);
      } else {
        m.position.add(b.LeftHand.getWorldPosition(new T.Vector3())).multiplyScalar(0.5);
        m.position.y -= PROP_SIZE[f.hold.kind] * 0.3;
        m.position.x += f.face * 0.12;
        m.rotation.set(0, 0, 0);
      }
      m.visible = p.root.visible;
    }
    for (const [id, m] of this.objs) if (!seen.has(id)) { m.parent?.remove(m); this.objs.delete(id); }
    seen.clear();
    if (!this.coinSpr) { this.coinSpr = coinSprites(T, {R: 0.28, max: 200, fly: 0.24}); this.scene.add(this.coinSpr.mesh); this.scene.add(this.coinSpr.stars); this.coinState = new Map(); }
    const cs = this.coinSpr; cs.begin(this.cam); let nc = 0;
    for (const c of g.coins) {
      seen.add(c.id);
      if (!c.heal) {   // quarters: Boss Ripper's spinning pixel coin, always facing the camera
        let st = this.coinState.get(c.id);
        if (!st) { st = {id: c.id, ph: (c.id * 2.399) % 6.283, fly: -1, rest: false, sc: 1}; this.coinState.set(c.id, st); }
        const fl = Math.min(1, 0.35 + c.t * 1.2), nl = Math.max(0.6, Math.min(1, 1.25 - 0.18 * c.z));   // the DRAWN drop starts low and rises into its true height, and shrinks a little near the lens (the physics in core is unchanged: a side-flying drop cost Market 8 points)
        st.dx = c.x; st.dy = c.y * fl + 0.12 + (c.bag ? 0.2 : 0); st.z = c.z; st.sc = (c.bag ? 1.4 : 1) * nl;
        if (nc < 200) cs.put(nc++, st, dt, time);
        continue;
      }
      let m = this.coins.get(c.id);
      if (!m) {
        m = new T.Group();
        if (props) m.add(propModel('food'));
        else {   // a dumpling
          part(m, ball(), 0xfff1d0, [0.25, 0.19, 0.2], [0, 0.06, 0], 0.02);
          part(m, cone(), 0xfff1d0, [0.11, 0.17, 0.09], [0, 0.29, 0], 0.016);
        }
        this.coins.set(c.id, m); this.scene.add(m);
      }
      m.position.set(c.x, c.y * Math.min(1, 0.35 + c.t * 1.2) + 0.12, c.z); m.scale.setScalar(Math.max(0.6, Math.min(1, 1.25 - 0.18 * c.z))); m.rotation.y = time * 6 + c.id;
    }
    cs.end(nc, dt);
    for (const id of this.coinState.keys()) if (!seen.has(id)) this.coinState.delete(id);
    for (const [id, m] of this.coins) if (!seen.has(id)) { this.scene.remove(m); this.coins.delete(id); }
    for (const s of this.sparks) {
      s.t += dt; s.m.position.x += s.vx * dt; s.m.position.y += s.vy * dt; s.m.position.z += (s.vz || 0) * dt; const dr = Math.exp(-(s.drag ?? 7) * dt); s.vx *= dr; s.vy = s.vy * dr - (s.grav || 0) * dt; if (s.vz) s.vz *= dr;
      s.m.material.opacity = 1 - s.t / s.life; if (s.grow) { const k = 1 + s.t * s.grow; s.m.scale.set((s.sx || 1) * k, (s.sy || 1) * k, (s.sz || 1) * k); }
      if (s.t >= s.life) { this.scene.remove(s.m); s.m.material.dispose(); }
    }
    this.sparks = this.sparks.filter((s) => s.t < s.life);
    this.area.group.userData.weather?.(time, this.camX ?? 0);
    for (const c of this.area.group.userData.cloth || []) c.rotation.x = Math.sin(time * 1.7 + c.userData.sway) * 0.22;
    for (const m of this.area.group.userData.mats || []) m.material.opacity = 0.3 + Math.sin(time * 3) * 0.14;

    const up = g.players.filter((p) => p.state !== 'ko'), ps = up.length ? up : g.players;
    const cx = ps.reduce((s, p) => s + p.x, 0) / ps.length, spread = Math.max(...ps.map((p) => p.x)) - Math.min(...ps.map((p) => p.x));
    const L = AREAS[g.area].length, tall = this.cam.aspect < 1;
    const half = Math.tan(this.cam.fov * Math.PI / 360) * this.cam.aspect;
    const solo = ps.length === 1 && !g.versus;   // RJ 12-18: alone, stand as close as is sensible; two players and online stay wide
    let dist = tall ? (solo ? 12 : 13.5) : (solo ? 8.0 : 9.6);   // RJ 12-17: the fighters should be large on the screen, like Final Fight
    dist = Math.max(dist, (spread / 2 + 1.8) / half);
    if (this.shot && (this.shot.t -= dt) <= 0) this.shot = null;
    const f = this.shot && g.fighters.find((o) => o.id === this.shot.id);
    if (f) this.shot.x = f.x;
    let zoomTo = this.touch && !tall ? (solo ? 0.76 : 0.8) : 1, focus = cx;   // a phone on its side stands closer, or the fighters are tiny
    if (this.close) {   // close-up: on player one and whoever is nearest to them
      zoomTo = 0.34;   // RJ 12-17: the first close-up filled the screen with the fighter
      let near = null, bd = 4;
      for (const o of g.fighters) if (o.team !== ps[0].team && o.state !== 'ko' && Math.abs(o.x - ps[0].x) < bd) { bd = Math.abs(o.x - ps[0].x); near = o; }
      focus = near ? (ps[0].x + near.x) / 2 : ps[0].x;
    }
    if (this.shot) { zoomTo = Math.min(zoomTo, this.shot.zoom); focus = (this.shot.x + focus) / 2; }
    let need = 0;   // upright there are only 2.6 m either side of you: stand back far enough to hold whoever is coming for you
    if (tall && !this.close && !this.shot && up.length) {
      let near = null, bd = 4;
      for (const o of g.fighters) if (o.team !== ps[0].team && o.state !== 'ko' && Math.abs(o.x - ps[0].x) < bd) { bd = Math.abs(o.x - ps[0].x); near = o; }
      if (near) { focus = (ps[0].x + near.x) / 2; need = Math.min((bd / 2 + 1) / half, dist * 1.15); }   /* never more than 15% further: a steady size */
    }
    this.reach = damp(this.reach || dist, Math.max(dist, need), need > (this.reach || 0) ? 5 : 2, dt);
    if (tall) dist = Math.max(dist, this.reach);
    if (spread > 4) zoomTo = Math.max(zoomTo, 0.85);   // two players far apart both stay in frame
    // phone on its side: a living foe off to the right must stay clear of the pad. Zoom out just enough (never past 1.35) that Suds at ~24% and the foe at ~60% both fit.
    let padD = 0;
    if (this.touch && !tall && !this.shot && !this.close && ps.length === 1) { { let nd = 1e9; for (const o of g.fighters) if (o.team !== ps[0].team && o.state !== 'ko' && Math.abs(o.x - ps[0].x) < nd) nd = Math.abs(o.x - ps[0].x); if (nd < 7) padD = nd; } if (padD > 2.4) zoomTo = Math.max(zoomTo, Math.min(1.35, padD / 0.92 / (dist * half))); }
    if (this.touch && ps.length === 1 && !g.versus) { const zb = tall ? 1 : 0.76; zoomTo = Math.min(Math.max(zoomTo, zb), zb * 1.06); }   /* a steady size: Suds never twice as large or small (RJ 12-23) */
    this.zoom = lerp(this.zoom, zoomTo, 1 - Math.exp(-(zoomTo < this.zoom ? 7 : 2.6) * dt));
    dist *= this.zoom;
    // camera test (lobby master 12-23): this.camMode 'A' = today; 'B' = both fighters whole, head to shoe, ~7% further and lower; 'C' = B, closing in to today's closeness while a heavy hit or a finish lands
    this.heavyT = Math.max(0, (this.heavyT || 0) - dt);
    const mode = this.camMode || 'A', foesNear = g.fighters.filter((o) => o.team !== ps[0].team && o.state !== 'ko' && Math.abs(o.x - ps[0].x) < 6.5).length;
    const base = tall ? {far: this.tallFar, drop: 0.4} : {far: 1.07, drop: 1};   // sideways: ~7% further and lower so the legs show; upright: closer, the fighters are a tenth of the screen
    // C: B, and on a heavy hit or a finish 8% closer than today, but only when one foe is near (a third fighter must not leave the picture; with several on the street it stays on B)
    let tgt = mode === 'A' ? {far: 1, drop: 0} : (mode === 'C' && this.heavyT > 0 && foesNear <= 1) ? {far: (tall ? this.tallFar : 1) * 0.92, drop: 0} : base;
    if ((globalThis.__suds?.slow || 0) > 0.05 && ps.length) tgt = {far: tgt.far * 0.92, drop: tgt.drop};   // the last foe's fall in slow motion: the camera 8 % closer
    this.tune = this.tune || {far: 1, drop: 0}; { const k = 1 - Math.exp(-(tgt.far < this.tune.far ? 14 : 4) * dt); this.tune.far += (tgt.far - this.tune.far) * k; this.tune.drop += (tgt.drop - this.tune.drop) * k; }
    dist *= this.tune.far;
    dist *= (this.tz || 1);   // touch: zoomed out a little (never past 1.35x) while the fight's span does not fit the free part of the picture
    const halfW = dist * half;
    // phone on its side: the camera centres the MIDDLE between Suds and the nearest foe (either side) in the free field between the stick and the buttons (about 18-68% of the width), with a soft limit:
    // Suds never goes under 20% or over 70%; only a foe too far away to fit may stand behind the buttons (the zoom-out above widens the view first)
    /* RJ 12-23: "Suds walks out of the picture". Phone, one player: the camera frames Suds first. Foes count only within 4 m (or when they are striking within 6 m); the middle between them sits in the
       free field (sideways 22-62% of the width, upright 25-75%); a little look-ahead in his walking direction. The hard limit is applied after the camera is placed (below), so he is never outside it. */
    // upright, while a knocked-out body flies and lies: Suds may stand further to the edge, so the fall is seen (eased in and out)
    const koNear = tall && this.touch && ps.length === 1 && g.fighters.some((o) => o.team !== ps[0].team && !o.away && ((o.state === 'ko' && o.t < 1.6) || (o.state === 'down' && this.puppets.get(o.id)?.fallQ)) && Math.abs(o.x - ps[0].x) < 5); this.koEase = damp(this.koEase || 0, koNear ? 1 : 0, koNear ? 7 : 2.5, dt);
    // a group: with three or more standing men within 6 m the camera backs off until they are in the picture
    const pack = ps.length === 1 && !g.versus && !this.close ? g.fighters.filter((o) => o.team !== ps[0].team && !o.away && o.state !== 'ko' && Math.abs(o.x - ps[0].x) < 6) : [], group = pack.length > 2;
    this.packEase = damp(this.packEase || 0, group && this.touch && !tall ? 1 : 0, 3, dt);
    this.free = !this.touch ? [0.08, 0.92] : tall ? [0.25 - 0.14 * this.koEase, 0.75 + 0.14 * this.koEase] : [0.22 - 0.05 * this.packEase, 0.62 - 0.05 * this.packEase];   /* sideways a group is framed further to the left, beside the buttons */
    // a knock-out, a heavy hit and last words (rank 4 and under) are framed here too: the director's shot looked half way to the body without standing back, and on an upright phone the body fell outside the picture
    if ((this.touch || group) && (!this.shot || this.shot.rank <= 4) && !this.close && ps.length === 1) {
      const p0 = ps[0]; let lo = p0.x, hi = p0.x, near = null, bd = 1e9;
      // B84/B85: the target is the middle of Suds and everyone who is acting within 6 m: attacking, hit, down, getting up, held (a body flying out of the picture stays in it), or heading in for a blow / within 2.6 m
      for (const o of g.fighters) { if (o.team === p0.team || o.away) continue; const dd = Math.abs(o.x - p0.x); if (o.state !== 'ko' || o.t < 2.5) if (['attack', 'hurt', 'down', 'getup', 'held', 'ko'].includes(o.state) ? dd < 6 : (dd < 2.6 || (o.goal && dd < 4))) { const q = this.puppets.get(o.id)?.fallQ, bx = o.x - (o.state === 'down' && q?.rise === 'rise_back' ? 0.75 * o.face : 0); /* the made fall lies behind the feet */ lo = Math.min(lo, bx); hi = Math.max(hi, bx); if (dd < bd) { bd = dd; near = o; } } }
      if (group) for (const o of pack) { lo = Math.min(lo, o.x); hi = Math.max(hi, o.x); }
      const ahead = Math.max(-1, Math.min(1, (p0.vx || 0) * 0.22)), h0 = halfW / (this.tz || 1), freeM = (this.free[1] - this.free[0]) * 2 * h0, spanM = hi - lo + 1.4;
      const needZ = Math.max(1, Math.min(group ? (tall ? 1.9 : 1.6) : koNear ? (hi - lo > 3.6 ? 1.65 : 1.45) : 1.35, spanM / freeM)); this.tz = damp(this.tz || 1, needZ, needZ > (this.tz || 1) ? 5 : 1.5, dt);
      let fx = (lo + hi) / 2; fx = p0.x + Math.max(-0.9 * halfW, Math.min(0.9 * halfW, fx - p0.x)) + (hi - lo < 0.01 ? ahead : 0);
      focus = fx + (0.5 - (this.free[0] + this.free[1]) / 2) * 2 * halfW;
      // sideways, men on both sides of him: who strikes or stands at him is never framed under the stick (the left thumb) or the buttons. Both do not fit: the side that strikes, else the middle
      if (this.touch && !tall) {
        const men = g.fighters.filter((o) => o.team !== p0.team && !o.away && !['down', 'ko', 'getup'].includes(o.state) && Math.abs(o.x - p0.x) < (o.state === 'attack' ? 5 : 2.6)), hit = (q) => q.some((o) => o.state === 'attack'), L = men.filter((o) => o.x < p0.x), R = men.filter((o) => o.x >= p0.x);
        const a = L.length ? Math.min(...L.map((o) => o.x)) + 0.265 * 2 * halfW : Infinity, b = R.length ? Math.max(...R.map((o) => o.x)) - 0.14 * 2 * halfW : -Infinity;
        focus = a >= b ? Math.max(b, Math.min(a, focus)) : hit(L) === hit(R) ? (a + b) / 2 : hit(L) ? a : b;
      }
    } else if (this.tz) this.tz = damp(this.tz, 1, 3, dt);
    const want = L + 3 < halfW * 2 ? L / 2 : Math.min(L + 1.5 - halfW, Math.max(halfW - 1.5, focus));
    { const stp = this.camX == null ? 0 : (want - this.camX) * (1 - Math.exp(-5 * dt)), cap = (this.touch ? 5 : 99) * dt; this.camX = this.camX == null ? want : this.camX + Math.max(-cap, Math.min(cap, stp)); }   // never faster than 5 m/s on a phone
    this.sun.position.set(this.camX - 5, 9, 7); this.sun.target.position.set(this.camX, 0, 1.5);
    this.rim.position.set(this.camX + 6, 4, 2); this.rim.target.position.set(this.camX, 1, 2);
    if (!this.area.group.userData.indoors) this.rainStep(dt * (1 - 0.9 * this.zoneK));   // the rain hangs in the air
    if (this.rain) this.rain.visible = !this.area.group.userData.indoors;
    this.shake *= Math.exp(-9 * dt);
    const [sx, sy] = camShake(this.shake / 2, 0.16);
    const low = 1 - this.zoom;   // coming in, the camera also drops toward eye level
    // head to shoe in every lane: a slow integral control keeps Suds' feet at about 90% of the screen height (front lane: the camera rises and looks lower)
    if (!tall && this.touch && ps[0]) { const fy = this.screen(ps[0].x, 0, ps[0].z).y / VP.h; this.feetAdj = Math.max(-0.2, Math.min(1.6, (this.feetAdj || 0) + (fy - 0.88) * 7 * Math.min(dt, 0.05))); }
    const fa = (this.feetAdj || 0) + (!tall && this.touch ? Math.max(0, ((ps[0]?.z ?? 2.2) - 2.2) / 2.0) * 0.5 : 0);   // the integral keeps the feet at ~88% of the height; the lane term moves the camera at once when Suds changes lane
    /* steady size: the camera follows Suds' lane (RJ 12-23: front lane = twice as large, floor only), so his size stays within ~25% and the wall base stays in the picture */
    const zoT = this.touch && ps[0] ? (ps[0].z - DEPTH / 2) * 1.0 : 0; this.zOff = damp(this.zOff || 0, zoT, 14, dt);
    this.cam.position.set(this.camX + sx, (tall ? 4.6 : 4.1) - low * 3.6 + sy - this.tune.drop * 0.3 + fa * 0.35, DEPTH / 2 + dist + this.zOff);
    this.hy = 0;   // the picture limit below is a correction of this frame only: no wind-up against the feet control
    this.cam.lookAt(this.camX + sx, (tall ? 1.3 : 1.75) - low * 0.85 + sy - this.tune.drop * 0.22 - fa * 0.6, 1.2 + this.zOff);
    if (this.touch && ps.length === 1 && L + 3 >= halfW * 2) {   // the hard limit: measure Suds' centre and both shoulders on the screen and move the camera until they are inside the free field
      const p0 = ps[0], w = VP.w || 1, mar = 0.42 / (2 * halfW) * 1.0;
      for (let it = 0; it < 3; it++) {
        this.cam.updateMatrixWorld(true);
        const sx0 = this.screen(p0.x, 1.0, p0.z).x / w; let d = 0;
        const fyv = this.screen(p0.x, Math.max(0, p0.y || 0), p0.z).y / VP.h, hdv = this.screen(p0.x, 1.95 + Math.max(0, p0.y || 0), p0.z).y / VP.h;   // head and feet stay in the picture: feet above 93%, head below 4%
        if (fyv > 0.93 || hdv < 0.05) { const H = 2 * dist * Math.tan(this.cam.fov * Math.PI / 360); this.hy = (this.hy || 0) + (fyv > 0.93 ? (fyv - 0.93) : -(0.05 - hdv)) * H; this.cam.lookAt(this.camX + sx, (tall ? 1.3 : 1.75) - low * 0.85 + sy - this.tune.drop * 0.22 - fa * 0.6 - this.hy, 1.2 + this.zOff); this.cam.updateMatrixWorld(true); }
        if (sx0 < this.free[0] + mar) d = (sx0 - (this.free[0] + mar)); else if (sx0 > this.free[1] - mar) d = (sx0 - (this.free[1] - mar));
        if (!d) break;
        const shift = d * 2 * halfW; this.camX += shift;
        this.cam.position.x += shift; this.cam.lookAt(this.camX + sx, (tall ? 1.3 : 1.75) - low * 0.85 + sy - this.tune.drop * 0.22 - fa * 0.6 - (this.hy || 0), 1.2 + this.zOff);
      }
    }
    if (g.area === 'oddshop' && ps[0]) {   // shop mode: a close fixed-height camera on the goods, Mick waist-up behind the counter, the chosen good in the middle
      { const off = tall ? 0.65 : 0.9; this.shopX = damp(this.shopX ?? ps[0].x + off, ps[0].x + off, 8, dt); }   // upright: 25 cm further left so the hero's back and rear foot stay in the picture
      
      const dd = tall ? 7.4 : 5.8; this.cam.position.set(this.shopX, tall ? 1.95 : 1.8, dd); this.cam.lookAt(this.shopX, tall ? 1.55 : 1.4, 0);
    } else this.shopX = null;
    if (!this.signsFor || this.signsFor !== this.area) { this.signsFor = this.area; this.signs = []; this.area.group.traverse((o) => { if (o.userData?.isSign) this.signs.push(o); }); }
    for (const m of this.doors || []) {   // the shutter goes up when the street is won, the arrow shows; a push against a shut one rattles it
      const u = m.userData, shut = doorShut(g, u.d), want = shut ? 0 : 1; u.open = damp(u.open, want, shut ? 6 : 2.2, dt);
      u.shutter.scale.y = Math.max(0.04, 1 - u.open); u.shutter.visible = u.open < 0.97; u.arrow.visible = !shut; u.arrow.position.x = u.d.side * (0.85 + 0.75) + Math.sin(time * 5) * 0.1 * u.d.side; u.halo.material.opacity = shut ? 0.12 : 0.3 + 0.08 * Math.sin(time * 4);
      u.shake = Math.max(0, u.shake - dt); m.position.x = u.baseX + (u.shake > 0 ? Math.sin(time * 70) * 0.04 * u.shake / 0.4 : 0);
    }
    this.signTick = (this.signTick || 0) + 1;
    if (this.signTick % 3 === 0) for (const sg of this.signs) {   // wall signs fade under the HUD (RJ 12-23: NANA BEA'S lay over the SUDS name and bar)
      this.v.setFromMatrixPosition(sg.matrixWorld).project(this.cam);
      const px = (this.v.x + 1) / 2 * VP.w, py = (1 - this.v.y) / 2 * VP.h, under = (px < VP.w * 0.46 && py < 78) || (px > VP.w * 0.78 && py < 62);
      sg.material.opacity = damp(sg.material.opacity, under ? 0.08 : 1, 12, dt * 3);
    }
    if (this.zoneK > 0.002 && ps[0]) {   // THE ZONE camera: low, close, from the side at chest height, both fighters head to knee in the free field, a slow orbit of at most 15 degrees
      const h = ps[0], hf = g.zone && g.fighters.find((o) => o.id === g.zone.held); let mn = h.x, mx = h.x; if (hf) { mn = Math.min(h.x, hf.x); mx = Math.max(h.x, hf.x); } else for (const o of g.fighters) if (o.team !== h.team && o.state !== 'ko' && Math.abs(o.x - h.x) < 3) { mn = Math.min(mn, o.x); mx = Math.max(mx, o.x); }   // Suds and the foe he holds
      const zz = this.zz || (this.zz = {x: h.x, span: 2}); zz.x = damp(zz.x, (mn + mx) / 2, 10, dt); zz.span = damp(zz.span, Math.max(0.8, Math.min(3.2, mx - mn)), 8, dt);
      const fld = this.free || [0.22, 0.62], zd = tall ? Math.min(12, Math.max(4.5, (zz.span + 1.3) / (0.8 * 2 * half))) : Math.min(6, 4.3 + Math.max(0, zz.span - 1.4) * 1.1), orb = Math.sin(time * 0.4) * 0.26;
      const lx = zz.x + ((0.5 - (fld[0] + fld[1]) / 2) * 2 * zd * half), k = this.zoneK, tp = new T.Vector3(lx + Math.sin(orb) * zd, 1.35, h.z + Math.cos(orb) * zd), tl = new T.Vector3(lx, 1.05, h.z);
      const cp = this.cam.position.clone(), look = new T.Vector3(this.camX + sx, (tall ? 1.3 : 1.75), 1.2 + this.zOff);
      this.cam.position.lerpVectors(cp, tp, k); this.cam.lookAt(look.lerp(tl, k)); this.camX = lerp(this.camX, lx, k);
    }
    this.fx?.update(dt, this.cam); this.shockStep(dt);
    this.feel.step(dt);
    this.feel.apply(this.cam);
    this.foeLight?.render(this.cam);
    this.r.render(this.scene, this.cam); if (this.warmN && !--this.warmN) this.warmEnd();
    this.feel.release(this.cam);
  }
  rainStep(dt) {
    const n = this.touch ? 130 : 900;
    if (!this.rain) {
      this.rain = new T.InstancedMesh(box(), new T.MeshBasicMaterial({color: 0x9fb8e0, transparent: true, opacity: 0.32, depthWrite: false}), n);
      this.rain.frustumCulled = false;
      this.drops = Array.from({length: n}, () => [Math.random() * 30 - 15, Math.random() * 9, Math.random() * 7 - 0.5, 13 + Math.random() * 7]);
      this.scene.add(this.rain);
    }
    for (let i = 0; i < n; i++) {
      const d = this.drops[i];
      d[1] -= d[3] * dt; if (d[1] < 0) d[1] += 9;
      tmpM.makeScale(0.018, 0.42, 0.018).setPosition(this.camX + d[0] + d[1] * 0.12, d[1], d[2]);
      this.rain.setMatrixAt(i, tmpM);
    }
    this.rain.instanceMatrix.needsUpdate = true;
  }
  // a fighter's picture for the select screen, drawn from their own model
  portrait(kind) {
    this.shots ||= {};
    if (this.shots[kind]) return this.shots[kind];
    const r = new T.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: true});
    r.setSize(240, 320); r.outputEncoding = T.sRGBEncoding;
    const s = new T.Scene(), p = buildPuppet(kind, this.cast, this.clips);
    p.shadow.visible = false; p.mirror.forEach((m) => { m.visible = false; });
    p.actor.play('guard', {fade: 0}); p.actor.update(0.4);
    p.root.scale.setScalar(p.scale); p.root.rotation.y = -1.25;
    s.add(p.root, new T.HemisphereLight(0xaab8ff, 0x3a2030, 1.15));
    const key = new T.DirectionalLight(0xffc890, 1.3); key.position.set(-2, 3, 4);
    const rim = new T.DirectionalLight(0xff3fa0, 1.2); rim.position.set(3, 2, -2);
    s.add(key, rim);
    const cam = new T.PerspectiveCamera(27, 240 / 320, 0.1, 20);
    cam.position.set(0, 1.15, 4.1); cam.lookAt(0, 0.98, 0);
    r.render(s, cam);
    const url = r.domElement.toDataURL('image/png');
    p.mats.forEach((m) => m.dispose()); r.dispose(); r.forceContextLoss();
    return (this.shots[kind] = url);
  }
  // a point in the world as CSS pixels
  screen(x, y, z) {
    this.v.set(x, y, z).project(this.cam);
    return {x: (this.v.x + 1) / 2 * VP.w, y: (1 - this.v.y) / 2 * VP.h};
  }
}
