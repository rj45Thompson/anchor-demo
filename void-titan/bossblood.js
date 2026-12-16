// UC-SBF30: the boss bleeds storm-light and breaks apart as it loses health (polish/UC_BOSSANIM.md). Boss only: hero blood is gore.js's.
//   BossDamage   a material patch on the boss's own materials (chained after view.js's void clip and gore.js's wound mask): five damage
//                levels at 80 / 60 / 40 / 20 / 10 % health. Each adds bruising, cracks, chipped patches and more blood running down the body
//                (streams that flow downward in the shader). Cracks, chips and bruises show at any gore level; the blood in them (the
//                glowing crack fill and the streams) only above gore 0 (step 1, the Options gore level).
//   BossBlood    the boss's blood out in the world: its own drops (sprays on hits, spurts from its wounds that arc onto the deck) and its
//                own pools on the deck, in the storm-light look: red, an iridescent sheen, a faint light of its own, sparkle (steps 2-4).
//                Nothing here touches the screen (screenblood.js, the lens): step 4.
import * as THREE from 'three';
import {getGore, lerp3} from './goremeter.js';
import {BOSS_DROPS, leakRoom, BEHIND, birthAt, stretchAt, reachAt} from './bloodrule.js';   // blood-flood

import {levelOf} from './bosslevel.js';   // UC-SBF30 1: the five damage levels (80 / 60 / 40 / 20 / 10 % health)
export {LEVELS, levelOf} from './bosslevel.js';
const R = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* UC-SBF30 3: storm-light. A red whose hue slides toward magenta and ember-gold with the view angle (the sheen), a floor of its own
   light (the inner glow, so it reads in the dark arena), and glints that twinkle cell by cell (the sparkle). One GLSL block, used by the
   drops, the pools, the decals on the boss and the blood inside its cracks. */
const STORM = `
vec3 stormHue(float x){x=fract(x);vec3 a=vec3(.85,.02,.05),b=vec3(.95,.08,.30),c=vec3(1.,.30,.10);
 return x<.5?mix(a,b,smoothstep(0.,.5,x)):mix(b,c,smoothstep(.5,.8,x))*(1.-smoothstep(.85,1.,x))+a*smoothstep(.85,1.,x);}
float stormHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 stormLight(float fres,float t,float seed,vec2 cell){
 vec3 base=vec3(.30,.008,.018);                                   // the blood itself: deep red
 vec3 sheen=stormHue(fres*1.3+t*.25+seed)*pow(fres,2.2)*.55;       // iridescent at grazing angles
 vec3 glow=vec3(.10,.004,.012)*(.7+.3*sin(t*2.3+seed*6.3));        // its own faint light, slowly breathing
 float g=stormHash(cell+floor(t*9.+seed*40.));float sp=smoothstep(.976,1.,g);   // a few glints, re-rolled 9 times a second
 return base+sheen+glow+sp*vec3(1.1,.75,.8);}`;

