// Loads the SHIPPED page module (brawler/main.js or volley/main.js) from AD in node: only the import addresses are changed, everything else is the file as it is.
// A small DOM, a virtual clock, virtual gamepads and an in-memory localStorage stand in for the browser. Drawing, sound and the network are stubs.
import fs from 'node:fs'; import path from 'node:path'; import {pathToFileURL} from 'node:url';
export const AD = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '');
export const url = (p) => pathToFileURL(path.join(AD, p)).href;
export const data = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const VOID = new Set(['img', 'br', 'input', 'meta', 'link', 'hr', 'source']);
class El {
  constructor(tag = 'div') { this.tagName = tag.toUpperCase(); this.attrs = {}; this.children = []; this.parent = null; this.text = ''; this.on = {}; this.style = {setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; }}; this.value = ''; const el = this;
    this.dataset = new Proxy({}, {get: (_, k) => el.attrs['data-' + String(k)], set: (_, k, v) => { el.attrs['data-' + String(k)] = String(v); return true; }});
    this.classList = {has: (c) => el.className.split(/\s+/).includes(c), contains: (c) => el.className.split(/\s+/).includes(c), add: (...c) => { for (const x of c) if (!el.classList.has(x)) el.className = (el.className + ' ' + x).trim(); }, remove: (...c) => { el.className = el.className.split(/\s+/).filter((x) => !c.includes(x)).join(' '); }, toggle: (c, on) => { const w = on ?? !el.classList.has(c); w ? el.classList.add(c) : el.classList.remove(c); return w; }}; }
  get id() { return this.attrs.id || ''; } set id(v) { this.attrs.id = v; }
  get className() { return this.attrs.class || ''; } set className(v) { this.attrs.class = v; }
  get hidden() { return 'hidden' in this.attrs; } set hidden(v) { if (v) this.attrs.hidden = ''; else delete this.attrs.hidden; }
  get disabled() { return 'disabled' in this.attrs; } set disabled(v) { if (v) this.attrs.disabled = ''; else delete this.attrs.disabled; }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return this.attrs[k] ?? null; } removeAttribute(k) { delete this.attrs[k]; } hasAttribute(k) { return k in this.attrs; }
  get textContent() { return this.text + this.children.map((c) => c.textContent).join(''); } set textContent(v) { this.children = []; this.text = String(v); }
  get innerText() { return this.textContent; } set innerText(v) { this.textContent = v; }
  get innerHTML() { return this._html || this.textContent; } set innerHTML(h) { this._html = String(h); this.children = []; this.text = ''; parse(String(h), this); }
  get firstElementChild() { return this.children.find((c) => c.tagName !== '#TEXT') || null; } get parentElement() { return this.parent; } get parentNode() { return this.parent; }
  appendChild(c) { c.remove?.(); c.parent = this; this.children.push(c); return c; } append(...a) { a.forEach((c) => this.appendChild(typeof c === 'string' ? Object.assign(new El('#text'), {text: c}) : c)); } prepend(c) { c.parent = this; this.children.unshift(c); } insertBefore(c) { return this.appendChild(c); } replaceChildren(...a) { this.children = []; this.text = ''; this.append(...a); }
  remove() { if (this.parent) { this.parent.children = this.parent.children.filter((c) => c !== this); this.parent = null; } } removeChild(c) { c.remove(); }
  contains(o) { for (; o; o = o.parent) if (o === this) return true; return false; }
  addEventListener(t, f) { (this.on[t] ||= []).push(f); } removeEventListener(t, f) { this.on[t] = (this.on[t] || []).filter((x) => x !== f); }
  dispatch(t, e = {}) { const ev = {type: t, target: this, currentTarget: this, preventDefault() {}, stopPropagation() { this.stopped = true; }, stopImmediatePropagation() {}, ...e};
    for (const f of (globalThis.__winOn[t] || []).filter((f) => f.cap)) { f(ev); if (ev.stopped) return ev; }
    for (let n = this; n && !ev.stopped; n = n.parent) { ev.currentTarget = n; n['on' + t]?.(ev); for (const f of n.on[t] || []) f(ev); }
    if (!ev.stopped) for (const f of [...(globalThis.document.on[t] || []), ...(globalThis.__winOn[t] || []).filter((f) => !f.cap)]) f(ev); return ev; }
  click() { if (!this.disabled) this.dispatch('click', {pointerId: 1}); } focus() { globalThis.document.activeElement = this; for (const f of this.on.focus || []) f({}); } blur() { if (globalThis.document.activeElement === this) globalThis.document.activeElement = null; } select() {}
  get offsetParent() { for (let n = this; n; n = n.parent) if (n.hidden) return null; return {}; }
  getBoundingClientRect() { return {left: 0, top: 0, width: 100, height: 40, right: 100, bottom: 40, x: 0, y: 0}; } get offsetWidth() { return 100; } get offsetHeight() { return 40; } get clientWidth() { return 100; } get clientHeight() { return 40; }
  setPointerCapture() {} releasePointerCapture() {} hasPointerCapture() { return true; } animate() { return {cancel() {}, finished: Promise.resolve()}; } scrollIntoView() {}
  getContext() { return new Proxy({}, {get: (o, k) => o[k] ?? (k === 'canvas' ? this : k === 'measureText' ? () => ({width: 10}) : k === 'getImageData' ? (a, b, w, h) => ({data: new Uint8ClampedArray(w * h * 4)}) : /Gradient|Pattern/.test(String(k)) ? () => ({addColorStop() {}}) : () => {}), set: (o, k, v) => { o[k] = v; return true; }}); }
  toDataURL() { return 'data:,'; }
  matches(sel) { return sel.split(',').some((s) => one(this, s.trim())); } closest(sel) { for (let n = this; n; n = n.parent) if (n.matches(sel)) return n; return null; }
  all(out = []) { for (const c of this.children) { out.push(c); c.all(out); } return out; }
  querySelectorAll(sel) { return this.all().filter((e) => e.matches(sel)); } querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}
