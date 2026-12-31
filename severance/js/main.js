// DON'T MOVE: the page. Renderer, loop, the slash, what is on screen, and dev-mode touches.
// Camera control is in camera.js, the microphone in mic.js, rules in core.js.
import * as THREE from 'three';
import {shake as camShake} from '../../camkit/camkit.js';
import { Game, FLOORS, KINDS, MAX_HP, cutBy, segSeg } from './core.js';
import { World, EYE } from './world.js';
import { MonsterView, carcass, ready as modelsReady, need, have, needStump, warmGroup, setCompiler, rimBoost, crossing, CROSS } from './monsters.js';
import { THEMES } from './zones.js';
import { SmallView } from './small.js';
import { SpiderView } from './spiders.js';
const VIEW = { any: SmallView, spider: SpiderView };
import { Torch } from './flashlight.js';
import { createBake } from './bake.js';
import { First, Hand } from '../../core/first/first.js';
import { createQuality, firstLevel } from '../../core/quality/quality.js';
import { Weapons } from './weapons.js';
import { Words } from './words.js';
const words = new Words();
import { isCircle, Bend } from './gesture.js';
// the first cut of each kind used to hitch for a second or more: the loose piece wears a double-sided copy of the skin, and
// its cap, and nothing had drawn those yet. compile them off the main thread the moment the kind first appears
const warmed = new Set();
setCompiler((fresh) => Promise.all(fresh.map((o) => bake(o))));
// draw the meshes under these roots one at a time, a frame each (the first draw of a program is the slow part), then call done
function sliceDraw(roots, done, fast) {
  const ms = []; for (const root of roots) root.traverse((o) => { if (o.isMesh) { ms.push([o, o.visible]); o.visible = false; } });
  let i = 0, held = 0;
  const step = () => { if (i > 0 && held === 0) ms[i - 1][0].visible = false; if (held > 0) { held--; return requestAnimationFrame(step); } if (i < ms.length) { ms[i][0].visible = true; i++; held = fast ? 0 : 1; return requestAnimationFrame(step); } if (fast) return requestAnimationFrame(done); requestAnimationFrame(() => requestAnimationFrame(done)); };
  requestAnimationFrame(step);
}
function viewFor(m, frame, onDone) {
  const v = new (VIEW[KINDS[m.kind].rig] || MonsterView)(scene, m, frame, gore);
  v.character?.(m, 0);   // the blind one's band and Type Z's neck: there from the start, so they are readied with the body
  let cutWarm = null;
  if (!warmed.has(m.kind) && v.meshes?.length && !KINDS[m.kind].swarm) {
    warmed.add(m.kind);
    const w = warmGroup(v);
    scene.add(w);
    // the blade, the ring and the spike, behind the lens, and one blood decal far below: each is drawn for the first time by the first cut
    const gear = Object.values(weapons.model || {}).filter((m) => !m.visible);
    const homes = gear.map((m) => [m, m.parent, m.position.clone()]);
    for (const m of gear) { m.visible = true; w.add(m); m.position.set(0, 0, 0); }
    // blood on the floor, the wall and the ceiling are three materials, and a drop of spray is a fourth program
    for (const mat of [gore.mat, ...Object.values(gore.wallMats || {})]) {
      if (!mat) continue;
      const d = new THREE.Mesh(gore.quads[0], mat); d.receiveShadow = !!world.max; d.frustumCulled = false; w.add(d);
    }
    gore.spray(new THREE.Vector3(0, -300, 0), new THREE.Vector3(0, 1, 0), 2, 0.1);
    const mark = null;
    gore.warmDecals();
    // programs first (off the main thread), then two real frames with the copy in the scene so the shadow-pass programs build too
    const finish = () => { for (const [m, par, pos] of homes) { m.visible = false; par.add(m); m.position.copy(pos); } if (mark) mark.visible = false; scene.remove(w); w.traverse((o) => { if (o.isSkinnedMesh) o.skeleton?.dispose(); }); if (m.prewarm && cutWarm) cutWarm(); if (onDone) { if (m.prewarm && prewarm.gate) requestAnimationFrame(onDone); else requestAnimationFrame(() => requestAnimationFrame(onDone)); } };
    // the first draw of each program is the slow part (up to a second or two for a creature's whole set): draw the copy one mesh per frame, so no frame carries more than one program's worth
    const drop = () => sliceDraw(m.prewarm ? [w, v.root] : [w], finish, !!m.prewarm && !!prewarm.gate);
    // (neither is in the picture until its programs are ready: a first draw waits for the card, up to a second for one creature)
    w.visible = false; if (m.prewarm) v.root.visible = false;
    bake(w).then(() => bake(v.root)).then(() => { w.visible = true; if (m.prewarm) v.root.visible = true; drop(); });
    // and one whole cut on a throw-away copy far below the floor, a moment after it appears: the mesh split, the cap, the loose
    // piece's skeleton and a batch of blood all run once here, so the first real cut finds them warm
    cutWarm = () => {
      try {
        const v2 = new (VIEW[KINDS[m.kind].rig] || MonsterView)(scene, { ...m, id: -1000 - m.id, prewarm: false }, frame, gore);
        v2.root.position.set(0, -300, 0); v2.root.updateMatrixWorld(true);
        v2.sever('lArm', null, new THREE.Vector3(0, 0, 1));
        gore.spray(new THREE.Vector3(0, -300, 0), new THREE.Vector3(0, 1, 0), 260, 1);
        setTimeout(() => { try { v2.dispose(); } catch { /* gone */ } }, 1500);
      } catch (e) { console.warn('warm cut', e); }
    };
    if (!m.prewarm) setTimeout(cutWarm, 700);
  }
  else if (m.prewarm && onDone) { v.root.visible = false; bake(v.root).then(() => { v.root.visible = true; sliceDraw([v.root], onDone, !!prewarm.gate); }); }
  return v;
}
// every kind this floor will show is built and drawn once, out of sight, in the quiet at the start (one at a time, one mesh a frame), so the first
// real appearance in a fight finds its programs ready; the late kinds follow in the walk's quiet
const prewarm = { cur: null, quietAt: 0, fake: 0, done: new Set(), gate: null, keep: [], finished: 0 };
// programs are kept for the whole visit: the throw-away bodies stay (out of the scene, never disposed), so a floor change or a retired creature
// cannot take a program away from the next one. They are drawn once each on the title screen and behind the cards, one at a time, and never
// within 300 ms of a touch.
let lastTouch = 0;
for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'click', 'keydown']) addEventListener(ev, () => { lastTouch = performance.now(); }, true);
const allKinds = () => Object.keys(KINDS).filter((q) => KINDS[q].model);
const wantedKinds = () => { const want = new Set(); for (const b of game.plan.beats) { for (const x of (b.fight || [])) want.add(x.kind); for (const x of [b.still, b.creep, b.scream]) if (x) want.add(x.kind); if (b.spiders) want.add('spider'); if (b.dark) SMALL.forEach((k) => want.add(k)); } return [...want].filter((q) => KINDS[q]); };   // swarm kinds too (the spiders, the skitterers): their first draw was the 0.6 s hits that were left
// before the floor is shown: a black cover with a bar, and every kind of the floor drawn once behind it (the game does not run meanwhile)
function openGate() {
  if (!game || prewarm.gate) return;
  const kinds = wantedKinds(); api.visibleAt = performance.now(); api.gateMs = 0; if (!kinds.some((q) => !warmed.has(q) && !prewarm.done.has(q))) return;
  const el = document.createElement('div'); el.id = 'warmcover';
  el.style.cssText = 'position:fixed;inset:0;z-index:60;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;color:#8d8472;font:600 15px inherit;letter-spacing:.12em;text-transform:uppercase';
  el.innerHTML = '<span>Getting the floor ready</span><div style="width:min(60vw,320px);height:6px;border:1px solid #3a352c"><i style="display:block;height:100%;width:100%;background:#8d8472;transform:scaleX(0);transform-origin:0 50%"></i></div>';
  document.body.appendChild(el);
  prewarm.gate = { el, bar: el.querySelector('i'), total: kinds.length, t0: performance.now(), kinds };
}
function gateProgress() {
  const g = prewarm.gate; if (!g) return;
  const left = wantedKinds().filter((q) => !warmed.has(q) && !prewarm.done.has(q) && have(KINDS[q].model)).length, missing = wantedKinds().filter((q) => !warmed.has(q) && !prewarm.done.has(q) && !have(KINDS[q].model)).length;
  g.bar.style.transform = `scaleX(${Math.min(1, (g.total - left - missing) / g.total)})`;
  const waited = performance.now() - g.t0;
  if (!prewarm.cur && left === 0 && (missing === 0 || api.loaded || waited > 8000)) { g.el.remove(); prewarm.gate = null; prewarm.quietAt = performance.now() + 300; api.visibleAt = performance.now(); api.gateMs = Math.round(api.visibleAt - g.t0); api.programsAtVisible = renderer.info.programs.length; }   // done, or whatever has not arrived yet is warmed later in the quiet
}
function prewarmStep(now) {
  const idle = !game && (state === 'title' || state === 'warn' || state === 'how');
  if (!idle && (!game || state !== 'play')) return;
  if (prewarm.gate) gateProgress();
  if (prewarm.cur) return;
  if (idle) {
    if (!api.firstBatch || document.visibilityState !== 'visible' || now - lastTouch < 300 || now < prewarm.quietAt) return;
  } else if (!prewarm.gate) {
    if (game.phase !== 'walk' || game.monsters.some((m) => m.state && m.state !== 'pending' && m.state !== 'gone')) return;
    if (!prewarm.quietAt) prewarm.quietAt = now + 400; if (now < prewarm.quietAt) return;
  }
  const k = (idle ? allKinds() : wantedKinds()).find((q) => !warmed.has(q) && !prewarm.done.has(q) && have(KINDS[q].model)); if (!k) return; if (k !== 'spider' || (prewarm.spiderN = (prewarm.spiderN || 0) + 1) >= 3) prewarm.done.add(k);   /* the spiders come in three models (by id): all three are drawn once */
  const fr = idle ? frameFor(0) : (fightFrame || frameFor(game.s));   // the same kind of frame the fights use
  const mon = { kind: k, id: k === 'spider' ? 9000 + ((prewarm.spiderN || 1) - 1) : -5000 - (prewarm.fake++), x: 0, z: 0, state: 'pending', from: (KINDS[k].froms || ['floor'])[0], lane: 0, prewarm: true };
  try { const v = viewFor(mon, fr, () => { scene.remove(v.root); prewarm.keep.push(v); prewarm.finished++; prewarm.cur = null; prewarm.quietAt = performance.now() + (prewarm.gate ? 0 : idle ? 150 : 250); if (prewarm.gate) gateProgress(); }); prewarm.cur = v; v.root.position.y = -300; v.root.traverse((o) => { if (o !== v.root) o.visible = true; o.frustumCulled = false; }); } catch (e) { console.warn('prewarm', k, e); prewarm.cur = null; prewarm.quietAt = performance.now() + 2000; prewarm.fails = prewarm.fails || {}; if ((prewarm.fails[k] = (prewarm.fails[k] || 0) + 1) < 3) prewarm.done.delete(k); }   /* tried again (twice), then given up */
}
import { Gore, Lens, loadBlood, warmSplats } from './fx.js';
import { Mic } from './mic.js';
import * as audio from './audio.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const DEV = params.has('dev');
const touchDevice = matchMedia('(pointer: coarse)').matches;
const pick = (a) => a[(Math.random() * a.length) | 0];