/* ---------------- step 1: the damage patch on the boss's own materials ---------------- */
const DMG = new WeakMap();   // material -> uniforms
export function prepareBossDamage(mesh) {
  const m = mesh.material; if (DMG.has(m)) return DMG.get(m);
  const g = mesh.geometry; if (!g.boundingBox) g.computeBoundingBox();
  const bb = g.boundingBox, H = Math.max(1e-3, bb.max.y - bb.min.y);
  const u = {lv: {value: 0}, blood: {value: 0}, t: {value: 0}, flash: {value: 0}, hit: {value: 0}, h: {value: H}, y0: {value: bb.min.y}};
  DMG.set(m, u);
  const prevPatch = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? m.onBeforeCompile : null;
  const prevKey = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : '';
  m.onBeforeCompile = (sh, r) => {
    if (prevPatch) prevPatch(sh, r);
    Object.assign(sh.uniforms, {uDmgLv: u.lv, uDmgBlood: u.blood, uDmgT: u.t, uDmgFlash: u.flash, uBossHit: u.hit, uDmgH: u.h, uDmgY0: u.y0});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDmgP;varying vec3 vDmgN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDmgP=transformed;vDmgN=normalize(normalMatrix*objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
#define HIT_FLAT .022
#define HIT_RIM .16
varying vec3 vDmgP;varying vec3 vDmgN;uniform float uDmgLv,uDmgBlood,uDmgT,uDmgFlash,uDmgH,uDmgY0,uBossHit;${STORM}
vec3 dH3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}
float dN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(dH3(i).x,dH3(i+vec3(1,0,0)).x,f.x),mix(dH3(i+vec3(0,1,0)).x,dH3(i+vec3(1,1,0)).x,f.x),f.y),
            mix(mix(dH3(i+vec3(0,0,1)).x,dH3(i+vec3(1,0,1)).x,f.x),mix(dH3(i+vec3(0,1,1)).x,dH3(i+vec3(1,1,1)).x,f.x),f.y),f.z);}
vec2 dVor(vec3 x){vec3 i=floor(x),f=fract(x);float a=8.,b=8.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int xx=-1;xx<=1;xx++){
 vec3 o=vec3(float(xx),float(y),float(z)),d=o+dH3(i+o)-f;float q=dot(d,d);if(q<a){b=a;a=q;}else if(q<b)b=q;}return vec2(sqrt(a),sqrt(b));}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 dmgGlow=vec3(0.);
if(uDmgLv>.001){vec3 q=vDmgP/uDmgH;float lv=uDmgLv,y=(vDmgP.y-uDmgY0)/uDmgH;
 // bruising: broad dark purple-black blotches, more of the body at every level
 float br=dN(q*3.1)*.7+dN(q*7.3)*.3;float bm=smoothstep(.72-.07*lv,.80-.07*lv,br)*min(1.,lv);
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.32,.18,.30),bm*.75);
 // chipped / torn patches (level 2+): the surface is gone, a rough dark crater with a pale broken rim
 float ch=dN(q*36.+3.7);float ct=.84-.03*max(0.,lv-1.);float cm=smoothstep(ct,ct+.012,ch)*step(1.5,lv);float rim=cm*(1.-smoothstep(ct+.012,ct+.035,ch));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.03,.035)+.05*dN(q*80.),cm);diffuseColor.rgb+=rim*vec3(.12,.09,.08);
 // cracks: the edges of a 3D cell pattern, only where a slow mask allows, wider and over more of the body at every level
 vec2 v=dVor(q*20.);float e=v.y-v.x,reach=smoothstep(.60-.058*lv,.65-.058*lv,dN(q*6.+7.1)*.7+dN(q*13.+2.)*.3);   // the cracked share of the body grows each level
 float cw=.035+.01*lv,cr=(1.-smoothstep(cw*.45,cw,e))*reach*step(.5,lv);
 float crEdge=max(0.,(1.-smoothstep(cw,cw*1.5,e))*reach*step(.5,lv)-cr);   // the broken edge beside each crack
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.01,.015),cr*.9);diffuseColor.rgb+=crEdge*vec3(.1,.09,.11);
 dmgGlow+=cr*vec3(.10,.09,.16)*(1.-uDmgBlood);                     // at gore 0 the cracks still read: a cold light inside, no blood
 // blood (gore above 0): the cracks fill with storm-light, and streams run DOWN the body from them, more streams at every level
 if(uDmgBlood>.001){vec3 Vd=normalize(-vViewPosition);float fres=1.-abs(dot(normalize(vDmgN),Vd));
  vec3 sl=stormLight(fres,uDmgT,dN(q*5.),floor(vDmgP.xz/uDmgH*220.)+floor(y*300.));
  float col=dN(vec3(q.x*38.,0.,q.z*38.));float sw=smoothstep(.83-.035*lv,.86-.035*lv,col);   // thin vertical runs (fixed x, z), more per level
  float src=smoothstep(.55,.9,dN(vec3(q.x*9.,floor(y*4.)*.37,q.z*9.)));                      // each run starts under a wound band and runs down
  float flow=.55+.45*smoothstep(.4,.95,fract(y*7.+uDmgT*.55+col*9.));                        // beads of blood flowing downward
  float st=sw*src*flow*min(1.,lv*.5)*uDmgBlood;
  float fill=cr*uDmgBlood;
  diffuseColor.rgb=mix(diffuseColor.rgb,sl*.6,clamp(st+fill,0.,1.));dmgGlow=sl*(st*.35+fill*.6);}
 dmgGlow+=uDmgFlash*vec3(.6,.05,.1)*(cr+cm*.5);}
