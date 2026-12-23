// Tide Pals: the game. Rules in core.js; this file is the view: the tide pool, the friends, swipes, splashes, sounds, the collection.
import * as T from 'three';
import { makeAnimal, NAMES } from './animals.js';
import { Sound } from '../../audio/sound.js';
import { buildPool, CELL, N, WATER_Y, paint, setFace } from './pool.js';
const C = window.TideCore, $ = (i) => document.getElementById(i), q = new URLSearchParams(location.search);
const store = { get: (k, d) => { try { const v = localStorage.getItem('tidepals-' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('tidepals-' + k, JSON.stringify(v)); } catch (e) {} } };
let met = store.get('met', []), best = store.get('best', 0); const seen = new Set(met);
const ren = new T.WebGLRenderer({ canvas: $('c'), antialias: true }); ren.setPixelRatio(Math.min(2, devicePixelRatio)); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; ren.outputColorSpace = T.SRGBColorSpace; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1.05;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(44, 1, .1, 200);
if (q.has('face')) setFace(+q.get('face'));
const W = await buildPool(scene, cam);
// ---- camera: the pool across the full width, in the middle third when upright; the full height when sideways ----
function fit() { const w = innerWidth, h = innerHeight, a = w / h, wide = a > 1.1; ren.setSize(w, h, false); cam.aspect = a; cam.fov = wide ? 34 : 46; cam.updateProjectionMatrix(); W.fitCard();
  const th = Math.tan(cam.fov * Math.PI / 360), elev = (wide ? 52 : 50) * Math.PI / 180, dist = wide ? 2.98 / th : Math.max(3.35 / (th * a), 3.4 / th) * 1.0, tgt = new T.Vector3(wide ? 0 : 0, wide ? .75 : .3, wide ? .6 : -2.0); try { placeSign(wide); } catch (e) { /* the sign is not built yet on the first call */ }
  cam.position.set(0, tgt.y + Math.sin(elev) * dist, tgt.z + Math.cos(elev) * dist); cam.lookAt(tgt); }
addEventListener('resize', fit); fit();
// ---- sign above the pool: name, score, the next friend as a dark silhouette on a light ground ----
const signCv = document.createElement('canvas'); signCv.width = 1024; signCv.height = 256; const signTex = new T.CanvasTexture(signCv); signTex.colorSpace = T.SRGBColorSpace;
const sign = new T.Group(), board = new T.Mesh(new T.BoxGeometry(6.6, 1.7, .22), new T.MeshStandardMaterial({ color: 0xa8673a, roughness: .7 })); board.castShadow = true; sign.add(board);
const face = new T.Mesh(new T.PlaneGeometry(6.4, 1.55), new T.MeshBasicMaterial({ map: signTex })); face.position.z = .125; sign.add(face);
for (const sx of [-1, 1]) { const post = new T.Mesh(new T.BoxGeometry(.28, 2.2, .28), new T.MeshStandardMaterial({ color: 0x7e4a24 })); post.position.set(sx * 3, -.9, -.05); post.castShadow = true; sign.add(post); }
scene.add(sign); const posts = sign.children.filter(o => o.geometry && o.geometry.parameters && o.geometry.parameters.height === 2.2);
function placeSign(wide) { if (wide) { if (sign.parent !== cam) cam.add(sign); const d = 4, th2 = Math.tan(cam.fov * Math.PI / 360), hw = d * th2 * cam.aspect, hh = d * th2, sc = hw * 2 * .35 / 6.6; sign.scale.setScalar(sc); sign.rotation.set(0, 0, 0); sign.position.set(-hw + 6.6 * sc / 2 + hw * .04, hh - 1.7 * sc / 2 - hh * .07, -d); posts.forEach(o => { o.visible = false; }); }
  else { if (sign.parent !== scene) scene.add(sign); sign.scale.setScalar(.8); sign.position.set(0, 3.0, -SIZE_Z()); sign.rotation.set(-.2, 0, 0); posts.forEach(o => { o.visible = true; }); } } placeSign(innerWidth / innerHeight > 1.1);
function SIZE_Z() { return CELL * N / 2 + 1.5; }
let nextSil = null;
function nextFriend() { let m = 0; for (const l of seen) m = Math.max(m, l); return Math.min(11, m + 1); }
function drawSign() { const c = signCv.getContext('2d'); c.fillStyle = '#c98a52'; c.fillRect(0, 0, 1024, 256); for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? 'rgba(110,60,25,.3)' : 'rgba(255,220,160,.2)'; c.fillRect(0, i * 52, 1024, 3); } c.strokeStyle = '#5e3318'; c.lineWidth = 10; c.strokeRect(8, 8, 1008, 240);
  c.textBaseline = 'middle'; c.font = '700 62px "Chakra Petch",sans-serif'; c.fillStyle = '#3a1c08'; c.fillText('TIDE PALS', 44, 66); c.fillStyle = '#ffe9b0'; c.fillText('TIDE PALS', 40, 62); c.font = '700 132px "Chakra Petch",sans-serif'; c.fillStyle = '#3a1c08'; c.fillText(String(game ? game.score : 0), 46, 178); c.fillStyle = '#ffd23a'; c.fillText(String(game ? game.score : 0), 42, 174);
  c.fillStyle = '#fff3cc'; c.fillRect(660, 26, 330, 204); c.strokeStyle = '#5e3318'; c.lineWidth = 6; c.strokeRect(660, 26, 330, 204); c.fillStyle = '#5e3318'; c.font = '700 37px "Chakra Petch",sans-serif'; c.fillText('NEXT FRIEND', 674, 52); signTex.needsUpdate = true;
  if (nextSil) sign.remove(nextSil); const lv = nextFriend(); if (seen.has(11) && lv === 11) { nextSil = null; return; }
  nextSil = makeAnimal(lv); const eyeMeshes = new Set(); for (const e of nextSil.userData.eyes) e.traverse(o => eyeMeshes.add(o)); nextSil.traverse(o => { if (o.isMesh && !eyeMeshes.has(o)) { o.material = SIL; o.castShadow = false; } }); nextSil.userData.blink = 1 + Math.random() * 2; nextSil.rotation.set(-.3, .3, 0); nextSil.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(nextSil), sz = bb.getSize(new T.Vector3()), s = Math.min(1.75 / sz.x, .85 / sz.y), ctr = bb.getCenter(new T.Vector3()); nextSil.scale.setScalar(s); nextSil.position.set(1.95 - ctr.x * s, -.12 - ctr.y * s - 0, .3); sign.add(nextSil); }