const store = {
  get(k, d) { try { const v = localStorage.getItem('severance.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('severance.' + k, JSON.stringify(v)); } catch { /* private window */ } },
};

const stage = $('stage'), lensCanvas = $('lens'), g = lensCanvas.getContext('2d');
// MAX unless the player has chosen otherwise, phones included
const MAX = store.get('quality', 'max') !== 'light';
// a slow phone gets fewer pixels, a step at a time, by its own frame times (never fewer shadows or creatures)
const SHARP = [2.5, 1.9, 1.4, 1], quality = createQuality({ levels: SHARP.length, key: 'severance.pixels', store: (() => { try { return localStorage; } catch { return null; } })(), start: firstLevel(SHARP.length), on: MAX });
let sharp = quality.level;
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas: stage, antialias: MAX, powerPreference: 'high-performance' });
} catch (e) {
  $('play').textContent = 'This browser has no 3D';
  throw e;
}
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const EXPOSURE = 1.15;
renderer.toneMappingExposure = EXPOSURE;
renderer.shadowMap.enabled = true;   // on every setting: 'light' throws the creatures' shadows only, from a small map
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 60);
const world = new World(scene, camera, MAX, touchDevice);
const bake = createBake(renderer, scene, camera);
world.interior.bake = world.zones.bake = bake;
world.zones.carcass = carcass;
let drawing = false;   // the first picture waits for its programs: the title is there and answers meanwhile
const gore = new Gore(scene, world);
const lens = new Lens();
const mic = new Mic(audio.quietFor);
gore.onLand = () => audio.sfx('thud');

let soundOn = store.get('sound', true);
let reduce = store.get('reduce', matchMedia('(prefers-reduced-motion: reduce)').matches);
gore.setBlood(store.get('blood', true));
world.reduce = lens.reduce = reduce;
audio.setEnabled(soundOn);
audio.attach(() => ({ camera, views, game, state }));
for (const t of ['pointerdown', 'keydown', 'touchend']) addEventListener(t, () => audio.unlock(), { capture: true });

let W = 1, Hpx = 1, dpr = 1, glass = 1;
function resize() {
  W = Math.max(1, innerWidth); Hpx = Math.max(1, innerHeight);
  dpr = MAX ? Math.min(devicePixelRatio || 1, SHARP[sharp]) : 1;
  renderer.setPixelRatio(dpr);
  renderer.setSize(W, Hpx, false);
  camera.aspect = W / Hpx;
  camera.fov = W < Hpx ? 78 : 62;
  camera.updateProjectionMatrix();
  // the glass (words, hearts, blood) keeps its own sharpness: when it followed the picture's, the browser built all its paints anew in the middle of a floor (0.45 s)
  glass = MAX ? Math.min(devicePixelRatio || 1, 2) : 1;
  const gw = Math.round(W * glass), gh = Math.round(Hpx * glass); if (lensCanvas.width !== gw || lensCanvas.height !== gh) { lensCanvas.width = gw; lensCanvas.height = gh; }
}
addEventListener('resize', resize);

let tutNext = false;
let state = 'title', game = null, mode = 'dev', way = 'camera';   // mode 'dev' is swipe play: on the menu for everyone
let views = new Map(), bodies = [], fightFrame = null, figure = null, eyes = null;
let slowT = 0;
let lookLow = 0, lookUp = 0;
// something is coming at you along the ceiling
function overhead() {
  if (!game) return null;
  for (const m of game.monsters) {
    if (m.from !== 'ceiling' || KINDS[m.kind].swarm || m.state !== 'coming') continue;
    const v = views.get(m.id);
    if (v && v.root.visible && v.root.position.y > 1.3) return v;
  }
  return null;
}
let shake = 0, bob = 0, T = 0, lookYaw = 0, lookDown = 0, hitStop = 0, stepT = 0;
let banner = null, overTimer = 0, downTimer = 0;
const dev = { id: null, down: false, speed: 0, noise: 0, noiseHeld: 0, noiseT: 0, last: null };
const hooks = { frame: () => {}, hud: () => {}, leave: () => {} };

function show(id) {
  for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== id;
  if (state === 'play') lensCanvas.style.opacity = '';
  $('pausebtn').hidden = state !== 'play';
  $('devbar').hidden = !(state === 'play' && mode === 'dev');
}
const seenHints = new Set(store.get('hints', []));
function hintOnce(key, line) { if (seenHints.has(key)) return; seenHints.add(key); store.set('hints', [...seenHints]); const [a, ...r] = line.split('. '); announce(a + (r.length ? '.' : ''), r.join('. '), 2.0, '#d9cfb8'); banner.hint = true; }
function announce(big, small, life = 2.6, color = '#9d0a0d') { banner = { big, small, t: 0, life, color }; }
function text(s, x, y, size, color, max) {
  g.textAlign = 'center';
  g.font = `400 ${size}px Chakra Petch,sans-serif`;
  const w = g.measureText(s).width;
  if (w > max) { size *= max / w; g.font = `400 ${size}px Chakra Petch,sans-serif`; }
  g.lineJoin = 'round'; g.lineWidth = size * 0.14; g.strokeStyle = 'rgba(0,0,0,.88)'; g.fillStyle = color;
  g.strokeText(s, x, y); g.fillText(s, x, y);
}

function clearViews() {
  for (const v of views.values()) v.dispose();
  for (const v of bodies) v.dispose();
  views.clear(); bodies = [];
  if (figure) { figure.view.dispose(); figure = null; }
}
function frameFor(s) {
  return { s, room: world.length - s - 0.4, at: (d) => world.frameAt(s + d) };
}
// whoever is down stays down; only the oldest bodies are taken away
function retireViews() {
  for (const v of views.values()) { if (v.dead && v.rag) bodies.push(v); else v.dispose(); }
  views.clear();
  while (bodies.length > 5) bodies.shift().dispose();
}

function enterFloor(floor) {
  clearViews();
  gore.clear(); lens.clear();
  world.build(FLOORS[floor]);
  announce(FLOORS[floor].name, '', 3.2, '#d9cfb8');
  audio.setMood('calm');
}

function newGame(m) {
  mode = m;
  const back = store.get('resume', null);
  store.set('resume', null);
  const floor = back && Date.now() - back.t < 120000 ? back.floor : Math.max(0, Math.min(FLOORS.length - 1, (+params.get('floor') || +params.get('go') || 1) - 1));
  game = new Game({ seed: (Math.random() * 1e9) | 0, floor: DEV || params.has('go') || (back && Date.now() - back.t < 120000) ? floor : 0, ease: m === 'dev' ? 1 : 1.35, mic: m === 'dev' || mic.on, strict: m === 'dev' });
  swing = null; bodyCuts = 0; blindCuts = 0; first.start(); game.mercy = store.get('held', false) ? 0 : 1;
  if (DEV && params.has('enter')) {   // test hook: ?dev&go=N&enter=door-l[&kind=flayed] stages ONE creature and nothing else, 2 s in
    const from = params.get('enter'), kind = params.get('kind') || 'flayed';
    if (from === 'creep') game.plan = { ...game.plan, beats: [{ at: 2, creep: { kind, length: 8 } }] }; else
    game.plan = { ...game.plan, beats: [from === 'face' ? { at: 2, still: { kind, hold: 3 } } : { at: 2, fight: [{ kind, from, after: 0.3, reach: 5 }] }] };
  }
  api.game = game;
  state = 'play'; show(null);
  openGate();
  banner = null; overTimer = downTimer = 0;
  dev.id = null; dev.down = false; dev.last = null; dev.speed = 0; dev.noiseHeld = dev.noiseT = 0;
}

function setPause(on) {
  if (!game || game.phase === 'dead' || game.phase === 'won') return;
  state = on ? 'pause' : 'play';
  game.paused = on;
  show(on ? 'pause' : null);
  $('recal').hidden = mode !== 'camera';
  audio.suspend(on);
}

function toTitle() {
  if (prewarm.gate) { prewarm.gate.el.remove(); prewarm.gate = null; }   // never leave the cover up behind the title
  state = 'title'; tutNext = false; game = null; api.game = null;
  clearViews();
  gore.clear(); lens.clear(); words.clear();
  world.build(FLOORS[0]);
  hooks.leave();
  mic.stop();
  audio.suspend(false);
  audio.setMood('calm');
  show('title');
}

