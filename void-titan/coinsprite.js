// COIN SPRITES (RJ 12-11 "make them 2D coins. Copies of ones that spin. Use like kind of retro. And they're supposed to be cool, right? Like
// bling bling bling"). A coin is a flat pixel-art sprite that always faces the camera and spins as a flip-book: the face narrows to its milled
// edge and opens again on the back, at a steady stepped frame rate like an old cartridge game. On top of the coins: hard pixel twinkles that
// hop around the pile, and a star pop when a coin is picked up and again when it reaches its hero.
// The pixels are drawn here on a canvas at start (no image files, our own design: a round coin with a raised rim, a diamond on the face and a
// ring on the back). All coins are ONE InstancedMesh (the spin frame is a per-coin attribute) and all twinkles a second one: two draw calls.
// No glow: unlit hard-edged pixels (alpha test, nearest filter); the stars only bloom while the game's bloom is up (a super), like the rest.
export const FRAMES = 12, CELL = 16, CR = 7;   // spin frames in the strip, texels per frame cell, coin half-size in texels
const SFR = 4, SCELL = 12;   // twinkle sizes (dot, small plus, star, big star) and their cell
const PAL = {o: '#3b1d00', d: '#a65800', e: '#cf7d06', m: '#eda61c', l: '#ffd447', h: '#fff2a8', w: '#ffffff'};
const FPS_AIR = 13, FPS_FLY = 22;   // flip-book frames a second: tumbling, flying to its hero (lying on the floor: restFrame)
const TW_PER = 1.05, TW_LIFE = .34, TW_SEQ = [0, 1, 2, 3, 2, 1, 0];   // a coin's twinkle: every ~1-1.9 s, 0.34 s long, dot > star > dot
const POP_LIFE = .3, POP_MAX = 160, TINT = 1.32;   // TINT lifts the palette back through the ACES tone curve so the gold reads as gold

// the coin strip: FRAMES cells of CELL x CELL, frame k is the coin turned k/FRAMES of a full turn (0 = face square to the camera)
export function coinStrip() {
 const cv = document.createElement('canvas'); cv.width = CELL * FRAMES; cv.height = CELL;
 const g = cv.getContext('2d');
 for (let k = 0; k < FRAMES; k++) {
  const cs = Math.cos(k / FRAMES * Math.PI * 2), face = cs >= 0, edge = Math.abs(cs) < .2, a = CR * Math.abs(cs), x0 = k * CELL;
  const inside = (x, y) => {
   if (x < 0 || y < 0 || x >= CELL || y >= CELL) return false;
   const dx = x + .5 - CELL / 2, dy = y + .5 - CELL / 2;
   if (edge) return Math.abs(dx) <= 1.5 && Math.abs(dy) <= CR - .5 - (Math.abs(dx) > 1 ? 1 : 0);
   return (dx / a) ** 2 + (dy / CR) ** 2 <= 1};
  for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
   if (!inside(x, y)) continue;
   const dx = x + .5 - CELL / 2, dy = y + .5 - CELL / 2;
   let c;
   if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) c = PAL.o;
   else if (edge) c = y % 2 ? (dx < 0 ? PAL.h : PAL.l) : (dx < 0 ? PAL.m : PAL.d);
   else {
    const nx = dx / a, ny = dy / CR, r = Math.hypot(nx, ny), lit = -(nx * .6 + ny * .8);
    const ux = nx * CR, uy = ny * CR;
    if (r > .76) c = lit > .3 ? PAL.h : lit > -.35 ? PAL.l : PAL.d;
    else if (r > .62) c = lit > .25 ? PAL.e : lit < -.25 ? PAL.l : PAL.m;
    else if (face && Math.abs(ux) + Math.abs(uy) <= 3.4) c = ux + uy < 0 ? PAL.h : PAL.e;
    else if (!face && Math.hypot(ux, uy) <= 1.2) c = PAL.h;
    else if (!face && Math.hypot(ux, uy) >= 2.3 && Math.hypot(ux, uy) <= 3.5) c = ux + uy < 0 ? PAL.h : PAL.e;
    else c = lit > .35 ? PAL.l : PAL.m;
    if (Math.abs(cs) > .8 && r < .9 && ((nx + ny > -1.05 && nx + ny < -.8) || (Math.abs(cs) > .95 && nx + ny > -.55 && nx + ny < -.42))) c = PAL.w}
   g.fillStyle = c; g.fillRect(x0 + x, y, 1, 1)}}
 return cv}

