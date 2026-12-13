// UC-SBF17 / UC-SBF18: the satire's blood. Over-the-top cartoon blood and destructible heroes, all in the view (no sim rule changes,
// nothing here travels over the network; a guest draws the same blood from the same fx events).
//
//   Gore level      0..1 from the GORE meter (goremeter.js), default 1 = max. Every amount below is a curve through the three old settings
//                   (Off at 0, Normal at .5, Extra at 1), read each time something spawns, so sliding it scales all of it at once.
//   Spray           every hero hit on the boss and every boss hit on a hero (read from the fx events 'tx': a number in the hit's colour)
//                   throws droplets and streaks scaled by the damage; big hits, crits and supers burst. One instanced mesh, capped.
//   Splats          droplets that land on the walkway leave a splat (instanced decal quads, 20 s, capped); hits on the boss leave a decal
//                   on its surface (ray from the camera through the hit, parented to the boss pivot); every ~8 % of boss health lost
//                   leaves a wound decal that stays. Wound mask: a noise mask in the material shader, driven by (1 - hp), darkens the
//                   hero (and the boss) with dried blood.
//   Dismemberment   UC-SBF25: a hero falls apart as their health drops. Under 50 % an arm comes off, under 25 % the other arm or a leg
//                   (limbs.js decides which, from the snapshot's hp and the hero id, so every client cuts the same limb); going down takes
//                   what is left (an arm, a leg or the head). The bone chain collapses (scale ~0 at the joint, re-applied after the
//                   animation mixer every frame), a red stump cap sits on the joint, and a COPY of the limb (the model's skinned triangles of
//                   that chain only, pose copied at the cut) tumbles as a rigid body onto the walkway. The copies, their materials and the
//                   caps are BUILT AHEAD, per hero, in idle slices after it appears, and pooled: a cut only copies the pose, places, shows
//                   and throws. Stumps spurt, then drip, then pool. Limbs grow back with a pop on revive or at the next fight.
//   Stickmen        Doodle and Sketch burst into their own drawn pieces (the cylinders, the head, the weapon) with ink and blood.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {getGore, lerp3} from './goremeter.js';
import {limbPlan, limbCuts, limbReset, limbLens} from './limbs.js';   // UC-SBF25: which limb at which health
import {createBossBlood} from './bossblood.js';
import {veilAt} from './bloodrule.js';
import {levelOf} from './bosslevel.js';   // UC-SBF30: the boss's own blood (storm-light), boss only

// the gore level (goremeter.js, kept in save.data.settings.gore by save.js): 0..1, 1 = what Extra always was, .5 = Normal, 0 = off. getBlood stays the name view.js and the lens read it by.
export const getBlood = getGore;

const UP = new THREE.Vector3(0, 1, 0), ZP = new THREE.Vector3(0, 0, 1);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(),
  _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _col = new THREE.Color(), _e = new THREE.Euler();
const CAPGEO = new THREE.SphereGeometry(1, 10, 8), CAPMAT = new THREE.MeshBasicMaterial({color: '#b3101c'}), own = (m) => { m.userData.goreOwn = 1; return m; };
const R = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DECK = {x: 12.5, z0: -4.5, z1: 3.5}, G = 20;
const REDS = ['#e11d2a', '#c1121f', '#ff3b4a', '#9b0f1a', '#d90429'].map((c) => new THREE.Color(c));
const DARK = new THREE.Color('#5e0a12'), INK = new THREE.Color('#0b1024');   // ink for the stickmen