// The first time the browser paints a new kind of thing over the picture (the big word, STRIKE!, blood on the lens) it builds the paint for it, and the
// picture stood still for a fifth to half a second, always at the worst moment. So each is painted once on the title, full size, on this very canvas (the paints belong to it), while it is turned invisible.
let shown = 0, nextShow = 0;
const REHEARSE = [
  () => { nameBar({ kind: 'flayed', hp: 5, maxHp: 7 }); nameBar({ kind: 'warden', hp: 9, maxHp: 18 }); g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(W * 0.4 + 0.3, Hpx * 0.4 + 0.3, 90.4, 9.3); g.fillStyle = '#d98a1a'; g.fillRect(W * 0.4 + 2.3, Hpx * 0.4 + 2.3, 60.4, 5.3); },
  () => signal(0.016, 3, false, false),
  () => { const keep = goT; goT = 1.05; signal(0.016, null, false, false); goT = 0.5; signal(0.016, null, false, false); goT = keep; },
  () => { const k = [greenSeen, greenT]; greenSeen = false; greenT = 1; signal(0.016, null, true, true); [greenSeen, greenT] = k; },
  () => { g.globalAlpha = 0.6; text('IT SAW THAT', W / 2, Hpx * 0.2, Math.min(W, Hpx) * 0.13, '#e8dcbe', W * 0.9); g.globalAlpha = 1; text('IT IS ASLEEP', W / 2, Hpx * 0.4, Math.min(W, Hpx) * 0.1, '#d9cfb8', W * 0.9); text('x3', W / 2, Hpx * 0.6, Math.min(W, Hpx) * 0.05, '#c4141b', W); },
  () => { const w = new Words(false); w.img = words.img; w.lit = words.lit; w.hold('dont-move', 0.5, 'finger off the screen'); w.draw(g, W, Hpx, 0.1, Math.min(W, Hpx) / 100, text); w.hold('dont-move', 0.5, ''); w.draw(g, W, Hpx, 0.3, Math.min(W, Hpx) / 100, text); w.slam('you-moved'); w.draw(g, W, Hpx, 0.3, Math.min(W, Hpx) / 100, text); },
  () => { const l = new Lens(); l.hit(W, Hpx, gore.blood); l.splash(W, Hpx, 12, gore.blood); l.draw(g, W, Hpx, 0.05, 1, 3); },
  () => { const l = new Lens(); l.blade([W * 0.3, Hpx * 0.3], [W * 0.7, Hpx * 0.6]); l.bump(1); l.dark = 0.8; l.draw(g, W, Hpx, 0.016, 1, 5); },
  () => { meter(16, Hpx - 60, W * 0.3, 8, 0.5, 0.3, 'MOVEMENT', Math.min(W, Hpx) / 100); weapons.hud(g, W, Hpx, Math.min(W, Hpx) / 100, { cd: { stab: 1, ring: 0 } }, 'dev'); },
  () => { for (const k of ['now', 'leaving', 'freeze', 'waking']) { const w = new Words(false); w.img = words.img; w.lit = words.lit; w.hold(k); w.draw(g, W, Hpx, 0.05, Math.min(W, Hpx) / 100, text); w.hold(k); w.draw(g, W, Hpx, 0.3, Math.min(W, Hpx) / 100, text); } },
  () => { const k = goT; goT = 1.0; signal(0.016, null, false, false); goT = k; const w = new Words(false); w.img = words.img; w.lit = words.lit; w.hold('now'); w.draw(g, W, Hpx, 0.3, Math.min(W, Hpx) / 100, text); },
];
function rehearse(now) {
  if (now < nextShow || shown > REHEARSE.length) return;
  nextShow = now + 90;
  if (words.warm(g)) return;
  if (shown < REHEARSE.length && api.firstBatch) {
    lensCanvas.style.opacity = 0.01; g.save();
    try { REHEARSE[shown](); } catch (e) { console.warn('rehearse', shown, e); } finally { g.restore(); }
    shown++;
  } else if (shown === REHEARSE.length) { lensCanvas.style.opacity = ''; shown++; }
}

// it is already there on the title: one of them, at the edge of the lamp, hardly moving, its shadow on the wall
let greeter = null;
const titleS = () => 5.4 + Math.sin(T * 0.12) * 0.35;   // the lens drifts a little; it does not
function greet(dt) {
  const on = !game && drawing && (state === 'title' || state === 'warn' || state === 'how');
  if (!on) { if (greeter && game) { greeter.dispose(); greeter = null; } else if (greeter) greeter.root.visible = false; return; }
  if (!greeter) {
    if (!prewarm.finished) return;   // it is the first kind to be drawn: its programs are ready from here on
    greeter = new MonsterView(scene, { id: -3, kind: 'flayed', from: 'dark', lane: 0, u: 0, state: 'coming', t: 0, lost: {} }, frameFor(0), gore);
    greeter.play('zombie_walk'); greeter.t0 = 0; const v = greeter; scene.remove(v.root); bake(v.root).then(() => { if (greeter === v) { v.ready = true; scene.add(v.root); } });
  }
  if (!greeter.ready) return;
  const f = world.frameAt(5.4 + (W < Hpx ? 3.4 : 2.7)), v = greeter; v.t0 += dt;
  v.root.visible = true; v.track.speed = 0.05 + 0.2 * Math.pow(Math.max(0, Math.sin(v.t0 * 0.7)), 12);
  v.root.position.copy(f.pos).addScaledVector(f.right, W < Hpx ? -0.1 : -0.7);
  v.root.rotation.y = Math.atan2(camera.position.x - v.root.position.x, camera.position.z - v.root.position.z);
  v.actor.update(dt); v.dt = dt; v.liftFloor();
  for (const q of world.zones.props) if ((q.x - v.root.position.x) ** 2 + (q.z - v.root.position.z) ** 2 < 4) q.o.visible = false;   // it has the floor to itself
}

// a creature is on its way in (its entrance has not finished): no hint text, no banner, no bar competes with it
function isEntering() { for (const v of views.values()) if (v.entT !== undefined && !v.entered && !v.dead) return true; return false; }

// ---- the first minute: one hand shows the one gesture where it works now, time runs slower until the first cut lands, and it comes back after three misses ----
const first = new First({ key: 'severance', idle: 3, misses: 4, pace: 0.55 }), hand = new Hand();
function nearest() {
  let best = null, bd = 1e9;
  if (game) for (const v of views.values()) {
    const m = game.monsters.find((x) => x.id === v.id);
    if (!m || v.dead || !v.root.visible || !(m.state === 'coming' || m.state === 'strike') || KINDS[m.kind].blind || KINDS[m.kind].armoured) continue;
    const d = v.root.position.distanceTo(camera.position);
    if (d < bd && d < 6.5) { const t = v.targets([], camera, W, Hpx).find((q) => q.zone === 'torso'); if (t) { best = t; bd = d; } }
  }
  return best;
}
function teach(real) {
  const fighting = state === 'play' && mode === 'dev' && !prewarm.gate && game && (game.phase === 'fight' || game.phase === 'dark') && !game.freeze?.on, t = fighting ? nearest() : null;
  if (state === 'play') first.tick(real);
  if (t && first.show && !dev.down) {
    const x = Math.max(90, Math.min(W - 90, (t.a[0] + t.b[0]) / 2)), y = Math.max(70, Math.min(Hpx - 90, (t.a[1] + t.b[1]) / 2)), r = Math.min(W, Hpx) * 0.2;
    hand.show({ kind: 'stroke', path: [[x - r, y - r * 0.35], [x + r, y + r * 0.35]] }, real);
  } else if (state === 'play' && mode === 'dev' && game?.phase === 'creep' && game.enc?.look === 'asleep' && game.enc.p < 0.12 && !dev.down) hand.show({ kind: 'hold', at: [W / 2, Hpx * 0.6] }, real);
  else hand.show(null);
  const k = first.slow(!!t); return game?.phase === 'dark' ? 1 : k;   // in the dark the clock is not held back: whoever does nothing is bitten in time (within 20 s)
}

// ---- the slash ----
let lastSwing = 0, swing = null, bodyCuts = 0, blindCuts = 0;
// one swing is every stroke until the blade rests. a swing that touched nothing is a miss
function endSwing() {
  if (swing && !swing.touched && game && state === 'play') { game.miss(); if (nearest()) first.miss('wide'); }
  swing = null;
}
function stroke(a, b, assist) {
  if (!game || state !== 'play') return null;
  if (!swing) swing = { touched: false, t: T };
  swing.t = T;
  if (T - lastSwing > 0.25) { lastSwing = T; audio.sfx('swing'); }
  lens.blade(a, b);   // the swipe is only its mark on the glass: no knife is shown
  const targets = [];
  // in the dark you can only cut what the torch is on
  for (const v of views.values()) if (game.phase !== 'dark' || game.monsters.find((x) => x.id === v.id)?.lit) v.targets(targets, camera, W, Hpx);
  // spiders: the blade goes through every one it crosses
  let felled = 0;
  for (const t of targets) {
    if (!t.swarm || segSeg(a, b, t.a, t.b).d > t.r * (1.25 + assist)) continue;
    const v = views.get(t.id);
    v.impulse.set(b[0] - a[0], a[1] - b[1], 0).normalize().applyQuaternion(camera.quaternion);
    if (game.slash(t.id, ['torso']) === 'kill') felled++;
  }
  if (felled) {
    swing.touched = true; first.win();
    swing.felled = (swing.felled || 0) + felled;
    if (swing.felled > 1) announce('', 'x' + swing.felled, 0.9, '#c4141b');
    shake = Math.max(shake, 0.02 + 0.008 * felled);
    navigator.vibrate?.(18 + felled * 6);
    return 'kill';
  }
  const hit = cutBy(a, b, targets.filter((t) => !t.swarm), assist);
  if (!hit) return null;
  swing.touched = true; first.win();
  const v = views.get(hit.id), mon = game.monsters.find((x) => x.id === hit.id);
  if (!v || !mon) return null;
  // where on the body the blade crossed, and which way it was going, in the world
  const t = targets.find((c) => c.id === hit.id && c.zone === hit.zones[0]);
  const at = t.wa.clone().lerp(t.wb, 0.5);
  const dir = new THREE.Vector3(b[0] - a[0], a[1] - b[1], 0).normalize().applyQuaternion(camera.quaternion);
  v.cutAt = at; v.cutDir = dir; v.cutScreen = [a, b];
  // mostly back the way it came, a little with the blade: it should fall where you can see it fall
  v.impulse.copy(dir).multiplyScalar(0.8).add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(2.2));
  return game.slash(hit.id, hit.zones);
}

function wound(ev) {
  const v = views.get(ev.m.id);
  if (!v || KINDS[ev.m.kind].swarm) return;   // a spider does its own bursting
  const at = v.cutAt || v.root.position.clone().setY(1.3);
  const dir = (v.cutDir || new THREE.Vector3(0, 0.3, 1)).clone();
  const out = dir.clone().addScaledVector(camera.position.clone().sub(at).normalize(), 0.55);
  const kill = ev.type === 'kill';
  if (kill) { v.killZone = ev.zones[0]; slowT = 1.25; } else v.flinch(ev.zones, v.impulse);
  const half = KINDS[ev.m.kind].armoured ? 0.5 : 1;   // Type Z: half the spray, so the opening is seen
  if (v.cutAt) v.scar?.(at, dir, camera.position);
  gore.spray(at, out, (kill ? 260 : 130) * half, kill ? 1.25 : 1);
  for (const zone of ev.severed) {
    const joint = v.sever(zone, at, dir);
    if (!joint) continue;
    gore.spray(joint, out.clone().setY(out.y + 0.6), 220 * half, 1.25);
    // both sides of the cut bleed: the stump in pulses, the piece for a moment
    gore.squirt(v.wound(), (zone === 'head' ? 4.5 : 3.4) * half, zone === 'head' ? 1.25 : 1);
  }
  if (!ev.severed.length) gore.squirt(v.gash(at, out), 1.3, 0.7);
  if (v.cutScreen && at.distanceTo(camera.position) < 7) {
    const [a, b] = v.cutScreen, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    lens.splash(W, Hpx, kill ? 26 : 12, gore.blood, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [(b[0] - a[0]) / L, (b[1] - a[1]) / L]);
  }
  audio.sfx('cut', ev);
  hitStop = kill ? 0.14 : 0.085;
  shake = Math.max(shake, kill ? 0.085 : 0.05);
  navigator.vibrate?.(kill ? 90 : 45);
}

