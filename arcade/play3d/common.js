// What the arcade's working machines (play3d/*/) share: the 3D view, the Tripo model loader, a thumb stick and big buttons, sounds, the message line.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {DEFAULT as PAD_DEFAULT, codesOf, diff, makeLeave, bEdge} from './padkeys.js';
import {leaving} from '../../core/leave/leave.js';
export {T};
export const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const bar = document.querySelector('#loadbar'); let wanted = 0, got = 0, view = null;
const out = leaving({renderer: () => view, sounds: [() => ac]});   // left, or its frame taken away or loaded anew (Grab Night does so every round): everything is given back at once
// a model from play3d/models/, scaled so its largest side (or, with {h}, its height) is `size`, centred on x and z, standing on y 0
export async function model(name, size, {h = false} = {}) {
  wanted++;
  const g = await loader.loadAsync(new URL('./models/' + name + '.glb', import.meta.url).href);
  got++; if (bar) bar.style.width = (100 * got / wanted) + '%';
  const m = g.scene, b = new T.Box3().setFromObject(m), s = b.getSize(new T.Vector3()), k = size / (h ? s.y : Math.max(s.x, s.y, s.z));
  m.scale.multiplyScalar(k); m.position.set(-(b.max.x + b.min.x) / 2 * k, -b.min.y * k, -(b.max.z + b.min.z) / 2 * k);
  const o = new T.Group(); o.add(m); o.userData.size = s.multiplyScalar(k);
  return o;
}
export function stage({fov = 40, bg = 0x0b0718} = {}) {
  const r = new T.WebGLRenderer({antialias: true, canvas: document.querySelector('#c')});
  view = window.__view = r; const low = matchMedia('(pointer:coarse)').matches;
  r.setPixelRatio(Math.min(devicePixelRatio, low ? 1.75 : 2)); r.toneMapping = T.ACESFilmicToneMapping; r.shadowMap.enabled = !low; r.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(); scene.background = new T.Color(bg);
  scene.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55;
  const key = new T.DirectionalLight(0xfff0e0, 2.2); key.position.set(-2, 5, 4); key.castShadow = !low; key.shadow.mapSize.set(1024, 1024); scene.add(key);
  const pink = new T.PointLight(0xff2fb3, 6, 9); pink.position.set(2.2, 2.4, 2); const cyan = new T.PointLight(0x22e4ff, 6, 9); cyan.position.set(-2.2, 2.4, 2); scene.add(pink, cyan);
  new T.TextureLoader().load(new URL('../hall-walls-and-ceiling.webp', import.meta.url).href, (t) => { t.colorSpace = T.SRGBColorSpace; scene.background = t; scene.backgroundIntensity = 0.45; });
  const cam = new T.PerspectiveCamera(fov, 1, 0.05, 60);
  const fit = () => { r.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
  addEventListener('resize', fit); fit();
  return {r, scene, cam, key};
}
// the thumb stick (touch and mouse) and the keys, as one vector: x right, y towards the player
export function stick() {
  const v = {x: 0, y: 0}, keys = {}, el = document.querySelector('#stick'), knob = el && el.querySelector('i');
  let id = null;
  const set = (e) => { const b = el.getBoundingClientRect(), R = b.width / 2; let x = (e.clientX - b.left - R) / R, y = (e.clientY - b.top - R) / R; const L = Math.hypot(x, y); if (L > 1) { x /= L; y /= L; }
    v.x = Math.abs(x) > 0.12 ? x : 0; v.y = Math.abs(y) > 0.12 ? y : 0; knob.style.transform = `translate(${x * R * 0.55}px,${y * R * 0.55}px)`; };
  const off = (e) => { if (e && e.pointerId !== id) return; id = null; v.x = v.y = 0; knob.style.transform = ''; };
  if (el) {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; try { el.setPointerCapture(id); } catch (_) {} set(e); });
    el.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(e); });
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(k, off);
  }
  const K = {KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0]};
  addEventListener('keydown', (e) => { if (K[e.code]) { keys[e.code] = 1; e.preventDefault(); } });
  addEventListener('keyup', (e) => { delete keys[e.code]; });
  const letGo = () => { for (const k in keys) delete keys[k]; if (el) off(); };
  addEventListener('blur', letGo);
  // an app switch, a call or a lock screen can swallow the finger's lift: the stick must not stay pushed. A lift only the window sees counts too (off() knows its finger)
  addEventListener('pagehide', letGo); document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });
  if (el) for (const k of ['pointerup', 'pointercancel']) addEventListener(k, off, true);
  return () => { let x = v.x, y = v.y; for (const k in keys) { x += K[k][0]; y += K[k][1]; } return {x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y))}; };
}
// a big button: fires on press (not release), so a second thumb works while the first holds the stick
export function button(sel, fn, code) {
  const b = document.querySelector(sel);
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('down'); fn(); });
  b.addEventListener('click', (e) => { if (!e.detail) fn(); });   // Enter or Space on the focused button (a finger's click has a count)
  for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, () => b.classList.remove('down'));
  if (code) addEventListener('keydown', (e) => { if (e.code === code && !e.repeat) { e.preventDefault(); fn(); } });
  return b;
}
let ac = null;
addEventListener('pointerdown', () => { if (!ac) try { ac = new AudioContext(); } catch (_) {} else if (ac.state === 'suspended') ac.resume(); }, true);
addEventListener('keydown', () => { if (!ac) try { ac = new AudioContext(); } catch (_) {} }, true);
export function beep(f, dur = 0.12, type = 'square', vol = 0.05, when = 0, slide = 0) {
  if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + when;
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(f + slide, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
}
// a recording from audio/: const bell = clip('town/shop_bell-1.mp3'); bell(0.6). It is fetched after the first touch; not there yet: silence
export function clip(path) { let buf = null, asked = false; const get = () => { if (asked || !ac) return; asked = true; fetch(new URL('../../audio/' + path, import.meta.url)).then((r) => r.arrayBuffer()).then((d) => ac.decodeAudioData(d)).then((d) => { buf = d; }).catch(() => {}); };
  for (const k of ['pointerup', 'keyup']) addEventListener(k, get); return (vol = 0.6) => { if (!buf || !ac) return get(); const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; g.gain.value = vol; s.connect(g); g.connect(ac.destination); s.start(); }; }
export const jingle = () => [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.22, 'triangle', 0.09, i * 0.11));
export function say(text, ms = 1800) {
  const el = document.querySelector('#say'); el.textContent = text; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  clearTimeout(say.t); if (ms) say.t = setTimeout(() => el.classList.remove('on'), ms);
}
// "flick up": the words just above the ball (under: just below it, where the machine's own words are above) and a finger that moves up beside it, until the first throw (body.live also puts the full screen plate away)
export function flickHint(text) {
  const el = document.createElement('div'), v = new T.Vector3(); el.id = 'flick'; el.innerHTML = '<span></span><i></i>'; el.firstChild.textContent = text; document.body.append(el);
  return { at(pos, r, cam, under = false) { if (!el.isConnected) return; el.classList.toggle('under', under); v.copy(pos); v.y += under ? -r : r; v.project(cam); el.style.left = (v.x + 1) * 50 + '%'; el.style.top = (1 - v.y) * 50 + '%'; }, done() { el.remove(); document.body.classList.add('live'); } };
}
export const best = (id, v) => { const k = 'arcade.best.' + id; let b = 0; try { b = +localStorage.getItem(k) || 0; if (v > b) { b = v; localStorage.setItem(k, String(v)); } } catch (_) {} return b; };
export function ready() { document.querySelector('#loading')?.remove(); document.body.classList.add('ready'); }
export function loop(fn) { let last = performance.now(); const f = (now) => { out.raf(f); const dt = Math.min(0.05, (now - last) / 1000); last = now; fn(dt, now / 1000); }; out.raf(f); }

