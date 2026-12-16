// SEVERANCE PACKAGE: the page. Renderer, loop, HUD, screens, and dev-mode tapping. Camera control is in camera.js.
import * as THREE from 'three';
import { Game, FLOORS, KINDS, MAX_HP, MAG, RELOAD_TIME, SWIPE_WINDUP, aimAt } from './core.js';
import { World, EYE } from './world.js';
import { MonsterView, ready as modelsReady, MODELS } from './monsters.js';
import { Gore, Lens } from './fx.js';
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
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas: stage, antialias: !touchDevice, powerPreference: 'high-performance' });
} catch (e) {
  $('play').textContent = 'This browser has no 3D';
  throw e;
}
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 60);
const world = new World(scene, camera, touchDevice);
const gore = new Gore(scene);
const lens = new Lens();

let soundOn = store.get('sound', true);
let reduce = store.get('reduce', matchMedia('(prefers-reduced-motion: reduce)').matches);
gore.setBlood(store.get('blood', true));
world.reduce = lens.reduce = reduce;
audio.setEnabled(soundOn);
for (const t of ['pointerdown', 'keydown', 'touchend']) addEventListener(t, () => audio.unlock(), { capture: true });

let W = 1, Hpx = 1, dpr = 1;
function resize() {
  W = Math.max(1, innerWidth); Hpx = Math.max(1, innerHeight);
  dpr = Math.min(devicePixelRatio || 1, touchDevice ? 1.5 : 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(W, Hpx, false);
  camera.aspect = W / Hpx;
  camera.fov = W < Hpx ? 78 : 62;
  camera.updateProjectionMatrix();
  lensCanvas.width = Math.round(W * dpr); lensCanvas.height = Math.round(Hpx * dpr);
}
addEventListener('resize', resize);

// state: title, warn, needcam, calib, play, pause, memo, over
let state = 'title', game = null, mode = 'dev';
let views = new Map(), fightFrame = null, figure = null;
let shake = 0, bob = 0, T = 0, roll = 0, rollTarget = 0, dip = 0, dipTarget = 0, side = 0, sideTarget = 0;
let subtitle = null, banner = null, overTimer = 0, memoTimer = 0, stepT = 0;
const marks = [];          // where recent shots went, for the muzzle star
let eyes = null;           // a pair of eyes a long way down the corridor, when there is one
let lookYaw = 0;           // how far the head has turned to face whatever is coming
let devDodge = { d: null, t: 0 };
const hooks = { aim: () => null, frame: () => {}, hud: () => {}, leave: () => {}, begin: () => {} };

function show(id) {
  for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== id;
  $('pausebtn').hidden = state !== 'play';
  $('devbar').hidden = !(state === 'play' && mode === 'dev');
}
function say(text, life = 2.6) { subtitle = { text, t: 0, life }; }
function announce(big, small, life = 2.6, color = '#c4141b') { banner = { big, small, t: 0, life, color }; }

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
function clearViews() {
  for (const v of views.values()) v.dispose();
  views.clear();
  if (figure) { figure.view.dispose(); figure = null; }
}

function frameFor(s) {
  return { s, room: world.length - s - 0.4, at: (d) => world.frameAt(s + d) };
}

function enterFloor(floor) {
  clearViews();
  gore.clear(); lens.clear();
  world.build(FLOORS[floor]);
  announce('FLOOR ' + FLOORS[floor].number, FLOORS[floor].name, 3.4, '#d9cfb8');
  audio.setMood('calm');
}

function newGame(m) {
  mode = m;
  const floor = Math.max(0, Math.min(FLOORS.length - 1, (+params.get('floor') || 1) - 1));
  game = new Game({ seed: (Math.random() * 1e9) | 0, floor: DEV ? floor : 0, ease: m === 'dev' ? 1 : 1.3 });
  api.game = game;
  state = 'play'; show(null);
  subtitle = banner = null; overTimer = memoTimer = 0;
  hooks.begin(game);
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
  state = 'title'; game = null; api.game = null;
  clearViews();
  gore.clear(); lens.clear();
  world.build(FLOORS[0]);
  hooks.leave();
  audio.suspend(false);
  audio.setMood('calm');
  show('title');
  const b = store.get('best', 0);
  $('best').textContent = b ? 'Furthest anyone on this device has made it: floor ' + b : '';
}

// ---- shooting ----
const ray = new THREE.Raycaster();
function fireAt(x, y, assist) {
  if (!game || state !== 'play') return null;
  ray.setFromCamera(new THREE.Vector2(x / W * 2 - 1, -(y / Hpx * 2 - 1)), camera);
  const targets = [];
  for (const v of views.values()) v.targets(targets);
  const hit = aimAt(ray.ray.origin.toArray(), ray.ray.direction.toArray(), targets, assist);
  const res = game.shoot(hit);
  if (res === 'hit' || res === 'kill' || res === 'miss') {
    marks.push({ x, y, t: 0 });
    world.muzzle.intensity = reduce ? 8 : 34;
    lens.white = 1;
    shake = Math.max(shake, 0.035);
  }
  if (res === 'dry' && mode === 'camera') say('EMPTY. Drop your hand to reload.', 1.6);
  return res;
}

if (DEV) {
  stage.addEventListener('pointerdown', (e) => {
    if (state !== 'play' || mode !== 'dev') return;
    fireAt(e.clientX, e.clientY, touchDevice ? 1 : 0.6);
  });
  $('dev-reload').addEventListener('click', () => game?.reload());
  for (const b of document.querySelectorAll('[data-dodge]')) {
    b.addEventListener('click', () => { devDodge = { d: b.dataset.dodge, t: 2.2 }; });
  }
}
addEventListener('keydown', (e) => {
  if (e.code === 'KeyF' && !e.repeat) {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') setPause(true); else if (state === 'pause') setPause(false); }
  if (!DEV || state !== 'play' || mode !== 'dev') return;
  if (e.code === 'KeyR') game.reload();
  const d = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyS: 'duck', ArrowDown: 'duck' }[e.code];
  if (d) devDodge = { d, t: 2.2 };
});
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') setPause(true); });

// ---- screens ----
function paintOptions() {
  for (const id of ['opt-blood', 'opt-blood2']) $(id).textContent = 'Blood: ' + (gore.blood ? 'on' : 'off');
  for (const id of ['opt-sound', 'opt-sound2']) $(id).textContent = 'Sound: ' + (soundOn ? 'on' : 'off');
  for (const id of ['opt-flash', 'opt-flash2', 'warn-flash']) $(id).textContent = 'Flashing: ' + (reduce ? 'reduced' : 'full');
}
for (const id of ['opt-blood', 'opt-blood2']) $(id).onclick = () => { gore.setBlood(!gore.blood); store.set('blood', gore.blood); if (!gore.blood) lens.drops = []; paintOptions(); };
for (const id of ['opt-sound', 'opt-sound2']) $(id).onclick = () => { soundOn = !soundOn; store.set('sound', soundOn); audio.setEnabled(soundOn); paintOptions(); };
for (const id of ['opt-flash', 'opt-flash2', 'warn-flash']) $(id).onclick = () => { reduce = !reduce; world.reduce = lens.reduce = reduce; store.set('reduce', reduce); paintOptions(); };
paintOptions();

$('play').onclick = () => { state = 'warn'; show('warn'); };
$('warn-back').onclick = () => toTitle();
$('warn-go').onclick = () => {
  if (DEV) return newGame('dev');
  state = 'needcam'; show('needcam');
};
$('cam-back').onclick = () => toTitle();
$('resume').onclick = () => setPause(false);
$('pausebtn').onclick = () => setPause(true);
$('quit').onclick = () => toTitle();
$('home').onclick = () => toTitle();
$('again').onclick = () => {
  if (game && game.phase === 'dead') { game.retry(); state = 'play'; show(null); }
  else newGame(mode);
};
$('memo-go').onclick = () => { game.nextFloor(); state = 'play'; show(null); };

const EPITAPHS = ['"Your laptop will self-wipe in nine seconds. So will you."', '"We have decided to go in a different direction. Down."', '"Please return your badge, your lanyard and your jaw."', '"You will be remembered as a line item."', '"HR reminds you that dying on company property voids your dental."'];
function showOver(won) {
  state = 'over'; show('over');
  const s = game.stats, floor = FLOORS[game.floor];
  if (floor.number > store.get('best', 0)) store.set('best', floor.number);
  $('over-head').textContent = won ? 'You got your severance' : 'Terminated';
  $('over-why').textContent = won ? 'The CEO is dead again. The lift is waiting. It is going down, and you are not alone in it.' : 'You were let go on floor ' + floor.number + ', ' + floor.name + '.';
  const acc = s.shots ? Math.round(s.hits / s.shots * 100) : 0;
  const rows = [s.kills + ' former colleagues re-terminated', s.headshots + ' headshots', acc + '% accuracy', s.dodges + ' swings dodged'];
  if (api.fearLine) rows.push(api.fearLine());
  $('over-stats').replaceChildren(...rows.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  $('over-quote').textContent = pick(EPITAPHS);
  $('again').textContent = won ? 'Apply again' : 'Come back from the dead';
}
function showMemo(next) {
  state = 'memo'; show('memo');
  const f = FLOORS[next];
  $('memo-head').textContent = f.memo[0];
  $('memo-body').textContent = f.memo[1];
  $('memo-go').textContent = 'Take the lift to ' + f.number;
  audio.sfx('lift');
  audio.setMood('calm');
}

// ---- game events ----
const SCARES = {
  breath() { audio.hush(3.2); audio.sfx('breath'); },
  whisper() { audio.hush(2.4); audio.sfx('whisper'); },
  printer() { audio.sfx('printer'); shake = Math.max(shake, 0.02); },
  door() {
    const f = world.frameAt(game.s + 3.5);
    const d = world.door(f.pos, true);
    audio.hush(3); audio.sfx('door');
    if (d) setTimeout(() => { d.target = 0; d.speed = 14; }, 1400);
  },
  eyes() { showEyes(2); audio.hush(2.8); audio.sfx('whisper'); },
  fakeout() {
    // everything a jump scare does, with nobody there
    world.door(world.frameAt(game.s + 3).pos, true);
    audio.hush(3.4); audio.sfx('jump');
    lens.gust(W, Hpx, 22);
    shake = Math.max(shake, 0.07);
    navigator.vibrate?.(120);
    setTimeout(() => audio.sfx('breath'), 1300);
  },
  blackout() { world.blackout = 2.3; audio.hush(3); audio.sfx('blackout'); navigator.vibrate?.(80); },
  figure() {
    // something crosses the corridor at the edge of the light, and is gone
    const fr = frameFor(game.s);
    const mon = { id: -1, kind: 'temp', from: 'dark', lane: 0, u: 0, state: 'coming', t: 0, lost: {} };
    const view = new MonsterView(scene, mon, fr, world);
    view.root.visible = true;
    view.play('walk', 1.5);
    figure = { view, t: 0, frame: fr };
    audio.hush(3); audio.sfx('figure');
  },
};

function onEvent(ev) {
  switch (ev.type) {
    case 'floor': enterFloor(ev.floor); break;
    case 'scare': SCARES[ev.kind]?.(); api.onScare?.(ev.kind); break;
    case 'fight':
      fightFrame = frameFor(game.s);
      clearViews();
      audio.setMood(ev.boss ? 'boss' : 'fight');
      if (!ev.boss) audio.hush(0.55);
      break;
    case 'jump': {
      const m = ev.m;
      if (m.from === 'door-l' || m.from === 'door-r') {
        const fr = fightFrame.at(0);
        world.door(fr.pos.clone().addScaledVector(fr.fwd, 3).addScaledVector(fr.right, m.from === 'door-l' ? -2 : 2), true);
      }
      if (m.boss) { audio.sfx('roar'); announce(KINDS[m.kind].name, 'It has seen you.', 3); }
      else audio.sfx('jump');
      shake = Math.max(shake, m.boss ? 0.14 : 0.075);
      lens.gust(W, Hpx, m.boss ? 40 : 16);
      if (m.boss) world.blackout = Math.max(world.blackout, 0.9);
      navigator.vibrate?.(m.boss ? 260 : 90);
      api.onScare?.('jump');
      break;
    }
    case 'lunge': audio.sfx('groan'); break;
    case 'swipe': audio.sfx('swipe'); devDodge = { d: null, t: 0 }; break;
    case 'dodged': audio.sfx('dodged'); announce('', 'It missed.', 1.1, '#d9cfb8'); break;
    case 'hurt': case 'kill': {
      const v = views.get(ev.m.id);
      if (v) {
        const p = v.point(ev.zone), back = camera.position.clone().sub(p).normalize().multiplyScalar(0.7);
        gore.spray(p, back, ev.type === 'kill' ? 90 : 34, ev.type === 'kill' ? 1.25 : 1);
        if (ev.severed) {
          v.lost[ev.severed] = true;
          gore.chunk(p, ev.severed === 'head' ? 0.12 : 0.085, ev.severed === 'head' ? 9 : 5);
          audio.sfx('sever');
          if (p.distanceTo(camera.position) < 3.6) lens.splash(W, Hpx, ev.severed === 'head' ? 9 : 4, gore.blood);
        } else audio.sfx('flesh');
        if (ev.type === 'hurt') v.flinch();
      }
      if (ev.type === 'kill') {
        audio.sfx(ev.m.boss ? 'roar' : 'die');
        say('"' + pick(KINDS[ev.m.kind].words) + '"', ev.m.boss ? 3.6 : 2.2);
        if (ev.m.boss) { shake = 0.16; lens.splash(W, Hpx, 26, gore.blood); }
      }
      break;
    }
    case 'bite':
      audio.sfx('bite');
      lens.crack(W, Hpx);
      lens.splash(W, Hpx, 12, gore.blood);
      shake = 0.24;
      world.blackout = Math.max(world.blackout, 0.55);
      navigator.vibrate?.([180, 60, 260]);
      break;
    case 'shot': audio.sfx('shot'); navigator.vibrate?.(25); break;
    case 'dry': audio.sfx('dry'); break;
    case 'reload': audio.sfx('reload'); break;
    case 'clear':
      audio.setMood('calm');
      // sometimes there was one more, further back
      if (!game.plan.beats[game.beat - 1]?.fight?.some((x) => KINDS[x.kind].boss) && Math.random() < 0.45) { showEyes(1.4); audio.sfx('whisper'); }
      break;
    case 'dead': audio.setMood(null); audio.sfx('dead'); world.blackout = 3.5; overTimer = 2.4; break;
    case 'won': audio.setMood(null); audio.sfx('won'); overTimer = 0.6; break;
    case 'memo': memoTimer = 0.4; break;
  }
}

// ---- HUD, painted on the lens canvas in CSS pixels ----
function fitFont(text, size, max, face = 'Impact, "Arial Narrow Bold", sans-serif-condensed, sans-serif', weight = 400) {
  g.font = `${weight} ${size}px ${face}`;
  const w = g.measureText(text).width;
  if (w > max) { size *= max / w; g.font = `${weight} ${size}px ${face}`; }
  return size;
}
function drawHud(dt) {
  const u = Math.min(W, Hpx) / 100;
  if (game && (state === 'play' || state === 'pause')) {
    // heartbeats left
    for (let i = 0; i < MAX_HP; i++) {
      const x = 14 + i * u * 6.4, y = 18, s = u * 2.5, on = i < game.hp;
      g.fillStyle = on ? '#c4141b' : 'rgba(207,198,176,.16)';
      g.beginPath();
      g.moveTo(x + s, y + s * 1.9);
      g.bezierCurveTo(x - s * 0.6, y + s * 0.7, x, y - s * 0.3, x + s, y + s * 0.55);
      g.bezierCurveTo(x + s * 2, y - s * 0.3, x + s * 2.6, y + s * 0.7, x + s, y + s * 1.9);
      g.fill();
    }
    // rounds
    const bx = 16, by = Hpx - 16, rw = u * 1.7, rh = u * 6;
    for (let i = 0; i < MAG; i++) {
      const on = i < game.ammo, x = bx + i * rw * 1.55;
      g.fillStyle = on ? '#b58a3a' : 'rgba(207,198,176,.14)';
      g.fillRect(x, by - rh * 0.72, rw, rh * 0.72);
      g.beginPath(); g.moveTo(x, by - rh * 0.72); g.quadraticCurveTo(x + rw / 2, by - rh * 1.25, x + rw, by - rh * 0.72); g.fillStyle = on ? '#8d8f94' : 'rgba(207,198,176,.14)'; g.fill();
    }
    if (game.reloadT > 0) {
      g.fillStyle = '#d9cfb8'; g.font = `400 ${u * 3.4}px Impact, sans-serif`; g.textAlign = 'left';
      g.fillText('RELOADING', bx, by - rh * 1.45);
      g.fillRect(bx, by - rh * 1.35, MAG * rw * 1.5 * (1 - game.reloadT / RELOAD_TIME), 3);
    } else if (game.ammo === 0) {
      g.fillStyle = '#c4141b'; g.font = `400 ${u * 4.2}px Impact, sans-serif`; g.textAlign = 'left';
      g.fillText(mode === 'camera' ? 'EMPTY: DROP YOUR HAND' : 'EMPTY: RELOAD', bx, by - rh * 1.45);
    }
    const boss = game.boss;
    if (boss && boss.state !== 'pending') {
      const bw = Math.min(W * 0.72, 520), x = (W - bw) / 2, y = 18 + u * 8;
      g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(x - 3, y - 3, bw + 6, u * 2.2 + 6);
      g.fillStyle = '#7e0a0e'; g.fillRect(x, y, bw * Math.max(0, boss.hp / boss.maxHp), u * 2.2);
      g.textAlign = 'center'; g.fillStyle = '#d9cfb8';
      fitFont(KINDS[boss.kind].name, u * 3.6, bw);
      g.fillText(KINDS[boss.kind].name, W / 2, y + u * 6.2);
    }
    // a swing is coming: say which way to go
    const sw = game.monsters.find((m) => m.state === 'swipe');
    if (sw) {
      const k = sw.t / (SWIPE_WINDUP * game.ease), text = { duck: 'DUCK', left: 'LEAN LEFT', right: 'LEAN RIGHT' }[sw.swipe];
      g.textAlign = 'center';
      fitFont(text, u * 15, W * 0.86);
      const ok = game.dodge === sw.swipe;
      g.lineWidth = u; g.strokeStyle = 'rgba(0,0,0,.85)'; g.fillStyle = ok ? '#7fae7a' : '#ff2a1c';
      const y = Hpx * 0.72;
      g.strokeText(text, W / 2, y); g.fillText(text, W / 2, y);
      g.fillRect(W * 0.2, y + u * 3, W * 0.6 * (1 - k), u * 1.2);
    }
    $('dev-dodge').hidden = !(mode === 'dev' && sw);
    for (const b of document.querySelectorAll('[data-dodge]')) b.classList.toggle('on', game.dodge === b.dataset.dodge);
    hooks.hud(g, W, Hpx, u, T);
  }
  for (let i = marks.length - 1; i >= 0; i--) {
    const m = marks[i];
    m.t += dt;
    if (m.t > 0.22) { marks.splice(i, 1); continue; }
    g.save();
    g.translate(m.x, m.y);
    g.globalAlpha = 1 - m.t / 0.22;
    g.strokeStyle = '#ffd9a0'; g.lineWidth = 2;
    for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(u * (1 + m.t * 20), 0); g.lineTo(u * (3.4 + m.t * 34), 0); g.stroke(); }
    g.restore();
  }
  if (subtitle) {
    subtitle.t += dt;
    if (subtitle.t > subtitle.life) subtitle = null;
    else {
      g.globalAlpha = Math.min(1, subtitle.t * 6, (subtitle.life - subtitle.t) * 3);
      g.textAlign = 'center';
      const size = fitFont(subtitle.text, Math.max(14, u * 3.8), W * 0.92, '"Courier New", monospace', 700);
      const tw = g.measureText(subtitle.text).width, y = Hpx - 16 - u * 15;
      g.fillStyle = 'rgba(0,0,0,.72)'; g.fillRect(W / 2 - tw / 2 - 10, y - size, tw + 20, size * 1.45);
      g.fillStyle = '#d9cfb8'; g.fillText(subtitle.text, W / 2, y);
      g.globalAlpha = 1;
    }
  }
  if (banner) {
    banner.t += dt;
    if (banner.t > banner.life) banner = null;
    else {
      g.globalAlpha = Math.min(1, banner.t * 3, (banner.life - banner.t) * 2.5);
      g.textAlign = 'center';
      if (banner.big) {
        fitFont(banner.big, u * 15, W * 0.9);
        g.lineWidth = u * 0.9; g.strokeStyle = 'rgba(0,0,0,.85)'; g.fillStyle = banner.color;
        g.strokeText(banner.big, W / 2, Hpx * 0.27); g.fillText(banner.big, W / 2, Hpx * 0.27);
      }
      fitFont(banner.small, Math.max(13, u * 4), W * 0.9, '"Courier New", monospace', 700);
      g.fillStyle = '#d9cfb8'; g.fillText(banner.small, W / 2, Hpx * 0.27 + u * 7.5);
      g.globalAlpha = 1;
    }
  }
}

// ---- loop ----
// the head turns toward the nearest thing that wants you, so a jump from the side is on a phone's screen too
function threatYaw(forward) {
  if (!game || game.phase !== 'fight') return 0;
  let best = null;
  for (const m of game.monsters) if ((m.state === 'coming' || m.state === 'strike' || m.state === 'swipe') && (!best || m.u > best.u)) best = m;
  const v = best && views.get(best.id);
  if (!v || !v.root.visible) return lookYaw;
  const dx = v.root.position.x - camera.position.x, dz = v.root.position.z - camera.position.z;
  let a = Math.atan2(forward.x, forward.z) - Math.atan2(dx, dz);
  a = Math.atan2(Math.sin(a), Math.cos(a));
  return Math.max(-0.8, Math.min(0.8, -a));
}
function moveCamera(dt) {
  let s;
  if (game) s = game.s;
  else s = 2 + (Math.sin(T * 0.05 - 1.2) + 1) * 9;   // the title screen drifts up and down the first corridor
  const f = world.frameAt(s);
  const walking = !game || (game.phase === 'walk' && game.hold <= 0);
  bob += dt * (walking && game ? 7.4 : 1.6);
  const amp = walking && game ? 0.035 : 0.012;
  if (walking && game && state === 'play' && (stepT -= dt) <= 0) { stepT = 0.62; audio.sfx('step'); }
  const k = Math.min(1, dt * 9);
  dip += (dipTarget - dip) * k; side += (sideTarget - side) * k; roll += (rollTarget - roll) * k;
  const eye = EYE - dip + Math.sin(bob) * amp;
  camera.position.copy(f.pos).addScaledVector(f.right, side + Math.cos(bob * 0.5) * amp * 0.7);
  camera.position.y = eye;
  const look = world.frameAt(Math.min(world.length, s + 1.6)).fwd.lerp(f.fwd, 0.35).normalize();
  lookYaw += (threatYaw(look) - lookYaw) * Math.min(1, dt * 5);
  look.applyAxisAngle(camera.up, lookYaw);
  const fall = game && game.phase === 'dead' ? 1 : 0;
  camera.lookAt(camera.position.x + look.x, eye - 0.03 + fall * 0.9, camera.position.z + look.z);
  camera.rotateZ(roll + fall * 0.5);
  if (shake > 0.002) {
    const s2 = reduce ? shake * 0.35 : shake;
    camera.rotateX((Math.random() - 0.5) * s2); camera.rotateY((Math.random() - 0.5) * s2);
    shake *= Math.exp(-dt * 6.5);
  }
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tick(dt, now);
}
function tick(dt, now) {
  T += dt;
  const frozen = state === 'pause';
  hooks.frame(dt, now);
  if (game && state === 'play') {
    if (mode === 'dev') {
      if (devDodge.t > 0 && (devDodge.t -= dt) <= 0) devDodge.d = null;
      game.setDodge(devDodge.d);
    }
    if (!api.hold?.()) game.step(dt);
    const d = game.dodge;
    dipTarget = d === 'duck' ? 0.55 : 0; sideTarget = d === 'left' ? -0.55 : d === 'right' ? 0.55 : 0; rollTarget = d === 'left' ? 0.12 : d === 'right' ? -0.12 : 0;
  }
  if (game) {
    for (const ev of game.drain()) onEvent(ev);
    if (overTimer > 0 && state === 'play' && (overTimer -= dt) <= 0) showOver(game.phase === 'won');
    if (memoTimer > 0 && state === 'play' && (memoTimer -= dt) <= 0) showMemo(game.floor + 1);
  }
  if (!frozen) {
    moveCamera(dt);
    world.near = 99;
    for (const v of views.values()) {
      if (v.dead || !v.root.visible) continue;
      const d = v.root.position.distanceTo(camera.position) - (EYE - 0.35) * 0.5;
      if (d < world.near) { world.near = d; world.nearPos.copy(v.root.position); }
    }
    world.update(dt, T);
    gore.update(dt);
    if (game && fightFrame) {
      for (const m of game.monsters) if (!views.has(m.id)) views.set(m.id, new MonsterView(scene, m, fightFrame, world));
    }
    for (const [id, v] of views) {
      const m = game && game.monsters.find((x) => x.id === id);
      v.update(m, camera, dt);
      if (v.gone) { v.dispose(); views.delete(id); }
    }
    if (eyes && eyes.group.visible) {
      eyes.t += dt;
      const blink = eyes.t > eyes.life * 0.55 && eyes.t < eyes.life * 0.62;
      eyes.mat.opacity = blink ? 0 : Math.min(1, eyes.t * 2.5, (eyes.life - eyes.t) * 5);
      if (eyes.t > eyes.life) eyes.group.visible = false;
    }
    if (figure) {
      figure.t += dt;
      const f = figure.frame.at(Math.min(7.5, figure.frame.room)), x = -2.4 + figure.t * 2.5;
      figure.view.root.position.copy(f.pos).addScaledVector(f.right, x);
      figure.view.root.rotation.y = Math.atan2(f.right.x, f.right.z);
      figure.view.mixer.update(dt);
      if (x > 2.6) { figure.view.dispose(); figure = null; }
    }
  }
  renderer.render(scene, camera);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, Hpx);
  if (state === 'calib') { hooks.hud(g, W, Hpx, Math.min(W, Hpx) / 100, T); return; }
  lens.draw(g, W, Hpx, frozen ? 0 : dt, T, game ? game.hp : MAX_HP);
  drawHud(frozen ? 0 : dt);
}

const api = {
  game: null, hooks, store, $, params, DEV, touchDevice, audio, gore, lens, world, camera, scene,
  show, say, announce, newGame, setPause, toTitle, fireAt, tick,
  get state() { return state; }, set state(v) { state = v; },
  get mode() { return mode; }, get eyes() { return eyes; }, get views() { return views; }, get size() { return { W, H: Hpx }; },
};
window.__sev = api;

resize();
toTitle();
requestAnimationFrame(frame);
modelsReady().then(() => {
  $('play').disabled = false;
  $('play').textContent = DEV ? 'Clock in (dev)' : 'Clock in';
  api.ready = true;
}).catch((e) => {
  console.error(e);
  $('play').textContent = 'Could not load. Refresh.';
});

if (!DEV) import('./camera.js').then((m) => m.install(api)).catch((e) => console.warn('camera controls:', e));