{
  stage.addEventListener('pointerdown', (e) => {
    if (mode !== 'dev' || state !== 'play' || (dev.id !== null && !e.isPrimary)) return;   // one finger owns the stroke; a second one is nothing (a first finger always counts: the last one was lost)
    dev.id = e.pointerId; first.touch();
    bend.reset(); drawn = [[e.clientX, e.clientY]]; downAt = [e.clientX, e.clientY, e.timeStamp];
    dev.down = true; dev.touched = 0.5; dev.speed = 0; dev.last = [e.clientX, e.clientY, e.timeStamp];
    try { stage.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ }
  });
  stage.addEventListener('pointermove', (e) => {
    if (!dev.down || !dev.last || e.pointerId !== dev.id) return;
    if (drawn.length < 400) drawn.push([e.clientX, e.clientY]);
    const curving = bend.add(e.clientX, e.clientY);
    const [x, y, t] = dev.last, dx = e.clientX - x, dy = e.clientY - y, dt = Math.max(8, e.timeStamp - t) / 1000;
    const d = Math.hypot(dx, dy);
    if (d < 6) return;
    dev.speed = d / dt / Math.min(W, Hpx);
    dev.last = [e.clientX, e.clientY, e.timeStamp];
    if (state === 'play' && mode === 'dev' && dev.speed > 0.9 && game && (game.phase !== 'creep' || neckRange()) && !curving) stroke([x, y], [e.clientX, e.clientY], touchDevice ? 0.5 : 0.2);
  });
  stage.addEventListener('pointerup', (e) => {
    if (mode !== 'dev' || state !== 'play' || !game || !downAt || e.pointerId !== dev.id) return;
    const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]);
    if (isCircle(drawn, Math.min(W, Hpx) * 0.16)) throwRing();
    else if (drawn.length < 6 && moved < 16 && e.timeStamp - downAt[2] < 300) stabAt(e.clientX, e.clientY);
    drawn = []; downAt = null;
  });
  const up = (e) => { if (e?.pointerId !== undefined && e.pointerId !== dev.id) return; dev.id = null; dev.down = false; dev.last = null; dev.speed = 0; endSwing(); };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  addEventListener('pointerup', up); addEventListener('blur', up); addEventListener('pagehide', up);   // a finger lifted outside the stage, an app switch: the swing ends
  const nb = $('dev-noise');
  nb.addEventListener('pointerdown', (e) => { e.preventDefault(); dev.noiseHeld = 0.001; });
  const nup = () => { if (dev.noiseHeld > 0 && dev.noiseHeld < 0.45) dev.noiseT = 0.9; dev.noiseHeld = 0; };
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) nb.addEventListener(t, nup);
  addEventListener('blur', nup); addEventListener('pagehide', nup);
}
addEventListener('keydown', (e) => {
  if (e.code === 'KeyF' && !e.repeat) {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') setPause(true); else if (state === 'pause') setPause(false); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') setPause(true); });
// a finger that was down when the page lost focus or went away must not stay down (held control released)
addEventListener('pagehide', () => { if (state === 'play') setPause(true); });

// what the player is doing right now: how much they move, how loud they are
function senses(dt) {
  let motion = 0, noise = 0;
  if (mode === 'camera') { motion = api.motion?.() ?? 0; noise = mic.on ? mic.level : 0; }
  else {
    if (dev.noiseHeld > 0) dev.noiseHeld += dt;
    if (dev.noiseT > 0) dev.noiseT -= dt;
    noise = dev.noiseHeld >= 0.45 ? 0.96 : dev.noiseT > 0 ? 0.6 : 0;
    // in DON'T MOVE, a finger on the glass is movement. while creeping, a finger held down is a slow step
    if (dev.down) motion = game.phase === 'creep' && game.enc.look !== 'looking' ? (dev.speed > 1.6 ? 1 : 0.3) : 1;
    // and a flick counts for half a second, or quick swipes would slip between the beats of a hold
    else if (dev.touched > 0 && (game.phase === 'still' || game.freeze?.on)) motion = 1;
    if (dev.touched > 0) dev.touched -= dt;
    dev.speed *= Math.exp(-dt * 6);
  }
  game.sense(motion, noise);
  return { motion, noise };
}

// ---- screens ----
function paintOptions() {
  for (const id of ['opt-blood', 'opt-blood2']) $(id).textContent = 'Blood: ' + (gore.blood ? 'red' : 'black');
  for (const id of ['opt-sound', 'opt-sound2']) $(id).textContent = 'Sound: ' + (soundOn ? 'on' : 'off');
  for (const id of ['opt-flash', 'opt-flash2', 'warn-flash']) $(id).textContent = 'Flashing: ' + (reduce ? 'reduced' : 'full');
  $('opt-quality').textContent = 'Quality: ' + (MAX ? 'max' : 'light');
}
for (const id of ['opt-blood', 'opt-blood2']) $(id).onclick = () => { gore.setBlood(!gore.blood); store.set('blood', gore.blood); if (!gore.blood) lens.drops = []; paintOptions(); };
for (const id of ['opt-sound', 'opt-sound2']) $(id).onclick = () => { soundOn = !soundOn; store.set('sound', soundOn); audio.setEnabled(soundOn); paintOptions(); };
for (const id of ['opt-flash', 'opt-flash2', 'warn-flash']) $(id).onclick = () => { reduce = !reduce; world.reduce = lens.reduce = reduce; store.set('reduce', reduce); paintOptions(); };
paintOptions();
// the renderer is built for one setting or the other, so changing it starts the page again
$('opt-quality').onclick = () => { store.set('quality', MAX ? 'light' : 'max'); location.reload(); };

// the warning is a page you see once; after that Play plays (it can be read again under Settings)
const enter = () => { if (store.get('warned', false)) return afterWarning(); state = 'warn'; show('warn'); };
$('play').onclick = () => { way = 'camera'; enter(); };
$('play-swipe').onclick = () => { torch.ask(); way = 'swipe'; enter(); };
$('opt-warn').onclick = () => { store.set('warned', false); way = 'swipe'; state = 'warn'; show('warn'); };
$('warn-back').onclick = () => toTitle();
// the rule of the game, in two slides. once before the first game, and from the menu
const SLIDES = [
  ['ui/tut-hold.webp', 'When you see this, take your finger off and be quiet.', 'A monster stopped right in front of you, under the words DON\u2019T MOVE'],
  ['ui/tut-moved.webp', 'Move and it takes you. Hold still and it leaves.', 'The screen after moving, under the words YOU MOVED'],
];
let slide = 0, afterSlides = null;
function showSlide(i) {
  slide = i;
  $('how-pic').src = SLIDES[i][0]; $('how-pic').alt = SLIDES[i][2];
  $('how-line').textContent = SLIDES[i][1];
  $('how-go').textContent = i ? 'Got it' : 'Next';
  state = 'how'; show('how');
}
function endSlides() {
  store.set('dmtut', true);
  const go = afterSlides; afterSlides = null;
  go ? go() : toTitle();
}
$('how-go').onclick = () => (slide + 1 < SLIDES.length ? showSlide(slide + 1) : endSlides());
$('how-pic').onclick = () => $('how-go').click();   // a tap on the picture is enough
$('how-skip').onclick = () => endSlides();
$('opt-how').onclick = () => { afterSlides = null; showSlide(0); };
$('warn-go').onclick = () => { store.set('warned', true); afterWarning(); };
// the two slides come before the very first game, once, whichever way it is played (the owner asked for them, 12-17). After them the hand teaches the cut and the hold in play
function afterWarning() {
  if (!store.get('dmtut', false)) { afterSlides = begin; return showSlide(0); }
  begin();
}
const begin = () => {
  if (way === 'swipe') {
    if (touchDevice && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    return newGame('dev');
  }
  if (api.camTutor && (tutNext || !store.get('camtut', false))) { tutNext = false; return api.camTutor.open(); }
  state = 'needcam'; show('needcam');
};
$('cam-back').onclick = () => toTitle();
$('opt-camtut').onclick = () => { way = 'camera'; tutNext = true; enter(); };
$('resume').onclick = () => setPause(false);
$('pausebtn').onclick = () => setPause(true);
$('quit').onclick = () => toTitle();
$('home').onclick = () => toTitle();
$('again').onclick = () => {
  if (game && game.phase === 'dead') { game.retry(); state = 'play'; show(null); }
  else newGame(mode);
};
$('memo-go').onclick = () => { game.descend(); state = 'play'; show(null); };

function showOver(won) {
  state = 'over'; show('over');
  const s = game.stats;
  $('over-head').textContent = won ? 'You got out' : 'It has you';
  $('over-why').textContent = won ? 'The door at the bottom opens onto the night. Something behind you is breathing in time with you.' : (CAUSE[game.lastCause] ? CAUSE[game.lastCause] + '. ' : '') + 'You died in ' + FLOORS[game.floor].name + '.';
  const n = (v, one, many) => v + ' ' + (v === 1 ? one : many);
  const rows = [n(s.kills, 'thing put down', 'things put down'), n(s.limbs, 'limb taken off', 'limbs taken off'), n(s.heads, 'head taken off', 'heads taken off'), n(s.held, 'time you did not move', 'times you did not move'), n(s.heard, 'time it heard you', 'times it heard you')];
  $('over-stats').replaceChildren(...rows.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  $('again').textContent = won ? 'Go back down' : 'Try again';
}
function showDescend(next) {
  state = 'memo'; show('memo');
  $('memo-head').textContent = FLOORS[next].name;
  $('memo-body').textContent = ['', 'The stairs only go down. Something on the landing below has stopped moving because it heard you.', 'The last door is warm. There is breathing on the other side, and more than one of them.'][next];
  audio.sfx('lift');
  audio.setMood('calm');
}

// ---- events ----
function showEyes(seconds) {
  if (!eyes) {
    eyes = { group: new THREE.Group(), t: 0, life: 0 };
    const mat = new THREE.MeshBasicMaterial({ color: 0xdfe8b0, fog: false, transparent: true });
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), mat);
      e.position.x = s * 0.055;
      eyes.group.add(e);
    }
    eyes.mat = mat;
    scene.add(eyes.group);
  }
  const f = world.frameAt(Math.min(world.length - 0.5, game.s + 9));
  eyes.group.position.copy(f.pos).addScaledVector(f.right, (Math.random() - 0.5) * 2);
  eyes.group.position.y = 1.55 + Math.random() * 0.6;
  eyes.group.rotation.y = Math.atan2(-f.fwd.x, -f.fwd.z);
  eyes.t = 0; eyes.life = seconds; eyes.group.visible = true;
}