function simple(el, s) {   // tag#id.class[attr=v]:not(...)
  if (el.tagName === '#TEXT') return false; let m; const re = /^([a-zA-Z][\w-]*|\*)|#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:="?([^\]"]*)"?)?\]|:not\(([^)]*)\)|:(disabled|checked|hover|focus)/y; re.lastIndex = 0;
  while (re.lastIndex < s.length) { m = re.exec(s); if (!m) throw new Error('selector ' + s); if (m[1] && m[1] !== '*' && el.tagName !== m[1].toUpperCase()) return false; if (m[2] && el.id !== m[2]) return false; if (m[3] && !el.classList.has(m[3])) return false; if (m[4] && (!(m[4] in el.attrs) || m[5] !== undefined && el.attrs[m[4]] !== m[5])) return false; if (m[6] && simple(el, m[6])) return false; if (m[7] === 'disabled' && !el.disabled) return false; }
  return true;
}
function one(el, sel) { const parts = sel.replace(/\s*>\s*/g, ' ').split(/\s+(?![^[]*\])/); if (!simple(el, parts.pop())) return false; let n = el.parent; while (parts.length) { const p = parts.pop(); while (n && !(n instanceof El && simple(n, p))) n = n.parent; if (!n) return false; n = n.parent; } return true; }
const unesc = (t) => t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&middot;/g, '·');
function parse(h, root) {
  const re = /<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>|<!?(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|([^<]+)/g; let cur = root, m;
  while ((m = re.exec(h))) { if (m[5] !== undefined) { const t = unesc(m[5]); if (cur.children.length) { const x = new El('#text'); x.text = t; x.parent = cur; cur.children.push(x); } else cur.text += t; continue; } if (!m[3] || /^doctype$/i.test(m[3])) continue; const tag = m[3].toLowerCase(); if (['html', 'head', 'body'].includes(tag)) continue;
    if (m[2]) { let n = cur; while (n !== root && n.tagName.toLowerCase() !== tag) n = n.parent; if (n !== root) cur = n.parent; continue; }
    const el = new El(tag); for (const a of m[4].matchAll(/([\w-]+)(?:\s*=\s*("([^"]*)"|'([^']*)'|[^\s"'>]+))?/g)) el.attrs[a[1]] = a[3] ?? a[4] ?? a[2] ?? ''; if (el.attrs.value) el.value = el.attrs.value; el.parent = cur; cur.children.push(el); if (!VOID.has(tag) && !/\/\s*$/.test(m[4])) cur = el; }
}
export async function loadPage(game, {search = '', touch = false, store = {}, imports, extra = {}, patchTail = ''}) {
  const W = globalThis; W.__winOn = {}; const T = {now: 1000, q: [], id: 1, raf: []};
  const doc = new El('#document'); doc.on = {}; doc.body = new El('body'); doc.documentElement = new El('html'); doc.appendChild(doc.body); doc.activeElement = null; doc.hidden = false; doc.createElement = (t) => new El(t); doc.createElementNS = (_, t) => new El(t); doc.getElementById = (i) => doc.querySelector('#' + i); doc.fonts = {load: async () => [], ready: Promise.resolve(), add() {}}; doc.head = new El('head'); doc.visibilityState = 'visible'; doc.createTextNode = (t) => Object.assign(new El('#text'), {text: t});
  doc.querySelectorAll = (s) => (s === 'body' ? [doc.body] : El.prototype.querySelectorAll.call(doc, s));
  parse(fs.readFileSync(path.join(AD, game, 'index.html'), 'utf8').replace(/^[\s\S]*<body[^>]*>/, ''), doc.body);
  const put = (k, v) => Object.defineProperty(W, k, {value: v, writable: true, configurable: true});
  put('document', doc); put('window', W); put('location', {search, hostname: 'localhost', href: 'http://localhost/' + game + '/' + search, pathname: '/' + game + '/', origin: 'http://localhost', reload() { T.reloaded = true; }, hash: ''});
  const mem = new Map(Object.entries(store)); put('localStorage', {getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), mem}); put('sessionStorage', {getItem: () => null, setItem() {}, removeItem() {}});
  put('matchMedia', (q) => ({matches: /coarse/.test(q) ? touch : false, addEventListener() {}, addListener() {}})); put('innerWidth', 1280); put('innerHeight', 720); put('devicePixelRatio', 1);
  put('performance', {now: () => T.now}); W.pads = [null, null, null, null]; put('navigator', {getGamepads: () => W.pads, userAgent: 'node', vibrate() {}, maxTouchPoints: touch ? 5 : 0});
  put('addEventListener', (t, f, o) => { const g = (e) => f(e); g.f = f; g.cap = o === true || !!o?.capture; (W.__winOn[t] ||= []).push(g); }); put('removeEventListener', (t, f) => { W.__winOn[t] = (W.__winOn[t] || []).filter((g) => g.f !== f); });
  put('requestAnimationFrame', (f) => { T.raf.push(f); return T.raf.length; }); put('cancelAnimationFrame', () => {}); put('getComputedStyle', () => ({getPropertyValue: () => ''}));
  put('setTimeout', (f, ms = 0) => { T.q.push({id: T.id, at: T.now + ms, f}); return T.id++; }); put('clearTimeout', (id) => { T.q = T.q.filter((x) => x.id !== id); }); put('setInterval', (f, ms) => { T.q.push({id: T.id, at: T.now + ms, f, every: ms}); return T.id++; }); put('clearInterval', W.clearTimeout);
  put('Image', class extends El { constructor() { super('img'); } decode() { return Promise.resolve(); } set src(v) { this._s = v; setImmediate(() => this.onload?.({})); } get src() { return this._s; } }); put('Audio', class extends El { play() { return Promise.resolve(); } pause() {} });
  for (const [k, v] of Object.entries(extra)) put(k, v);
  let src = fs.readFileSync(path.join(AD, game, 'main.js'), 'utf8');
  src = src.replace(/(from\s+|import\(\s*(?:\/\*.*?\*\/\s*)?|import\s+)(['"])(\.[^'"]+)\2/g, (m, a, q, p) => `${a}${q}${imports[p] ?? pathToFileURL(path.resolve(AD, game, p)).href}${q}`);
  src = src.replaceAll('import.meta.url', JSON.stringify(pathToFileURL(path.join(AD, game, 'main.js')).href));   // it is loaded from a data address
  await import(data(src + '\n' + patchTail));
  const P = {doc, T, $: (s) => doc.querySelector(s), $$: (s) => doc.querySelectorAll(s), mem,
    async frame(ms = 1000 / 60, n = 1) { for (let i = 0; i < n; i++) { T.now += ms; for (const x of [...T.q].filter((x) => x.at <= T.now).sort((a, b) => a.at - b.at)) { if (!T.q.includes(x)) continue; if (x.every) x.at = T.now + x.every; else T.q.splice(T.q.indexOf(x), 1); x.f(); } const r = T.raf; T.raf = []; for (const f of r) f(T.now); await Promise.resolve(); } },
    key(code, down = true) { (doc.activeElement || doc.body).dispatch(down ? 'keydown' : 'keyup', {code, key: code, repeat: false}); }, async tap(code) { P.key(code); await P.frame(); P.key(code, false); },
    flush: () => new Promise((r) => setImmediate(r)), fireWin(t, e = {}) { for (const f of [...(W.__winOn[t] || [])]) f({type: t, preventDefault() {}, stopPropagation() {}, ...e}); }, fireDoc(t) { for (const f of doc.on[t] || []) f({type: t}); }};
  return P;
}
export const pad = (index, over = {}) => ({index, connected: true, mapping: 'standard', id: 'pad' + index, axes: [0, 0, 0, 0], buttons: Array.from({length: 17}, () => ({pressed: false, value: 0})), ...over});
export const press = (p, n, on = true) => { p.buttons[n] = {pressed: on, value: on ? 1 : 0}; };
let bad = 0; export const check = (ok, what) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + what); return ok; };
export const done = () => { console.log(bad ? `${bad} FAIL` : 'all pass'); process.exit(bad ? 1 : 0); };
