// Four Corners Air Hockey: the page. Rules live in core.mjs (headless, tested); this file draws them and feeds each seat ONE target point:
//   keyboard / gamepad / phone pad (relay) -> stickTarget, touch pad / mouse -> touchTarget or a table point, camera hand -> cameraTarget.
import { PHONEPAD_RELAY } from '../gameui/relay-url.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createMatch, step, isOver, result, touchTarget, cameraTarget, stickTarget, toWorld, RULES, DT } from './core.mjs';
import { SLOTS, IMAGES, PU_SLOT, pending } from './assets.js';
import { Look, lay, TB } from './look.js';
import { shake, damp } from '../camkit/camkit.js';
import { leaving, freeTree } from '../core/leave/leave.js';
import { guestName } from '../arcade/guest.js';
import { CamSetup, FakeSource, cursor } from '../gameui/camsetup.js';

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search);
const COLORS = ['#e0703f', '#4aa3b5', '#e8c04a', '#8bb35a'], PU_NAME = { multi: 'MORE PUCKS', shield: 'SHIELD WALL', freeze: 'FREEZE', big: 'GIANT PADDLE', magnet: 'MAGNET', heart: 'EXTRA LIFE', star: 'STAR' };
const PAD_TINT = COLORS.map((c) => new THREE.Color(c).lerp(new THREE.Color(0x000000), 0.12)), PAD_ICE = new THREE.Color('#bfe8f0');
const TOUCH = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0 && !matchMedia('(pointer:fine)').matches;
const LOW = Q.get('low') === '1' || TOUCH || Math.min(innerWidth, innerHeight) < 520 || (() => { try { return localStorage.getItem('ah-low') === '1'; } catch (e) { return false; } })();
const relayQ = Q.get('relay'), RELAY = relayQ && /^http:\/\/(127\.0\.0\.1|localhost):\d+(\/|$)/.test(relayQ) ? relayQ.replace(/\/$/, '') : PHONEPAD_RELAY;   // only a local test relay may replace the real one
const t3 = (x, y) => [x - 50, 50 - y];                       // table world (x right, y up the page from seat 0) -> three (x, z)
if (TOUCH) document.body.classList.add('touch');
// CPU players are a MENU CHOICE, never automatic. Alone: 1 or 3 CPU at a level (remembered under 'ah-cpu2'; the old 'ah-cpu' key is ignored on purpose).
// With 2+ people the default is OFF every visit (empty sides become solid walls); the join screen shows the choice and cycles it on tap.
const LVS = { easy: [0, 0, 0], normal: [1, 2, 1], hard: [3, 3, 3] };   // skills for CPU seats 1, 2, 3; EASY: a finger beats three skill-0 bots ~20% (fair seat = 25%)
const Q0 = new URLSearchParams(location.search);
let cpuSolo = (() => { let v = { n: 3, lv: 'easy' }; try { const j = JSON.parse(localStorage.getItem('ah-cpu2') || 'null'); if (j && (j.n === 1 || j.n === 3) && LVS[j.lv]) v = j; } catch (e) {} if (LVS[Q0.get('cpu')]) v.lv = Q0.get('cpu'); return v; })();
let cpuGroup = LVS[Q0.get('cpugroup')] ? Q0.get('cpugroup') : 'off';
let S = null, mode = 'cover', human = [false, false, false, false], names = [], skills = [], hub = null, lock = null, setup = null, phones = null, camTarget = null;
let scene, camera, renderer, objs = null, thumbs = {}, mats = {}, models = {}, shakeAmt = 0, flash = 0, slow = 0, toastT = 0, fastForward = false, last = performance.now(), over = false;
const picks = [-1, -1, -1, -1], padDown = [false, false, false, false], lastPU = [null, null, null, null], keys = new Set();
const touch = { on: false, x: 0, y: 0, id: null }, mouse = { on: false, x: 50, y: 12 };

// ---------------------------------------------------------------- sound: the professional bank, cut by tools/sfx_recipe.py
const snd = { ctx: null, bank: {}, last: {}, on: Q.get('mute') !== '1' };
async function soundInit() {
  if (snd.ctx || !snd.on) return;
  try { snd.ctx = new (window.AudioContext || window.webkitAudioContext)(); const j = await (await fetch(new URL('sfx/sfx.json', import.meta.url))).json();
    for (const [n, e] of Object.entries(j.events)) snd.bank[n] = { gain: e.gain || 1, bufs: (await Promise.all(e.files.map(async (f) => { try { return await snd.ctx.decodeAudioData(await (await fetch(new URL('sfx/' + f, import.meta.url))).arrayBuffer()); } catch { return null; } }))).filter(Boolean) };
  } catch (e) { snd.ctx = null; }
}
const out = leaving({ renderer: () => renderer, sounds: [() => snd.ctx] });   // left: the loop and the sound stop, the graphics memory is given back
let paused = false;   // 12-25: a hidden tab or a locked phone really pauses the match (the computers stop too) and suspends the sound; coming back resumes both
document.addEventListener('visibilitychange', () => { paused = document.hidden; try { if (snd.ctx) { if (paused) snd.ctx.suspend(); else snd.ctx.resume(); } } catch (e) { /* no context yet */ } });
const muted = () => { try { return localStorage.getItem("au.muted") === "1" || localStorage.getItem("muted") === "1"; } catch { return false; } };   // the speaker button (arcade/mutebtn.js) and the other games share this setting
function play(n, vol = 1) {
  if (muted()) return;
  const b = snd.bank[n]; if (!snd.ctx || !b || !b.bufs.length) return; const now = performance.now(); if (now - (snd.last[n] || 0) < 45) return; snd.last[n] = now;
  const s = snd.ctx.createBufferSource(), g = snd.ctx.createGain(); s.buffer = b.bufs[Math.floor(Math.random() * b.bufs.length)]; s.playbackRate.value = 0.96 + Math.random() * 0.08; g.gain.value = Math.min(1, b.gain * vol) * 0.5; /* 12-23: -6 dB, play median was -19 vs -26 target */ s.connect(g).connect(snd.ctx.destination); s.start();
}