const SIL = new T.MeshBasicMaterial({ color: 0x1b2f6a });
// ---- sound: one note per animal (a pentatonic ladder), a splash for a merge, a whoosh for a swipe ----
// sound: the recorded Tide Pals pack (audio/tidepals): one voice per animal ('merge1'..'merge11'), 'splash', 'swipe', 'friend', 'full', 'again', and the calm 'beach' loop.
// Nothing plays before the first touch (audio/sound.js unlocks itself then); M or the plank mutes everything.
let muted = false, sfx = null, beachOn = false; try { muted = Sound.muted(); } catch (e) { /* no sound is better than no game */ }
const safe = (f) => { try { if (sfx) f(); } catch (e) {} };
const sound = { say(level) { safe(() => sfx.play('merge' + level)); }, splash() { safe(() => sfx.play('splash')); }, swipe() { safe(() => sfx.play('swipe')); }, full() { safe(() => sfx.play('full')); }, meet() { safe(() => sfx.play('friend')); }, again() { safe(() => sfx.play('again')); },
  start() { try { if (!sfx) sfx = new Sound(new URL('../../audio/tidepals/', import.meta.url)); /* the 47 sound files are fetched only now, at the first touch */ sfx.unlock(); if (!beachOn) { beachOn = true; sfx.loop('beach', 'beach'); } } catch (e) {} } };
const AC = () => sound.start();
// ---- the friends on the tray ----
const cellX = (c) => (c - 1.5) * CELL, cellZ = (r) => (r - 1.5) * CELL; const tiles = []; let game = null, busy = 0, lookDir = [0, 0], hintOn = true, wave = null;
function spawnFriend(level, r, c, pop = true) { const an = makeAnimal(level); an.rotation.order = 'YXZ'; const k = { an, level, r, c, x: cellX(c), z: cellZ(r), tx: cellX(c), tz: cellZ(r), y: 0, jump: 0, pop: pop ? 0 : 1, yaw: ((r + c) % 2 ? -1 : 1) * (level === 9 || level === 10 ? .95 : .5), blink: 1 + Math.random() * 3, ring: new T.Mesh(new T.RingGeometry(.45, .55, 28), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .5, depthWrite: false, side: T.DoubleSide })) };
  k.ring.rotation.x = -Math.PI / 2; k.ring.position.y = WATER_Y + .02; W.group.add(k.ring); an.position.set(k.x, WATER_Y - .18, k.z); scene.add(an); tiles.push(k); return k; }