// a gamepad plays every machine through the keys it already knows (padkeys.js): A = Space + Enter, stick / d-pad = arrows, Y = KeyC. A machine with its own keys passes a map: padKeys({buttons: {4: ['KeyQ'], ...}, stick: false})
let padMap = PAD_DEFAULT, padHeld = new Set(), padOn = false, padBDown = false, padBusy = () => false;
// B leaves the machine (the arcade's CLOSE, or the hall when the page stands alone); a machine with a paid round running passes padLeave(() => roundIsPaidAndOn): the first B says so, the second within 2 s leaves
export const padLeave = (busy) => { padBusy = busy; };
const padOut = makeLeave({busy: () => padBusy(), warn: () => { try { say('B again to leave', 2000); } catch (_) {} }, leave: () => { if (window.parent !== window) parent.postMessage({arcade: 'close'}, location.origin); else location.assign(new URL('../../', location.href).href); }});
export function padKeys(map = PAD_DEFAULT) {
  padMap = map; if (padOn) return; padOn = true;
  const fire = (type, code) => dispatchEvent(new KeyboardEvent(type, {code, key: code, bubbles: true, cancelable: true}));
  const tick = () => { requestAnimationFrame(tick); const pads = navigator.getGamepads ? [...navigator.getGamepads()] : [], now = document.hidden ? new Set() : codesOf(pads, padMap), d = diff(padHeld, now); padHeld = now; const b = bEdge(padBDown, document.hidden ? [] : pads); padBDown = b.down; if (b.edge) padOut(); for (const c of d.up) fire('keyup', c); for (const c of d.down) fire('keydown', c); };
  requestAnimationFrame(tick);
}
padKeys();