// ---------------------------------------------------------------- models: manifest-driven, with fallback
const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
async function loadSlot(name, depth = 0) {
  const s = SLOTS[name]; if (!s) return null;
  try {
    const g = await gl.loadAsync(new URL(LOW ? s.low : s.url, import.meta.url).href).catch(() => gl.loadAsync(new URL(s.stand || s.url, import.meta.url).href)), root = g.scene; if (s.axis === 'z') root.rotation.y = Math.PI / 2; root.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(root), sz = box.getSize(new THREE.Vector3());
    const k = s.fit.w ? s.fit.w / (s.axis ? sz.x : Math.max(sz.x, sz.z)) : s.fit.d ? s.fit.d / sz.z : s.fit.h / sz.y, c = box.getCenter(new THREE.Vector3()), wrap = new THREE.Group();
    root.position.set(-c.x, -box.min.y, -c.z); wrap.add(root); wrap.scale.setScalar(k); wrap.userData.size = sz.clone().multiplyScalar(k);
    let m = null; root.traverse((o) => { if (o.isMesh && !m) m = o.material; }); wrap.userData.mat = m; return wrap;
  } catch (e) { console.warn('slot', name, e.message); return !depth && s.fallback ? loadSlot(s.fallback, 1) : null; }
}
const clone = (n) => { const m = models[n]; if (!m) return null; const g = new THREE.Group(); g.add(m.clone(true)); g.userData.size = m.userData.size; g.userData.mat = m.userData.mat; return g; };   // outer group: the game moves/scales it, the fit scale stays inside
async function loadAll() {
  const names2 = Object.keys(SLOTS); const got = await Promise.all(names2.map((n) => loadSlot(n))); names2.forEach((n, i) => { models[n] = got[i]; });
  const tl = new THREE.TextureLoader(); const img = async (p) => { const t = await tl.loadAsync(new URL(p, import.meta.url).href); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const plateImg = await new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = new URL('ui/panel.svg', import.meta.url).href; }); try { await document.fonts.load("bold 40px AHPixel"); } catch (e) {}
  const lo = (p) => (LOW ? p.replace('.webp', '-low.webp') : p);
  const [arena, pin] = await Promise.all([img(lo(IMAGES.arena)), img(lo(IMAGES.pin))]);
  return { arena, pin, plateImg, ring: tl.load(new URL('ui/ring.svg', import.meta.url).href), mark: tl.load(new URL('ui/mark.svg', import.meta.url).href) };
}
function thumbsFrom() { // one picture per power-up icon, rendered from its own model (the HUD uses images)
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(96, 96); r.setPixelRatio(1); r.outputColorSpace = THREE.SRGBColorSpace;
  const sc = new THREE.Scene(), cm = new THREE.PerspectiveCamera(30, 1, 0.1, 100); sc.add(new THREE.HemisphereLight(0xffffff, 0x886644, 2.2)); const dl = new THREE.DirectionalLight(0xffffff, 2); dl.position.set(2, 4, 3); sc.add(dl);
  for (const [type, slot] of Object.entries(PU_SLOT)) { const m = clone(slot); if (!m) continue; const sz = m.userData.size, big = Math.max(sz.x, sz.y, sz.z); m.scale.multiplyScalar(2 / big); m.position.y = -sz.y / big; m.rotation.y = 0.6; sc.add(m);
    cm.position.set(0, 0.4, 6.2); cm.lookAt(0, 0, 0); r.render(sc, cm); thumbs[type] = r.domElement.toDataURL(); sc.remove(m); }
  r.dispose(); r.forceContextLoss();   // dispose alone keeps this second drawing context alive
}

// ---------------------------------------------------------------- the 3D table: look.js dresses it (real table model, SDXL surface + arena, reflection, glow)
let L = null, texes = null;
function buildScene(tex) {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(34, 1, 1, 1200);
  renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: !LOW, powerPreference: 'high-performance' }); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.35;
  L = new Look({ scene, renderer, camera, models, clone, tex, LOW, TOUCH, COLORS, RULES, t3, toWorld }); window.__L = L;
  L.onGoalTint = (s) => { const [gx, gy] = toWorld(s, 50, 0, 100), e = $('tint'); e.style.background = `radial-gradient(ellipse at ${gx}% ${100 - gy}%, ${COLORS[s]} 0%, transparent 62%)`; e.classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => e.classList.remove('on'))); };
  return tex;
}
function size() {
  const st = $('stage'), w = Math.max(16, st.clientWidth), h = Math.max(16, st.clientHeight); if (!renderer) return;
  const rect = st.getBoundingClientRect(), wide3d = innerWidth > innerHeight && Q.get('bg') !== 'old' && Q.get('wide') !== '0' && window.__ahWide !== false;   // sideways: the room fills the whole window behind the panels; the table stays framed in the stage rectangle (view offset)
  document.body.classList.toggle('wide3d', wide3d);
  camera.aspect = w / h; if (wide3d) { renderer.setSize(innerWidth, innerHeight, false); camera.setViewOffset(w, h, -rect.left, -rect.top, innerWidth, innerHeight); L.size(innerWidth, innerHeight); } else { renderer.setSize(w, h, false); camera.clearViewOffset(); L.size(w, h); }
  camera.updateProjectionMatrix(); const pd = $('pad'), fz = $('fz'), por = innerHeight > innerWidth;
  if (TOUCH) { const L0 = por ? 8 : rect.right + 8, Tp = por ? rect.bottom + 6 : 8, W = por ? innerWidth - 16 : innerWidth - L0 - 8, H = por ? innerHeight - Tp - 8 : innerHeight - 16, fw = 0, fh = 72;
    Object.assign(pd.style, { left: L0 + 'px', top: Tp + 'px', width: (W - fw) + 'px', height: (por ? Math.min(H - fh, innerHeight * 0.3) : H - fh) + 'px' }); Object.assign(fz.style, { left: L0 + 'px', top: (Tp + H - fh + 6) + 'px', width: W + 'px', height: (fh - 6) + 'px' }); }
}
addEventListener('resize', size);

