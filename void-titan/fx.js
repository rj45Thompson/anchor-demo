// Stickman Boss Fight - effects ported from the owner's Unity VFX packs (UC-SBF11).
// fx/fx.json (built by polish/tools/fx_build.py) holds every effect: per layer the texture, the blend (the material's _DstBlend
// number), start lifetime / speed / size / rotation / colour, colour and size over life, the flipbook sheet, bursts and rate -
// each READ from the named prefab. This file only draws them: camera-facing quads in one instanced draw per texture.
// Game-side choices (where an effect plays, how big, which way it sprays, the event's own colour) are made by view.js
// through fx.json "map" and are named there; nothing here invents a particle number.
import * as THREE from 'three';
import {tuneFx} from './fxtune.js';   // green-leaf-ovals
import {LAYOUT, jsStore} from './fxkernel.js';   // the flat particle store (PERF_WASM_WEBGPU.md); kernel:null keeps the one-object-per-particle path below

const VS = `
attribute vec3 iPos; attribute vec3 iVel; attribute vec2 iSize; attribute float iRot; attribute float iMode; attribute vec4 iCol; attribute vec4 iUv; attribute vec2 iStr;
uniform float capK; uniform float nearZ;
varying vec2 vUv; varying vec4 vCol;
void main(){
 vec2 c=position.xy; vUv=iUv.xy+(c+.5)*iUv.zw; vCol=iCol;
 // game rules (fx_map.json "scale"): nothing is drawn between the camera and the arena, and no particle is taller or wider on screen
 // than capK x its view depth (a fraction of the screen height); a bigger one is shrunk, keeping its shape
 if(iPos.z>nearZ){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec4 mv=viewMatrix*vec4(iPos,1.);float lim=capK*max(.05,-mv.z);
 float s=sin(iRot),k=cos(iRot);vec2 sz=iSize;
 if(iMode>1.5&&iMode<2.5){sz*=min(1.,lim/max(sz.x,sz.y));vec2 r=vec2(c.x*k-c.y*s,c.x*s+c.y*k)*sz;gl_Position=projectionMatrix*viewMatrix*vec4(iPos+vec3(r.x,0.,r.y),1.);return;}
 if(iMode>.5&&iMode<1.5){vec3 v=(viewMatrix*vec4(iVel,0.)).xyz;float L=length(v.xy);vec2 d=L>1e-4?v.xy/L:vec2(0.,1.);vec2 n=vec2(-d.y,d.x);
  float len=iSize.y*iStr.x+length(iVel)*iStr.y;float f=min(1.,lim/max(len,iSize.x));mv.xy+=d*(c.y*len*f)+n*(c.x*iSize.x*f);}
 else{sz*=min(1.,lim/max(sz.x,sz.y));mv.xy+=vec2(c.x*k-c.y*s,c.x*s+c.y*k)*sz;}
 gl_Position=projectionMatrix*mv;}`;