// boss-hit-flash-weak: a hit adds a warm light, strongest on dark armour and along the outline, weak on pale stone and cloth
if(uBossHit>.5){float hl=dot(diffuseColor.rgb,vec3(.299,.587,.114)),dk=1.-smoothstep(.04,.45,hl);
 diffuseColor.rgb*=1.+.5*(1.-smoothstep(.22,.62,hl));   // the mid-tones brighten; near-white stays, so it never blows out
 float rim=1.-abs(dot(normalize(vDmgN),normalize(-vViewPosition)));rim*=rim;
 dmgGlow+=vec3(1.,.42,.12)*(dk*(HIT_FLAT+HIT_RIM*rim));}`)
      .replace('#include <aomap_fragment>', 'totalEmissiveRadiance+=dmgGlow;\n#include <aomap_fragment>');
  };
  m.customProgramCacheKey = () => prevKey + 'sbf-bossdmg-1';
  m.needsUpdate = true;
  return u;
}

/* drives the patch: the level eases up over 0.5 s with a short flash on each step; a new boss starts whole */
export class BossDamage {
  constructor() { this.id = null; this.lv = 0; this.flash = 0; this.t = 0; this.shown = 0; }
  frame(b, mats, dt) {
    if (!b || !b.id) return;
    if (b.id !== this.id) { this.id = b.id; this.lv = 0; this.shown = 0; this.flash = 0; }   // reset on a new boss
    const f = b.max ? clamp(b.hp / b.max, 0, 1) : 1, want = b.state === 'intro' ? 0 : levelOf(f);
    if (want > this.shown) this.flash = 1; this.shown = want;
    this.lv += (want - this.lv) * Math.min(1, dt * 4); this.flash = Math.max(0, this.flash - dt * 2.5); this.t += dt;
    const blood = getGore() > 0 ? lerp3(getGore(), 0, .7, 1) : 0;
    for (const m of mats) { const u = DMG.get(m); if (!u) continue; u.lv.value = this.lv; u.blood.value = blood; u.t.value = this.t; u.flash.value = this.flash; u.hit.value = b.flash > 0 ? 1 : 0; }
  }
  // the title flight shows the bosses whole (view.js titleSpin); the next fight starts from its own health
  rest(mats) { this.id = null; for (const m of mats) { const u = DMG.get(m); if (u) { u.lv.value = 0; u.blood.value = 0; u.flash.value = 0; u.hit.value = 0; } } }
  get level() { return this.shown; }
}

/* ---------------- steps 2-4: the boss's blood in the world ---------------- */
const DECK = {x: 12.5, z0: -4.5, z1: 3.5}, G = 20;
/* step 2: besides the wound decals (which need a hit's ray to meet the body), the boss leaks from its measured mouth and hands
   (bosses/anchors.json, riding the skinned surface): view.js hands in a function that returns those world points every frame */
let anchorSrc = null;
export function setBossLeakPoints(fn) { anchorSrc = fn; }
export function createBossBlood({scene, camera, coarse, reduce, atlas}) {
  const dens = (coarse ? .5 : 1) * (reduce ? .6 : 1), MAXD = coarse ? BOSS_DROPS.phone : BOSS_DROPS.desk, MAXP = coarse ? 36 : 70;   // blood-flood
  const T = {value: 0};
  /* drops: instanced spheres stretched along their velocity, storm-light shaded */
  const dGeo = new THREE.SphereGeometry(1, 10, 7);
  const seed = new THREE.InstancedBufferAttribute(new Float32Array(MAXD), 1); dGeo.setAttribute('aSeed', seed);
  for (let i = 0; i < MAXD; i++) seed.array[i] = Math.random();
  const dMat = new THREE.ShaderMaterial({uniforms: {uT: T},
    vertexShader: 'attribute float aSeed;varying vec3 vN;varying vec3 vV;varying float vS;void main(){vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.);vN=normalize(normalMatrix*mat3(instanceMatrix)*normal);vV=normalize(-mv.xyz);vS=aSeed;gl_Position=projectionMatrix*mv;}',
    fragmentShader: `uniform float uT;varying vec3 vN;varying vec3 vV;varying float vS;${STORM}
