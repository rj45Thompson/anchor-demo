// D-Day: one bomb run, from a gunner's seat. This file owns the loop, the input and the screens.
import {seenFilm} from './seen.js';
import * as THREE from 'three';
import {pass, renderOutput, screenCoordinate, fract, dot, vec2, vec4} from 'three/tsl';
import {loadFx} from '../../vfx/lib/fx.js';
import {createQuality, firstLevel} from '../../core/quality/quality.js';
import {shake as camShake, fitFov} from '../../camkit/camkit.js';
import {makeHits} from './hits.js';
import {bloom} from 'three/addons/tsl/display/BloomNode.js';
import {makeCutout, triangles} from './cutout.js';
import {STATIONS, ORDER, GUN, D2R, clampAim, slew, dirOf, newGun, stepGun, guardGun, WARM, otherGun, formation, escorts, newBattle, saveRaid, takeUp, stepBattle, stepSky, strike, newCrew, stepCrew, instruments, NEAR, mmss, TARGET_AT, engineFires, skipTo, stepLull, poseSquad, strikeFriend, bombersLost, SHOT_CUT, SHOT_HIT, FLAK} from './rules.js';
import {makeGauges} from './gauges.js';
import {makeSound} from './sound.js';
import {makeGunCam} from './guncam.js';
import {makeSight, turnLamp, lampName} from './sight.js';

import {makeCoop, SEATS} from './coop.js';
import {makeJam} from './jam.js';
import {makeNewsreel} from './newsreel.js';
import {makeMission} from './mission.js';
import {makePanic} from './panic.js';
import {newGuard, stepGuard, eta, beside, white, lookAt, guardSky, filmed, falling, CEIL} from './guard.js';
import {makeGuardHud, endScreen} from './guardhud.js';
import {makeTraitor} from './traitor.js';
import {makeChatter} from './chatter.js';
import {makeKillcam} from './killcam.js';
import {makeOfficer} from './officer.js';
const officer = makeOfficer();
import {makeVoice} from './voice.js';
let partsIn; const sound = makeSound(new Promise((r) => { partsIn = r; })), voice = makeVoice(sound);
import {makeCombat} from './combat.js';
import {foesIn, propTurn, makePlane, makeOwnShip, skinMaterial, loadModels, pickLevel, modelSize} from './planes.js';
import {makeWorld, skyEnvironment, loadCity} from './world.js';
import {makeStorm} from './storm.js';
import {makeMount, makeRounds} from './guns.js';
import {makeCine} from './cine.js';
import {makeRestart} from './restart.js';

performance.mark('dday code and parts in');
const modelsIn = loadModels(); modelsIn.catch(() => {});   // asked for now, waited for below: they travel while the renderer starts and the world is built
const $ = (s) => document.querySelector(s);
const canvas = $('#view');
// ?perf=nolog,noaa,ts (measuring only): no logarithmic depth, no MSAA, GPU timestamps in renderer.info
const PERFS = new Set((new URLSearchParams(location.search).get('perf') || '').split(','));
const renderer = new THREE.WebGPURenderer({canvas, antialias: !PERFS.has('noaa') && (!matchMedia('(pointer:coarse)').matches || PERFS.has('aa')),   // MSAA is off on a phone: measured 33.7 -> 56.8 fps (915x412, quiet GPU); its screens are dense enough that edges hold up
    logarithmicDepthBuffer: !PERFS.has('nolog') && (!matchMedia('(pointer:coarse)').matches || PERFS.has('log')),   // plain depth on a phone: log depth defeats early-z and writes depth per pixel. Stills of all three turrets and the intro show no z-fighting; ?perf=log forces it back
    powerPreference: 'high-performance', trackTimestamp: PERFS.has('ts')});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
await renderer.init(); performance.mark('dday renderer started');
// a piece whose shader is still being built beside the game is left out until it is ready. three (r175) draws with it anyway, which throws and loses the whole frame: whoever tapped START at once on a second visit got a row of errors
{ const B = renderer.backend, draw = B.draw; if (B.isWebGPUBackend) B.draw = function (piece, info) { if (!this.get(piece.pipeline).pipeline) { window.__leftOut = (window.__leftOut || 0) + 1; return; } return draw.call(this, piece, info); }; }
window.__renderer = renderer;   // the tests watch what it builds, from the warm-up on

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(54, 1, 0.05, 90000);
scene.add(camera);
const world = makeWorld(scene);
const storm = makeStorm(scene, camera);
scene.environment = skyEnvironment(renderer);
scene.environmentIntensity = 0.75;
performance.mark('dday world built');
const fxIn = loadFx(THREE, scene, ['fire', 'impact']).catch((e) => { console.error('D-Day: the effects did not load', e); return null; });   // asked for beside the aeroplanes: after them it was a second more
modelsIn.then(() => fxIn).finally(partsIn).catch(() => {});
try { await modelsIn; } catch (e) {   // asked for three times and nothing came: say so, and let him try again
  const word = $('#smoke b') || $('#boot'); if (word) word.textContent = 'The planes did not load. Tap to try again.';
  addEventListener('pointerdown', () => location.reload(), {once: true}); addEventListener('keydown', () => location.reload(), {once: true}); throw e;
}
performance.mark('dday aeroplanes in');
const skin = skinMaterial();
const own = makeOwnShip(skin);
scene.add(own);

// the raid is the guard ship's (js/guard.js). The real mission, and ?waves (most of the tests), fly the older one in the middle of the box: seven attacks on ourselves.
const GUARD = !new URLSearchParams(location.search).has('waves');
let real = () => false;
const newRun = () => { NEAR.k = 1; return GUARD && !real() ? newGuard() : newBattle(); }, guardHud = GUARD ? makeGuardHud(camera) : null;
const friends = formation().map((f, i) => {   // the guard ship looks after the first eight of them
  const g = makePlane(f.kind, skin, 'ship');
  g.position.set(f.x, f.y, f.z);
  scene.add(g);
  return {...f, g, ph: i * 1.7};
});
const fighters = escorts().map((e) => {
  const g = makePlane(e.kind, skin, 'ship');
  scene.add(g);
  return {...e, g};
});

const mount = makeMount(camera);
const rounds = makeRounds(scene);
// the baked smoke, sparks and fireballs; without them the game still flies, on its own sprites, and says so
const fx = await Promise.race([fxIn, new Promise((r) => setTimeout(() => r(null), 20000))]);   // no answer for so long after the aeroplanes: without them
performance.mark('dday effects in');
const sight = makeSight(camera);
const lampBtn = $('#lamp'), lampSay = () => { lampBtn.textContent = 'Gunsight lamp: ' + lampName(); };
lampBtn.onclick = () => { turnLamp(); lampSay(); lampBtn.blur(); };
addEventListener('keydown', (e) => { if (e.code === 'KeyB' && !e.repeat) { turnLamp(); lampSay(); } });
lampSay();
const combat = makeCombat(scene, camera, skin, $('#arrow'), fx);
const hits = makeHits(camera, fx);
let battle = newRun();
const SPAN = {b17: 31.6, b24: 33.5, p47: 12.4, spitfire: 11.2};
// our squadmates, drawn where the rules say they are: burning, falling, gone
function drawSquad(dt) {
  const ships = battle.squad.ships, t = battle.squad.clock;
  friends.concat(fighters).forEach((f, i) => {
    const s = ships[i]; if (!s) { f.g.visible = false; return; }
    f.g.position.fromArray(s.pos);
    f.g.visible = s.state !== 'gone' && (!battle.guard || S.mode === 'title' || beside(battle));
    if (f.g.visible) { const d = Math.hypot(s.pos[0], s.pos[1], s.pos[2]) || 1; pickLevel(f.g, ((SPAN[f.kind] || 31.6) / d) / (2 * Math.tan(camera.fov * Math.PI / 360)) * innerHeight); }   // the nearest ships keep 12k triangles, the rest 3k
    const bank = f.ph === undefined ? -Math.cos(t * s.w + s.p) * 0.38 : Math.sin(t * 0.4 + f.ph) * 0.025;
    f.g.rotation.set(s.state === 'falling' ? -Math.min(0.75, s.t * 0.09) : 0, 0, bank - s.roll);
    if (dt > 0 && f.g.visible && (s.state === 'hit' || s.state === 'fire' || s.state === 'falling')) combat.burn(s.pos, s.state !== 'hit', dt, s.escort);
  });
}
let blastT = 0;
let crew = newCrew(), shownDamage = 0, saved = null;   // saved: the raid as it stood when the last attack began
const gauges = makeGauges($('#gauges'), matchMedia('(pointer:coarse)').matches), said = [];
// the men on the interphone, drawn: a flat portrait beside each line. Invented names, like everything said aboard (the caption says dramatized).
const CREW = {PILOT: {name: 'Hanley', cap: '#6b6a52', mask: false}, TOP: {name: 'Kowalczyk', cap: '#6a4a2a', mask: true}, WAIST: {name: 'Dolan', cap: '#5a3c22', mask: true},
  BALL: {name: 'Okafor', cap: '#4a3320', mask: true}, TAIL: {name: 'Reyes', cap: '#5b4026', mask: true}, RADIO: {name: 'Brandt', cap: '#55503a', mask: false},
  NAVIGATOR: {name: 'Fitch', cap: '#6b6a52', mask: false}, BOMBARDIER: {name: 'Lang', cap: '#6b6a52', mask: false}, GUNNER: {name: 'you', cap: '#5a3c22', mask: true}};