// the twinkle strip: SFR cells of SCELL x SCELL, a dot growing to a four-point star with gold tips (they still read on a white sky)
export function starStrip() {
 const cv = document.createElement('canvas'); cv.width = SCELL * SFR; cv.height = SCELL;
 const g = cv.getContext('2d'), C = 5;
 const arm = [[PAL.w, PAL.l], [PAL.w, PAL.w, PAL.l], [PAL.w, PAL.w, PAL.h, PAL.l], [PAL.w, PAL.w, PAL.w, PAL.h, PAL.l]];
 const dia = [[], [], [PAL.h], [PAL.h, PAL.l]];
 for (let k = 0; k < SFR; k++) {
  const x0 = k * SCELL, put = (x, y, c) => {g.fillStyle = c; g.fillRect(x0 + C + x, C + y, 1, 1)};
  put(0, 0, PAL.w);
  arm[k].forEach((c, i) => {const d = i + 1; put(d, 0, c); put(-d, 0, c); put(0, d, c); put(0, -d, c)});
  dia[k].forEach((c, i) => {const d = i + 1; put(d, d, c); put(-d, d, c); put(d, -d, c); put(-d, -d, c)})}
 return cv}

// an unlit pixel material that shows frame aFrame (a per-instance attribute) of a horizontal strip of `frames` cells
function stripMaterial(THREE, canvas, frames, key) {
 const tex = new THREE.CanvasTexture(canvas);
 tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace; else tex.encoding = THREE.sRGBEncoding;   // r128 games (Suds & Thunder) have no colorSpace
 const UVN = +THREE.REVISION < 151 ? 'vUv' : 'vMapUv';   // the map's uv varying was renamed in r151
 const mat = new THREE.MeshBasicMaterial({map: tex, alphaTest: .5, fog: false});
 mat.onBeforeCompile = sh => {
  const v0 = sh.vertexShader;
  sh.vertexShader = v0.replace('#include <common>', '#include <common>\nattribute float aFrame;')
   .replace('#include <uv_vertex>', `#include <uv_vertex>\n\t${UVN}.x = (${UVN}.x + aFrame) / ${frames}.0;`);
  if (sh.vertexShader.split('aFrame').length !== 3) throw new Error('coinsprite: the three.js basic shader no longer has <common>/<uv_vertex> to hook the frame into')};
 mat.customProgramCacheKey = () => key;
 return mat}

function stripMesh(THREE, mat, size, max, name) {
 const geo = new THREE.PlaneGeometry(size, size), fr = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
 fr.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aFrame', fr);
 const m = new THREE.InstancedMesh(geo, mat, max); m.count = 0; m.frustumCulled = false; m.name = name;
 m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
 m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
 return {m, fr}}

const hash = i => {let t = Math.imul(i ^ i >>> 16, 0x45d9f3b); t = Math.imul(t ^ t >>> 16, 0x45d9f3b); return (t ^ t >>> 16) >>> 0};

// coins-edge-on: a coin lying on the floor shows a whole face (front or back by id) and flips over once every REST_EVERY seconds, each coin on
// its own beat. Spinning without pause, a row of them was half edges and slivers at any moment and read as broken lettering.
export const REST_EVERY = 2.8, REST_SPIN_FPS = 16;
// coins-line-the-walkway: a coin that has lain t seconds is drawn smaller, so a wave's coins do not line the fight. Still collectable: the sim is untouched.
export const REST_SHRINK_AT = 1.5, REST_SHRINK_T = .35, REST_SMALL = .5;
export function restScale(t) {
 const u = Math.min(1, Math.max(0, (t - REST_SHRINK_AT) / REST_SHRINK_T));
 return 1 - (1 - REST_SMALL) * u * u * (3 - 2 * u)}

export function restFrame(now, id) {
 const base = id & 1 ? FRAMES / 2 : 0, t = ((now + id * .618 * REST_EVERY) % REST_EVERY + REST_EVERY) % REST_EVERY, n = Math.floor(t * REST_SPIN_FPS);
 return n < FRAMES ? {k: (base + n) % FRAMES, held: false} : {k: base, held: true}}