const SCARES = {
  breath() { audio.hush(3.2); audio.sfx('breath'); },
  whisper() { audio.hush(2.4); audio.sfx('whisper'); },
  eyes() { showEyes(2); audio.hush(2.8); audio.sfx('whisper'); },
  door() {
    const d = world.door(world.frameAt(game.s + 3.5).pos, true);
    audio.hush(3); audio.sfx('door');
    if (d) setTimeout(() => { d.target = 0; d.speed = 14; }, 1400);
  },
  fakeout() {
    world.door(world.frameAt(game.s + 3).pos, true);
    audio.hush(3.4); audio.sfx('jump');
    shake = Math.max(shake, 0.08);
    navigator.vibrate?.(120);
    setTimeout(() => audio.sfx('breath'), 1300);
  },
  repeat() {
    // your own voice, out of the dark. if it never heard you, something whispers instead
    audio.hush(3.6);
    if (mic.repeat()) { api.lastRepeat = 'you'; setTimeout(() => announce('', 'that was you', 2.4, '#d9cfb8'), 1800); }
    else { api.lastRepeat = 'whisper'; audio.sfx('whisper'); }
  },
  blackout() { world.blackout = 2.3; audio.hush(3); audio.sfx('blackout'); navigator.vibrate?.(80); },
  figure() {
    const fr = frameFor(game.s);
    const mon = { id: -1, kind: 'hollow', from: 'dark', lane: 0, u: 0, state: 'coming', t: 0, lost: {} };
    const view = new MonsterView(scene, mon, fr, gore);
    const walk = view.play('zombie_walk');
    walk.speed = CROSS.speed / Math.max(0.2, walk.clip.speed * view.actor.size);   // the feet keep up with it
    figure = { view, t: 0, frame: fr, dark: 0 };
    audio.hush(3); audio.sfx('figure');
  },
};

