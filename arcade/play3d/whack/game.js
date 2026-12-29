// Whack a mole. Up to four times a round a golden mole comes up: 50 points, and it is gone sooner. START, then tap the moles as they pop up out of the Tripo cabinet's six holes. They come faster as the clock runs down.
import {T, model, stage, button, beep, jingle, say, best, ready, loop, loader, clip, padKeys, padLeave} from '../common.js'; import {intro} from '../../../gameui/intro.js'; import {roundEnd} from '../../../gameui/roundend.js';
import {inHall} from '../arcadehall.js';
const {r, scene, cam} = stage({fov: 40}); r.localClippingEnabled = true;
const H = 1.6;
padLeave(() => state === 'play');   // B asks twice while the 40 seconds run
padKeys({stick: false, buttons: {4: ['KeyQ'], 3: ['KeyW'], 5: ['KeyE'], 2: ['KeyA'], 0: ['KeyS'], 6: ['KeyD']}});   // a gamepad's six holes: LB Y RB / X A LT, like Q W E / A S D (B leaves)
const [cab, mole] = await Promise.all([model('whack-cabinet', H, {h: true}), model('mole', 0.36, {h: true})]);
scene.add(cab); cab.updateMatrixWorld(true);
cab.traverse((n) => { if (n.isMesh) { n.receiveShadow = true; n.material.side = T.DoubleSide; } });
const ray = new T.Raycaster();
const holes = [];
for (const [row, z] of [[0, -0.064], [1, 0.32]]) for (const [col, x] of [[0, -0.338], [1, 0], [2, 0.338]]) {
  ray.set(new T.Vector3(x + 0.135, 2.5, z), new T.Vector3(0, -1, 0));
  const top = ray.intersectObject(cab, true)[0]?.point.y ?? H * 0.52;
  const o = mole.clone(true), plane = new T.Plane(new T.Vector3(0, 1, 0), -(top - 0.004));
  o.traverse((n) => { if (n.isMesh) { n.material = n.material.clone(); n.material.clippingPlanes = [plane]; n.castShadow = true; } });
  o.visible = false; scene.add(o); o.traverse((n) => { if (!n.isMesh) return; const m = n.material.clone(); m.clippingPlanes = [plane]; m.metalness = 0.35; m.metalnessMap = m.roughnessMap = m.emissiveMap = null; m.roughness = 0.3; m.envMapIntensity = 0.9; m.emissive?.set(0xff9c00); m.emissiveIntensity = 0.16; m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { float l = dot(diffuseColor.rgb, vec3(.3, .6, .1)); diffuseColor.rgb = vec3(1., .5, .012) * (.22 + 1.1 * l); }'); }; m.customProgramCacheKey = () => 'gold-mole'; n.userData.skin = [n.material, m]; });
  holes.push({x, z, top, o, k: 0, up: false, t: 0, hit: 0, key: [['KeyQ', 'KeyW', 'KeyE'], ['KeyA', 'KeyS', 'KeyD']][row][col]});
}
// stars that fly out of a bonk
const stars = [], sc = document.createElement('canvas'); sc.width = sc.height = 64;
{ const g = sc.getContext('2d'); g.translate(32, 32); g.fillStyle = '#ffe14d'; g.shadowColor = '#ff9a00'; g.shadowBlur = 10; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, R = i % 2 ? 11 : 26; g.lineTo(Math.cos(a) * R, Math.sin(a) * R); } g.fill(); }
const starMat = new T.SpriteMaterial({map: new T.CanvasTexture(sc), depthTest: false});
// the golden mole: due about every nine seconds, 0.8 s or longer; glints fly off it as long as it is up
const GOLD = 50, gc = document.createElement('canvas'), goldUp = clip('arcade/sfx/gold-1.mp3'), goldHit = clip('arcade/sfx/gold-3.mp3'); gc.width = gc.height = 64; { const g = gc.getContext('2d'); g.translate(32, 32); g.fillStyle = '#fffbe0'; g.shadowColor = '#ffe45c'; g.shadowBlur = 12; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, R = i % 2 ? 5 : 29; g.lineTo(Math.cos(a) * R, Math.sin(a) * R); } g.fill(); g.fill(); }
const glint = new T.SpriteMaterial({map: new T.CanvasTexture(gc), depthTest: false}); let due = [], glintT = 0;
const halo = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,220,90,.75)'); q.addColorStop(0.45, 'rgba(255,180,20,.35)'); q.addColorStop(1, 'rgba(255,170,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); const s = new T.Sprite(new T.SpriteMaterial({map: new T.CanvasTexture(c), depthWrite: false, blending: T.AdditiveBlending})); s.visible = false; s.renderOrder = -1; scene.add(s); return s; })();   // the light round it
const skin = (h, on) => { h.gold = on; h.o.traverse((n) => { if (n.userData.skin) n.material = n.userData.skin[+on]; }); };
const fly = (mat, h, n, size, v) => { for (let i = 0; i < n; i++) { const s = new T.Sprite(mat); s.scale.setScalar(size); s.position.set(h.x + (Math.random() - 0.5) * 0.3, h.top + 0.06 + Math.random() * 0.34, h.z + 0.14); s.renderOrder = 9; scene.add(s); stars.push({s, t: 0, size, v: new T.Vector3((Math.random() - 0.5) * v, v * (0.3 + Math.random() * 0.6), 0)}); } };
let state = 'idle', time = 40, score = 0, combo = 0, next = 0, shake = 0;
const $ = (s) => document.querySelector(s);
let againT = 0; const hint = intro(scene, {name: 'WHACK A MOLE', line: 'TAP THE MOLES!', best: best('whack', 0), to: '../../../whomp/index.html', toName: 'WHOMP HOLLOW\n1-4 PLAYERS OR CAMERA', board: {wood: true}}), tA = new T.Vector3(0, H, -0.2), tB = new T.Vector3(0, H * 0.5, 0.55), tC = new T.Vector3();
const start = () => { if (state === 'play') return; clearTimeout(againT); RE.close(); hint.done(); due = [33, 24, 15, 7].map((t) => t + Math.random() * 3 - 1.5); for (const h of holes) { h.up = false; h.hit = 0; skin(h, false); } state = 'play'; document.body.classList.add('live'); time = 40; score = 0; combo = 0; next = 0.4; $('#score').textContent = '0'; go.hidden = true; say('BONK THEM!', 1200); jingle(); }, go = button('#go', start, 'Space');
// the very first tap starts the round and is the first hit: the mole of the hole you tapped is up at once
function first(h) { start(); if (h) { h.up = true; h.k = 1; h.t = 1; bonk(h); } }
function bonk(h) {
  if (state !== 'play') return;
  if (h && h.up && h.k > 0.25 && !h.hit) {
    h.hit = 0.001; h.up = false; combo++; score += h.gold ? GOLD : combo >= 10 ? 30 : combo >= 5 ? 20 : 10; $('#score').textContent = score; shake = 0.05;
    beep(520, 0.09, 'square', 0.07, 0, -260); beep(160, 0.16, 'triangle', 0.09);
    if (h.gold) { goldHit(0.8); jingle(); say('GOLDEN MOLE! +' + GOLD, 900); fly(glint, h, 9, 0.17, 2); fly(starMat, h, 6, 0.15, 2.2); } else if (combo === 5 || combo === 10) say(combo === 5 ? 'x2!' : 'x3!', 900);
    for (let i = 0; i < 5; i++) { const s = new T.Sprite(starMat); s.scale.setScalar(0.11); s.position.set(h.x, h.top + 0.3, h.z + 0.1); s.renderOrder = 9; scene.add(s); stars.push({s, t: 0, v: new T.Vector3((Math.random() - 0.5) * 1.6, 0.6 + Math.random(), (Math.random() - 0.3))}); }
  } else { combo = 0; beep(110, 0.1, 'sawtooth', 0.03); }
}
addEventListener('pointerdown', (e) => {
  if (e.target.id !== 'c') return;
  // the hole nearest the finger on the screen, if it is near at all
  let bestH = null, bd = Math.min(innerWidth, innerHeight) * 0.14;
  const v = new T.Vector3();
  for (const h of holes) { v.set(h.x, h.top + 0.15, h.z).project(cam); const d = Math.hypot((v.x + 1) / 2 * innerWidth - e.clientX, (1 - v.y) / 2 * innerHeight - e.clientY); if (d < bd) { bd = d; bestH = h; } }
  state === 'idle' ? first(bestH) : bonk(bestH);
});
addEventListener('keydown', (e) => { if (e.repeat) return; const h = holes.find((h) => h.key === e.code); if (h) state === 'idle' ? first(h) : bonk(h); });
const HALL = await inHall(scene, cab, {r, cam});
if (HALL) { const l = new T.PointLight(0xffe0b8, 14, 5, 1.6); l.position.set(0, 2.5, 1.5); scene.add(l); HALL.dim(1.7); }   // more light on the player's own machine, and the hall round it up a little
loop((dt, now) => { dt = Math.max(0, dt);   // the first frame can be dated before the loading work: never step back in time
  HALL?.tick(now);
  if (state === 'play') {
    time -= dt; next -= dt;
    const hard = 1 - time / 40;
    if (next <= 0) { const free = holes.filter((h) => !h.up && h.k < 0.02 && !h.hit); if (free.length) { const h = free[Math.floor(Math.random() * free.length)]; h.up = true; h.t = 1.25 - 0.65 * hard; const g = due.length > 0 && time <= due[0]; if (g) { due.shift(); h.t = Math.max(0.8, h.t * 0.8); goldUp(0.7); beep(1568, 0.3, 'triangle', 0.05, 0.05, 500); } if (g !== !!h.gold) skin(h, g); beep(330, 0.08, 'sine', 0.03, 0, 220); } next = (0.85 - 0.5 * hard) * (0.6 + Math.random() * 0.8); }
    for (const h of holes) if (h.up && (h.t -= dt) <= 0) { h.up = false; if (!h.gold) combo = 0; }
    if ((glintT -= dt) <= 0) { glintT = 0.07; for (const h of holes) if (h.gold && h.up) fly(glint, h, 1, 0.2, 0.35); }
    if (time <= 0) { time = 0; state = 'over'; holes.forEach((h) => { h.up = false; }); const was = best('whack', 0), b = best('whack', score); say(score > was ? 'NEW BEST: ' + score : 'TIME! ' + score + '  (best ' + b + ')', 0); RE.open(score, b, score > was); jingle(); againT = setTimeout(() => { go.hidden = false; }, 1200); }
  }
  $('#time').textContent = Math.ceil(time);
  const dn = Math.floor(now / 1.9), dc = (now / 1.9) % 1, dh = holes[[4, 1, 3, 5][dn % 4]]; if (state === 'idle') { for (const h of holes) if (h !== dh) h.up = false; if (dc < 0.5) dh.up = true; else if (dh.up) { dh.up = false; dh.hit = 0.001; } }   // the title: one mole after another comes up and a finger taps it
  for (const h of holes) {
    if (h.hit) { h.hit += dt; h.k = Math.max(0, h.k - dt * 3.2); if (h.hit > 0.55 && h.k <= 0) h.hit = 0; }
    else h.k += ((h.up ? 1 : 0) - h.k) * Math.min(1, dt * (h.up ? 16 : 11));
    h.o.visible = h.k > 0.01;
    const squash = h.hit ? Math.sin(Math.min(1, h.hit * 5) * Math.PI) * 0.35 : 0, pop = h.up ? Math.sin(Math.min(1, h.k) * Math.PI) * 0.12 : 0;
    h.o.scale.set(1 + squash - pop * 0.5, 1 - squash + pop, 1 + squash - pop * 0.5);
    h.o.position.set(h.x, h.top - 0.41 + h.k * 0.36, h.z);
  }
  for (let i = stars.length - 1; i >= 0; i--) { const p = stars[i]; p.t += dt; p.v.y -= (p.s.material === glint ? 0.6 : 4) * dt; p.s.position.addScaledVector(p.v, dt); p.s.scale.setScalar((p.size || 0.11) * (1 - p.t / 0.6)); if (p.t > 0.6) { scene.remove(p.s); stars.splice(i, 1); } }
  { const h = holes.find((h) => h.gold && h.k > 0.05); halo.visible = !!h; if (h) { halo.position.set(h.x, h.top + 0.16, h.z - 0.1); halo.scale.setScalar(0.72 * h.k * (1 + 0.1 * Math.sin(now * 12))); } }
  shake *= Math.exp(-dt * 12);
  const up = Math.max(0, Math.min(1, (1.3 - cam.aspect) / 0.8)), D = 1.75 + 1.35 * up;
  cam.position.set((Math.random() - 0.5) * shake, 1.95 + 0.55 * up + (Math.random() - 0.5) * shake, 0.3 + D);
  cam.lookAt(0, 0.95, 0.05);
  if (hint.frame(cam, tA, tB, now * 1000)) hint.hand(cam, tC.set(dh.x, dh.top + (dc < 0.5 ? 0.24 : 0.1), dh.z), dc < 0.5 ? 34 * (1 - Math.max(0, (dc - 0.4) / 0.1)) : 0, dc >= 0.5 && dc < 0.7 ? 1 : 0, dc < 0.2 ? dc / 0.2 : dc > 0.75 ? Math.max(0, 1 - (dc - 0.75) / 0.12) : 1);
  RE.tick(now * 1000); r.render(scene, cam);
});
const RE = roundEnd(scene, loader, {r, cam, go, base: '../../../', color: '#3f9e3a', ball: () => { const o = new T.Group(), m = mole.clone(true); m.position.y = -0.18; o.add(m); o.scale.setScalar(0.72); return o; }, stars: [250, 600], to: '../../../whomp/index.html', toName: 'WHOMP HOLLOW\n1-4 PLAYERS OR CAMERA', wide: 0.76, free: () => state !== 'play', tone: (f) => beep(f, 0.25, 'triangle', 0.09)});
// ?test=1: for the graders, a whole round by hand. up: the holes (0 to 5) with a mole to hit
if (/[?&]test=1/.test(globalThis.location?.search || '')) window.__cam = {state: () => ({phase: state === 'idle' ? 'title' : state, score, time: Math.ceil(time), left: null, up: holes.flatMap((h, i) => (state === 'play' && h.up && h.k > 0.25 && !h.hit ? [i] : [])), gold: holes.findIndex((h) => state === 'play' && h.gold && h.up)}), start, whack: (i) => bonk(holes[i])};
window.__game = {holes, bonk, at(i) { const h = holes[i], v = new T.Vector3(h.x, h.top + 0.15, h.z).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, get state() { return state; }, get score() { return score; }};
ready();