void main(){float fres=1.-abs(dot(normalize(vN),vV));gl_FragColor=vec4(stormLight(fres,uT,vS,floor(gl_FragCoord.xy/3.)+vS*97.),1.);}`});
  const dMesh = new THREE.InstancedMesh(dGeo, dMat, MAXD); dMesh.name = 'bossBloodDrops';
  dMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); dMesh.frustumCulled = false; dMesh.count = 0; dMesh.raycast = () => {}; scene.add(dMesh);
  const p = new Float32Array(MAXD * 3), v = new Float32Array(MAXD * 3), life = new Float32Array(MAXD), size = new Float32Array(MAXD), age = new Float32Array(MAXD);
  const born = new Float32Array(MAXD * 3), sprayed = new Uint8Array(MAXD);   // seraph-blood-fan-in-sky: where a hit's drop was born; 0 = a drip
  let n = 0;
  /* pools: flat quads on the deck, a wobbly round blob drawn in the shader, growing as more blood lands near them */
  const pGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const pInfo = new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 4), 4); pInfo.setUsage(THREE.DynamicDrawUsage); pGeo.setAttribute('aInfo', pInfo);
  const pMat = new THREE.ShaderMaterial({uniforms: {uT: T}, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'attribute vec4 aInfo;varying vec2 vUv;varying vec4 vI;varying vec3 vV;void main(){vUv=uv;vI=aInfo;vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
    fragmentShader: `uniform float uT;varying vec2 vUv;varying vec4 vI;varying vec3 vV;${STORM}
