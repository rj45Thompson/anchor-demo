// Browser stand-ins with a virtual clock. The page code itself is the shipped file, imported from the AD copy.
import { readFileSync, existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join, dirname } from "node:path";
import { win, doc, Ev, El, loadPage, errors, anything } from "./dom.mjs";
export { win, doc, Ev, errors };
const HERE = dirname(fileURLToPath(import.meta.url));
export const AD = join(HERE, "..", "..", ".."), JB = join(AD, "jukebox");
// ------------------------------------------------ clock
export const realImmediate = setImmediate;
export const clock = { now: 1000, timers: [], raf: [], id: 1, fps: 60 };
const breathe = async (n = 3) => { for (let i = 0; i < n; i++) await new Promise((r) => realImmediate(r)); };
globalThis.setTimeout = (f, ms = 0, ...a) => { const id = clock.id++; clock.timers.push({ id, at: clock.now + Math.max(0, ms), f: () => f(...a) }); return id; };
globalThis.setInterval = (f, ms) => { const id = clock.id++; clock.timers.push({ id, at: clock.now + ms, f, every: ms }); return id; };
globalThis.clearTimeout = globalThis.clearInterval = (id) => { clock.timers = clock.timers.filter((t) => t.id !== id); };
globalThis.requestAnimationFrame = (f) => { const id = clock.id++; clock.raf.push({ id, f }); return id; };
globalThis.cancelAnimationFrame = (id) => { clock.raf = clock.raf.filter((r) => r.id !== id); };
Object.defineProperty(performance, "now", { configurable: true, value: () => clock.now });
const guard = (f) => { try { f(); } catch (e) { errors.push(e); } };
// moves the page on by `ms`, a frame at a time
export async function run(ms, fps = clock.fps) { const end = clock.now + ms, dt = 1000 / fps; await breathe();
  while (clock.now < end - 1e-6) { const to = Math.min(end, clock.now + dt);
    for (;;) { const t = clock.timers.filter((t) => t.at <= to).sort((a, b) => a.at - b.at)[0]; if (!t) break; clock.now = Math.max(clock.now, t.at); if (t.every) t.at += t.every; else clock.timers = clock.timers.filter((x) => x !== t); guard(t.f); await breathe(1); }
    clock.now = to; if (!doc.hidden) { const q = clock.raf; clock.raf = []; for (const r of q) guard(() => r.f(clock.now)); } await breathe(1); } }
export async function until(f, ms = 20000) { const end = clock.now + ms; while (!f() && clock.now < end) await run(50); return !!f(); }
// ------------------------------------------------ sound: the state changes a little after the call, as in a browser
export const sources = [], contexts = [], opt = { unlocked: true, stateMs: 20 };
const param = () => new Proxy({ value: 0 }, { get: (o, k) => (k === "value" ? o.value : () => {}), set: (o, k, v) => { o.value = v; return true; } });
const node = (x = {}) => ({ gain: param(), frequency: param(), detune: param(), Q: param(), playbackRate: param(), delayTime: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), frequencyBinCount: 256, connect(n) { return n; }, disconnect() {}, start() {}, stop() {}, getByteFrequencyData() {}, getFloatTimeDomainData(b) { b.fill(0); }, ...x });
class FakeAC { constructor() { this.state = "suspended"; this._t = 0; this._at = clock.now; this.sampleRate = 48000; this.destination = node(); contexts.push(this); if (opt.unlocked) this._to("running"); }
  get currentTime() { return this._t + (this.state === "running" ? (clock.now - this._at) / 1000 : 0); }
  _to(s) { this._t = this.currentTime; this._at = clock.now; this.state = s; }
  resume() { return new Promise((ok) => { if (!opt.unlocked) { (this._wait ||= []).push(ok); return; } setTimeout(() => { if (this.state !== "closed") this._to("running"); ok(); }, opt.stateMs); }); }
  suspend() { return new Promise((ok) => setTimeout(() => { if (this.state !== "closed") this._to("suspended"); ok(); }, opt.stateMs)); }
  close() { this._to("closed"); return Promise.resolve(); }
  unlock() { opt.unlocked = true; const w = this._wait || []; this._wait = []; setTimeout(() => { this._to("running"); w.forEach((f) => f()); }, opt.stateMs); }
  createBufferSource() { const ctx = this, s = node({ buffer: null, start(when = 0, off = 0) { s.on = true; s.when = when; s.off = off; sources.push(s); }, stop() { s.on = false; }, ctx }); return s; }
  createGain() { return node(); } createAnalyser() { return node({ ctx: this }); } createOscillator() { return node(); } createBiquadFilter() { return node(); } createDynamicsCompressor() { return node(); } createDelay() { return node(); } createMediaStreamSource(s) { return node({ stream: s }); }
  createBuffer(c, n, r) { return Object.assign(buffer(n / r, r), { copyToChannel() {} }); }
  async decodeAudioData(b) { return buffer(b.seconds || 240, 48000, b.song); } }
