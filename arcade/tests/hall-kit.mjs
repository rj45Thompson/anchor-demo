// Loads a shipped floor machine (arcade/play3d/<name>/game.js) in node with a fake clock. Real: game.js, common.js (say, best, button, loop, stick) and three.
// Stubbed: the WebGL view (stage), the .glb loader (model), the hall picture (inHall), the DOM.
import {registerHooks} from 'node:module'; import {pathToFileURL} from 'node:url'; import fs from 'node:fs';
export const AD = import.meta.dirname.replaceAll('\\', '/') + '/../../';
const THREE = pathToFileURL(AD + 'party/vendor/build/three.module.min.js').href;
registerHooks({
  resolve(s, c, n) { if (s === 'three') return {url: THREE, shortCircuit: true, format: 'module'}; if (s.startsWith('three/addons/')) return {url: 'stub:addons', shortCircuit: true, format: 'module'}; if (s.endsWith('arcadehall.js')) return {url: 'stub:hall', shortCircuit: true, format: 'module'}; return n(s, c); },
  load(u, c, n) {
    if (u === 'stub:addons') return {format: 'module', shortCircuit: true, source: 'export class GLTFLoader{setMeshoptDecoder(){} loadAsync(){return Promise.reject(new Error("no models in node"));}} export const MeshoptDecoder={}; export class RoomEnvironment{}'};
    if (u === 'stub:hall') return {format: 'module', shortCircuit: true, source: 'export const inHall=async()=>null;'};
    if (u.endsWith('/play3d/common.js')) { let s = fs.readFileSync(new URL(u), 'utf8');
      s = s.replace('export async function model(', 'export async function model(){const g=new T.Group();g.add(new T.Mesh(new T.BoxGeometry(.01,.01,.01),new T.MeshBasicMaterial()));return g;}\nasync function model_real(').replace('export function stage(', 'export function stage(){const cam=new T.PerspectiveCamera(40,innerWidth/innerHeight,.05,60);return {r:{render(){}},scene:new T.Scene(),cam,key:{}};}\nfunction stage_real(');
      return {format: 'module', shortCircuit: true, source: s}; }
    return n(u, c); }});
export let now = 0; let raf = [], timers = [], tid = 1;
globalThis.performance = {now: () => now}; globalThis.requestAnimationFrame = (f) => { raf.push(f); return raf.length; };
globalThis.setTimeout = (f, ms = 0) => { timers.push({id: tid, at: now + ms, f}); return tid++; }; globalThis.clearTimeout = (id) => { timers = timers.filter((t) => t.id !== id); };
globalThis.innerWidth = 1280; globalThis.innerHeight = 720; globalThis.devicePixelRatio = 1; globalThis.matchMedia = () => ({matches: false});
export const store = new Map(); globalThis.localStorage = {getItem: (k) => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k)};
const g2d = new Proxy({}, {get: (t, k) => k in t ? t[k] : k === 'measureText' ? () => ({width: 10}) : /Gradient/.test(k) ? () => ({addColorStop() {}}) : () => {}, set: (t, k, v) => (t[k] = v, true)});
export const mkEl = (id = '') => { const L = {}, cl = new Set(); const e = {id, style: {}, textContent: '', hidden: false, isConnected: true, offsetWidth: 10, dataset: {}, classList: {add: (...c) => c.forEach((x) => cl.add(x)), remove: (...c) => c.forEach((x) => cl.delete(x)), toggle: (c, on) => (on ?? !cl.has(c)) ? cl.add(c) : cl.delete(c), contains: (c) => cl.has(c)},
  addEventListener: (k, f) => (L[k] ||= []).push(f), fire: (k, ev = {}) => (L[k] || []).forEach((f) => f({preventDefault() {}, target: e, ...ev})), append() {}, appendChild() {}, remove() { e.isConnected = false; }, getContext: () => g2d, querySelector: () => mkEl(), getBoundingClientRect: () => ({left: 0, top: 0, width: 100, height: 100}), setPointerCapture() {}}; e.firstChild = e.id === 'inner' ? null : null; return e; };
export const els = {}; const WL = {};
export const $ = (s) => els[s] || (els[s] = mkEl(s.replace('#', '')));
globalThis.document = {querySelector: $, createElement: () => { const e = mkEl(); e.firstChild = mkEl('inner'); return e; }, body: mkEl('body'), head: mkEl('head'), addEventListener: () => {}, hidden: false};
globalThis.addEventListener = (k, f) => (WL[k] ||= []).push(f); globalThis.window = globalThis;
export const key = (type, code) => (WL[type] || []).forEach((f) => f({code, repeat: false, preventDefault() {}, target: {id: ''}}));
export const pointer = (type, x, y) => (WL[type] || []).forEach((f) => f({pointerId: 1, clientX: x, clientY: y, type, target: {id: 'c'}, preventDefault() {}}));
export function run(sec, hz = 60, each = () => {}) { const end = now + sec * 1000; while (now < end - 1e-6) { now += 1000 / hz; for (const t of timers.filter((t) => t.at <= now)) { timers = timers.filter((x) => x !== t); t.f(); } const r = raf; raf = []; for (const f of r) f(now); each(); } }
export async function start(name) { els['#go'] = mkEl('go'); els['#go'].hidden = name !== 'whack'; await import(pathToFileURL(AD + 'arcade/play3d/' + name + '/game.js').href); return globalThis.__game; }