const SLAM = { moved: 'you-moved', heard: 'it-heard-you', reached: 'it-reached-you', spiders: 'they-got-on-you', blind: 'it-heard-you' };
const CAUSE = { moved: 'YOU MOVED', heard: 'IT HEARD YOU', reached: 'IT REACHED YOU', spiders: 'THEY GOT ON YOU' };
let squishT = 0;
let baitNow = 0, lurchT = 0, goT = 0, bossFlared = false;
// the signal that you may cut again: a rising two-note chirp of its own
let beepCtx = null;
function goBeep() { audio.sfx('go_cue'); }   // a bright rising bell (severance/sfx/go_cue-1.mp3, audio/tools/make_dm_cues.py): never mistaken for the low falling freeze cue
// the big ones read as bosses: a named bar across the top for the toughest one in the fight, and a small bar over each head
const NAMES = { flayed: 'THE FLAYED', bloated: 'THE BLOATED', hollow: 'THE HOLLOW', gaunt: 'THE GAUNT', cantor: 'THE CANTOR', warden: 'THE WARDEN', scuttler: 'THE SCUTTLER', skitter: 'THE SKITTER', blind: 'THE BLIND ONE', armoured: 'TYPE Z' };
const _hp = new THREE.Vector3(), _ft = new THREE.Vector3();
function tough(dt) {
  if (!game || (game.phase !== 'fight' && game.phase !== 'dark')) return;
  let top = null;
  for (const m of game.monsters) {
    const d = KINDS[m.kind];
    if (d.small || d.swarm || (m.state !== 'coming' && m.state !== 'strike')) continue;
    const v = views.get(m.id);
    if (!v || v.dead || !v.root.visible || (v.vis ?? 1) < 0.6 || (game.phase === 'dark' && !m.lit)) continue;
    _hp.copy(v.root.position); _hp.y += d.height; _hp.project(camera); _ft.copy(v.root.position).project(camera);
    if ((_ft.y - _hp.y) * Hpx / 2 < Hpx * 0.2) continue;   // a name and a bar only for what is lit and at least a fifth of the picture tall
    if (!top || m.maxHp > top.maxHp) top = m;
    if (d.boss) continue;   // a boss has the one big bar across the top, not a second one over its head
    _hp.copy(v.root.position); _hp.y += d.height + 0.3; _hp.project(camera);
    if (_hp.z > 1 || Math.abs(_hp.x) > 1.2) continue;
    const x = (_hp.x + 1) / 2 * W, y = (1 - _hp.y) / 2 * Hpx, w = Math.min(W * 0.26, Math.max(Math.min(W, Hpx) * 0.12, W * 0.16 * (1 - _hp.z) * 14)), k = Math.max(0, m.hp / m.maxHp), h = Math.max(5, w * 0.07);
    g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(x - w / 2 - 2, y - 2, w + 4, h + 4);
    g.fillStyle = k > 0.5 ? '#c9361f' : k > 0.25 ? '#d98a1a' : '#e8d21f'; g.fillRect(x - w / 2, y, w * k, h);
  }
  if (top) nameBar(top);
}
function nameBar(top) {
  const u = Math.min(W, Hpx) / 100, boss = KINDS[top.kind].boss, bw = Math.min(W * (boss ? 0.7 : 0.5), 640), bh = u * (boss ? 2.6 : 1.9), bx = (W - bw) / 2, by = u * (boss ? 10 : 9) + (W < Hpx ? u * 8 : 0);   // on a portrait phone the bar drops below the hearts and the pause button
  text(NAMES[top.kind] || top.kind.toUpperCase(), W / 2, by - u * 1.4, u * (boss ? 4.6 : 3.4), boss ? '#ff5a4a' : '#e8dcc0', W * 0.8);
  g.fillStyle = 'rgba(0,0,0,.78)'; g.fillRect(bx - 3, by - 3, bw + 6, bh + 6);
  const k = Math.max(0, top.hp / top.maxHp);
  g.fillStyle = boss ? '#b3121a' : '#a8321c'; g.fillRect(bx, by, bw * k, bh);
  g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(bx, by, bw * k, bh * 0.35);
  g.fillStyle = 'rgba(0,0,0,.65)';
  for (let i = 1; i < top.maxHp; i++) g.fillRect(bx + bw * i / top.maxHp - 1, by, 2, bh);
  g.strokeStyle = boss ? '#e0b26a' : '#8d8472'; g.lineWidth = 2; g.strokeRect(bx - 3, by - 3, bw + 6, bh + 6);
}
// red frame and a number while you must keep still, GO and a green frame the moment you may cut
let greenSeen = store.get('greenSeen', false), greenT = 0;
function signal(dt, hold, cutting, windowed) {
  const m = Math.min(W, Hpx);
  g.save();
  if (hold !== null) {
    const th = Math.max(8, m * 0.035), a = 0.6 + 0.25 * Math.sin(T * 7);
    g.fillStyle = 'rgba(70,100,160,.2)'; g.fillRect(0, 0, W, Hpx);   // cold and still: the picture says it too, with the sound off
    g.strokeStyle = `rgba(214,20,26,${a})`; g.lineWidth = th * 2; g.strokeRect(0, 0, W, Hpx);
    const small = game?.monsters.some((q) => q.bphase === 'listen');   // the Blind One: the count sits at the top, off its face
    text(String(Math.max(1, Math.ceil(hold))), small ? W * 0.09 : W / 2, small ? Hpx * 0.42 : Hpx * 0.66, small ? m * 0.24 : m * 0.2, '#ff3a3a', W * 0.5);
    if (!small) text('STAY STILL. DO NOT CUT', W / 2, Hpx * 0.74, m * 0.05, '#ffd0d0', W * 0.9);
  } else if (goT > 0) {
    goT -= dt;
    const k = Math.max(0, goT / 1.1), pop = 1 + 0.5 * Math.max(0, (goT - 0.9) / 0.2);
    g.strokeStyle = `rgba(90,255,120,${0.35 + 0.65 * k})`; g.lineWidth = m * 0.08; g.strokeRect(0, 0, W, Hpx);
    g.fillStyle = `rgba(120,255,140,${0.22 * k})`; g.fillRect(0, 0, W, Hpx);
    g.globalAlpha = Math.min(1, k * 2.2);
    text('STRIKE!', W / 2, Hpx * 0.6, m * 0.2 * pop, '#8dff9b', W * 0.9);
    text('CUT NOW', W / 2, Hpx * 0.7, m * 0.05, '#e8ffe8', W * 0.9);
  } else if (cutting) {
    g.strokeStyle = 'rgba(90,255,120,.4)'; g.lineWidth = Math.max(4, m * 0.012) * 2; g.strokeRect(0, 0, W, Hpx);
    if (!greenSeen && !isEntering() && !banner) { greenT += dt; g.globalAlpha = Math.min(1, (3.2 - greenT) * 2); text('GREEN = SAFE TO CUT', W / 2, Hpx * 0.2, m * 0.05, '#c8ffd0', W * 0.9); g.globalAlpha = 1; if (greenT > 3.2) { greenSeen = true; store.set('greenSeen', true); } }   // said once, the first time the frame shows
    // while it is safe to swing in a fight that has holds in it, say so for the whole window
    if (windowed) { g.globalAlpha = 0.75 + 0.25 * Math.sin(T * 6); text('STRIKE', W / 2, Hpx * 0.9, m * 0.08, '#8dff9b', W * 0.5); }
  }
  g.restore();
}
const torch = new Torch({ camera, stage, world, dark: () => state === 'play' && game && game.phase === 'dark' });
const weapons = new Weapons({ camera, renderer });
const bend = new Bend();
let drawn = [], downAt = null;
function throwRing() {
  const r = game.ring();
  if (r === 'no') return false;
  if (swing) swing.touched = true;
  if (r === 'ring') weapons.use('ring');
  return true;
}
// the armoured sleeper (Type Z) can be cut, at the back of the neck, once you have crept up close
function neckRange() { return game.phase === 'creep' && game.enc && game.monsters.some((m) => KINDS[m.kind].armoured && m.mode === 'sleep') && game.enc.p > 0.7; }
function stabAt(x, y) {
  if (game.phase === 'creep' && !neckRange()) return;
  const targets = [];
  for (const v of views.values()) if (game.phase !== 'dark' || game.monsters.find((q) => q.id === v.id)?.lit) v.targets(targets, camera, W, Hpx);
  const hit = cutBy([x, y], [x + 1, y + 1], targets, touchDevice ? 0.7 : 0.35);
  if (!hit || game.cd.stab > 0) return;
  const v = views.get(hit.id), t = targets.find((q) => q.id === hit.id && q.zone === hit.zones[0]);
  v.cutAt = t.wa.clone().lerp(t.wb, 0.5);
  v.cutDir = camera.getWorldDirection(new THREE.Vector3()); v.cutScreen = null;
  v.impulse.copy(v.cutDir).multiplyScalar(3);
  const r = game.stab(hit.id, hit.zones.slice(0, 1));
  if (r !== 'no') weapons.use('spike', [x, y]);
}
const HEARD = ['I heard somebody...', 'I heard somebody scream.', 'Was that you?', 'I can hear you.'];
function onEvent(ev) {
  if (ev.type === 'creep' && KINDS[ev.m.kind].armoured) hintOnce('armoured', 'ARMOURED. CUT THE BACK OF THE NECK.');
  if ((ev.type === 'fight' || ev.type === 'still' || ev.type === 'creep' || ev.type === 'dark' || ev.type === 'jump' || ev.type === 'appear') && banner && banner.life === 3.2) banner = null;   // the place name is for the start of a floor only: it goes when the first thing comes
  switch (ev.type) {
    case 'floor': enterFloor(ev.floor); break;
    case 'scare': SCARES[ev.kind]?.(); break;
    case 'fight': case 'still': case 'creep':
      retireViews();
      fightFrame = frameFor(game.s);
      audio.setMood(ev.type === 'fight' ? 'fight' : null);
      if (ev.type === 'fight') audio.hush(0.55);
      break;
    case 'scream': audio.hush(8); audio.sfx('blackout'); break;
    case 'heard': {
      const line = pick(HEARD);
      api.lastLine = line;
      audio.speak(line);
      setTimeout(() => audio.sfx('laugh'), 1700);
      announce('', line, 3, '#d9cfb8');
      break;
    }
    case 'helped': announce('', 'Footsteps. Then a door unlocks ahead of you.', 3.4, '#d9cfb8'); audio.sfx('door'); break;
    case 'wrong': if (ev.screamed) { audio.speak('I heard somebody...'); setTimeout(() => audio.sfx('laugh'), 1500); announce('', 'That is not help.', 2.6, '#ffc2b0'); } break;
    case 'appear': if (ev.m.mode === 'still') { audio.cue('lights_cut'); lens.dark = 1.6; lens.darkHold = 0.4; setTimeout(() => audio.sfx('breath'), 220); setTimeout(() => { audio.sfx('jump', ev.m); shake = Math.max(shake, 0.1); navigator.vibrate?.(140); }, 480); } else audio.sfx('breath'); break;
    case 'jump':
      if (KINDS[ev.m.kind].swarm) break;
      if (ev.m.from === 'ceiling') {
        // claws on the ceiling, over your head, before it is anywhere near
        audio.sfx('turning', ev.m);
        setTimeout(() => audio.sfx('door'), 450);
        setTimeout(() => { shake = Math.max(shake, 0.16); audio.sfx('thud'); }, 880);   // it drops and lands
        navigator.vibrate?.([40, 70, 40, 70, 60]);
      }
      if (KINDS[ev.m.kind].boss && !ev.m.t) announce('THE WARDEN', '', 3);
      if (KINDS[ev.m.kind].armoured) hintOnce('armoured', 'ARMOURED. CUT THE BACK OF THE NECK.');
      if (ev.m.from === 'door-l' || ev.m.from === 'door-r') {
        const fr = fightFrame.at(0);
        world.door(fr.pos.clone().addScaledVector(fr.fwd, 3).addScaledVector(fr.right, ev.m.from === 'door-l' ? -2 : 2), true);
      }
      { const f = ev.m.from; if (f === 'door-l' || f === 'door-r') audio.cue('door_slam', ev.m); else if (f === 'side-l' || f === 'side-r') audio.cue('grip_stone', ev.m); else if (f === 'ceiling') { audio.cue('dust_creak', ev.m); setTimeout(() => audio.cue('land_thud', ev.m), 880); } else if (f === 'behind' || f === 'any') audio.cue('breath_behind', ev.m, { delay: 0.2 }); else if (f === 'vent' || f === 'wall' || f === 'low') audio.cue('dust_creak', ev.m); }
      audio.sfx('jump', ev.m);
      shake = Math.max(shake, 0.085);
      navigator.vibrate?.(110);
      break;
    case 'clang': audio.cue('clang', ev.m); audio.cue('spark', ev.m, { delay: 0.04 }); shake = Math.max(shake, 0.05); lens.hurt = Math.max(lens.hurt, 0); break;
    case 'neckcut': audio.cue('neck_cut', ev.m); shake = Math.max(shake, 0.16); slowT = 1.6; break;
    case 'stumble': audio.cue('grip_stone', ev.m); break;
    case 'blindlisten': audio.cue('blind_listen', ev.m); hintOnce('blind', 'IT IS BLIND. HOLD STILL WHILE IT LISTENS.'); break;
    case 'blindturn': if (!seenHints.has('blindcut')) { seenHints.add('blindcut'); store.set('hints', [...seenHints]); announce('CUT!', 'GREEN = SAFE TO CUT', 2.0, '#9dffb0'); } else announce('CUT!', '', 0.9, '#9dffb0'); break;
    case 'blindswing': audio.cue('blind_swing', ev.m); shake = Math.max(shake, 0.1); break;
    case 'lunge': if (!KINDS[ev.m.kind].swarm) audio.sfx('groan', ev.m); break;
    case 'spiders': announce('SPIDERS', mode === 'camera' ? 'swat them, or draw a circle with your hand' : 'swipe through them, or draw a circle', 2.6); audio.sfx('jump'); break;
    case 'ring':
      audio.sfx('burst');
      shake = Math.max(shake, 0.11);
      navigator.vibrate?.(140);
      for (const x of game.monsters) { const v = views.get(x.id); if (v && !v.dead && v.root.visible && !KINDS[x.kind].swarm) { gore.spray(v.root.position.clone().setY(1.1), new THREE.Vector3(0, 0.6, 0), 120, 1); v.flinch?.(['torso'], camera.getWorldDirection(new THREE.Vector3())); } }
      announce('', ev.kills > 1 ? 'x' + ev.kills : 'BACK', 1.1, '#c4141b');
      break;
    case 'nip': shake = Math.max(shake, 0.035); navigator.vibrate?.(30); break;
    case 'turning': audio.sfx('turning', ev.m); break;
    case 'wake': {
      audio.sfx('wake', ev.m);
      // it comes for where you are now, not for where you were when you started creeping
      const v = views.get(ev.m.id);
      if (v) { v.frame = fightFrame = frameFor(game.s); v.startAt = null; }
      break;
    }
    case 'leaves': audio.sfx('sniff', ev.m); break;
    case 'opening': audio.sfx('sniff', ev.m); goT = 1.1; goBeep(); break;
    case 'crept': announce('', 'It did not hear you.', 2.6, '#d9cfb8'); break;
    case 'dark':
      retireViews();
      fightFrame = frameFor(game.s);
      world.dark = true;
      audio.hush(2); audio.sfx('blackout'); audio.setMood('fight');
      announce('THE LIGHTS ARE OUT', mode === 'camera' ? 'find them with your hand' : touchDevice ? 'drag or tilt the torch. they stop in a light that moves' : 'keep the mouse moving. they stop in a light that moves', 4, '#d9cfb8');
      break;
    case 'recoil': audio.sfx('groan', ev.m); break;
    case 'lights': world.dark = false; audio.setMood('calm'); break;
    case 'taken': lens.dark = 1.4; break;
    case 'freeze': audio.hush(3.6); audio.sfx('freeze_cue'); break;
    case 'held': store.set('held', true); audio.sfx('sniff'); goT = 1.1; goBeep(); break;
    case 'bait':
      // tricks come from the monster alone (a head turning, a lurch): the game's own words and strike sound never lie
      if (ev.kind === 'turn') audio.sfx('turning', ev.m);
      else { lurchT = 0.55; audio.sfx('jump'); shake = Math.max(shake, 0.07); navigator.vibrate?.(90); }
      break;
    case 'miss': announce('', 'missed. it heard that', 1.1, '#8d8472'); break;
    case 'hurt':
      lens.bump(0.6);
      wound(ev);
      if (KINDS[ev.m.kind].blind) { if (++blindCuts === 1) announce('', 'KEEP CUTTING', 1.6, '#d9cfb8'); } else if (game.strict && ev.zones.every((z) => z === 'torso') && ++bodyCuts === 2) announce('', 'the body barely feels it. take the head', 2.6, '#d9cfb8');
      break;
    case 'kill': {
      lens.bump(1);
      if (KINDS[ev.m.kind].swarm) { if (T - squishT > 0.09) { squishT = T; audio.sfx('cut', ev); } break; }
      wound(ev); audio.sfx('die', ev.m);
      const v = views.get(ev.m.id);
      if (v && v.def.bursts) {
        const p = v.point ? v.point() : v.root.position.clone().setY(1.1);
        for (const d of [[1, 0.6, 0], [-1, 0.6, 0], [0, 1, 0], [0, 0.4, 1], [0, 0.4, -1]]) gore.spray(p, new THREE.Vector3(...d), 200, 1.4);
        lens.splash(W, Hpx, 50, gore.blood);
        audio.sfx('burst', ev.m);
      }
      break;
    }
    case 'warned': announce('IT SAW THAT', mode === 'dev' ? 'finger off the screen until it goes' : 'keep still until it goes', 1.6, '#e8dcbe'); banner.now = true; shake = Math.max(shake, 0.08); navigator.vibrate?.(140); audio.sfx('breath'); break;
    case 'bite':
      audio.sfx('bite');
      lens.hit(W, Hpx, gore.blood);
      if (SLAM[ev.cause]) { banner = null; words.slam(SLAM[ev.cause]); }
      shake = 0.24;
      world.blackout = Math.max(world.blackout, 0.55);
      navigator.vibrate?.([180, 60, 260]);
      break;
    case 'clear': audio.setMood('calm'); break;
    case 'dead': audio.setMood(null); audio.sfx('dead'); world.blackout = 3.5; overTimer = 2.4; break;
    case 'won': audio.setMood(null); audio.sfx('won'); overTimer = 0.6; break;
    case 'descend': downTimer = 0.4; break;
  }
}