// ---------------------------------------------------------------- match objects
function buildMatchObjects() {
  if (objs) { const ours = new Set(); for (const m of Object.values(models)) m?.traverse((o) => { ours.add(o.geometry); ours.add(o.material); }); for (const o of objs.all) freeTree(o, { keep: (x) => ours.has(x) }); }   // the last match's own rings, rims and tints; the models' shapes stay
  const all = [], pm = models.paddle && models.paddle.userData.mat, qm = models.puck && models.puck.userData.mat; objs = { rails: [], pads: [], gates: [], shields: [], rings: [], marks: [], pucks: [], items: new Map(), all, pmat: pm, qmat: qm };
  const add = (o) => { scene.add(o); all.push(o); return o; };
  for (let s = 0; s < 4; s++) {
    const g = new THREE.Group(), pad = clone('paddle'), mats = [];
    if (pad) { pad.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.envMap = L.env; o.material.envMapIntensity = 0.8; if (o.material.emissive) { o.material.emissive = new THREE.Color(COLORS[s]); o.material.emissiveIntensity = 0.08; } o.castShadow = true; mats.push(o.material); } }); g.add(pad); }
    else { const body = new THREE.Mesh(new THREE.CylinderGeometry(6, 6.2, 4, 36), new THREE.MeshStandardMaterial({ color: COLORS[s] })); body.position.y = 2; g.add(body); mats.push(body.material); }
    g.userData = { mats }; lay(g, 1); objs.pads.push(add(g)); objs.gates.push(null); objs.rails.push([]);
    const sh = clone('pu-shield'); if (sh) { sh.visible = false; objs.shields.push(add(sh)); } else objs.shields.push(null);
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: texes.ring, transparent: true, opacity: 0, depthWrite: false, color: 0xfff0b8 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.12; objs.rings.push(add(ring));
    const mk = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: texes.mark, transparent: true, opacity: 0, depthWrite: false })); mk.rotation.x = -Math.PI / 2; mk.position.y = 0.14; objs.marks.push(add(mk));
  }
}
const puckMesh = () => { let m = clone('puck'); if (!m) { m = new THREE.Mesh(new THREE.CylinderGeometry(RULES.puckR, RULES.puckR, 1.8, 28), new THREE.MeshStandardMaterial({ color: 0x222222 })); m.position.y = 0.9; } m.traverse((o) => { if (o.isMesh) { o.castShadow = true; if (o.material && o.material.emissive) { o.material = o.material.clone(); o.material.color = new THREE.Color(0x16233d); o.material.emissive = new THREE.Color(0x6f96d0); o.material.emissiveIntensity = 0.4; } } }); { const rim = new THREE.Mesh(new THREE.TorusGeometry(RULES.puckR * 1.02, 0.34, 8, 40), new THREE.MeshBasicMaterial({ color: 0xb0c0e0 })); rim.rotation.x = Math.PI / 2; rim.position.y = 1.9; m.add(rim); m.userData.rim = rim; } lay(m, 1); return m; };
function syncScene(t) {
  const R = S.R;
  S.pads.forEach((p, s) => {
    const g = objs.pads[s], [x, z] = t3(p.x, p.y), ghost = !S.alive[s]; g.position.set(x, 0, z); g.visible = !S.off[s]; g.scale.setScalar(p.r / RULES.padR); const tc = p.frozen > 0 ? PAD_ICE : PAD_TINT[s];
    for (const mt of g.userData.mats) { mt.color.copy(tc); mt.transparent = ghost; mt.opacity = ghost ? 0.4 : 1; }
    const rg = objs.rings[s]; const showMag = (p.mag && !ghost) || p.magnet > 0; let near = false;
    if (showMag) { const rr = p.magnet > 0 ? R.magnetR : R.magR; for (const q of S.pucks) if (Math.hypot(q.x - p.x, q.y - p.y) < rr) near = true; rg.position.set(x, 0.12, z); rg.scale.setScalar(rr); rg.rotation.z = t * 0.5; rg.material.opacity = near ? 0.7 : 0.34; rg.material.color.set(p.magnet > 0 ? '#ffd36a' : '#fff0b8'); } else rg.material.opacity = 0;
    if (false) { const gh = 0, seg = [[0, 0], [0, 0]]; objs.rails[s].forEach((g, k) => { const [a, b] = seg[k], len = Math.max(0, b - a); g.visible = len > 0.5; if (!g.visible) return; const [wx, wy] = toWorld(s, (a + b) / 2, 1.7, R.T), [x2, z2] = t3(wx, wy); g.position.set(x2, 0, z2); g.children[0].scale.x = len; }); }
    const sh = objs.shields[s]; if (sh) { sh.visible = p.shield > 0 && S.alive[s]; if (sh.visible) { const [gx, gz] = t3(...toWorld(s, 50, 3, R.T)); sh.position.set(gx, 0, gz); sh.rotation.y = [Math.PI, -Math.PI / 2, 0, Math.PI / 2][s]; { const k = (2 * S.goalHalf(s)) / 9; sh.scale.set(k, k * 0.22, k * 0.3); } } }
    const mk = objs.marks[s]; const me = human.findIndex((h, i) => h && picks[i] === s && S.alive[i]); mk.material.opacity = me >= 0 ? 0.9 : 0; if (me >= 0) { mk.position.set(x, 0.14, z); mk.scale.setScalar(p.r * 1.8); mk.rotation.z = t * 2; }
  });
  while (objs.pucks.length < S.pucks.length) { const m = puckMesh(); scene.add(m); objs.all.push(m); objs.pucks.push(m); }
  objs.pucks.forEach((m, i) => { const q = S.pucks[i]; m.visible = !!q; if (q) { const [x, z] = t3(q.x, q.y); m.position.x = x; m.position.z = z; m.scale.setScalar(innerHeight > innerWidth ? 1.25 : 1); const rm = m.userData.rim; if (rm) rm.material.color.setRGB(0.62, 0.7, 0.88).multiplyScalar(1 - 0.9 * (L.hitT || 0)); } });
  const seen = new Set();
  for (const it of S.items) { seen.add(it); let m = objs.items.get(it); if (!m) { m = clone(PU_SLOT[it.type] && PU_SLOT[it.type]) || null; m = clone(PU_SLOT[it.type]); if (!m) { m = new THREE.Group(); } scene.add(m); objs.all.push(m); objs.items.set(it, m); }
    const [x, z] = t3(it.x, it.y); m.position.set(x, 3.2 + Math.sin(t * 3 + it.x) * 0.8, z); m.rotation.y = t * 1.6; m.scale.setScalar(Math.min(1, it.ttl * 2, (12 - it.ttl) * 3 + 0.2 > 1 ? 1 : 0.5) * (it.ttl < 2 ? 0.7 + 0.3 * Math.sin(t * 20) : 1)); }
  for (const [it, m] of objs.items) if (!seen.has(it)) { scene.remove(m); objs.items.delete(it); }
}

