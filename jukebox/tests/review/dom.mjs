// A small DOM: enough of the browser for the shipped page modules to run in Node. No game logic here.
const VOID = new Set(["meta","link","input","br","img","hr"]);
const dash = (s) => s.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
class Ev { constructor(type, o = {}) { Object.assign(this, { bubbles: false, detail: null }, o); this.type = type; } preventDefault() { this.defaultPrevented = true; } stopPropagation() { this._stop = true; } stopImmediatePropagation() { this._stop = this._now = true; } }
class Target {
  constructor() { this._l = []; }
  addEventListener(t, f, o) { const c = !!(o === true || (o && o.capture)); if (!this._l.some((l) => l.t === t && l.f === f && l.c === c)) this._l.push({ t, f, c, once: !!(o && o.once) }); }
  removeEventListener(t, f, o) { const c = !!(o === true || (o && o.capture)); this._l = this._l.filter((l) => !(l.t === t && l.f === f && l.c === c)); }
  _fire(e, phase) { for (const l of [...this._l]) { if (l.t !== e.type || (phase !== "at" && l.c !== (phase === "cap"))) continue; if (l.once) this.removeEventListener(l.t, l.f, l.c); e.currentTarget = this; try { l.f.call(this, e); } catch (err) { errors.push(err); } if (e._now) return; } if (phase !== "cap") { const h = this["on" + e.type]; if (h) h.call(this, e); } }
  dispatchEvent(e) { e.target = this; const path = []; let n = this.parentElement || (this === win ? null : this === doc ? win : this.isConnected ? doc : null); while (n) { path.push(n); n = n === doc ? win : n === win ? null : n.parentElement || (n.isConnected ? doc : null); }
    for (const p of [...path].reverse()) { p._fire(e, "cap"); if (e._stop) return true; } this._fire(e, "at"); if (e.bubbles) for (const p of path) { if (e._stop) return true; p._fire(e, "bub"); } return !e.defaultPrevented; }
}
export const errors = [];
class El extends Target {
  constructor(tag) { super(); this.tagName = tag.toUpperCase(); this.attrs = {}; this.childNodes = []; this.parentElement = null; this._cls = new Set();
    this.style = new Proxy({ setProperty(k, v) { this[k] = v; } }, { get: (o, k) => (k in o ? o[k] : ""), set: (o, k, v) => { o[k] = v; return true; } });
    this.dataset = new Proxy({}, { get: (_, k) => typeof k === "string" ? this.attrs["data-" + dash(k)] : undefined, set: (_, k, v) => { this.attrs["data-" + dash(k)] = String(v); return true; } });
    const self = this; this.classList = { add: (...c) => c.forEach((x) => self._cls.add(x)), remove: (...c) => c.forEach((x) => self._cls.delete(x)), contains: (c) => self._cls.has(c), toggle(c, on) { const w = on === undefined ? !self._cls.has(c) : !!on; w ? self._cls.add(c) : self._cls.delete(c); return w; } }; }
  get id() { return this.attrs.id || ""; } set id(v) { this.attrs.id = v; }
  get className() { return [...this._cls].join(" "); } set className(v) { this._cls.clear(); for (const c of String(v).split(/\s+/)) if (c) this._cls.add(c); }
  setAttribute(k, v) { if (k === "class") this.className = v; else this.attrs[k] = String(v); } getAttribute(k) { return k === "class" ? this.className : this.attrs[k] ?? null; } removeAttribute(k) { delete this.attrs[k]; } hasAttribute(k) { return k in this.attrs; }
  get hidden() { return "hidden" in this.attrs; } set hidden(v) { if (v) this.attrs.hidden = ""; else delete this.attrs.hidden; }
  get disabled() { return "disabled" in this.attrs; } set disabled(v) { if (v) this.attrs.disabled = ""; else delete this.attrs.disabled; }
  get open() { return "open" in this.attrs; } set open(v) { if (v) this.attrs.open = ""; else delete this.attrs.open; }
  get checked() { return this._checked ?? ("checked" in this.attrs); } set checked(v) { this._checked = !!v; }
  get children() { return this.childNodes.filter((n) => n instanceof El); } get firstElementChild() { return this.children[0] || null; } get firstChild() { return this.childNodes[0] || null; } get lastChild() { return this.childNodes.at(-1) || null; }
  get isConnected() { let n = this; while (n.parentElement) n = n.parentElement; return n === doc.documentElement; }
  _take(n) { if (n && typeof n === "object") { n.remove?.(); n.parentElement = this; return n; } return { text: String(n), parentElement: this, remove() {} }; }
  append(...k) { for (const n of k) this.childNodes.push(this._take(n)); } appendChild(n) { this.append(n); return n; } prepend(...k) { this.childNodes.unshift(...k.map((n) => this._take(n))); }
  after(n) { const p = this.parentElement; n = p._take(n); p.childNodes.splice(p.childNodes.indexOf(this) + 1, 0, n); }
  replaceChildren(...k) { for (const c of this.childNodes) c.parentElement = null; this.childNodes = []; this.append(...k); }
  remove() { const p = this.parentElement; if (p) { p.childNodes = p.childNodes.filter((c) => c !== this); this.parentElement = null; if (doc.activeElement && !doc.activeElement.isConnected) doc.activeElement = doc.body; } }
  contains(n) { while (n) { if (n === this) return true; n = n.parentElement; } return false; }
  get textContent() { return this.childNodes.map((c) => c.text ?? c.textContent).join(""); } set textContent(v) { for (const c of this.childNodes) c.parentElement = null; this.childNodes = v === "" ? [] : [{ text: String(v), parentElement: this, remove() {} }]; }
  get innerHTML() { return this._html ?? ""; } set innerHTML(h) { this._html = h; this.replaceChildren(); parse(h, this); }
  get options() { return this.children; } get selectedOptions() { const o = this.options[this.selectedIndex]; return o ? [o] : []; } add(o) { this.append(o); }
  get selectedIndex() { const i = this.options.findIndex((o) => o.value === this._v); return i >= 0 ? i : this.options.length ? 0 : -1; } set selectedIndex(i) { this._v = this.options[i]?.value; }
  get value() { return this.tagName === "SELECT" ? this.options[this.selectedIndex]?.value ?? "" : this._v ?? this.attrs.value ?? ""; } set value(v) { this._v = String(v); }
  get text() { return this.textContent; }
  matches(s) { return match(this, s); } closest(s) { let n = this; while (n) { if (match(n, s)) return n; n = n.parentElement; } return null; }
  querySelectorAll(s) { const out = []; const go = (n) => { for (const c of n.children) { if (match(c, s)) out.push(c); go(c); } }; go(this); return out; } querySelector(s) { return this.querySelectorAll(s)[0] || null; }
  click() { if (this.disabled) return; this.dispatchEvent(new Ev("click", { bubbles: true })); } focus() { if (this.isConnected) doc.activeElement = this; }
  get shown() { let n = this; while (n) { if (n.hidden || n._cls.has("stash")) return false; n = n.parentElement; } return this.isConnected; }
  getBoundingClientRect() { const on = this.shown, w = this.tagName === "CANVAS" ? 1280 : on ? 100 : 0, h = this.tagName === "CANVAS" ? 720 : on ? 40 : 0; return { left: 0, top: 0, right: w, bottom: h, width: w, height: h, x: 0, y: 0 }; }
  get offsetWidth() { return 50; } get offsetHeight() { return 50; } get clientWidth() { return 1280; } get clientHeight() { return 400; }
  scrollIntoView() {} scrollTo() {} setPointerCapture() {} animate() {} drawTo() {}
  getContext(k) { return this._ctx ||= k === "webgl2" ? anything("gl") : anything("2d"); }
}
// a graphics context where every call works and does nothing
export function anything(name) { const f = function () {}; return new Proxy(f, { get: (t, k) => { if (k === Symbol.toPrimitive) return () => 1; if (k === "then") return undefined; if (k === "measureText") return () => ({ width: 40 }); if (k === "FRAMEBUFFER_COMPLETE") return 1; if (k === "checkFramebufferStatus") return () => 1; if (k === "getParameter") return () => "NVIDIA Test"; if (k === "getProgramParameter" || k === "getShaderParameter") return () => true; return t[k] ??= anything(k); }, set: () => true, apply: () => anything(name), construct: () => anything(name) }); }
function simple(el, s) { if (s === "*") return true; const parts = s.match(/^[a-zA-Z][\w-]*|#[\w-]+|\.[\w-]+|\[[^\]]+\]|:not\([^)]*\)|:[\w-]+/g); if (!parts || parts.join("") !== s) throw new Error("selector " + s);
  return parts.every((p) => p[0] === "#" ? el.id === p.slice(1) : p[0] === "." ? el._cls.has(p.slice(1)) : p[0] === "[" ? (() => { const m = /^\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]$/.exec(p); return m[2] === undefined ? m[1] in el.attrs : el.attrs[m[1]] === m[2]; })() : p.startsWith(":not") ? !simple(el, p.slice(5, -1)) : p === ":disabled" ? el.disabled : el.tagName === p.toUpperCase()); }