const ADD_GAIN = .55;   // clear-view: glows stack; at full strength five heroes' effects washed the fight out to white
const FS = `
uniform sampler2D map; uniform float gain; varying vec2 vUv; varying vec4 vCol;
void main(){vec4 c=texture2D(map,vUv)*vCol;if(c.a<.004)discard;gl_FragColor=vec4(c.rgb,c.a*gain);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
const MODE = {Billboard: 0, Stretch: 1, Horizontal: 2, Vertical: 0};   // Vertical billboards draw as camera-facing (the camera never looks down)

const lin = (rgba) => {const c = new THREE.Color().setRGB(rgba[0], rgba[1], rgba[2], THREE.SRGBColorSpace); return [c.r, c.g, c.b, rgba[3] ?? 1]};
const rnd = (r) => r ? r[0] + Math.random() * (r[1] - r[0]) : 0;
function curveAt(k, t) {if (!k || !k.length) return 1; if (t <= k[0][0]) return k[0][1];
 for (let i = 1; i < k.length; i++) if (t <= k[i][0]) {const a = k[i - 1], b = k[i], u = (t - a[0]) / Math.max(1e-6, b[0] - a[0]); return a[1] + (b[1] - a[1]) * u}
 return k[k.length - 1][1]}
// a Unity gradient (colour keys [t,r,g,b] in sRGB, alpha keys [t,a]) at t -> linear [r,g,b,a]
function gradAt(g, t, out) {const C = g.color, A = g.alpha;let r = 1, gg = 1, b = 1, a = 1;
 if (C && C.length) {let i = 0;while (i < C.length - 1 && t > C[i + 1][0]) i++;const p = C[i], q = C[Math.min(i + 1, C.length - 1)], u = q[0] > p[0] ? Math.min(1, Math.max(0, (t - p[0]) / (q[0] - p[0]))) : 0;
  r = p[1] + (q[1] - p[1]) * u; gg = p[2] + (q[2] - p[2]) * u; b = p[3] + (q[3] - p[3]) * u}
 if (A && A.length) {let i = 0;while (i < A.length - 1 && t > A[i + 1][0]) i++;const p = A[i], q = A[Math.min(i + 1, A.length - 1)], u = q[0] > p[0] ? Math.min(1, Math.max(0, (t - p[0]) / (q[0] - p[0]))) : 0;
  a = p[1] + (q[1] - p[1]) * u}
 const l = lin([r, gg, b, a]);out[0] = l[0];out[1] = l[1];out[2] = l[2];out[3] = l[3];return out}
// Shuriken start colour by its mode (constant, random between two, gradient sampled at random)
function startColor(sc) {if (!sc) return [1, 1, 1, 1];
 if (sc.color) return lin(sc.color);
 if (sc.min && sc.max) {const u = Math.random(), a = lin(sc.min), b = lin(sc.max);return a.map((v, i) => v + (b[i] - v) * u)}
 if (sc.gradient) {const t = Math.random(), o = gradAt(sc.gradient, t, [0, 0, 0, 0]);
  if (sc.gradientMin) {const m = gradAt(sc.gradientMin, t, [0, 0, 0, 0]), u = Math.random();return o.map((v, i) => m[i] + (v - m[i]) * u)}return o}
 throw new Error('fx: start colour mode not handled ' + JSON.stringify(sc))}

export function createFx(scene, camera, {coarse = false, kernel = 'js'} = {}) {
 const MAXP = coarse ? 520 : 1400, DENS = coarse ? .5 : 1, PER_BATCH = coarse ? 220 : 480;   // owner rule: phones get fewer
 const loader = new THREE.TextureLoader(), batches = new Map(), texCache = new Map();
 let doc = null, live = 0;const parts = [], insts = [], attached = new Map();let frame = 0;
 // kernel 'js' (default): particles live in flat arrays (fxkernel.js); null: one object each, the older path (?fxobj), kept for comparison
 if (kernel && kernel !== 'js') throw new Error('fx: unknown kernel ' + kernel);
 let K = null, count = 0, nextSlot = 0, kp = 0;const slotI = new Map(), freeSlots = [], layerIdx = new Map(), layerList = [];
 if (kernel && (MAXP > LAYOUT.MAXP || PER_BATCH > LAYOUT.PB)) throw new Error('fx: kernel layout is smaller than MAXP / PER_BATCH');
 const ready = Promise.all([fetch(new URL('./fx/fx.json', import.meta.url)).then(r => {if (!r.ok) throw new Error('fx.json ' + r.status);return r.json()}),
  kernel === 'js' ? jsStore() : null]).then(([d, k]) => {K = k;doc = tuneFx(d);return d});
 function tex(file, nearest) {const k = file + (nearest ? '|n' : '');if (texCache.has(k)) return texCache.get(k);
  const t = loader.load(new URL('./fx/' + file, import.meta.url).href, undefined, undefined, e => {throw new Error('fx texture failed: ' + file)});
  t.colorSpace = THREE.SRGBColorSpace;if (nearest) {t.magFilter = THREE.NearestFilter;t.minFilter = THREE.NearestFilter}texCache.set(k, t);return t}
 function batch(L) {if (L._B) return L._B;const key = L.tex + '|' + L.blend + '|' + L.nearest;let B = batches.get(key);if (B) return L._B = B;   // cached on the layer: the key string was built for every particle every frame
  const g = new THREE.InstancedBufferGeometry();g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0]), 3));g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = {iPos: 3, iVel: 3, iSize: 2, iRot: 1, iMode: 1, iCol: 4, iUv: 4, iStr: 2}, at = {};let ib = null, idx = -1;
  if (K) {idx = batches.size;if (idx >= LAYOUT.MAXB) throw new Error('fx: more batches than the kernel layout holds');   // one interleaved buffer, a view of the store
   ib = new THREE.InstancedInterleavedBuffer(K.OUT.subarray(idx * LAYOUT.PB * LAYOUT.OF, (idx + 1) * LAYOUT.PB * LAYOUT.OF), LAYOUT.OF, 1);ib.setUsage(THREE.DynamicDrawUsage);let off = 0;
   for (const n in A) {g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, A[n], off));off += A[n]}}
  else for (const n in A) {at[n] = new THREE.InstancedBufferAttribute(new Float32Array(PER_BATCH * A[n]), A[n]);at[n].setUsage(THREE.DynamicDrawUsage);g.setAttribute(n, at[n])}
  g.instanceCount = 0;
  const m = new THREE.ShaderMaterial({uniforms: {map: {value: tex(L.tex, L.nearest)}, capK: {value: 1e6}, nearZ: {value: 1e6}, gain: {value: L.blend === 'add' ? ADD_GAIN : 1}}, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false,
   blending: L.blend === 'add' ? THREE.AdditiveBlending : THREE.NormalBlending, forceSinglePass: true, side: THREE.DoubleSide});m.toneMapped = false;
  const mesh = new THREE.Mesh(g, m);mesh.name = key;mesh.frustumCulled = false;mesh.renderOrder = L.blend === 'add' ? 3 : 2;scene.add(mesh);   // the name: fx_kernel_bench.py matches batches by it
  B = {g, at, ib, idx, mesh, n: 0, add: L.blend === 'add'};batches.set(key, B);return L._B = B}
 // kernel mode: a layer's constants and curves go into the store once, the first time it emits
 function layer(L) {let li = layerIdx.get(L);if (li !== undefined) return li;li = layerList.length;if (li >= LAYOUT.MAXL) throw new Error('fx: more layers than the kernel layout holds');
  const keys = (arr, w) => {const o = kp;for (const k of arr) for (let c = 0; c < w; c++) K.K[kp++] = k[c];if (kp > LAYOUT.MAXK) throw new Error('fx: curve keys overflow the kernel layout');return [o, arr.length]};
  const f = li * LAYOUT.LF, n = li * LAYOUT.LIF, sh = L.sheet;
  K.LY.set([MODE[L.mode] ?? 0, L.lengthScale ?? 1, L.velocityScale ?? 0, L.tint[0], L.tint[1], L.tint[2], L.tint[3], sh ? sh.x : 0, sh ? sh.y : 0, sh ? sh.cycles || 1 : 1], f);
  const so = L.sizeOverLife ? keys(L.sizeOverLife, 2) : [0, -1], co = L.colorOverLife || {}, cc = co.color && co.color.length ? keys(co.color, 4) : [0, 0], ca = co.alpha && co.alpha.length ? keys(co.alpha, 2) : [0, 0];
  const fr = sh && sh.frame ? keys(sh.frame, 2) : [0, -1];
  K.LYI.set([batch(L).idx, L.local ? 1 : 0, so[0], so[1], cc[0], cc[1], ca[0], ca[1], L.colorOverLife ? 1 : 0, sh ? 1 : 0, fr[0], fr[1]], n);
  layerIdx.set(L, li);layerList.push(L);return li}

 // one play of an effect: its layers emit by their own bursts / rate for their own duration
 function inst(id, x, y, z, o = {}) {if (!doc) return null;const e = doc.effects[id];if (!e) throw new Error('fx: no effect ' + id);
  const I = {id, e, x, y, z, s: (o.scale || 1) * ((doc.map.effectScale || {})[id] ?? 1), tint: o.tint ? lin(new THREE.Color(o.tint).toArray().map(v => v)).map((v, i) => i < 3 ? v : 1) : null,
   tintS: o.tint ? new THREE.Color(o.tint) : null, cap: (o.scale || 1) * 2.5, axis: o.axis || [0, 0, 1], dir: o.dir || null, dens: (o.density ?? 1) * DENS, t: 0, loop: !!o.loop, alive: true, n: 0,
   // noDecals: a flying projectile does not drag its prefab's ground decals (Horizontal layers; the prefab's child transforms that put them on the ground are not read)
   L: e.layers.filter(L => !(o.noDecals && L.mode === 'Horizontal')).map(L => ({L, d: rnd(L.delay), acc: 0, bi: 0, n: 0}))};
  if (I.tintS) {const c = I.tintS.clone();I.tint = [c.r, c.g, c.b]}   // THREE.Color from a hex is already linear
  if (K) {const sl = freeSlots.length ? freeSlots.pop() : nextSlot++;if (sl >= LAYOUT.MAXI) throw new Error('fx: more live effects than the kernel layout holds');I._slot = sl;slotI.set(sl, I);
   K.IN.set([x, y, z, I.tint ? I.tint[0] : 0, I.tint ? I.tint[1] : 0, I.tint ? I.tint[2] : 0], sl * LAYOUT.IF);K.INI.set([1, I.tint ? 1 : 0, 0], sl * LAYOUT.IIF)}
  insts.push(I);return I}
 function emit(I, S, k) {const L = S.L;
  for (let j = 0; j < k; j++) {if (live >= MAXP || (L.max && S.n >= L.max)) return;
   const s = I.s, sh = L.shape, r = (sh && sh.radius || 0) * s, ax = I.axis;let dx, dy, dz, px = 0, py = 0, pz = 0;
   const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, q = Math.sqrt(1 - u * u);dx = q * Math.cos(th);dy = q * Math.sin(th);dz = u;   // a random direction
   const type = sh ? sh.type : 0;
   if (type === 4 || type === 2 || type === 8) {   // cone / hemisphere: within the cone's angle around the game's emission axis
    const ang = (type === 2 ? 90 : (sh.angle ?? 25)) * Math.PI / 180, ct = 1 - Math.random() * (1 - Math.cos(ang)), st = Math.sqrt(1 - ct * ct), ph = Math.random() * Math.PI * 2;
    const a = new THREE.Vector3(...ax).normalize(), t1 = new THREE.Vector3().crossVectors(a, Math.abs(a.y) < .9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize(), t2 = new THREE.Vector3().crossVectors(a, t1);
    const d = a.multiplyScalar(ct).addScaledVector(t1, st * Math.cos(ph)).addScaledVector(t2, st * Math.sin(ph));dx = d.x;dy = d.y;dz = d.z;
    const rr = r * Math.sqrt(Math.random());px = t1.x * rr * Math.cos(ph) + t2.x * rr * Math.sin(ph);py = t1.y * rr * Math.cos(ph) + t2.y * rr * Math.sin(ph);pz = t1.z * rr * Math.cos(ph) + t2.z * rr * Math.sin(ph)}
   else if ((type === 10 || type === 17) && L.shapePlane === 'ground') {dy = 0;const l = Math.hypot(dx, dz) || 1;dx /= l;dz /= l;const rr = r * Math.sqrt(Math.random());px = dx * rr;pz = dz * rr}   // circle lying flat (its READ rotation, fx_build.py)
   else if (type === 10 || type === 17) {dz = 0;const l = Math.hypot(dx, dy) || 1;dx /= l;dy /= l;const rr = r * Math.sqrt(Math.random());px = dx * rr;py = dy * rr}   // circle in the view plane
   else if (type === 12) {px = (Math.random() * 2 - 1) * r;dx = 0;dy = 1;dz = 0}   // single-sided edge
   else {const rr = r * Math.cbrt(Math.random());px = dx * rr;py = dy * rr;pz = dz * rr}
   // owner rule (UC-SBF11): an effect never hides the fighters - one particle is at most 2.5x its play scale wide (a game cap, named in fx_map.json "scale")
   const ls = ((doc.map.layerScale || {})[L.emitter] ?? 1);   // a named game choice per pack layer (fx_map.json "layerScale", with its reason)
   const cap = I.cap, sp = rnd(L.speed) * s, life = rnd(L.life), sz = Math.min(cap, rnd(L.size) * s * ls), sy = L.sizeY ? Math.min(cap, rnd(L.sizeY) * s * ls) : sz, c = startColor(L.color);
   const fr = L.sheet ? L.sheet : null, nfr = fr ? fr.x * fr.y : 1;
   const w = L.vel;   // Velocity over Lifetime, a READ constant (fx_build.py), in the effect's scale like the start speed
   // a streak body (Stretch mode, start speed ~0: the pack's 2D projectile) is drawn along its velocity, and the pack leaves that velocity a random unit vector times 1e-4,
   // so every dagger, bullet and fireball pointed anywhere. An instance that knows its heading (o.dir) gives that vector the heading: the streak lies along the flight.
   if (I.dir && L.mode === 'Stretch' && sp < .01 * s) {const dl = Math.hypot(I.dir[0], I.dir[1], I.dir[2]) || 1;dx = I.dir[0] / dl;dy = I.dir[1] / dl;dz = I.dir[2] / dl}
   const vx = dx * sp + (w ? w[0] * s : 0), vy = dy * sp + (w ? w[1] * s : 0), vz = dz * sp + (w ? w[2] * s : 0), rot = rnd(L.rot);
   const f0 = fr && fr.start ? Math.floor(rnd(fr.start) * (fr.start[1] > 1 ? 1 : nfr)) : 0, gr = rnd(L.gravity) * 9.81 * s;
   if (K) {const q = count * LAYOUT.PF, qi = count * LAYOUT.PIF;   // kernel mode: the same particle, written into the flat store
    K.P.set([0, life, I.x + px, I.y + py, I.z + pz, vx, vy, vz, px, py, pz, gr, sz, sy, rot, c[0], c[1], c[2], c[3], f0], q);
    K.PI[qi] = layer(L);K.PI[qi + 1] = I._slot;K.INI[I._slot * LAYOUT.IIF + 2]++;count++}
   else parts.push({I, S, L, x: I.x + px, y: I.y + py, z: I.z + pz, ox: px, oy: py, oz: pz, vx, vy, vz, a: 0, life, sz, sy, rot, c, f0, g: gr});
   S.n++;live++}}
 const col4 = [0, 0, 0, 0];
 function update(dt) {frame++;
  for (const [k, a] of attached) if (a.f !== frame - 1 && a.f !== frame) {a.I.alive = false;attached.delete(k)}
  for (let i = insts.length - 1; i >= 0; i--) {const I = insts[i];I.t += dt;let busy = false;
   for (const S of I.L) {const L = S.L, t = I.t - S.d, dur = L.duration || 0;if (t < 0) {busy = true;continue}
    const on = I.alive && (I.loop && L.looping || t <= dur);
    if (on) {busy = true;S.acc += rnd(L.rate) * I.dens * dt;const k = Math.floor(S.acc);S.acc -= k;if (k) emit(I, S, k);
     while (S.bi < L.bursts.length && L.bursts[S.bi][0] <= (I.loop && L.looping && dur ? t % dur : t)) {emit(I, S, Math.max(1, Math.round(rnd(L.bursts[S.bi][1]) * I.dens)));S.bi++}
     if (I.loop && L.looping && dur && t % dur < dt) S.bi = 0}}
   if (!busy && I.n === 0) {insts.splice(i, 1);I._gone = true}}
  for (const I of insts) I.n = 0;
  if (K) kernelUpdate(dt);else {
  for (const B of batches.values()) B.n = 0;
  for (let i = parts.length - 1; i >= 0; i--) {const p = parts[i];p.a += dt;if (p.a >= p.life) {parts[i] = parts[parts.length - 1];parts.pop();live--;continue}   // swap-remove: splice shifted the whole array per dead particle
   p.I.n++;
   p.vy -= p.g * dt;
   if (p.L.local && p.I.alive) {p.ox += p.vx * dt;p.oy += p.vy * dt;p.oz += p.vz * dt;p.x = p.I.x + p.ox;p.y = p.I.y + p.oy;p.z = p.I.z + p.oz}
   else {p.x += p.vx * dt;p.y += p.vy * dt;p.z += p.vz * dt}
   const B = batch(p.L);if (B.n >= PER_BATCH) continue;const j = B.n++, u = p.a / p.life, L = p.L, at = B.at;
   const so = L.sizeOverLife ? curveAt(L.sizeOverLife, u) : 1;
   at.iPos.setXYZ(j, p.x, p.y, p.z);at.iVel.setXYZ(j, p.vx, p.vy, p.vz);at.iSize.setXY(j, p.sz * so, p.sy * so);at.iRot.setX(j, p.rot);   // Shuriken serializes startRotation in radians (the inspector shows degrees)
   at.iMode.setX(j, MODE[L.mode] ?? 0);at.iStr.setXY(j, L.lengthScale ?? 1, L.velocityScale ?? 0);
   let r = p.c[0] * L.tint[0], g = p.c[1] * L.tint[1], b = p.c[2] * L.tint[2], a = p.c[3] * L.tint[3];
   if (L.colorOverLife) {gradAt(L.colorOverLife, u, col4);r *= col4[0];g *= col4[1];b *= col4[2];a *= col4[3]}
   if (p.I.tint) {const l = .2126 * r + .7152 * g + .0722 * b;r = l * p.I.tint[0] * 1.4;g = l * p.I.tint[1] * 1.4;b = l * p.I.tint[2] * 1.4}   // the game event's colour (view.js says which events pass one)
   // port rule (not pack data): the packs' HDR emission (x2..x6) is meant for Unity's bloom; with no per-effect bloom here it washes to white,
   // so a particle's colour keeps its hue and is scaled down to a brightest channel of 1 (UC-SBF7/11: no bloom haze, never hide the fighters)
   const mx = Math.max(r, g, b);if (mx > 1) {r /= mx;g /= mx;b /= mx}
   at.iCol.setXYZW(j, r, g, b, a);
   if (L.sheet) {const n = L.sheet.x * L.sheet.y, cy = L.sheet.cycles || 1, fv = L.sheet.frame ? curveAt(L.sheet.frame, (u * cy) % 1) : 0;
    const fi = (Math.min(n - 1, Math.floor(Math.min(.9999, Math.max(0, fv)) * n)) + p.f0) % n, cx = fi % L.sheet.x, ry = Math.floor(fi / L.sheet.x);
    at.iUv.setXYZW(j, cx / L.sheet.x, 1 - (ry + 1) / L.sheet.y, 1 / L.sheet.x, 1 / L.sheet.y)} else at.iUv.setXYZW(j, 0, 0, 1, 1)}}
  const SC = doc && doc.map.scale, kk = 2 * Math.tan(camera.fov * Math.PI / 360) / (camera.zoom || 1);
  if (batches.size && (!SC || SC.screenCapAlpha == null || SC.screenCapAdd == null || SC.nearZ == null)) throw new Error('fx_map.json scale needs screenCapAlpha, screenCapAdd and nearZ');
  for (const B of batches.values()) {const u = B.mesh.material.uniforms;u.capK.value = (B.add ? SC.screenCapAdd : SC.screenCapAlpha) * kk;u.nearZ.value = SC.nearZ;
   B.g.instanceCount = B.n;B.mesh.visible = B.n > 0;
   if (B.n && B.ib) {B.ib.clearUpdateRanges();B.ib.addUpdateRange(0, B.n * LAYOUT.OF);B.ib.needsUpdate = true}
   else if (B.n) for (const k in B.at) {const A = B.at[k];A.clearUpdateRanges();A.addUpdateRange(0, B.n * A.itemSize);A.needsUpdate = true}}}   // upload only the slots in use, not all PER_BATCH
 // kernel mode: effect positions into the store, the loop in C++ or its JS twin, then slots no particle points at any more are freed
 function kernelUpdate(dt) {
  for (const [sl, I] of slotI) {const o = sl * LAYOUT.IF;K.IN[o] = I.x;K.IN[o + 1] = I.y;K.IN[o + 2] = I.z;K.INI[sl * LAYOUT.IIF] = I.alive ? 1 : 0}
  count = K.update(dt, count, PER_BATCH, batches.size);live = count;
  for (const B of batches.values()) B.n = K.BN[B.idx];
  for (const [sl, I] of slotI) if (I._gone && K.INI[sl * LAYOUT.IIF + 2] <= 0) {slotI.delete(sl);freeSlots.push(sl)}}

 /* beams: the LineRenderer body of a Hovl laser - its texture scrolled along the beam at the material's own speed */
 const BVS = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
 const BFS = `uniform sampler2D map;uniform sampler2D noise;uniform float useNoise;uniform vec4 spd;uniform vec2 tile;uniform float time;uniform vec4 col;varying vec2 vUv;
  void main(){vec4 t=texture2D(map,vec2(vUv.x*tile.x+time*spd.x,vUv.y+time*spd.y));vec4 n=useNoise>.5?texture2D(noise,vec2(vUv.x*tile.y+time*spd.z,vUv.y+time*spd.w)):vec4(1.);
  vec4 c=t*n*col;if(c.a<.004)discard;gl_FragColor=c;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`;
 const beams = [];
 function makeBeam(id) {const g = new THREE.BufferGeometry();g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 1, 1, 1, 0]), 2));g.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new THREE.ShaderMaterial({uniforms: {map: {value: null}, noise: {value: null}, useNoise: {value: 0}, spd: {value: new THREE.Vector4()}, tile: {value: new THREE.Vector2(1, 1)}, time: {value: 0}, col: {value: new THREE.Vector4(1, 1, 1, 1)}},
   vertexShader: BVS, fragmentShader: BFS, transparent: true, depthWrite: false, forceSinglePass: true, side: THREE.DoubleSide});
  const mesh = new THREE.Mesh(g, m);mesh.frustumCulled = false;mesh.visible = false;mesh.renderOrder = 4;scene.add(mesh);
  const o = {mesh, id, def: null, colOverride: null,
   use(bid) {if (!doc) return o;const d = doc.beams[bid];if (!d) throw new Error('fx: no beam ' + bid);if (o.def === d) return o;o.def = d;
    m.uniforms.map.value = tex(d.tex);m.uniforms.map.value.wrapS = m.uniforms.map.value.wrapT = THREE.RepeatWrapping;
    if (d.noise) {m.uniforms.noise.value = tex(d.noise);m.uniforms.noise.value.wrapS = m.uniforms.noise.value.wrapT = THREE.RepeatWrapping;m.uniforms.useNoise.value = 1} else m.uniforms.useNoise.value = 0;
    const s = d.speed || [0, 0, 0, 0];m.uniforms.spd.value.set(s[0], s[1], s[2], s[3]);m.blending = d.blend === 'add' ? THREE.AdditiveBlending : THREE.NormalBlending;m.needsUpdate = true;return o},
   setColor(c) {o.colOverride = c == null ? null : new THREE.Color(c);return o},
   setAB(a, b, w, op = 1) {const d = o.def;if (!d) {mesh.visible = false;return}
    const ab = new THREE.Vector3().subVectors(b, a), Lh = ab.length(), mid = a.clone().addScaledVector(ab, .5), side = new THREE.Vector3().crossVectors(ab, new THREE.Vector3().subVectors(camera.position, mid)).normalize().multiplyScalar(w);
    const P = g.attributes.position;P.setXYZ(0, a.x - side.x, a.y - side.y, a.z - side.z);P.setXYZ(1, a.x + side.x, a.y + side.y, a.z + side.z);P.setXYZ(2, b.x + side.x, b.y + side.y, b.z + side.z);P.setXYZ(3, b.x - side.x, b.y - side.y, b.z - side.z);P.needsUpdate = true;
    // Hovl's laser script tiles the texture by the beam length x MainTextureLength / NoiseTextureLength
    m.uniforms.tile.value.set(Lh * (d.mainTextureLength ?? 1), Lh * (d.noiseTextureLength ?? 1));
    const gc = gradAt(d.color, .5, [0, 0, 0, 0]), c = o.colOverride;
    let br = (c ? c.r : gc[0]) * d.tint[0], bg = (c ? c.g : gc[1]) * d.tint[1], bb = (c ? c.b : gc[2]) * d.tint[2];const bm = Math.max(br, bg, bb, 1);   // same hue-keeping cap as the particles
    m.uniforms.col.value.set(br / bm, bg / bm, bb / bm, gc[3] * d.tint[3] * op);mesh.visible = true}};
  beams.push(o);return o}
 function tickBeams(dt) {for (const b of beams) b.mesh.material.uniforms.time.value += dt}

 /* UC-SBF12: a special's own recipe (fx.json map.specials) - a timeline of steps, each a motion (map.motions) that places pack
    effects and beams around an anchor (map.anchors). A(anchor, k) is given by view.js and returns the anchor's points now. */
 const runs = [], rbeams = [];let rk = 0;
 const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
 function rbeam(id) {let b = rbeams.find(b => !b.busy);if (!b) {if (rbeams.length >= 24) return null;b = {o: makeBeam('r'), busy: false};rbeams.push(b)}b.busy = true;b.o.use(id);return b}
 // face: the way the attacker faced when the move was cast (the sim commits a move's direction at the cast, so its effects read that, not the live facing).
 // Every motion authored 'toward the front' (fan, sweep) is authored facing RIGHT; stepRun hands it S.face, -1 mirrors it. One place, so a new directional motion cannot forget.
 function recipe(steps, A, face) {if (!doc) return;runs.push({steps: steps.map(s => ({s, on: false, done: false, t: 0, st: {}})), A, t: 0, face: face < 0 ? -1 : 1})}
 const flat = at => !String(at).startsWith('boss');   // rings and orbits lie on the floor near heroes, stand up in front of the boss
 function circ(P, r, a, at) {return flat(at) ? V3(P.x + Math.cos(a) * r, P.y, P.z + Math.sin(a) * r * .6) : V3(P.x + Math.cos(a) * r, P.y + Math.sin(a) * r, P.z + 1)}
 function stepRun(R, dt) {R.t += dt;let live = false;
  for (const S of R.steps) {const s = S.s;if (S.done) continue;live = true;if (R.t < s.t) continue;
   if (!S.on) {S.on = true;S.face = flat(s.at) ? R.face : 1;S.P = R.A(s.at, s.k);S.Q = s.to ? R.A(s.to, s.k) : null;startStep(S)}
   S.t += dt;if (!S.done) tickStep(S, R, dt)}
  return live}
 function sp(id, p, s) {return inst(id, p.x, p.y, p.z, {scale: s || 1})}
 function startStep(S) {const s = S.s, P = S.P;S.objs = [];
  if (s.m === 'burst') {S.k = 0}
  if (s.m === 'ring' && !s.grow) {for (const p of P) for (let i = 0; i < s.n; i++) sp(s.fx, circ(p, s.r || 0, i / s.n * Math.PI * 2, s.at), s.s);S.done = !s.d}
  if (s.m === 'fan') {for (const p of P) for (let i = 0; i < s.n; i++) {const a = (s.a[0] + (s.a[1] - s.a[0]) * i / Math.max(1, s.n - 1)) * Math.PI / 180;sp(s.fx, V3(p.x + Math.cos(a) * s.r * (S.face || 1), p.y + Math.sin(a) * s.r, p.z), s.s)}S.done = true}
  if (s.m === 'link' || s.m === 'links' || s.m === 'sweep') {const n = s.m === 'links' ? (S.Q || []).length : 1;for (let i = 0; i < n; i++) {const b = rbeam(s.fx);if (b) S.objs.push(b)}}}
 function tickStep(S, R, dt) {const s = S.s, P = S.P, u = Math.min(1, S.t / (s.d || 1e-6)), end = S.t >= (s.d || 0);
  const every = (key, per, fn) => {S.st[key] = (S.st[key] || 0) + dt;while (S.st[key] >= per) {S.st[key] -= per;fn()}};
  const jit = (p, r) => V3(p.x + (Math.random() * 2 - 1) * r, p.y + (Math.random() * 2 - 1) * r * (flat(s.at) ? .2 : 1), p.z + (flat(s.at) ? (Math.random() * 2 - 1) * r * .5 : 0));
  switch (s.m) {
   case 'burst': {const n = s.n || 1;if (s.every) {while (S.k < n && S.t >= S.k * s.every) {for (const p of P) sp(s.fx, s.ground ? V3(p.x, .1, p.z) : jit(p, s.r || 0), s.s);S.k++}if (S.k >= n) S.done = true}
    else {for (const p of P) for (let i = 0; i < n; i++) sp(s.fx, s.ground ? V3(p.x, .1, p.z) : jit(p, s.r || 0), s.s);S.done = true}break}
   case 'pulse': every('p', s.every, () => {for (const p of P) sp(s.fx, jit(p, s.r || 0), s.s)});if (end) S.done = true;break;
   case 'ring': {S.k = S.k || 0;const n = s.n;while (S.k < n && S.t >= S.k / n * s.d) {const a = Math.random() * Math.PI * 2;for (const p of P) sp(s.fx, circ(p, (s.r || 0) * (S.k + 1) / n, a, s.at), s.s);S.k++}if (S.k >= n) S.done = true;break}
   case 'dome': {S.k = S.k || 0;const n = s.n;while (S.k < n && S.t >= S.k / n * s.d) {const e = Math.asin(S.k / n), a = S.k * 2.4;
     for (const p of P) sp(s.fx, flat(s.at) ? V3(p.x + Math.cos(a) * Math.cos(e) * s.r, p.y + Math.sin(e) * s.r, p.z + Math.sin(a) * Math.cos(e) * s.r * .6) : V3(p.x + Math.cos(a) * Math.cos(e) * s.r, p.y + Math.sin(a) * Math.cos(e) * s.r, p.z + 1 + Math.sin(e) * s.r * .3), s.s);S.k++}
    if (S.k >= n) S.done = true;break}
   case 'column': case 'chain': case 'slashes': {
    // short-lived beams; S.live = [{b, life}]
    S.live = S.live || [];S.k = S.k || 0;const n = s.n || 1, per = s.every || (s.m === 'slashes' ? s.d / n : 0);
    while (S.k < n && S.t >= S.k * per) {
     if (s.m === 'column') for (const p of P) {const b = rbeam(s.fx);if (!b) break;const q = jit(p, s.r || 0);b.o.setAB(V3(q.x + (Math.random() - .5) * 2, p.y + (s.h || 30), q.z), q, s.w || .5);S.live.push({b, life: s.d})}
     if (s.m === 'slashes') for (const p of P) {const b = rbeam(s.fx);if (!b) break;const c = jit(p, s.r || 0), a = Math.random() * Math.PI, d = V3(Math.cos(a), Math.sin(a), 0).multiplyScalar((s.len || 3) / 2);
      b.o.setAB(c.clone().sub(d), c.clone().add(d), s.w || .3);S.live.push({b, life: .14})}
     if (s.m === 'chain') {const a = P[0], q = (S.Q || [])[0];if (a && q) {let prev = a.clone();for (let i = 1; i <= n; i++) {const nx = a.clone().lerp(q, i / n);if (i < n) {nx.x += (Math.random() - .5) * 3;nx.y += (Math.random() - .5) * 3}
       const b = rbeam(s.fx);if (b) {b.o.setAB(prev, nx, s.w || .25);S.live.push({b, life: s.d})}sp('shock.hit', nx, .8);prev = nx}}S.k = n}
     S.k++}
    for (let i = S.live.length - 1; i >= 0; i--) {const L = S.live[i];L.life -= dt;if (L.life <= 0) {L.b.o.mesh.visible = false;L.b.busy = false;S.live.splice(i, 1)}}
    if (S.k >= n && !S.live.length) S.done = true;break}
   case 'link': case 'links': case 'sweep': {const P2 = R.A(s.at, s.k), Q2 = s.to ? R.A(s.to, s.k) : null;
    S.objs.forEach((b, i) => {if (s.m === 'sweep') {const p = P2[0], a = (s.a[0] + (s.a[1] - s.a[0]) * u) * Math.PI / 180;b.o.setAB(p, V3(p.x + Math.cos(a) * s.r * S.face, p.y + Math.sin(a) * s.r, p.z + 1), s.w || .5)}
     else {const a = P2[0], q = (Q2 || [])[s.m === 'links' ? i : 0];if (a && q) b.o.setAB(a, q, s.w || .2, s.op ?? 1); else b.o.mesh.visible = false}});
    if (end) {S.objs.forEach(b => {b.o.mesh.visible = false;b.busy = false});S.done = true}break}
   case 'line': {S.k = S.k || 0;const n = s.n, a = P[0], q = (S.Q || [])[0];while (a && q && S.k < n && S.t >= S.k / n * s.d) {sp(s.fx, a.clone().lerp(q, (S.k + 1) / n), s.s);S.k++}if (!a || !q || S.k >= n) S.done = true;break}
   default: {   // moving effects: arc, rain, orbit, rise, spiral, scribble, trail - each an attached instance with its own path
    S.movers = S.movers || [];S.k = S.k || 0;const n = s.m === 'trail' ? 1 : s.n || 1, stag = s.every || (s.m === 'rain' || s.m === 'rise' ? s.d / n : 0);
    while (S.k < n && S.t >= S.k * stag) {for (const p of (s.m === 'trail' ? [P[0]] : P)) S.movers.push({key: 'rc' + (rk++), p0: p.clone(), q: S.Q && S.Q[S.k % S.Q.length], t: 0, i: S.k,
      off: V3((Math.random() * 2 - 1) * (s.r || 0), 0, (Math.random() * 2 - 1) * (s.r || 0) * .4), ph: Math.random() * 6.28, life: s.m === 'rain' ? .55 + Math.random() * .25 : s.m === 'rise' ? Math.max(.3, s.d * .6) : s.m === 'arc' ? s.d : s.d});S.k++}
    for (let i = S.movers.length - 1; i >= 0; i--) {const M = S.movers[i];M.t += dt;const v = Math.min(1, M.t / M.life);let x;
     if (s.m === 'arc') {const q = M.q || M.p0;x = M.p0.clone().lerp(q, v);x.y += Math.sin(v * Math.PI) * (s.h || 0)}
     else if (s.m === 'rain') x = V3(M.p0.x + M.off.x, M.p0.y + (s.h || 10) * (1 - v), M.p0.z + M.off.z);
     else if (s.m === 'rise') x = V3(M.p0.x + M.off.x, (flat(s.at) ? .1 : M.p0.y) + (s.h || 3) * v, M.p0.z + M.off.z);
     else if (s.m === 'spiral') {const a = M.ph + v * 9;x = V3(M.p0.x + Math.cos(a) * s.r, M.p0.y + (s.h || 2) * v, M.p0.z + Math.sin(a) * s.r * .6)}
     else if (s.m === 'orbit') {const a = M.ph + M.i / n * 6.28 + M.t * 5.2;x = circ(M.p0, (s.r || 1) * (s.shrink ? 1 - v * .9 : 1), a, s.at);if (!flat(s.at)) x.z -= 1}
     else if (s.m === 'scribble') {M.d = M.d || V3();if (!M.n || M.t > M.n) {M.n = M.t + .12;M.d.set((Math.random() * 2 - 1) * (s.r || 2), (Math.random() * 2 - 1) * (s.r || 2), 0)}M.c = (M.c || M.p0.clone()).lerp(M.p0.clone().add(M.d), Math.min(1, dt * 14));x = M.c}
     else if (s.m === 'trail') x = R.A(s.at)[0];
     else throw new Error('fx recipe: unknown motion ' + s.m);
     this_attach(M.key, s.fx, x, s.s);if (M.t >= M.life) S.movers.splice(i, 1)}
    if (S.k >= n && !S.movers.length) S.done = true}}}
 function this_attach(key, id, x, s) {let a = attached.get(key);if (!a) {const I = inst(id, x.x, x.y, x.z, {scale: s || 1, loop: true});if (!I) return;a = {I, f: frame};attached.set(key, a)}a.f = frame;a.I.x = x.x;a.I.y = x.y;a.I.z = x.z}
 function tickRuns(dt) {for (let i = runs.length - 1; i >= 0; i--) if (!stepRun(runs[i], dt)) runs.splice(i, 1)}

 return {ready, get doc() {return doc}, get live() {return live}, recipe, get runs() {return runs.length},
  spawn(id, x, y, z, o) {return inst(id, x, y, z, o)},
  // an effect that lives while a game object does (a projectile, a zone): call every frame with the same key
  attach(key, id, x, y, z, o = {}) {let a = attached.get(key);if (!a || a.I.id !== id) {if (a) a.I.alive = false;const I = inst(id, x, y, z, {...o, loop: true});if (!I) return null;a = {I, f: frame};attached.set(key, a)}
   a.f = frame;a.I.x = x;a.I.y = y;a.I.z = z;if (o.scale) a.I.s = o.scale;return a.I},
  get parts() {if (!K) return parts;const out = [];   // kernel mode: read back as objects for the polish tools (not per frame)
   for (let i = 0; i < count; i++) {const q = i * LAYOUT.PF;out.push({I: slotI.get(K.PI[i * LAYOUT.PIF + 1]), L: layerList[K.PI[i * LAYOUT.PIF]], a: K.P[q], life: K.P[q + 1], x: K.P[q + 2], y: K.P[q + 3], z: K.P[q + 4], vx: K.P[q + 5], vy: K.P[q + 6], vz: K.P[q + 7], sz: K.P[q + 12], sy: K.P[q + 13]})}return out},
  get kernel() {return K ? K.kind : null},
  timeScale: 1,   // evidence tools freeze time (0) and step it by hand, so a slow headless frame rate cannot change what is shot
  beam: makeBeam, update(dt) {dt *= this.timeScale;tickRuns(dt);update(dt);tickBeams(dt)}, step(dt) {tickRuns(dt);update(dt);tickBeams(dt)}, map(k) {return doc && doc.map[k]}};
}