const buffer = (duration, rate, song) => { const d = new Float32Array(64).fill(0.1); return { duration, sampleRate: rate, length: Math.round(duration * rate), numberOfChannels: 1, getChannelData: () => d, song }; };
// the songs playing right now (long buffers; effects are left out)
export const music = () => sources.filter((s) => s.on && s.buffer && s.buffer.song).map((s) => s.buffer.song);
// ------------------------------------------------ files, pads, mic
export const net = { delay: () => 0, log: [] };
export const mic = { asked: 0, streams: [], answer: async () => {} };
export const pads = [];
class Track { constructor() { this.readyState = "live"; this._l = []; } stop() { this.readyState = "ended"; } addEventListener(t, f) { this._l.push(f); } }
globalThis.fetch = async (u) => { const s = String(u); net.log.push(s); const file = s.startsWith("file:") ? fileURLToPath(s) : join(JB, s); const ms = net.delay(s); if (ms) await new Promise((r) => setTimeout(r, ms));
  if (!existsSync(file) && !/\.mp3$|\.ogg$/.test(s)) return { ok: false, status: 404, json: async () => { throw new Error("404"); }, arrayBuffer: async () => { throw new Error("404"); } };
  const song = /songs\//.test(s) && /\.(mp3|ogg)$/.test(s) ? s.split("/").pop() : null;
  return { ok: true, status: 200, json: async () => JSON.parse(readFileSync(file, "utf8")), arrayBuffer: async () => ({ song, seconds: song ? 240 : 0.5 }), blob: async () => ({ song }) }; };