function match(el, list) { return list.split(",").some((s) => { const seq = s.trim().split(/\s+/); if (!simple(el, seq.at(-1))) return false; let n = el.parentElement; for (let i = seq.length - 2; i >= 0; i--) { while (n && !simple(n, seq[i])) n = n.parentElement; if (!n) return false; n = n.parentElement; } return true; }); }
function parse(html, root) { const re = /<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>|<!doctype[^>]*>|<\/([\w-]+)>|<([\w-]+)((?:\s+[\w:-]+(?:=(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>|[^<]+/gi; let cur = root, m;
  while ((m = re.exec(html))) { if (m[2]) { let n = cur; while (n && n !== root && n.tagName !== m[2].toUpperCase()) n = n.parentElement; if (n && n !== root) cur = n.parentElement; else if (n && n.tagName === m[2].toUpperCase() && n.parentElement) cur = n; }
    else if (m[3]) { const e = new El(m[3]); for (const a of (m[4] || "").matchAll(/([\w:-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) e.setAttribute(a[1], a[2] ?? a[3] ?? a[4] ?? ""); cur.append(e); if (!VOID.has(m[3].toLowerCase())) cur = e; }
    else if (m[0][0] !== "<" && m[0].trim()) cur.childNodes.push({ text: m[0].replace(/&nbsp;/g, " "), parentElement: cur, remove() {} }); } }
class Doc extends Target { constructor() { super(); this.documentElement = new El("html"); this.body = new El("body"); this.documentElement.append(this.body); this.activeElement = this.body; this.hidden = false; }
  getElementById(id) { return this.documentElement.querySelector("#" + id); } querySelector(s) { return this.documentElement.querySelector(s); } querySelectorAll(s) { return this.documentElement.querySelectorAll(s); } createElement(t) { return new El(t); } }
class Win extends Target {}
export const win = new Win(); export const doc = new Doc(); export { Ev, El };
export function loadPage(html) { parse(html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>")), doc.body); }
