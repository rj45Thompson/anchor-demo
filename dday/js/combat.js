// The fighters on screen: their aircraft, their fire, smoke, fireballs and the arrow that points at the nearest one.
import * as THREE from 'three';
import {uniform, color as tslColor, normalWorld, normalView, positionViewDirection, dot, saturate, pow, float as tslFloat, texture as tslTexture, uv} from 'three/tsl';
import {makePlane, pickLevel, hullOf, enemyLevels} from './planes.js';
import {streak, ENEMY, clockOf, drawnSize, SIDEWAYS} from './rules.js';
import {smokeTexture, coreTexture} from './hits.js';
import {HIDDEN} from './guns.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

// an airman under his parachute, modelled, as one geometry for the instanced jumpers: upright on y, metres
const loadChute = async () => {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const scene = (await loader.loadAsync(new URL('../models/dday-parachutist.glb', import.meta.url).href)).scene;
  scene.updateMatrixWorld(true);
  let mesh = null;
  scene.traverse((n) => { if (n.isMesh && !mesh) mesh = n; });
  const src = mesh.geometry, geo = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(src.attributes)) {
    const f = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j);
    geo.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize));
  }
  if (src.index) geo.setIndex(Array.from(src.index.array));
  geo.applyMatrix4(mesh.matrixWorld);
  geo.center();
  geo.computeBoundingBox();
  const k = 9.5 / (geo.boundingBox.max.y - geo.boundingBox.min.y);
  geo.scale(k, k, k);
  const material = mesh.material;
  if (material.emissive) { material.emissive.set(0x3a3830); material.emissiveMap = material.map; }
  return {geo, material};
};

// the modelled 500 lb bomb, as one geometry for the instanced stick: long axis on y, nose up +y, metres
const BOMB = {length: 2.2, flip: false};
const loadBomb = async () => {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const scene = (await loader.loadAsync(new URL('../models/dday-bomb.glb', import.meta.url).href)).scene;
  scene.updateMatrixWorld(true);
  let mesh = null;
  scene.traverse((n) => { if (n.isMesh && !mesh) mesh = n; });
  const src = mesh.geometry, geo = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(src.attributes)) {
    const f = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j);
    geo.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize));
  }
  if (src.index) geo.setIndex(Array.from(src.index.array));
  geo.applyMatrix4(mesh.matrixWorld);
  geo.computeBoundingBox();
  const size = geo.boundingBox.getSize(new THREE.Vector3()), long = Math.max(size.x, size.y, size.z);
  if (long === size.x) geo.rotateZ(Math.PI / 2); else if (long === size.z) geo.rotateX(-Math.PI / 2);
  if (BOMB.flip) geo.rotateX(Math.PI);
  geo.center();
  geo.scale(BOMB.length / long, BOMB.length / long, BOMB.length / long);
  return {geo, material: mesh.material};
};
import {GROUND} from './journey.js';

function blob(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 63);
  gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function particles(scene, n, map, additive) {
  const list = Array.from({length: n}, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({map, transparent: true, depthWrite: false, opacity: 0, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending}));
    s.visible = false; scene.add(s);
    return {s, t: 0, life: 0, v: new THREE.Vector3(), from: 1, to: 1, peak: 1};
  });
  let next = 0;
  return {
    add(p, v, life, from, to, peak = 1, color = 0xffffff) {
      const q = list[next++ % n];
      q.s.position.copy(p); q.v.copy(v); q.t = 0; q.life = life; q.from = from; q.to = to; q.peak = peak;
      q.s.material.color.set(color); q.s.material.rotation = Math.random() * 6.283; q.s.visible = true;
    },
    clear() { for (const q of list) q.s.visible = false; },
    update(dt) {
      for (const q of list) {
        if (!q.s.visible) continue;
        q.t += dt;
        const k = q.t / q.life;
        if (k >= 1) { q.s.visible = false; continue; }
        q.s.position.addScaledVector(q.v, dt);
        q.s.scale.setScalar(q.from + (q.to - q.from) * Math.sqrt(k));
        q.s.material.opacity = q.peak * (1 - k) * Math.min(1, k * 12 + 0.2);
      }
    },
  };
}

// sun off a canopy comes in flashes, half a second every few seconds, each fighter on his own beat
export function glintFlash(t, ph) {
  const period = 2.6 + (ph * 0.618 % 1) * 2.4, x = (t + ph * 1.7) % period;
  return x < 0.55 ? Math.sin(Math.PI * x / 0.55) ** 2 : 0;
}

function glintTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 34);
  gr.addColorStop(0, 'rgba(255,250,230,1)'); gr.addColorStop(0.2, 'rgba(255,228,170,.55)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  g.translate(64, 64);
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 2);
    g.fillStyle = 'rgba(255,240,200,.8)';
    g.beginPath(); g.moveTo(0, -3); g.lineTo(62, 0); g.lineTo(0, 3); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}