globalThis.File = class { constructor(parts, name) { this.name = name; this.song = name; } async arrayBuffer() { return { song: this.song, seconds: 240 }; } async text() { return ""; } };
Object.defineProperty(globalThis, "navigator", { configurable: true, value: { getGamepads: () => pads, webdriver: false, mediaDevices: { async getUserMedia() { mic.asked++; await mic.answer(); const t = new Track(), s = { getTracks: () => [t], getAudioTracks: () => [t] }; mic.streams.push(s); return s; }, async enumerateDevices() { return []; } } } });
const store = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
globalThis.localStorage ??= store(); Object.defineProperty(globalThis, "localStorage", { configurable: true, value: store() }); Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: store() });
Object.assign(globalThis, { window: globalThis, document: doc, AudioContext: FakeAC, Event: Ev, KeyboardEvent: Ev, CustomEvent: Ev, PointerEvent: Ev, MutationObserver: class { observe() {} }, ResizeObserver: class { observe() {} }, Image: class extends El { constructor() { super("img"); } decode() { return Promise.resolve(); } }, matchMedia: () => ({ matches: false }), getComputedStyle: () => ({ visibility: "visible", getPropertyValue: () => "" }), innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1, frameElement: null, parent: globalThis, top: globalThis, self: globalThis });
globalThis.Option = class extends El { constructor(t, v) { super("option"); this.textContent = t; this._v = v ?? t; } get value() { return this._v; } };
for (const k of ["addEventListener", "removeEventListener", "dispatchEvent"]) globalThis[k] = win[k].bind(win);
// ------------------------------------------------ the phones: PhonePad's shape as js/input.js uses it (pads by seat, onMessage)
const HOST = "data:text/javascript," + encodeURIComponent("export const PhonePad = globalThis.__PhonePad;");
registerHooks({ resolve(s, c, next) { if (/phonepad-host\.js$/.test(s)) return { url: HOST, shortCircuit: true }; return next(s, c); } });
export const host = { sent: [], rumbles: [] };
globalThis.__PhonePad = { async start() { const h = { code: "KDRX", key: "k", pads: new Map(), rtt: new Map(), onMessage(m) { if (m.t !== "s") return; const p = this.pads.get(m.seat); if (p) p.buttons.forEach((b, i) => { b.pressed = !!((m.b >> i) & 1); b.value = +b.pressed; }); }, layout(n, l) { host.sent.push(l); }, rumble(seat, ms) { host.rumbles.push([seat, ms]); }, drawQR() {}, close() {} }; host.pad = h; return h; } };
// phone `seat` (1-based) joins, sends its buttons, leaves
const bits = new Map();
export const phone = { join(seat) { const p = { id: `PhonePad player ${seat} (STANDARD GAMEPAD)`, index: seat - 1, connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; pads[seat - 1] = p; host.pad.pads.set(seat - 1, p); bits.set(seat, 0); },
  set(seat, b, on) { const v = on ? bits.get(seat) | (1 << b) : bits.get(seat) & ~(1 << b); bits.set(seat, v); host.pad.onMessage({ t: "s", seat: seat - 1, b: v }); },
  leave(seat) { pads[seat - 1].connected = false; pads[seat - 1] = null; host.pad.pads.delete(seat - 1); } };
export const key = (code, type = "keydown", target = doc.body) => target.dispatchEvent(new Ev(type, { code, key: code, bubbles: true }));
export async function openGame({ search = "?wizard=off&relay=http://127.0.0.1:9", song = "black-rock", level = "hard" } = {}) {
  globalThis.location = { search, href: "http://127.0.0.1/jukebox/" + search, hash: "", reload() {} };
  localStorage.setItem("jukebox.song", song); localStorage.setItem("jukebox.level", level);
  loadPage(readFileSync(join(JB, "index.html"), "utf8")); console.error = console.info = console.warn = () => {};
  await import(pathToFileURL(join(JB, "app.js")).href); return globalThis.jukebox; }
export const $ = (id) => doc.getElementById(id);
export const click = (el) => (typeof el === "string" ? $(el) : el).click();
export const mode = (title) => [...$("modes").children].find((b) => b.textContent === title).click();
let bad = 0; export function check(label, ok, got = "") { if (!ok) bad++; console.log(`${ok ? "ok  " : "FAIL"} ${label}${got !== "" ? `  -> ${got}` : ""}`); }
export function done() { console.log(bad ? `${bad} FAIL` : "all ok"); process.exit(0); }
// A stand-in for the 3D stage (three.js is not loadable here): it only takes calls.
export const fakeStage = () => ({ tooSlow: false, draw() {}, cast: () => ({ cast: {}, unplaced: [] }), setTempo() {}, setSound() {}, setDrums() {}, setDuet() {}, setRoad() {}, headOnScreen: () => null });
export async function ready(o) { const app = await openGame(o); if (!(await until(() => app.pads && app.bandDone && app.backend && app.bundle, 30000))) throw new Error("the page did not get ready"); await run(400); return app; }
// presses the gem that is next in `lane` order at its exact time with the keyboard
export const LANE_CODE = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5"];
// plays the chart on the keyboard until song time `to`
export async function playKeys(app, to) { const hit = new Set(app.play.seats.get(99).settled); const up = []; while (app.running && app.audio.now() < to) { const t = app.audio.now();
    for (const u of [...up]) if (t >= u.at) { key(u.code, "keyup"); up.splice(up.indexOf(u), 1); }
    for (const g of app.gems) { if (g.t > t + 0.008) break; if (hit.has(g.id) || g.t < t - 0.05) continue; hit.add(g.id); const code = LANE_CODE[g.lane]; const i = up.findIndex((u) => u.code === code); if (i >= 0) { key(code, "keyup"); up.splice(i, 1); } key(code); up.push({ code, at: t + 0.05 }); }
    await run(1000 / 60); } for (const u of up) key(u.code, "keyup"); }
process.on("unhandledRejection", (e) => errors.push(e));
