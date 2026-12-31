// Boots the SHIPPED party/main.js (+ framework, stage, games) in node: tiny DOM, virtual clock, real three.js with only WebGLRenderer / GLTF loading / world props / loading bar / relay host replaced.
import { registerHooks } from 'node:module'; import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
export const AD = decodeURIComponent(new URL('..', import.meta.url).pathname).replace(/^\//, '').replace(/\/$/, '');   // the repo root this file sits in
const U = (p) => pathToFileURL(AD + '/' + p).href, V = U('party/vendor/');
const js = (s) => 'data:text/javascript,' + encodeURIComponent(s);
const STUB = {
  three: js(`export * from '${V}build/three.module.min.js'; export class WebGLRenderer { constructor(){ this.shadowMap={}; this.p=1; } setPixelRatio(p){this.p=p;} getPixelRatio(){return this.p;} setSize(){} render(){} setClearColor(){} }`),
  'three/addons/loaders/GLTFLoader.js': js(`export class GLTFLoader { setMeshoptDecoder(){ return this; } load(u, ok, p, bad){ Promise.resolve().then(()=>bad(new Error('stub'))); } loadAsync(){ return Promise.reject(new Error('stub')); } }`),
  'three/addons/libs/meshopt_decoder.module.js': js('export const MeshoptDecoder = {};'),
  'three/addons/utils/SkeletonUtils.js': js('export const clone = (x) => x;'),
};
registerHooks({ resolve(s, c, n) {
  if (s in STUB && (c.parentURL || '').startsWith('file:')) return { url: STUB[s], shortCircuit: true };
  if (s === 'three') return { url: V + 'build/three.module.min.js', shortCircuit: true };
  if (s.startsWith('https://')) { if (s.endsWith('/phonepad-host.js')) return { url: js(`export const PhonePad = { async start(o) { return { code: 'TEST', drawQR(){}, layout(){}, pads: new Map() }; } };`), shortCircuit: true }; throw new Error('no network ' + s); }
  if (s.endsWith('gameui/familygame.js')) return { url: js('export const getFamily = () => (globalThis.__fakeFam || null);'), shortCircuit: true };
  if (s === './world.js') return { url: js('export const loadWorld = async () => null;'), shortCircuit: true };
  if (s.endsWith('/loading/loading.js')) return { url: js('export const Loading = { show(){ return { done(){}, ready(){} }; } };'), shortCircuit: true };
  if (s.endsWith('audio/arcade/api.js')) return { url: js('export const cue = (n, o) => { (globalThis.__cues = globalThis.__cues || []).push(n); (globalThis.__cueOpts = globalThis.__cueOpts || []).push(o); };'), shortCircuit: true };
  return n(s, c); } });
class El { constructor(tag = 'div', id = '') { this.tag = tag; this.id = id; this.kids = []; this.L = {}; this.dataset = {}; this.hidden = false; this._t = ''; this.offsetWidth = this.offsetHeight = 50; const st = {}; this.style = new Proxy(st, { get: (o, k) => k === 'setProperty' ? (a, b) => { o[a] = b; } : o[k] ?? '', set: (o, k, v) => { o[k] = v; return true; } }); const cl = new Set(); this.cl = cl; this.classList = { add: (...a) => a.forEach((x) => cl.add(x)), remove: (...a) => a.forEach((x) => cl.delete(x)), contains: (x) => cl.has(x), toggle: (x, f) => { const on = f === undefined ? !cl.has(x) : !!f; on ? cl.add(x) : cl.delete(x); return on; } }; }
  get className() { return [...this.cl].join(' '); } set className(v) { this.cl.clear(); v.split(/\s+/).filter(Boolean).forEach((x) => this.cl.add(x)); }
  set innerHTML(h) { this._h = h; this._t = h.replace(/<[^>]*>/g, ''); this.kids = parse(h); } get innerHTML() { return this._h || ''; }
  set textContent(t) { this._t = String(t); this.kids = []; } get textContent() { return this._t; }
  get firstChild() { return this.kids[0] || (this.kids[0] = new El()); }
  addEventListener(n, f) { (this.L[n] = this.L[n] || []).push(f); } removeEventListener() {}
  fire(n, e = {}) { const ev = { preventDefault() {}, target: this, code: '', ...e }; (this.L[n] || []).forEach((f) => f(ev)); if (this['on' + n]) this['on' + n](ev); }
  click() { this.fire('click'); }
  appendChild(e) { this.kids.push(e); D.added && D.added(e); return e; } remove() { this.gone = true; }
  getBoundingClientRect() { return { left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100 }; }
  querySelectorAll(s) { return qsa(this.kids, s); } querySelector(s) { return this.querySelectorAll(s)[0] || null; }
  getContext() { return CTX; } toDataURL() { return 'data:,'; } get clientWidth() { return VP.w; } get clientHeight() { return VP.h; } }
const CTX = new Proxy({}, { get: (o, k) => k in o ? o[k] : k === 'getImageData' ? () => ({ data: [1, 2, 3, 255] }) : k === 'measureText' ? () => ({ width: 10 }) : /Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : () => {}, set: (o, k, v) => { o[k] = v; return true; } });
function parse(h) { const out = []; for (const m of h.matchAll(/<(\w+)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*\/?>([^<]*)/g)) { const e = new El(m[1]); for (const a of m[2].matchAll(/([\w-]+)(?:="([^"]*)")?/g)) { const [, k, v = ''] = a; if (k === 'id') e.id = v; else if (k === 'class') e.className = v; else if (k === 'hidden') e.hidden = true; else if (k.startsWith('data-')) e.dataset[k.slice(5)] = v; else if (k === 'width' || k === 'height') e[k] = +v; } e._t = m[3]; out.push(e); } return out; }
const match = (e, s) => { const m = s.match(/^(\w+)?(?:#([\w-]+))?((?:\.[\w-]+)*)(?:\[data-(\w+)="([^"]*)"\])?$/); if (!m) return false; return (!m[1] || e.tag === m[1]) && (!m[2] || e.id === m[2]) && (m[3] || '').split('.').filter(Boolean).every((c) => e.cl.has(c)) && (!m[4] || e.dataset[m[4]] === m[5]); };
const qsa = (list, s) => list.filter((e) => match(e, s));
export const D = {}; export const VP = { w: 1280, h: 720 };   // the picture size of the test page
let n = 0;
export async function boot({ query = '', fps = 60, now = 1000, dateNow = 12345, touch = false, w: vw = 1280, h: vh = 720, store = null } = {}) { VP.w = vw; VP.h = vh;
  const roots = parse(fs.readFileSync(AD + '/party/index.html', 'utf8').replace(/^[\s\S]*?<body>/, '')); const body = new El('body'); const added = []; D.added = (e) => added.push([w.t, e]);
  const all = () => { const o = []; const go = (l) => l.forEach((e) => { o.push(e); go(e.kids); }); go(roots); go(body.kids.slice(-60)); return o; };
  const w = { t: now, timers: [], raf: [], pads: [], added, roots, L: {}, fps };
  const doc = { body, head: new El('head'), hidden: false, L: {}, documentElement: new El('html'), getElementById: (id) => all().find((e) => e.id === id) || null, createElement: (t) => new El(t), addEventListener(k, f) { (doc.L[k] = doc.L[k] || []).push(f); }, querySelectorAll: (s) => { const p = s.split(' '); if (p.length === 1) return qsa(all(), s); const r = doc.getElementById(p[0].slice(1)); return r ? qsa(r.kids.length ? r.kids : [], p[1]) : []; }, querySelector: (s) => doc.querySelectorAll(s)[0] || null };
  let tid = 0; const def = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  def('document', doc); def('window', globalThis); def('location', { search: query, href: 'http://x/' + query }); def('innerWidth', VP.w); def('innerHeight', VP.h); def('devicePixelRatio', 1);
  def('navigator', { getGamepads: () => w.pads }); def('localStorage', { getItem: (k) => (store && store[k]) ?? null, setItem() {} }); def('Image', class extends El {});
  def('addEventListener', (k, f) => { (w.L[k] = w.L[k] || []).push(f); }); def('performance', { now: () => w.t }); Date.now = () => dateNow;
  def('requestAnimationFrame', (f) => { w.raf.push(f); return ++tid; }); def('setTimeout', (f, ms = 0) => { w.timers.push({ at: w.t + ms, f, id: ++tid }); return tid; }); def('clearTimeout', (id) => { w.timers = w.timers.filter((x) => x.id !== id); });
  def('setInterval', (f, ms) => { w.timers.push({ at: w.t + ms, f, id: ++tid, ev: ms }); return tid; }); def('clearInterval', globalThis.clearTimeout);
  const err = []; w.err = err; const flush = async () => { for (let k = 0; k < 40; k++) await null; };
  w.$ = (id) => doc.getElementById(id); w.fire = (k, e) => (w.L[k] || []).forEach((f) => f({ preventDefault() {}, ...e }));
  w.key = (code, down) => w.fire(down ? 'keydown' : 'keyup', { code });
  w.frame = async () => { w.t += 1000 / w.fps; for (const x of w.timers.filter((q) => q.at <= w.t)) { if (x.ev) x.at += x.ev; else w.timers = w.timers.filter((q) => q !== x); x.f(); } const r = w.raf.splice(0); r.forEach((f) => f(w.t)); await flush(); };
  w.until = async (c, max = 60) => { const t0 = w.t; while (!c()) { if (w.t - t0 > max * 1000) return false; await w.frame(); } return true; };
  w.pad = (seat, b = {}) => { const p = { id: 'PhonePad player ' + (seat + 1), connected: true, seat, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; w.pads.push(p); return p; };
  await import(U('party/main.js') + '?n=' + ++n); await flush(); w.P = globalThis.__party; return w;
}