// the cockpit glass: the models carry the frame and struts but no pane, so a shared dome of glass goes over each pilot. Shown only to the
// cutscene and kill-cam cameras (combat.cut); the gunner's own view never has glass in it. One geometry and two materials for every fighter.
const CANOPY = {bf109: {z: -0.4, y: 0.1, hx: 0.3, hy: 0.52, hz: 0.55}, fw190: {z: -0.42, y: 0.66, hx: 0.33, hy: 0.47, hz: 0.6}};
const domeGeo = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
function crackTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 3; g.lineCap = 'round';
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const star = (x, y, n, len) => { for (let i = 0; i < n; i++) { let a = rnd() * 6.283, px = x, py = y; for (let k = 0; k < 5; k++) { const l = len * (0.5 + rnd() * 0.6); g.beginPath(); g.moveTo(px, py); px += Math.cos(a) * l; py += Math.sin(a) * l; g.lineTo(px, py); g.stroke(); a += (rnd() - 0.5) * 0.7; } } };
  star(110, 120, 9, 22); star(170, 70, 5, 16);
  g.beginPath(); g.arc(110, 120, 14, 0, 7); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const fresnel = () => pow(tslFloat(1).sub(saturate(dot(normalView, positionViewDirection))), 3);
export const glassMat = new THREE.MeshStandardNodeMaterial({color: 0xaec8d4, roughness: 0.04, metalness: 0.0, transparent: true, depthWrite: false, side: THREE.DoubleSide});
glassMat.opacityNode = tslFloat(0.15).add(fresnel().mul(0.75));      // clear straight on, a mirror at the edge: the sky and the glints show in it
glassMat.envMapIntensity = 1.6;
const crackMat = new THREE.MeshBasicNodeMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide});
{ const tx = crackTexture(); crackMat.colorNode = tslColor(0xdfeaf0); crackMat.opacityNode = tslTexture(tx, uv().mul(tslFloat(2.2))).a.mul(0.95); }