// ---- what is painted over the picture ----
function meter(x, y, w, h, v, limit, label, u) {
  g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x, y, w, h);
  g.fillStyle = v > limit ? '#c4141b' : '#8d8f86'; g.fillRect(x, y, w * Math.min(1, v), h);
  g.fillStyle = 'rgba(217,207,184,.8)'; g.fillRect(x + w * limit, y - 2, 2, h + 4);
  g.textAlign = 'left'; g.font = `400 ${u * 2.6}px Chakra Petch,sans-serif`; g.fillStyle = '#8d8472'; g.fillText(label, x, y - u * 0.8);
}
let sensed = { motion: 0, noise: 0 };
function drawHud(dt) {
  const u = Math.min(W, Hpx) / 100;
  if (game && (state === 'play' || state === 'pause')) {
    for (let i = 0; i < MAX_HP; i++) {
      g.fillStyle = i < game.hp ? '#e3161e' : 'rgba(207,198,176,.3)';
      g.save(); g.translate(20 + i * u * 5.0, 20); g.rotate(-0.12);
      g.fillRect(0, 0, u * 2.4, u * 9);
      g.restore();
    }
    const ph = game.phase, e = game.enc, y = Hpx * 0.2;
    words.draw(g, W, Hpx, state === 'play' ? dt : 0, u, text);
    for (let i = 0; i < MAX_HP; i++) {
      // the hearts again, on top of the letterbox
      g.fillStyle = i < game.hp ? '#e3161e' : 'rgba(207,198,176,.3)';
      g.save(); g.translate(20 + i * u * 5.0, 20); g.rotate(-0.12); g.fillRect(0, 0, u * 2.4, u * 9); g.restore();
    }
    const hush = mode === 'dev' ? 'finger off the screen' : game.mic ? 'do not make a sound' : '';
    if ((ph === 'fight' || ph === 'dark') && game.freeze?.on) {
      words.hold('dont-move', game.freeze.grace > 0 ? 1 : 1 - game.freeze.t / game.freeze.hold, hush);
    } else if (ph === 'still' && e) {
      const mon = game.monsters.find((m) => m.id === e.id);
      if (mon.state === 'staring' && mon.t > 1.0) words.hold('dont-move', 1 - e.t / e.hold, hush);   // after the lights are back and it has been seen
      else if (mon.state === 'opening') words.hold('now');
      else if (mon.state === 'leave') words.hold('leaving');
    } else if (ph === 'creep' && e) {
      if (e.look === 'looking') words.hold('freeze');
      else if (e.look === 'turning') words.hold('waking');
      else if (!banner) {
        text('IT IS ASLEEP', W / 2, y, u * 10, '#d9cfb8', W * 0.9);
        text(mode === 'camera' ? 'creep: move slowly, make no sound' : 'hold the screen to creep. let go to freeze', W / 2, y + u * 6.5, u * 3.6, '#8d8472', W * 0.9);
      }
      // with a word up, the bar drops to the foot of the screen, clear of the lettering
      const by = e.look === 'asleep' ? y + u * 10 : Hpx * 0.885;
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(W * 0.25, by, W * 0.5, u * 1.3);
      g.fillStyle = '#d9cfb8'; g.fillRect(W * 0.25, by, W * 0.5 * e.p, u * 1.3);
    } else if (ph === 'fight' && mode === 'dev' && !game.stats.limbs && !game.stats.kills && !isEntering() && !game.monsters.some((m) => KINDS[m.kind].blind) && game.monsters.some((m) => m.state === 'coming' || m.state === 'strike')) {
      text('swipe across it to cut', W / 2, W < Hpx ? Hpx * 0.14 : Hpx - u * 6, u * 4.2, '#d9cfb8', W * 0.6);
    } else if (ph === 'scream' && e) {
      const p = 1 + Math.sin(T * (reduce ? 2 : 7)) * 0.03;
      text('SCREAM FOR HELP', W / 2, y, u * 13 * p, '#c4141b', W * 0.92);
      text(Math.ceil(e.limit - e.t) + '', W / 2, y + u * 17, u * 16, '#d9cfb8', W * 0.9);
      if (mode === 'dev') text('hold "Make noise"', W / 2, y + u * 24, u * 3.6, '#8d8472', W * 0.9);
    }
    {
      let hold = null;
      if ((ph === 'fight' || ph === 'dark') && game.freeze?.on) hold = game.freeze.grace > 0 ? game.freeze.hold : game.freeze.hold - game.freeze.t;
      else if (ph === 'fight' && game.monsters.some((q) => q.bphase === 'listen')) { const b = game.monsters.find((q) => q.bphase === 'listen'); hold = Math.max(0.1, 2.4 - b.bt); }
      else if (ph === 'still' && e) { const mn = game.monsters.find((q) => q.id === e.id); if (mn && mn.state === 'staring' && mn.t > 1.0) hold = e.hold - e.t; }
      if (state === 'play') tough(dt);
      if (state === 'play') { const cut = (ph === 'fight' || ph === 'dark') && game.monsters.some((q) => q.state === 'coming' || q.state === 'strike'); signal(dt, hold, cut, cut && !!game.freeze); }
    }
    if (ph === 'still' || ph === 'creep' || ph === 'scream' || (ph === 'walk' && sensed.noise > 0.15)) {
      const mw = Math.min(W * 0.34, u * 42), my = Hpx - (mode === 'dev' ? u * 24 : 24);
      if (ph === 'still' || ph === 'creep') meter(16, my - u * 7, mw, u * 1.5, sensed.motion, ph === 'creep' && e && e.look !== 'looking' ? 0.72 : 0.34, 'MOVEMENT', u);
      if (game.mic) meter(16, my, mw, u * 1.5, sensed.noise, ph === 'scream' ? 0.78 : 0.38, 'SOUND', u);
    }
    const over = state === 'play' && overhead();   // said once for each, for two seconds: then it is in the way of what it points at
    if (over && (over.told = (over.told || 0) + (T - (over.toldAt ?? T))) < 2) words.hold('above-you');
    if (over) over.toldAt = T;
    if (state === 'play' && api.waiting) text('...loading what is next', W / 2, Hpx * 0.93, u * 3.6, '#8d8472', W * 0.8);
    hooks.hud(g, W, Hpx, u, T);
    if (state === 'play' && (ph === 'fight' || ph === 'dark') && !game.freeze?.on) weapons.hud(g, W, Hpx, u, game, mode);
  }
  if (banner) {
    const entering = isEntering();
    const lettersUp = !banner.now && (words.hit || words.key || entering);   // the big 3D letters own the top of the screen and an entrance owns the picture: the line waits for them
    if (!lettersUp) banner.t += dt;
    if (banner && (banner.t > banner.life || (banner.hint && game?.enc && game.enc.p > 0.3))) banner = null;
    else if (!lettersUp) {
      g.globalAlpha = Math.min(1, banner.t * 3, (banner.life - banner.t) * 2.5);
      if (banner.big) text(banner.big, W / 2, Hpx * 0.2, u * 13, banner.color, W * 0.9);
      const low = !banner.big && mode === 'dev' && W > Hpx;   // sideways the foot of the screen is shared with the weapons and the noise button
      if (banner.small) text(banner.small, W * (low ? 0.4 : 0.5), Hpx * (banner.big ? 0.2 : 0.91) + (banner.big ? u * 8 : 0), u * 5, banner.color, W * (low ? 0.46 : 0.92));
      g.globalAlpha = 1;
    }
  }
}

