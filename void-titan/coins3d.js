// COINS, the view half (coins.js has the rules). Draws the coins the sim drops as ONE InstancedMesh (a draw call for all of them), steps
// the same fixed-step physics from the spawn numbers of the 'cs' events, and shows the pickups: the coin flies to its hero, a bright ding
// whose pitch climbs while pickups keep coming, a counter on the HUD that bumps, and a floating +N that adds up quick pickups into one number.
// Nothing here changes the fight: the sim decides what is picked up (event 'cp') and what is swept at the end (event 'cf').
import {COIN, stepCoin, surfaceOf} from './coins.js';

const FLY = .24, GOLD = [1, .78, .2], MAXLIVE = COIN.cap + 60;   // a coin in flight to its hero stays in the mesh for FLY s

// UC-SBF24 2a: on a phone (coarse pointer) at most PHONE_LIVE coins are DRAWN at once so the finale's fountain holds the frame rate. The sim still drops, picks up and banks every coin
// (it is authoritative); a coin not drawn is just not seen, and its value arrives in the pickup's +N and the counter, which therefore jump by more.
export const PHONE_LIVE = 110;
export function createCoins(THREE, scene, camera, {sfx, plats, coarse = false}) {
 // a coin: a disc with a raised rim and a sunken face, faces towards the camera when its spin is 0
 const R = COIN.R, prof = [[0, .035], [R * .76, .035], [R * .8, .062], [R, .062], [R, -.062], [R * .8, -.062], [R * .76, -.035], [0, -.035]].map(p => new THREE.Vector2(p[0], p[1]));
 const geo = new THREE.LatheGeometry(prof, 22); geo.rotateX(Math.PI / 2);
 const mat = new THREE.MeshStandardMaterial({color: 0xffc83d, metalness: .85, roughness: .3, emissive: 0xc27c00, emissiveIntensity: .6});
 const mesh = new THREE.InstancedMesh(geo, mat, MAXLIVE); mesh.count = 0; mesh.frustumCulled = false; mesh.name = 'coins';
 mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAXLIVE * 3), 3); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
 scene.add(mesh);

 let live = new Map(), land = surfaceOf([]), platKey = null, S = null, myIds = [], now = 0, combo = 0, comboT = 0, dingT = 0;
 const dummy = new THREE.Object3D(), col = new THREE.Color(), V = new THREE.Vector3(), plus = new Map(), pills = new Map();
 const stats = {spawned: 0, picked: 0, swept: 0, liveMax: 0, frameMs: 0};

 // ---- HUD: the counter and the floating +N (CSS: index.html, block "coins") ----
 const hud = () => document.getElementById('coinhud');
 function pill(h) {
  let p = pills.get(h.id);
  if (!p) {const box = hud(); if (!box) return null; const e = document.createElement('div'); e.className = 'cpill'; e.dataset.hero = h.id; e.innerHTML = '<i></i><b>0</b>'; box.appendChild(e); p = {e, n: e.querySelector('b'), v: 0}; pills.set(h.id, p)}
  return p}
 function bump(h, n) {const p = pill(h); if (!p) return; p.e.classList.remove('bump'); void p.e.offsetWidth; p.e.classList.add('bump')}
 function plusN(h, n) {
  let e = plus.get(h.id);
  if (!e) {e = {el: document.createElement('div'), n: 0, t: 0}; e.el.className = 'cplus'; document.body.appendChild(e.el); plus.set(h.id, e)}
  if (e.t <= 0) e.n = 0; e.n += n; e.t = .9; e.y = 0; e.el.textContent = '+' + e.n; e.el.style.display = 'block'}

 // ---- events ----
 function event(ev) {
  const k = ev[0];
  if (k === 'cs') {pend.push(ev); return}   // UC-SBF24: a big burst (the boss-kill shower and the finale waves) is spawned SPAWN_PER_FRAME coins a frame, see spawnPending()
  if (k === 'cs-now') {   // spawn: [ownerId, flat id,x,y,vx,vy,v ...]
   const f = ev[2];
   for (let i = 0; i < f.length; i += 6) {
    if (live.size >= (coarse ? PHONE_LIVE : MAXLIVE) - 1) break;   // UC-SBF24 2a
    const id = f[i]; live.set(id, {id, o: ev[1], x: f[i + 1], y: f[i + 2], vx: f[i + 3], vy: f[i + 4], v: f[i + 5], acc: 0, age: 0, rest: false, z: ((id * 7919) % 11 - 5) * .05, ph: (id * 2.399) % 6.283, sp: 6 + (id % 5) * 1.4, fly: -1, ding: false})}
   stats.spawned += f.length / 6}
  else if (k === 'cp') {   // pickup: [heroId, coin ids, value]
   const h = S && S.h.find(o => o.id === ev[1]);
   for (const id of ev[2]) {const c = live.get(id); if (c && c.fly < 0) {c.fly = 0; c.to = ev[1]; c.ding = false}}
   stats.picked += ev[2].length;
   if (!h) return;
   if (myIds.includes(h.id)) {
    bump(h, ev[3]); plusN(h, ev[3]);
    const nowT = performance.now() / 1000; if (nowT - comboT > .7) combo = 0; comboT = nowT;
    // a ding per coin picked (at most 3, 40 ms apart); each one a step higher while pickups keep coming
    for (let i = 0; i < Math.min(3, ev[2].length); i++) {const step = Math.min(14, combo++); setTimeout(() => sfx.play('coin', {rate: Math.pow(2, step / 12)}), i * 40)}}}
  else if (k === 'cf') {   // the fight ended: every coin flies to its owner (banked by the sim, not counted as picked up)
   const f = ev[1];
   for (let i = 0; i < f.length; i += 2) {const c = live.get(f[i]); if (c && c.fly < 0) {c.fly = 0; c.to = f[i + 1]; c.ding = true}}
   stats.swept += f.length / 2}}

 // UC-SBF24: pending spawns, at most SPAWN_PER_FRAME coins per frame across all bursts (the kill shower + first fountain wave take 3-4 frames; a hit's few coins go out at once)
 const SPAWN_PER_FRAME = 64, pend = [];
 function spawnPending() {
  let room = SPAWN_PER_FRAME;
  while (pend.length && room > 0) {
   const ev = pend[0], f = ev[2], n = f.length / 6;
   if (n <= room) {pend.shift(); room -= n; event(['cs-now', ev[1], f])}
   else {const take = room * 6; event(['cs-now', ev[1], f.slice(0, take)]); pend[0] = [ev[0], ev[1], f.slice(take)]; room = 0}}}
 // ---- per frame ----
 function frame(snap, dt, mine) {
  const t0 = performance.now();
  S = snap; myIds = mine; now += dt; spawnPending();
  if (!snap || snap.ph === 'select') {if (live.size) live.clear()}
  else {
   const list = snap.pl || plats[snap.b && snap.b.id] || [], key = snap.pl ? JSON.stringify(snap.pl) : snap.b && snap.b.id;
   if (key !== platKey) {platKey = key; land = surfaceOf(list)}}
  let n = 0;
  for (const c of live.values()) {
   if (c.fly >= 0) {
    c.fly += dt; const h = snap.h.find(o => o.id === c.to), u = Math.min(1, c.fly / FLY);
    if (u >= 1 || !h) {live.delete(c.id); continue}
    const e = u * u * (3 - 2 * u), tx = h.x, ty = h.y + 1.1;
    c.dx = c.x + (tx - c.x) * e; c.dy = c.y + (ty - c.y) * e; c.sc = 1 - .55 * e}
   else {
    stepCoin(c, dt, land);
    if (c.age >= COIN.life + .05) {live.delete(c.id); continue}
    c.dx = c.x; c.dy = c.y; c.sc = 1;
    if (c.age > COIN.life - COIN.blink && Math.floor(c.age * 9) % 2) c.sc = 0}   // the last 2 s: it blinks
   const spin = c.ph + now * (c.rest ? 2.2 : c.sp);
   dummy.position.set(c.dx, c.dy + (c.rest && c.fly < 0 ? Math.sin(now * 3 + c.ph) * .02 : 0), c.z);
   dummy.rotation.set(c.rest ? 0 : Math.sin(now * 5 + c.ph) * .35, spin, 0); dummy.scale.setScalar(c.sc); dummy.updateMatrix();
   mesh.setMatrixAt(n, dummy.matrix);
   // glint: the face catching the light as it turns towards the camera, each coin on its own beat
   const f = Math.abs(Math.cos(spin)), g = Math.pow(f, 40) * .9 + (c.fly >= 0 ? .6 : 0);
   mesh.instanceColor.setXYZ(n, GOLD[0] + g * .6, GOLD[1] + g * .6, GOLD[2] + g * .5);
   n++}
  mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
  stats.liveMax = Math.max(stats.liveMax, n);
  // counters follow the snapshot (the sim's own number); the +N floats above the hero and fades
  for (const h of snap ? snap.h : []) {
   if (!mine.includes(h.id)) continue;
   const p = pill(h); if (p && p.v !== (h.cn || 0)) {p.v = h.cn || 0; p.n.textContent = p.v}}
  for (const [id, e] of plus) {
   if (e.t <= 0) continue; e.t -= dt; e.y += dt * 1.1;
   const h = snap && snap.h.find(o => o.id === id);
   if (e.t <= 0 || !h) {e.t = 0; e.el.style.display = 'none'; continue}
   V.set(h.x, h.y + 4.3 + e.y, 0).project(camera);
   e.el.style.transform = `translate(-50%,-50%) translate(${(V.x + 1) / 2 * innerWidth}px,${(1 - V.y) / 2 * innerHeight}px)`; e.el.style.opacity = Math.min(1, e.t / .35)}
  const box = hud(); if (box) {const show = !!snap && snap.ph !== 'select' && mine.length > 0; if (box.hidden === show) box.hidden = !show; for (const [id, p] of pills) {const want = snap && snap.h.some(o => o.id === id) && mine.includes(id); if (p.e.hidden === want) p.e.hidden = !want}}
  stats.frameMs = performance.now() - t0}

 function clear() {pend.length = 0; live.clear(); mesh.count = 0; combo = 0; for (const e of plus.values()) {e.t = 0; e.el.style.display = 'none'}}
 return {event, frame, clear, mesh, stats, live: () => live.size};
}