void main(){vec2 c=vUv-.5;float a=atan(c.y,c.x),r=length(c)*2.;float s=vI.x;
 float edge=.78+.1*sin(a*3.+s*20.)+.06*sin(a*7.+s*31.)+.04*sin(a*13.+s*7.);if(r>edge)discard;
 float fres=.35+.65*smoothstep(.0,edge,r);vec3 col=stormLight(fres*.8,uT,s,floor(gl_FragCoord.xy/3.)+s*53.);
 col*=.85+.3*smoothstep(edge-.12,edge,r);                       // a brighter meniscus at the rim
 gl_FragColor=vec4(col*.85,vI.y*.9*(1.-smoothstep(edge-.05,edge,r)*.6));}`});
  const pMesh = new THREE.InstancedMesh(pGeo, pMat, MAXP); pMesh.name = 'bossBloodPools';
  pMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); pMesh.frustumCulled = false; pMesh.count = 0; pMesh.renderOrder = 2; pMesh.raycast = () => {}; scene.add(pMesh);
  const pools = [];
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _a = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

  let turn = 0;   // blood-flood: a full list hands out its slots in turn, so a new hit always sprays
  function addDrop(x, y, z, vx, vy, vz, s, l, hit = 0) { const i = n < MAXD ? n++ : turn++ % MAXD, j = i * 3; sprayed[i] = hit; born[j] = x; born[j + 1] = y; born[j + 2] = z; p[j] = x; p[j + 1] = y; p[j + 2] = z; v[j] = vx; v[j + 1] = vy; v[j + 2] = vz; size[i] = s; life[i] = l; age[i] = 0; }
  function kill(i) { const l = --n; if (i === l) return; for (let k = 0; k < 3; k++) { p[i * 3 + k] = p[l * 3 + k]; v[i * 3 + k] = v[l * 3 + k]; born[i * 3 + k] = born[l * 3 + k]; } sprayed[i] = sprayed[l]; size[i] = size[l]; life[i] = life[l]; age[i] = age[l]; }
  function land(x, z, s) {   // a drop reaches the deck: it feeds a pool nearby or starts a new one
    let best = null, bd = 1e9; for (const q of pools) { const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; best = q; } }
    if (best && bd < best.r * .9) { best.r = Math.min(best.max, best.r + s * .5); best.age = Math.min(best.age, 2); return; }
    if (Math.random() > .3) return;
    if (pools.length >= MAXP) pools.shift();
    pools.push({x, z, r: s * R(1.8, 3), max: R(.9, 1.8), age: 0, life: R(18, 26), seed: Math.random()});
  }
  /* a burst of boss blood at a world point, thrown along (dx, dy, dz); n scaled by the gore level */
  function spray(x, y, z, dx, dy, dz, count, speed, o = {}) {
    const L = getGore(); if (L <= 0) return;
    const k = Math.round(count * lerp3(L, 0, .6, 1) * dens);
    for (let i = 0; i < k; i++) { const sp = speed * R(.35, 1.1); _a.set(dx + R(-.7, .7), dy + R(-.5, .7), dz + R(-.7, .7)).normalize();
      const vx = _a.x * sp, vy = _a.y * sp, vz = _a.z * sp, b = birthAt(x, y, z, vx, vy, vz, Math.random);   // blood-rosette
      addDrop(b[0], b[1], b[2], vx, vy, vz, R(.06, .15) * (o.size || 1) * lerp3(L, 1, 1, 1.25), R(2, 3.2), 1); }
  }
  /* step 2: the wounds leak. srcs: world points on the boss (its wound decals); level 0..5. Spurts arc forward onto the deck, dribbles fall */
  let leakAcc = 0;
  function leak(dt, level, srcs) {
    const L = getGore(); if (L <= 0 || level <= 0) return;
    if (anchorSrc) for (const q of anchorSrc()) srcs.push(q);
    if (!srcs.length) return;
    leakAcc += dt * level * 1.1 * lerp3(L, 0, .6, 1);
    while (leakAcc >= 1) { leakAcc -= 1; if (!leakRoom(n, MAXD)) continue; const s = srcs[Math.random() * srcs.length | 0];
      const toDeck = Math.max(4, (DECK.z0 + 3 - s.z)), vy = R(1.5, 4.5), tf = (vy + Math.sqrt(vy * vy + 2 * G * Math.max(.5, s.y))) / G;   // time to fall to the deck
      const vz = toDeck / tf * R(.85, 1.25), m = 3 + level * 2;
      for (let i = 0; i < m; i++) addDrop(s.x + R(-.3, .3), s.y + R(-.3, .3), s.z, R(-1.2, 1.2), vy * R(.8, 1.15), vz * R(.9, 1.1), R(.07, .16) * (1 + level * .08), 4);
      for (let i = 0; i < 2 + level; i++) addDrop(s.x + R(-.4, .4), s.y, s.z, R(-.3, .3), R(-1, 0), R(0, .6), R(.05, .1), 3);   // dribbles down the body
    }
  }
  function update(dt) {
    T.value += dt;
    for (let i = n - 1; i >= 0; i--) { const j = i * 3; v[j + 1] -= G * dt; p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt; life[i] -= dt; age[i] += dt;
      const x = p[j], y = p[j + 1], z = p[j + 2];
      if (y <= .02 && y > -1 && Math.abs(x) < DECK.x && z > DECK.z0 && z < DECK.z1 && v[j + 1] < 0) { land(x, z, size[i]); kill(i); continue; }
      if (y < -9 || z > 4.5 || life[i] <= 0) kill(i); }   // z > 4.5: nothing between the camera and the arena
    for (let i = 0; i < n; i++) { const j = i * 3, sp = Math.hypot(v[j], v[j + 1], v[j + 2]) || 1e-3, s = size[i], f = Math.min(1, life[i] * 3) * (sprayed[i] ? reachAt(Math.hypot(p[j] - born[j], p[j + 1] - born[j + 1], p[j + 2] - born[j + 2]), p[j + 1]) : 1);
      const cd = Math.hypot(p[j] - camera.position.x, p[j + 1] - camera.position.y, p[j + 2] - camera.position.z), near = clamp(cd / 12, .15, 1);
      _a.set(v[j] / sp, v[j + 1] / sp, v[j + 2] / sp); _q.setFromUnitVectors(UP, _a);
      const g = stretchAt(age[i]), w = Math.min(s, .25) * f * near * .34 * (.45 + .55 * g), ln = Math.min(w * (1.8 + (.6 + Math.min(sp * .2, 4.5)) * g), .26 * near);   // clear-view: thin streaks, not paper ovals; as many as before
      _s.set(w, Math.max(w * (1.8 + .6 * g), ln), w); _m.compose(_p.set(p[j], p[j + 1], Math.min(p[j + 2], BEHIND)), _q, _s); dMesh.setMatrixAt(i, _m); }
    dMesh.count = n; dMesh.instanceMatrix.needsUpdate = true;
    for (let i = pools.length - 1; i >= 0; i--) { const q = pools[i]; q.age += dt; if (q.age > q.life) pools.splice(i, 1); }
    for (let i = 0; i < pools.length; i++) { const q = pools[i], grow = 1 - Math.exp(-q.age * 3), fade = clamp((q.life - q.age) / 5, 0, 1), d = q.r * 2 * (.4 + .6 * grow);
      _s.set(d, 1, d); _m.compose(_p.set(q.x, .025 + i * 1e-4, q.z), _q.identity(), _s); pMesh.setMatrixAt(i, _m); pInfo.setXYZW(i, q.seed, .95 * fade, 0, 0); }
    pMesh.count = pools.length; pMesh.instanceMatrix.needsUpdate = true; pInfo.needsUpdate = true;
  }
  function clear() { n = 0; pools.length = 0; dMesh.count = 0; pMesh.count = 0; }
  /* step 3: the boss's surface decals (gore.js's bossSplats / bossWounds) in storm-light: the atlas gives the shape, storm-light the colour */
  function decalMaterial() {
    return new THREE.ShaderMaterial({transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: {map: {value: atlas}, uT: T},
      vertexShader: 'attribute vec4 aInfo;varying vec2 vUv;varying vec4 vI;void main(){vUv=uv;vI=aInfo;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D map;uniform float uT;varying vec2 vUv;varying vec4 vI;${STORM}
void main(){vec2 uv=(vUv+vec2(mod(vI.x,4.),floor(vI.x/4.)))/vec2(4.,2.);vec4 t=texture2D(map,uv);
 float lum=dot(t.rgb,vec3(.6,.3,.1));float fres=.3+.7*smoothstep(.2,.9,lum+.25*sin(vUv.x*9.+vUv.y*7.+uT));
 vec3 col=stormLight(fres,uT,vI.x*.13,floor(gl_FragCoord.xy/3.)+vI.x*11.)*(.5+.45*lum)*vI.z;gl_FragColor=vec4(col,t.a*vI.y);}`});
  }
  return {spray, leak, update, clear, decalMaterial, get busy() { return n > 0 || pools.length > 0; }, get stats() { return {drops: n, pools: pools.length}; }};
}