/* ---------- the blood-soaked mask (a material patch): dried blood where a noise field is above a threshold that falls as the wound grows ---------- */
const WOUND = new WeakMap();   // material -> its uniforms (a cloned material must not inherit them, so not userData)
function patchWound(m, height) {
  if (WOUND.has(m)) return WOUND.get(m);
  const u = {w: {value: 0}, h: {value: height || 1}};
  WOUND.set(m, u);
  // chain onto a patch the material already has (view.js's void clip on the bosses) instead of replacing it
  const prevPatch = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? m.onBeforeCompile : null;
  const prevKey = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : '';
  m.onBeforeCompile = (sh, r) => {
    if (prevPatch) prevPatch(sh, r);
    sh.uniforms.uGoreW = u.w; sh.uniforms.uGoreH = u.h;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGoreP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGoreP=transformed;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vGoreP;uniform float uGoreW;uniform float uGoreH;
float gHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float gNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(gHash(i),gHash(i+vec3(1,0,0)),f.x),mix(gHash(i+vec3(0,1,0)),gHash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(gHash(i+vec3(0,0,1)),gHash(i+vec3(1,0,1)),f.x),mix(gHash(i+vec3(0,1,1)),gHash(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float gm=0.;if(uGoreW>.001){vec3 gp=vGoreP/uGoreH*6.;float n=gNoise(gp)*.65+gNoise(gp*2.7)*.35;float t=1.-uGoreW*.45;gm=smoothstep(t,t+.06,n);
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.55,.12,.12)+vec3(.10,.0,.005),gm*.7);}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=1.-gm*.75;');
  };
  m.customProgramCacheKey = () => prevKey + 'sbf-gore-1';
  m.needsUpdate = true;
  return u;
}
// view.js puts the wound patch on hero and boss materials when it makes them (at no wound), so the shader a fight needs is the one
// compiled behind the title and in hero select, not a new one linked in the fight's first frame (a ~1 s held frame, measured)
export function prepareWound(m, height) { return patchWound(m, height); }
export function meshHeight(root) {
  let h = 0;
  root.traverse((n) => { if (n.isMesh && n.geometry) { if (!n.geometry.boundingBox) n.geometry.computeBoundingBox(); h = Math.max(h, n.geometry.boundingBox.getSize(_a).y); } });
  return h || 1;
}

/* ---------- the splat atlas: 8 cartoon tiles (4 round, 2 streaks, 1 drip, 1 droplet cluster) drawn once ---------- */
function makeAtlas() {
  const T = 128, cv = document.createElement('canvas');
  cv.width = T * 4; cv.height = T * 2;
  const g = cv.getContext('2d');
  const blob = (cx, cy, r, wob, stretch = 1, ang = 0) => {
    g.save(); g.translate(cx, cy); g.rotate(ang); g.beginPath();
    const N = 16, ph = Math.random() * 6;
    for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, rr = r * (1 + wob * Math.sin(a * 3 + ph) * .45 + (Math.random() - .5) * wob * .5);
      const x = Math.cos(a) * rr * stretch, y = Math.sin(a) * rr; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.closePath(); g.fillStyle = '#c1121f'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#6b0a14'; g.stroke();
    g.beginPath(); g.ellipse(-r * .3 * stretch, -r * .35, r * .22 * stretch, r * .12, -.5, 0, 7); g.fillStyle = 'rgba(255,170,170,.55)'; g.fill(); g.restore();
  };
  const dots = (cx, cy, n, d0, d1, r0, r1, ang = null, spread = 6.3) => {
    for (let i = 0; i < n; i++) { const a = (ang == null ? Math.random() * 6.3 : ang + (Math.random() - .5) * spread), d = R(d0, d1), r = R(r0, r1);
      g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r, 0, 7); g.fillStyle = '#b3101c'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#6b0a14'; g.stroke(); }
  };
  for (let t = 0; t < 8; t++) {
    const cx = (t % 4) * T + T / 2, cy = Math.floor(t / 4) * T + T / 2;
    if (t < 4) { blob(cx, cy, R(26, 34), .5); dots(cx, cy, 5 + t, 38, 54, 2.5, 7); }
    else if (t < 6) { const a = t === 4 ? .3 : -.4; g.save(); g.translate(cx, cy); blob(-18, 0, 22, .5, 1.4, a); g.restore(); dots(cx, cy, 9, 10, 52, 2, 6, a, .7); }
    else if (t === 6) { blob(cx, cy - 22, 24, .45); for (let i = -1; i <= 1; i++) { const x = cx + i * 17 + R(-3, 3), L = R(26, 52);
        g.beginPath(); g.moveTo(x - 4, cy - 22); g.lineTo(x + 4, cy - 22); g.lineTo(x + 2.5, cy - 22 + L); g.arc(x, cy - 22 + L, 3.5, 0, Math.PI); g.closePath();
        g.fillStyle = '#c1121f'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#6b0a14'; g.stroke(); } }
    else { dots(cx, cy, 16, 4, 50, 3, 9); }
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

/* ---------- decal quads: instanced, per-instance (tile, alpha, shade), fade over their life ---------- */
class Splats {
  constructor(parent, cap, atlas, name) {
    this.cap = cap; this.items = [];
    const geo = new THREE.PlaneGeometry(1, 1);
    this.info = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.info.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aInfo', this.info);
    const mat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: {map: {value: atlas}},
      vertexShader: 'attribute vec4 aInfo;varying vec2 vUv;varying vec4 vI;void main(){vUv=uv;vI=aInfo;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform sampler2D map;varying vec2 vUv;varying vec4 vI;void main(){vec2 uv=(vUv+vec2(mod(vI.x,4.),floor(vI.x/4.)))/vec2(4.,2.);vec4 t=texture2D(map,uv);gl_FragColor=vec4(t.rgb*vI.z,t.a*vI.y);}'});
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.raycast = () => {}; this.mesh.name = name; this.mesh.renderOrder = 2;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    parent.add(this.mesh);
  }
  add(p, n, size, tile, life, o = {}) {
    if (this.items.length >= this.cap) { const i = this.items.findIndex((s) => !s.perm); this.items.splice(i < 0 ? 0 : i, 1); }
    const q = new THREE.Quaternion().setFromUnitVectors(ZP, n).multiply(_q.setFromAxisAngle(ZP, o.rot ?? R(0, 6.28)));
    this.items.push({p: p.clone(), q, size, tile, life, age: 0, grow: o.grow || 0, shade: o.shade ?? 1, perm: !!o.perm, a: o.alpha ?? .92});
  }
  clear(permToo = true) { this.items = permToo ? [] : this.items.filter((s) => s.perm); }
  update(dt) {
    const it = this.items;
    for (let i = it.length - 1; i >= 0; i--) { const s = it[i]; s.age += dt; if (!s.perm && s.age > s.life) it.splice(i, 1); }
    for (let i = 0; i < it.length; i++) {
      const s = it[i], fade = s.perm ? 1 : clamp((s.life - s.age) / 5, 0, 1), pop = s.grow ? 1 - Math.exp(-s.age * s.grow) : .55 + .45 * Math.min(1, s.age / .1);
      _s.set(s.size * pop, s.size * pop, 1); _m.compose(s.p, s.q, _s); this.mesh.setMatrixAt(i, _m);
      this.info.setXYZW(i, s.tile, Math.min(1, s.age / .05) * fade * s.a, s.perm ? .8 : 1 - .3 * Math.min(1, s.age / s.life), 0);
    }
    this.mesh.count = it.length; this.mesh.instanceMatrix.needsUpdate = true; this.info.needsUpdate = true;
  }
}

/* ---------- droplets and streaks: one instanced mesh, swap-remove, gravity, a splat where they land on the walkway ---------- */
class Drops {
  constructor(scene, max, onLand, camera) {
    this.max = max; this.n = 0; this.onLand = onLand; this.camera = camera; this.guard = [];   // guard: x, y of each hero, set every frame
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3); this.col = new Float32Array(max * 3);
    this.life = new Float32Array(max); this.size = new Float32Array(max); this.str = new Float32Array(max);
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), new THREE.MeshLambertMaterial({color: 0xffffff, emissive: 0x4a0508}), max);   // lit: a dark side and a lighter rim, so it reads as a round drop
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.raycast = () => {};
    scene.add(this.mesh);
  }
  add(x, y, z, vx, vy, vz, size, col, life, str) {
    if (this.n >= this.max) return false;
    const i = this.n++, j = i * 3;
    this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; this.v[j] = vx; this.v[j + 1] = vy; this.v[j + 2] = vz;
    this.col[j] = col.r; this.col[j + 1] = col.g; this.col[j + 2] = col.b; this.life[i] = life; this.size[i] = size; this.str[i] = str; return true;
  }
  kill(i) {
    const l = --this.n; if (i === l) return;
    for (let k = 0; k < 3; k++) { this.p[i * 3 + k] = this.p[l * 3 + k]; this.v[i * 3 + k] = this.v[l * 3 + k]; this.col[i * 3 + k] = this.col[l * 3 + k]; }
    this.life[i] = this.life[l]; this.size[i] = this.size[l]; this.str[i] = this.str[l];
  }
  update(dt) {
    const ic = this.mesh.instanceColor.array;
    for (let i = this.n - 1; i >= 0; i--) {
      const j = i * 3; this.v[j + 1] -= G * dt; this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt; this.life[i] -= dt;
      const x = this.p[j], y = this.p[j + 1], z = this.p[j + 2];
      if (y <= .02 && y > -1 && Math.abs(x) < DECK.x && z > DECK.z0 && z < DECK.z1 && this.v[j + 1] < 0) { this.onLand(x, z, this.size[i], this.col[j], this.col[j + 1], this.col[j + 2]); this.kill(i); continue; }
      if (y < -9 || z > 4.5 || this.life[i] <= 0) this.kill(i);   // z > 4.5: nothing between the camera and the arena
    }
    for (let i = 0; i < this.n; i++) {
      const j = i * 3, vx = this.v[j], vy = this.v[j + 1], vz = this.v[j + 2], sp = Math.hypot(vx, vy, vz) || 1e-3, s = this.size[i], f = Math.min(1, this.life[i] * 3);
      _a.set(vx / sp, vy / sp, vz / sp); _q.setFromUnitVectors(UP, _a);
      // world sizes for a 2.9 tall hero: a drop in flight is a thin streak along its velocity (half as wide as it was, at least 2.4x as long as wide),
      // never grown with distance, shrunk close to the camera, and shrunk again while it passes in front of a hero (you never lose a hero behind gore)
      const cd = Math.hypot(this.p[j] - this.camera.position.x, this.p[j + 1] - this.camera.position.y, this.p[j + 2] - this.camera.position.z), near = clamp(cd / 12, .15, 1);
      const C = this.camera.position, veil = veilAt(this.p[j], this.p[j + 1], this.p[j + 2], C.x, C.y, C.z, this.guard);   // blood-flood: what the camera sees in front of a hero
      const w = Math.min(s, .22) * f * near * .5 * veil, ln = Math.min(w * (2.4 + Math.min(this.str[i] * sp * .12 + sp * .12, 4.5)), .3 * near * veil);
      _s.set(w, Math.max(w * 2.4, ln), w);
      _m.compose(_c.set(this.p[j], this.p[j + 1], this.p[j + 2]), _q, _s); this.mesh.setMatrixAt(i, _m);
      ic[j] = this.col[j]; ic[j + 1] = this.col[j + 1]; ic[j + 2] = this.col[j + 2];
    }
    this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
  }
}

/* ---------- a rigid chunk (a severed limb, a stick piece, a head): gravity, bounce, comes to rest lying down on the walkway ---------- */
class Chunk {
  constructor(g, axis, half, rad, v, ang) {
    this.g = g; this.axis = axis.clone().normalize(); this.half = half; this.rad = rad; this.v = v; this.ang = ang; this.rest = false; this.age = 0;
    this.bleed = null; this.pop = -1;
  }
  step(dt) {
    this.age += dt;
    if (this.pop >= 0) { this.pop += dt; const u = this.pop / .28; this.g.scale.setScalar(Math.max(0, 1 - u)); return; }
    if (this.rest) return;
    const g = this.g, c = g.position, v = this.v;
    v.y -= G * dt; c.addScaledVector(v, dt);
    const w = this.ang.length(); if (w > 1e-4) { _q.setFromAxisAngle(_a.copy(this.ang).multiplyScalar(1 / w), w * dt); g.quaternion.premultiply(_q); }
    g.quaternion.normalize();
    _b.copy(this.axis).applyQuaternion(g.quaternion).multiplyScalar(this.half);
    const low = c.y - Math.abs(_b.y) - this.rad;
    if (low < 0) {
      c.y -= low;
      if (v.y < 0) { v.y = v.y < -3 ? -v.y * .3 : 0; v.x *= .72; v.z *= .72; this.ang.multiplyScalar(.55); }
      const k = Math.exp(-6 * dt); v.x *= k; v.z *= k; this.ang.multiplyScalar(Math.exp(-4 * dt));
      if (this.half < .01) { if (Math.hypot(v.x, v.z) < .3 && w < 1.5) { this.rest = true; c.y = this.rad; } }
      else if (Math.hypot(v.x, v.z) < 1.2) {   // slow enough: roll the long axis flat so the limb lies on the deck
        _a.copy(_b).normalize(); _c.set(_a.x, 0, _a.z); if (_c.lengthSq() < 1e-6) _c.set(1, 0, 0); _c.normalize();
        _q2.setFromUnitVectors(_a, _c); _q.identity().slerp(_q2, Math.min(1, dt * 9)); g.quaternion.premultiply(_q);
        if (Math.abs(_b.y) < .04 * Math.max(.3, this.half) && Math.hypot(v.x, v.z) < .15 && w < .3) { this.rest = true; c.y = this.rad; }
      }
    }
    c.z = clamp(c.z, DECK.z0 + .2, DECK.z1 - .3); c.x = clamp(c.x, -DECK.x + .3, DECK.x - .3);
    if (c.y < -9) { this.rest = true; }
  }
  stump(pos, dir) { pos.copy(this.axis).multiplyScalar(this.half).applyQuaternion(this.g.quaternion).add(this.g.position); dir.copy(this.axis).applyQuaternion(this.g.quaternion); }
}