// ---- loop ----
function threatYaw(forward) {
  if (!game) return 0;
  let best = null;
  for (const m of game.monsters) if (!KINDS[m.kind].swarm && ['coming', 'strike', 'staring', 'opening', 'asleep'].includes(m.state) && (!best || m.u > best.u)) best = m;
  if (!best && game.monsters.some((m) => KINDS[m.kind].swarm && m.state !== 'dead')) return 0;   // a swarm fills the corridor: look down the middle of it
  const v = best && views.get(best.id);
  if (!v || !v.root.visible) return game.phase === 'fight' ? lookYaw : 0;
  const dx = v.root.position.x - camera.position.x, dz = v.root.position.z - camera.position.z;
  let a = Math.atan2(forward.x, forward.z) - Math.atan2(dx, dz);
  a = Math.atan2(Math.sin(a), Math.cos(a));
  const k = best.state === 'asleep' ? 0.55 : 1;
  return Math.max(-0.8, Math.min(0.8, -a * k));
}
function moveCamera(dt) {
  const s = game ? game.s : titleS();
  const f = world.frameAt(s);
  const creeping = game && game.phase === 'creep';
  const walking = game && ((game.phase === 'walk' && game.hold <= 0) || (creeping && game.enc.look === 'asleep' && sensed.motion > 0.06));
  bob += dt * (walking ? (creeping ? 3.6 : 6.4) : 1.6);
  const amp = walking ? (creeping ? 0.02 : 0.035) : 0.012;
  if (walking && !creeping && state === 'play' && (stepT -= dt) <= 0) { stepT = 0.7; audio.sfx('step'); }
  const eye = EYE - (creeping ? 0.3 : 0) + Math.sin(bob) * amp;
  camera.position.copy(f.pos).addScaledVector(f.right, Math.cos(bob * 0.5) * amp * 0.7);
  camera.position.y += (eye - camera.position.y);
  const look = world.frameAt(Math.min(world.length, s + 1.6)).fwd.lerp(f.fwd, 0.35).normalize();
  lookYaw += (threatYaw(look) - lookYaw) * Math.min(1, dt * 5);
  look.applyAxisAngle(camera.up, lookYaw);
  const fall = game && game.phase === 'dead' ? 1 : 0;
  // for a moment after a kill, the head follows the body down
  let watch = 0;
  for (const v of views.values()) if (v.rag && v.deadT < 2.6) watch = Math.max(watch, Math.sin(Math.min(1, v.deadT / 2.6) * Math.PI) * 0.42);
  lookDown += (watch - lookDown) * Math.min(1, dt * 4);
  // small ones come in under the line of sight: the head drops to find them
  let low = 0;
  for (const v of views.values()) if (v.def.small && !v.dead && v.root.visible && v.root.position.y < 1.4) {
    const d = Math.hypot(v.root.position.x - camera.position.x, v.root.position.z - camera.position.z);
    low = Math.max(low, Math.min(0.42, Math.atan2(1.15, Math.max(1.2, d)) * 0.62));
  }
  lookLow += (low - lookLow) * Math.min(1, dt * 4);
  // and one on the ceiling is above it: the head tips back far enough to see it coming
  const above = overhead();
  let up = 0;
  if (above) {
    const d = Math.hypot(above.root.position.x - camera.position.x, above.root.position.z - camera.position.z);
    up = Math.min(0.5, Math.atan2(above.root.position.y - eye, Math.max(1.5, d)) * 0.85);
    lookLow *= 0.5;
  }
  lookUp += (up - lookUp) * Math.min(1, dt * 3.5);
  camera.lookAt(camera.position.x + look.x, eye - (creeping ? 0.16 : 0.03) - Math.max(lookDown, lookLow) + Math.tan(lookUp) + fall * 0.9, camera.position.z + look.z);
  camera.rotateZ(fall * 0.5);
  if (shake > 0.002) {
    const sk = camShake(shake / 2, 0.06);
    camera.rotateX(sk[0]); camera.rotateY(sk[1]);
    shake *= Math.exp(-dt * 6.5);
  }
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const step = quality.frame(now - last, state === 'play' && !prewarm.gate);
  if (step !== sharp && (state !== 'play' || !game || game.phase === 'walk' || game.phase === 'clear')) { sharp = step; resize(); }   // a new size costs 0.2 s once: never with a creature in front of you
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tick(dt, now);
}
function tick(real, now) {
  T += real;
  const frozen = state === 'pause';
  // hit-stop: for a few frames after the blade bites, the world nearly stops
  let dt = real;
  if (hitStop > 0) { hitStop -= real; dt = real * 0.08; }
  // and a kill is watched in slow motion for a moment, so you see it fall
  else if (slowT > 0) { slowT -= real; dt = real * (0.42 + 0.58 * Math.max(0, 1 - slowT / 0.5)); }
  hooks.frame(real, now);
  if (state === 'play') {
    if (baitNow > 0) baitNow -= real;
    if (lurchT > 0) lurchT -= real;
    if (swing && !dev.down && T - swing.t > 0.25) endSwing();
  }
  if (game && state === 'play') {
    sensed = senses(real);
    api.waiting = !arrived();
    const pace = teach(real);
    if (!api.hold?.() && !api.waiting) game.step(dt * pace);
  }
  else hand.show(null);
  if (game) {
    for (const ev of game.drain()) onEvent(ev);
    if (overTimer > 0 && state === 'play' && (overTimer -= real) <= 0) showOver(game.phase === 'won');
    if (downTimer > 0 && state === 'play' && (downTimer -= real) <= 0) showDescend(game.floor + 1);
  }
  if (!frozen) {
    moveCamera(dt);
    world.near = 99;
    for (const v of views.values()) {
      if (v.dead || !v.root.visible || v.def.swarm) continue;
      const d = v.root.position.distanceTo(camera.position) - 0.6;
      if (d < world.near) { world.near = d; world.nearPos.copy(v.root.position); }
    }
    if (world.dark && (!game || game.phase !== 'dark')) world.dark = false;
    weapons.update(dt);
    torch.update(dt, !!world.dark, mode === 'camera' ? api.cameraMode?.body?.hands : null);
    if (game) game.torchStill = torch.still;
    if (game && game.phase === 'dark') for (const m of game.monsters) {
      const v = views.get(m.id);
      m.lit = !!(v && !v.dead && v.root.visible && torch.lights(v.root.position.clone().setY(v.root.position.y + 0.4)));
    }
    world.update(dt, T);
    gore.update(dt);
    if (!game || prewarm.gate || game.phase === 'walk') gore.sortWalls();
    prewarmStep(performance.now());
    if (game && fightFrame) {
      for (const m of game.monsters) if (!views.has(m.id)) { views.set(m.id, viewFor(m, fightFrame)); break; }   // one body per frame: building a view (and, the first time for a kind, measuring its reach, 6-20 ms) never lands on one frame together with the others
    }
    for (const [id, v] of views) {
      const m = game && game.monsters.find((x) => x.id === id);
      v.held = !!(game && game.freeze?.on);
      v.lurch = lurchT > 0 ? Math.sin((0.55 - lurchT) / 0.55 * Math.PI) : 0;
      v.update(m, camera, dt, game && game.enc);
      if (v.gone) { v.dispose(); views.delete(id); }
    }
    // a boss coming in: its rim light flares, then settles, so a light seems to sweep over it
    const boss = [...views.values()].some((v) => v.def?.boss && !v.dead && v.root.visible);
    if (boss && !bossFlared) { bossFlared = true; rimBoost.value = 3.4; lens.bump(0.5); }
    else if (!boss) bossFlared = false;
    rimBoost.value += (1 - rimBoost.value) * (1 - Math.exp(-dt * 1.4));
    for (const v of bodies) v.update(null, camera, dt, null);
    if (eyes && eyes.group.visible) {
      eyes.t += dt;
      const blink = eyes.t > eyes.life * 0.55 && eyes.t < eyes.life * 0.62;
      eyes.mat.opacity = blink ? 0 : Math.min(1, eyes.t * 2.5, (eyes.life - eyes.t) * 5);
      if (eyes.t > eyes.life) eyes.group.visible = false;
    }
    renderer.toneMappingExposure = EXPOSURE;
    greet(dt);
    if (figure) {
      figure.t += dt;
      const f = figure.frame.at(Math.min(5.5, figure.frame.room)), at = crossing(figure.t), x = at.x;
      if (at.dark > figure.dark) { figure.dark = at.dark; world.blackout = Math.max(world.blackout, CROSS.dark); }
      figure.view.root.visible = at.seen;
      if (at.seen) { const lit = Math.min(1, world.flashLevel * 2); renderer.toneMappingExposure *= 1 + CROSS.bright * lit; rimBoost.value = Math.max(rimBoost.value, 1 + 0.6 * lit); }   // with the light, so the dark before and after stays black; a dip of the torch does not take it away
      figure.view.root.position.copy(f.pos).addScaledVector(f.right, x);
      figure.view.root.rotation.y = Math.atan2(f.right.x, f.right.z);
      figure.view.actor.update(dt);
      figure.view.dt = dt; figure.view.liftFloor();
      if (at.gone) { figure.view.dispose(); figure = null; }
    }
  }
  if (drawing) renderer.render(scene, camera);
  g.setTransform(glass, 0, 0, glass, 0, 0);
  g.clearRect(0, 0, W, Hpx);
  if (state === 'calib' || state === 'camtut') { hooks.hud(g, W, Hpx, Math.min(W, Hpx) / 100, T); lens.draw(g, W, Hpx, real, T, MAX_HP); return; }
  lens.draw(g, W, Hpx, frozen ? 0 : real, T, game ? game.hp : MAX_HP);
  if (!game && drawing && now - lastTouch > 300) rehearse(now);
  drawHud(frozen ? 0 : real);
}

const api = {
  game: null, hooks, store, $, params, DEV, touchDevice, audio, gore, lens, world, camera, scene, mic, text,
  bake, show, announce, newGame, setPause, toTitle, stroke, tick, torch, weapons, throwRing, words,
  playSwipe: () => { way = 'swipe'; torch.ask(); newGame('dev'); },
  get state() { return state; }, set state(v) { state = v; },
  get mode() { return mode; }, get views() { return views; }, get bodies() { return bodies; }, get eyes() { return eyes; },
  get size() { return { W, H: Hpx }; }, get renderer() { return renderer; },
};
window.__sev = api;

// the graphics device can be lost (a busy or crashing GPU): put the level back, once, with the floor kept
stage.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  const last = store.get('lostAt', 0);
  if (Date.now() - last < 30000) return;
  store.set('lostAt', Date.now());
  if (game) store.set('resume', { floor: game.floor, t: Date.now() });
  location.reload();
});
resize();
toTitle();
// ?go=2 opens the content warning already set to swipe play on that floor: one tap, no menu (the warning stays, it is a safety page)
if (params.has('go')) { const t = setInterval(() => { if (api.loaded) { clearInterval(t); torch.ask(); way = 'swipe'; state = 'warn'; show('warn'); } }, 300); }
requestAnimationFrame(frame);
// ---- loading. Play needs very little: the walk's first walls and one body. The rest arrives behind the game, in the
// order it will be wanted, and if the player ever outruns it the walk waits a moment for it.
const bar = $('loadbar').firstElementChild;
let progress = 0;
function track(promises) {
  let done = 0;
  return Promise.all(promises.map((q) => q.then((v) => {
    progress = ++done / promises.length;
    bar.style.transform = `scaleX(${0.08 + 0.92 * progress})`;
    if (!api.ready) $('play').textContent = $('play-swipe').textContent = 'Loading ' + Math.round(progress * 100) + '%';
    return v;
  })));
}
function refresh() {
  // new walls or furniture have arrived: put them up, unless something is happening right now
  if (!game || game.phase === 'walk' || game.phase === 'clear') world.build(game ? game.plan : FLOORS[0]);
  else setTimeout(refresh, 700);
}
async function theRest() {
  const Z = world.zones;
  await Promise.all([need(['spider', 'spiderBone', 'spiderSac']), needStump(), loadBlood().then(async () => { gore.ready(); await bake.send(gore.uniforms.uMap.value); warmSplats(gore.blood); }).catch((e) => console.warn('no blood picture, the walk goes on without it', e)), weapons.load(), world.loadDoor(), Z.propsFor('ward')]);
  api.firstBatch = true;
  refresh();
  audio.start();
  await Promise.all([world.interior.load(), Z.storiesFor(FLOORS[0]), torch.load(), need(['skitter', 'scuttler', 'worm', 'crawler', 'hollow', 'warden'])]);   // the Warden's model comes with the first floor's, long before floor three
  refresh();
  await Promise.all([Z.storiesFor(FLOORS[1]), Z.storiesFor(FLOORS[2]), Z.surfacesFor('brick'), Z.surfacesFor('rust'), Z.propsFor('brick'), Z.propsFor('rust'), need(['bloated', 'gaunt', 'cantor'])]);
  await Promise.all([Z.surfacesFor('hive'), Z.surfacesFor('bone'), Z.propsFor('hive'), Z.propsFor('bone'), Z.propsFor('throne'), need(['warden'])]);
  refresh();
  api.loaded = true;
}
// is what the next stretch needs here yet?
const SMALL = Object.keys(KINDS).filter((k) => KINDS[k].small && !KINDS[k].swarm);
function arrived() {
  if (prewarm.gate) return false;   // the cover is up: the floor has not started
  if (api.loaded || !game) return true;
  if (game.phase !== 'walk') return true;
  const at = game.s + 6, f = world.frameAt(Math.min(world.length, at)).pos;
  const theme = world.cellTheme.get(Math.round(f.x / 4) + ',' + Math.round(f.z / 4));
  if (theme && (THEMES[theme].kit ? !world.interior.kit : !world.zones.surf[theme])) return false;
  const b = game.plan.beats[game.beat];
  if (!b || b.at - game.s > 1.5) return true;
  const kinds = new Set((b.fight || []).map((x) => x.kind));
  for (const x of [b.still, b.creep, b.scream]) if (x) kinds.add(x.kind);
  if (b.dark) SMALL.forEach((k) => kinds.add(k));
  if (b.spiders) { kinds.add('spider'); if (!have('spiderBone') || !have('spiderSac')) return false; }
  for (const k of kinds) if (!have(KINDS[k].model)) return false;
  return true;
}
track([modelsReady(), world.zones.surfacesFor('ward'), new Promise((r) => { const im = new Image(); im.onload = im.onerror = r; im.src = 'ui/logo.png'; })]).then(() => {
  world.build(game ? game.plan : FLOORS[0]);
  bake(scene).then(() => { drawing = true; });
  api.ready = true;
  $('loadbar').hidden = true;
  // Play is live as soon as the files are in (12-30): the buttons used to stay grey at 'Loading 100%' for 5 to 11 s until the first creature was drawn, and the longest stall still came after that.
  // The creatures are drawn while the player reads the warning and the how-to; what is still missing then is behind the floor's own cover (openGate).
  $('play').disabled = $('play-swipe').disabled = false; $('play').textContent = 'Play with camera'; $('play-swipe').textContent = 'Play with swipe';
  theRest().catch((e) => console.error(e));
}).catch((e) => {
  console.error(e);
  $('loadbar').hidden = true;
  $('play').textContent = 'Could not load. Refresh.';
  $('play-swipe').hidden = true;
});

import('./camera.js').then((m) => m.install(api)).catch((e) => console.warn('camera controls:', e));