function face(who) {
  const m = CREW[who], s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 40 40'); s.setAttribute('class', 'face'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `<rect width="40" height="40" fill="#2b2a1f"/><path d="M4 40c1-9 8-12 16-12s15 3 16 12z" fill="#4c4a35"/><rect x="16" y="24" width="8" height="6" fill="#c79a74"/>
    <ellipse cx="20" cy="17" rx="8.5" ry="10" fill="#d6a67e"/><path d="M10.5 16c0-8 4-11 9.5-11s9.5 3 9.5 11l-2-2c-2-3-5-4-7.5-4s-5.5 1-7.5 4z" fill="${m.cap}"/>
    <rect x="9" y="14" width="3" height="9" rx="1.5" fill="${m.cap}"/><rect x="28" y="14" width="3" height="9" rx="1.5" fill="${m.cap}"/>
    <rect x="12.5" y="12.5" width="15" height="4.5" rx="2" fill="#222" opacity=".85"/><circle cx="16" cy="14.7" r="1.6" fill="#8fb0b8"/><circle cx="24" cy="14.7" r="1.6" fill="#8fb0b8"/>
    ${m.mask ? '<path d="M14 19.5h12l-2 8h-8z" fill="#3b3d36"/><circle cx="20" cy="24" r="1.7" fill="#1b1c18"/>' : '<path d="M17 24.5q3 1.6 6 0" stroke="#7a4c3a" stroke-width="1" fill="none"/>'}`;
  return s;
}
function call(who, text) {
  sound.radio();
  const p = document.createElement('p'), b = document.createElement('b'), man = CREW[who];
  b.textContent = man ? `${who} · ${man.name}` : who;
  if (man) p.append(face(who));
  p.append(b, document.createTextNode(text));
  if (man) p.classList.add('crewcall');
  $('#calls').append(p);
  said.push({p, t: 5.5});
  while (said.length > 3) said.shift().p.remove();
}
function reset() {
  battle = newRun(); crew = newCrew(); if (battle.guard) crew.at = 99; guardHud?.show(!!battle.guard); saved = null;
  while (said.length) said.shift().p.remove();
  for (const id of ORDER) {
    const [az, el] = STATIONS[id].home;
    S.aim[id] = {az, el}; S.want[id] = {az, el}; S.guns[id] = newGun(STATIONS[id].ammo);
  }
  // the first bandits come from twelve o'clock high, so a run opens in the top turret, looking at them
  S.aim.top = {az: 0, el: 21 * D2R}; S.want.top = {az: 0, el: 21 * D2R};
  rounds.live.length = 0; guncam.reset(); combat.clear(); hits.clear(); combat.update(battle, 0); setStation('top');
  own.visible = true; own.position.set(0, 0, 0); own.rotation.set(0, 0, 0);
}
const A = [0, 0, 0], B = [0, 0, 0], earV = new THREE.Vector3(), eyeV = new THREE.Vector3(), lookV = new THREE.Vector3();
// which ear a thing at p is nearer: -1 hard left, 1 hard right
const panOf = (p) => { earV.fromArray(p).applyMatrix4(camera.matrixWorldInverse); return earV.x / (earV.length() || 1); };
function roundHits(r) {
  const h = strike(battle, r.prev.toArray(A), r.p.toArray(B), combat.sizeAt);
  if (!h) {
    const f = strikeFriend(battle, A, B, r.owner);
    if (!f) return false;
    combat.spark(f.p);
    sound.hit(Math.hypot(...f.p), panOf(f.p));
    return true;
  }
  guncam.hitOn(h.id, battle);
  if (h.kill) { combat.boom(h.p, 9); if (coop.on) { coop.credit(r.owner); coop.buzz(260, r.owner); } }
  else combat.spark(h.p);
  sound.hit(Math.hypot(...h.p), panOf(h.p), h.kill);
  hitT = 0.12;
  return true;
}
let hitT = 0;

const post = new THREE.PostProcessing(renderer);
const scenePass = pass(scene, camera);
const color = scenePass.getTextureNode();
// the gun camera is a second render of the scene: PC only, a phone that ran the game anyway goes without it
const phone = matchMedia('(pointer:coarse)').matches;
const guncam = phone ? {hitOn() {}, reset() {}, update() {}, render() {}} : makeGunCam(renderer, scene, $('#guncam'), () => combat.hideOutlines());
const PERF = [...PERFS].find((p) => ['bare', 'nobloom', 'noglass'].includes(p)) || '';   // measuring: nobloom | noglass | bare
// the glow: on a phone three of bloom's five blur levels (6 passes instead of 10, wide lobes dropped, the rest a little stronger). ?perf=fullbloom for the full chain.
// BloomNode keeps its level count in a private field of three r175 (pinned in index.html), read each frame: lowering it after construction is enough.
const glow = () => { const b = bloom(color, 0.22, 0.28, 1.02); if (phone && !PERFS.has('fullbloom')) { b._nMips = 3; b.strength.value = 0.3; } return b; };
const framed = PERF === 'bare' ? color : PERF === 'nobloom' ? storm.glass(color) : PERF === 'noglass' ? color.add(glow()) : storm.glass(color).add(glow());
// the last step, colours to the screen, is written out here so that half a grey level of fine grain can go on top: night sky and haze run over so few levels that they showed as bands
const grain = fract(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))).mul(52.9829189)).sub(0.5).div(255);
post.outputColorTransform = false;
post.outputNode = renderOutput(phone ? framed : guncam.node(framed), renderer.toneMapping, renderer.outputColorSpace).add(vec4(grain, grain, grain, 0));

const ZOOM = 2.5, FULL_SKY = !location.search.includes('nosky');   // ?nosky: only the seven attacks (tests that need a quiet sky, and before/after pictures)
const S = {mode: 'title', station: 'ball', aim: {}, want: {}, guns: {}, firing: false, t: 0, fov: 54, zoom: false, moving: 0, next: null, fps: 0};
for (const id of ORDER) {
  const [az, el] = STATIONS[id].home;
  S.aim[id] = {az, el}; S.want[id] = {az, el}; S.guns[id] = newGun(STATIONS[id].ammo);
}

function setStation(id) {
  S.station = id;
  mount.setStation(id);
  $('#stName').textContent = STATIONS[id].name;
  for (const b of document.querySelectorAll('#stations button')) b.classList.toggle('on', b.dataset.st === id);
}
function moveTo(id) {
  if (id === S.station || S.moving > 0 || S.mode !== 'play' || cine.swap(id)) return;
  S.next = id; S.moving = 0.7; S.firing = false;
}
setStation('ball');

// ---- input
const lock = () => { if (document.body.classList.contains('touch')) return; const p = canvas.requestPointerLock?.(); p?.catch?.(() => {}); };
function start() {
  const fresh = S.mode === 'title';
  if (S.mode === 'title' || S.mode === 'results') { reset(); if (coop.on) coop.start(); }
  S.mode = 'play';
  document.body.dataset.mode = 'play';
  sound.wake(); sound.mood('fly');
  lock();
  if (fresh) cine.intro();
}
// the ship is lost: not the whole raid again, but from where the last attack came in, patched up, every gun loaded
function again() {
  if (S.mode !== 'results' || !saved) return start();
  const keep = saved; reset(); saved = keep;
  ({b: battle, crew} = takeUp(keep)); shownDamage = battle.damage;
  S.mode = 'play'; document.body.dataset.mode = 'play';
  sound.wake(); sound.mood('fly'); lock();
}
const restart = makeRestart({S, battle: () => battle, call});
// a hidden tab is silent and the run stands by; coming back resumes the sound (the game itself waits on the standing-by card)
document.addEventListener('visibilitychange', () => {
  const c = sound.ctx;
  if (document.hidden) { letGo(); if (S.mode === 'play') pause(); c?.suspend?.(); voice.hold(true); }
  else if (S.mode !== 'pause') { if (c) sound.wake(); voice.hold(false); }
});
const panic = makePanic(sound);
const chatter = makeChatter(sound, TARGET_AT, voice);
const killcam = makeKillcam(scene, camera, () => coop.on || !!document.querySelector('#cut.on'));
const reel = makeNewsreel({S, sound, lock, start, pause});
const mission = makeMission({S, start, sound, battle: () => battle, leave: () => { reset(); toTitle(); }});
real = () => mission.on;
const traitor = makeTraitor({S, sound, retry: () => { if (mission.on) { S.mode = 'results'; mission.again(); } else { S.mode = 'results'; start(); } }});
const manTheGuns = () => { if (S.mode === 'brief' || S.mode === 'traitor' || (S.mode === 'results' && mission.on)) return; if (S.mode === 'title') reel.play(); else again(); };
// whatever is held is let go: a touch or a key that ends while we are not looking never sends its release, and a lost aiming finger kept every new one from aiming
const onFire = new Set(), onZoom = new Set();   // the fingers on the two buttons: lifting one of two is not letting go
function letGo() { onFire.clear(); onZoom.clear(); S.firing = false; S.zoom = false; finger = null; held.clear(); }
function pause() {
  if (S.mode !== 'play') return;
  S.mode = 'pause'; letGo();
  sound.mood('paused');
  document.body.dataset.mode = 'pause';
  document.exitPointerLock?.();
}
function toTitle() {
  coop.stop();
  S.mode = 'title';
  document.body.dataset.mode = 'title';
  sound.mood('music');
}
function leave() {
  if (window.parent !== window) window.parent.postMessage({arcade: 'close'}, location.origin);
  else location.href = '../arcade/';
}
function results() {
  const won = battle.phase === 'won';
  S.mode = 'results'; S.firing = false;
  sound.mood('music');
  document.body.dataset.mode = 'results';
  document.exitPointerLock?.();
  if (won || battle.shame || coop.on || mission.on) saved = null;
  $('#retry').hidden = !saved;
  const fired = ORDER.reduce((n, id) => n + S.guns[id].shots * 2, 0);
  const by = (k) => battle.downed.filter((x) => x === k).length;
  const sh = battle.shame, culprit = sh && coop.on ? ({top: 'The top gunner', tail: 'The tail gunner'}[SEATS[sh.owner]] || 'You') : 'You';
  $('#resTitle').textContent = sh ? 'You shot down your own' : won ? 'Bombs on target' : 'Ship lost';
  $('#resLine').textContent = sh ? `${culprit} shot down ${sh.name}, ${sh.escort ? 'one of our escort fighters' : 'with ten men aboard'}. She came over burning and took your ship with her. Nobody got out.`
    : won ? 'The rail yards are burning behind you. Set course for home.' : 'She went down ' + mmss(Math.max(0, TARGET_AT - battle.t)) + ' short of the target.';
  const rows = [['Fighters shot down', battle.kills], ['Bombers lost', bombersLost(battle)], ['Bf 109G', by('bf109')], ['Fw 190A', by('fw190')], ['Rounds fired', fired], ['Hits', battle.hits],
    ['Accuracy', fired ? (battle.hits / fired * 100).toFixed(1) + '%' : 'no rounds fired'], ['Damage taken', Math.round(battle.damage) + '%']];
  if (coop.on) rows.splice(1, 0, ...coop.gunners.map((g) => [{top: 'Top gunner', tail: 'Tail gunner'}[g.id], g.kills]));
  if (coop.on) rows.find((r) => r[0] === 'Rounds fired')[1] = coop.shots();
  if (coop.on) rows.find((r) => r[0] === 'Accuracy')[1] = ((n) => (n ? (battle.hits / n * 100).toFixed(1) + '%' : 'no rounds fired'))(rows.find((r) => r[0] === 'Rounds fired')[1]);
  if (battle.guard && !sh) {   // the guard ship's raid is counted in ships that came home
    const end = endScreen(battle);
    $('#resTitle').textContent = end.title; $('#resLine').textContent = end.line;
    const shots = coop.on ? coop.shots() : fired; rows.splice(0, rows.length, ...rows.filter((r) => r[0] === 'Fighters shot down')); if (coop.on) rows.splice(1, 0, ...coop.gunners.map((q, i) => [['First gunner', 'Second gunner'][i], q.kills])); rows.unshift(['Times you saved a ship', end.saves]); if (battle.hits) rows.push(['Shots that hit', battle.hits * 2 > shots ? 'More than half' : `1 in ${Math.round(shots / battle.hits)}`]);
  }
  $('#resRows').replaceChildren(...rows.flatMap(([k, x]) => { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = x; return [a, b]; }));
}
const muteLabel = () => { for (const b of document.querySelectorAll('#mute, #mutePause, #muteRes')) b.textContent = sound.muted ? 'Sound off' : 'Sound on'; };
for (const b of document.querySelectorAll('#mute, #mutePause, #muteRes')) b.onclick = (e) => { sound.toggle(); muteLabel(); e.currentTarget.blur(); };
muteLabel();
const volLabel = () => { $('#volume').textContent = 'Volume: ' + sound.volume; };
$('#volume').onclick = (e) => { sound.nextVolume(); volLabel(); e.currentTarget.blur(); };
volLabel();
const firstGesture = () => { sound.wake(); if (S.mode === 'title' || (S.mode === 'results' && !mission.on)) sound.mood('music'); };   // no march over the names
addEventListener('pointerdown', firstGesture);
addEventListener('keydown', (e) => {
  firstGesture();
  if (e.code === 'KeyM' && !e.repeat) { sound.toggle(); muteLabel(); }
});
const seatsChanged = () => {
  const [a, b] = coop.connected();
  $('#seats').textContent = a && b ? 'Both gunners are in.' : a ? 'One phone is in, on the top turret. The tail is the mouse, or scan with a second phone.' : b ? 'One phone is in, on the tail. The top turret is the mouse.' : 'Scan the code with a phone camera. First phone takes the top turret, second the tail.';
  $('#coopGo').disabled = !(a || b);
};
$('#two').onclick = async () => {
  S.mode = 'room'; document.body.dataset.mode = 'room';
  $('#qr').hidden = true; $('#coopGo').disabled = true; $('#roomCode').textContent = '';
  $('#seats').textContent = 'Opening a room...';
  try {
    const code = await coop.open($('#qr'), () => { if (S.mode === 'room') seatsChanged(); });
    $('#qr').hidden = false; $('#roomCode').textContent = code;
    seatsChanged();
  } catch (e) {
    console.error('D-Day: phone controllers did not open', e);
    coop.close();
    $('#seats').textContent = 'Phone controllers are offline right now. Check your connection and try again.';
  }
};
$('#coopGo').onclick = () => { reset(); coop.start(); S.mode = 'play'; document.body.dataset.mode = 'play'; sound.wake(); sound.mood('fly'); lock(); cine.intro(); };
$('#coopBack').onclick = () => { coop.close(); toTitle(); };
$('#again').onclick = start; $('#retry').onclick = again;
$('#resQuit').onclick = () => { reset(); toTitle(); };
$('#go').onclick = manTheGuns;
$('#resume').onclick = start;
$('#quit').onclick = () => { reset(); toTitle(); };   // reset: she may be on her way down, and the title shows her whole
$('#back').onclick = leave;
// at the touch, not at the click: a browser makes no click of a second finger, so with a thumb on FIRE the other thumb could not change guns
for (const b of document.querySelectorAll('#stations button')) { b.onpointerdown = (e) => { if (e.pointerType !== 'mouse') moveTo(b.dataset.st); }; b.onclick = () => moveTo(b.dataset.st); }

document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && S.mode === 'play') pause(); });
addEventListener('blur', letGo);
addEventListener('pagehide', letGo);
addEventListener('mousedown', () => { S.pad = false; }, true);
canvas.addEventListener('mousedown', (e) => {
  if (S.mode !== 'play' || document.body.classList.contains('touch')) return;
  if (!document.pointerLockElement) lock();
  if (e.button === 0) S.firing = S.moving <= 0;
  if (e.button === 2) S.zoom = !jam.active;
});
addEventListener('mouseup', (e) => { if (e.button === 0) S.firing = false; if (e.button === 2) S.zoom = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
// Z holds the zoom too (not while a jam has the keys); the round button does it on a phone
addEventListener('keydown', (e) => { if (e.code === 'KeyZ' && !e.repeat && S.mode === 'play' && !jam.active) S.zoom = true; });
addEventListener('keyup', (e) => { if (e.code === 'KeyZ') S.zoom = false; });
const tZoom = $('#tZoom'), scopeRet = $('#scope .ret'), scopeLead = $('#scope .lead');
tZoom.addEventListener('pointerdown', (e) => { e.preventDefault(); tZoom.setPointerCapture(e.pointerId); onZoom.add(e.pointerId); if (S.mode === 'play' && !jam.active) S.zoom = true; });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) tZoom.addEventListener(t, (e) => { onZoom.delete(e.pointerId); if (!onZoom.size) S.zoom = false; });
// the scratches on the old glass, drawn once
{ const c = document.querySelector('#scope canvas'); c.width = 1280; c.height = 720; const g = c.getContext('2d'); let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  g.lineCap = 'round'; for (let i = 0; i < 26; i++) { const x = rnd() * 1280, y = rnd() * 720, a = rnd() * 6.28, l = 20 + rnd() * 110; g.strokeStyle = `rgba(255,240,210,${0.05 + rnd() * 0.08})`; g.lineWidth = 0.6 + rnd() * 0.9; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l / 2 + rnd() * 6, y + Math.sin(a) * l / 2, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }
// search assist (not aim assist): while hunting, not firing, the look slows down as a fighter comes within a cone of the reticle, and the view
// drifts a touch toward the nearest one. Fast turns stay fast when nothing is near; hits still need the player's aim. H toggles it, ?noassist starts it off.
let assistOn = !location.search.includes('noassist') && (() => { try { return localStorage.getItem('dday-assist') !== '0'; } catch { return true; } })();
addEventListener('keydown', (e) => { if (e.code === 'KeyH' && S.mode === 'play') { assistOn = !assistOn; try { localStorage.setItem('dday-assist', assistOn ? '1' : '0'); } catch {} } });
const ASSIST_CONE = 0.42;
let threat = null;
function assistScan() {
  threat = null;
  if (!assistOn || S.firing || S.mode !== 'play' || battle.phase !== 'run' || coop.on) return;
  const st = S.station, pivot = STATIONS[st].pivot, a = S.aim[st];
  let best = 9;
  for (const e of battle.enemies) {
    if (e.state === 'down') continue;
    const q = e.p.map((c, i) => c - pivot[i]), az = Math.atan2(q[0], -q[2]), el = Math.atan2(q[1], Math.hypot(q[0], q[2]));
    const da = Math.atan2(Math.sin(az - a.az), Math.cos(az - a.az)), de = el - a.el, d = Math.hypot(da, de);
    if (d < best) { best = d; threat = {az, el, da, de, d}; }
  }
  if (best > ASSIST_CONE) threat = null;
}
const assistK = () => (threat ? 0.4 + 0.6 * Math.min(1, threat.d / ASSIST_CONE) ** 1.5 : 1);
addEventListener('mousemove', (e) => {
  if (S.mode !== 'play' || S.moving > 0 || jam.takesMouse) return;
  if (!document.pointerLockElement && !(e.buttons & 1)) return;
  assistScan(); const k = 0.0021 * (S.zoom ? 1 / ZOOM : 1) * assistK(), w = S.want[S.station];
  if (coop.on) { coop.mouseAim(e.movementX * k, e.movementY * k); return; }
  Object.assign(w, clampAim(STATIONS[S.station], w.az + e.movementX * k, w.el - e.movementY * k));
});
// touch, for whoever chose to run it anyway: drag to swing the guns, hold the plate to fire
if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');
let finger = null;
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch' || finger || S.mode !== 'play') return;
  finger = {id: e.pointerId, x: e.clientX, y: e.clientY};
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!finger || e.pointerId !== finger.id) return;
  if (S.mode === 'play' && S.moving <= 0) {
    const k = 3.2 / Math.max(innerWidth, innerHeight), w = S.want[S.station];
    Object.assign(w, clampAim(STATIONS[S.station], w.az + (e.clientX - finger.x) * k, w.el - (e.clientY - finger.y) * k));
  }
  finger.x = e.clientX; finger.y = e.clientY;
});
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, (e) => { if (finger && e.pointerId === finger.id) finger = null; });
const tFire = $('#tFire');
tFire.addEventListener('pointerdown', (e) => { tFire.setPointerCapture(e.pointerId); onFire.add(e.pointerId); tFire.classList.add('down'); if (S.mode === 'play') S.firing = S.moving <= 0; });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) tFire.addEventListener(t, (e) => { onFire.delete(e.pointerId); if (!onFire.size) { S.firing = false; tFire.classList.remove('down'); } });
$('#tPause').onclick = () => pause();
const held = new Set();
addEventListener('keydown', (e) => {
  held.add(e.code);
  if (S.mode === 'play') {
    const id = ORDER.find((k) => e.code === 'Digit' + STATIONS[k].key);
    if (id && !coop.on) moveTo(id);
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) S.firing = S.moving <= 0; }
    if (e.code === 'KeyN' && !e.repeat) skip();
    if (e.code === 'Escape' || e.code === 'KeyP') pause();
  } else if ((S.mode === 'title' || S.mode === 'results') && e.code === 'Enter' && !e.repeat) manTheGuns();
});
addEventListener('keyup', (e) => { held.delete(e.code); if (e.code === 'Space') S.firing = false; });

let padBtn = [];
// the two endings with a screen of their own: A is their main button, once it can be seen
const endButton = () => { const b = document.querySelector('#traitor .btn, #after.on [data-next], #story.on [data-again]'); return b && getComputedStyle(b).visibility === 'visible' ? b : null; };
function gamepad(dt) {
  const p = [...(navigator.getGamepads?.() || [])].find(Boolean);
  if (!p || coop.on || S.mode === 'room') return false;
  const down = (i) => p.buttons[i]?.pressed, hit = (i) => down(i) && !padBtn[i];
  if (p.buttons.some((b) => b.pressed)) S.pad = true;   // played on a controller: no waiting for a mouse that is never clicked
  if (S.mode === 'play') {
    const ax = (i) => (Math.abs(p.axes[i] || 0) > 0.14 ? p.axes[i] : 0);
    const w = S.want[S.station];
    if (S.moving <= 0) Object.assign(w, clampAim(STATIONS[S.station], w.az + (ax(2) || (jam.active ? 0 : ax(0))) * 2.2 * dt, w.el - (ax(3) || (jam.active ? 0 : ax(1))) * 1.6 * dt));
    const i = ORDER.indexOf(S.station);
    if (hit(4)) moveTo(ORDER[(i + 2) % 3]);
    if (hit(5)) moveTo(ORDER[(i + 1) % 3]);
    if (hit(9)) pause();
    if (hit(3)) skip();
  } else if (hit(0) || hit(9)) (S.mode === 'clip' ? reel.skip() : endButton() ? endButton().click() : manTheGuns());
  const fire = S.mode === 'play' && down(7) && S.moving <= 0;
  padBtn = p.buttons.map((b) => b.pressed);
  return fire;
}

// ---- the frame
const v = new THREE.Vector3(), dir = new THREE.Vector3(), muzzle = new THREE.Vector3();
let shake = 0, recoil = 0, jolt = 0;
const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
const aimM = new THREE.Matrix4(), aimE = new THREE.Euler();
// a red wash on the edge of the screen the hits are coming from
const hurtV = new THREE.Vector3();
let hurtT = 0;
function hurtFrom(p) {
  hurtV.fromArray(p).applyMatrix4(camera.matrixWorldInverse);
  const a = Math.atan2(hurtV.y, hurtV.x), el = $('#hurt');
  el.style.setProperty('--hx', (50 + Math.cos(a) * 62).toFixed(1) + '%');
  el.style.setProperty('--hy', (50 - Math.sin(a) * 62).toFixed(1) + '%');
  hurtT = 0.55;
}
const flying = () => S.mode === 'play' && battle.phase === 'run' && !filmed(battle);
// the cut-out: the mount will not fire while its sight line runs into our own wing, tail or fuselage
const sightLine = new THREE.Raycaster();
sightLine.near = 1.6; sightLine.far = 45;
const cutouts = {}; let ownTris = null;   // written down at the warm-up, while she stands at the origin
const coop = makeCoop(renderer, scene, masked, sound, () => !!battle.guard);
// the crew teach the clutch, and give hell to a gunner who grinds the gears: worse each time, none twice in a row
const GRIND_HELL = ["Clutch! You need the clutch!", "You're stripping the gears! Clutch in first!", "Use the clutch, you idiot!", "You're grinding it to scrap, you useless bastard!", "Clutch! CLUTCH! Are you deaf?", "Hold the clutch down before you touch the lever, you fool!", "Wreck it then, you goddamn moron, see if I care!"];
let grinds = 0, taught = 0, lastHell = -1, easySaid = -99;
const jamSound = {...sound, jam(kind) {
  sound.jam(kind);
  if (kind === 'grind' && S.mode === 'play') {
    const i = Math.min(grinds++, GRIND_HELL.length - 1);
    if (i === GRIND_HELL.length - 1 && lastHell === i) return;
    lastHell = i; call('WAIST', GRIND_HELL[i]);
  }
}};
const jam = makeJam({S, sound: jamSound, flying, coopOn: () => coop.on, gun: () => S.guns[S.station], guard: () => !!battle.guard});
function skip() {
  const to = flying() ? skipTo(battle) : null;
  if (to !== null) battle.t = to;
}
$('#skip').onclick = (e) => { e.currentTarget.blur(); skip(); };
function masked(id = S.station, a = S.aim[S.station]) {
  return (cutouts[id] ||= makeCutout(ownTris ||= triangles(THREE, own.children[0]), STATIONS[id].pivot, sightLine.near, sightLine.far))(dirOf(a.az, a.el));
}
// the raycaster's answer, for tests/cutout.py
function maskedSlow(id, a) {
  sightLine.ray.origin.fromArray(STATIONS[id].pivot); sightLine.ray.direction.fromArray(dirOf(a.az, a.el)); own.updateMatrixWorld();
  return sightLine.intersectObject(own.children[0], true).length > 0;
}
function aimCamera(t) {
  const st = STATIONS[S.station], a = S.aim[S.station];
  if (S.mode !== 'title' && battle.phase === 'shot' && battle.phaseT >= SHOT_CUT && battle.phaseT < SHOT_HIT) {
    // from over our own back, watching her come
    const sh = battle.shame, s = battle.squad.ships.find((x) => x.id === sh.id), l = Math.hypot(...sh.from) || 1;
    camera.position.set(-sh.from[0] / l * 48, -sh.from[1] / l * 48 + 15, -sh.from[2] / l * 48);
    camera.up.set(0, 1, 0); camera.lookAt(s.pos[0], s.pos[1], s.pos[2]);
    return;
  }
  if (S.mode !== 'title' && battle.phase !== 'run' && !(battle.phase === 'shot' && battle.phaseT < SHOT_CUT)) {
    // the end of the run is watched from outside: the load falling away, or the ship going down
    const k = battle.phaseT, lost = battle.phase !== 'drop' && battle.phase !== 'won';
    if (lost) { camera.position.set(62, 26, 70); camera.lookAt(own.position); }
    else if (k < 6.6) {
      // below and off the port bow, sinking slowly: our ship at the top of the frame, the stick stringing out under her
      const u = k / 6.6, d = u * u;
      camera.position.set(-34 - 26 * u, -16 - 120 * d, -26 + 30 * u); camera.lookAt(0, -15 - 135 * d, 8 + 38 * d);
    } else {
      // then the city, as the load arrives
      camera.position.set(-260, -1100, -1300); camera.lookAt(0, -2200, 500);
    }
    return;
  }
  if (own.userData.fell && !filmed(battle)) { own.userData.fell = 0; own.position.set(0, 0, 0); own.rotation.set(0, 0, 0); combat.bank(null); }
  if (filmed(battle) && S.mode !== 'title') {   // out of the cloud and down on them, seen from ahead and below: us coming down close by, and beyond us her with the fighters behind her
    const f = falling(battle), side = battle.guard.side, h = f.her, tall = camera.aspect < 1, w = tall ? 0.88 - 0.16 * f.u : 0.8 - 0.32 * f.u;   // held upright the picture is narrow: from further off and further round, or our own ship is cut off at the edge
    if (!own.userData.fell) { own.userData.fell = 1; combat.bank([-14 * side, CEIL, 26]); }
    own.position.set(...f.p); own.rotation.set(f.pitch, 0, f.roll);
    if (S.mode === 'play' && f.p[1] < CEIL && f.p[1] > 12 && Math.random() < 0.4) combat.wisp(f.p);
    camera.position.set((tall ? -60 : -30) * side, -9 + 5 * f.u, (tall ? -82 : -50) - 6 * f.u); camera.up.set(0, 1, 0);
    camera.lookAt(h[0] + (f.p[0] - h[0]) * w, h[1] + (f.p[1] - h[1]) * w, h[2] + (f.p[2] - h[2]) * w);
    return;
  }
  let px, py, pz, az = a.az, el = a.el;
  if (S.mode === 'title' || S.mode === 'room') {
    // the title and the two-gunner room drift round the ship
    const k = t * 0.06 + 2.35;
    camera.position.set(Math.sin(k) * 34, 7 + Math.sin(t * 0.11) * 5, Math.cos(k) * 34);
    camera.up.set(0, 1, 0); camera.lookAt(0, 0.5, 0);
    // on the title the menu card has the left of the screen, so the ship is held in the clear right
    if (S.mode === 'title' && innerWidth > 1000) camera.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.22, 0, innerWidth, innerHeight);
    else if (camera.view?.enabled) camera.clearViewOffset();
    return;
  }
  if (camera.view?.enabled) camera.clearViewOffset();
  [px, py, pz] = st.pivot;
  camera.position.set(px, py, pz);
  const j = shake * 0.0022, [jx, jy, jr] = hits.kick();
  const [sx, sy] = camShake(j / 2, 0.016);
  // a man holding on in a moving aeroplane: the view sways, the guns punch it, a near burst throws it
  const h = lessMotion.matches ? 0 : S.mode === 'play' ? 1 : 0, kickUp = lessMotion.matches ? recoil * 0.001 : recoil * 0.0042;
  const hx = h * (0.0032 * Math.sin(t * 1.73) + 0.0021 * Math.sin(t * 4.1 + 1) + jolt * 0.02 * Math.sin(t * 23));
  const hy = h * (0.0036 * Math.sin(t * 1.31 + 2) + 0.0017 * Math.sin(t * 3.3) + jolt * 0.016 * Math.sin(t * 19 + 1));
  const hz = h * (0.0055 * Math.sin(t * 1.07) + recoil * 0.0022 * Math.sin(t * 61) + jolt * 0.034 * Math.sin(t * 31));
  camera.rotation.set(el + sx + jx + hx + kickUp, -az + sy + jy + hy, jr + hz, 'YXZ');
  if (battle.guard && battle.phase === 'run') { const w = white(battle), k = battle.guard.stage === 'drop' ? 1 : -0.6; camera.rotation.z += k * battle.guard.side * 0.2 * w; camera.rotation.x -= 0.05 * k * w; }   // she leans into the dive
}
// the crew call out only who comes for us: the ones round her are what we came for
let ears = null;
const MUTE_SQUAD = {ships: []};   // how the ships are doing is told by guard.js itself: the old lines say a ship is lost when she is only hurt
function heard() { if (!battle.guard) return battle; if (!ears || Object.getPrototypeOf(ears) !== battle) ears = Object.create(battle); ears.enemies = battle.enemies.filter((e) => e.prey === null); ears.squad = MUTE_SQUAD; return ears; }
// what the guard ship's story does on the screen, the guns and the sound
function guardEvents(ev) {
  const g = battle.guard;
  if (g.stage === 'drop' && g.t > 0.75 && !g.faced) {   // in the white the turret is turned for him to the ship in trouble, on the gun that reaches
    g.faced = true; const at = lookAt(battle); if (at && coop.on) coop.face(at); if (at && !coop.on) { if (S.station !== at.gun) setStation(at.gun); const a = clampAim(STATIONS[at.gun], at.az, at.el); S.want[at.gun] = {...a}; S.aim[at.gun] = {...a}; }
  }
  if (g.stage === 'end' && g.lookBack && !S.firing) S.want[S.station] = {...g.lookBack};   // she is safe: the turret turns back to her to see her wobble her wings
  if (g.stage === 'climb') g.lookBack = null;
  if (g.stage === 'calm') g.faced = g.faced2 = false;
  for (const e of ev) {
    if (e.type === 'dive') { shake = Math.max(shake, 5); jolt = Math.max(jolt, 0.5); sound.boom(260); }
    if (e.type === 'saved' && !coop.on && !g.faced2) { g.faced2 = true; const s = battle.squad.ships[e.id], q = s.pos.map((c, k) => c - STATIONS[S.station].pivot[k]); g.lookBack = clampAim(STATIONS[S.station], Math.atan2(q[0], -q[2]), Math.atan2(q[1], Math.hypot(q[0], q[2])) - 0.2); }
    if (e.type === 'shiphit') combat.torn(e.p);
    if (e.type === 'assist') combat.tracer(e.from, e.to);
    if (e.type === 'shiplost') { combat.boom(e.p, 20); sound.boom(Math.hypot(...e.p)); sound.dying(); }
    guardHud.event(e, battle);
  }
}

const cine = makeCine({S, scene, camera, scenePass, post, world, own, friends, fighters, combat, rounds, sound, fx, guncam, coop, setStation, pause, lock, storm, battle: () => battle});
function step(dt) {
  const film = cine.on, gone = cine.frame(dt);
  if (film) padBtn = [...([...(navigator.getGamepads?.() || [])].find(Boolean)?.buttons || [])].map((b) => b.pressed);   // the press that ended a film is not a second press for the game
  if (gone) return;
  S.t += dt;
  const t = S.t, padFire = gamepad(dt);
  if (battle.guard) { if (battle.guard.stage !== 'drop') battle.guard.film = !coop.on; battle.sky = guardSky(battle); }
  const night = world.update(t, dt, battle, S.mode, storm.flash);
  storm.update(dt, S, battle, night, sound, combat);
  sound.night(night, S.mode === 'play');
  if (flying()) shake = Math.max(shake, night.buffet * (0.8 + 2.2 * Math.sin(t * 1.7) ** 2));
  if (S.mode !== 'play') voice.step(heard(), dt, S, coop.on, []);
  if (S.mode !== 'pause') poseSquad(battle.squad, dt);
  drawSquad(S.mode === 'play' ? dt : 0);
  propTurn.value = (t * 13) % (Math.PI * 2);   // about two turns a second: what is left to see of twenty

  if (S.moving > 0) {
    S.moving -= dt;
    if (S.next && S.moving <= 0.35) { setStation(S.next); S.next = null; }
  }
  $('#fade').style.opacity = S.moving > 0 ? Math.sin(Math.min(1, S.moving / 0.7) * Math.PI) : 0;

  const id = S.station, st = STATIONS[id], g = S.guns[id];
  if (S.mode === 'play' && S.moving <= 0 && !jam.active) {
    const kx = (held.has('KeyD') || held.has('ArrowRight') ? 1 : 0) - (held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0);
    const ky = (held.has('KeyW') || held.has('ArrowUp') ? 1 : 0) - (held.has('KeyS') || held.has('ArrowDown') ? 1 : 0);
    if (kx || ky) { const w = S.want[id]; Object.assign(w, clampAim(st, w.az + kx * 1.9 * dt, w.el + ky * 1.3 * dt)); }
  }
  Object.assign(S.aim[id], clampAim(st, ...Object.values(slew(S.aim[id], S.want[id], st.slew, dt))));

  if (coop.on) coop.step(dt, flying(), S.firing, held, rounds, sound, battle);
  const trigger = !coop.on && flying() && (S.firing || padFire) && S.moving <= 0;
  S.masked = trigger && masked();
  assistScan();
  if (threat && threat.d > 0.04 && !g.locked && !jam.active) { const w = S.want[id], pull = Math.min(1, dt * 1.2) * 0.25; Object.assign(w, clampAim(st, w.az + threat.da * pull, w.el + threat.de * pull)); }   // a gentle drift toward him while searching
  const wasLocked = g.locked, rule = battle.guard ? guardGun(battle.t) : GUN;
  const fired = stepGun(g, trigger && !S.masked, dt, rule);
  if (g.locked && !wasLocked) { shake = 9; jolt = Math.max(jolt, 0.7); recoil = 1.6; sound.boom(18); grinds = 0; lastHell = -1; if (!battle.guard && taught++ < 3) call('WAIST', document.body.classList.contains('touch') ? 'Pull the clutch in! Hold CLUTCH, then work the lever!' : 'Pull the clutch in! Hold Shift, then work the lever!'); }   // the gun seizes: a kick, a rattle, a clank
  if (g.locked && !jam.active && flying()) shake = Math.max(shake, 0.6 + 0.4 * Math.sin(t * 70));   // and it rattles while it sits there
  for (const k of ORDER) if (k !== id) stepGun(S.guns[k], false, dt);
  if (jam.update(Math.max(dt, S.rawDt || 0), trigger || (!coop.on && (S.firing || padFire))) === 'crew') call('WAIST', 'There! She will fire again.');
  if (battle.guard) {   // hot barrels hiss before they jam, and somebody says so
    const hot = !flying() ? 0 : coop.on ? Math.max(...coop.gunners.map((q) => q.gun.heat)) : g.heat; sound.steam((hot - WARM) / (1 - WARM));
    if (hot > 0.72 && S.t - easySaid > 25) { easySaid = S.t; call('WAIST', 'She is getting hot! Short bursts!'); }
  }
  camera.visible = true;
  aimCamera(t);
  combat.cut = !battle.guard && !!killcam.frame(dt, battle, S);
  camera.updateMatrixWorld();
  if (fired) {
    mount.fired(); sound.gun(); shake = 1; recoil = 1;
    // the rounds leave along the guns' line, whatever the gunner's head is doing
    aimM.makeRotationFromEuler(aimE.set(S.aim[id].el, -S.aim[id].az, 0, 'YXZ')).setPosition(camera.position);
    for (let n = 0; n < fired; n++) {
      for (const s of [-1, 1]) {
        muzzle.set(s * 0.335, -0.235, -1.8).applyMatrix4(camera.matrixWorld);
        // both guns converge on the sight line 320 m out, with a little scatter
        v.set((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7, -620).applyMatrix4(aimM);
        dir.subVectors(v, muzzle).normalize();
        rounds.spawn(muzzle, dir, (g.shots + n) % GUN.tracerEvery === 0);
      }
    }
  }
  shake *= Math.exp(-14 * dt); recoil *= Math.exp(-17 * dt); jolt *= Math.exp(-3.1 * dt);
  mount.update(dt, g.heat);
  rounds.view = {eye: camera.getWorldPosition(eyeV), look: coop.on ? null : camera.getWorldDirection(lookV), f: innerHeight / 2 / Math.tan(camera.fov * D2R / 2)}; combat.two = coop.on;
  rounds.update(S.mode === 'pause' ? 0 : dt, S.mode === 'play' ? roundHits : null);
  if (S.mode === 'play') {
    battle.squad.look = coop.on ? coop.gunners.map((q) => ({o: STATIONS[q.id].pivot, d: dirOf(q.aim.az, q.aim.el)})) : [{o: st.pivot, d: dirOf(S.aim[id].az, S.aim[id].el)}];
    restart.update(dt);
    const ev = battle.guard ? stepGuard(battle, dt) : stepBattle(battle, dt);
    if (battle.guard) guardEvents(ev);
    if (battle.phase === 'run' && ev.some((e) => e.type === 'wave')) saved = saveRaid(battle, crew);
    if (!battle.guard) stepLull(battle, dt);
    if (FULL_SKY && !battle.guard) stepSky(battle, dt, coop.on ? coop.gunners[S.t % 10 < 5 ? 0 : 1].aim : {...S.aim[id], half: Math.atan(Math.tan(camera.userData.wide * D2R / 2) * camera.aspect)});
    $('#goal').hidden = battle.phase !== 'run' || battle.t > (battle.guard ? 2.4 : 9);
    const crewSaid = stepCrew(crew, battle, ev, coop.on ? coop.gunners.find((q) => q.gun.locked && !q.gun.called)?.gun || {} : g);
    for (const c of crewSaid.concat(voice.step(heard(), dt, S, coop.on, crewSaid.concat(ev.filter((e) => e.type === 'say'))))) call(c.who, c.text);
    for (let i = said.length - 1; i >= 0; i--) {
      said[i].t -= dt;
      said[i].p.classList.toggle('old', said[i].t < 0.5);
      if (said[i].t <= 0) said.splice(i, 1)[0].p.remove();
    }
    for (const e of ev) {
      if (e.type === 'boom') { combat.boom(e.p, 22); sound.boom(Math.hypot(...e.p)); }
      if (e.type === 'flak') { world.flak(e.p, e.near); combat.flak(e.p, e.near); sound.flak(Math.hypot(...e.p), e.near, panOf(e.p)); if (e.near) { jolt = 1; panic.near(); chatter.flak(); shake = 7; coop.shake(7); coop.buzz(320); hurtFrom(e.p); } }
      if (e.type === 'drop') { sound.whistle(); S.impactsDue = true; if (battle.guard && !coop.on) closing(); }
      if (e.type === 'lost') sound.boom(20);
      if (e.type === 'drop') combat.drop([[0, 0, 0], ...battle.squad.ships.filter((s) => !s.escort && s.state === 'ok').map((s) => [s.x, s.y, s.z])]);
      if (e.type === 'say') { call(e.who, e.text); if (battle.squad.ships.some((s) => s.state === 'falling' && s.t < 0.2)) sound.dying(); }
      if (e.type === 'chute') combat.chute(e.p);
      if (e.type === 'shot') { sound.dread(); sound.dying(); }
      if (e.type === 'shipboom') {
        const d = Math.hypot(...e.p), near = 1 / (1 + d / 140);
        combat.boom(e.p, e.big ? 36 : 22);
        if (e.big) for (let n = 0; n < 3; n++) combat.boom(e.p.map((c) => c + (Math.random() - 0.5) * 26), 18);
        sound.boom(d);
        shake = Math.max(shake, (e.big ? 16 : 8) * near); coop.shake((e.big ? 16 : 8) * near);
        if (e.big) { blastT = Math.max(blastT, 0.35 + 0.65 * near); coop.buzz(420); }
      }
      if (e.type === 'lost') combat.boom([3, 0, -2], 14);
      if (e.type === 'end') (!mission.on && cine.victory(results)) || results();
    }
    blastT = Math.max(0, blastT - dt * 1.3);
    $('#blast').style.opacity = (blastT * blastT).toFixed(2);
    $('#dread').style.opacity = battle.shame && battle.phase !== 'run' ? Math.min(1, battle.phase === 'shot' ? battle.phaseT / 1.2 : 1).toFixed(2) : 0;
    $('#shame').hidden = !(battle.shame && battle.phase === 'shot' && battle.phaseT > SHOT_HIT + 0.7);
    if (battle.phase === 'shot' && battle.phaseT >= SHOT_HIT) {
      const k = battle.phaseT - SHOT_HIT;
      own.position.set(k * 3, -5 * k * k, k * 7);
      own.rotation.set(-k * 0.09, 0, -k * 0.22);
      if (Math.random() < dt * 9) combat.boom([own.position.x + (Math.random() - 0.5) * 18, own.position.y, own.position.z + (Math.random() - 0.5) * 12], 5);
    }
    if (S.impactsDue && battle.phase === 'drop' && battle.phaseT > 7.2) { S.impactsDue = false; sound.impacts(); }
    if (battle.phase === 'lost') {
      const k = battle.phaseT;
      own.position.set(k * 3, -5 * k * k, k * 7);
      own.rotation.set(-k * 0.09, 0, -k * 0.22);
      if (Math.random() < dt * 9) combat.boom([own.position.x + (Math.random() - 0.5) * 18, own.position.y, own.position.z + (Math.random() - 0.5) * 12], 5);
    }
    if (battle.phase === 'run' || battle.phase === 'drop') for (const f of engineFires(battle.damage, battle.eng)) combat.trail(f.x, f.fire, dt);
    $('#skip').hidden = !!battle.guard || skipTo(battle) === null;
    document.body.classList.toggle('cine', filmed(battle) || battle.phase !== 'run' && !(battle.phase === 'shot' && battle.phaseT < SHOT_CUT));
    if (battle.damage > shownDamage + 0.5) { shake = Math.max(shake, 2.2); shownDamage = battle.damage; }
    if (battle.damage < shownDamage) shownDamage = battle.damage;
    hitT -= dt; hurtT -= dt;
    let shooter = null, atUs = null;
    for (const e of battle.enemies) {
      if (!e.firing) continue;
      if (!shooter || Math.hypot(...e.p) < Math.hypot(...shooter.p)) shooter = e;
      if (e.prey == null && (!atUs || Math.hypot(...e.p) < Math.hypot(...atUs.p))) atUs = e;
    }
    if (flying() && !coop.on) hits.watch(battle.damage, ev.find((e) => e.type === 'flak' && e.near)?.p || atUs?.p);
    sound.tick(dt, {damage: battle.damage, flak: battle.t >= FLAK.from, running: battle.phase === 'run', pan: atUs ? panOf(atUs.p) : null});
    if (battle.guard) shooter = atUs;   // red at the edge only when it is us they hit
    if (shooter && hurtT < 0.2) { hurtFrom(shooter.p); if (coop.on) coop.buzz(110); }
    $('#hurt').style.opacity = battle.phase === 'run' ? Math.max(0, hurtT / 0.55).toFixed(2) : 0;
  }
  combat.update(battle, S.mode === 'play' ? dt : 0);
  if (S.mode !== 'pause') { hits.update(dt); combat.puffs(dt); fx?.update(dt, camera); }
  combat.point(battle.guard ? {enemies: battle.enemies.filter((e) => e.prey === null)} : battle, flying() && S.moving <= 0 && !coop.on);
  if (battle.guard) guardHud.update(battle, flying(), dt, coop.on ? coop.gunners.map((q) => q.camera) : null);
  const pm = performance.now();
  combat.mark(battle, flying() && S.moving <= 0 && !coop.on, storm.range);
  prof.mark += performance.now() - pm;
  for (const seat of [0, 1]) combat.point(battle.guard ? {enemies: battle.enemies.filter((e) => e.prey === null)} : battle, coop.on && flying(), coop.gunners[seat]?.camera, $('#arrow' + seat), seat ? 0.75 : 0.25, 0.5);
  guncam.update(battle, S.aim[id], S.mode === 'play' ? dt : 0, flying() && S.moving <= 0 && !coop.on && !S.zoom);
  sight.update(id, battle, S.aim[id], dt, t, storm.range, flying() && S.moving <= 0 && !coop.on);
  const base = fitFov(54, camera.aspect, 44);   // held upright, 54 degrees tall was only 26 across: you could not find a fighter
  camera.userData.wide = base;
  const fov = S.zoom && flying() ? 2 * Math.atan(Math.tan(base * D2R / 2) / ZOOM) / D2R : base;   // the gunsight zoom: 2.5x
  S.fov += (fov - S.fov) * (1 - Math.exp(-18 * dt));   // about 0.15 s in and out
  document.body.classList.toggle('scoped', S.zoom && flying());
  $('#tZoom').classList.toggle('on', S.zoom);
  if (Math.abs(camera.fov - S.fov) > 0.01) { camera.fov = S.fov; camera.updateProjectionMatrix(); }
  if (S.zoom && flying()) {   // the etched reticle lies on the guns' line, not on the middle of a shaking view; the small ring is where to shoot
    camera.updateMatrixWorld(); const put2 = (el, d) => { el.hidden = !d; if (!d) return; v.copy(d).add(camera.position).project(camera); if (v.z > 1) { el.hidden = true; return; } el.style.transform = `translate(${(v.x * innerWidth / 2).toFixed(1)}px, ${(-v.y * innerHeight / 2).toFixed(1)}px)`; };
    put2(scopeRet, dir.set(0, 0, -1).applyEuler(aimE.set(S.aim[id].el, -S.aim[id].az, 0, 'YXZ'))); put2(scopeLead, sight.lead);
  }
  if (!battle.guard) officer(battle, S.mode, dt);
  panic.update(dt, battle, S.mode);
  chatter.update(dt, heard(), S);
  traitor.update(dt, battle, S.mode, S.firing && S.masked);
  mission.update(battle, S.mode, dt);
  hud(g, S.aim[id]);
}

const last = {};
function put(sel, text) { if (last[sel] !== text) { last[sel] = text; $(sel).textContent = text; } }
// the guard raid: a gun that has been empty or jammed for a second and a half points at the one to take instead
const swapTip = document.createElement('div'); swapTip.id = 'swapTip'; swapTip.hidden = true; swapTip.innerHTML = '<i></i><span>SWITCH GUN</span>'; $('#hud').append(swapTip);
let deadAt = 0, deadGun = null, swapTo = null;
function switchGun(g) {
  const dead = battle.guard && !coop.on && flying() && S.moving <= 0 && (g.ammo <= 0 || g.locked);
  if (!dead || deadGun !== S.station) { deadAt = S.t; deadGun = S.station; }
  const to = dead && S.t - deadAt > 1.5 ? swapTo && S.guns[swapTo].ammo > 0 && swapTo !== S.station ? swapTo : otherGun(S.station, S.guns, battle.enemies) : null;   // once pointed at, it stays that one
  if (to === swapTo) return;
  swapTo = to; swapTip.hidden = !to; document.body.classList.toggle('swapgun', !!to);
  for (const b of document.querySelectorAll('#stations button')) {
    b.classList.toggle('take', b.dataset.st === to); if (b.dataset.st !== to) continue;
    const r = b.getBoundingClientRect(), up = document.body.classList.contains('touch'); swapTip.classList.toggle('above', up);
    swapTip.style.left = (up ? Math.max(8, r.left, innerWidth > innerHeight ? tZoom.getBoundingClientRect().right + 6 : 0) : r.right + 6) + 'px'; swapTip.style.top = (up ? r.top - 4 : r.top + r.height / 2) + 'px';
  }
}
let gaugeAt = 0;
function hud(g, a) {
  const nowG = performance.now();
  if (nowG - gaugeAt >= 45) { gaugeAt = nowG; drawGauges(g, a); }   // the dials do not need 60 redraws a second
  switchGun(g);
  put('#gunMsg', g.ammo <= 0 ? (battle.guard ? 'EMPTY' : 'OUT OF AMMUNITION: MOVE TO ANOTHER GUN') : g.locked ? '' : S.masked ? 'CUT-OUT: OUR OWN SHIP' : '');
}
function drawGauges(g, a) {
  gauges({...instruments(battle.t, battle.damage, battle.eng), ...(battle.guard ? {toTarget: eta(battle)} : {}), az: a.az, el: a.el, ammo: g.ammo, heat: g.heat, locked: g.locked, kills: battle.kills, damage: battle.damage});
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// for the play script: one aircraft alone, nose to -z, seen from its starboard rear quarter
let subject = null;
function inspect(kind) {
  if (subject) scene.remove(subject);
  subject = null;
  if (kind) { subject = makePlane(kind, skin); subject.position.set(9000, 0, 9000); subject.scale.setScalar(kind === 'b17' ? 1 : kind === 'b24' ? 0.8 : kind === 'spitfire' ? 2.1 : 2.4); scene.add(subject); }
}
// dynamic resolution (core/quality): a device that cannot hold about 50 frames a second draws fewer pixels, gets them back when it can, and starts there on its next visit. A phone may go
// below 1.0 when it must; a screen at 1.0 is left alone (?fixedres turns it off).
const PHONE = matchMedia('(pointer:coarse)').matches, FULL = Math.min(devicePixelRatio, 2);
const PR = [FULL, ...[1.75, 1.5, 1.25, 1, ...(PHONE ? [0.85, 0.7] : [])].filter((p) => p < FULL - 0.05)], kept = (() => { try { return localStorage; } catch { return null; } })();
const quality = createQuality({levels: PR.length, start: firstLevel(PR.length), key: 'dday-quality', sig: [screen.width, screen.height].sort((a, b) => a - b).join('x') + '@' + devicePixelRatio, store: kept, on: PR.length > 1 && !location.search.includes('fixedres')});
let shownPR = 0;
function adaptResolution(ms) {
  const i = quality.frame(ms, S.mode === 'play'); if (i === shownPR) return;
  shownPR = i; renderer.setPixelRatio(PR[i]); resize();
}
if (quality.state().level && !location.search.includes('fixedres')) { shownPR = quality.level; renderer.setPixelRatio(PR[shownPR]); resize(); }
const prof = {step: 0, render: 0, frames: 0, mark: 0};   // CPU ms in the game step and in the render submit; read by tests/prof.py
let prev = performance.now();
let drawing = location.search.includes('oneatatime') || location.search.includes('nowarm');   // nothing is drawn behind the loading film until the shaders are built: a drawing builds them one after the other
renderer.setAnimationLoop((now) => {
  adaptResolution(now - prev);
  const dt = Math.min(0.05, (now - prev) / 1000);
  S.rawDt = Math.min(0.25, (now - prev) / 1000);   // the jam lever's clutch runs on real time: a hitch (the jam film starting) must not slow the pedal under the player's hand
  S.fps += ((1000 / Math.max(1, now - prev)) - S.fps) * 0.05;
  prev = now;
  const p0 = performance.now();
  step(dt);
  prof.step += performance.now() - p0;
  if (subject) { camera.position.set(9019, 17, 9017); camera.lookAt(9000, 0, 9000); camera.fov = 50; camera.updateProjectionMatrix(); }
  // the mount hangs off the camera and belongs to the gunner's view only
  const manned = battle.phase === 'run' || (battle.phase === 'shot' && battle.phaseT < SHOT_CUT);
  const mountOn = S.mode !== 'title' && !filmed(battle) && S.mode !== 'room' && manned && !subject;
  mount.lit(mountOn && !cine.on);
  for (const c of camera.children) if (!c.userData.keepVisible) c.visible = mountOn && !(S.zoom && S.fov < camera.userData.wide * 0.75);   // through the gunsight there is only sky
  killcam.hide();
  if (!drawing) return;
  if (cine.render()) return;
  if (coop.on && manned && !subject) { coop.render(); return; }
  coop.hideViews();
  guncam.render();
  storm.frame(dt);
  const p1 = performance.now();
  post.render();
  prof.render += performance.now() - p1; prof.frames++;
});

// every shader and pipeline is built now, behind the loading screen: the first seconds of play used to stall for 1 to 4 s each (the intro, the first
// play frame, the first fighters: measured 2.3 fps over the first 10 s after the tap). One frame is drawn with everything in the scene and on the
// camera made visible, an enemy of each kind present, and nothing frustum-culled, then it is all put back.
// ---- the warm-up: every material is built for the gunner's camera and for the film camera before it is needed, or the first look at it is a freeze. In two parts: the aeroplanes, guns, sky and
// sea before START; the sparks, glows and smoke and the film camera's own copies behind the title and the films, a few at a time.
// The slices draw the scene pass itself, off the screen. (Through post.render() the pass draws once per screen frame, and most slices drew nothing: 59 pieces were built while loading and
// 185 after START, in freezes of 2.4 and 1.7 s.)
function warmDraw(objs, cam = camera, extra = null) {
  const part = [], keep = scenePass.camera, t = performance.now(), lost = objs.filter((o) => !o.parent);   // the example fighters: the game takes them out of the scene, there being no such enemy
  if (extra) scene.add(extra); for (const o of lost) scene.add(o);
  for (const top of objs) top.traverse((o) => { part.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
  try { scenePass.camera = cam; scenePass.updateBefore({renderer}); } catch (e) { console.warn('D-Day: a warm-up slice failed', e); }
  scenePass.camera = keep;
  for (const [o, v, f] of part) { o.visible = v; o.frustumCulled = f; }
  if (extra) scene.remove(extra); for (const o of lost) scene.remove(o);
  (window.__warmParts ||= []).push([Math.round(performance.now() - t), (cam === camera ? '' : 'film: ') + objs.map((o) => o.name || o.type).join(' ')]);
}
// the same pieces, only their shaders and nothing drawn: the browser builds these side by side on several cores, where a drawing waits for one after the other (7 of the 9 s before START)
function buildShaders(objs, cam = camera, into = scenePass.renderTarget, alone = false) {
  const part = [], target = renderer.getRenderTarget(), mrt = renderer.getMRT(), lost = objs.filter((o) => !o.parent); for (const o of lost) scene.add(o);
  if (into === scenePass.renderTarget) { into.samples = renderer.samples; into.texture.type = renderer.getColorBufferType(); }   // the pass sets these at its first drawing, which has not been yet
  for (const top of objs) top.traverse((o) => { part.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
  // a single mesh deep inside an aeroplane: its parents are shown, everything beside it is not
  const line = new Set(objs), roots = []; if (alone) for (const o of objs) { let a = o; while (a.parent && a.parent !== scene) { a = a.parent; if (!line.has(a)) { line.add(a); part.push([a, a.visible, a.frustumCulled]); a.visible = true; } } if (!a.parent) { roots.push(a); scene.add(a); } }
  const beside = [...line].filter((o) => !objs.includes(o)).flatMap((a) => a.children);
  const away = alone ? [...scene.children, ...beside].filter((o) => o.visible && !line.has(o) && !o.getObjectByProperty('isLight', true)) : []; for (const o of away) o.visible = false;   // only these pieces, so that a slice stays short
  let done = null;
  try { renderer.setRenderTarget(into); renderer.setMRT(into === scenePass.renderTarget ? scenePass.getMRT() : null); done = renderer.compileAsync(scene, cam); } catch (e) { console.warn('D-Day: shaders could not be built ahead', e); }
  renderer.setRenderTarget(target); renderer.setMRT(mrt); for (const o of away) o.visible = true; for (const o of [...lost, ...roots]) scene.remove(o);
  for (const [o, v, f] of part) { o.visible = v; o.frustumCulled = f; }
  return Promise.race([Promise.resolve(done).catch((e) => console.warn('D-Day: shaders could not be built ahead', e)), nap(20000)]);   // one that fails never answers: it is built at its first drawing then
}
const slices = (list, n) => Array.from({length: Math.ceil(list.length / n)}, (_, i) => list.slice(i * n, i * n + n));
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
// until the graphics card has done everything it was given. Shaders are built over there long after our own code has moved on, and while it is behind no touch gets through:
// START was on the screen and answered 4 to 7 s later.
const caughtUp = () => Promise.race([Promise.resolve(renderer.backend?.device?.queue?.onSubmittedWorkDone?.()).catch(() => {}), nap(6000)]);
// the turn for home shows copies of every aeroplane: they are made and drawn once while the bombs fall, one at a time
async function closing() { const film = cine.camera; if (!film || !cine.ahead) return; for (const make of cine.ahead()) { await nap(250); if (battle.phase !== 'drop') return; const o = make(); await nap(200); if (battle.phase !== 'drop') return; warmDraw([o], film); } }
// what START does not wait for: the city, the bomb, the parachutist, the gunner of the flyover. Each is warmed up as it comes in, before the pieces still in line.
const arrived = [];
let coming = 0;
function fetchLate(warm) {
  const pieces = [...combat.late().map((w) => [w, warm]), ...(cine.late?.() || []).map((w) => [w, warm]), [loadCity(), (show) => arrived.push(() => show(renderer))]];
  for (const [wait, then] of pieces) {
    coming++;
    wait.then(then).catch((e) => console.error('D-Day: a late piece did not load', e)).then(() => { if (!--coming) performance.mark('dday late pieces in'); });
  }
}
const rank = (o) => (o.parent === camera ? 0 : 1);
async function warmUp() {
  if (location.search.includes('nowarm')) { guncam.ready = true; fetchLate(() => {}); (async () => { while (coming || arrived.length) { arrived.shift()?.(); await nap(100); } window.__warmDone = true; })(); return; }
  const t0 = performance.now(), mk = (id, kind) => ({id, kind, hp: 99, p: [0, 0, -400], v: [0, 0, 0.001], state: 'run', passes: 9, aim: [0, 0, 0], t: 0, firing: false, ph: 1});
  const fake = {enemies: [mk(-1, 'bf109'), mk(-2, 'fw190')], squad: battle.squad, phase: 'run', t: 0};
  combat.update(fake, 0);
  // the enemy fighters, and the fire and smoke of the first hit: nobody meets them for ten seconds, so they are built first thing after START is there. (Among the pieces below they were gone
  // again before their turn came, and the first fighter to come close froze the picture for a third of a second.)
  const foes = scene.children.filter((o) => o.userData.tier === 'enemy'); for (const o of foes) scene.remove(o);
  fx?.warm?.({compile() {}}, scene, camera); const puffs = [...(fx?.batches?.values() || [])].map((b) => b.mesh);
  await cine.ready; performance.mark('dday gunner figure in');
  for (const id of ORDER) { masked(id, {az: 0, el: 0}); await nap(4); }   // the cut-out's lists
  const tops = [...scene.children, ...camera.children].filter((o) => o !== camera), solid = tops.filter((o) => !o.isSprite && !puffs.includes(o)), glows = tops.filter((o) => o.isSprite);
  // the guard raid opens from outside, above the cloud: the gunner's own mount, the rain and murk and the second gunner's guns are not to be seen on the title, so START does not wait for them.
  // They are the first things built after it, the mount first of all. Only on a first visit, with the newsreel to build behind: later visits are in the air sooner, and waited 0.25 s longer in one piece for it.
  const lit = (o) => o.isLight || !!o.getObjectByProperty('isLight', true), away = (o) => o.parent === camera || (o.visible === false && o.userData.tier !== 'ship');   // the ships stay: the film of a second visit opens with them
  const hands = battle.guard && !seenFilm('reel') && !location.search.includes('oneatatime') ? solid.filter((o) => away(o) && !o.userData.keepVisible && !lit(o)).sort((a, b) => rank(a) - rank(b)) : [], first = solid.filter((o) => !hands.includes(o));
  if (!location.search.includes('oneatatime')) {
    const built = []; for (const part of slices(first, 12)) { built.push(buildShaders(part)); await nap(4); }
    // a slow phone may take its twelve seconds, but then something is finished every now and then; five seconds without one shader finished means that the browser gives no answer at all
    let last = performance.now(), all = false; for (const b of built) b.then(() => { last = performance.now(); }); Promise.all(built).then(() => { all = true; });
    for (const end = last + 12000; !all && performance.now() < Math.min(end, last + 5000);) await nap(50);
    performance.mark('dday shaders built');
  }
  drawing = true;
  for (const part of slices(first, 12)) { warmDraw(part); await nap(4); }
  performance.mark('dday first drawing asked for');
  combat.update({...fake, enemies: []}, 0);
  await caughtUp();
  window.__warmMs = Math.round(performance.now() - t0);
  // the gun camera's small picture needs its own copies (a freeze of 1.1 s on its first look): built side by side behind the title, and it stays away until they are done
  if (location.search.includes('oneatatime') || !guncam.target) guncam.ready = true;   // a phone has no gun camera
  else (async () => {
    await nap(50);   // START first
    const built = []; for (const part of slices(solid.filter((o) => o.parent === scene), 6)) { built.push(buildShaders(part, guncam.camera, guncam.target, true)); await nap(S.mode === 'play' ? 120 : 16); }
    await Promise.all(built); guncam.ready = true; performance.mark('dday gun camera built');
  })();
  window.__later = hands.length; const own1 = new Set(), mountJobs = hands.flatMap((o) => { const ms = []; o.traverse((m) => { if (m.material && !Array.isArray(m.material) && !own1.has(m.material)) { own1.add(m.material); ms.push(m); } }); return [...ms.map((m) => () => buildShaders([m], camera, undefined, true)), () => warmDraw([o])]; });
  const film = cine.camera, glass = cine.prepare?.() || null, later = solid.filter((o) => o.parent);   // the two model fighters are gone again
  // one glow of each kind builds its shader (0.4 s), the others of the kind only follow: the kinds one by one first, then the rest in handfuls
  const kinds = new Map(); for (const o of glows) { const m = o.material, k = [m.blending, m.depthTest, m.depthWrite, m.sizeAttenuation, !!m.map, !!m.alphaMap, m.fog, m.toneMapped, m.alphaTest > 0, m.type, m.colorNode?.id, m.opacityNode?.id].join(); kinds.set(k, [...(kinds.get(k) || []), o]); }
  const each = [...[...kinds.values()].map((l) => [l[0]]), ...slices([...kinds.values()].flatMap((l) => l.slice(1)), 12)];
  window.__warmKinds = kinds.size;
  if (film) { film.aspect = camera.aspect; film.updateProjectionMatrix(); }   // ?nocine has no film camera
  // for the film camera: first only the shaders of these pieces, built beside the running game, then the drawing. Drawn straight away each was a pause of up to half a second, and who taps START at once is playing by then
  // One material at a time: a whole aeroplane in one go was half a second.
  const built2 = new Set(), forFilm = (l, g = null) => {
    const ms = []; for (const o of g ? [g] : l) o.traverse((m) => { if (m.material && !Array.isArray(m.material) && !built2.has(m.material)) { built2.add(m.material); ms.push(m); } });
    return [...ms.map((m) => () => buildShaders([m], film, undefined, true)), () => (g ? warmDraw([g], film, g) : warmDraw(l, film))]; };
  const flyover = !film ? [] : [...(glass ? forFilm([], glass) : []), ...slices(later, 2).flatMap((l) => forFilm(l))], sparks = each.map((l) => () => warmDraw(l)), rest = film ? each.flatMap((l) => forFilm(l)) : [];
  const both = (o) => { arrived.push(() => warmDraw([o])); if (film) arrived.push(...forFilm([o])); };
  fetchLate(both);
  coming++; foesIn.then(() => {   // the fighters once more, now with their close-up models
    const had = new Set(scene.children); combat.update({...fake, enemies: [...battle.enemies, mk(-3, 'bf109'), mk(-4, 'fw190')]}, 0);
    const now = scene.children.filter((o) => o.userData.tier === 'enemy' && !had.has(o)); for (const o of now) scene.remove(o);
    combat.update({...fake, enemies: battle.enemies}, 0); arrived.unshift(...now.flatMap((o) => [() => buildShaders([o]), () => warmDraw([o])]));
  }).catch((e) => console.error('D-Day: the fighters close up were not warmed', e)).then(() => { coming--; });
  const jobs = [...foes.flatMap((o) => [() => buildShaders([o]), () => warmDraw([o])]), ...puffs.map((o) => () => warmDraw([o])), ...(seenFilm('reel') && !seenFilm('intro') ? [...flyover, ...sparks] : [...sparks, ...flyover]), ...rest];
  (async () => {
    while (mountJobs.length || jobs.length || arrived.length || coming) {
      if (mountJobs.length) { await nap(20); await mountJobs.shift()(); await caughtUp(); if (!mountJobs.length) performance.mark('dday mount built'); continue; }
      await nap(S.mode === 'play' ? 250 : S.mode === 'clip' ? 60 : 30);   // in the fight only now and then
      while (document.hidden) await nap(500);
      const job = arrived.shift() || jobs.shift();
      if (job) { await job(); await caughtUp(); }
    }
    window.__warmDone = true; window.__warmAll = Math.round(performance.now() - t0);
  })();
}
performance.mark('dday game built');
await warmUp(); performance.mark('dday ready');
document.body.classList.remove('booting');
toTitle();
const testing = new URLSearchParams(location.search).get('test') === '1';
window.__dday = {masked, maskedSlow, restart, quality, prof, modelSize, assistInfo: () => [assistOn, threat, battle.enemies.length], chatter, killcam, traitor, mission, panic, cine, storm, sight, combat, hits, fx, coop, guncam, sound, voice, inspect, S, get battle() { return battle; }, rounds, friends, fighters, camera, moveTo, start, pause,
  aimAt(az, el) { const c = clampAim(STATIONS[S.station], az, el); Object.assign(S.aim[S.station], c); Object.assign(S.want[S.station], c); },
  fire(on) { S.firing = on; },
  renderer};
if (testing) import('./testhand.js').then((m) => m.testHand(window.__dday, setStation, jam));