/* ---------- the model rigs: which bones form each part (HeroArt maps the bone names; a rig may lack some) ---------- */
const PARTS = {
  'arm.L': {root: 'UpperArm.L', ext: 'Fist.L', rad: .09}, 'arm.R': {root: 'UpperArm.R', ext: 'Fist.R', rad: .09},
  'leg.L': {root: 'UpperLeg.L', ext: 'Foot.L', rad: .12}, 'leg.R': {root: 'UpperLeg.R', ext: 'Foot.R', rad: .12},
  head: {root: 'Head', alt: 'Neck', ext: null, rad: .24},
};
const rootBone = (o, part) => { const P = PARTS[part]; return o.bones[P.root] || (P.alt && o.bones[P.alt]) || null; };
// a rig whose weapon (or instrument) is skinned to BOTH hands cannot lose an arm without the weapon tearing (HeroArt keepRest on both hands)
const armsOK = (o) => { const k = (o.art && o.art.keepRest) || []; return !(k.includes('LeftHand') && k.includes('RightHand')); };
const partsFor = (o) => Object.keys(PARTS).filter((p) => {
  const P = PARTS[p]; if (!rootBone(o, p)) return false;
  if (p === 'head') return true;
  return !!o.bones[P.ext] && (p.startsWith('leg') || armsOK(o));
});
const isDesc = (anc, n) => { for (let k = n; k; k = k.parent) if (k === anc) return true; return false; };

// stick pieces: which drawn segments make each limb (names are makeStick's seg keys and joint indices)
const STICK_PARTS = {
  'arm.1': {segs: ['ua1', 'fa1'], joints: [4, 6], weapon: true}, 'arm.2': {segs: ['ua2', 'fa2'], joints: [5, 7]},
  'leg.1': {segs: ['th1', 'sh1'], joints: [1]}, 'leg.2': {segs: ['th2', 'sh2'], joints: [2]}, head: {segs: ['ne'], joints: [], head: true},
};