function dropFriend(k) { scene.remove(k.an); W.group.remove(k.ring); const i = tiles.indexOf(k); if (i >= 0) tiles.splice(i, 1); }
function meet(level) { if (seen.has(level)) return; seen.add(level); met = [...seen]; store.set('met', met); if (level >= 3 || level === 11) banner('NEW FRIEND: ' + NAMES[level - 1] + '!', 1500); sound.meet(); drawSign(); }
function banner(text, ms) { const b = $('banner'); b.textContent = text; b.classList.add('on'); setTimeout(() => b.classList.remove('on'), ms); }
// ---- splashes: little blocks of water thrown up ----
const glows = [], GLG = new T.CircleGeometry(1, 28);
function glow(x, z, c) { const m = new T.Mesh(GLG, new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .8, blending: T.AdditiveBlending, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, WATER_Y + .07, z); m.scale.setScalar(.3); scene.add(m); glows.push({ m, t: 0 }); }
const bub = [], BUBG = new T.SphereGeometry(1, 8, 6), BUBM = new T.MeshBasicMaterial({ color: 0xe8fbff, transparent: true, opacity: .7 }); const sp = []; const SPM = [new T.MeshStandardMaterial({ color: 0xbfeaff, roughness: .2, emissive: 0x3aa0e0, emissiveIntensity: .3 }), new T.MeshStandardMaterial({ color: 0xffffff, roughness: .3, emissive: 0xffffff, emissiveIntensity: .35 })]; const SPG = new T.BoxGeometry(1, 1, 1);
function splash(x, z, n = 18, power = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (.7 + Math.random()) * power, m = new T.Mesh(SPG, SPM[i % 2]), s = .06 + Math.random() * .07; m.scale.setScalar(s); m.position.set(x, WATER_Y, z); scene.add(m); sp.push({ m, vx: Math.cos(a) * v, vz: Math.sin(a) * v * .8, vy: 2.2 + Math.random() * 2.4 * power, life: 0 }); } }
// ---- one move: animate slides, then the merges (jump together, splash, the new friend pops up) ----
function play(dir) {
  if (busy || game.over) return; const r = C.move(game, dir); if (!r.moved) return; busy = 1; hideHint(); lookDir = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir]; sound.swipe(); startWave(dir);
  const byCell = new Map(tiles.map(k => [k.r + ',' + k.c, k])), taken = new Set(); const moved = [];
  for (const s of r.slides) { const k = byCell.get(s.from[0] + ',' + s.from[1]); if (!k) continue; taken.add(k); k.r = s.to[0]; k.c = s.to[1]; k.tx = cellX(k.c); k.tz = cellZ(k.r); moved.push(k); }
  // pair them: the two tiles that end on the merge cell
  const pairs = r.merges.map(m => moved.filter(k => k.r === m.to[0] && k.c === m.to[1] && k.level === m.level - 1));
  pairs.forEach(p => p.forEach(k => { k.jump = 1; k.fuse = true; }));
  const now0 = performance.now(); moved.forEach(k => { k.fx = k.x; k.fz = k.z; k.t0 = now0; k.dur = .12; });
  const speak = new Set(r.merges.map((m, k) => [m.level, k]).sort((x, y) => y[0] - x[0]).slice(0, 2).map(x => x[1]));
  const finishMerge = (p, i) => { const m = r.merges[i]; p.forEach(dropFriend); const nk = spawnFriend(m.level, m.to[0], m.to[1], true); nk.pop = 0; nk.hop = 1; splash(nk.x, nk.z, 14 + m.level * 2, 1 + m.level * .08); nk.ringKick = 1; glow(nk.x, nk.z, 0xfff0a0); if (i === 0 || speak.has(i)) sound.splash(); if (speak.has(i)) sound.say(m.level); meet(m.level); if (m.level === 11) banner('YOU MET THE WHALE!', 2200); W.crowd.forEach(c => c.userData.cheer = 1); };
  pairs.forEach((p, i) => setTimeout(() => finishMerge(p, i), 120 + 90 + i * 60));
  const total = 120 + 90 + Math.max(0, pairs.length - 1) * 60 + 160;
  setTimeout(() => { if (r.spawned) { const k = spawnFriend(r.spawned.level, r.spawned.r, r.spawned.c, true); k.pop = 0; meet(r.spawned.level); } drawSign(); if (game.score > best) { best = game.score; store.set('best', best); } if (game.over) endGame(); busy = 0; }, total);
}
function startWave(dir) { wave = { dir, t: 0 }; }
function endGame() { sound.full(); $('end').classList.add('on'); store.set('best', best); let top = null; for (const k of tiles) if (!top || k.level > top.level) top = k; if (top) { top.waving = true; } }
function hideHint() { if (hintOn) { hintOn = false; $('hint').style.opacity = 0; } }
function newGame() { for (const k of [...tiles]) dropFriend(k); $('end').classList.remove('on'); game = C.newGame((Date.now() & 0xffffff) || 7); game.rnd = game.rnd; for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (game.grid[r][c]) { spawnFriend(game.grid[r][c], r, c, true); meet(game.grid[r][c]); } busy = 0; drawSign(); }
$('again').onclick = () => { AC(); sound.again(); newGame(); }; const muteIcon = () => { $('mute').innerHTML = '<svg width="34" height="28" viewBox="0 0 17 14" shape-rendering="crispEdges"><g stroke="#3a1c08" stroke-width=".5" fill="#ffe9b0"><path d="M1 5h3l4-3.5v11L4 9H1z"/></g>' + (muted ? '<g stroke="#ff6a5a" stroke-width="1.4" stroke-linecap="round"><path d="M10.5 4.5l5 5M15.5 4.5l-5 5"/></g>' : '<g fill="none" stroke="#ffe9b0" stroke-width="1.2" stroke-linecap="round"><path d="M10.5 4.8q1.6 2.2 0 4.4"/><path d="M12.6 3q3 4 0 8"/></g>') + '</svg>'; $('mute').setAttribute('aria-label', muted ? 'sound off' : 'sound on'); }; $('mute').onclick = () => { muted = !muted; safe(() => Sound.setMuted(muted)); muteIcon(); AC(); }; muteIcon();
// ---- input: swipe or arrows ----
let sx = 0, sy = 0, sid = null; const cv = $('c');
cv.addEventListener('pointerdown', (e) => { AC(); sid = e.pointerId; sx = e.clientX; sy = e.clientY; }); cv.addEventListener('pointerup', (e) => { if (e.pointerId !== sid) return; sid = null; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) { if (hintOn) { const h = $('hscene'); h.classList.remove('shake'); void h.offsetWidth; h.classList.add('shake'); } return; } play(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); });
addEventListener('keydown', (e) => { const d = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down' }[e.code]; if (d) { AC(); play(d); e.preventDefault(); } else if (e.code === 'KeyM') $('mute').click(); });
// ---- the loop ----
let last = performance.now(), fpsN = 0, fpsT = 0, fps = 60; const timeNow = () => performance.now() / 1000;
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; fpsN++; fpsT += dt; if (fpsT > 1) { fps = Math.round(fpsN / fpsT); fpsN = 0; fpsT = 0; window.__tp.fps = fps; } const t = now / 1000;
  W.ripTex.offset.set(t * .02, t * .03); W.seaUpdate(t);   /* the sea bobs and its foam runs up the shore */
  for (const k of tiles) { if (k.t0 !== undefined) { const u = Math.min(1, (now - k.t0) / 1000 / k.dur), e = u * u * (3 - 2 * u); k.x = k.fx + (k.tx - k.fx) * e; k.z = k.fz + (k.tz - k.fz) * e; if (u >= 1) k.t0 = undefined; } else { k.x += (k.tx - k.x) * Math.min(1, dt * 14); k.z += (k.tz - k.z) * Math.min(1, dt * 14); } const jump = (k.jump && k.t0 !== undefined ? Math.sin(Math.min(1, (now - k.t0) / 1000 / k.dur) * Math.PI) * .3 : 0) + (k.hop ? Math.sin(Math.min(1, k.pop) * Math.PI) * .7 : 0); if (k.hop && k.pop >= 1) k.hop = 0;
    k.pop = Math.min(1, k.pop + dt * 3.4); const pop = k.pop < 1 ? (1 + Math.sin(k.pop * Math.PI) * .38) * Math.min(1, .2 + k.pop * 1.4) : 1; const bob = Math.sin(t * 1.8 + k.r * 1.7 + k.c) * .035;
    k.an.position.set(k.x, WATER_Y - .18 + jump + bob, k.z); k.an.scale.setScalar(pop); const wv = k.waving ? Math.sin(t * 6) * .3 : 0; k.an.rotation.set(-.36 - (k.waving ? .2 : 0), k.yaw + wv + lookDir[0] * .18, 0);
    k.blink -= dt; const closing = k.blink < 0 && k.blink > -.12; if (k.blink < -.12) k.blink = 2 + Math.random() * 3.5; for (const e of k.an.userData.eyes) { e.scale.y = closing ? .12 : 1; if (e.userData.pupil) { e.userData.pupil.position.x += (lookDir[0] * .06 - e.userData.pupil.position.x) * .2; e.userData.pupil.position.y += (-lookDir[1] * .05 - e.userData.pupil.position.y) * .2; } }
    k.ringT = (k.ringT || Math.random() * 3) + dt; const u = (k.ringT * .6) % 1, s = k.an.userData.height ? 1.2 + u * 1.6 : 1; const kick = k.ringKick ? (k.ringKick = Math.max(0, k.ringKick - dt * 1.4)) : 0; k.ring.position.set(k.x, WATER_Y + .02, k.z); k.ring.scale.setScalar((.5 + (k.level + 2) * .09) * (s + kick * 1.6)); k.ring.material.opacity = (1 - u) * .45 + kick * .4; }
  for (const k of tiles) if (k.level >= 9 && k.pop >= 1) { k.bub = (k.bub || 0) - dt; if (k.bub < 0) { k.bub = .5 + Math.random() * .5; const m = new T.Mesh(BUBG, BUBM); m.scale.setScalar(.05 + Math.random() * .06); m.position.set(k.x + (Math.random() - .5) * .8, WATER_Y + .35, k.z + (Math.random() - .5) * .6); scene.add(m); bub.push({ m, life: 0 }); } }
  for (let i = glows.length - 1; i >= 0; i--) { const q2 = glows[i]; q2.t += dt * 2.6; q2.m.scale.setScalar(.3 + q2.t * 1.5); q2.m.material.opacity = Math.max(0, .8 * (1 - q2.t)); if (q2.t >= 1) { scene.remove(q2.m); glows.splice(i, 1); } }
  for (let i = bub.length - 1; i >= 0; i--) { const b = bub[i]; b.life += dt; b.m.position.y += dt * .8; b.m.material.opacity = Math.max(0, .7 - b.life * .7); if (b.life > 1) { scene.remove(b.m); bub.splice(i, 1); } }
  for (let i = sp.length - 1; i >= 0; i--) { const p = sp[i]; p.life += dt; p.vy -= 9 * dt; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt; p.m.rotation.x += dt * 4; if (p.life > 1.1 || p.m.position.y < WATER_Y - .05) { scene.remove(p.m); sp.splice(i, 1); } }
  if (wave) { wave.t += dt * 2.4; if (wave.t > 1) { wave = null; W.rip.material.opacity = .55; } else W.rip.material.opacity = .55 + Math.sin(wave.t * Math.PI) * .4; }
  W.crowd.forEach((c, i) => { const ch = c.userData.cheer = Math.max(0, (c.userData.cheer || 0) - dt * .7); c.position.y = ch > 0 ? Math.abs(Math.sin(t * 9 + i)) * .22 * ch : Math.sin(t * 2 + i) * .02; const [bx, bz] = c.userData.base; c.rotation.x = (c.userData.kneel ? .55 : .3) + ch * .12; });
  if (nextSil) { nextSil.userData.blink -= dt; const cl = nextSil.userData.blink < 0 && nextSil.userData.blink > -.12; if (nextSil.userData.blink < -.12) nextSil.userData.blink = 2 + Math.random() * 3; for (const e of nextSil.userData.eyes) e.scale.y = cl ? .12 : 1; }
  ren.render(scene, cam); }
window.__tp = { corners() { cam.updateMatrixWorld(); const o = []; const h = CELL * N / 2; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const v = new T.Vector3(-h + i * CELL, WATER_Y, -h + j * CELL).project(cam); o.push([v.x, v.y]); } return o; }, show(grid) { for (const k of [...tiles]) dropFriend(k); game.grid = grid.map(r => r.slice()); for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (grid[r][c]) { const k = spawnFriend(grid[r][c], r, c, false); k.pop = 1; } }, banner, get game() { return game; }, play, newGame, fps, get tiles() { return tiles; }, C };
if (q.has('hide')) q.get('hide').split(',').forEach(n => scene.traverse(o => { if (o.name === n) o.visible = false; })); if (q.has('nosign')) sign.visible = false;
newGame(); requestAnimationFrame(frame);