// ---------------------------------------------------------------- HUD
function buildHud() {
  $('fz').innerHTML = [1, 2, 3].map((s) => `<button data-s="${s}"></button>`).join(''); $('pad').style.setProperty('--pc', COLORS[0]);
  $('hud').innerHTML = [0, 1, 2, 3].map((s) => `<div class="seat panel" id="s${s}" style="--c:${COLORS[s]}"><b style="color:${COLORS[s]}"></b><div class="pips"></div><span class="pt"></span><img class="fx" hidden alt=""></div>`).join('');
}
const fxOf = (s) => { const p = S.pads[s]; return p.frozen > 0 ? ['freeze', p.frozen] : p.big > 0 ? ['big', p.big] : p.shield > 0 ? ['shield', p.shield] : p.magnet > 0 ? ['magnet', p.magnet] : null; };
const STAR_SVG = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 .5 6.3 3.6 9.6 3.9 7.1 6 7.8 9.3 5 7.6 2.2 9.3 2.9 6 .4 3.9 3.7 3.6Z" fill="#ffd36a" stroke="#6b4a12" stroke-width=".7" stroke-linejoin="round"/></svg>';   // star points: a small gold star + the count, hidden at 0
const fitName = (b, txt) => {                                    // full guest name, wrapped at the space; the font shrinks until it fits the plate (no ellipsis anywhere)
  const key = txt + '|' + innerWidth + 'x' + innerHeight + '|' + b.parentNode.classList.contains('me'); if (b.dataset.k === key) return; b.dataset.k = key; b.textContent = txt; b.style.fontSize = '';
  let fs = parseFloat(getComputedStyle(b).fontSize); b.style.whiteSpace = '';
  if (matchMedia('(max-height:480px) and (orientation:landscape)').matches) {             // sideways side cards: the name on ONE line at >= 12 px; only a name too long for that wraps (and shrinks) as before
    b.style.whiteSpace = 'nowrap'; b.style.fontSize = ''; fs = Math.max(12, parseFloat(getComputedStyle(b).fontSize)); b.style.fontSize = fs + 'px';
    while (b.scrollWidth > b.clientWidth && fs > 12) b.style.fontSize = (--fs) + 'px';
    if (b.scrollWidth <= b.clientWidth) return; b.style.whiteSpace = ''; b.style.fontSize = ''; fs = parseFloat(getComputedStyle(b).fontSize);
  }
  while ((b.scrollWidth > b.clientWidth || b.scrollHeight > b.clientHeight + 1) && fs > 8) b.style.fontSize = (--fs) + 'px';
};
function hud() {
  for (let s = 0; s < 4; s++) {
    const el = $('s' + s), a = S.alive[s]; el.classList.toggle('out', !a); el.style.display = S.off[s] ? 'none' : ''; el.classList.toggle('me', human[s]);
    fitName(el.querySelector('b'), (a ? '' : 'GHOST ') + names[s]); { const pt = el.querySelector('.pt'), n = S.points[s]; pt.style.visibility = n > 0 ? '' : 'hidden'; if (pt.dataset.n !== String(n)) { pt.dataset.n = String(n); pt.innerHTML = STAR_SVG + '<i>' + n + '</i>'; } }
    L.drawBoard(s, names[s], S.points[s], S.lives[s], a, RULES.lives);
    const pw = el.querySelector('.pips'); const key = S.lives[s] + '|' + RULES.lives; if (pw.dataset.k !== key) { pw.dataset.k = key; pw.innerHTML = Array.from({ length: RULES.lives }, (_, i) => `<i class="${i < S.lives[s] ? '' : 'off'}"></i>`).join(''); }
    const f = fxOf(s), im = el.querySelector('.fx'); im.hidden = !f; if (f && thumbs[f[0]]) im.src = thumbs[f[0]];
  }
  if (mode === 'one') $('fz').querySelectorAll('button').forEach((b) => { const s = +b.dataset.s, k = names[s] + (S.alive[s] ? '' : 'x') + (picks[0] === s) + '|' + b.clientWidth; if (b.dataset.k !== k) { b.dataset.k = k; b.className = picks[0] === s ? 'sel' : ''; b.disabled = !S.alive[s]; const w1 = names[s].split(' ')[0]; b.innerHTML = `FREEZE<i style="color:${COLORS[s]}">${w1}</i>`; { const ie = b.querySelector('i'); if (ie) for (let f = 15; f > 8 && ie.scrollWidth > b.clientWidth - 2; f--) ie.style.fontSize = f + 'px'; }
    if (!b.clientWidth) delete b.dataset.k; const nm = b.querySelector('i'); let fs = parseFloat(getComputedStyle(nm).fontSize); const av = b.getBoundingClientRect().width - 4; while (nm.scrollWidth > av && fs > 11) nm.style.fontSize = (--fs) + 'px';      // the whole first name, the font shrinks to fit (never a cut word)
    if (nm.scrollWidth > av) { nm.style.fontSize = ''; nm.textContent = w1.slice(0, 5); } } });   // a very long name: first 5 letters (as before)
  const me = human.findIndex(Boolean), sl = $('slot');
  if (me >= 0) { const f = fxOf(me), lp = lastPU[me], ty = f ? f[0] : null, tgt = picks[me] >= 0 ? names[picks[me]] : 'AUTO';
    const k = (ty || 'n') + (ty ? Math.ceil(f[1]) : '') + tgt + (lp && lp.type); if (sl.dataset.k !== k) { sl.dataset.k = k;
      sl.innerHTML = (ty ? `<img src="${thumbs[ty] || ''}" alt=""><div>${PU_NAME[ty]}<br>${Math.ceil(f[1])}s</div>` : lp ? `<img src="${thumbs[lp.type] || ''}" alt=""><div>LAST: ${PU_NAME[lp.type]}</div>` : '<div>POWER-UP<br>hit the glowing item</div>') + `<div style="margin-left:auto">FREEZE<br>TARGET<br><span style="color:var(--brass)">${tgt}</span></div>`; } }
  $('hint').innerHTML = TOUCH ? '' : 'MOVE: arrows or WASD<br>SPACE: pick who gets frozen<br>mouse works too';
}
function goalBanner(hit) { if (hit < 0) return; const e = $('goalbn'), own = S.ownGoals[hit] > ev.own[hit]; e.textContent = own ? 'OWN GOAL' : 'GOAL'; e.style.color = COLORS[hit]; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
function toast(t, ms = 1400) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms); }