const hullMat = new THREE.MeshBasicMaterial({color: 0xeef4ff, side: THREE.BackSide, fog: false});   // opaque: the storm veil is a transparent dome drawn last, and dimmed a transparent outline
// how many times its true size a fighter is drawn at d metres (the drawing only: the hit rules know nothing of it). Close by it is true; from about 150 m out it stops shrinking,
// at up to 1.6 times the least size it had before, and a little less far out, so that a man coming in still grows all the way.
// a phone: a button that lies on a marked fighter goes faint, so the fighter is seen through it
let lids = [], lidsAt = '', lidsAge = 0;
function seeThrough(boxes, W, H) {
  if (!document.body.classList.contains('touch')) return;
  if (lidsAt !== W + 'x' + H || ++lidsAge > 120) { lidsAt = W + 'x' + H; lidsAge = 0; lids = [...document.querySelectorAll('#stations button, #tZoom')].map((el) => { const r = el.getBoundingClientRect(); return {el, l: r.left, t: r.top, r: r.right, b: r.bottom}; }); }
  for (const q of lids) { const on = q.r > q.l && boxes.some(([x, y, s]) => x + s > q.l && x - s < q.r && y + s * 0.7 + 16 > q.t && y - s * 0.7 < q.b); if (q.el.__see !== on) { q.el.__see = on; q.el.classList.toggle('see', on); } }
}
let held = 1; const turned = () => { held = innerWidth > innerHeight ? SIDEWAYS : 1; }; turned(); addEventListener('resize', turned);
const planeSize = (d) => drawnSize(d, SMALL, held);
const planeS0 = (e) => planeSize(Math.hypot(...e.p));
const LIT = !location.search.includes('darksky');   // a moonlit sky behind them: they are dark shapes, and the shine that made them findable on black is turned down
const PLAIN = location.search.includes('plainfighters'), SMALL = matchMedia('(pointer:coarse)').matches || innerHeight < 500;
export function makeCombat(scene, camera, skin, arrowEl, fx = null) {
  const planes = new Map();
  // puffs of baked smoke: each is left where it was made and carried back on the slipstream
  const trails = [];
  let puffGap = 0;
  function puff(at, scale, emit = 0.45) {
    if (!fx || trails.length >= 70) return;
    const o = new THREE.Object3D();
    o.position.fromArray(at);
    trails.push({o, h: fx.play('smoke', {follow: o, scale, gain: 1.5}), t: 0, emit});
  }
  const hot = particles(scene, 90, coreTexture(), true), cloud = particles(scene, 110, smokeTexture(11), false);   // flak: lumps of dark smoke
  const bank = particles(scene, 30, smokeTexture(5), false), wisps = particles(scene, 16, smokeTexture(5), false);   // two lists: with one, what he dragged along took the lumps of the bank away
  const smoke = particles(scene, 420, blob('rgba(40,36,34,.95)', 'rgba(40,36,34,0)'), false);
  const fire = particles(scene, 260, blob('rgba(255,210,130,1)', 'rgba(255,90,10,0)'), true);
  // red corners round every fighter in view: at night a black aeroplane on a black sky cannot be found without them
  const marks = Array.from({length: 8}, () => {
    const d = document.createElement('div');
    d.className = 'bandit'; d.hidden = true; d.innerHTML = '<i></i><i></i><i></i><i></i><span></span>';
    arrowEl.parentElement.appendChild(d);
    return d;
  });
  // and their skins give off a little light of their own, enough to read as aeroplanes up close
  let cut = false;   // a cutscene or kill-cam camera is looking: the cockpit glass shows
  const lit = new Map();
  const SKIN = PLAIN ? 1.2 : LIT ? 0.35 : 4.2;   // how much starlight an enemy skin gives back: a fighter on a black sky was a black shape you could not find
  const skinK = uniform(SKIN), rimK = uniform(PLAIN ? 0.8 : 2.2), aimD = new THREE.Vector3(), camP = new THREE.Vector3(), toE = new THREE.Vector3();
  // A fighter that is gone is kept for the next of his kind. The renderer holds on to every mesh it ever drew until the mesh's material is disposed, and the skins are shared by all of them
  // and stay for the whole visit: built anew each time, every fighter ever met stayed in memory (tests/heap_flights.mjs). One built before his close-up model was in is not kept.
  const spare = {bf109: [], fw190: []};
  const own1 = (g) => ['glint', 'flame', 'flash', 'hull'].forEach((k) => g.userData[k]?.material.dispose());
  const keep = (g) => { const u = g.userData; if (u.levels.length === enemyLevels(u.kind)) (spare[u.kind] ||= []).push(g); else own1(g); };
  const take = (e) => {
    let g; while ((g = spare[e.kind]?.pop()) && g.userData.levels.length !== enemyLevels(e.kind)) own1(g);
    if (g) { g.userData.puff = g.userData.cloud = 0; g.rotation.set(0, 0, 0); g.visible = true; scene.add(g); planes.set(e.id, g); }
    return g;
  };
  const litSkin = (mat) => {
    if (!lit.has(mat)) {
      const c = mat.clone();
      if (c.emissive && !c.transparent) {
        if (LIT) { c.color.multiplyScalar(0.3); c.envMapIntensity = 0.35; }   // moonlight from above made the top of him white against the cloud
        c.emissive.set(0x7f92b8); c.emissiveMap = c.map || null; c.emissiveIntensity = SKIN;
        // moon and starlight on the skin: one shared rim (fresnel) for every fighter, brighter as the reticle nears one, no lights per plane
        const rim = tslColor(0xbcd2ff).mul(pow(tslFloat(1).sub(saturate(dot(normalView, positionViewDirection))), 3)).mul(rimK);
        if (!c.map) c.emissiveNode = tslColor(0x7f92b8).mul(skinK).add(rim);
        else if (!PLAIN) c.emissiveNode = tslTexture(c.map).rgb.mul(tslColor(0x9db0d8)).mul(skinK.mul(0.55)).add(tslColor(0x232c44).mul(skinK.mul(0.5))).add(tslColor(0xff8a3a).mul(pow(saturate(normalWorld.y.negate()), 1.5)).mul(skinK.mul(0.18))).add(rim);   // and the fire and city glow from below on the belly   // plus a flat cold lift so a dark camouflage still reads as a shape   // textured skins get the same rim, so the outline reads
      }
      lit.set(mat, c);
    }
    return lit.get(mat);
  };
  const glintMap = blob('rgba(255,190,120,1)', 'rgba(255,80,20,0)');
  const flashMap = glintTexture();
  const geo = new THREE.BoxGeometry(0.11, 0.11, 7);
  const tr = new THREE.InstancedMesh(Object.assign(new THREE.InstancedBufferGeometry().copy(geo), {instanceCount: 1}), new THREE.MeshBasicMaterial({color: new THREE.Color(5, 0.6, 0.3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}), 1024);
  tr.frustumCulled = false; tr.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(tr);
  for (let i = 0; i < 1024; i++) tr.setMatrixAt(i, HIDDEN);
  // fire between him and a bomber beside us is watched from the side: drawn thick, dense and slow enough to be followed, his red, theirs pale gold. A true round is a hair for a tenth of a second.
  const FAT = new THREE.Vector3(2.4, 2.4, 1.1), HIS = new THREE.Color(1, 1, 1), THEIRS = new THREE.Color(1, 5, 1.2), SLOW = 230;
  for (let i = 0; i < 1024; i++) tr.setColorAt(i, HIS);
  let trDrawn = 0;
  const shots = [];
  const v = new THREE.Vector3(), p = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), fwd = new THREE.Vector3(0, 0, -1), thin = new THREE.Vector3();
  let clock = 0, glintK = 1;
  // bombs falling from the box
  // (the bomb and the parachutist come after START: until late() has them, these two are not in the scene)
  const bombs = new THREE.InstancedMesh(new THREE.BufferGeometry(), undefined, 1024);
  bombs.frustumCulled = false; bombs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < 1024; i++) bombs.setMatrixAt(i, HIDDEN);
  bombs.count = 240; bombs.visible = false;   // only 240 are ever used: the rest were drawn, hidden, 22M triangles a frame
  let falling = [], fallT = 0, flashT = 0;
  const up = new THREE.Vector3(0, 1, 0);
  // parachutes out of a ship going down: they lose the formation's speed and drop behind
  const chutes = new THREE.InstancedMesh(new THREE.BufferGeometry(), undefined, 1024);
  chutes.frustumCulled = false; chutes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < 1024; i++) chutes.setMatrixAt(i, HIDDEN);
  chutes.count = 48; chutes.visible = false;
  let jumpers = [];
  function stepChutes(dt) {
    let n = 0;
    jumpers = jumpers.filter((c) => (c.t += dt) < 26);
    for (const c of jumpers) {
      const open = Math.min(1, c.t / 0.9);
      p.set(c.x + Math.sin(c.t * 1.3 + c.ph) * 2, c.y - 9 * c.t, c.z + 62 * (1 - Math.exp(-0.5 * c.t)) + 14 * c.t);
      q.setFromAxisAngle(v.set(0, 0, 1), Math.sin(c.t * 1.7 + c.ph) * 0.22);
      m.compose(p, q, v.setScalar(0.15 + 0.85 * open)); chutes.setMatrixAt(n++, m);
    }
    for (let i = n; i < 48; i++) chutes.setMatrixAt(i, HIDDEN);
    chutes.instanceMatrix.needsUpdate = true; chutes.visible = n > 0;
  }
  function stepBombs(dt) {
    fallT += dt;
    let n = 0;
    for (const b of falling) {
      const t = fallT - b.t0;
      if (t < 0) continue;
      p.set(b.x, b.y - 2.6 - 7 * t * t, b.z + 2.2 * t * t);
      v.set(0, -14 * t - 1, 4.4 * t).normalize();
      q.setFromUnitVectors(up, v); m.compose(p, q, one); bombs.setMatrixAt(n++, m);
    }
    for (let i = n; i < 240; i++) bombs.setMatrixAt(i, HIDDEN);
    bombs.instanceMatrix.needsUpdate = true; bombs.visible = n > 0;
    // near the end of the shot the first sticks land: on the city (world.js burns the ground under these)
    if (fallT > 7.2) {
      flashT -= dt;
      while (flashT <= 0) {
        flashT += 0.045;
        p.set((Math.random() - 0.5) * 900, GROUND + 60, -500 + Math.random() * 1500);
        const s = 120 + Math.random() * 260;
        fire.add(p, v.set(0, 8, 95), 0.7 + Math.random() * 0.9, s * 0.4, s, 0.95, 0xffa050);
      }
    }
  }
  const boom = (at, size) => {
    fx?.play('explosion', {position: new THREE.Vector3().fromArray(at), scale: size * 1.2});
    if (size >= 9) for (let i = 0; i < 4; i++) puff(at.map((c) => c + (Math.random() - 0.5) * size), size * 0.9, 0.7);
    p.fromArray(at);
    for (let i = 0; i < 14; i++) {
      v.randomDirection().multiplyScalar(size * (0.6 + Math.random() * 1.4));
      fire.add(p, v, 0.5 + Math.random() * 0.7, size * 0.4, size * (1.2 + Math.random()), 1);
      smoke.add(p, v.multiplyScalar(0.6), 1.8 + Math.random() * 1.8, size * 0.6, size * 2.8, 0.75);
    }
  };
  return {
    boom, puff, sizeAt: (d) => PLAIN ? 1 : planeSize(d),
    planes,
    set cut(on) { cut = on; for (const g of planes.values()) if (g.userData.glass) { g.userData.glass.visible = on; } },
    get cut() { return cut; },
    hideOutlines() { const seen = [...planes.values()].map((g) => g.userData.hull).filter((h) => h?.visible); for (const h of seen) h.visible = false; return () => { for (const h of seen) h.visible = true; }; },
    // the storm: how much light the fighters' skins still give off, and how far their exhausts carry (both 0..1)
    // in the storm the veil dims the world, but a fighter keeps at least 70% of its starlight and rim: at 230 m in the murk it was a black hole
    veil(skin, glow) { glintK = glow; const k = PLAIN ? skin : Math.max(skin, 0.7); skinK.value = SKIN * k; for (const m of lit.values()) if (m.emissive && !m.transparent) m.emissiveIntensity = SKIN * k; },
    // the play script holds this at 0 or 1 to read a frame; null is the real, intermittent sun
    forceGlint: null,
    glints: () => [...planes].map(([id, g]) => ({id, opacity: g.userData.flash.visible ? g.userData.flash.material.opacity : 0})),
    puffs(dt) {
      puffGap -= dt;
      for (let i = trails.length - 1; i >= 0; i--) {
        const q = trails[i], was = q.t;
        q.t += dt; q.o.position.z += 42 * dt;
        if (was < q.emit && q.t >= q.emit) q.h.stop();
        if (q.t > q.emit + 3) { q.h.stop(true); trails.splice(i, 1); }
      }
    },
    flak(at, near) {
      p.fromArray(at);
      const s = near ? 11 : 26;
      // a short white-hot core in an orange flash, sparks that die on the way out, and dark smoke that hangs two to three seconds and falls behind
      hot.add(p.multiplyScalar(0.93), v.set(0, 0, 70), 0.26, s * 2, s * 2.8, 1); hot.add(p, v, 0.12, s * 1.6, s * 2, 1);   // a little nearer than the smoke, or the smoke is drawn over it
      fire.add(p, v, 0.3, s, s * 2.2, 0.45, 0xffd9a0);
      for (let i = 0; i < 9; i++) { v.randomDirection().multiplyScalar(s * (2 + Math.random() * 2.5)); v.z += 70; hot.add(p, v, 0.4 + Math.random() * 0.45, s * 0.36, s * 0.1, 1); }
      p.fromArray(at);
      for (let i = 0; i < (near ? 8 : 6); i++) {
        v.randomDirection().multiplyScalar(s * 0.45);
        v.z += 75;
        cloud.add(p, v, 2.2 + Math.random() * 0.8, s * 1.1, s * (2.2 + Math.random() * 1.2), 1, i % 3 ? 0x24222a : 0x5b5560);   // black lumps with a few the moon catches
      }
    },
    drop(ships) {
      falling = []; fallT = 0;
      for (const s of ships) for (let i = 0; i < 10 && falling.length < 240; i++) falling.push({x: s[0] + (i % 2 ? 0.7 : -0.7), y: s[1] - 1.2, z: s[2] + 1.5, t0: i * 0.16 + Math.random() * 0.08});
    },
    // the cloud bank we fall out of, for the picture of it: great lumps in a ceiling at `at`, thinner where we come through. Nothing: it is taken away
    bank(at) {
      if (!at) { bank.clear(); wisps.clear(); return; }
      for (let i = 0; i < 30; i++) { const a = i * 2.4, r = 14 + 95 * Math.sqrt(i / 30); bank.add(p.set(at[0] + Math.cos(a) * r, at[1] + 10 + (i % 5) * 5 + r * 0.06, at[2] + Math.sin(a) * r * 0.8), v.set(0, 0, 9 + i % 4), 9, 60 + (i % 3) * 16, 100, 0.95, [0x8c9cb8, 0x74849f, 0xa6b5cd][i % 3]); }
    },
    wisp(at) { wisps.add(p.set(at[0] + (Math.random() - 0.5) * 26, at[1] + 2, at[2] + 6), v.set((Math.random() - 0.5) * 6, 5, 34), 1.1, 5, 24, 0.5, 0xa6b5cd); },
    // a bomber's own gunners: tracer from her to him
    tracer(from, to) { for (let i = 0; i < 3 && shots.length < 240; i++) { const a = new THREE.Vector3().fromArray(from), d = new THREE.Vector3().fromArray(to).add(new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14)).sub(a).normalize(); a.addScaledVector(d, i * 30); shots.push({p: a, d, life: 0.6, fat: true, ours: true}); } },
    // a burst that lands on her: a flash, pieces of skin tumbling back, a puff
    torn(at) {
      this.spark(at); p.fromArray(at);
      for (let i = 0; i < 5; i++) { v.randomDirection().multiplyScalar(16); v.z += 60 + Math.random() * 40; hot.add(p, v, 0.5 + Math.random() * 0.5, 1.5, 0.5, 1); }
      smoke.add(p, v.set(0, 2, 60), 1.5, 3, 15, 0.7);
    },
    // oil smoke, and fire if it has caught, streaming back from one of our nacelles
    trail(x, alight, dt) {
      if (Math.random() < dt * 34) {
        p.set(x, -1.7, -0.5);
        smoke.add(p, v.set((Math.random() - 0.5) * 6, (Math.random() - 0.3) * 5, 78), 1.7, 1.4, 13, 0.72);
      }
      if (alight && Math.random() < dt * 30) {
        p.set(x + (Math.random() - 0.5) * 0.6, -1.7, -1.2);
        fire.add(p, v.set(0, 0.5, 26), 0.32, 1.6, 3.6, 1);
      }
    },
    clear() { for (const s of [smoke, fire, hot, cloud, bank, wisps]) s.clear(); bombs.visible = chutes.visible = false; for (const q of trails.splice(0)) q.h.stop(true); falling = []; shots.length = 0; jumpers = []; for (const im of [bombs, chutes]) { for (let i = 0; i < 1024; i++) im.setMatrixAt(i, HIDDEN); im.instanceMatrix.needsUpdate = true; } },
    // the models no first minute needs, each giving back the mesh it filled, to be warmed up
    late: () => [[loadChute, chutes], [loadBomb, bombs]].map(async ([load, im]) => { const m = await load(); im.geometry = m.geo; im.material = m.material; scene.add(im); return im; }),
    chute(at) { if (chutes.parent && jumpers.length < 48) jumpers.push({x: at[0], y: at[1], z: at[2], t: 0, ph: Math.random() * 7}); },
    // one of ours in trouble: smoke streaming back from her, and flame once she is alight
    burn(at, alight, dt, small) {
      const k = small ? 0.45 : 1;
      if (Math.random() < dt * (alight ? 38 : 22)) {
        p.set(at[0] + (Math.random() - 0.5) * 9 * k, at[1], at[2] + 2);
        smoke.add(p, v.set((Math.random() - 0.5) * 8, (Math.random() - 0.3) * 6, 80), alight ? 2.8 : 1.9, 4 * k, (alight ? 38 : 24) * k, alight ? 0.88 : 0.66);
      }
      if (alight && Math.random() < dt * 34) {
        p.set(at[0] + (Math.random() - 0.3) * 10 * k, at[1] - 0.6, at[2] - 1 + Math.random() * 4);
        fire.add(p, v.set(0, 1, 34), 0.5, 4.5 * k, 11 * k, 1);
      }
    },
    spark(at) {
      fx?.play('sparks', {position: new THREE.Vector3().fromArray(at), scale: 3});
      if (puffGap <= 0) { puffGap = 0.12; puff(at, 11); }
      p.fromArray(at);
      v.randomDirection().multiplyScalar(20);
      fire.add(p, v, 0.22, 2, 9, 1);
    },
    update(b, dt) {
      clock += dt;
      const seen = new Set();
      const volley = b.guard ? b.enemies.filter((e) => e.firing && e.prey != null).length : 0;   // three at once: each draws fewer, or the red hid her and the box round him
      for (const e of b.enemies) {
        seen.add(e.id);
        let g = planes.get(e.id) || take(e);
        if (!g) {
          g = makePlane(e.kind, skin, 'enemy'); scene.add(g); planes.set(e.id, g); g.userData.puff = 0;
          g.traverse((n) => { if (n.isMesh) n.material = litSkin(n.material); });
          // exhaust flame: what gives a fighter away in the dark, and through cloud
          const s = new THREE.Sprite(new THREE.SpriteMaterial({map: glintMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false, fog: false}));
          s.position.set(0, -0.3, -3.2);
          g.add(s); g.userData.glint = s;
          // a cold outline: the back faces of the coarse model, a little inflated, behind the aircraft. It shows as a thin bright edge in any light.
          const hg = PLAIN ? null : hullOf(e.kind);
          if (hg) { const h = new THREE.Mesh(hg, hullMat.clone()); h.frustumCulled = false; h.renderOrder = -1; g.add(h); g.userData.hull = h; }
          // a small hot flame at the exhaust: the point you follow. The soft halo behind it is faint (the old red disc hid the aircraft it was for)
          const fm = new THREE.Sprite(new THREE.SpriteMaterial({map: glintMap, color: 0xffe2b0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false, fog: false}));
          fm.position.copy(s.position); fm.renderOrder = 8; g.add(fm); g.userData.flame = fm;   // after the veil, so murk does not swallow the flame
          // and now and then the light catches his canopy
          const f = new THREE.Sprite(new THREE.SpriteMaterial({map: flashMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false, fog: false, opacity: 0}));
          g.add(f); g.userData.flash = f;
          const cp = CANOPY[e.kind];
          if (cp) {
            for (const [key, mat, k] of [['glass', glassMat, 1], ['crack', crackMat, 1.012]]) {
              const m = new THREE.Mesh(domeGeo, mat); m.position.set(0, cp.y, cp.z); m.scale.set(cp.hx * k, cp.hy * k, cp.hz * k); m.renderOrder = 7; m.visible = false; m.frustumCulled = false;
              g.add(m); g.userData[key] = m;
            }
          }
        }
        // far off the exhaust is still a warm point you can follow, and the airframe is drawn a little larger than true size so it never shrinks below
        // about half a degree across: a real gunner's eye does the same with a bright aircraft against dark sky
        const far = Math.min(1, Math.max(0, (Math.hypot(...e.p) - 550) / 700)), gl = g.userData.glint;
        if (g.userData.hull) { const h = g.userData.hull, pxw = Math.max(14, 10.5 * planeS0(e) / Math.hypot(...e.p) / (2 * Math.tan(camera.fov * Math.PI / 360)) * innerHeight); // the outline follows the size on screen: under 40 px a thick near-white edge (the plane is a speck and must be found); 40-120 px a thinner pale blue-grey one
          // with more of the plane's own skin showing; over 120 px (and in cutscenes and kill cams) none: the soft rim light on the skin is enough
          const k = Math.min(1, Math.max(0, (pxw - 40) / 30));
          h.scale.setScalar(LIT ? Math.min(1.5, 1 + (6 - 3.6 * k) / pxw) : Math.min(1.45, 1 + (5.5 - 3.1 * k) / pxw));
          if (LIT) { const n = Math.min(1, Math.max(0, (pxw - 24) / 26)) * Math.min(1, Math.max(0, (650 - Math.hypot(...e.p)) / 350)); h.material.color.setRGB(0.8 - 0.7 * n, 0.9 - 0.77 * n, 1.05 - 0.82 * n); }   // far off a bright rim, whatever the screen else h.material.color.setRGB(0.93 - 0.35 * k, 0.96 - 0.28 * k, 1 - 0.2 * k);   // lit sky: a dark aeroplane with a thin moonlit edge. High up the sky is still deep blue, and a dark edge there left nothing to see
          h.visible = e.state !== 'down' && !cut && pxw < 120; }
        const hide = !!this.hideGlow;   // tests measure the aircraft with the glow off
        g.userData.flame.visible = e.state !== 'down' && !hide;
        gl.visible = PLAIN && g.userData.flame.visible;   // the faint halo is gone (a draw item per fighter for almost nothing): the flame and the outline carry the plane
        pickLevel(g, 10.5 * (PLAIN ? 1 : planeS0(e)) / Math.hypot(...e.p) / (2 * Math.tan(camera.fov * Math.PI / 360)) * innerHeight, cut);
        const flick = 0.75 + 0.25 * Math.sin(clock * 9 + e.ph) ** 2;
        gl.material.opacity = PLAIN ? glintK * (0.8 - 0.1 * far) * flick : Math.max(glintK, 0.6) * 0.22 * flick;   // halo at most 22%
        g.userData.flame.material.opacity = PLAIN ? 0 : Math.max(glintK, 0.6) * 0.95 * flick;
        // a fighter must be findable in a second on a 390 px tall screen: drawn at least 2 degrees across on a phone (0.9 on a PC), and a phone also
        // draws everything a little larger (the same wingspan is half as many pixels). ?plainfighters is the old, true-size look.
        const dist = Math.hypot(...e.p), boost = PLAIN ? 1 : SMALL ? 1.4 : 1;
        const planeS = PLAIN ? 1 : planeSize(dist), planeW = 10.5 * planeS / dist / (2 * Math.tan(camera.fov * Math.PI / 360));   // the plane's width in screen heights
        // the exhaust glow never grows past twice the plane's own width: a big red ball hides the aircraft it is meant to point at
        // a sprite with sizeAttenuation off is about 4.9 screen heights per unit of scale: a glow twice the plane's width is 0.4 x planeW
        gl.scale.setScalar(PLAIN ? (0.014 + 0.014 * far) * boost : Math.min((0.014 + 0.014 * far) * boost, Math.max(0.004, planeW * 0.3)));
        g.userData.flame.scale.setScalar(Math.max(0.0035, planeW * 0.07));
        g.scale.setScalar(PLAIN ? Math.min(2.4, Math.max(1, dist * 0.0105 / 10.5)) : planeS);
        const fl = g.userData.flash, flash = this.forceGlint ?? glintFlash(clock, e.ph);
        fl.material.opacity = far * flash * glintK;
        fl.visible = fl.material.opacity > 0.02 && e.state !== 'down' && !hide;
        fl.scale.setScalar(0.05 * (0.55 + 0.45 * flash));   // the canopy flash is a deliberate signal and keeps its size; only the exhaust glow is capped
        g.position.fromArray(e.p);
        v.fromArray(e.nose || e.v);
        if (v.lengthSq() > 1) g.lookAt(p.copy(g.position).sub(v));
        if (e.state === 'down') g.rotateZ(e.fallT * 3.2);
        // the flash sits a little toward the eye, or his own airframe hides it
        if (fl.visible) { g.updateMatrixWorld(); fl.position.copy(g.worldToLocal(camera.getWorldPosition(p))).setLength(14); }
        const hurt = e.state === 'down' ? 1 : 1 - e.hp / (e.hp0 || ENEMY.hp[e.kind]);
        if (g.userData.glass) { g.userData.glass.visible = cut; g.userData.crack.visible = cut && hurt > 0.45; }
        g.userData.puff -= dt;
        if (hurt > 0.3 && g.userData.puff <= 0 && dt > 0) {
          g.userData.puff = e.state === 'down' ? 0.035 : 0.09;
          // the air streams past toward the tail, so smoke is left behind
          smoke.add(g.position, p.set(0, 0, 60), e.state === 'down' ? 2.6 : 1.4, 3, e.state === 'down' ? 26 : 13, 0.5 + hurt * 0.4);
          if (e.state === 'down') fire.add(g.position, p.set(0, 0, 40), 0.45, 5, 12, 1);
        }
        g.userData.cloud = (g.userData.cloud || 0) - dt;
        if (hurt > 0 && g.userData.cloud <= 0 && dt > 0) {
          g.userData.cloud = e.state === 'down' ? 0.16 : 0.5 - 0.25 * hurt;
          puff(e.p, e.state === 'down' ? 22 : 10 + 6 * hurt);
        }
        if (e.firing && dt > 0 && Math.random() < dt * (b.guard && e.prey != null ? 22 / (1 + volley) : 22) && shots.length < 240 && (!volley || e.prey == null || shots.reduce((n, s) => n + (s.id === e.id), 0) < Math.max(2, Math.min(6, Math.floor(9 / volley))))) {
          const from = g.position.clone(), prey = e.prey != null && b.squad.ships.find((x) => x.id === e.prey);
          const to = v.set((Math.random() - 0.5) * 90, (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 90);
          if (prey) { to.multiplyScalar(0.3); to.x += prey.pos[0]; to.y += prey.pos[1]; to.z += prey.pos[2]; }
          const far = to.sub(from).length(), fat = !!b.guard && !!prey;
          shots.push({p: from, d: to.clone().normalize(), life: fat ? far / SLOW + Math.random() * 0.2 : 1.3, fat, id: e.id});
          fire.add(from, p.fromArray(e.v), 0.09, 4, 7, 1);
        }
      }
      for (const [id, g] of planes) if (!seen.has(id)) { scene.remove(g); planes.delete(id); keep(g); }
      // the rim brightens as the reticle nears a fighter (visual only)
      camera.getWorldDirection(aimD); camera.getWorldPosition(camP); let near = 0;
      for (const g of planes.values()) { toE.copy(g.position).sub(camP).normalize(); near = Math.max(near, 1 - Math.min(1, Math.acos(Math.min(1, aimD.dot(toE))) / 0.35)); }
      rimK.value += (((PLAIN ? 0.8 : LIT ? 0.25 : 2.2) + (PLAIN ? 1.1 : LIT ? 0.3 : 1.6) * near) * (PLAIN ? glintK : Math.max(glintK, 0.75)) - rimK.value) * Math.min(1, dt * 8 + 0.02);
      let n = 0; const seen2 = {eye: camP, look: this.two ? null : aimD, f: innerHeight / 2 / Math.tan(camera.fov * Math.PI / 360)};   // two: two gunners, each with a camera of his own
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i];
        s.p.addScaledVector(s.d, (s.fat ? SLOW : 820) * dt); s.life -= dt;
        if (s.life <= 0) { shots.splice(i, 1); continue; }
        const big = s.fat ? FAT : one, k = streak(s.p, s.d, 3.5 * big.z, 3.5 * big.z, 0.11 * big.x, seen2, s.fat ? 2 : 0, s.fat ? 4 : undefined); if (!k) continue;   // fat: fired at one of the bombers. 2 to 4 pixels: he has to see who is being shot at, and still see her and the fighter behind it
        q.setFromUnitVectors(fwd, s.d); m.compose(s.p, q, thin.set(big.x * k, big.y * k, big.z)); tr.setColorAt(n, s.ours ? THEIRS : HIS); tr.setMatrixAt(n++, m);
      }
      for (let i = n; i < trDrawn; i++) tr.setMatrixAt(i, HIDDEN);
      trDrawn = n; tr.geometry.instanceCount = Math.min(1024, n + 1);   /* not tr.count: see js/guns.js */ tr.instanceMatrix.needsUpdate = true; if (n) tr.instanceColor.needsUpdate = true;
      if (falling.length) stepBombs(dt);
      if (jumpers.length || chutes.visible) stepChutes(dt);
      smoke.update(dt); bank.update(dt); wisps.update(dt); cloud.update(dt); hot.update(dt); fire.update(dt);
    },
    mark(b, on, range = Infinity) {
      let n = 0; const boxes = [];
      const IW = innerWidth, IH = innerHeight, tanHalf = Math.tan(camera.fov * Math.PI / 360);   // read once: each read can flush layout
      if (on) for (const e of b.enemies) {
        if (e.state === 'down' || n >= marks.length) continue;
        // in the murk only the close ones are marked, and anyone who is shooting
        if (!e.firing && Math.hypot(...e.p) > range) continue;
        p.fromArray(e.p);
        if (v.copy(p).applyMatrix4(camera.matrixWorldInverse).z > -2) continue;
        const d = -v.z;
        p.project(camera);
        if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1) continue;
        const size = Math.min(230, Math.max(46, 13 / d * IH / (2 * tanHalf) * 1.25));
        const el = marks[n++];
        el.hidden = false;
        // every style write costs a style recalculation: only write what changed, in whole pixels
        const sz = Math.round(size), dur = (0.5 + Math.min(1.6, d / 1100)).toFixed(1) + 's';
        if (el.__sz !== sz) { el.__sz = sz; el.style.width = sz + 'px'; el.style.height = Math.round(sz * 0.7) + 'px'; }
        // a slow pulse far off, quickening as he closes; the far ones are a little fainter, the near ones solid
        if (el.__dur !== dur) { el.__dur = dur; el.style.animationDuration = dur; }
        // the guard ship has a row of ships and dials at the top: a box never lies on it, it waits under it and points up
        const top = b.guard ? (IH > IW ? 100 : 36) : -999, y0 = Math.round((1 - p.y) / 2 * IH - sz * 0.35), y = Math.max(top, y0), high = y0 < top - 12;
        if (el.__high !== high) { el.__high = high; el.classList.toggle('high', high); }
        const tf = `translate(${Math.round((p.x + 1) / 2 * IW - sz / 2)}px, ${y}px)`;
        if (el.__tf !== tf) { el.__tf = tf; el.style.transform = tf; }
        boxes.push([(p.x + 1) / 2 * IW, y + sz * 0.35, sz / 2]);
        const t = Math.round(Math.hypot(...e.p) / 10) * 10 + ' m';
        if (el.lastElementChild.textContent !== t) el.lastElementChild.textContent = t;
      }
      for (let i = n; i < marks.length; i++) marks[i].hidden = true;
      seeThrough(boxes, IW, IH);
    },
    // an arrow round the sight toward the nearest fighter, while he is out of the gunner's view
    point(b, on, cam = camera, el = arrowEl, cx = 0.5, share = 1) {
      let best = null, bd = Infinity;
      for (const e of b.enemies) {
        if (e.state === 'down') continue;
        // whoever is coming to shoot at us goes before a lone fighter, however near that one is: he is what sinks the ship
        const d = Math.hypot(...e.p), k = d + (e.lone || e.prey != null || e.state !== 'run' || d > 1100 ? 5000 : 0);
        if (k < bd) { bd = k; best = e; }
      }
      if (best) bd = Math.hypot(...best.p);
      if (!on || !best) { el.hidden = true; return; }
      el.style.left = cx * 100 + '%';
      p.fromArray(best.p);
      v.copy(p).applyMatrix4(cam.matrixWorldInverse);
      const behind = v.z > 0;
      p.project(cam);
      if (!behind && Math.abs(p.x) < 0.85 && Math.abs(p.y) < 0.8) { el.hidden = true; return; }
      const a = Math.atan2(v.y, v.x), r = Math.min(innerWidth * share, innerHeight) * 0.33;
      el.hidden = false;
      // kept whole on the screen: a narrow phone would otherwise cut the label off, or put it under the FIRE plate
      const half = el.lastElementChild.offsetWidth / 2 + 6, mid = innerWidth * cx, edge = document.body.classList.contains('touch') ? 130 : 6;
      const dx = Math.min(innerWidth - edge - half - mid, Math.max(half - mid, Math.cos(a) * r));
      el.style.transform = `translate(-50%, -50%) translate(${dx}px, ${-Math.sin(a) * r}px)`;
      el.firstElementChild.style.transform = `rotate(${-a}rad)`;
      el.dataset.t = bd < 350 ? 'near' : bd < 800 ? 'mid' : 'far';   // threat colour by range
      el.style.setProperty('--k', (1 - Math.min(1, bd / 1400)).toFixed(2));   // the range tick: longer as he closes
      const t = `${clockOf(best.p)} · ${Math.round(bd / 10) * 10} m`;
      if (el.lastElementChild.textContent !== t) el.lastElementChild.textContent = t;
    },
  };
}