export function createGore(ctx) {
  const {scene, camera, heroes, boss, ROSTER, coarse, reduce, headW, puff} = ctx;
  const atlas = makeAtlas();
  const dens = (coarse ? .5 : 1) * (reduce ? .6 : 1);
  const deckSplats = new Splats(scene, coarse ? 110 : 260, atlas, 'goreDeck'); deckSplats.mesh.position.y = 0;
  const bossSplats = new Splats(boss.pivot, coarse ? 24 : 48, atlas, 'goreBoss');
  const bossWounds = new Splats(boss.pivot, 18, atlas, 'goreWounds');
  // UC-SBF30 3: the boss bleeds storm-light: its decals, drops and pools use bossblood.js's look; hero blood keeps the drops below
  const bossBlood = createBossBlood({scene, camera, coarse, reduce, atlas});
  bossSplats.mesh.material = bossBlood.decalMaterial(); bossWounds.mesh.material = bossBlood.decalMaterial();
  let landT = 0;
  const drops = new Drops(scene, coarse ? 280 : 760, (x, z, size, r, g, b) => {
    if (getGore() <= 0 || Math.random() > lerp3(getGore(), 0, .07, .11)) return;
    const big = size > .1;
    deckSplats.add(_c.set(x, .02, z), UP, size * R(big ? 4 : 3, big ? 8 : 6), big ? (Math.random() * 4 | 0) : 7, 20, {shade: .85 + Math.random() * .15});
  }, camera);
  const stumps = [], chunks = [], timers = [], hstate = new Map();
  const maxChunks = coarse ? 5 : 10;
  const rc = new THREE.Raycaster();
  let S = null, prevPh = null, prevBid = null, bossHpSeen = 1, lastBossHit = null, rayT = 0, rayMs = 0;
  const M = () => lerp3(getGore(), 0, .5, 1);   // amount of blood, Extra = 1

  /* ---- spray ---- */
  function pick(cols) { return cols[Math.random() * cols.length | 0]; }
  function spray(x, y, z, dx, dy, dz, n, speed, o = {}) {
    if (getGore() <= 0) return;
    n = Math.round(n * lerp3(getGore(), 0, .5, 1) * dens);
    for (let i = 0; i < n; i++) {
      const st = Math.random() < (o.streaks ?? .3), sp = speed * R(.35, 1.1);
      _a.set(dx + R(-.7, .7), dy + R(-.5, .7), dz + R(-.7, .7)).normalize();
      const col = o.ink && Math.random() < .5 ? o.ink : (Math.random() < .15 ? DARK : pick(REDS));
      drops.add(x, y, z, _a.x * sp, _a.y * sp, _a.z * sp, (st ? R(.035, .06) : R(.05, .13)) * (o.size || 1) * lerp3(getGore(), 1, 1, 1.25), col, R(1.6, 3), st ? 1 : 0);
    }
  }
  // blood on the boss: a decal where the ray from the camera through the hit meets the boss, on its pivot
  const proxyOf = new WeakMap();
  function restProxies() {
    const out = [];
    boss.pivot.traverse((n) => {
      if (!n.isMesh || n.name.startsWith('gore') || !n.visible) return;
      if (!n.isSkinnedMesh) { out.push(n); return; }
      let p = proxyOf.get(n);
      if (!p) {   // the rig's skinned positions, taken ONCE (the raw geometry sits in another frame: the rigs' bones carry a ~0.05 scale)
        const g = new THREE.BufferGeometry(), pos = n.geometry.attributes.position, arr = new Float32Array(pos.count * 3), v = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) { n.getVertexPosition(i, v); arr[i * 3] = v.x; arr[i * 3 + 1] = v.y; arr[i * 3 + 2] = v.z; }
        g.setAttribute('position', new THREE.BufferAttribute(arr, 3)); if (n.geometry.index) g.setIndex(n.geometry.index); g.computeBoundingSphere(); g.computeBoundingBox();
        p = new THREE.Mesh(g, new THREE.MeshBasicMaterial({side: n.material.side ?? THREE.FrontSide})); p.matrixAutoUpdate = false; proxyOf.set(n, p);
      }
      p.matrixWorld.copy(n.matrixWorld); out.push(p);
    });
    return out;
  }
  function bossDecal(x, y, z, size, perm) {
    if (!boss.ready) return null;
    _a.set(x, y, z).sub(camera.position).normalize(); rc.set(camera.position, _a); rc.far = 140;
    // the ray meets a plain copy of the boss as it stood the first time it was hit: a skinned raycast skins every vertex on the CPU (measured
    // ~60 ms a call on the 30k-triangle Meshy rigs, a hitch every 0.5-0.9 s of a fight; final pass 2026-12-10), the copy costs a few ms. The
    // decal is parented to the pivot, not to a bone, so it never followed the posed arms anyway.
    const t0 = performance.now(), hit = rc.intersectObjects(restProxies(), false)[0];
    rayMs = rayMs * .9 + (performance.now() - t0) * .1;
    if (!hit || !hit.face) return null;
    _b.copy(hit.face.normal).transformDirection(hit.object.matrixWorld); if (_b.dot(_a) > 0) _b.negate();
    const lp = boss.pivot.worldToLocal(_c.copy(hit.point).addScaledVector(_b, .12)), ln = boss.pivot.worldToLocal(_b.clone().add(hit.point)).sub(boss.pivot.worldToLocal(hit.point.clone())).normalize();
    const info = {p: lp.clone(), n: ln.clone()};
    (perm ? bossWounds : bossSplats).add(lp, ln, size, perm ? 6 : Math.random() * 4 | 0, 20, {perm, shade: perm ? .8 : 1});
    return info;
  }
  function hitBoss(x, y, z, dmg, big) {
    if (getGore() <= 0) return;
    const k = clamp(dmg / 40, .25, 3);   // UC-SBF30 4: more blood than the old hero-red spray (x1.6), toward the deck as well as up
    bossBlood.spray(x, y, z, R(-1, 1), .45, .55, ((big ? 22 : 3) * k + (big ? 6 : 2)) * 1.6, big ? 10 : 6.5, {size: Math.min(1.5, .85 + k * .25)});
    const now = performance.now() / 1000;
    if (now - rayT > (big ? .5 : .9)) {   // UC-SBF24 (finale hitch): the decal's ray cast costs 10-16 ms; it is taken ~3 frames after the spray, not in the frame the blow lands (the kill frame also starts the shower and the death effects)
      rayT = now; const size = R(1.4, 2.4) * (big ? 1.7 : 1) * (1 + k * .15);
      timers.push({t: .05, f: () => { const d = bossDecal(x, y, z, size, false); if (d) lastBossHit = d; }});
    }
  }
  function hitHero(o, h, dmg) {
    if (getGore() <= 0) return;
    const maxHp = h.maxHp || 100, big = dmg >= maxHp * .13, f = Math.sign(h.vx) || (Math.random() < .5 ? 1 : -1), y = o.y + 1.4;
    spray(o.x, y, 0, f * .8, .6, .3, 7 + dmg * .6 + (big ? 14 : 0), big ? 10 : 7, {ink: o.stick ? INK : null});
    if (big) deckSplats.add(_c.set(o.x - f * R(.2, 1), .02, R(-.5, .6)), UP, R(.6, 1.2), 4 + (Math.random() * 2 | 0), 20, {rot: f > 0 ? 0 : 3.14});
    // UC-SBF25 1: no dice roll on a big hit any more; frame() cuts by health threshold from the snapshot's hp
  }

  /* ---- events from view.play ---- */
  function play(ev) {
    if (getGore() <= 0 || !S) return;
    const k = ev[0];
    if (k === 'tx') {
      const [, text, x, y, z, col] = ev, m = /^(CRIT )?(\d+)$/.exec(text), hm = /^-(\d+)$/.exec(text);
      if (m && z === -.5) hitBoss(x, y - 1, -.6, +m[2], col === '#ffe066' || col === '#fb7185');
      else if (hm && col === '#ff6b81') { let best = null; for (const h of S.h) if (!best || Math.abs(h.x - x) < Math.abs(best.x - x)) best = h; const o = best && heroes.get(best.id); if (o && Math.abs(best.x - x) < .6) hitHero(o, best, +hm[1]); }
    } else if (k === 'saw') {                                     // chainsaw upgrade: a fat stream out of the cut every tick, toward the camera
      const [, id, st, x, y] = ev, h = S.h.find((o) => o.id === id), f = h ? (h.face || 1) : 1, now = performance.now() / 1000;
      bossBlood.spray(x, y, -.6, -f * .55, .55, .95, 3 + 2 * st, 6 + 1.6 * st, {size: 1 + .14 * st});   // UC-SBF30: the saw cuts the boss: its blood
      if (st >= 3 && Math.random() < .25) bossBlood.spray(x, y + R(-.4, .4), -.6, -f * .3, .9, .6, 10 + 3 * st, 9 + 2 * st, {size: 1.5});   // a gush
      if (now - sawDecalT > (st >= 4 ? .3 : .55)) { sawDecalT = now; const d = bossDecal(x, y, -.6, R(1.6, 2.6) * (1 + .15 * st), false); if (d) lastBossHit = d; }
    } else if (k === 'ab' && ev[2] === 2) {                       // a super: it lands on the boss shortly after the cast
      timers.push({t: .75, f: () => { const H = headW(); bossBlood.spray(H.x, H.y - 5, H.z + 6, 0, .3, .6, 80, 12, {size: 1.6}); const d = bossDecal(H.x, H.y - 5, -.6, 4, false); if (d) lastBossHit = d; }});
    }
  }

  /* ---- stumps: spurt, then drip, then pool ---- */
  function emitStump(sm, pos, dir, dt) {
    const t = sm.t, L = getGore();
    let rate = 0, speed = 0;
    if (t < 1.5) { rate = lerp3(L, 0, 55, 110) * (.35 + .65 * Math.abs(Math.sin(t * 8))); speed = 4.5 + 3 * Math.abs(Math.sin(t * 8)); }
    else if (t < 3.5) { rate = lerp3(L, 0, 14, 28); speed = 2; }
    else if (t < lerp3(L, 0, 7, 12)) { rate = lerp3(L, 0, 3, 5); speed = .5; }
    else return false;
    sm.acc += rate * dt * dens;
    while (sm.acc >= 1) {
      sm.acc -= 1;
      _a.set(dir.x + R(-.35, .35), dir.y + R(-.35, .35), dir.z + R(-.35, .35)).normalize();
      drops.add(pos.x, pos.y, pos.z, _a.x * speed * R(.6, 1.1), _a.y * speed * R(.6, 1.1) + (speed < 1 ? 0 : 1.2), _a.z * speed * R(.6, 1.1), R(.04, .09) * lerp3(L, 1, 1, 1.3), pick(REDS), R(1.2, 2.4), speed > 3 ? .6 : 0);
    }
    if (!sm.pooled && t > 2.2 && pos.y < 1.6) { sm.pooled = true; deckSplats.add(_c.set(pos.x, .02, clamp(pos.z, DECK.z0 + .5, DECK.z1 - .4)), UP, lerp3(L, 1.1, 1.1, 1.7), 0, 20, {grow: .7, rot: R(0, 6)}); }
    return true;
  }

  /* ---- UC-SBF25 5: the limb kit. Everything a cut needs, built per hero AHEAD of the cut, in idle slices after the hero appears ---- */
  // A model hero gets one slot per part its rig can lose (at most 5): a copy of the model holding only that chain's skinned triangles,
  // its own materials with the wound patch, the cap on the copy's cut end and the cap for the hero's joint. A stickman gets one slot per
  // drawn piece that can fly (the 9 segments, the head, the weapon). A cut takes the slot, copies the pose, places it and throws it; a
  // regrow or an expired chunk hands it back. Memory: at most the parts that can come off, per hero, freed when the hero leaves.
  const SUBSET = new WeakMap();   // the rig's geometry -> part -> the chain's triangles (an index): heroes of one rig share it
  const kits = new Map(), retired = [], buildQ = [];
  let idleArmed = false, builtN = 0, syncBuilds = 0, severs = 0, buildMax = 0, buildSum = 0, sliceMax = 0;   // build ms: read by polish/tools/shot_limbs.py
  // between frames: requestIdleCallback where the browser has it; Safari has none, a timer after the frame is its idle slice
  const idle = (fn) => typeof requestIdleCallback === 'function' ? requestIdleCallback(fn, {timeout: 400}) : setTimeout(fn, 30);
  function armIdle() { if (!idleArmed && buildQ.length) { idleArmed = true; idle(pump); } }
  function pump() {
    idleArmed = false; const t0 = performance.now();
    while (buildQ.length) {   // at least one slot per slice, more while the slice has room
      const [kit, key] = buildQ[0];
      if (key === 'scan') {   // the rig's skin weights, a slice at a time (rigs shared by heroes are read once)
        if (kits.get(kit.id) !== kit) { buildQ.shift(); continue; }
        let done = true; kit.o.model.traverse((n) => { if (n.isSkinnedMesh && n.geometry.attributes.skinIndex) { const e = rigEntry(kit.o, n.geometry); if (e.w && e.v < n.geometry.attributes.skinIndex.count && !scanStep(e, SCAN_STEP)) done = false; } });
        if (done) buildQ.shift();
        if (performance.now() - t0 > 2) break; else continue;
      }
      buildQ.shift();
      if (kits.get(kit.id) !== kit || kit.slots[key]) continue;   // the hero left, or a cut already needed it
      const b0 = performance.now(); kit.slots[key] = buildSlot(kit.o, key); builtN++;
      const bt = performance.now() - b0; buildMax = Math.max(buildMax, bt); buildSum += bt;
      if (performance.now() - t0 > 3) break;
    }
    sliceMax = Math.max(sliceMax, performance.now() - t0);
    armIdle();
  }
  const STICK_SEGS = ['ua1', 'fa1', 'ua2', 'fa2', 'th1', 'sh1', 'th2', 'sh2', 'to'];
  function kitFor(o, h) {
    let kit = kits.get(h.id);
    if (kit && kit.o === o) return kit;
    if (kit) retire(kit);   // the same id with a new body (a hero change): the old copies are of the old model
    kit = {id: h.id, o, slots: {}}; kits.set(h.id, kit);
    // the parts this hero loses first are built first (UC-SBF25 1, 2), then what going down can take
    if (o.stick) {
      const plan = limbPlan(Object.keys(STICK_PARTS), h.id), first = plan.flatMap((p) => STICK_PARTS[p].segs);
      for (const k of [...first, ...STICK_SEGS.filter((s) => !first.includes(s)), 'head', ...(o.stick.wpn ? ['wpn'] : [])]) buildQ.push([kit, k]);
    } else {
      const parts = partsFor(o), plan = limbPlan(parts, h.id);
      buildQ.push([kit, 'scan']);
      for (const p of [...plan, ...parts.filter((p) => !plan.includes(p))]) buildQ.push([kit, p]);
    }
    armIdle();
    return kit;
  }
  // a cut that comes before its slot was built (a hero hit under 50 % in its first idle slices) builds it now, and counts it
  function slotFor(o, h, key) { const kit = kitFor(o, h); if (!kit.slots[key]) { kit.slots[key] = buildSlot(o, key); builtN++; syncBuilds++; } return kit.slots[key]; }
  function buildSlot(o, key) { return o.stick ? buildStickSlot(o, key) : buildLimbSlot(o, key); }
  function buildLimbSlot(o, part) {
    const root = rootBone(o, part);
    if (!root) throw new Error('limb kit: ' + part + ' has no root bone on this rig');
    const clone = SkeletonUtils.clone(o.model), rb = new THREE.Group(); rb.name = 'goreLimb'; rb.add(clone);
    const hb = [], cb = []; o.model.traverse((n) => { if (n.isBone) hb.push(n); }); clone.traverse((n) => { if (n.isBone) cb.push(n); });
    if (hb.length !== cb.length) throw new Error('limb kit: the copy has ' + cb.length + ' bones, the model ' + hb.length);
    const rootC = cb[hb.indexOf(root)];
    if (!rootC || rootC.name !== root.name) throw new Error('severed limb: the clone has no bone ' + root.name);
    // keep only the triangles skinned (mostly) to the chain: a subset index over the same attributes. (Collapsing every other bone
    // to ~0 scale instead left degenerate skin matrices; with several limbs out they made NaN pixels and the bloom pass blacked out the frame.)
    const hgt = meshHeight(o.model), wound = [];
    clone.traverse((n) => {
      if (n.isMesh && !n.isSkinnedMesh) { n.visible = false; return; }
      if (!n.isSkinnedMesh) return;
      const g = n.geometry, keep = subsetFor(o, g, part);
      if (!keep) { n.visible = false; return; }
      // the geometry shares the rig's attributes (never disposed here: disposing it would free the hero's own vertex buffers)
      const ng = new THREE.BufferGeometry(); for (const name in g.attributes) ng.setAttribute(name, g.attributes[name]); ng.setIndex(keep); n.geometry = ng;
      n.material = own(n.material.clone()); wound.push(patchWound(n.material, hgt));
      n.material.emissive && n.material.emissive.setRGB(0, 0, 0); n.material.transparent = false; n.material.opacity = 1;
      // the renderer sorts by a skinned mesh's bounding sphere and, the first time, skins EVERY vertex of the rig on the CPU to make it
      // (measured 2026-12-11: ~18 ms in the frame of the cut, the whole of the hitch left once the copy was prebuilt). The rig's own
      // unskinned sphere is enough to sort a flying limb by; culling is off.
      if (!g.boundingSphere) g.computeBoundingSphere();
      n.boundingSphere = g.boundingSphere.clone(); n.frustumCulled = false;
      n.skeleton.computeBoneTexture();
    });
    const cap = new THREE.Mesh(CAPGEO, CAPMAT); rootC.add(cap);
    return {key: part, rb, clone, rootC, hb, cb, cap, stump: new THREE.Mesh(CAPGEO, CAPMAT), wound, chunk: null};
  }
  // for a part the rig can lose: the triangles skinned (mostly, > 50 % of their weight) to that part's bone chain. The skin attributes are
  // read once per rig for all its parts (the chains do not overlap), a few thousand vertices per idle slice, and each part's triangles when
  // its slot is built, so no slice carries the whole rig (getComponent per part was ~6 ms, one full pass ~10 ms; measured 2026-12-11).
  const SCAN_STEP = 6000;
  function rigEntry(o, g) {
    let e = SUBSET.get(g); if (e) return e;
    let hm = null; o.model.traverse((n) => { if (n.isSkinnedMesh && n.geometry === g) hm = n; });
    if (!hm) throw new Error('limb kit: no skinned mesh of the hero uses this geometry');
    const si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    if (!si || !sw || !g.index) throw new Error('severed limb: the model mesh has no skin attributes / index');
    const parts = partsFor(o), owner = new Int8Array(hm.skeleton.bones.length).fill(-1), at = new Map();
    parts.forEach((p, k) => rootBone(o, p).traverse((b) => { if (!b.isBone) return; if (at.has(b)) throw new Error('limb kit: ' + p + ' and ' + parts[at.get(b)] + ' share bone ' + b.name); at.set(b, k); }));
    hm.skeleton.bones.forEach((b, i) => { if (at.has(b)) owner[i] = at.get(b); });
    const direct = !si.isInterleavedBufferAttribute && !sw.isInterleavedBufferAttribute && si.itemSize === 4 && sw.itemSize === 4, wa = sw.array;
    const sc = !direct || !sw.normalized ? 1 : wa instanceof Uint8Array ? 1 / 255 : wa instanceof Uint16Array ? 1 / 65535 : NaN;
    if (Number.isNaN(sc)) throw new Error('limb kit: skin weights in an unexpected array type ' + wa.constructor.name);
    SUBSET.set(g, e = {g, parts, owner, direct, sc, w: parts.map(() => new Float32Array(si.count)), v: 0, out: new Map()});
    return e;
  }
  // sum each vertex's weight per part, from vertex e.v on, at most n vertices; true when the rig is done
  function scanStep(e, n) {
    const si = e.g.attributes.skinIndex, sw = e.g.attributes.skinWeight, V = si.count, end = Math.min(V, e.v + n), w = e.w, owner = e.owner;
    if (e.direct) {
      const ia = si.array, wa = sw.array, sc = e.sc;
      for (let v = e.v, j = e.v * 4; v < end; v++, j += 4) for (let k = 0; k < 4; k++) { const q = owner[ia[j + k]]; if (q >= 0) w[q][v] += wa[j + k] * sc; }
    } else {   // interleaved skin attributes: the same sums through the accessor
      for (let v = e.v; v < end; v++) for (let k = 0; k < 4; k++) { const q = owner[si.getComponent(v, k)]; if (q >= 0) w[q][v] += sw.getComponent(v, k); }
    }
    e.v = end; return end >= V;
  }
  function subsetFor(o, g, part) {
    const e = rigEntry(o, g);
    if (!e.out.has(part)) {
      while (!scanStep(e, Infinity)) { /* a cut before the idle scan finished: finish it now */ }
      const k = e.parts.indexOf(part); if (k < 0) throw new Error('limb kit: ' + part + ' is not a part of this rig');
      const wk = e.w[k], ix = g.index.array, I = g.index.count, tri = g.attributes.position.count > 65535 ? new Uint32Array(I) : new Uint16Array(I);
      let m = 0;
      for (let i = 0; i < I; i += 3) { const a = ix[i], b = ix[i + 1], c = ix[i + 2]; if (wk[a] + wk[b] + wk[c] > 1.5) { tri[m++] = a; tri[m++] = b; tri[m++] = c; } }
      e.out.set(part, m ? new THREE.BufferAttribute(tri.slice(0, m), 1) : null);
      if (e.out.size === e.parts.length) e.w = null;   // every part worked out: the weights are not needed again
    }
    return e.out.get(part);
  }
  function buildStickSlot(o, key) {
    const K = o.stick;
    if (key === 'head' || key === 'wpn') {
      const src = key === 'head' ? K.head : K.wpn, g = new THREE.Group(), c = src.clone(true); g.name = 'goreStick'; g.add(c);
      return {key, rb: g, inner: c, chunk: null};
    }
    const seg = K.seg[key]; if (!seg) throw new Error('stick kit: no segment ' + key);
    const rb = new THREE.Group(), m = new THREE.Mesh(seg.geometry, own(K.mat.clone())), cap = new THREE.Mesh(CAPGEO, CAPMAT);
    rb.name = 'goreStick'; m.castShadow = true; rb.add(m); rb.add(cap);
    return {key, rb, m, cap, chunk: null};
  }
  // the slot is still out: its last chunk still flying (or popping), or its cap still on a joint that is growing back. Take it back now.
  function reclaim(slot, st) {
    if (slot.chunk) { const i = chunks.indexOf(slot.chunk); if (i >= 0) chunks.splice(i, 1); release(slot.chunk); }
    if (slot.stump && slot.stump.parent) {
      const i = st ? st.growing.findIndex((r) => r.slot === slot) : -1;
      if (i >= 0) { const r = st.growing[i]; r.root.scale.copy(r.orig); st.growing.splice(i, 1); }
      slot.stump.parent.remove(slot.stump);
    }
  }
  function release(ch) { scene.remove(ch.g); if (ch.slot && ch.slot.chunk === ch) ch.slot.chunk = null; }
  // a hero left: its pieces pop as before, and its kit is freed once nothing of it is on screen
  function retire(kit) {
    if (kits.get(kit.id) === kit) kits.delete(kit.id);
    for (const k in kit.slots) { const s = kit.slots[k]; popChunk(s.chunk); if (s.stump && s.stump.parent) s.stump.parent.remove(s.stump); }
    retired.push(kit);
  }
  function freeRetired() {
    for (let i = retired.length - 1; i >= 0; i--) {
      const kit = retired[i]; if (Object.values(kit.slots).some((s) => s.chunk)) continue;
      for (const k in kit.slots) kit.slots[k].rb.traverse((n) => { if (n.isSkinnedMesh && n.skeleton) n.skeleton.dispose(); if (n.isMesh && n.material && n.material.userData.goreOwn) n.material.dispose(); });
      retired.splice(i, 1);
    }
  }

  /* ---- severing a model part ---- */
  const wp = new THREE.Vector3(), wd = new THREE.Vector3(), wq = new THREE.Quaternion(), wsv = new THREE.Vector3();
  // a limb came off: tell the view (screenblood.js bloodies the lens when it is your hero or right next to it)
  // UC-SBF25 1a: below the default gore level the limb still comes off, without the screen blood
  function sever(o, h, st, part, f) { const ok = severPart(o, h, st, part, f); if (ok) severs++; if (ok && ctx.onSever && limbLens(getGore())) ctx.onSever(h.id, o.x, (o.y || 0) + 1.2); return ok; }
  function severPart(o, h, st, part, f) {
    if (getGore() <= 0 || !o.ready) return false;
    if (o.stick) return severStick(o, h, st, part, f);
    const avail = partsFor(o).filter((p) => !st.lost[p] && (p !== 'head' || part === 'head' || h.down));
    if (!avail.length || Object.keys(st.lost).length >= 3) return false;
    part = part || avail[Math.random() * avail.length | 0];   // UC-SBF25 3: going down takes what is left, as before
    if (!avail.includes(part)) return false;
    const P = PARTS[part], root = rootBone(o, part), ext = o.bones[P.ext];
    const slot = slotFor(o, h, part); reclaim(slot, st);   // UC-SBF25 5: prebuilt; a joint still growing back finishes first
    o.model.updateWorldMatrix(true, true);
    root.getWorldPosition(wp);
    if (ext) ext.getWorldPosition(wd); else wd.copy(wp).addScaledVector(UP, .45);
    const dirW = wd.clone().sub(wp).normalize(), len = wd.distanceTo(wp);
    const parent = root.parent; parent.getWorldQuaternion(wq);
    const rec = {root, parent, dirLocal: dirW.clone().applyQuaternion(wq.clone().invert()), orig: root.scale.clone(), grow: -1, sm: {t: 0, acc: 0, pooled: false}, cap: slot.stump, chunk: null, part, slot};
    // the red stump cap on the joint, in the parent bone's space (pooled with the slot)
    const ws = parent.getWorldScale(wsv).x || 1, cr = part === 'head' ? .13 : .1;
    rec.cap.position.copy(root.position); rec.cap.scale.setScalar(cr / ws); parent.add(rec.cap);
    rec.chunk = throwLimb(o, h, rec, slot, st, wp.clone(), wd.clone(), len, P, f);   // the pose is copied before the joint collapses
    st.lost[part] = rec;
    root.scale.setScalar(1e-4);
    stumps.push({kind: 'hero', o, rec, sm: rec.sm});
    spray(wp.x, wp.y, wp.z, dirW.x, dirW.y + .3, dirW.z, 46, 9, {size: 1.5});
    return true;
  }
  // UC-SBF25 5: the cut itself. No clone, no skin scan, no new material: copy the pose onto the prebuilt copy, place it, show it, throw it.
  function throwLimb(o, h, rec, slot, st, a, b, len, P, f) {
    const center = part2center(rec.part, a, b), {rb, clone, hb, cb} = slot;
    // the pose at the moment of the cut; a joint cut earlier takes its own rest scale back on the copy, never ~0 (no degenerate skin matrix)
    const cutOrig = new Map(); for (const k in st.lost) { const r = st.lost[k]; if (r.root) cutOrig.set(r.root, r.orig); }
    for (let i = 0; i < hb.length; i++) { const s = hb[i], d = cb[i]; d.position.copy(s.position); d.quaternion.copy(s.quaternion); d.scale.copy(cutOrig.get(s) || s.scale); }
    slot.rootC.scale.copy(rec.orig);
    rb.position.copy(center); rb.quaternion.identity(); rb.scale.setScalar(1);
    o.model.matrixWorld.decompose(_a, _q, _s);
    clone.position.copy(_a).sub(center); clone.quaternion.copy(_q); clone.scale.copy(_s);
    slot.cap.scale.setScalar((P.rad * 1.5) / (rec.root.getWorldScale(wsv).x || 1));
    const w = h.maxHp ? clamp(1 - h.hp / h.maxHp, 0, 1) : 0; for (const u of slot.wound) u.w.value = Math.min(1, w + .25);
    scene.add(rb);
    // the flying limb: thrown away from the hero, spinning
    const axis = a.clone().sub(center).normalize(), half = Math.max(.12, len / 2), dirx = (f || Math.sign(h.vx) || (Math.random() < .5 ? 1 : -1));
    const ch = new Chunk(rb, axis, half, P.rad, new THREE.Vector3(dirx * R(2, 6) + (o.vx || 0) * .3, R(4, 6.5), R(-1.5, 1.5)), new THREE.Vector3(R(-9, 9), R(-9, 9), R(-9, 9)));
    ch.bleed = {t: 0, acc: 0, pooled: false}; ch.owner = h.id; ch.part = rec.part; ch.slot = slot; slot.chunk = ch;
    chunks.push(ch);
    trimChunks(maxChunks);
    return ch;
  }
  const part2center = (part, a, b) => part === 'head' ? a.clone().addScaledVector(UP, .12) : a.clone().add(b).multiplyScalar(.5);
  // over the cap: start popping the oldest pieces that are not popping yet. When every piece is already popping there is nothing left to
  // start, and the cap is met when they finish; the old loop ('while over the cap, pop the first not-popping piece') never ended in that
  // case and froze the page (final pass 2026-12-10: a 5-hero Extra fight hung here ~24 s in, stack in makeLimb; NIGHT final pass)
  function trimChunks(max) { let over = chunks.length - max - chunks.filter((c) => c.pop >= 0).length; for (const c of chunks) { if (over <= 0) break; if (c.pop < 0) { popChunk(c); over--; } } }
  function popChunk(ch) {
    if (!ch || ch.pop >= 0) return;
    ch.pop = 0; ch.rest = false;
    spray(ch.g.position.x, ch.g.position.y + .1, ch.g.position.z, 0, 1, 0, 14, 5, {size: .8});
  }

  /* ---- stickmen: their own drawn pieces (pooled, UC-SBF25 5), ink and blood ---- */
  function usePiece(o, h, st, key) {
    const K = o.stick, slot = slotFor(o, h, key); reclaim(slot, st);
    let ch;
    if (slot.inner) {   // the head or the weapon, as drawn now
      const src = key === 'head' ? K.head : K.wpn, g = slot.rb;
      g.position.copy(src.position); g.quaternion.copy(src.quaternion); g.scale.setScalar(1); slot.inner.position.set(0, 0, 0); slot.inner.quaternion.identity(); slot.inner.visible = true;
      ch = key === 'head' ? new Chunk(g, UP.clone().negate(), 0, .26, new THREE.Vector3(), new THREE.Vector3()) : new Chunk(g, UP, .5, .08, new THREE.Vector3(), new THREE.Vector3());
    } else {            // a segment: the drawn cylinder with a red cap at its start
      const seg = K.seg[key], r = seg.scale.x, L = seg.scale.y, rb = slot.rb;
      rb.position.copy(seg.position); rb.quaternion.copy(seg.quaternion); rb.scale.setScalar(1);
      slot.m.scale.set(r, L, r); slot.cap.scale.setScalar(r * 1.3); slot.cap.position.y = -L / 2;
      ch = new Chunk(rb, new THREE.Vector3(0, -1, 0), L / 2, Math.max(.05, r), new THREE.Vector3(), new THREE.Vector3());
    }
    scene.add(slot.rb); ch.slot = slot; slot.chunk = ch;
    return ch;
  }
  function throwChunk(c, h, o, power = 1) {
    const f = Math.sign(h.vx) || h.face || 1;
    c.v.set(-f * R(1, 5) * power + R(-2, 2), R(4, 9) * power, R(-1.5, 1.5)); c.ang.set(R(-10, 10), R(-10, 10), R(-10, 10));
    chunks.push(c); trimChunks(maxChunks + 12);
  }
  function severStick(o, h, st, part, f) {
    const K = o.stick, free = Object.keys(STICK_PARTS).filter((p) => !st.lost[p] && (p !== 'head' || h.down));
    if (!free.length || Object.keys(st.lost).length >= 3) return false;
    part = part || free[Math.random() * free.length | 0]; if (!free.includes(part)) return false;
    const P = STICK_PARTS[part], rec = {part, sm: {t: 0, acc: 0, pooled: false}, chunks: []}, ink = INK;
    let at = null;
    if (P.head) {
      at = K.head.position.clone();
      const ch = usePiece(o, h, st, 'head'); throwChunk(ch, h, o); ch.bleed = {t: 0, acc: 0, pooled: false}; rec.chunks.push(ch);
    } else {
      P.segs.forEach((n, i) => {
        const seg = K.seg[n];
        if (i === 0) at = seg.position.clone().addScaledVector(_a.copy(UP).applyQuaternion(seg.quaternion), -seg.scale.y / 2);
        const ch = usePiece(o, h, st, n); throwChunk(ch, h, o); if (i === 0) ch.bleed = {t: 0, acc: 0, pooled: false}; rec.chunks.push(ch);
      });
    }
    st.lost[part] = rec;
    stumps.push({kind: 'stick', o, rec, sm: rec.sm, off: new THREE.Vector3(at.x - o.x, at.y - o.y, at.z), dir: _a.copy(P.head ? UP : UP).clone()});
    spray(at.x, at.y, at.z, 0, 1, 0, 40, 8, {ink, streaks: .5, size: 1.4});
    return true;
  }
  function stickBurst(o, h, st) {
    const K = o.stick, ink = INK, rec = {part: 'all', sm: {t: 0, acc: 0, pooled: false}, chunks: []};
    // UC-SBF25 3: what is left comes apart; a piece already cut off by a threshold is lying on the walkway, not thrown twice
    const gone = new Set(); for (const p in st.lost) for (const s of (STICK_PARTS[p] ? STICK_PARTS[p].segs : [])) gone.add(s);
    for (const n of STICK_SEGS) {
      if (gone.has(n)) continue;
      const ch = usePiece(o, h, st, n);
      throwChunk(ch, h, o, 1.4); if (n === 'to' || n === 'sh1') ch.bleed = {t: 0, acc: 0, pooled: false}; rec.chunks.push(ch);
    }
    const hch = usePiece(o, h, st, 'head'); throwChunk(hch, h, o, 1.5); hch.bleed = {t: 0, acc: 0, pooled: false}; rec.chunks.push(hch);
    if (K.wpn) { const wc = usePiece(o, h, st, 'wpn'); throwChunk(wc, h, o, 1.2); rec.chunks.push(wc); }
    st.lost.all = rec; st.burst = true; K.g.visible = false;
    const c = K.head.position;
    spray(c.x, c.y - .6, c.z, 0, 1, 0, 90, 10, {ink, streaks: .45, size: 1.5});
    deckSplats.add(_c.set(c.x, .02, o.z0 ?? 0), UP, 1.6, 1, 20, {grow: .9});
  }

  /* ---- regrow: a pop (scale in with overshoot) and a small burst ---- */
  function regrow(o, st, why) {
    for (const part of Object.keys(st.lost)) {
      const rec = st.lost[part];
      if (rec.chunks) { rec.chunks.forEach(popChunk); }
      if (rec.chunk) popChunk(rec.chunk);
      if (o.stick) { st.burst = false; o.stick.g.visible = true; st.popAll = 0; o.stick.g.scale.setScalar(.01); }
      else rec.grow = 0;
      const p = o.stick ? _c.set(o.x, o.y + 1.4, 0) : rec.root.getWorldPosition(_c), px = p.x, py = p.y, pz = p.z;
      spray(px, py, pz, 0, 1, 0, 18, 6, {size: .9});
      puff && puff(px, py, pz, 6);
      delete st.lost[part];
      if (rec.root) st.growing.push(rec);
    }
    if (o.stick) showStickAll(o);
  }

  /* ---- per-frame: states, wound masks, severed bones, stumps ---- */
  const elastic = (u) => 1 + 2.70158 * Math.pow(u - 1, 3) + 1.70158 * Math.pow(u - 1, 2);
  function frame(Sn, dt) {
    S = Sn;
    if (getGore() <= 0) { resetAll(); return; }
    const newFight = (Sn.ph === 'play' && prevPh !== 'play') || (Sn.bid !== prevBid && prevBid !== null);
    prevPh = Sn.ph; prevBid = Sn.bid;
    if (newFight) { bossSplats.clear(); bossWounds.clear(); bossHpSeen = 1; lastBossHit = null; timers.length = 0; }
    const seen = new Set();
    for (const h of Sn.h) {
      seen.add(h.id);
      const o = heroes.get(h.id); if (!o || !o.ready) continue; o.hid = h.id;
      let st = hstate.get(h.id); if (!st) hstate.set(h.id, st = {down: false, lost: {}, growing: [], burst: false, ch: h.ch});
      if (st.ch !== h.ch) { hstate.delete(h.id); continue; }
      if (!o.goreOn) { o.goreOn = true; o.goreU = []; const hgt = o.stick ? 3 : meshHeight(o.model); for (const m of (o.stick ? [o.stick.mat] : o.mats)) o.goreU.push(patchWound(m, hgt)); }
      const f = h.maxHp ? h.hp / h.maxHp : 1, w = h.down ? 1 : clamp((1 - f) / .85, 0, 1) * lerp3(getGore(), 0, .7, 1);   // the shader maps w = 1 to ~45 % of the body, darker-red streaks over the model's own colours
      for (const u of o.goreU) u.w.value = w;
      if (!st.limb) st.limb = {stage: 0};
      kitFor(o, h);   // UC-SBF25 5: the parts this hero can lose get built in idle slices from its first frame
      if (newFight && (Object.keys(st.lost).length)) regrow(o, st, 'fight');
      if (newFight) limbReset(st.limb, f);   // UC-SBF25 4: a new fight regrows everything
      if (h.down && !st.down) {                                   // going down: the body comes apart
        if (o.stick) { if (!st.burst && getGore() > 0) stickBurst(o, h, st); }
        else { sever(o, h, st, null); if (Math.random() < lerp3(getGore(), 0, 0, .55)) sever(o, h, st, null); }
      }
      if (!h.down && st.down) { regrow(o, st, 'revive'); limbReset(st.limb, f); }   // UC-SBF25 4: a revive regrows everything
      st.down = h.down;
      // UC-SBF25 1, 2: a limb for each threshold the hp crossed (1b stickmen and 1c team versus alike: every hero in the snapshot; 1d a
      // guest decides from the same snapshot hp). Healing does not give it back (4); gore 0 never gets here (1a: resetAll above).
      const cuts = limbCuts(st.limb, f, getGore(), h.down);
      if (cuts) {
        const dir = Math.sign(h.vx) || h.face || 1; let done = 0;
        for (const p of limbPlan(o.stick ? Object.keys(STICK_PARTS) : partsFor(o), h.id)) { if (done >= cuts) break; if (!st.lost[p] && sever(o, h, st, p, dir)) done++; }
      }
      // collapsed bones stay collapsed after the animation mixer wrote its pose; regrowing bones pop
      for (const part in st.lost) { const rec = st.lost[part]; if (rec.root) rec.root.scale.setScalar(1e-4); if (o.stick && part !== 'all') hideStick(o, part); }
      for (let i = st.growing.length - 1; i >= 0; i--) {
        const rec = st.growing[i]; rec.grow += dt; const u = Math.min(1, rec.grow / .5), s = elastic(u);
        rec.root.scale.copy(rec.orig).multiplyScalar(Math.max(.0001, s)); rec.cap.scale.multiplyScalar(1 - Math.min(1, dt * 14));
        // UC-SBF25 5: the cap is pooled; when its kit took it back (the hero's body changed) it is no longer on this joint and is not ours to remove
        if (u >= 1) { rec.root.scale.copy(rec.orig); if (rec.cap.parent === rec.parent) rec.parent.remove(rec.cap); st.growing.splice(i, 1); }
      }
      if (st.popAll !== undefined) { st.popAll += dt; const u = Math.min(1, st.popAll / .5); o.stick.g.scale.setScalar(Math.max(.01, elastic(u))); if (u >= 1) { o.stick.g.scale.setScalar(1); delete st.popAll; } }
      if (st.popStick !== undefined) delete st.popStick;
    }
    for (const id of [...hstate.keys()]) if (!seen.has(id) || !heroes.get(id)) { const st = hstate.get(id); for (const p in st.lost) { const r = st.lost[p]; (r.chunks || []).forEach(popChunk); if (r.chunk) popChunk(r.chunk); } hstate.delete(id); }
    for (const [id, kit] of kits) if (!seen.has(id) || heroes.get(id) !== kit.o) retire(kit);   // UC-SBF25 5: a hero left, its kit goes
    if (newFight) clearFloor();   // aaa-leftover-gore: after the regrows above, whose own sprays belong to the last fight too
    // stumps
    for (let i = stumps.length - 1; i >= 0; i--) {
      const sm = stumps[i];
      sm.sm.t += dt;
      let ok = false;
      if (sm.kind === 'hero') {
        const rec = sm.rec; if (!sm.o.g.parent || rec.grow >= 0 || !rec.cap.parent) { stumps.splice(i, 1); continue; }
        rec.root.getWorldPosition(wp); rec.parent.getWorldQuaternion(wq); wd.copy(rec.dirLocal).applyQuaternion(wq);
        ok = emitStump(sm.sm, wp, wd, dt);
      } else if (sm.kind === 'stick') {
        const st = hstate.get(sm.o.hid); if (!sm.o.g.parent || !st || !st.lost[sm.rec.part]) { stumps.splice(i, 1); continue; }
        wp.set(sm.o.x + sm.off.x, sm.o.y + sm.off.y, sm.off.z); ok = emitStump(sm.sm, wp, sm.dir, dt);
      }
      if (!ok) stumps.splice(i, 1);
    }
    for (const ch of chunks) {
      ch.step(dt);
      if (ch.bleed && ch.pop < 0) { ch.bleed.t += dt; ch.stump(wp, wd); if (!emitStump(ch.bleed, wp, wd, dt)) ch.bleed = null; }
    }
    // UC-SBF25 5: a piece that has popped goes back to its hero's kit (nothing is freed or rebuilt mid-fight)
    for (let i = chunks.length - 1; i >= 0; i--) if (chunks[i].pop > .3) { release(chunks[i]); chunks.splice(i, 1); }
    freeRetired();
    // the boss: wound decals every ~8 % of its health, a wound mask, a fountain when it dies
    const b = Sn.b;
    if (b && b.max) {
      const f = clamp(b.hp / b.max, 0, 1), w = clamp((1 - f) / .9, 0, 1) * lerp3(getGore(), 0, .7, 1);
      for (const m of boss.mats) { const u = WOUND.get(m) || patchWound(m, 40); u.w.value = w; }
      // one wound per frame: each is a ray cast (~10 ms); a big health drop (a super, the kill, a test setting 1 HP) caught up all at once in ONE frame (11 casts, 115-145 ms measured 12-11)
      if (f < bossHpSeen - .08 && lastBossHit) { bossHpSeen -= .08; bossDecal(...bossAim(lastBossHit), R(3, 5.5), true); }
      if (f > bossHpSeen + .08) bossHpSeen = f;
      if (b.state === 'dying') { dyingT += dt; if (dyingT < 4 && Math.random() < dt * 14 * M()) { const H = headW(); bossBlood.spray(H.x + R(-6, 6), H.y - R(2, 12), H.z + 6, R(-1, 1), .3, .5, 30, 11, {size: 1.8}); } } else dyingT = 0;
      // UC-SBF30 2: every wound leaks, more at every damage level: spurts arc onto the deck and pool, dribbles run down the body
      if (b.state !== 'dying' && b.state !== 'intro') { leakSrc.length = 0; for (const it of bossWounds.items.concat(bossSplats.items.slice(-6))) leakSrc.push(boss.pivot.localToWorld(it.p.clone()));
        bossBlood.leak(dt, levelOf(f), leakSrc); }
    }
    drops.guard.length = 0; if (S && S.h) for (const h of S.h) drops.guard.push(h.x, h.y);
    drops.update(dt); deckSplats.update(dt); bossSplats.update(dt); bossWounds.update(dt); bossBlood.update(dt, drops.guard);
    for (let i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { const t = timers.splice(i, 1)[0]; t.f(); } }
  }
  let dyingT = 0, sawDecalT = 0;const leakSrc = [];
  const bossAim = (d) => { const w = boss.pivot.localToWorld(d.p.clone()), cam = camera.position, dir = w.clone().sub(cam).normalize(); return [w.x - dir.x * 1.0, w.y - dir.y * 1.0, w.z - dir.z * 1.0]; };
  function hideStick(o, part) {
    const K = o.stick, P = STICK_PARTS[part]; if (!P) return;
    for (const n of P.segs) K.seg[n].visible = false;
    for (const j of P.joints) K.joints[j].visible = false;
    if (P.head) K.head.visible = false;
    if (P.weapon && K.wpn) K.wpn.visible = false;
  }
  function showStickAll(o) { const K = o.stick; for (const n in K.seg) K.seg[n].visible = true; K.joints.forEach((j) => { j.visible = true; }); K.head.visible = true; if (K.wpn) K.wpn.visible = true; }
  // aaa-leftover-gore: everything lying or flying from a fight (cut-off pieces, blood on the deck, drops, the boss's pools)
  function clearFloor() {
    bossBlood.clear(); for (const c of chunks) release(c); chunks.length = 0; drops.n = 0; drops.mesh.count = 0;
    deckSplats.clear(); deckSplats.update(0);
  }
  // the setting went to Off: everything cosmetic is undone at once
  function resetAll() {
    if (!(stumps.length || chunks.length || drops.n || hstate.size || deckSplats.items.length || bossSplats.items.length || bossWounds.items.length || bossBlood.busy)) return;
    bossBlood.clear();
    for (const [id, st] of hstate) { const o = heroes.get(id); if (!o) continue; for (const r of [...Object.values(st.lost), ...st.growing]) { if (r.root) { r.root.scale.copy(r.orig); if (r.cap.parent === r.parent) r.parent.remove(r.cap); } } if (o.stick) { showStickAll(o); o.stick.g.visible = true; o.stick.g.scale.setScalar(1); } if (o.goreU) for (const u of o.goreU) u.w.value = 0; }
    hstate.clear(); stumps.length = 0; for (const c of chunks) release(c); chunks.length = 0; drops.n = 0; drops.mesh.count = 0;
    deckSplats.clear(); bossSplats.clear(); bossWounds.clear(); deckSplats.update(0); bossSplats.update(0); bossWounds.update(0);
    for (const m of boss.mats) if (WOUND.has(m)) WOUND.get(m).w.value = 0;
  }

  // evidence and tests drive these (the browser harness in polish/tools/shot_gore.py); the game itself never calls them
  const debug = {
    get stats() { return {drops: drops.n, deck: deckSplats.items.length, boss: bossSplats.items.length, wounds: bossWounds.items.length, chunks: chunks.length, stumps: stumps.length, rayMs, bossBlood: bossBlood.stats, kits: kits.size, built: builtN, syncBuilds, severs, queued: buildQ.length, buildMax: +buildMax.toFixed(2), buildSum: +buildSum.toFixed(2), sliceMax: +sliceMax.toFixed(2)}; },
    sever(id, part) { const h = S.h.find((x) => x.id === id), o = heroes.get(id), st = hstate.get(id); if (!h || !o || !st) throw new Error('no hero ' + id); return sever(o, h, st, part, 1); },
    lost(id) { const st = hstate.get(id); return st ? Object.keys(st.lost) : null; },
    kit(id) { return kits.get(id) || null; }, stage(id) { const st = hstate.get(id); return st && st.limb ? st.limb.stage : null; },
    parts(id) { const o = heroes.get(id); if (!o || !o.ready) return []; return o.stick ? Object.keys(STICK_PARTS) : partsFor(o); },
    regrow(id) { const o = heroes.get(id), st = hstate.get(id); regrow(o, st, 'debug'); },
    burst(id) { const o = heroes.get(id), st = hstate.get(id), h = S.h.find((x) => x.id === id); if (o.stick) stickBurst(o, h, st); else throw new Error('not a stickman'); },
    hitBoss(x, y, dmg, big) { hitBoss(x, y, -.6, dmg, big); }, hitHero(id, dmg) { const h = S.h.find((x) => x.id === id); hitHero(heroes.get(id), h, dmg); },
    get chunks() { return chunks; }, get splats() { return {deck: deckSplats.items, boss: bossSplats.items, wounds: bossWounds.items}; },
  };
  return {play, frame, debug, get mode() { return getGore(); }};
}