// ---------------------------------------------------------------- inputs: each seat gets one target point
function cyclePick(s) { const al = [0, 1, 2, 3].filter((i) => i !== s && S.alive[i]); if (!al.length) return; const k = al.indexOf(picks[s]); picks[s] = al[(k + 1) % al.length]; play('pick', 0.5); toast(names[s] + ' FREEZE > ' + names[picks[s]], 900); }
const seatOfPad = (g) => { if (g.seat !== undefined) return g.seat; const m = /player\s*(\d)/i.exec(g.id || ''); return m ? +m[1] - 1 : null; };
function buildInputs(dt) {
  const inp = [null, null, null, null];
  const K = (c) => keys.has(c); let ax = (K('ArrowRight') || K('KeyD') ? 1 : 0) - (K('ArrowLeft') || K('KeyA') ? 1 : 0), ay = (K('ArrowUp') || K('KeyW') ? 1 : 0) - (K('ArrowDown') || K('KeyS') ? 1 : 0);
  const axes = [[0, 0], [0, 0], [0, 0], [0, 0]], got = [false, false, false, false];
  if (human[0]) { axes[0] = [ax, ay]; got[0] = true; if (ax || ay) mouse.on = false; }
  const gps = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []; let loc = 0;
  for (const g of gps) {
    const phone = /phonepad/i.test(g.id || ''), s = phone ? seatOfPad(g) : loc++; if (s === null || s === undefined || s < 0 || s > 3) continue;
    const dz = (v) => (Math.abs(v) > 0.14 ? v : 0), gx = dz(g.axes[0] || 0) + (g.buttons[15] && g.buttons[15].pressed ? 1 : 0) - (g.buttons[14] && g.buttons[14].pressed ? 1 : 0), gy = -dz(g.axes[1] || 0) + (g.buttons[12] && g.buttons[12].pressed ? 1 : 0) - (g.buttons[13] && g.buttons[13].pressed ? 1 : 0);
    if (phone || gx || gy || mode !== 'phones') { human[s] = human[s] || phone || mode !== 'attract'; }
    if (human[s] || phone) { human[s] = true; got[s] = true; axes[s] = [Math.max(-1, Math.min(1, gx || axes[s][0])), Math.max(-1, Math.min(1, gy || axes[s][1]))]; }
    const down = [0, 1, 2].some((b) => g.buttons[b] && g.buttons[b].pressed); if (down && !padDown[s]) cyclePick(s); padDown[s] = down;
  }
  for (let s = 0; s < 4; s++) if (human[s]) {
    let tg = null;
    if (s === 0 && camTarget) tg = camTarget; else if (s === 0 && touch.on) tg = touchTarget(0, touch.x, touch.y); else if (s === 0 && mouse.on) tg = { x: mouse.x, y: mouse.y };
    else tg = stickTarget(S, s, axes[s][0], axes[s][1], dt);
    inp[s] = { x: tg.x, y: tg.y, pick: picks[s] };
  }
  window.__ah && (window.__ah.inp = inp); return inp;
}