// R: the coin's physics radius; max: coins drawn at most; fly: seconds a picked-up coin takes to reach its hero
export function coinSprites(THREE, {R, max, fly}) {
 const T = R * 1.05 / CR, VR = CR * T, LIFT = VR - R;   // texel size in world units; about the size of the coin's physics, sitting on the floor
 const BACK = .75;   // clear-view: coins are drawn this far behind their lane, so a pile never covers the hero standing in it (the pickup still uses their x, y)
 const coin = stripMesh(THREE, stripMaterial(THREE, coinStrip(), FRAMES, 'coinstrip'), CELL * T, max, 'coins');
 const star = stripMesh(THREE, stripMaterial(THREE, starStrip(), SFR, 'coinstars'), SCELL * T, max + POP_MAX, 'coinstars');
 const q = new THREE.Quaternion(), RT = new THREE.Vector3(), UP = new THREE.Vector3(), FW = new THREE.Vector3(), M = new THREE.Matrix4(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), SC = new THREE.Vector3();
 const pops = [], stats = {twinkles: 0, pops: 0};
 let sn = 0;
 function starAt(x, y, z, ox, oy, k, b) {
  if (sn >= max + POP_MAX) return;
  P.set(x, y, z).addScaledVector(RT, ox).addScaledVector(UP, oy).addScaledVector(FW, .1);
  M.compose(P, q, ONE); star.m.setMatrixAt(sn, M); star.fr.setX(sn, k); star.m.instanceColor.setXYZ(sn, b, b, b); sn++}
 function pop(x, y, z, n, big) {
  for (let i = 0; i < n && pops.length < POP_MAX; i++) {const a = (i + .5) / n * 6.283 + .4; pops.push({x, y, z, a, age: 0, big}); stats.pops++}}

 // per frame, before the coins: the camera's facing, its right and up (the sprites and their twinkles lie in the screen's plane)
 function begin(camera) {
  camera.updateMatrixWorld(); camera.getWorldQuaternion(q);
  RT.setFromMatrixColumn(camera.matrixWorld, 0).normalize(); UP.setFromMatrixColumn(camera.matrixWorld, 1).normalize(); FW.setFromMatrixColumn(camera.matrixWorld, 2).normalize();
  sn = 0}

 // coin c (drawn at c.dx, c.dy, c.z, scale c.sc) into slot n
 function put(n, c, dt, now) {
  if (c.fa === undefined) c.fa = c.ph / 6.283 * FRAMES;
   if (c.rest && c.fly < 0) c.rt = (c.rt || 0) + dt;   // coins-line-the-walkway: time lying still
   const rs = restScale(c.rt || 0), sink = c.fly < 0 ? VR * (1 - rs) : 0;   // a shrunk coin still sits on its surface
  c.fa += dt * (c.fly >= 0 ? FPS_FLY : FPS_AIR + c.id % 4);
  const lying = c.rest && c.fly < 0 ? restFrame(now, c.id) : null;
  const k = lying ? lying.k : Math.floor(c.fa) % FRAMES, bob = c.rest && c.fly < 0 ? (Math.sin(now * 3 + c.ph) + 1) * .025 : 0;
  const z = c.z - BACK;
  P.set(c.dx, c.dy + LIFT + bob - sink, z); SC.setScalar(c.sc * rs); M.compose(P, q, SC);
  coin.m.setMatrixAt(n, M); coin.fr.setX(n, k);
  const g = ((k === 0 || k === FRAMES / 2) && !(lying && lying.held) ? .22 : 0) + (c.fly >= 0 ? .4 : 0);
  coin.m.instanceColor.setXYZ(n, TINT + g, TINT + g, TINT + g * .7);
  if (c.fly >= 0) {
   if (!c.popd) {c.popd = true; if (!c.ding) pop(c.dx, c.dy + LIFT, z, 3, false)}
   if (!c.arrd && c.fly + dt >= fly) {c.arrd = true; if (!c.ding) pop(c.dx, c.dy + LIFT, z, 1, true)}
   return}
  if (c.sc <= 0) return;
  // twinkle: on its own beat, 1 cycle in 4, at a new spot on the upper rim each time, so the sparkle hops round the pile
  const per = TW_PER + (c.id % 7) * .13, t = now + c.ph / 6.283 * per, cyc = Math.floor(t / per), u = (t - cyc * per) / TW_LIFE;
  if (u >= 1) return;
  const hs = hash(c.id * 131 + cyc);
  if (hs % 4 > 0) return;
  const ang = (.25 + (hs >>> 4) % 100 / 100 * .5) * Math.PI, rr = VR * rs * (.6 + (hs >>> 12) % 40 / 100);
  starAt(c.dx, c.dy + LIFT + bob - sink, z, Math.cos(ang) * rr, Math.sin(ang) * rr, TW_SEQ[Math.floor(u * TW_SEQ.length)], 1.5);
  stats.twinkles++}

 // after the coins: counts, uploads, and the pickup pops (they fly out in the screen's plane and shrink away)
 function end(n, dt) {
  coin.m.count = n; coin.m.instanceMatrix.needsUpdate = true; coin.m.instanceColor.needsUpdate = true; coin.fr.needsUpdate = true;
  for (let i = pops.length - 1; i >= 0; i--) {
   const p = pops[i]; p.age += dt;
   if (p.age >= POP_LIFE) {pops.splice(i, 1); continue}
   const u = p.age / POP_LIFE, d = (p.big ? .15 : .55) * (1 - (1 - u) ** 2);
   starAt(p.x, p.y, p.z, Math.cos(p.a) * d, Math.sin(p.a) * d, Math.min(SFR - 1, Math.floor((1 - u) * (p.big ? SFR + 1 : SFR - 1))), 1.6)}
  star.m.count = sn; star.m.instanceMatrix.needsUpdate = true; star.m.instanceColor.needsUpdate = true; star.fr.needsUpdate = true}

 return {mesh: coin.m, stars: star.m, begin, put, end, stats, T}}