// ---------------------------------------------------------------- events from state changes (core is headless: no event stream)
let ev = null;
function evInit() { ev = { goals: 0, own: S.ownGoals.slice(), pu: 0, freezeAt: S.lastFreeze, items: new Set(), v: new Map(), lives: S.lives.slice(), done: false }; }
function events() {
  if (!ev.ot && S.t > S.R.otStart) { ev.ot = 1; const e = $('goalbn'); e.textContent = 'FASTER PUCK!'; e.style.color = '#ffd23a'; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  if (S.goals !== ev.goals) { const d = S.goals - ev.goals; ev.goals = S.goals; play('goal'); shakeAmt = 2.2; flash = 1; const hit = S.lives.findIndex((l, i) => l < ev.lives[i]); L.goal(hit); slow = 0.5; shakeAmt = 3.2; goalBanner(hit);
    if (hit >= 0) toast(S.ownGoals[hit] > ev.own[hit] ? 'OWN GOAL! ' + names[hit] : 'GOAL ON ' + names[hit], 1500); if (hit >= 0 && !S.alive[hit] && ev.lives[hit] > 0) toast(names[hit] + ' IS A GHOST', 1800); ev.lives = S.lives.slice(); ev.own = S.ownGoals.slice(); }
  for (const it of S.items) ev.items.add(it);
  for (const it of [...ev.items]) if (!S.items.includes(it)) { ev.items.delete(it); if (it.ttl > 0.06) { play(it.type === 'freeze' ? 'freeze' : 'pick'); if (S.puCount && S.puCount[it.type]) { const o = S.puCount[it.type]; const w = o.findIndex((n, i) => n > (ev['c' + it.type] ? ev['c' + it.type][i] : 0)); lastPU[w >= 0 ? w : 0] = { type: it.type, t: S.t }; } toast(PU_NAME[it.type], 900); } }
  if (S.puCount) for (const k in S.puCount) ev['c' + k] = S.puCount[k].slice();
  if (S.lastFreeze !== ev.freezeAt) { ev.freezeAt = S.lastFreeze; if (S.lastFreeze) { play('freeze'); toast(names[S.lastFreeze.by] + ' FROZE ' + names[S.lastFreeze.target], 1400); } }
  for (const p of S.pucks) { const o = ev.v.get(p); if (o) { const dv = Math.hypot(p.vx - o[0], p.vy - o[1]); if (dv > 22) { const edge = Math.min(p.x, p.y, 100 - p.x, 100 - p.y) < RULES.puckR + 2; if (edge && !S.pads.some((d) => Math.hypot(d.x - p.x, d.y - p.y) < d.r + RULES.puckR + 1.5)) { play('wall', 0.7); L.hit(p.x, p.y, 0.2, p.last, true); } else { play('puck', Math.min(1, dv / 70)); L.hit(p.x, p.y, Math.min(1, dv / 70), p.last, false); shakeAmt = Math.max(shakeAmt, Math.min(0.9, dv / 90)); } } } ev.v.set(p, [p.vx, p.vy]); }
}

// ---------------------------------------------------------------- flow
function guest(i) { let a = (Q.get('seed') ? +Q.get('seed') : Date.now()) + i * 977; const r = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; return guestName(r); }
function phoneSeats() { const o = new Set(); if (window.__ahPhoneSeats) return new Set(window.__ahPhoneSeats); for (const g of navigator.getGamepads ? [...navigator.getGamepads()] : []) if (g && /phonepad/i.test(g.id || '')) { const s = seatOfPad(g); if (s !== null && s !== undefined && s >= 0 && s <= 3) o.add(s); } return o; }
function startMatch(m, o = {}) {
  if (m === 'phones' && cpuGroup === 'off' && phoneSeats().size < 2) { $('msg').textContent = ''; toast('NEED 2 PHONES, OR TAP CPU PLAYERS', 1800); if ($('join').hidden) openJoin(); return; }   // never start a match with one live seat: it would end at once
  if (m === 'camera' && !setup?.source.running) { $('over').hidden = true; openCamera(); return; }   // it went off on the result screen: ask again
  setup?.round(m === 'camera');
  mode = m; over = false; $('cover').hidden = true; $('over').hidden = true; $('join').hidden = true; picks.fill(-1); lastPU.fill(null); camTarget = null;
  const ps = m === 'phones' ? phoneSeats() : new Set();
  human = [m === 'one' || m === 'camera' || (m === 'phones' && (ps.has(0) || !ps.size)), m === 'phones' && ps.has(1), m === 'phones' && ps.has(2), m === 'phones' && ps.has(3)];
  const r = Math.floor(Math.random() * 1e6); const seed = Q.get('seed') ? +Q.get('seed') : r;
  const sk = [2, 0, 0, 0], off = [false, false, false, false];
  if (m === 'attract') { sk[0] = 2; sk[1] = 1; sk[2] = 2; sk[3] = 1; }
  else if (m === 'phones') { const L = LVS[cpuGroup]; for (let s = 0; s < 4; s++) if (!human[s]) { if (L) sk[s] = L[Math.min(2, Math.max(0, s - 1))]; else off[s] = true; } }
  else { const L = LVS[cpuSolo.lv]; if (cpuSolo.n === 3) { sk[1] = L[0]; sk[2] = L[1]; sk[3] = L[2]; } else { sk[2] = L[1]; off[1] = off[3] = true; } }
  skills = sk; const seats = [0, 1, 2, 3].map((s) => ({ skill: sk[s], lat: 0, cam: false, assist: false, off: off[s], ...(s === 0 && m === 'camera' ? { magnet: true } : {}) }));
  names = [0, 1, 2, 3].map((s) => (s === 0 && human[0] ? (localStorage.getItem('ah-name') || guest(0)) : guest(s + 1)));
  S = createMatch({ seats, seed, matchIndex: seed % 4, ...(Q.get('short') === '1' ? { rules: { ...RULES, lives: 2, cap: 40 } } : {}) }); evInit(); buildMatchObjects(); buildHud(); hint(); size();
  document.body.dataset.mode = m; toast(m === 'attract' ? 'BOTS ONLY' : 'GO!', 1200); soundInit(); if (m === 'phones') phoneEnsure();
}
$('fz').addEventListener('pointerdown', (e) => { const b = e.target.closest('button'); if (!b || b.disabled || !S) return; picks[0] = +b.dataset.s; play('pick', 0.5); toast('FREEZE > ' + names[picks[0]], 900); e.preventDefault(); });
function hint() { $('fz').style.display = TOUCH && mode === 'one' ? 'flex' : 'none'; $('side').style.display = TOUCH && mode !== 'camera' ? 'none' : ''; $('pad').style.display = TOUCH && (mode === 'one' || mode === 'phones' && false) ? 'block' : 'none'; $('pad').querySelector('.lab').textContent = mode === 'one' ? 'DRAG TO SLIDE YOUR PADDLE' : ''; }
function finish() {
  over = true; setup?.result(); const r = result(S), w = r.winner; play(human[w] ? 'win' : 'goal', 0.8); const place = r.place.map((p, i) => [p, i]).filter(([, i]) => !S.off[i]).sort((a, b) => a[0] - b[0]);
  $('otitle').innerHTML = `${r.tie ? 'TIE: ' : ''}<em style="color:${COLORS[w]}">${names[w].toUpperCase()}</em> WINS`;
  $('rows').innerHTML = place.map(([p, i], k) => `<div class="rw r${i}${k === 0 ? ' top' : ''}"><span class="pl">${p}.</span><span class="nm" style="color:${COLORS[i]}">${names[i]}</span><span class="st">${S.points[i]} ${S.points[i] === 1 ? 'PT' : 'PTS'} - ${S.lives[i]} ${S.lives[i] === 1 ? 'LIFE' : 'LIVES'}</span></div>`).join('');
  $('over').hidden = false; window.__ahDone = true;
}
async function phoneEnsure() {
  if (phones) return phones; try { const { PhonePad } = await import(/* webpackIgnore: true */ `${RELAY}/phonepad-host.js`); phones = await PhonePad.start({ relay: RELAY, layout: 'pad', seats: 4, labels: { b0: 'FREEZE', b1: 'FREEZE' } }); return phones; } catch (e) { $('msg').textContent = 'Phones are offline right now.'; return null; }
}
async function openJoin() {
  const p = await phoneEnsure(); if (!p) { $('msg').textContent = 'Phones are offline right now. Try 1 PLAYER.'; return; }
  $('cover').hidden = true; $('join').hidden = false; $('code').textContent = p.code || ''; try { p.drawQR($('qr'), 5); } catch (e) {}
  const cl = () => (cpuGroup === 'off' ? 'OFF' : cpuGroup.toUpperCase());
  $('who').onclick = () => { const o = ['off', 'easy', 'normal', 'hard']; cpuGroup = o[(o.indexOf(cpuGroup) + 1) % 4]; };
  const tick = () => { if ($('join').hidden) return; const n = phoneSeats().size; $('who').textContent = (n ? n + ' PHONE' + (n > 1 ? 'S' : '') + ' IN. ' : 'Waiting for phones... ') + 'CPU PLAYERS: ' + cl() + ' (TAP TO CHANGE)'; setTimeout(tick, 600); }; tick();
}
function openCamera() {
  if (!setup) setup = new CamSetup({ players: 1, source: Q.get('fake') ? (window.__fakeSource = new FakeSource((now) => (window.__pose ? window.__pose(now) : []))) : undefined, fallbackLabel: 'PLAY WITH MOUSE OR KEYS', onTouch: () => startMatch('one'),
    onReady: (h, l) => { hub = h; lock = l; startMatch('camera'); }, onCancel: () => { $('cover').hidden = false; $('msg').textContent = 'No camera. 1 PLAYER works with keys, mouse or touch.'; } });
  window.__setup = setup; $('cover').hidden = true; setup.open();
}
function camRead(now) {
  const p = hub.poll(now)[0]; if (!p || !lock) return; const c = cursor(p, lock, 0), useL = p.rw.v < 0.35 && p.lw.v >= 0.35, h = useL ? c.l : c.r; camTarget = cameraTarget(0, h.x, 1 - h.y);
}

// ---------------------------------------------------------------- pointer: touch pad / mouse on the table
const padEl = $('pad');
const padXY = (e) => { const r = padEl.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left - 12) / (r.width - 24))), Math.max(0, Math.min(1, 1 - (e.clientY - r.top - 12) / (r.height - 24))), e.clientX - r.left, e.clientY - r.top]; };
function padMove(e) { const [nx, ny, px, py] = padXY(e); touch.on = true; touch.x = nx; touch.y = ny; const k = $('knob'); k.style.display = 'block'; k.style.left = px + 'px'; k.style.top = py + 'px'; }
padEl.addEventListener('pointerdown', (e) => { touch.id = e.pointerId; padEl.setPointerCapture(e.pointerId); padMove(e); soundInit(); e.preventDefault(); });
padEl.addEventListener('pointermove', (e) => { if (touch.id === e.pointerId) padMove(e); });
const padUp = (e) => { if (touch.id === e.pointerId) { touch.id = null; $('knob').style.display = 'none'; } };
padEl.addEventListener('pointerup', padUp); padEl.addEventListener('pointercancel', padUp);
$('c').addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || !S || mode !== 'one' || !human[0]) return; const r = $('c').getBoundingClientRect(), v = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), rc = new THREE.Raycaster(); rc.setFromCamera(v, camera); const pt = new THREE.Vector3(); if (rc.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), pt)) { mouse.on = true; mouse.x = pt.x + 50; mouse.y = 50 - pt.z; } });
addEventListener('keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); if (S && human[0] && !over) cyclePick(0); } if (e.code === 'Escape' && mode !== 'cover') toCover(); keys.add(e.code); soundInit(); });
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
function toCover() { setup?.off(); mode = 'cover'; S = null; over = false; $('over').hidden = true; $('join').hidden = true; $('cover').hidden = false; $('pad').style.display = 'none'; camTarget = null; delete document.body.dataset.mode; }

// ---------------------------------------------------------------- loop
function frame(now) {
  out.raf(frame); const raw = now - last, dt = Math.min(0.05, raw / 1000); last = now;
  if (S && !over && !paused) { if (mode === 'camera' && hub) camRead(now); const inp = buildInputs(dt); step(S, inp, dt * (slow > 0 ? 0.3 + 0.7 * (1 - slow / 0.5) : 1)); events(); hud(); if (isOver(S) || S.done) finish(); }
  if (S) syncScene(now / 1000); if (flash > 0) flash = Math.max(0, flash - dt * 3); if (slow > 0) slow = Math.max(0, slow - dt);
  if (renderer) { L.sk = shake(shakeAmt, 1.4); shakeAmt = damp(shakeAmt, 0, 7, dt); L.update(now / 1000, dt, S); L.render(dt); L.tick(raw); }
}
// test + attract hooks: run the sim without waiting for real time (no drawing between steps)
window.__ah = { startMatch: (...a) => startMatch(...a), get cpuSolo() { return cpuSolo; }, set cpuGroup(v) { cpuGroup = v; }, get S2() { return S; }, get S() { return S; }, get mode() { return mode; }, get pending() { return pending(); }, get names() { return names; }, setTouch: (x, y) => { touch.on = true; touch.x = x; touch.y = y; },
  fast(sec) { let n = Math.round(sec * 60); while (S && !over && n-- > 0) { step(S, buildInputs(DT), DT); events(); if (isOver(S)) { finish(); break; } } hud(); return S && S.t; }, start: startMatch, human: () => human.slice() };

async function boot() {
  const how = await (await fetch(new URL('howto.txt', import.meta.url))).text(); $('how').innerHTML = how.trim().split(/\r?\n/).filter(Boolean).map((l) => `<p>${l.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>`).join('');
  texes = buildScene(await loadAll()); thumbsFrom(); size(); window.__ahReady = true; out.raf(frame);
  const paintCpu = () => document.querySelectorAll('#cpu button').forEach((b) => b.classList.toggle('go', b.dataset.n ? +b.dataset.n === cpuSolo.n : b.dataset.k === cpuSolo.lv));
  document.querySelectorAll('#cpu button').forEach((b) => { b.onclick = () => { if (b.dataset.n) cpuSolo.n = +b.dataset.n; else cpuSolo.lv = b.dataset.k; try { localStorage.setItem('ah-cpu2', JSON.stringify(cpuSolo)); } catch (e) {} paintCpu(); }; }); paintCpu();
  $('m1').onclick = () => startMatch('one'); $('mb').onclick = () => startMatch('attract'); $('mp').onclick = openJoin; $('mc').onclick = openCamera;
  $('jgo').onclick = () => { if (cpuGroup === 'off' && phoneSeats().size < 2) { toast('NEED 2 PHONES, OR TAP CPU PLAYERS', 1800); return; } startMatch('phones'); }; $('jback').onclick = () => { $('join').hidden = true; $('cover').hidden = false; };
  $('again').onclick = () => startMatch(mode === 'attract' ? 'attract' : mode === 'camera' && hub ? 'camera' : mode); $('home').onclick = toCover;
  if (Q.get('attract')) startMatch('attract');
  else if (Q.get('short') === '1' && Q.get('mode') === 'phones') { openJoin().then(() => { let last = -1, stable = 0; const t = setInterval(() => { const n = phoneSeats().size; stable = n >= 2 && n === last ? stable + 1 : 0; last = n; if (stable >= 6 && !$('join').hidden) { clearInterval(t); startMatch('phones'); } }, 500); }); }   // wait for the phones to join, start 3 s after the count stops changing (START also works)
  else if (Q.get('play') || Q.get('short') === '1') startMatch(Q.get('mode') === 'camera' ? 'one' : (Q.get('mode') || 'one'));
}
boot();
